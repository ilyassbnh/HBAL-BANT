// Hbal o Bant Manual Score Calculator — Multi-language (Darija AR / FR / EN)
import { ICONS } from "./cards.js";
import { t } from "./i18n.js";
import {
  processBank,
  totalPoints,
  totalBatches,
  hasWon,
  bountsToWin,
  isTeamInEndgameLimit,
} from "./engine.js";

const CALC_ENDGAME_DISABLED = new Set(["ronda", "missa", "tringa"]);

const ACTIONS = [
  { id: "derba", labelKey: "calcActDerba", bount: 1, hbel: 0, target: "self" },
  { id: "missa", labelKey: "calcActMissa", bount: 1, hbel: 0, target: "self" },
  { id: "hbel", labelKey: "calcActHbel", bount: 0, hbel: 1, target: "self" },
  { id: "twoHbal", labelKey: "calcAct2Hbal", bount: 0, hbel: 2, target: "self" },
  { id: "ronda", labelKey: "calcActRonda", bount: 1, hbel: 0, target: "self" },
  { id: "tringa", labelKey: "calcActTringa", bount: 0, hbel: 1, target: "self" },
  { id: "qaa12", labelKey: "calcActQaa12", bount: 0, hbel: 1, target: "self" },
  { id: "qaa1", labelKey: "calcActQaa1", bount: 0, hbel: 1, target: "other" },
  { id: "noQaa", labelKey: "calcActNoQaa", bount: 0, hbel: 1, target: "other" },
  { id: "makla", labelKey: "calcActMakla", type: "makla", target: "self" },
];

export function initCalculator(rootEl) {
  let state = {
    teams: [
      { id: 0, name: t("teamUs"), bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0 },
      { id: 1, name: t("teamThem"), bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0 },
    ],
    history: [],
    snapshots: [],
  };

  function syncTeamNames() {
    state.teams[0].name = t("teamUs");
    state.teams[1].name = t("teamThem");
  }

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
    return isTeamInEndgameLimit(team) && CALC_ENDGAME_DISABLED.has(action.id);
  }

  function applyAction(teamIndex, action) {
    syncTeamNames();
    const gameOver = state.teams.some(hasWon);
    const actor = state.teams[teamIndex];
    if (isActionDisabled(actor, action, gameOver)) return;

    const actLabel = t(action.labelKey);

    if (action.type === "makla") {
      const raw = prompt(t("calcMaklaPrompt"));
      if (raw === null) return;
      const count = Number(raw.trim());
      if (!Number.isInteger(count) || count <= 0 || count > 20) return;
      saveSnapshot();
      actor.bount += count;
      addLog(`${actor.name}: ${actLabel} -> +${count} ${t("bountUnit")}`);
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
      addLog(`${actor.name}: ${actLabel} -> +1 ${t("hbelUnit")} (${recipient.name})`);
    } else {
      addLog(`${actor.name}: ${actLabel}`);
    }
    processBank(recipient, addLog);
    render();
  }

  function render() {
    syncTeamNames();
    const winner = state.teams.find(hasWon);
    const gameOver = Boolean(winner);
    const ptsA = totalPoints(state.teams[0]);
    const ptsB = totalPoints(state.teams[1]);
    const diff = ptsA - ptsB;
    const absDiff = Math.abs(diff);
    const diffHbel = Math.floor(absDiff / 5);
    const diffBount = absDiff % 5;
    const leaderText =
      diff > 0
        ? t("calcLeading", { name: state.teams[0].name })
        : diff < 0
        ? t("calcLeading", { name: state.teams[1].name })
        : t("calcTied");
    const closeTeams = !gameOver ? state.teams.filter(isTeamInEndgameLimit) : [];

    rootEl.innerHTML = `
      <div class="calc-wrap">
        ${winner ? `<div class="banner-win">${t("calcWonBanner", { name: winner.name })}</div>` : ""}
        ${
          closeTeams.length
            ? `<div class="banner-limit">${t("calcLimitBanner", {
                list: closeTeams.map((tm) => `${tm.name} (${t("calcLeft", { n: bountsToWin(tm) })})`).join(" · "),
              })}</div>`
            : ""
        }
        <div class="calc-bar">
          <h2>${t("calcTitle")}</h2>
          <div class="calc-controls">
            <button class="btn btn-ghost" id="calcUndo" ${state.snapshots.length === 0 ? "disabled" : ""}>${t("calcUndo")}</button>
            <button class="btn btn-ghost" id="calcReset">${t("calcReset")}</button>
          </div>
        </div>
        <div class="calc-grid">
          <div class="calc-panel calc-team-a" id="calcTeam0"></div>
          <div class="calc-panel calc-diff">
            <div class="diff-title">${t("calcDiff")}</div>
            <div class="diff-pill">${leaderText}</div>
            <div class="calc-diff-nums">
              <div class="stat-box">${ICONS.bount}<strong>${diffBount}</strong><span>${t("bountUnit")}</span></div>
              <div class="stat-box">${ICONS.hbel}<strong>${diffHbel}</strong><span>${t("hbelUnit")}</span></div>
            </div>
          </div>
          <div class="calc-panel calc-team-b" id="calcTeam1"></div>
        </div>
        <div class="calc-panel calc-history">
          <strong>${t("historyTitle")}</strong>
          <div class="calc-history-list">
            ${
              state.history.length
                ? state.history
                    .map(
                      (h) =>
                        `<div class="log-row log-${h.cls || "std"}"><span>${h.text}</span><span class="log-time">${h.time}</span></div>`
                    )
                    .join("")
                : `<div class="muted">${t("emptyHistory")}</div>`
            }
          </div>
        </div>
      </div>
    `;

    [0, 1].forEach((idx) => {
      const tm = state.teams[idx];
      const box = rootEl.querySelector(`#calcTeam${idx}`);
      const won = hasWon(tm);
      box.innerHTML = `
        <div class="calc-team-head">
          <span class="calc-team-name">${tm.name}</span>
          ${won ? `<span class="tag-win">${t("calcWinnerTag")}</span>` : `<span class="tag-batches">${t("calcBatches", { n: totalBatches(tm) })}</span>`}
        </div>
        <div class="calc-pills">
          <span class="bank-pill ${tm.defa3Sghir ? "is-done" : ""}">${ICONS.sghir} ${t("sghirShort")} ${tm.defa3Sghir}/1</span>
          <span class="bank-pill ${tm.defa3Kbir ? "is-done" : ""}">${ICONS.kbir} ${t("kbirShort")} ${tm.defa3Kbir}/1</span>
        </div>
        <div class="calc-stats">
          <div class="stat-box">${ICONS.bount}<strong>${tm.bount}</strong><span>${t("bountUnit")}</span></div>
          <div class="stat-box">${ICONS.hbel}<strong>${tm.hbel}</strong><span>${t("hbelUnit")}</span></div>
        </div>
        <div class="calc-actions" id="calcAct${idx}"></div>
      `;
      const actWrap = box.querySelector(`#calcAct${idx}`);
      ACTIONS.forEach((act) => {
        const btn = document.createElement("button");
        btn.className = `btn btn-calc ${act.type === "makla" ? "is-full" : ""}`;
        btn.textContent = t(act.labelKey);
        btn.disabled = isActionDisabled(tm, act, gameOver);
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
          { id: 0, name: t("teamUs"), bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0 },
          { id: 1, name: t("teamThem"), bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0 },
        ],
        history: [],
        snapshots: [],
      };
      render();
    });
  }

  render();
  return render;
}
