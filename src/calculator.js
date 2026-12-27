// Hbal o Bant Manual Score Calculator — Moroccan Darija (Arabic script)
import { ICONS } from "./cards.js";
import {
  processBank,
  totalPoints,
  totalBatches,
  hasWon,
  bountsToWin,
  isTeamInEndgameLimit,
} from "./engine.js";

const CALC_ENDGAME_DISABLED = new Set(["روندا", "ميسا", "ترينغا"]);

const ACTIONS = [
  { label: "ضربة", bount: 1, hbel: 0, target: "self" },
  { label: "ميسا", bount: 1, hbel: 0, target: "self" },
  { label: "حبل", bount: 0, hbel: 1, target: "self" },
  { label: "2 حبال", bount: 0, hbel: 2, target: "self" },
  { label: "روندا", bount: 1, hbel: 0, target: "self" },
  { label: "ترينغا", bount: 0, hbel: 1, target: "self" },
  { label: "قاعة ب 12", bount: 0, hbel: 1, target: "self" },
  { label: "قاعة ب 1", bount: 0, hbel: 1, target: "other" },
  { label: "ما كايناش قاعة", bount: 0, hbel: 1, target: "other" },
  { label: "ماكلة", type: "makla", target: "self" },
];

export function initCalculator(rootEl) {
  let state = {
    teams: [
      { name: "حنا", bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0 },
      { name: "هوما", bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0 },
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
      const raw = prompt("دخل عدد الماكلة (1 - 20 · كل ورقة = +1 بنط):");
      if (raw === null) return;
      const count = Number(raw.trim());
      if (!Number.isInteger(count) || count <= 0 || count > 20) return;
      saveSnapshot();
      actor.bount += count;
      addLog(`${actor.name}: ماكلة ← +${count} بنط`);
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
      addLog(`${actor.name}: ${action.label} ← +1 حبل ل ${recipient.name}`);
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
      diff > 0 ? `${state.teams[0].name} رابح` : diff < 0 ? `${state.teams[1].name} رابح` : "معادلين";
    const closeTeams = !gameOver ? state.teams.filter(isTeamInEndgameLimit) : [];

    rootEl.innerHTML = `
      <div class="calc-wrap">
        ${winner ? `<div class="banner-win">${winner.name} جمعو 2 دفعات ف البنكة وربحو!</div>` : ""}
        ${
          closeTeams.length
            ? `<div class="banner-limit">الحد خدام ل ${closeTeams
                .map((t) => `${t.name} (باقي ${bountsToWin(t)})`)
                .join(" · ")} — روندا، ميسا وترينغا محبوسين</div>`
            : ""
        }
        <div class="calc-bar">
          <h2>حساب يدوي</h2>
          <div class="calc-controls">
            <button class="btn btn-ghost" id="calcUndo" ${state.snapshots.length === 0 ? "disabled" : ""}>رجع</button>
            <button class="btn btn-ghost" id="calcReset">عاود</button>
          </div>
        </div>
        <div class="calc-grid">
          <div class="calc-panel calc-team-a" id="calcTeam0"></div>
          <div class="calc-panel calc-diff">
            <div class="diff-title">الفرق</div>
            <div class="diff-pill">${leaderText}</div>
            <div class="calc-diff-nums">
              <div class="stat-box">${ICONS.bount}<strong>${diffBount}</strong><span>بنط</span></div>
              <div class="stat-box">${ICONS.hbel}<strong>${diffHbel}</strong><span>حبل</span></div>
            </div>
          </div>
          <div class="calc-panel calc-team-b" id="calcTeam1"></div>
        </div>
        <div class="calc-panel calc-history">
          <strong>تاريخ البنكة والجولات</strong>
          <div class="calc-history-list">
            ${
              state.history.length
                ? state.history
                    .map(
                      (h) =>
                        `<div class="log-row log-${h.cls || "std"}"><span>${h.text}</span><span class="log-time">${h.time}</span></div>`
                    )
                    .join("")
                : `<div class="muted">ما كاين والو دابا</div>`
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
          ${won ? `<span class="tag-win">رابح</span>` : `<span class="tag-batches">${totalBatches(t)}/2 دفعات</span>`}
        </div>
        <div class="calc-pills">
          <span class="bank-pill ${t.defa3Sghir ? "is-done" : ""}">${ICONS.sghir} صغير ${t.defa3Sghir}/1</span>
          <span class="bank-pill ${t.defa3Kbir ? "is-done" : ""}">${ICONS.kbir} كبير ${t.defa3Kbir}/1</span>
        </div>
        <div class="calc-stats">
          <div class="stat-box">${ICONS.bount}<strong>${t.bount}</strong><span>بنط</span></div>
          <div class="stat-box">${ICONS.hbel}<strong>${t.hbel}</strong><span>حبل</span></div>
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
          { name: "حنا", bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0 },
          { name: "هوما", bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0 },
        ],
        history: [],
        snapshots: [],
      };
      render();
    });
  }

  render();
}
