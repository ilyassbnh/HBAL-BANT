// Preserved Hbal o Bant Manual Score Calculator module
import { ICONS } from "./cards.js";
import {
  WIN_TOTAL_POINTS,
  ENDGAME_BOUNT_LIMIT,
  processBank,
  totalPoints,
  totalBatches,
  hasWon,
  bountsToWin,
  isTeamInEndgameLimit,
} from "./engine.js";

const CALC_ENDGAME_DISABLED = new Set(["RONDA", "MISSA", "TRINGA"]);

const ACTIONS = [
  { label: "DERBA", bount: 1, hbel: 0, target: "self" },
  { label: "MISSA", bount: 1, hbel: 0, target: "self" },
  { label: "7BEL", bount: 0, hbel: 1, target: "self" },
  { label: "2 7BAL", bount: 0, hbel: 2, target: "self" },
  { label: "RONDA", bount: 1, hbel: 0, target: "self" },
  { label: "TRINGA", bount: 0, hbel: 1, target: "self" },
  { label: "9A3A B 12", bount: 0, hbel: 1, target: "self" },
  { label: "9A3A B 1", bount: 0, hbel: 1, target: "other" },
  { label: "NO 9A3A", bount: 0, hbel: 1, target: "other" },
  { label: "MAKLA", type: "makla", target: "self" },
];

export function initCalculator(rootEl) {
  let state = {
    teams: [
      { name: "TEAM A", bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0 },
      { name: "TEAM B", bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0 },
    ],
    history: [],
    snapshots: [],
  };

  function saveSnapshot() {
    state.snapshots.push(JSON.stringify({ teams: state.teams, history: state.history }));
  }

  function addLog(text, cls = "") {
    state.history.unshift({
      text,
      cls,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });
  }

  function isActionDisabled(team, action, gameOver) {
    if (gameOver) return true;
    return isTeamInEndgameLimit(team) && CALC_ENDGAME_DISABLED.has(action.label);
  }

  function applyAction(teamIndex, action) {
    const gameOver = state.teams.some(hasWon);
    const actor = state.teams[teamIndex];
    if (isActionDisabled(actor, action, gameOver)) return;

    if (action.type === "makla") {
      const raw = prompt("ENTER MAKLA COUNT (1 - 20 · EACH = +1 BOUNT):");
      if (raw === null) return;
      const count = Number(raw.trim());
      if (!Number.isInteger(count) || count <= 0 || count > 20) return;
      saveSnapshot();
      actor.bount += count;
      addLog(`${actor.name}: MAKLA -> +${count} BOUNT`);
      processBank(actor, addLog);
      render();
      return;
    }

    const recipientIndex = action.target === "other" ? (teamIndex === 0 ? 1 : 0) : teamIndex;
    saveSnapshot();
    const recipient = state.teams[recipientIndex];
    recipient.bount += action.bount || 0;
    recipient.hbel += action.hbel || 0;

    if (action.target === "other") {
      addLog(`${actor.name}: ${action.label} -> +1 7BEL TO ${recipient.name}`);
    } else {
      addLog(`${actor.name}: ${action.label}`);
    }
    processBank(recipient, addLog);
    render();
  }

  function render() {
    const winner = state.teams.find(hasWon);
    const gameOver = Boolean(winner);
    const ptsA = totalPoints(state.teams[0]);
    const ptsB = totalPoints(state.teams[1]);
    const diff = ptsA - ptsB;
    const absDiff = Math.abs(diff);
    const diffHbel = Math.floor(absDiff / 5);
    const diffBount = absDiff % 5;
    const leaderText =
      diff > 0 ? `${state.teams[0].name} LEADS` : diff < 0 ? `${state.teams[1].name} LEADS` : "TIED";
    const closeTeams = !gameOver ? state.teams.filter(isTeamInEndgameLimit) : [];

    rootEl.innerHTML = `
      <div class="calc-wrap">
        ${winner ? `<div class="banner-win">${winner.name} HAS 2 BATCHES IN THE BANK AND WINS</div>` : ""}
        ${
          closeTeams.length
            ? `<div class="banner-limit">LIMIT ACTIVE FOR ${closeTeams
                .map((t) => `${t.name} (${bountsToWin(t)} TO WIN)`)
                .join(" · ")} — RONDA, MISSA & TRINGA DISABLED</div>`
            : ""
        }
        <div class="calc-bar">
          <h2>MANUAL SCORE CALCULATOR</h2>
          <div class="calc-controls">
            <button class="btn btn-ghost" id="calcUndo" ${state.snapshots.length === 0 ? "disabled" : ""}>UNDO</button>
            <button class="btn btn-ghost" id="calcReset">RESET</button>
          </div>
        </div>
        <div class="calc-grid">
          <div class="calc-panel calc-team-a" id="calcTeam0"></div>
          <div class="calc-panel calc-diff">
            <div class="diff-title">DIFFERENCE</div>
            <div class="diff-pill">${leaderText}</div>
            <div class="calc-diff-nums">
              <div class="stat-box">${ICONS.bount}<strong>${diffBount}</strong><span>BOUNT</span></div>
              <div class="stat-box">${ICONS.hbel}<strong>${diffHbel}</strong><span>7BEL</span></div>
            </div>
          </div>
          <div class="calc-panel calc-team-b" id="calcTeam1"></div>
        </div>
        <div class="calc-panel calc-history">
          <strong>BANK & ROUND HISTORY</strong>
          <div class="calc-history-list">
            ${
              state.history.length
                ? state.history
                    .map(
                      (h) =>
                        `<div class="log-row log-${h.cls || "std"}"><span>${h.text}</span><span class="log-time">${h.time}</span></div>`
                    )
                    .join("")
                : `<div class="muted">NO ACTIONS RECORDED YET</div>`
            }
          </div>
        </div>
      </div>
    `;

    [0, 1].forEach((idx) => {
      const t = state.teams[idx];
      const box = rootEl.querySelector(`#calcTeam${idx}`);
      const won = hasWon(t);
      box.innerHTML = `
        <div class="calc-team-head">
          <span class="calc-team-name">${t.name}</span>
          ${won ? `<span class="tag-win">WINNER</span>` : `<span class="tag-batches">${totalBatches(t)}/2 BATCHES</span>`}
        </div>
        <div class="calc-pills">
          <span class="bank-pill ${t.defa3Sghir ? "is-done" : ""}">${ICONS.sghir} SGHIR ${t.defa3Sghir}/1</span>
          <span class="bank-pill ${t.defa3Kbir ? "is-done" : ""}">${ICONS.kbir} KBIR ${t.defa3Kbir}/1</span>
        </div>
        <div class="calc-stats">
          <div class="stat-box">${ICONS.bount}<strong>${t.bount}</strong><span>BOUNT</span></div>
          <div class="stat-box">${ICONS.hbel}<strong>${t.hbel}</strong><span>7BEL</span></div>
        </div>
        <div class="calc-actions" id="calcAct${idx}"></div>
      `;
      const actWrap = box.querySelector(`#calcAct${idx}`);
      ACTIONS.forEach((act) => {
        const btn = document.createElement("button");
        btn.className = `btn btn-calc ${act.type === "makla" ? "is-full" : ""}`;
        btn.textContent = act.label;
        btn.disabled = isActionDisabled(t, act, gameOver);
        btn.addEventListener("click", () => applyAction(idx, act));
        actWrap.appendChild(btn);
      });
    });

    rootEl.querySelector("#calcUndo")?.addEventListener("click", () => {
      const prev = state.snapshots.pop();
      if (!prev) return;
      const parsed = JSON.parse(prev);
      state.teams = parsed.teams;
      state.history = parsed.history;
      render();
    });

    rootEl.querySelector("#calcReset")?.addEventListener("click", () => {
      state = {
        teams: [
          { name: "TEAM A", bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0 },
          { name: "TEAM B", bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0 },
        ],
        history: [],
        snapshots: [],
      };
      render();
    });
  }

  render();
}
