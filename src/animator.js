// Visual Animation Layer for Hbal o Bant
// Animates card flights from seats -> table, capture highlights -> team Makla pile,
// and bold center callouts (DERBA, MISSA, 7BEL, 2 7BAL, 9A3A, ROUND DEAL).

import { ICONS, renderCardHTML, renderCardBackHTML } from "./cards.js";
import { teamOfSeat } from "./engine.js";
import { sound } from "./audio.js";

const SEAT_SELECTORS = ["#seatSouthInfo", "#seatEast", "#seatNorth", "#seatWest"];

function getFxLayer() {
  let layer = document.getElementById("fxLayer");
  if (!layer) {
    layer = document.createElement("div");
    layer.id = "fxLayer";
    layer.className = "fx-layer";
    document.body.appendChild(layer);
  }
  return layer;
}

function getCenterRect(el) {
  if (!el) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function createFlyingCardEl(card, x, y, extraClass = "") {
  const wrap = document.createElement("div");
  wrap.className = `fx-card ${extraClass}`;
  wrap.innerHTML = renderCardHTML(card);
  wrap.style.left = `${x}px`;
  wrap.style.top = `${y}px`;
  return wrap;
}

/**
 * Show a bold center callout badge for big plays (DERBA, MISSA, 7BEL, etc.)
 */
export function showCallout(title, subtitle = "", tone = "gold") {
  const layer = getFxLayer();
  const el = document.createElement("div");
  el.className = `fx-callout tone-${tone}`;
  el.innerHTML = `
    <div class="fx-callout-title">${title}</div>
    ${subtitle ? `<div class="fx-callout-sub">${subtitle}</div>` : ""}
  `;
  layer.appendChild(el);

  const anim = el.animate(
    [
      { opacity: 0, transform: "translate(-50%, -35%) scale(0.82)" },
      { opacity: 1, transform: "translate(-50%, -50%) scale(1.04)", offset: 0.16 },
      { opacity: 1, transform: "translate(-50%, -50%) scale(1)", offset: 0.78 },
      { opacity: 0, transform: "translate(-50%, -68%) scale(0.96)" },
    ],
    { duration: 1350, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
  );
  anim.onfinish = () => el.remove();
}

/**
 * Animate a played card flying from the acting player's seat to the table,
 * and if it captured cards, briefly display the matched cards then sweep them
 * to the capturing team's scoreboard!
 *
 * @param {object} opts
 * @param {number} opts.relativePos - 0 (South), 1 (East), 2 (North), 3 (West)
 * @param {object} opts.card - played card object
 * @param {boolean} opts.didCapture
 * @param {Array} opts.capturedCards - table cards captured
 * @param {number} opts.actorSeat - absolute seat 0..3
 * @param {Array} opts.events - engine events array
 * @param {string} opts.actorName
 * @param {number} opts.speedMult - 1 (normal) or 0.6 (fast)
 */
export function animatePlayMove({
  relativePos,
  card,
  didCapture,
  capturedCards = [],
  actorSeat,
  events = [],
  actorName = "",
  speedMult = 1,
}) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    triggerEventCallouts(events, actorName);
    return;
  }

  const layer = getFxLayer();
  const fromEl = document.querySelector(SEAT_SELECTORS[relativePos] || "#tableCards");
  const tableEl = document.querySelector("#tableCards");
  const from = getCenterRect(fromEl);
  const to = getCenterRect(tableEl);

  const flightMs = Math.round(380 * speedMult);
  const holdMs = Math.round(460 * speedMult);
  const sweepMs = Math.round(420 * speedMult);

  // 1. Fly the played card from seat -> center table
  const playedEl = createFlyingCardEl(card, from.x, from.y, didCapture ? "fx-capture-glow" : "");
  layer.appendChild(playedEl);

  const dx = to.x - from.x;
  const dy = to.y - from.y;

  const flyAnim = playedEl.animate(
    [
      { transform: "translate(-50%, -50%) scale(0.72) rotate(-6deg)", opacity: 0.7 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.06) rotate(0deg)`, opacity: 1 },
    ],
    { duration: flightMs, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
  );

  flyAnim.onfinish = () => {
    if (!didCapture) {
      // Gently fade out the overlay clone now that the real table card is visible
      const settle = playedEl.animate(
        [
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.04)`, opacity: 1 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1)`, opacity: 0 },
        ],
        { duration: Math.round(180 * speedMult), fill: "forwards" }
      );
      settle.onfinish = () => playedEl.remove();
      triggerEventCallouts(events, actorName);
      return;
    }

    // CAPTURE! Show played card + captured table cards fanned in center, then sweep to team HUD!
    playedEl.remove();
    const teamIdx = teamOfSeat(actorSeat);
    const hudTarget = document.querySelector(teamIdx === 0 ? ".hud-team-a" : ".hud-team-b");
    const dest = getCenterRect(hudTarget);

    const group = [card, ...capturedCards];
    const spacing = Math.min(68, 280 / Math.max(1, group.length));
    const startOffset = -((group.length - 1) * spacing) / 2;

    const clones = group.map((c, idx) => {
      const cx = to.x + startOffset + idx * spacing;
      const cy = to.y;
      const el = createFlyingCardEl(c, cx, cy, "fx-capture-glow");
      layer.appendChild(el);
      return { el, cx, cy };
    });

    // Trigger callouts right as the capture highlights!
    triggerEventCallouts(events, actorName);

    // Hold so the player clearly sees which cards were eaten, then sweep to scoreboard
    setTimeout(() => {
      clones.forEach(({ el, cx, cy }, idx) => {
        const sdx = dest.x - cx;
        const sdy = dest.y - cy;
        const a = el.animate(
          [
            { transform: "translate(-50%, -50%) scale(1.04)", opacity: 1 },
            { transform: `translate(calc(-50% + ${sdx}px), calc(-50% + ${sdy}px)) scale(0.35)`, opacity: 0.15 },
          ],
          {
            duration: sweepMs,
            delay: idx * 35,
            easing: "cubic-bezier(0.4, 0, 0.2, 1)",
            fill: "forwards",
          }
        );
        a.onfinish = () => el.remove();
      });

      // Pop the team HUD card counter
      if (hudTarget) {
        hudTarget.animate(
          [
            { transform: "scale(1)" },
            { transform: "scale(1.06)" },
            { transform: "scale(1)" },
          ],
          { duration: 280, easing: "ease-out" }
        );
      }
    }, holdMs);
  };
}

function triggerEventCallouts(events, actorName) {
  if (!events || !events.length) return;
  const types = new Set(events.map((e) => e.type));

  if (types.has("TWO_7BAL")) {
    showCallout("2 7BAL!", `${actorName} · +2 7BEL`, "fire");
  } else if (types.has("7BEL")) {
    showCallout("7BEL!", `${actorName} · +1 7BEL`, "fire");
  } else if (types.has("9A3A_12")) {
    showCallout("9A3A B 12!", `${actorName} · +1 7BEL`, "gold");
  } else if (types.has("9A3A_1")) {
    showCallout("9A3A B 1!", `OPPONENT GETS +1 7BEL`, "danger");
  } else if (types.has("NO_9A3A")) {
    showCallout("NO 9A3A!", `OPPONENT GETS +1 7BEL`, "danger");
  } else if (types.has("DERBA") && types.has("MISSA")) {
    showCallout("DERBA + MISSA!", `${actorName} · +2 BOUNT`, "gold");
  } else if (types.has("DERBA")) {
    showCallout("DERBA!", `${actorName} · +1 BOUNT`, "gold");
  } else if (types.has("MISSA")) {
    showCallout("MISSA!", `${actorName} CLEARED TABLE · +1 BOUNT`, "emerald");
  }
}

/**
 * Animate physical rocks (bount) or sticks (7bel) flying between the Bank tray
 * and a team's physical token pile on the table!
 */
export function animateTokenTransfer({
  tokenType = "bount", // "bount" (rock) | "hbel" (stick)
  count = 1,
  fromSelector = "#bankTray",
  toSelector = "#myTokens",
  speedMult = 1,
}) {
  if (count <= 0) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const layer = getFxLayer();
  const fromEl = document.querySelector(fromSelector);
  const toEl = document.querySelector(toSelector);
  if (!fromEl || !toEl) return;

  const from = getCenterRect(fromEl);
  const to = getCenterRect(toEl);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const clamped = Math.min(count, 6);

  for (let i = 0; i < clamped; i++) {
    const el = document.createElement("div");
    el.className = `fx-token fx-token-${tokenType}`;
    el.innerHTML = tokenType === "hbel" ? ICONS.hbel : ICONS.bount;
    el.style.left = `${from.x + (i % 2 === 0 ? -6 : 6)}px`;
    el.style.top = `${from.y}px`;
    layer.appendChild(el);

    const anim = el.animate(
      [
        { transform: "translate(-50%, -50%) scale(0.75)", opacity: 0.7 },
        {
          transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 - 24}px)) scale(1.25)`,
          opacity: 1,
          offset: 0.5,
        },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.95)`, opacity: 0 },
      ],
      {
        duration: Math.round(520 * speedMult),
        delay: i * Math.round(90 * speedMult),
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "forwards",
      }
    );
    anim.onfinish = () => el.remove();
  }
}

/**
 * Separate-side Moroccan on-table Makla counting ritual:
 * - YOUR team counts its captured cards FACE-UP into 4 piles right in front of YOU (bottom zone)
 * - OPPONENT team counts its captured cards FACE-UP into 4 piles right in front of THEM (top zone)
 * - Both count simultaneously at 4 cards/sec (250ms per card) — never mixed together during counting!
 * - Every card above 20 (#21, #22...) glows gold, plays a rising chime, and pops into that team's +1 BOUNT row
 * - After counting finishes, both teams' piles gather and fly to the next dealer's seat!
 */
export function runMaklaCountAnimation({
  tableContainer,
  myTeamName,
  oppTeamName,
  myCaptured = [],
  oppCaptured = [],
  myRelPos = 0,
  oppRelPos = 1,
  nextDealerRelPos = 1,
  nextDealerName,
  speedMult = 1,
  onComplete,
}) {
  let cancelled = false;
  const timers = [];
  const later = (fn, ms) => {
    const id = setTimeout(() => {
      if (!cancelled) fn();
    }, ms);
    timers.push(id);
  };

  const layer = getFxLayer();
  const myCountEl = tableContainer.querySelector("#maklaCountMy");
  const oppCountEl = tableContainer.querySelector("#maklaCountOpp");
  const phaseEl = tableContainer.querySelector("#maklaPhaseLabel");
  const myPiles = [0, 1, 2, 3].map((i) => tableContainer.querySelector(`#myPile${i}`));
  const oppPiles = [0, 1, 2, 3].map((i) => tableContainer.querySelector(`#oppPile${i}`));
  const myPileCounts = [0, 0, 0, 0];
  const oppPileCounts = [0, 0, 0, 0];
  const mySpecialRow = tableContainer.querySelector("#mySpecialCards");
  const oppSpecialRow = tableContainer.querySelector("#oppSpecialCards");
  const passBanner = tableContainer.querySelector("#deckPassBanner");

  const fromMyEl = document.querySelector(SEAT_SELECTORS[myRelPos] || "#seatSouthInfo");
  const fromOppEl = document.querySelector(SEAT_SELECTORS[oppRelPos] || "#seatEast");
  const nextDealerEl = document.querySelector(SEAT_SELECTORS[nextDealerRelPos] || "#seatEast");

  const totalMy = myCaptured.length;
  const totalOpp = oppCaptured.length;
  const extrasMy = Math.max(0, totalMy - 20);
  const extrasOpp = Math.max(0, totalOpp - 20);

  const renderFinalExtras = (rowEl, cards) => {
    const extraList = cards.slice(20);
    if (!rowEl || !extraList.length || rowEl.children.length >= extraList.length) return;
    rowEl.innerHTML = extraList
      .map(
        (card, idx) => `
        <div class="special-bount-wrap">
          ${renderCardHTML(card, { compact: true })}
          <span class="special-bount-badge">#${21 + idx} +1</span>
        </div>
      `
      )
      .join("");
  };

  const finishNow = () => {
    cancelled = true;
    timers.forEach(clearTimeout);
    if (myCountEl) {
      myCountEl.textContent = `${myTeamName} (YOU): ${totalMy}${extrasMy > 0 ? ` (+${extrasMy} BOUNT)` : ""}`;
      if (extrasMy > 0) myCountEl.classList.add("is-winner-count");
    }
    if (oppCountEl) {
      oppCountEl.textContent = `${oppTeamName}: ${totalOpp}${extrasOpp > 0 ? ` (+${extrasOpp} BOUNT)` : ""}`;
      if (extrasOpp > 0) oppCountEl.classList.add("is-winner-count");
    }
    if (phaseEl) phaseEl.textContent = "COUNT COMPLETE · DECK PASSED";
    [...myPiles, ...oppPiles].forEach((p) => p?.classList.add("is-gathered"));
    renderFinalExtras(mySpecialRow, myCaptured);
    renderFinalExtras(oppSpecialRow, oppCaptured);
    if (passBanner) {
      passBanner.classList.add("is-visible");
      passBanner.textContent = `DECK PASSED TO NEXT DEALER: ${nextDealerName}`;
    }
    if (onComplete) onComplete();
  };

  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    finishNow();
    return () => {};
  }

  function flyFaceUpCard(fromEl, pileEl, card, isSpecial) {
    if (!pileEl || !card) return;
    const from = getCenterRect(fromEl);
    const to = getCenterRect(pileEl);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const rot = (Math.random() * 10 - 5).toFixed(1);

    const el = document.createElement("div");
    el.className = `fx-card fx-faceup-fly ${isSpecial ? "fx-special-faceup" : ""}`;
    el.innerHTML = renderCardHTML(card, { compact: true });
    el.style.left = `${from.x}px`;
    el.style.top = `${from.y}px`;
    layer.appendChild(el);

    const anim = el.animate(
      [
        { transform: "translate(-50%, -50%) scale(0.72) rotate(-8deg)", opacity: 0.75 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(${rot}deg)`, opacity: 1 },
      ],
      { duration: Math.round(190 * speedMult), easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
    );
    anim.onfinish = () => el.remove();
  }

  function landFaceUpOnPile(pilesArr, countsArr, pileIdx, card, cardNum, isSpecial) {
    const pile = pilesArr[pileIdx];
    countsArr[pileIdx]++;
    if (!pile) return;
    const stack = pile.querySelector(".felt-pile-stack");
    if (stack) {
      const rot = ((cardNum * 7) % 11) - 5;
      const cardEl = document.createElement("div");
      cardEl.className = `felt-faceup-card ${isSpecial ? "is-special" : ""}`;
      cardEl.style.transform = `translateY(${-Math.min(7, countsArr[pileIdx] * 0.9)}px) rotate(${rot}deg)`;
      cardEl.innerHTML = renderCardHTML(card, { compact: true });
      stack.appendChild(cardEl);
      while (stack.children.length > 3) {
        stack.removeChild(stack.firstChild);
      }
    }
    const badge = pile.querySelector(".felt-pile-count");
    if (badge) badge.textContent = String(countsArr[pileIdx]);
    pile.classList.remove("is-bump", "is-special-bump");
    void pile.offsetWidth;
    pile.classList.add(isSpecial ? "is-special-bump" : "is-bump");
  }

  // 4 cards per second per team = 250ms step!
  const stepMs = Math.round(250 * speedMult);
  const halfStep = Math.round(stepMs / 2);
  const maxLen = Math.max(totalMy, totalOpp);
  const startOffset = Math.round(220 * speedMult);

  for (let i = 0; i < maxLen; i++) {
    const tMy = startOffset + i * stepMs;
    const tOpp = tMy + halfStep;

    // YOUR team counts in front of YOU (myPiles 0..3)
    if (i < totalMy) {
      const card = myCaptured[i];
      const num = i + 1;
      const isSpecial = num > 20;
      const pileIdx = i % 4;
      later(() => {
        flyFaceUpCard(fromMyEl, myPiles[pileIdx], card, isSpecial);
        landFaceUpOnPile(myPiles, myPileCounts, pileIdx, card, num, isSpecial);
        if (myCountEl) {
          myCountEl.textContent = isSpecial
            ? `${myTeamName} (YOU): ${num} (+${num - 20} BOUNT)`
            : `${myTeamName} (YOU): ${num}`;
          if (isSpecial) myCountEl.classList.add("is-winner-count");
        }
        if (isSpecial) {
          if (phaseEl) {
            phaseEl.textContent = `${myTeamName} ABOVE 20 — SPECIAL BOUNT CARDS!`;
            phaseEl.classList.add("is-gold");
          }
          if (mySpecialRow) {
            const wrap = document.createElement("div");
            wrap.className = "special-bount-wrap is-pop";
            wrap.innerHTML = `
              ${renderCardHTML(card, { compact: true })}
              <span class="special-bount-badge">#${num} +1</span>
            `;
            mySpecialRow.appendChild(wrap);
          }
          sound.playBountTick(num - 21);
        } else {
          sound.playCountTick(num);
        }
      }, tMy);
    }

    // OPPONENT team counts in front of THEM (oppPiles 0..3)
    if (i < totalOpp) {
      const card = oppCaptured[i];
      const num = i + 1;
      const isSpecial = num > 20;
      const pileIdx = i % 4;
      later(() => {
        flyFaceUpCard(fromOppEl, oppPiles[pileIdx], card, isSpecial);
        landFaceUpOnPile(oppPiles, oppPileCounts, pileIdx, card, num, isSpecial);
        if (oppCountEl) {
          oppCountEl.textContent = isSpecial
            ? `${oppTeamName}: ${num} (+${num - 20} BOUNT)`
            : `${oppTeamName}: ${num}`;
          if (isSpecial) oppCountEl.classList.add("is-winner-count");
        }
        if (isSpecial) {
          if (phaseEl) {
            phaseEl.textContent = `${oppTeamName} ABOVE 20 — SPECIAL BOUNT CARDS!`;
            phaseEl.classList.add("is-gold");
          }
          if (oppSpecialRow) {
            const wrap = document.createElement("div");
            wrap.className = "special-bount-wrap is-pop";
            wrap.innerHTML = `
              ${renderCardHTML(card, { compact: true })}
              <span class="special-bount-badge">#${num} +1</span>
            `;
            oppSpecialRow.appendChild(wrap);
          }
          sound.playBountTick(num - 21);
        } else {
          sound.playCountTick(num + 2);
        }
      }, tOpp);
    }
  }

  const endCountMs = startOffset + maxLen * stepMs + Math.round(350 * speedMult);

  // Gather both teams' piles and pass the 40-card deck to the NEXT DEALER'S seat!
  later(() => {
    if (phaseEl) phaseEl.textContent = "GATHERING DECK FOR NEXT DEALER...";
    [...myPiles, ...oppPiles].forEach((p) => p?.classList.add("is-gathered"));
    sound.playDeckPass();

    const dest = getCenterRect(nextDealerEl);
    [tableContainer.querySelector("#myZone"), tableContainer.querySelector("#oppZone")].forEach((zoneEl, idx) => {
      if (!zoneEl) return;
      const origin = getCenterRect(zoneEl);
      const deckEl = document.createElement("div");
      deckEl.className = "fx-card fx-deck-pass";
      deckEl.innerHTML = renderCardBackHTML({ compact: true });
      deckEl.style.left = `${origin.x}px`;
      deckEl.style.top = `${origin.y}px`;
      layer.appendChild(deckEl);

      const ddx = dest.x - origin.x;
      const ddy = dest.y - origin.y;
      const passAnim = deckEl.animate(
        [
          { transform: "translate(-50%, -50%) scale(1.1) rotate(0deg)", opacity: 1 },
          { transform: `translate(calc(-50% + ${ddx}px), calc(-50% + ${ddy}px)) scale(0.7) rotate(${idx === 0 ? 12 : -12}deg)`, opacity: 0 },
        ],
        { duration: Math.round(640 * speedMult), delay: idx * 90, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
      );
      passAnim.onfinish = () => deckEl.remove();
    });
  }, endCountMs);

  later(() => {
    if (passBanner) {
      passBanner.classList.add("is-visible");
      passBanner.textContent = `DECK PASSED TO NEXT DEALER: ${nextDealerName}`;
    }
    if (onComplete) onComplete();
  }, endCountMs + Math.round(680 * speedMult));

  return finishNow;
}
