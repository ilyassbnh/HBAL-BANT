// Unified 2v2 Multiplayer Transport for Hbal o Bant
// Supports:
//   - "online": PeerJS WebRTC star topology (Host = authoritative server, zero backend needed on Vercel)
//   - "local": BroadcastChannel same-browser multi-tab rooms (instant offline/local 4-tab play)

import {
  createInitialGameState,
  runDraw12,
  finishDraw12,
  startNewDeal,
  playCard,
  getPublicStateForSeat,
} from "./engine.js";
import { AI_NAMES, chooseAiCard } from "./ai.js";
import { t } from "./i18n.js";

const PEER_PREFIX = "hbalbant-pro-";

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function generateClientId() {
  return "c_" + Math.random().toString(36).slice(2, 10);
}

export class RoomManager {
  constructor(callbacks) {
    this.cb = callbacks; // { onLobbyUpdate, onGameState, onError, onStatus, onDisconnected }
    this.mode = "online";
    this.format = "2v2"; // "2v2" | "1v1"
    this.isHost = false;
    this.roomCode = null;
    this.clientId = generateClientId();
    this.playerName = "PLAYER";
    this.mySeat = null;

    // Transport handles
    this.peer = null;
    this.hostConn = null; // guest -> host PeerJS DataConnection
    this.guestConns = new Map(); // host -> Map<clientId, DataConnection>
    this.bc = null; // BroadcastChannel for local mode

    // Host authoritative state
    this.seats = [null, null, null, null]; // [{ clientId, name, connected, isHost, isAI }]
    this.gameState = null;
    this.aiTimer = null;
    this.speed = "normal"; // "normal" | "fast"
  }

  get maxPlayers() {
    return this.format === "1v1" ? 2 : 4;
  }

  setSpeed(mode) {
    this.speed = mode === "fast" ? "fast" : "normal";
  }

  _clearAiTimer() {
    if (this.aiTimer) {
      clearTimeout(this.aiTimer);
      this.aiTimer = null;
    }
  }

  destroy() {
    this._clearAiTimer();
    if (this.bc) {
      this.bc.close();
      this.bc = null;
    }
    if (this.hostConn) {
      try { this.hostConn.close(); } catch {}
      this.hostConn = null;
    }
    for (const conn of this.guestConns.values()) {
      try { conn.close(); } catch {}
    }
    this.guestConns.clear();
    if (this.peer) {
      try { this.peer.destroy(); } catch {}
      this.peer = null;
    }
    this.roomCode = null;
    this.isHost = false;
    this.mySeat = null;
    this.format = "2v2";
    this.seats = [null, null, null, null];
    this.pendingDraw12 = null;
    this.gameState = null;
  }

  // ==================== CREATE ROOM (HOST) ====================
  createRoom({ playerName, mode = "online", format = "2v2", customCode = null }) {
    this.destroy();
    this.mode = mode;
    this.format = format === "1v1" ? "1v1" : "2v2";
    this.isHost = true;
    this.playerName = (playerName || "HOST").trim().slice(0, 14).toUpperCase();
    this.roomCode = (customCode || generateRoomCode()).toUpperCase();
    this.mySeat = 0;
    this.seats = new Array(this.maxPlayers).fill(null);
    this.seats[0] = { clientId: this.clientId, name: this.playerName, connected: true, isHost: true };

    if (mode === "local") {
      this._initLocalHost();
      return;
    }

    if (typeof window.Peer !== "function") {
      this.cb.onError(t("errPeer"));
      return;
    }

    this.cb.onStatus(t("statusCreating", { code: this.roomCode }));
    const peerId = PEER_PREFIX + this.roomCode;
    this.peer = new window.Peer(peerId, { debug: 1 });

    this.peer.on("open", () => {
      this.cb.onStatus(t("statusReady", { code: this.roomCode }));
      this._emitLobby();
    });

    this.peer.on("connection", (conn) => {
      conn.on("data", (msg) => {
        if (msg && msg.clientId) {
          this.guestConns.set(msg.clientId, conn);
        }
        this._handleHostMessage(msg);
      });
      conn.on("close", () => {
        for (const [cid, c] of this.guestConns.entries()) {
          if (c === conn) {
            this.guestConns.delete(cid);
            this._handleGuestDisconnect(cid);
            break;
          }
        }
      });
      conn.on("error", () => {});
    });

    this.peer.on("error", (err) => {
      if (err && err.type === "unavailable-id") {
        // Retry with fresh code
        this.createRoom({ playerName: this.playerName, mode: "online", format: this.format });
        return;
      }
      this.cb.onError(`Connection error: ${err?.message || err?.type || "Unknown"}`);
    });
  }

  _initLocalHost() {
    this.bc = new BroadcastChannel(`hbal-bant-local-${this.roomCode}`);
    this.bc.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || msg.from === this.clientId) return;
      if (msg.to && msg.to !== "HOST") return;
      this._handleHostMessage(msg);
    };
    this.cb.onStatus(t("statusLocalReady", { code: this.roomCode }));
    this._emitLobby();
  }

  // ==================== JOIN ROOM (GUEST) ====================
  joinRoom({ roomCode, playerName, mode = "online" }) {
    this.destroy();
    const code = (roomCode || "").trim().toUpperCase();
    if (code.length < 3) {
      this.cb.onError(t("errCode"));
      return;
    }

    this.mode = mode;
    this.isHost = false;
    this.roomCode = code;
    this.playerName = (playerName || "PLAYER").trim().slice(0, 14).toUpperCase();

    if (mode === "local") {
      this._initLocalGuest();
      return;
    }

    if (typeof window.Peer !== "function") {
      this.cb.onError("Online multiplayer library (PeerJS) failed to load. Try Local 4-Tab mode or refresh.");
      return;
    }

    this.cb.onStatus(`JOINING ROOM ${this.roomCode}...`);
    this.peer = new window.Peer(undefined, { debug: 1 });

    this.peer.on("open", () => {
      const conn = this.peer.connect(PEER_PREFIX + this.roomCode, { reliable: true });
      this.hostConn = conn;

      const timeout = setTimeout(() => {
        if (this.mySeat === null) {
          this.cb.onError(`Could not find room ${this.roomCode}. Check the code or ask the host.`);
        }
      }, 9000);

      conn.on("open", () => {
        this._sendToHost({
          type: "JOIN",
          clientId: this.clientId,
          name: this.playerName,
        });
      });

      conn.on("data", (msg) => {
        clearTimeout(timeout);
        this._handleGuestMessage(msg);
      });

      conn.on("close", () => {
        clearTimeout(timeout);
        this.cb.onDisconnected("Disconnected from host.");
      });

      conn.on("error", (err) => {
        clearTimeout(timeout);
        this.cb.onError(`Room connection failed: ${err?.message || "Host unreachable"}`);
      });
    });

    this.peer.on("error", (err) => {
      this.cb.onError(`Network error: ${err?.message || err?.type || "Unknown"}`);
    });
  }

  _initLocalGuest() {
    this.bc = new BroadcastChannel(`hbal-bant-local-${this.roomCode}`);
    this.cb.onStatus(`JOINING LOCAL ROOM ${this.roomCode}...`);

    const timeout = setTimeout(() => {
      if (this.mySeat === null) {
        this.cb.onError(`No local host found for room ${this.roomCode}. Create the room in another tab first.`);
      }
    }, 3000);

    this.bc.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg || msg.from === this.clientId) return;
      if (msg.to && msg.to !== this.clientId && msg.to !== "ALL") return;
      clearTimeout(timeout);
      this._handleGuestMessage(msg);
    };

    this._sendToHost({
      type: "JOIN",
      clientId: this.clientId,
      name: this.playerName,
    });
  }

  // ==================== AI SEAT MANAGEMENT (HOST) ====================
  startSoloVsAI({ playerName, format = "2v2" }) {
    this.createRoom({ playerName, mode: "local", format });
    this.fillWithAI();
    this.startGame();
  }

  fillWithAI() {
    if (!this.isHost || this.gameState) return;
    let botIdx = 0;
    for (let i = 0; i < this.seats.length; i++) {
      if (!this.seats[i]) {
        const used = new Set(this.seats.filter(Boolean).map((s) => s.name));
        while (used.has(AI_NAMES[botIdx % AI_NAMES.length])) botIdx++;
        this.seats[i] = {
          clientId: `ai_${i}_${Math.random().toString(36).slice(2, 6)}`,
          name: AI_NAMES[botIdx % AI_NAMES.length],
          connected: true,
          isHost: false,
          isAI: true,
        };
        botIdx++;
      }
    }
    this._emitLobby();
  }

  toggleAISeat(seatIdx) {
    if (!this.isHost || this.gameState || seatIdx < 0 || seatIdx >= this.seats.length) return;
    const occ = this.seats[seatIdx];
    if (occ && occ.isAI) {
      this.seats[seatIdx] = null;
      this._emitLobby();
      return;
    }
    if (!occ) {
      const used = new Set(this.seats.filter(Boolean).map((s) => s.name));
      const name = AI_NAMES.find((n) => !used.has(n)) || `BOT ${seatIdx + 1}`;
      this.seats[seatIdx] = {
        clientId: `ai_${seatIdx}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        connected: true,
        isHost: false,
        isAI: true,
      };
      this._emitLobby();
    }
  }

  _scheduleAITurn() {
    this._clearAiTimer();
    if (!this.isHost || !this.gameState || this.gameState.phase !== "PLAYING") return;
    const seat = this.gameState.currentSeat;
    const occupant = this.seats[seat];
    if (!occupant || !occupant.isAI) return;

    const ev = this.gameState.lastEvent;
    let baseDelay = 1850; // comfortable human thinking speed
    if (ev?.type === "ROUND_DEALT") {
      baseDelay = 2450;
    } else if (ev?.type === "PLAY") {
      const capEv = (ev.events || []).find((e) => e.type === "CAPTURE");
      const eatenCount = capEv?.captured?.length || 0;
      const hasBigEvent = (ev.events || []).some((e) => e.type !== "DROP" && e.type !== "CAPTURE");
      if (hasBigEvent) baseDelay = 2850 + Math.max(0, eatenCount - 1) * 200;
      else if (ev.didCapture) baseDelay = 2350 + Math.max(0, eatenCount - 1) * 220;
    }
    const mult = this.speed === "fast" ? 0.55 : 1;
    const delay = Math.round(baseDelay * mult);

    this.aiTimer = setTimeout(() => {
      this.aiTimer = null;
      if (!this.gameState || this.gameState.phase !== "PLAYING") return;
      if (this.gameState.currentSeat !== seat) return;
      const pub = getPublicStateForSeat(this.gameState, seat);
      const cardId = chooseAiCard(pub, seat);
      if (!cardId) return;
      const res = playCard(this.gameState, seat, cardId);
      if (res.ok) {
        this._broadcastGameState();
      }
    }, delay);
  }

  // ==================== CLIENT ACTIONS ====================
  switchSeat(targetSeat) {
    if (this.isHost) {
      this._handleHostMessage({ type: "SWITCH_SEAT", clientId: this.clientId, targetSeat });
    } else {
      this._sendToHost({ type: "SWITCH_SEAT", clientId: this.clientId, targetSeat });
    }
  }

  renamePlayer(newName) {
    const clean = (newName || "").trim().slice(0, 14).toUpperCase();
    if (!clean) return;
    this.playerName = clean;
    if (this.isHost) {
      this._handleHostMessage({ type: "RENAME", clientId: this.clientId, name: clean });
    } else {
      this._sendToHost({ type: "RENAME", clientId: this.clientId, name: clean });
    }
  }

  _startMatchWithDraw12() {
    this._clearAiTimer();
    const seed = Date.now() ^ Math.floor(Math.random() * 1e9);
    const initialNames = this.seats.map((s) => s?.name || "PLAYER");
    const draw12 = runDraw12({ players: initialNames, format: this.format, seed });

    // Keep players in their ORIGINAL lobby seating during the 12-draw animation
    // so teammates aren't already sitting across from each other before the draw reveals them!
    this.pendingDraw12 = { draw12, seed };
    this.gameState = createInitialGameState({
      players: initialNames,
      format: this.format,
      seed,
      startingDealer: draw12.winners[0],
      draw12,
    });
    this._broadcastGameState();
  }

  startGame() {
    if (!this.isHost) return;
    if (this.seats.some((s) => !s)) {
      this.cb.onError(t("errNeedPlayers", { n: this.seats.length }));
      return;
    }
    this._startMatchWithDraw12();
  }

  requestFinishDraw12() {
    if (!this.isHost || !this.gameState || this.gameState.phase !== "DRAW_12") return;
    const pending = this.pendingDraw12;
    this.pendingDraw12 = null;

    if (pending && pending.draw12) {
      const { draw12, seed } = pending;
      // NOW move the 1st & 2nd players who drew 12 across from each other as Team A (seats 0 & 2)
      this.seats = draw12.orderedSlots.map((origIdx) => this.seats[origIdx]);
      this.mySeat = this.seats.findIndex((s) => s && s.clientId === this.clientId);

      for (let seat = 0; seat < this.seats.length; seat++) {
        const occ = this.seats[seat];
        if (occ && !occ.isAI && occ.clientId !== this.clientId) {
          this._sendToGuest(occ.clientId, { type: "SEAT_ASSIGNED", seat });
        }
      }

      const orderedNames = this.seats.map((s) => s?.name || "PLAYER");
      this.gameState = createInitialGameState({
        players: orderedNames,
        format: this.format,
        seed,
        startingDealer: draw12.startingDealer,
        draw12: null,
      });
      this._broadcastGameState();
      return;
    }

    if (finishDraw12(this.gameState)) {
      this._broadcastGameState();
    }
  }

  playCard(cardId) {
    if (this.isHost) {
      this._handleHostMessage({ type: "PLAY_CARD", clientId: this.clientId, cardId });
    } else {
      this._sendToHost({ type: "PLAY_CARD", clientId: this.clientId, cardId });
    }
  }

  requestNextDeal() {
    if (this.isHost) {
      this._handleHostMessage({ type: "NEXT_DEAL", clientId: this.clientId });
    } else {
      this._sendToHost({ type: "NEXT_DEAL", clientId: this.clientId });
    }
  }

  requestNewMatch() {
    if (!this.isHost) return;
    this._startMatchWithDraw12();
  }

  // ==================== HOST MESSAGE HANDLER ====================
  _handleHostMessage(msg) {
    if (!msg || !msg.type) return;

    if (msg.type === "JOIN") {
      // Check if client already seated
      let seatIdx = this.seats.findIndex((s) => s && s.clientId === msg.clientId);
      if (seatIdx === -1) {
        if (this.gameState) {
          this._sendToGuest(msg.clientId, { type: "ERROR", message: t("errStarted") });
          return;
        }
        seatIdx = this.seats.findIndex((s) => s === null);
        if (seatIdx === -1) {
          // If a bot is holding a seat in the waiting room, let the real friend replace the bot!
          seatIdx = this.seats.findIndex((s) => s && s.isAI);
        }
        if (seatIdx === -1) {
          this._sendToGuest(msg.clientId, {
            type: "ERROR",
            message: t("errFull", { n: this.seats.length }),
          });
          return;
        }
        this.seats[seatIdx] = {
          clientId: msg.clientId,
          name: (msg.name || "PLAYER").slice(0, 14).toUpperCase(),
          connected: true,
          isHost: false,
        };
      } else {
        this.seats[seatIdx].connected = true;
      }

      this._sendToGuest(msg.clientId, {
        type: "WELCOME",
        seat: seatIdx,
        roomCode: this.roomCode,
        format: this.format,
      });
      this._emitLobby();
      if (this.gameState) {
        this._sendToGuest(msg.clientId, {
          type: "GAME_STATE",
          seat: seatIdx,
          state: getPublicStateForSeat(this.gameState, seatIdx),
        });
      }
      return;
    }

    if (msg.type === "RENAME") {
      if (this.gameState) return;
      const curSeat = this.seats.findIndex((s) => s && s.clientId === msg.clientId);
      const clean = (msg.name || "").trim().slice(0, 14).toUpperCase();
      if (curSeat === -1 || !clean) return;
      this.seats[curSeat].name = clean;
      this._emitLobby();
      return;
    }

    if (msg.type === "SWITCH_SEAT") {
      if (this.gameState) return;
      const curSeat = this.seats.findIndex((s) => s && s.clientId === msg.clientId);
      const target = msg.targetSeat;
      if (curSeat === -1 || target < 0 || target >= this.seats.length || this.seats[target] !== null) return;
      this.seats[target] = this.seats[curSeat];
      this.seats[curSeat] = null;
      if (msg.clientId === this.clientId) {
        this.mySeat = target;
      } else {
        this._sendToGuest(msg.clientId, { type: "SEAT_ASSIGNED", seat: target });
      }
      this._emitLobby();
      return;
    }

    if (msg.type === "PLAY_CARD") {
      if (!this.gameState) return;
      const seat = this.seats.findIndex((s) => s && s.clientId === msg.clientId);
      if (seat === -1) return;
      const res = playCard(this.gameState, seat, msg.cardId);
      if (!res.ok) {
        if (msg.clientId === this.clientId) {
          this.cb.onError(res.error);
        } else {
          this._sendToGuest(msg.clientId, { type: "ERROR", message: res.error });
        }
        return;
      }
      this._broadcastGameState();
      return;
    }

    if (msg.type === "NEXT_DEAL") {
      if (!this.gameState || this.gameState.phase !== "DEAL_SUMMARY") return;
      startNewDeal(this.gameState);
      this._broadcastGameState();
    }
  }

  _handleGuestDisconnect(clientId) {
    const seatIdx = this.seats.findIndex((s) => s && s.clientId === clientId);
    if (seatIdx === -1) return;
    if (!this.gameState) {
      this.seats[seatIdx] = null;
    } else {
      this.seats[seatIdx].connected = false;
    }
    this._emitLobby();
  }

  // ==================== GUEST MESSAGE HANDLER ====================
  _handleGuestMessage(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === "WELCOME") {
      this.mySeat = msg.seat;
      if (msg.format) this.format = msg.format;
      this.cb.onStatus(`CONNECTED TO ROOM ${this.roomCode}`);
    } else if (msg.type === "SEAT_ASSIGNED") {
      this.mySeat = msg.seat;
    } else if (msg.type === "LOBBY_STATE") {
      if (msg.format) this.format = msg.format;
      this.cb.onLobbyUpdate({
        roomCode: this.roomCode,
        mode: this.mode,
        format: this.format,
        isHost: false,
        mySeat: this.mySeat,
        seats: msg.seats,
      });
    } else if (msg.type === "GAME_STATE") {
      this.mySeat = msg.seat;
      this.cb.onGameState({
        roomCode: this.roomCode,
        isHost: false,
        mySeat: this.mySeat,
        state: msg.state,
      });
    } else if (msg.type === "ERROR") {
      this.cb.onError(msg.message);
    }
  }

  // ==================== LOW-LEVEL SENDERS ====================
  _sendToHost(payload) {
    const wrapped = { ...payload, from: this.clientId, to: "HOST" };
    if (this.mode === "local" && this.bc) {
      this.bc.postMessage(wrapped);
    } else if (this.hostConn && this.hostConn.open) {
      this.hostConn.send(wrapped);
    }
  }

  _sendToGuest(clientId, payload) {
    const wrapped = { ...payload, from: this.clientId, to: clientId };
    if (this.mode === "local" && this.bc) {
      this.bc.postMessage(wrapped);
    } else {
      const conn = this.guestConns.get(clientId);
      if (conn && conn.open) {
        conn.send(wrapped);
      }
    }
  }

  _emitLobby() {
    const publicSeats = this.seats.map((s) =>
      s ? { name: s.name, connected: s.connected, isHost: !!s.isHost, isAI: !!s.isAI } : null
    );
    // Notify host UI
    this.cb.onLobbyUpdate({
      roomCode: this.roomCode,
      mode: this.mode,
      format: this.format,
      isHost: true,
      mySeat: this.mySeat,
      seats: publicSeats,
    });
    // Notify all guests
    for (const s of this.seats) {
      if (s && !s.isAI && s.clientId !== this.clientId) {
        this._sendToGuest(s.clientId, {
          type: "LOBBY_STATE",
          format: this.format,
          seats: publicSeats,
        });
      }
    }
  }

  _broadcastGameState() {
    for (let seat = 0; seat < this.seats.length; seat++) {
      const occupant = this.seats[seat];
      if (!occupant || occupant.isAI) continue;
      const pub = getPublicStateForSeat(this.gameState, seat);
      if (occupant.clientId === this.clientId) {
        this.cb.onGameState({
          roomCode: this.roomCode,
          isHost: true,
          mySeat: seat,
          state: pub,
        });
      } else {
        this._sendToGuest(occupant.clientId, {
          type: "GAME_STATE",
          seat,
          state: pub,
        });
      }
    }
    this._scheduleAITurn();
  }
}
