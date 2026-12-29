// Hbal o Bant — Main UI Controller (Lobby + 2v2 Table + Calculator)
import { getCapturePreview, teamOfSeat } from "./engine.js";
import { ICONS, renderCardHTML, renderCardBackHTML, preloadDeckImages } from "./cards.js";
import { sound } from "./audio.js";
import { RoomManager } from "./network.js";
import { initCalculator } from "./calculator.js";
import {
  animatePlayMove,
  animateLeftoverCollect,
  animateDealRound,
  runDraw12Animation,
  showCallout,
  runMaklaCountAnimation,
  animateTokenTransfer,
} from "./animator.js";
import { t, setLang, getLang, formatBonus, formatQaa, applyStaticTranslations } from "./i18n.js";

const $ = (sel) => document.querySelector(sel);

const appState = {
  view: "LOBBY", // LOBBY | WAITING | GAME | CALCULATOR
  mode: "online", // online | local
  format: "2v2", // 2v2 | 1v1
  roomCode: null,
  isHost: false,
  mySeat: null,
  seats: [null, null, null, null],
  game: null,
  hoveredCardId: null,
  historyOpen: false,
  rulesOpen: false,
  statusMsg: "",
  errorMsg: "",
  lastSoundSeq: 0,
  lastAnimKey: null,
  lastRoundKey: null,
  lastDraw12Key: null,
  cancelDraw12Anim: null,
  lastDealSummaryKey: null,
  cancelMaklaAnim: null,
  countingMountTimer: null,
  autoNextDealTimer: null,
  lastGameOverKey: null,
  gameOverTimer: null,
  speed: "normal",
  domKeys: {},
  tableSlots: new Array(10).fill(null),
};

const room = new RoomManager({
  onLobbyUpdate(payload) {
    appState.roomCode = payload.roomCode;
    appState.mode = payload.mode;
    appState.format = payload.format || "2v2";
    appState.isHost = payload.isHost;
    appState.mySeat = payload.mySeat;
    appState.seats = payload.seats;
    appState.errorMsg = "";
    if (!appState.game) {
      appState.view = "WAITING";
    }
    render();
  },
  onGameState(payload) {
    // Snapshot exact positions of table cards BEFORE re-rendering so captures land directly on top of the eaten card!
    const prevCardRects = new Map();
    document.querySelectorAll("#tableCards .mcard[data-card-id]").forEach((el) => {
      prevCardRects.set(el.dataset.cardId, el.getBoundingClientRect());
    });

    const prevGame = appState.game;
    appState.roomCode = payload.roomCode;
    appState.isHost = payload.isHost;
    appState.mySeat = payload.mySeat;
    appState.game = payload.state;
    appState.hoveredCardId = null;
    appState.errorMsg = "";
    appState.view = "GAME";
    preloadDeckImages();
    triggerEventSound(payload.state);
    render();
    requestAnimationFrame(() => {
      triggerEventAnimation(prevGame, payload.state, payload.mySeat, prevCardRects);
    });
  },
  onStatus(msg) {
    appState.statusMsg = msg;
    appState.errorMsg = "";
    renderStatus();
  },
  onError(msg) {
    appState.errorMsg = msg;
    renderStatus();
  },
  onDisconnected(msg) {
    appState.errorMsg = msg;
    appState.view = "LOBBY";
    appState.game = null;
    appState.roomCode = null;
    render();
  },
});

function triggerEventSound(game) {
  if (!game || !game.history || !game.history.length) return;
  const latestSeq = game.history[0].seq;
  if (latestSeq === appState.lastSoundSeq) return;
  appState.lastSoundSeq = latestSeq;

  const ev = game.lastEvent;
  if (!ev || ev.type !== "PLAY") {
    if (game.winnerTeam !== null) sound.playWin();
    return;
  }
  const types = new Set((ev.events || []).map((e) => e.type));
  if (types.has("TWO_7BAL")) {
    sound.playTwoHbel();
  } else if (types.has("7BEL") || types.has("9A3A_12") || types.has("9A3A_1") || types.has("NO_9A3A")) {
    sound.playHbel();
  } else if (types.has("DERBA")) {
    sound.playDerba();
  } else if (types.has("MISSA")) {
    sound.playMissa();
  } else if (ev.didCapture) {
    sound.playCapture();
  } else {
    sound.playDrop();
  }
}

function triggerEventAnimation(prevGame, game, mySeat, prevCardRects = new Map()) {
  if (!game || game.phase === "DRAW_12" || !game.lastEvent) return;
  const ev = game.lastEvent;
  const speedMult = appState.speed === "fast" ? 0.6 : 1;

  // Check if a new round was dealt
  const roundKey = `${game.dealNumber}-${game.roundIndex}`;
  if (appState.lastRoundKey !== roundKey) {
    appState.lastRoundKey = roundKey;
    const dealerName = game.players[game.dealerSeat]?.name || "LWZ3";
    const totalRounds = game.totalRounds || 3;
    const isLastRound = game.roundIndex === totalRounds - 1;
    const cardsInRound = game.roundDealCounts
      ? game.roundDealCounts[game.roundIndex]
      : game.roundIndex === 0
      ? 4
      : 3;
    sound.playDealRound(cardsInRound);
    if (isLastRound) {
      sound.playVoice("tar7_l9a3a", getLang());
    } else if (game.roundBonuses && game.roundBonuses.length) {
      const hasTringa = game.roundBonuses.some((b) => b.type === "TRINGA");
      const hasDouble = game.roundBonuses.some((b) => b.type === "DOUBLE_RONDA");
      if (hasTringa) sound.playVoice("tringa", getLang());
      else if (hasDouble) sound.playVoice("double_ronda", getLang());
      else sound.playVoice("ronda", getLang());
    }
    showCallout(
      isLastRound ? t("tar7L9a3a") : t("roundOf", { r: game.roundIndex + 1, t: totalRounds }),
      t("cardsDealer", { c: cardsInRound, dealer: dealerName }),
      isLastRound ? "gold" : "emerald"
    );
    const dealerRelPos = getRelativePos(game.dealerSeat, mySeat, game.playerCount);
    const dealDelayMs = ev.type === "PLAY" ? (ev.didCapture ? 850 : 380) : 0;
    animateDealRound({
      dealerRelPos,
      playerCount: game.playerCount,
      cardsPerPlayer: cardsInRound,
      delayMs: dealDelayMs,
      speedMult,
    });
  }

  if (ev.type !== "PLAY" || !ev.card) return;
  const seq = game.history?.[0]?.seq ?? 0;
  const animKey = `${game.dealNumber}-${game.roundIndex}-${seq}-${ev.card.id}`;
  if (appState.lastAnimKey === animKey) return;
  appState.lastAnimKey = animKey;

  const relPos = getRelativePos(ev.seat, mySeat, game.playerCount);
  const capEvent = (ev.events || []).find((e) => e.type === "CAPTURE");
  const capturedCards = capEvent?.captured || [];
  const holderSeat = capEvent?.holderSeat ?? ev.seat;
  const holderRelPos = getRelativePos(holderSeat, mySeat, game.playerCount);
  const actorName = game.players[ev.seat]?.name || "PLAYER";

  const leftoverEv = (ev.events || []).find((e) => e.type === "LEFTOVER_COLLECT");
  const isFinalMissWithLeftover = !ev.didCapture && leftoverEv && leftoverEv.cards?.length;

  if (isFinalMissWithLeftover) {
    // Dealer didn't hit on the final card: put the card down cleanly on the table, pause so everyone sees it,
    // then the last capturer sweeps ALL remaining cards (including that dropped card)!
    const collectorRelPos = getRelativePos(leftoverEv.seat, mySeat, game.playerCount);
    const leftoverHolderRelPos = getRelativePos(leftoverEv.holderSeat ?? leftoverEv.seat, mySeat, game.playerCount);
    const collectorName = game.players[leftoverEv.seat]?.name || "L3AB";
    animateLeftoverCollect({
      cards: leftoverEv.cards,
      prevCardRects,
      collectorRelPos,
      holderRelPos: leftoverHolderRelPos,
      holderSeat: leftoverEv.holderSeat ?? leftoverEv.seat,
      collectorName,
      delayMs: 1100, // 380ms put-down flight + ~720ms clear rest on table before sweep
      droppedCard: ev.card,
      dropFromRelPos: relPos,
      dropEvents: ev.events || [],
      dropActorName: actorName,
      speedMult,
    });
  } else {
    animatePlayMove({
      relativePos: relPos,
      holderRelPos,
      holderSeat,
      card: ev.card,
      didCapture: !!ev.didCapture,
      capturedCards,
      prevCardRects,
      actorSeat: ev.seat,
      events: ev.events || [],
      actorName,
      speedMult,
    });

    // End-of-deal leftover collection after a final capture: sweep remaining table cards!
    if (leftoverEv && leftoverEv.cards?.length) {
      const collectorRelPos = getRelativePos(leftoverEv.seat, mySeat, game.playerCount);
      const leftoverHolderRelPos = getRelativePos(leftoverEv.holderSeat ?? leftoverEv.seat, mySeat, game.playerCount);
      const collectorName = game.players[leftoverEv.seat]?.name || "L3AB";
      const playDurMs = 300 + Math.max(0, capturedCards.length - 1) * 260 + 280 + 360 + 80;
      animateLeftoverCollect({
        cards: leftoverEv.cards,
        prevCardRects,
        collectorRelPos,
        holderRelPos: leftoverHolderRelPos,
        holderSeat: leftoverEv.holderSeat ?? leftoverEv.seat,
        collectorName,
        delayMs: playDurMs,
        speedMult,
      });
    }
  }

  // Highlight the newly landed card on table if it was a drop
  if (!ev.didCapture) {
    const tableCard = document.querySelector(`#tableCards .mcard[data-card-id="${ev.card.id}"]`);
    if (tableCard) {
      tableCard.classList.add("is-just-landed");
    }
  }

  // Animate physical rocks (bount) & sticks (7bel) flying between Bank and team trays!
  if (prevGame && prevGame.teams && game.teams) {
    const myTeamIdx = teamOfSeat(mySeat ?? 0);
    [0, 1].forEach((teamIdx) => {
      const prevT = prevGame.teams[teamIdx];
      const nextT = game.teams[teamIdx];
      if (!prevT || !nextT) return;
      const traySel = teamIdx === myTeamIdx ? "#myTokens" : "#oppTokens";

      const dBount = nextT.bount - prevT.bount;
      const dHbel = nextT.hbel - prevT.hbel;

      if (dBount > 0) {
        animateTokenTransfer({ tokenType: "bount", count: dBount, fromSelector: "#bankTray", toSelector: traySel, speedMult });
      } else if (dBount < 0) {
        animateTokenTransfer({ tokenType: "bount", count: Math.abs(dBount), fromSelector: traySel, toSelector: "#bankTray", speedMult });
      }

      if (dHbel > 0) {
        animateTokenTransfer({ tokenType: "hbel", count: dHbel, fromSelector: "#bankTray", toSelector: traySel, speedMult });
      } else if (dHbel < 0) {
        animateTokenTransfer({ tokenType: "hbel", count: Math.abs(dHbel), fromSelector: traySel, toSelector: "#bankTray", speedMult });
      }
    });
  }
}

function renderStatus() {
  const errEl = $("#toastError");
  if (errEl) {
    errEl.textContent = appState.errorMsg || "";
    errEl.style.display = appState.errorMsg ? "block" : "none";
  }
  const stEl = $("#lobbyStatus");
  if (stEl) {
    stEl.textContent = appState.statusMsg || "";
  }
}

// Perspective rotation: viewer is always South (bottom)
// Returns [southSeat, eastSeat, northSeat, westSeat] for 2v2
function getPerspectiveSeats(mySeat) {
  const base = mySeat ?? 0;
  return [base, (base + 1) % 4, (base + 2) % 4, (base + 3) % 4];
}

// Relative UI position (0=South, 1=East, 2=North, 3=West) for animations
function getRelativePos(seat, mySeat, playerCount = 4) {
  const base = mySeat ?? 0;
  if (playerCount === 2) return seat === base ? 0 : 2;
  return (seat - base + 4) % 4;
}

function getEventBannerText(game) {
  if (!game || !game.lastEvent) return "";
  const ev = game.lastEvent;
  if (ev.type === "ROUND_DEALT") {
    const dealer = game.players[ev.dealerSeat]?.name || "LWZ3";
    const totalRounds = game.totalRounds || 3;
    const roundTitle = ev.round === totalRounds ? "TAR7 L9A3A" : `JAWLA ${ev.round}/${totalRounds}`;
    const bonuses = ev.bonuses?.length
      ? ` · ${ev.bonuses.map((b) => `${game.players[b.seat].name} (${b.label})`).join(", ")}`
      : "";
    return `${roundTitle} — WZ3HA ${dealer}${bonuses}`;
  }
  if (ev.type === "PLAY") {
    const actor = game.players[ev.seat]?.name || "L3AB";
    const tags = [];
    for (const sub of ev.events || []) {
      if (sub.type === "DERBA") tags.push("DERBA! +1 BOUNT");
      else if (sub.type === "7BEL") tags.push("7BEL! +1 7BEL");
      else if (sub.type === "TWO_7BAL") tags.push("2 7BAL! +2 7BEL");
      else if (sub.type === "MISSA") tags.push("MISSA! +1 BOUNT");
      else if (sub.type === "9A3A_12") tags.push("9A3A B 12! +1 7BEL");
      else if (sub.type === "9A3A_1") tags.push("9A3A B 1! L'KHASM +1 7BEL");
      else if (sub.type === "NO_9A3A") tags.push("MA KAYNACH 9A3A! L'KHASM +1 7BEL");
    }
    if (tags.length) return `${actor}: ${tags.join(" · ")}`;
    return ev.didCapture
      ? `${actor} KLA B'${ev.card.rank}`
      : `${actor} 7AT ${ev.card.rank}`;
  }
  return "";
}

function render() {
  const lobbyView = $("#lobbyView");
  const waitingView = $("#waitingView");
  const gameView = $("#gameView");
  const calcView = $("#calculatorView");

  lobbyView.style.display = appState.view === "LOBBY" ? "flex" : "none";
  waitingView.style.display = appState.view === "WAITING" ? "flex" : "none";
  gameView.style.display = appState.view === "GAME" ? "flex" : "none";
  calcView.style.display = appState.view === "CALCULATOR" ? "block" : "none";

  // Top nav mode buttons + inline game controls
  $("#navPlayBtn").classList.toggle("is-active", appState.view !== "CALCULATOR");
  $("#navCalcBtn").classList.toggle("is-active", appState.view === "CALCULATOR");
  const gameNavTools = $("#gameNavTools");
  if (gameNavTools) {
    gameNavTools.style.display = appState.view === "GAME" ? "inline-flex" : "none";
  }

  renderStatus();

  if (appState.view !== "GAME") {
    const overlay = $("#tableOverlay");
    if (overlay) overlay.style.display = "none";
  }

  if (appState.view === "WAITING") {
    renderWaitingRoom();
  } else if (appState.view === "GAME") {
    renderGameTable();
  }
}

function renderWaitingRoom() {
  const is1v1 = appState.format === "1v1";
  const maxPlayers = is1v1 ? 2 : 4;
  const filledCount = appState.seats.filter(Boolean).length;
  $("#waitRoomCode").textContent = appState.roomCode || "----";
  $("#waitFormatPill").textContent = is1v1 ? "1V1" : "2V2";
  $("#waitModePill").textContent = appState.mode === "local" ? t("localPill") : t("onlinePill");
  $("#waitCount").textContent = t("playersCount", { count: filledCount, max: maxPlayers });

  const waitSub = $("#waitSub");
  if (waitSub) {
    waitSub.textContent = is1v1 ? t("waitSub1v1") : t("waitSub2v2");
  }

  const myWaitTeam = appState.mySeat !== null ? teamOfSeat(appState.mySeat) : 0;
  const seatLabels = is1v1
    ? [
        { seat: 1, pos: "NORTH", team: t("playerN", { n: 2 }) },
        { seat: 0, pos: "SOUTH", team: t("playerN", { n: 1 }) },
      ]
    : [
        { seat: 2, pos: "NORTH", team: teamOfSeat(2) === myWaitTeam ? t("teamUs") : t("teamThem") },
        { seat: 3, pos: "WEST", team: teamOfSeat(3) === myWaitTeam ? t("teamUs") : t("teamThem") },
        { seat: 1, pos: "EAST", team: teamOfSeat(1) === myWaitTeam ? t("teamUs") : t("teamThem") },
        { seat: 0, pos: "SOUTH", team: teamOfSeat(0) === myWaitTeam ? t("teamUs") : t("teamThem") },
      ];

  const grid = $("#seatDiagram");
  grid.classList.toggle("is-1v1", is1v1);
  grid.innerHTML = seatLabels
    .map(({ seat, pos, team }) => {
      const occ = appState.seats[seat];
      const isMe = seat === appState.mySeat;
      const teamCls = teamOfSeat(seat) === 0 ? "team-a" : "team-b";
      if (occ) {
        const canRemoveAi = appState.isHost && occ.isAI;
        if (canRemoveAi) {
          return `
            <button class="lobby-seat is-filled is-ai ${teamCls}" data-remove-ai="${seat}" data-pos="${pos.toLowerCase()}">
              <span class="seat-team-tag">${team} · ${t("seatN", { n: seat + 1 })}</span>
              <strong class="seat-player-name">${occ.name}</strong>
              <span class="seat-sub">${t("botRemove")}</span>
            </button>
          `;
        }
        return `
          <div class="lobby-seat is-filled ${occ.isAI ? "is-ai" : ""} ${teamCls} ${isMe ? "is-me" : ""}" data-pos="${pos.toLowerCase()}">
            <span class="seat-team-tag">${team} · ${t("seatN", { n: seat + 1 })}</span>
            <strong class="seat-player-name">${occ.name}${isMe ? ` ${t("youTag")}` : ""}</strong>
            <span class="seat-sub">${occ.isHost ? t("hostTag") : occ.isAI ? t("botTag") : t("readyTag")}</span>
          </div>
        `;
      }
      if (appState.isHost) {
        return `
          <div class="lobby-seat is-open ${teamCls}" data-seat="${seat}" data-pos="${pos.toLowerCase()}">
            <span class="seat-team-tag">${team} · ${t("seatN", { n: seat + 1 })}</span>
            <strong class="seat-player-name">${t("openSeat")}</strong>
            <span class="seat-sub">${t("clickToSit")}</span>
            <button type="button" class="seat-add-bot-btn" data-add-ai="${seat}">${t("addBotBtn")}</button>
          </div>
        `;
      }
      return `
        <button class="lobby-seat is-open ${teamCls}" data-seat="${seat}" data-pos="${pos.toLowerCase()}">
          <span class="seat-team-tag">${team} · ${t("seatN", { n: seat + 1 })}</span>
          <strong class="seat-player-name">${t("openSeat")}</strong>
          <span class="seat-sub">${t("clickToSit")}</span>
        </button>
      `;
    })
    .join("");

  grid.querySelectorAll(".lobby-seat.is-open").forEach((el) => {
    el.addEventListener("click", () => {
      room.switchSeat(Number(el.dataset.seat));
    });
  });

  grid.querySelectorAll("button[data-add-ai]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      room.toggleAISeat(Number(btn.dataset.addAi));
    });
  });

  grid.querySelectorAll("button[data-remove-ai]").forEach((btn) => {
    btn.addEventListener("click", () => {
      room.toggleAISeat(Number(btn.dataset.removeAi));
    });
  });

  const fillBtn = $("#fillAiBtn");
  if (appState.isHost && filledCount < maxPlayers) {
    fillBtn.style.display = "inline-flex";
    fillBtn.textContent = !is1v1 && filledCount === 3 ? t("fillBots3v1") : t("fillBots");
  } else {
    fillBtn.style.display = "none";
  }

  const waitNameInput = $("#waitNameInput");
  if (waitNameInput && document.activeElement !== waitNameInput && appState.mySeat !== null) {
    waitNameInput.value = appState.seats[appState.mySeat]?.name || "";
  }

  const startBtn = $("#startGameBtn");
  if (appState.isHost) {
    startBtn.style.display = "inline-flex";
    startBtn.disabled = filledCount < maxPlayers;
    startBtn.textContent =
      filledCount < maxPlayers
        ? t("waitingMore", { n: maxPlayers - filledCount })
        : is1v1
        ? t("start1v1")
        : t("start2v2");
  } else {
    startBtn.style.display = "none";
  }
}

function renderGameTable() {
  const g = appState.game;
  if (!g) return;

  const is1v1 = g.playerCount === 2;
  const totalRounds = g.totalRounds || 3;
  const arenaEl = $(".table-arena");
  if (arenaEl) arenaEl.classList.toggle("is-1v1", is1v1);

  const southSeat = appState.mySeat ?? 0;
  const [_, eastSeat, northSeat, westSeat] = is1v1
    ? [southSeat, null, (southSeat + 1) % 2, null]
    : getPerspectiveSeats(southSeat);
  const myPlayer = g.players[southSeat];
  const isMyTurn = g.phase === "PLAYING" && g.currentSeat === southSeat;

  // Center meta strip (ultra-clean, minimal text)
  const isLastRound = g.roundIndex === totalRounds - 1;
  const metaDealEl = $("#metaDeal");
  if (g.phase === "DRAW_12") {
    metaDealEl.textContent = "";
    metaDealEl.style.display = "none";
  } else {
    metaDealEl.style.display = "inline-flex";
    metaDealEl.textContent = isLastRound ? t("tar7L9a3a") : `${g.roundIndex + 1}/${totalRounds}`;
  }
  const metaDealerEl = $("#metaDealer");
  if (metaDealerEl) metaDealerEl.style.display = "none";

  const metaTurnEl = $("#metaTurn");
  if (isMyTurn) {
    metaTurnEl.textContent = t("yourTurn");
    metaTurnEl.style.display = "inline-flex";
  } else {
    metaTurnEl.textContent = "";
    metaTurnEl.style.display = "none";
  }
  metaTurnEl.classList.toggle("is-my-turn", isMyTurn);

  // Chain badge (compact)
  const chainEl = $("#chainBadge");
  if (g.chain && g.chain.count >= 2) {
    chainEl.textContent =
      g.chain.count === 2
        ? t("derbaShort", { rank: g.chain.rank })
        : t("hbelShort", { rank: g.chain.rank });
    chainEl.style.display = "inline-flex";
  } else {
    chainEl.style.display = "none";
  }

  // Keep table clean — no verbose sentence banner on the felt
  $("#eventBanner").textContent = "";

  // Squeezed, tight organic cluster around the center so rocks & sticks sit together like a real pile
  const SCATTER_SLOTS = [
    { x: 46, y: 44, r: -24, s: 1.0 },
    { x: 58, y: 38, r: 38, s: 0.96 },
    { x: 36, y: 54, r: -14, s: 1.04 },
    { x: 64, y: 54, r: 58, s: 0.96 },
    { x: 48, y: 60, r: -46, s: 1.02 },
    { x: 34, y: 36, r: 22, s: 0.94 },
    { x: 54, y: 26, r: 35, s: 1.0 },
    { x: 68, y: 42, r: -58, s: 0.98 },
    { x: 42, y: 30, r: 18, s: 1.04 },
    { x: 60, y: 66, r: -35, s: 0.95 },
    { x: 28, y: 46, r: 50, s: 0.98 },
    { x: 50, y: 48, r: -19, s: 1.02 },
    { x: 72, y: 56, r: 72, s: 0.95 },
    { x: 38, y: 66, r: -40, s: 0.98 },
  ];

  const renderMessyPieces = (rockCount, stickCount, seedOffset = 0) => {
    const items = [];
    // Interleave rocks and sticks naturally so they mix together organically
    const maxN = Math.max(rockCount, stickCount);
    for (let i = 0; i < maxN; i++) {
      if (i < rockCount) items.push({ kind: "rock", svg: ICONS.bount });
      if (i < stickCount) items.push({ kind: "stick", svg: ICONS.hbel });
    }
    if (!items.length) return `<span class="token-empty">—</span>`;
    return items
      .map((item, idx) => {
        const slot = SCATTER_SLOTS[(idx + seedOffset) % SCATTER_SLOTS.length];
        const extraRot = item.kind === "stick" ? slot.r * 1.4 : slot.r;
        return `<span class="phys-token phys-${item.kind} is-scattered" style="left:${slot.x}%;top:${slot.y}%;transform:translate(-50%,-50%) rotate(${Math.round(extraRot)}deg) scale(${slot.s});">${item.svg}</span>`;
      })
      .join("");
  };

  // Helper to render physical messy pile of rocks (bount) & sticks (7bel) for a team
  const renderTokenPileHTML = (team, label, teamCls, trayId, seedOffset) => {
    const hasBank = team.defa3Sghir > 0 || team.defa3Kbir > 0;
    return `
      <div class="token-tray ${teamCls}" id="${trayId}" title="${label}: ${team.bount} ${t("bountUnit")}, ${team.hbel} ${t("hbelUnit")}">
        ${team.endgameLimit ? `<div class="token-tray-head"><span class="hud-limit-tag">${t("limitTag", { n: team.bountsToWin })}</span></div>` : ""}
        <div class="token-scatter">${renderMessyPieces(Math.min(8, team.bount), Math.min(6, team.hbel), seedOffset)}</div>
        ${
          hasBank
            ? `<div class="token-batches">
                ${team.defa3Sghir ? `<span class="batch-chip">${ICONS.sghir} ${t("sghirShort")}</span>` : ""}
                ${team.defa3Kbir ? `<span class="batch-chip">${ICONS.kbir} ${t("kbirShort")}</span>` : ""}
              </div>`
            : ""
        }
      </div>
    `;
  };

  const myTeamIdx = teamOfSeat(southSeat);
  const oppTeamIdx = myTeamIdx === 0 ? 1 : 0;
  const remRocks = Math.max(0, 8 - g.teams[0].bount - g.teams[1].bount);
  const remSticks = Math.max(0, 6 - g.teams[0].hbel - g.teams[1].hbel);
  const bankTrayHTML = `
    <div class="token-tray is-bank" id="bankTray" title="L'Banka: ${remRocks}/8 7jar o ${remSticks}/6 3wad">
      <div class="token-scatter is-bank-scatter">${renderMessyPieces(remRocks, remSticks, 3)}</div>
    </div>
  `;

  // Helper to build natural fan transform for N cards in a hand
  const fanStyle = (idx, total, maxAngle = 10, maxArch = 7) => {
    if (total <= 1) return "";
    const mid = (total - 1) / 2;
    const norm = (idx - mid) / mid; // -1 .. +1
    const rot = (norm * maxAngle).toFixed(1);
    const archY = Math.round(norm * norm * maxArch);
    return `--fan-rot:${rot}deg;--fan-y:${archY}px;`;
  };

  // Neat, well-organized draw deck sitting right beside the Dealer
  const renderDealerDeckHTML = (deckCount) => {
    if (deckCount <= 0) return "";
    const layers = Math.min(5, Math.max(2, Math.ceil(deckCount / 6)));
    const cards = Array.from({ length: layers }, (_, idx) =>
      `<div class="neat-deck-layer" style="transform:translate(${-idx * 1.2}px, ${-idx * 1.6}px);">${renderCardBackHTML({ compact: true })}</div>`
    ).join("");
    return `
      <div class="seat-pile-box is-dealer-deck" id="dealerDeck" title="Dealer Draw Deck (${deckCount} cards left)">
        <div class="neat-deck-stack">${cards}</div>
        <span class="pile-mini-label">${deckCount}</span>
      </div>
    `;
  };

  // Messy, slightly crooked face-down eaten cards pile sitting beside a player
  const MESSY_ANGLES = [-14, 11, -6, 18, -11, 7];
  const renderEatenPileHTML = (seatIdx, eatenCount) => {
    if (eatenCount <= 0) return "";
    const layers = Math.min(6, Math.max(2, Math.ceil(eatenCount / 3)));
    const cards = Array.from({ length: layers }, (_, idx) => {
      const rot = MESSY_ANGLES[(idx + seatIdx) % MESSY_ANGLES.length];
      const ox = ((idx % 3) - 1) * 3;
      const oy = -idx * 1.2;
      return `<div class="messy-eaten-layer" style="transform:translate(${ox}px, ${oy}px) rotate(${rot}deg);">${renderCardBackHTML({ compact: true })}</div>`;
    }).join("");
    return `
      <div class="seat-pile-box is-eaten-pile" id="eatenPile-${seatIdx}" title="Eaten cards (${eatenCount})">
        <div class="messy-eaten-stack">${cards}</div>
      </div>
    `;
  };

  const setIfChanged = (key, el, html) => {
    if (appState.domKeys[key] === html) return false;
    appState.domKeys[key] = html;
    el.innerHTML = html;
    return true;
  };

  // Render opponent & partner seats (North, West, East)
  const renderOtherSeat = (elSelector, seatIdx, orientation, extraTrayHTML = "") => {
    const p = g.players[seatIdx];
    const isTurn = g.phase === "PLAYING" && g.currentSeat === seatIdx;
    const isDealer = g.dealerSeat === seatIdx;
    const isBankHolder = seatIdx === westSeat;
    const bonus = g.roundBonuses.find((b) => b.seat === seatIdx);
    const teamCls = p.team === 0 ? "team-a" : "team-b";
    const roleLabel = seatIdx === northSeat ? "PARTNER" : "OPPONENT";

    const backs = Array.from({ length: p.handCount }, (_, idx) =>
      renderCardBackHTML({
        compact: true,
        style: fanStyle(idx, p.handCount, 12, 5),
      })
    ).join("");

    // Dealer holds the neat draw deck; non-dealers hold their messy eaten pile (in 1v1, dealer holds both!)
    const sidePileHTML = is1v1
      ? `${isDealer ? renderDealerDeckHTML(g.deckCount) : ""}${renderEatenPileHTML(seatIdx, p.eatenCount || 0)}`
      : isDealer
      ? renderDealerDeckHTML(g.deckCount)
      : renderEatenPileHTML(seatIdx, p.eatenCount || 0);

    const html = `
      <div class="seat-with-tokens">
        <div class="seat-main-col">
          <div class="seat-plate ${teamCls} ${isTurn ? "is-active-turn" : ""}">
            <div class="seat-plate-row">
              <span class="team-dot ${teamCls}"></span>
              <span class="seat-name">${p.name}</span>
              ${isDealer ? `<span class="dealer-chip">D</span>` : ""}
              ${isBankHolder ? `<span class="bank-holder-chip">B</span>` : ""}
            </div>
            ${bonus ? `<div class="bonus-chip">${formatBonus(bonus.label)}</div>` : ""}
          </div>
          <div class="seat-hand-row">
            <div class="other-hand is-fanned is-${orientation}">${backs}</div>
            ${sidePileHTML}
          </div>
        </div>
        ${extraTrayHTML}
      </div>
    `;
    setIfChanged(elSelector, $(elSelector), html);
  };

  renderOtherSeat("#seatNorth", northSeat, "horizontal");
  if (is1v1) {
    setIfChanged("#seatWest", $("#seatWest"), `<div class="seat-side-only">${bankTrayHTML}</div>`);
    setIfChanged(
      "#seatEast",
      $("#seatEast"),
      `<div class="seat-side-only">${renderTokenPileHTML(
        g.teams[oppTeamIdx],
        g.teams[oppTeamIdx].name,
        oppTeamIdx === 0 ? "team-a" : "team-b",
        "oppTokens",
        5
      )}</div>`
    );
  } else {
    renderOtherSeat("#seatWest", westSeat, "vertical", bankTrayHTML);
    renderOtherSeat(
      "#seatEast",
      eastSeat,
      "vertical",
      renderTokenPileHTML(g.teams[oppTeamIdx], g.teams[oppTeamIdx].name, oppTeamIdx === 0 ? "team-a" : "team-b", "oppTokens", 5)
    );
  }

  // Compute capture preview if hovering a card in hand
  const hoveredCard =
    isMyTurn && appState.hoveredCardId
      ? myPlayer.hand.find((c) => c.id === appState.hoveredCardId)
      : null;
  const previewIds = new Set(
    hoveredCard ? getCapturePreview(g.table, hoveredCard).map((c) => c.id) : []
  );

  // Table felt cards (or visual 12-Draw in front of every player / Makla Counting Zones)
  const tableEl = $("#tableCards");
  const shouldShowMaklaCounting =
    (g.phase === "DEAL_SUMMARY" && g.dealSummary) ||
    (g.phase === "GAME_OVER" && g.winClass === "makla" && g.dealSummary);

  // Helper to show the Game Over modal (called after winning move / Makla counting finishes!)
  const overlay = $("#tableOverlay");
  const showGameOverModal = () => {
    if (!appState.game || appState.game.phase !== "GAME_OVER" || appState.game.winnerTeam === null) return;
    const gg = appState.game;
    const winTeamIdx = gg.winnerTeam;
    const loseTeamIdx = winTeamIdx === 0 ? 1 : 0;
    const winTeam = gg.teams[winTeamIdx];
    const loseTeam = gg.teams[loseTeamIdx];
    const winLabel = is1v1 ? winTeam.name : winTeamIdx === myTeamIdx ? t("teamUs") : t("teamThem");
    const loseLabel = is1v1 ? loseTeam.name : loseTeamIdx === myTeamIdx ? t("teamUs") : t("teamThem");

    const renderTeamFinalBreakdown = (team, isWinner) => {
      if (isWinner) {
        return `<span class="go-chip">${ICONS.kbir} ${t("defa3Kbir")}</span><span class="go-plus">+</span><span class="go-chip">${ICONS.sghir} ${t("defa3Sghir")}</span>`;
      }
      const parts = [];
      if (team.defa3Kbir > 0) parts.push(`<span class="go-chip">${ICONS.kbir} ${t("defa3Kbir")}</span>`);
      if (team.defa3Sghir > 0) parts.push(`<span class="go-chip">${ICONS.sghir} ${t("defa3Sghir")}</span>`);
      if (team.hbel > 0) parts.push(`<span class="go-chip">${ICONS.hbel} ${team.hbel} ${t("hbelUnit")}</span>`);
      if (team.bount > 0) parts.push(`<span class="go-chip">${ICONS.bount} ${team.bount} ${t("bountUnit")}</span>`);
      return parts.length ? parts.join(`<span class="go-plus">·</span>`) : `<span class="go-chip">0</span>`;
    };

    const winHeadline = is1v1
      ? t("winSingle", { name: winLabel })
      : winTeamIdx === myTeamIdx
      ? t("winUs")
      : t("winThem");

    sound.playWin();
    sound.playVoice(winTeamIdx === myTeamIdx ? "win" : "lose", getLang());
    overlay.style.display = "flex";
    overlay.innerHTML = `
      <div class="modal-card is-win">
        <h3>${winHeadline}</h3>
        ${gg.winReason ? `<p class="modal-sub">${gg.winReason}</p>` : `<p class="modal-sub">${t("defa3Kbir")} + ${t("defa3Sghir")}</p>`}
        <div class="summary-grid">
          <div class="summary-row is-winner-row">
            <span>${winLabel}</span>
            <strong class="gameover-breakdown">${renderTeamFinalBreakdown(winTeam, true)}</strong>
          </div>
          <div class="summary-row">
            <span>${loseLabel}</span>
            <strong class="gameover-breakdown">${renderTeamFinalBreakdown(loseTeam, false)}</strong>
          </div>
        </div>
        <div class="modal-actions">
          ${appState.isHost ? `<button class="btn btn-primary" id="newMatchBtn">${t("newMatch")}</button>` : `<span class="muted">${t("waitNewMatch")}</span>`}
          <button class="btn btn-ghost" id="leaveAfterWinBtn">${t("barakaBtn")}</button>
        </div>
      </div>
    `;
    $("#newMatchBtn")?.addEventListener("click", () => room.requestNewMatch());
    $("#leaveAfterWinBtn")?.addEventListener("click", leaveRoom);
  };

  if (g.phase === "DRAW_12" && g.draw12) {
    const d12 = g.draw12;
    const drawKey = `${d12.firstDealerName}-${d12.steps?.length || 0}`;
    if (appState.lastDraw12Key !== drawKey) {
      appState.lastDraw12Key = drawKey;
      if (appState.cancelDraw12Anim) {
        appState.cancelDraw12Anim();
        appState.cancelDraw12Anim = null;
      }

      const deckLayers = [0, 1, 2, 3]
        .map(
          (i) =>
            `<div class="neat-deck-layer" style="transform:translate(${-i * 1.4}px, ${-i * 1.8}px);">${renderCardBackHTML({ compact: true })}</div>`
        )
        .join("");

      tableEl.classList.add("is-counting");
      appState.domKeys["#tableCards"] = "__DRAW12__";
      tableEl.innerHTML = `
        <div class="draw12-arena ${is1v1 ? "is-1v1" : ""}">
          <div class="draw12-spot is-north" id="draw12Spot-2">
            <div class="draw12-spot-stack"></div>
            <span class="draw12-spot-badge"></span>
          </div>
          ${
            is1v1
              ? ""
              : `<div class="draw12-spot is-west" id="draw12Spot-3">
                   <div class="draw12-spot-stack"></div>
                   <span class="draw12-spot-badge"></span>
                 </div>`
          }
          <div class="draw12-center">
            <div class="draw12-deck" id="draw12Deck">${deckLayers}</div>
            ${appState.isHost ? `<button class="btn btn-ghost draw12-skip" id="skipDraw12Btn">${t("skipBtn")}</button>` : ""}
          </div>
          ${
            is1v1
              ? ""
              : `<div class="draw12-spot is-east" id="draw12Spot-1">
                   <div class="draw12-spot-stack"></div>
                   <span class="draw12-spot-badge"></span>
                 </div>`
          }
          <div class="draw12-spot is-south" id="draw12Spot-0">
            <div class="draw12-spot-stack"></div>
            <span class="draw12-spot-badge"></span>
          </div>
        </div>
      `;

      const finishDraw = () => {
        appState.lastDraw12Key = null;
        appState.cancelDraw12Anim = null;
        if (appState.isHost) {
          room.requestFinishDraw12();
        }
      };

      const cancelFn = runDraw12Animation({
        tableContainer: tableEl,
        draw12: d12,
        mySeat: southSeat,
        playerCount: g.playerCount,
        speedMult: appState.speed === "fast" ? 0.6 : 1,
        onComplete: finishDraw,
      });
      appState.cancelDraw12Anim = cancelFn;

      tableEl.querySelector("#skipDraw12Btn")?.addEventListener("click", () => {
        cancelFn();
      });
    }
  } else if (shouldShowMaklaCounting) {
    appState.lastDraw12Key = null;
    const ds = g.dealSummary;
    const summaryKey = `${ds.dealNumber}-${g.phase}`;
    const isWinningMakla = g.phase === "GAME_OVER";
    const nextDealerSeat = (ds.dealerSeat + 1) % g.playerCount;
    const nextDealerName = g.players[nextDealerSeat]?.name || "NEXT PLAYER";
    const nextDealerRelPos = getRelativePos(nextDealerSeat, southSeat, g.playerCount);

    const myTeamIdx = teamOfSeat(southSeat);
    const oppTeamIdx = myTeamIdx === 0 ? 1 : 0;
    const myTeamName = is1v1 ? g.teams[myTeamIdx].name : t("teamUs");
    const oppTeamName = is1v1 ? g.teams[oppTeamIdx].name : t("teamThem");
    const myCaptured = myTeamIdx === 0 ? ds.capturedA || [] : ds.capturedB || [];
    const oppCaptured = oppTeamIdx === 0 ? ds.capturedA || [] : ds.capturedB || [];
    const myCls = myTeamIdx === 0 ? "is-team-a" : "is-team-b";
    const oppCls = oppTeamIdx === 0 ? "is-team-a" : "is-team-b";

    if (appState.lastDealSummaryKey !== summaryKey) {
      appState.lastDealSummaryKey = summaryKey;
      if (appState.cancelMaklaAnim) {
        appState.cancelMaklaAnim();
        appState.cancelMaklaAnim = null;
      }
      if (appState.countingMountTimer) {
        clearTimeout(appState.countingMountTimer);
        appState.countingMountTimer = null;
      }
      if (appState.autoNextDealTimer) {
        clearTimeout(appState.autoNextDealTimer);
        appState.autoNextDealTimer = null;
      }

      const renderPileRow = (prefix) =>
        [0, 1, 2, 3]
          .map(
            (i) =>
              `<div class="felt-pile is-row-pile" id="${prefix}Pile${i}"><div class="felt-pile-stack"></div><span class="felt-pile-count">0</span></div>`
          )
          .join("");

      const qaaLabel = formatQaa(ds.qaaResult);

      const speedMult = appState.speed === "fast" ? 0.6 : 1;
      const capEv = (g.lastEvent?.events || []).find((e) => e.type === "CAPTURE");
      const capLen = capEv?.captured?.length || 0;
      const leftoverEv = (g.lastEvent?.events || []).find((e) => e.type === "LEFTOVER_COLLECT");
      const playDurMs = g.lastEvent?.didCapture
        ? 300 + Math.max(0, capLen - 1) * 260 + 280 + 360 + 80
        : leftoverEv?.cards?.length
        ? 1100
        : 420;
      const preCountDelayMs = leftoverEv?.cards?.length
        ? Math.round((playDurMs + 1950 + leftoverEv.cards.length * 125) * speedMult)
        : Math.round((playDurMs + 120) * speedMult);

      // Keep felt clean while final capture + leftover sweep animation plays!
      tableEl.classList.remove("is-counting");
      tableEl.innerHTML = "";
      appState.domKeys["#tableCards"] = "";

      const mountCountingBoard = () => {
        appState.countingMountTimer = null;
        if (
          !appState.game ||
          (appState.game.phase !== "DEAL_SUMMARY" &&
            !(appState.game.phase === "GAME_OVER" && appState.game.winClass === "makla"))
        ) {
          return;
        }

        tableEl.classList.add("is-counting");
        appState.domKeys["#tableCards"] = "__COUNTING__";
        tableEl.innerHTML = `
          <div class="felt-count-stage">
            <div class="team-count-zone ${oppCls}" id="oppZone">
              <div class="zone-head">
                <span id="maklaCountOpp" class="team-live-pill ${oppCls}">${oppTeamName}: 0</span>
              </div>
              <div class="felt-row-4">${renderPileRow("opp")}</div>
              <div id="oppSpecialCards" class="makla-special-cards"></div>
            </div>

            <div class="felt-mid-strip">
              ${qaaLabel ? `<span class="felt-qaa-pill">${qaaLabel}</span>` : ""}
              <div class="felt-count-actions">
                <button class="btn btn-ghost" id="skipCountBtn">${t("skipBtn")}</button>
                <button class="btn btn-primary" id="nextDealBtn" style="display:none;"></button>
              </div>
            </div>

            <div class="team-count-zone ${myCls}" id="myZone">
              <div class="zone-head">
                <span id="maklaCountMy" class="team-live-pill ${myCls}">${myTeamName}: 0</span>
              </div>
              <div class="felt-row-4">${renderPileRow("my")}</div>
              <div id="mySpecialCards" class="makla-special-cards"></div>
            </div>
          </div>
        `;

        const nextBtn = tableEl.querySelector("#nextDealBtn");
        const skipBtn = tableEl.querySelector("#skipCountBtn");
        const triggerNextDeal = () => {
          if (appState.autoNextDealTimer) {
            clearTimeout(appState.autoNextDealTimer);
            appState.autoNextDealTimer = null;
          }
          appState.lastDealSummaryKey = null;
          tableEl.classList.remove("is-counting");
          room.requestNextDeal();
        };
        const enableNext = () => {
          if (skipBtn) skipBtn.style.display = "none";
          if (isWinningMakla) {
            if (!appState.gameOverTimer) {
              appState.gameOverTimer = setTimeout(() => {
                appState.gameOverTimer = null;
                showGameOverModal();
              }, 900);
            }
            return;
          }
          if (nextBtn) {
            nextBtn.style.display = "inline-flex";
            nextBtn.disabled = false;
            nextBtn.textContent = t("dealN", { n: ds.dealNumber + 1 });
          }
          if (appState.isHost && !appState.autoNextDealTimer) {
            appState.autoNextDealTimer = setTimeout(() => {
              appState.autoNextDealTimer = null;
              if (appState.game && appState.game.phase === "DEAL_SUMMARY") {
                triggerNextDeal();
              }
            }, 1200);
          }
        };

        const finishAnim = runMaklaCountAnimation({
          tableContainer: tableEl,
          myTeamName,
          oppTeamName,
          myCaptured,
          oppCaptured,
          myRelPos: 0,
          oppRelPos: is1v1 ? 2 : 1,
          nextDealerRelPos,
          nextDealerName,
          initialDelayMs: 0,
          speedMult,
          onComplete: enableNext,
        });
        appState.cancelMaklaAnim = finishAnim;

        skipBtn.addEventListener("click", () => finishAnim());
        nextBtn.addEventListener("click", triggerNextDeal);
      };

      appState.countingMountTimer = setTimeout(mountCountingBoard, preCountDelayMs);
    }
  } else {
    appState.lastDraw12Key = null;
    appState.lastDealSummaryKey = null;
    if (appState.countingMountTimer) {
      clearTimeout(appState.countingMountTimer);
      appState.countingMountTimer = null;
    }
    if (appState.autoNextDealTimer) {
      clearTimeout(appState.autoNextDealTimer);
      appState.autoNextDealTimer = null;
    }
    tableEl.classList.remove("is-counting");
    if (g.table.length === 0) {
      appState.tableSlots.fill(null);
      setIfChanged("#tableCards", tableEl, "");
    } else {
      // Sync fixed table slots so existing cards NEVER move until eaten!
      const liveMap = new Map(g.table.map((c) => [c.id, c]));
      for (let i = 0; i < appState.tableSlots.length; i++) {
        if (appState.tableSlots[i] && !liveMap.has(appState.tableSlots[i])) {
          appState.tableSlots[i] = null;
        }
      }
      const placed = new Set(appState.tableSlots.filter(Boolean));
      for (const c of g.table) {
        if (!placed.has(c.id)) {
          const emptyIdx = appState.tableSlots.indexOf(null);
          if (emptyIdx !== -1) appState.tableSlots[emptyIdx] = c.id;
          else appState.tableSlots.push(c.id);
        }
      }
      // Trim trailing empty slots beyond the last occupied slot (keep stable grid rows)
      let lastOccupied = -1;
      for (let i = appState.tableSlots.length - 1; i >= 0; i--) {
        if (appState.tableSlots[i]) {
          lastOccupied = i;
          break;
        }
      }
      const slotCount = Math.max(5, lastOccupied + 1);
      const slotsHTML = Array.from({ length: slotCount }, (_, i) => {
        const cid = appState.tableSlots[i];
        const card = cid ? liveMap.get(cid) : null;
        if (!card) return `<div class="table-slot-empty" aria-hidden="true"></div>`;
        return renderCardHTML(card, {
          highlighted: previewIds.has(card.id),
        });
      }).join("");
      setIfChanged("#tableCards", tableEl, slotsHTML);
    }
  }

  // South seat (YOU): place Deck/Eaten Pile + Nameplate + Your Team's Rocks & Sticks cleanly in the bottom space!
  const myBonus = g.roundBonuses.find((b) => b.seat === southSeat);
  const myTeamCls = myPlayer.team === 0 ? "team-a" : "team-b";
  const mySidePileHTML = is1v1
    ? `${g.dealerSeat === southSeat ? renderDealerDeckHTML(g.deckCount) : ""}${renderEatenPileHTML(southSeat, myPlayer.eatenCount || 0)}`
    : g.dealerSeat === southSeat
    ? renderDealerDeckHTML(g.deckCount)
    : renderEatenPileHTML(southSeat, myPlayer.eatenCount || 0);
  const myDisplayName = myPlayer.name;

  $("#seatSouthInfo").innerHTML = `
    <div class="south-header-row">
      ${mySidePileHTML}
      <div class="seat-plate ${myTeamCls} ${isMyTurn ? "is-active-turn" : ""}">
        <div class="seat-plate-row">
          <span class="team-dot ${myTeamCls}"></span>
          <span class="seat-name">${myDisplayName}</span>
          ${g.dealerSeat === southSeat ? `<span class="dealer-chip">D</span>` : ""}
        </div>
        ${
          myBonus
            ? `<div class="bonus-chip">${formatBonus(myBonus.label)}${myBonus.ranks ? ` (${myBonus.ranks.join("/")})` : ""}</div>`
            : ""
        }
      </div>
      ${renderTokenPileHTML(g.teams[myTeamIdx], g.teams[myTeamIdx].name, myTeamCls, "myTokens", 0)}
    </div>
  `;

  const myHandEl = $("#myHand");
  const myCards = myPlayer.hand || [];
  const handHTML = myCards
    .map((card, idx) =>
      renderCardHTML(card, {
        playable: isMyTurn,
        selected: appState.hoveredCardId === card.id,
        style: fanStyle(idx, myCards.length, 10, 8),
      })
    )
    .join("");

  if (setIfChanged("#myHand", myHandEl, handHTML) && isMyTurn) {
    myHandEl.querySelectorAll(".mcard.is-playable").forEach((el) => {
      const cardId = el.dataset.cardId;
      el.addEventListener("mouseenter", () => {
        if (appState.hoveredCardId !== cardId) {
          appState.hoveredCardId = cardId;
          updateTablePreviewOnly();
        }
      });
      el.addEventListener("mouseleave", () => {
        if (appState.hoveredCardId === cardId) {
          appState.hoveredCardId = null;
          updateTablePreviewOnly();
        }
      });
      el.addEventListener("click", () => {
        sound.unlock();
        room.playCard(cardId);
      });
    });
  }

  // Only render history drawer DOM when open
  if (appState.historyOpen) {
    const histEl = $("#gameHistoryList");
    const histHTML = g.history.length
      ? g.history
          .map((h) => `<div class="log-row log-${h.cls || "std"}"><span>T${h.deal}·J${h.round} ${h.text}</span></div>`)
          .join("")
      : `<div class="muted">${t("emptyHistory")}</div>`;
    setIfChanged("#gameHistoryList", histEl, histHTML);
  }

  // Game Over Overlay: wait for the winning move (hit, 9a3a, bonus, or Makla counting) to finish playing first!
  if (g.phase === "GAME_OVER" && g.winnerTeam !== null) {
    const goKey = `${g.dealNumber}-${g.history?.[0]?.seq || 0}-${g.winnerTeam}`;
    if (appState.lastGameOverKey !== goKey) {
      appState.lastGameOverKey = goKey;
      if (appState.gameOverTimer) {
        clearTimeout(appState.gameOverTimer);
        appState.gameOverTimer = null;
      }
      overlay.style.display = "none";

      // If win came from Makla, mountCountingBoard's onComplete will trigger showGameOverModal()
      if (!shouldShowMaklaCounting) {
        const speedMult = appState.speed === "fast" ? 0.6 : 1;
        const capEv = (g.lastEvent?.events || []).find((e) => e.type === "CAPTURE");
        const capLen = capEv?.captured?.length || 0;
        const leftoverEv = (g.lastEvent?.events || []).find((e) => e.type === "LEFTOVER_COLLECT");
        let winDelayMs = 1550;
        if (g.lastEvent?.type === "PLAY") {
          const playDurMs = g.lastEvent.didCapture
            ? 300 + Math.max(0, capLen - 1) * 260 + 280 + 360 + 80
            : leftoverEv?.cards?.length
            ? 1100
            : 420;
          const sweepExtra = leftoverEv?.cards?.length ? 1950 + leftoverEv.cards.length * 125 : 0;
          winDelayMs = playDurMs + sweepExtra + 750;
        }
        appState.gameOverTimer = setTimeout(() => {
          appState.gameOverTimer = null;
          showGameOverModal();
        }, Math.round(winDelayMs * speedMult));
      }
    }
  } else {
    appState.lastGameOverKey = null;
    if (appState.gameOverTimer) {
      clearTimeout(appState.gameOverTimer);
      appState.gameOverTimer = null;
    }
    overlay.style.display = "none";
  }
}

function updateTablePreviewOnly() {
  const g = appState.game;
  if (!g) return;
  const myPlayer = g.players[appState.mySeat];
  const hoveredCard = appState.hoveredCardId
    ? myPlayer?.hand?.find((c) => c.id === appState.hoveredCardId)
    : null;
  const previewIds = new Set(
    hoveredCard ? getCapturePreview(g.table, hoveredCard).map((c) => c.id) : []
  );
  $("#tableCards")
    .querySelectorAll(".mcard")
    .forEach((el) => {
      el.classList.toggle("is-capture-target", previewIds.has(el.dataset.cardId));
    });
}

function leaveRoom() {
  if (appState.gameOverTimer) {
    clearTimeout(appState.gameOverTimer);
    appState.gameOverTimer = null;
  }
  if (appState.countingMountTimer) {
    clearTimeout(appState.countingMountTimer);
    appState.countingMountTimer = null;
  }
  if (appState.autoNextDealTimer) {
    clearTimeout(appState.autoNextDealTimer);
    appState.autoNextDealTimer = null;
  }
  if (appState.cancelDraw12Anim) {
    appState.cancelDraw12Anim();
    appState.cancelDraw12Anim = null;
  }
  if (appState.cancelMaklaAnim) {
    appState.cancelMaklaAnim();
    appState.cancelMaklaAnim = null;
  }
  appState.historyOpen = false;
  $("#historyDrawer")?.classList.remove("is-open");
  const overlay = $("#tableOverlay");
  if (overlay) overlay.style.display = "none";
  room.destroy();
  appState.view = "LOBBY";
  appState.roomCode = null;
  appState.game = null;
  appState.lastDraw12Key = null;
  appState.lastDealSummaryKey = null;
  appState.lastGameOverKey = null;
  appState.lastRoundKey = null;
  appState.domKeys = {};
  appState.seats = [null, null, null, null];
  appState.mySeat = null;
  appState.statusMsg = "";
  render();
}

// ==================== INITIALIZATION ====================
function init() {
  applyStaticTranslations();
  const rerenderCalc = initCalculator($("#calculatorView"));

  // Language toggle (AR Darija / FR / EN)
  const syncFormatUI = () => {
    document.querySelectorAll("#formatToggle .format-opt").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.format === appState.format);
    });
    const soloBtn = $("#soloAiBtn");
    if (soloBtn) {
      soloBtn.textContent = appState.format === "1v1" ? t("solo1v1") : t("solo2v2");
    }
  };

  document.querySelectorAll("#langToggle .lang-opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      setLang(btn.dataset.lang);
      applyStaticTranslations();
      syncFormatUI();
      const muteBtn = $("#muteBtn");
      if (muteBtn) muteBtn.textContent = sound.muted ? t("soundOff") : t("soundOn");
      rerenderCalc();
      appState.domKeys = {};
      render();
    });
  });

  // Restore saved player name
  const savedName = localStorage.getItem("hbal_bant_name");
  if (savedName) {
    $("#playerNameInput").value = savedName;
  }
  const savePlayerName = (name) => {
    const clean = (name || "").trim().slice(0, 14).toUpperCase();
    if (clean) localStorage.setItem("hbal_bant_name", clean);
    return clean;
  };

  // Check URL params for invite link (?room=XXXX)
  const params = new URLSearchParams(window.location.search);
  const urlRoom = params.get("room");
  if (urlRoom) {
    $("#joinCodeInput").value = urlRoom.toUpperCase();
    // Focus name input so invited friends can immediately enter their name
    setTimeout(() => $("#playerNameInput")?.focus(), 100);
  }

  // Nav switcher
  $("#navPlayBtn").addEventListener("click", () => {
    appState.view = appState.game ? "GAME" : appState.roomCode ? "WAITING" : "LOBBY";
    render();
  });
  $("#navCalcBtn").addEventListener("click", () => {
    appState.view = "CALCULATOR";
    render();
  });

  // Format selector (2v2 vs 1v1)
  document.querySelectorAll("#formatToggle .format-opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      appState.format = btn.dataset.format === "1v1" ? "1v1" : "2v2";
      syncFormatUI();
    });
  });
  syncFormatUI();

  // Solo vs AI
  $("#soloAiBtn").addEventListener("click", () => {
    sound.unlock();
    const name = savePlayerName($("#playerNameInput").value) || t("defaultYou");
    room.startSoloVsAI({ playerName: name, format: appState.format });
  });

  // Fill empty seats with AI in waiting room
  $("#fillAiBtn").addEventListener("click", () => {
    sound.unlock();
    room.fillWithAI();
  });

  // Rename live inside waiting room
  const doRename = () => {
    const clean = savePlayerName($("#waitNameInput").value);
    if (!clean) return;
    $("#playerNameInput").value = clean;
    room.renamePlayer(clean);
  };
  $("#waitRenameBtn").addEventListener("click", doRename);
  $("#waitNameInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") doRename();
  });

  // Create room (supports optional custom room name/code!)
  $("#createRoomBtn").addEventListener("click", () => {
    sound.unlock();
    const name = savePlayerName($("#playerNameInput").value) || t("defaultHost");
    const rawCode = ($("#hostCodeInput").value || "").trim().replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    room.createRoom({
      playerName: name,
      mode: "online",
      format: appState.format,
      customCode: rawCode.length >= 3 ? rawCode : null,
    });
  });

  // Join room
  $("#joinRoomBtn").addEventListener("click", () => {
    sound.unlock();
    const name = savePlayerName($("#playerNameInput").value) || t("defaultPlayer");
    const code = ($("#joinCodeInput").value || "").trim().replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    room.joinRoom({ roomCode: code, playerName: name, mode: "online" });
  });

  // Waiting room controls
  $("#copyInviteBtn").addEventListener("click", async () => {
    const url = new URL(window.location.href);
    url.searchParams.set("room", appState.roomCode);
    if (appState.mode === "local") url.searchParams.set("mode", "local");
    else url.searchParams.delete("mode");
    try {
      await navigator.clipboard.writeText(url.toString());
      appState.statusMsg = t("linkCopied");
    } catch {
      appState.statusMsg = t("roomCodeMsg", { code: appState.roomCode });
    }
    renderStatus();
  });

  $("#startGameBtn").addEventListener("click", () => {
    sound.unlock();
    room.startGame();
  });

  $("#leaveWaitBtn").addEventListener("click", leaveRoom);
  $("#leaveGameBtn").addEventListener("click", leaveRoom);

  // History drawer toggle
  $("#toggleHistoryBtn").addEventListener("click", () => {
    appState.historyOpen = !appState.historyOpen;
    $("#historyDrawer").classList.toggle("is-open", appState.historyOpen);
    if (appState.historyOpen && appState.game) renderGameTable();
  });
  $("#closeHistoryBtn").addEventListener("click", () => {
    appState.historyOpen = false;
    $("#historyDrawer").classList.remove("is-open");
  });

  // Rules modal toggle
  $("#openRulesBtn").addEventListener("click", () => {
    $("#rulesModal").style.display = "flex";
  });
  $("#closeRulesBtn").addEventListener("click", () => {
    $("#rulesModal").style.display = "none";
  });
  $("#rulesModal").addEventListener("click", (e) => {
    if (e.target.id === "rulesModal") $("#rulesModal").style.display = "none";
  });

  // Sound toggle
  $("#muteBtn").addEventListener("click", () => {
    const muted = sound.toggleMute();
    $("#muteBtn").textContent = muted ? t("soundOff") : t("soundOn");
  });

  // Speed toggle
  $("#speedBtn").addEventListener("click", () => {
    appState.speed = appState.speed === "normal" ? "fast" : "normal";
    room.setSpeed(appState.speed);
    $("#speedBtn").textContent = appState.speed === "fast" ? "2X" : "1X";
  });

  render();
}

init();
