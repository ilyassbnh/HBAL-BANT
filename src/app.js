// Hbal o Bant — Main UI Controller (Lobby + 2v2 Table + Calculator)
import { getCapturePreview, teamOfSeat } from "./engine.js";
import { ICONS, renderCardHTML, renderCardBackHTML, preloadDeckImages } from "./cards.js";
import { sound } from "./audio.js";
import { RoomManager } from "./network.js";
import { initCalculator } from "./calculator.js";
import { animatePlayMove, showCallout, runMaklaCountAnimation, animateTokenTransfer } from "./animator.js";

const $ = (sel) => document.querySelector(sel);

const appState = {
  view: "LOBBY", // LOBBY | WAITING | GAME | CALCULATOR
  mode: "online", // online | local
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
  lastDealSummaryKey: null,
  cancelMaklaAnim: null,
  speed: "normal",
};

const room = new RoomManager({
  onLobbyUpdate(payload) {
    appState.roomCode = payload.roomCode;
    appState.mode = payload.mode;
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
    triggerEventAnimation(prevGame, payload.state, payload.mySeat, prevCardRects);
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

  if (game.winnerTeam !== null) {
    sound.playWin();
    return;
  }
  const ev = game.lastEvent;
  if (!ev || ev.type !== "PLAY") return;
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
  if (!game || !game.lastEvent) return;
  const ev = game.lastEvent;
  const speedMult = appState.speed === "fast" ? 0.6 : 1;

  // Check if a new round was dealt
  const roundKey = `${game.dealNumber}-${game.roundIndex}`;
  if (appState.lastRoundKey !== roundKey) {
    appState.lastRoundKey = roundKey;
    const dealerName = game.players[game.dealerSeat]?.name || "DEALER";
    const cardsInRound = game.roundIndex === 0 ? 4 : 3;
    showCallout(`ROUND ${game.roundIndex + 1} OF 3`, `${cardsInRound} CARDS EACH · DEALER: ${dealerName}`, "emerald");
    // Stagger hand card entrance
    const handCards = document.querySelectorAll("#myHand .mcard");
    handCards.forEach((el, idx) => {
      el.classList.add("is-dealt");
      el.style.animationDelay = `${idx * 55}ms`;
    });
  }

  if (ev.type !== "PLAY" || !ev.card) return;
  const seq = game.history?.[0]?.seq ?? 0;
  const animKey = `${game.dealNumber}-${game.roundIndex}-${seq}-${ev.card.id}`;
  if (appState.lastAnimKey === animKey) return;
  appState.lastAnimKey = animKey;

  const relPos = (ev.seat - (mySeat ?? 0) + 4) % 4;
  const capEvent = (ev.events || []).find((e) => e.type === "CAPTURE");
  const capturedCards = capEvent?.captured || [];
  const actorName = game.players[ev.seat]?.name || "PLAYER";

  animatePlayMove({
    relativePos: relPos,
    card: ev.card,
    didCapture: !!ev.didCapture,
    capturedCards,
    prevCardRects,
    actorSeat: ev.seat,
    events: ev.events || [],
    actorName,
    speedMult,
  });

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
// Returns [southSeat, eastSeat, northSeat, westSeat]
function getPerspectiveSeats(mySeat) {
  const base = mySeat ?? 0;
  return [base, (base + 1) % 4, (base + 2) % 4, (base + 3) % 4];
}

function getEventBannerText(game) {
  if (!game || !game.lastEvent) return "";
  const ev = game.lastEvent;
  if (ev.type === "ROUND_DEALT") {
    const dealer = game.players[ev.dealerSeat]?.name || "DEALER";
    const bonuses = ev.bonuses?.length
      ? ` · BONUSES: ${ev.bonuses.map((b) => `${game.players[b.seat].name} (${b.label})`).join(", ")}`
      : "";
    return `ROUND ${ev.round}/3 DEALT BY ${dealer}${bonuses}`;
  }
  if (ev.type === "PLAY") {
    const actor = game.players[ev.seat]?.name || "PLAYER";
    const tags = [];
    for (const sub of ev.events || []) {
      if (sub.type === "DERBA") tags.push("DERBA! +1 BOUNT");
      else if (sub.type === "7BEL") tags.push("7BEL! +1 7BEL");
      else if (sub.type === "TWO_7BAL") tags.push("2 7BAL! +2 7BEL");
      else if (sub.type === "MISSA") tags.push("MISSA! +1 BOUNT");
      else if (sub.type === "9A3A_12") tags.push("9A3A B 12! +1 7BEL");
      else if (sub.type === "9A3A_1") tags.push("9A3A B 1! OPP +1 7BEL");
      else if (sub.type === "NO_9A3A") tags.push("NO 9A3A! OPP +1 7BEL");
    }
    if (tags.length) return `${actor}: ${tags.join(" · ")}`;
    return ev.didCapture
      ? `${actor} CAPTURED WITH ${ev.card.rank}`
      : `${actor} PLAYED ${ev.card.rank}`;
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

  // Top nav mode buttons
  $("#navPlayBtn").classList.toggle("is-active", appState.view !== "CALCULATOR");
  $("#navCalcBtn").classList.toggle("is-active", appState.view === "CALCULATOR");

  renderStatus();

  if (appState.view === "WAITING") {
    renderWaitingRoom();
  } else if (appState.view === "GAME") {
    renderGameTable();
  }
}

function renderWaitingRoom() {
  const filledCount = appState.seats.filter(Boolean).length;
  $("#waitRoomCode").textContent = appState.roomCode || "----";
  $("#waitModePill").textContent = appState.mode === "local" ? "LOCAL 4-TAB ROOM" : "ONLINE ROOM";
  $("#waitCount").textContent = `${filledCount} / 4 PLAYERS`;

  const seatLabels = [
    { seat: 2, pos: "NORTH", team: "TEAM A" },
    { seat: 3, pos: "WEST", team: "TEAM B" },
    { seat: 1, pos: "EAST", team: "TEAM B" },
    { seat: 0, pos: "SOUTH", team: "TEAM A" },
  ];

  const grid = $("#seatDiagram");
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
              <span class="seat-team-tag">${team} · SEAT ${seat + 1}</span>
              <strong class="seat-player-name">${occ.name}</strong>
              <span class="seat-sub">AI BOT · CLICK TO REMOVE</span>
            </button>
          `;
        }
        return `
          <div class="lobby-seat is-filled ${occ.isAI ? "is-ai" : ""} ${teamCls} ${isMe ? "is-me" : ""}" data-pos="${pos.toLowerCase()}">
            <span class="seat-team-tag">${team} · SEAT ${seat + 1}</span>
            <strong class="seat-player-name">${occ.name}${isMe ? " (YOU)" : ""}</strong>
            <span class="seat-sub">${occ.isHost ? "HOST" : occ.isAI ? "AI BOT" : "READY"}</span>
          </div>
        `;
      }
      return `
        <button class="lobby-seat is-open ${teamCls}" data-seat="${seat}" data-pos="${pos.toLowerCase()}">
          <span class="seat-team-tag">${team} · SEAT ${seat + 1}</span>
          <strong class="seat-player-name">OPEN SEAT</strong>
          <span class="seat-sub">CLICK TO SIT HERE</span>
        </button>
      `;
    })
    .join("");

  grid.querySelectorAll("button.lobby-seat.is-open").forEach((btn) => {
    btn.addEventListener("click", () => {
      room.switchSeat(Number(btn.dataset.seat));
    });
  });

  grid.querySelectorAll("button[data-remove-ai]").forEach((btn) => {
    btn.addEventListener("click", () => {
      room.toggleAISeat(Number(btn.dataset.removeAi));
    });
  });

  const fillBtn = $("#fillAiBtn");
  if (appState.isHost && filledCount < 4) {
    fillBtn.style.display = "inline-flex";
  } else {
    fillBtn.style.display = "none";
  }

  const startBtn = $("#startGameBtn");
  if (appState.isHost) {
    startBtn.style.display = "inline-flex";
    startBtn.disabled = filledCount < 4;
    startBtn.textContent = filledCount < 4 ? `WAITING FOR ${4 - filledCount} MORE...` : "START 2V2 MATCH";
  } else {
    startBtn.style.display = "none";
  }
}

function renderGameTable() {
  const g = appState.game;
  if (!g) return;

  const [southSeat, eastSeat, northSeat, westSeat] = getPerspectiveSeats(appState.mySeat);
  const myPlayer = g.players[southSeat];
  const isMyTurn = g.phase === "PLAYING" && g.currentSeat === southSeat;

  // Scoreboard HUD
  const renderTeamHud = (teamIdx) => {
    const t = g.teams[teamIdx];
    const isMyTeam = teamOfSeat(southSeat) === teamIdx;
    return `
      <div class="hud-team hud-team-${teamIdx === 0 ? "a" : "b"} ${isMyTeam ? "is-my-team" : ""}">
        <div class="hud-team-top">
          <span class="hud-team-name">${t.name}${isMyTeam ? " (YOU)" : ""}</span>
          <span class="hud-makla-pill" title="Captured cards this deal">${t.capturedCount} CARDS</span>
        </div>
        <div class="hud-metrics">
          <span class="hud-metric" title="Bount">${ICONS.bount}<strong>${t.bount}</strong></span>
          <span class="hud-metric" title="7bel">${ICONS.hbel}<strong>${t.hbel}</strong></span>
          <span class="hud-bank-dot ${t.defa3Sghir ? "is-lit" : ""}" title="Defa3 Sghir">${ICONS.sghir}</span>
          <span class="hud-bank-dot ${t.defa3Kbir ? "is-lit" : ""}" title="Defa3 Kbir">${ICONS.kbir}</span>
          ${t.endgameLimit ? `<span class="hud-limit-tag">LIMIT (${t.bountsToWin})</span>` : ""}
        </div>
      </div>
    `;
  };

  $("#hudScores").innerHTML = `${renderTeamHud(0)}<div class="hud-vs">VS</div>${renderTeamHud(1)}`;

  // Center meta strip
  const dealerName = g.players[g.dealerSeat]?.name || "";
  const turnName = g.players[g.currentSeat]?.name || "";
  $("#metaDeal").textContent = `DEAL ${g.dealNumber} · ROUND ${g.roundIndex + 1}/3`;
  $("#metaDealer").textContent = `DEALER: ${dealerName}`;
  $("#metaTurn").textContent =
    g.phase === "PLAYING"
      ? isMyTurn
        ? "YOUR TURN — PLAY A CARD"
        : `TURN: ${turnName}`
      : g.phase === "DEAL_SUMMARY"
      ? "DEAL COMPLETE"
      : "MATCH FINISHED";
  $("#metaTurn").classList.toggle("is-my-turn", isMyTurn);

  // Chain badge
  const chainEl = $("#chainBadge");
  if (g.chain && g.chain.count >= 2) {
    const label = g.chain.count === 2 ? `CHAIN ${g.chain.rank} ×2 (DERBA — NEXT = 7BEL!)` : `CHAIN ${g.chain.rank} ×3 (7BEL — NEXT = 2 7BAL!)`;
    chainEl.textContent = label;
    chainEl.style.display = "inline-flex";
  } else {
    chainEl.style.display = "none";
  }

  // Event callout
  const banner = getEventBannerText(g);
  $("#eventBanner").textContent = banner;

  // Helper to render physical rocks (bount) & sticks (7bel) for a team tray
  const renderTokenPileHTML = (team, label, teamCls, trayId) => {
    const rocks = Array.from({ length: Math.min(8, team.bount) }, () => `<span class="phys-token phys-rock">${ICONS.bount}</span>`).join("");
    const sticks = Array.from({ length: Math.min(6, team.hbel) }, () => `<span class="phys-token phys-stick">${ICONS.hbel}</span>`).join("");
    const hasBank = team.defa3Sghir > 0 || team.defa3Kbir > 0;
    return `
      <div class="token-tray ${teamCls}" id="${trayId}">
        <div class="token-tray-head">
          <span class="token-tray-title">${label}</span>
          <span class="token-tray-nums">${team.bount}R · ${team.hbel}S</span>
        </div>
        <div class="token-pieces">
          <div class="token-group">${rocks || `<span class="token-empty">0 ROCKS</span>`}</div>
          <div class="token-group">${sticks || `<span class="token-empty">0 STICKS</span>`}</div>
        </div>
        ${
          hasBank
            ? `<div class="token-batches">
                ${team.defa3Sghir ? `<span class="batch-chip">${ICONS.sghir} SGHIR</span>` : ""}
                ${team.defa3Kbir ? `<span class="batch-chip">${ICONS.kbir} KBIR</span>` : ""}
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
    <div class="token-tray is-bank" id="bankTray" title="Bank Pool: 8 Rocks & 6 Sticks">
      <div class="token-tray-head">
        <span class="token-tray-title">BANK</span>
        <span class="token-tray-nums">${remRocks}/8R · ${remSticks}/6S</span>
      </div>
      <div class="token-pieces">
        <div class="token-group">${Array.from({ length: remRocks }, () => `<span class="phys-token phys-rock">${ICONS.bount}</span>`).join("") || `<span class="token-empty">EMPTY</span>`}</div>
        <div class="token-group">${Array.from({ length: remSticks }, () => `<span class="phys-token phys-stick">${ICONS.hbel}</span>`).join("") || `<span class="token-empty">EMPTY</span>`}</div>
      </div>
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

    $(elSelector).innerHTML = `
      <div class="seat-plate ${teamCls} ${isTurn ? "is-active-turn" : ""}">
        <div class="seat-plate-row">
          <span class="team-dot ${teamCls}"></span>
          <span class="seat-name">${p.name}</span>
          <span class="seat-role">${roleLabel}</span>
          ${isDealer ? `<span class="dealer-chip">D</span>` : ""}
          ${isBankHolder ? `<span class="bank-holder-chip">BANK</span>` : ""}
          ${isTurn ? `<span class="turn-dot" aria-label="Playing">PLAYING...</span>` : ""}
        </div>
        ${bonus ? `<div class="bonus-chip">${bonus.label}</div>` : ""}
      </div>
      <div class="other-hand is-fanned is-${orientation}">${backs}</div>
      ${extraTrayHTML}
    `;
  };

  renderOtherSeat("#seatNorth", northSeat, "horizontal");
  renderOtherSeat("#seatWest", westSeat, "vertical", bankTrayHTML);
  renderOtherSeat(
    "#seatEast",
    eastSeat,
    "vertical",
    renderTokenPileHTML(g.teams[oppTeamIdx], g.teams[oppTeamIdx].name, oppTeamIdx === 0 ? "team-a" : "team-b", "oppTokens")
  );

  // Compute capture preview if hovering a card in hand
  const hoveredCard =
    isMyTurn && appState.hoveredCardId
      ? myPlayer.hand.find((c) => c.id === appState.hoveredCardId)
      : null;
  const previewIds = new Set(
    hoveredCard ? getCapturePreview(g.table, hoveredCard).map((c) => c.id) : []
  );

  // Table felt cards (or Separate-Side Face-Up Makla Counting Zones during DEAL_SUMMARY)
  const tableEl = $("#tableCards");
  if (g.phase === "DEAL_SUMMARY" && g.dealSummary) {
    const ds = g.dealSummary;
    const summaryKey = `${ds.dealNumber}`;
    const nextDealerSeat = (ds.dealerSeat + 1) % 4;
    const nextDealerName = g.players[nextDealerSeat]?.name || "NEXT PLAYER";
    const nextDealerRelPos = (nextDealerSeat - southSeat + 4) % 4;

    const myTeamIdx = teamOfSeat(southSeat);
    const oppTeamIdx = myTeamIdx === 0 ? 1 : 0;
    const myTeamName = g.teams[myTeamIdx].name;
    const oppTeamName = g.teams[oppTeamIdx].name;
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

      const renderPileRow = (prefix) =>
        [0, 1, 2, 3]
          .map(
            (i) =>
              `<div class="felt-pile is-row-pile" id="${prefix}Pile${i}"><div class="felt-pile-stack"></div><span class="felt-pile-count">0</span></div>`
          )
          .join("");

      tableEl.classList.add("is-counting");
      tableEl.innerHTML = `
        <div class="felt-count-stage">
          <!-- OPPONENT COUNTING ZONE (IN FRONT OF OPPONENTS) -->
          <div class="team-count-zone ${oppCls}" id="oppZone">
            <div class="zone-head">
              <span id="maklaCountOpp" class="team-live-pill ${oppCls}">${oppTeamName}: 0</span>
              <span class="zone-tag">OPPONENT SIDE</span>
            </div>
            <div class="felt-row-4">${renderPileRow("opp")}</div>
            <div id="oppSpecialCards" class="makla-special-cards"></div>
          </div>

          <!-- CENTER STATUS & ACTION STRIP -->
          <div class="felt-mid-strip">
            <span class="felt-qaa-pill">9A3A: ${ds.qaaResult}</span>
            <span id="maklaPhaseLabel" class="makla-phase">EACH TEAM COUNTS FACE-UP ON ITS SIDE...</span>
            <div class="felt-count-actions">
              <button class="btn btn-ghost" id="skipCountBtn">SKIP</button>
              <button class="btn btn-primary" id="nextDealBtn" disabled>COUNTING...</button>
            </div>
          </div>
          <div id="deckPassBanner" class="deck-pass-banner"></div>

          <!-- YOUR TEAM COUNTING ZONE (IN FRONT OF YOU) -->
          <div class="team-count-zone ${myCls}" id="myZone">
            <div class="zone-head">
              <span id="maklaCountMy" class="team-live-pill ${myCls}">${myTeamName} (YOU): 0</span>
              <span class="zone-tag">YOUR SIDE</span>
            </div>
            <div class="felt-row-4">${renderPileRow("my")}</div>
            <div id="mySpecialCards" class="makla-special-cards"></div>
          </div>
        </div>
      `;

      const nextBtn = tableEl.querySelector("#nextDealBtn");
      const skipBtn = tableEl.querySelector("#skipCountBtn");
      const enableNext = () => {
        if (nextBtn) {
          nextBtn.disabled = false;
          nextBtn.textContent = `START DEAL ${ds.dealNumber + 1}`;
        }
        if (skipBtn) skipBtn.style.display = "none";
      };

      const finishAnim = runMaklaCountAnimation({
        tableContainer: tableEl,
        myTeamName,
        oppTeamName,
        myCaptured,
        oppCaptured,
        myRelPos: 0,
        oppRelPos: 1,
        nextDealerRelPos,
        nextDealerName,
        speedMult: appState.speed === "fast" ? 0.6 : 1,
        onComplete: enableNext,
      });
      appState.cancelMaklaAnim = finishAnim;

      skipBtn.addEventListener("click", () => finishAnim());
      nextBtn.addEventListener("click", () => {
        appState.lastDealSummaryKey = null;
        tableEl.classList.remove("is-counting");
        room.requestNextDeal();
      });
    }
  } else {
    tableEl.classList.remove("is-counting");
    if (g.table.length === 0) {
      tableEl.innerHTML = `<div class="table-empty">TABLE IS EMPTY</div>`;
    } else {
      tableEl.innerHTML = g.table
        .map((card) =>
          renderCardHTML(card, {
            highlighted: previewIds.has(card.id),
          })
        )
        .join("");
    }
  }

  // South seat (YOU) + Your team's physical Rocks & Sticks tray right beside you!
  const myBonus = g.roundBonuses.find((b) => b.seat === southSeat);
  const myTeamCls = myPlayer.team === 0 ? "team-a" : "team-b";
  $("#seatSouthInfo").innerHTML = `
    <div class="south-header-row">
      <div class="seat-plate ${myTeamCls} ${isMyTurn ? "is-active-turn" : ""}">
        <div class="seat-plate-row">
          <span class="team-dot ${myTeamCls}"></span>
          <span class="seat-name">${myPlayer.name} (YOU)</span>
          <span class="seat-role">${myPlayer.team === 0 ? "TEAM A" : "TEAM B"}</span>
          ${g.dealerSeat === southSeat ? `<span class="dealer-chip">DEALER</span>` : ""}
        </div>
        ${
          myBonus
            ? `<div class="bonus-chip">${myBonus.label}${myBonus.ranks ? ` (${myBonus.ranks.join("/")})` : ""}</div>`
            : ""
        }
      </div>
      ${renderTokenPileHTML(g.teams[myTeamIdx], `${g.teams[myTeamIdx].name} (YOU)`, myTeamCls, "myTokens")}
    </div>
  `;

  const myHandEl = $("#myHand");
  const myCards = myPlayer.hand || [];
  myHandEl.innerHTML = myCards
    .map((card, idx) =>
      renderCardHTML(card, {
        playable: isMyTurn,
        selected: appState.hoveredCardId === card.id,
        style: fanStyle(idx, myCards.length, 10, 8),
      })
    )
    .join("");

  if (isMyTurn) {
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

  // History drawer
  const histEl = $("#gameHistoryList");
  histEl.innerHTML = g.history.length
    ? g.history
        .map((h) => `<div class="log-row log-${h.cls || "std"}"><span>D${h.deal}·R${h.round} ${h.text}</span></div>`)
        .join("")
    : `<div class="muted">NO EVENTS YET</div>`;

  // Game Over Overlay (Deal Summary now runs directly on the felt table!)
  const overlay = $("#tableOverlay");
  if (g.phase === "GAME_OVER" && g.winnerTeam !== null) {
    appState.lastDealSummaryKey = null;
    const winTeam = g.teams[g.winnerTeam];
    overlay.style.display = "flex";
    overlay.innerHTML = `
      <div class="modal-card is-win">
        <h3>${winTeam.name} WINS THE MATCH!</h3>
        <p class="modal-sub">2 BATCHES BANKED (DEFA3 SGHIR + DEFA3 KBIR)</p>
        <div class="summary-grid">
          <div class="summary-row"><span>TEAM A TOTAL</span><strong>${g.teams[0].totalPoints} PTS</strong></div>
          <div class="summary-row"><span>TEAM B TOTAL</span><strong>${g.teams[1].totalPoints} PTS</strong></div>
        </div>
        <div class="modal-actions">
          ${appState.isHost ? `<button class="btn btn-primary" id="newMatchBtn">PLAY NEW MATCH</button>` : `<span class="muted">WAITING FOR HOST TO START NEW MATCH...</span>`}
          <button class="btn btn-ghost" id="leaveAfterWinBtn">LEAVE ROOM</button>
        </div>
      </div>
    `;
    $("#newMatchBtn")?.addEventListener("click", () => room.requestNewMatch());
    $("#leaveAfterWinBtn")?.addEventListener("click", leaveRoom);
  } else {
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
  room.destroy();
  appState.view = "LOBBY";
  appState.roomCode = null;
  appState.game = null;
  appState.seats = [null, null, null, null];
  appState.mySeat = null;
  appState.statusMsg = "";
  render();
}

// ==================== INITIALIZATION ====================
function init() {
  initCalculator($("#calculatorView"));

  // Check URL params for invite link (?room=XXXX&mode=local)
  const params = new URLSearchParams(window.location.search);
  const urlRoom = params.get("room");
  const urlMode = params.get("mode");
  if (urlRoom) {
    $("#joinCodeInput").value = urlRoom.toUpperCase();
  }
  if (urlMode === "local") {
    appState.mode = "local";
    $("#modeSelect").value = "local";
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

  // Mode selector
  $("#modeSelect").addEventListener("change", (e) => {
    appState.mode = e.target.value;
  });

  // Solo vs AI
  $("#soloAiBtn").addEventListener("click", () => {
    sound.unlock();
    const name = $("#playerNameInput").value.trim() || "YOU";
    room.startSoloVsAI({ playerName: name });
  });

  // Fill empty seats with AI in waiting room
  $("#fillAiBtn").addEventListener("click", () => {
    sound.unlock();
    room.fillWithAI();
  });

  // Create room
  $("#createRoomBtn").addEventListener("click", () => {
    sound.unlock();
    const name = $("#playerNameInput").value.trim() || "PLAYER 1";
    const mode = $("#modeSelect").value;
    room.createRoom({ playerName: name, mode });
  });

  // Join room
  $("#joinRoomBtn").addEventListener("click", () => {
    sound.unlock();
    const name = $("#playerNameInput").value.trim() || "PLAYER";
    const code = $("#joinCodeInput").value.trim().toUpperCase();
    const mode = $("#modeSelect").value;
    room.joinRoom({ roomCode: code, playerName: name, mode });
  });

  // Waiting room controls
  $("#copyInviteBtn").addEventListener("click", async () => {
    const url = new URL(window.location.href);
    url.searchParams.set("room", appState.roomCode);
    if (appState.mode === "local") url.searchParams.set("mode", "local");
    else url.searchParams.delete("mode");
    try {
      await navigator.clipboard.writeText(url.toString());
      appState.statusMsg = "INVITE LINK COPIED!";
    } catch {
      appState.statusMsg = `SHARE CODE: ${appState.roomCode}`;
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
    $("#muteBtn").textContent = muted ? "SOUND: OFF" : "SOUND: ON";
  });

  // Speed toggle
  $("#speedBtn").addEventListener("click", () => {
    appState.speed = appState.speed === "normal" ? "fast" : "normal";
    room.setSpeed(appState.speed);
    $("#speedBtn").textContent = appState.speed === "fast" ? "SPEED: FAST" : "SPEED: NORMAL";
  });

  render();
}

init();
