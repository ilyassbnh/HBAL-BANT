// Visual Animation Layer for Hbal o Bant
// Animates card flights from seats -> table, capture highlights -> team Makla pile,
// and bold center callouts (DERBA, MISSA, 7BEL, 2 7BAL, 9A3A, ROUND DEAL).

import { renderCardHTML, renderCardBackHTML } from "./cards.js";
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
 * Dual-team Moroccan on-table Makla counting & 4-pile shuffle ritual:
 * - One player from Team A AND one player from Team B both count simultaneously
 *   at 4 cards/sec (250ms per card), tossing real FACE-UP cards into the 2x2 piles!
 * - Every card above 20 (#21, #22...) glows gold, plays a rising chime, and pops into the +1 BOUNT showcase
 * - Once all 40 cards are dealt into the 4 piles, the deck gathers and flies to the next dealer's seat!
 */
export function runMaklaCountAnimation({
  tableContainer,
  capturedA = [],
  capturedB = [],
  teamARelPos = 0,
  teamBRelPos = 1,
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
  const countAEl = tableContainer.querySelector("#maklaCountA");
  const countBEl = tableContainer.querySelector("#maklaCountB");
  const phaseEl = tableContainer.querySelector("#maklaPhaseLabel");
  const piles = [0, 1, 2, 3].map((i) => tableContainer.querySelector(`#feltPile${i}`));
  const pileCounts = [0, 0, 0, 0];
  const specialRow = tableContainer.querySelector("#maklaSpecialCards");
  const passBanner = tableContainer.querySelector("#deckPassBanner");

  const fromAEl = document.querySelector(SEAT_SELECTORS[teamARelPos] || "#seatSouthInfo");
  const fromBEl = document.querySelector(SEAT_SELECTORS[teamBRelPos] || "#seatEast");
  const nextDealerEl = document.querySelector(SEAT_SELECTORS[nextDealerRelPos] || "#seatEast");

  const totalA = capturedA.length;
  const totalB = capturedB.length;
  const extrasA = Math.max(0, totalA - 20);
  const extrasB = Math.max(0, totalB - 20);

  const renderFinalExtras = () => {
    const extraList = extrasA > 0 ? capturedA.slice(20) : extrasB > 0 ? capturedB.slice(20) : [];
    if (!specialRow || !extraList.length || specialRow.children.length >= extraList.length) return;
    specialRow.innerHTML = extraList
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
    if (countAEl) {
      countAEl.textContent = `TEAM A: ${totalA}${extrasA > 0 ? ` (+${extrasA})` : ""}`;
      if (extrasA > 0) countAEl.classList.add("is-winner-count");
    }
    if (countBEl) {
      countBEl.textContent = `TEAM B: ${totalB}${extrasB > 0 ? ` (+${extrasB})` : ""}`;
      if (extrasB > 0) countBEl.classList.add("is-winner-count");
    }
    if (phaseEl) phaseEl.textContent = "ALL 40 CARDS COUNTED & SHUFFLED";
    piles.forEach((p, idx) => {
      if (!p) return;
      p.classList.add("is-gathered");
      const badge = p.querySelector(".felt-pile-count");
      if (badge) badge.textContent = "10";
      const stack = p.querySelector(".felt-pile-stack");
      if (stack && !stack.children.length) {
        const sample = capturedA[idx] || capturedB[idx];
        if (sample) {
          stack.innerHTML = `<div class="felt-faceup-card">${renderCardHTML(sample, { compact: true })}</div>`;
        }
      }
    });
    renderFinalExtras();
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
    const rot = (Math.random() * 12 - 6).toFixed(1);

    const el = document.createElement("div");
    el.className = `fx-card fx-faceup-fly ${isSpecial ? "fx-special-faceup" : ""}`;
    el.innerHTML = renderCardHTML(card, { compact: true });
    el.style.left = `${from.x}px`;
    el.style.top = `${from.y}px`;
    layer.appendChild(el);

    const anim = el.animate(
      [
        { transform: "translate(-50%, -50%) scale(0.7) rotate(-10deg)", opacity: 0.75 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(${rot}deg)`, opacity: 1 },
      ],
      { duration: Math.round(200 * speedMult), easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
    );
    anim.onfinish = () => el.remove();
  }

  function landFaceUpOnPile(pileIdx, card, cardNum, isSpecial) {
    const pile = piles[pileIdx];
    pileCounts[pileIdx]++;
    if (!pile) return;
    const stack = pile.querySelector(".felt-pile-stack");
    if (stack) {
      const rot = ((cardNum * 7) % 11) - 5;
      const cardEl = document.createElement("div");
      cardEl.className = `felt-faceup-card ${isSpecial ? "is-special" : ""}`;
      cardEl.style.transform = `translateY(${-Math.min(8, pileCounts[pileIdx] * 0.8)}px) rotate(${rot}deg)`;
      cardEl.innerHTML = renderCardHTML(card, { compact: true });
      stack.appendChild(cardEl);
      // Keep max 3 DOM layers per pile for crisp performance while preserving stack depth look
      while (stack.children.length > 3) {
        stack.removeChild(stack.firstChild);
      }
    }
    const badge = pile.querySelector(".felt-pile-count");
    if (badge) badge.textContent = String(pileCounts[pileIdx]);
    pile.classList.remove("is-bump", "is-special-bump");
    void pile.offsetWidth;
    pile.classList.add(isSpecial ? "is-special-bump" : "is-bump");
  }

  // 4 cards per second per team = 250ms step!
  const stepMs = Math.round(250 * speedMult);
  const halfStep = Math.round(stepMs / 2);
  const maxLen = Math.max(totalA, totalB);
  const startOffset = Math.round(220 * speedMult);

  for (let i = 0; i < maxLen; i++) {
    const tA = startOffset + i * stepMs;
    const tB = tA + halfStep;

    // Team A's player tosses card #i+1 face-up into piles 0 -> 1 -> 2 -> 3
    if (i < totalA) {
      const card = capturedA[i];
      const num = i + 1;
      const isSpecial = num > 20;
      const pileIdx = i % 4;
      later(() => {
        flyFaceUpCard(fromAEl, piles[pileIdx], card, isSpecial);
        landFaceUpOnPile(pileIdx, card, num, isSpecial);
        if (countAEl) {
          countAEl.textContent = isSpecial
            ? `TEAM A: ${num} (+${num - 20})`
            : `TEAM A: ${num}`;
          if (isSpecial) countAEl.classList.add("is-winner-count");
        }
        if (isSpecial) {
          if (phaseEl) {
            phaseEl.textContent = `TEAM A ABOVE 20 — SPECIAL BOUNT CARDS!`;
            phaseEl.classList.add("is-gold");
          }
          if (specialRow) {
            const wrap = document.createElement("div");
            wrap.className = "special-bount-wrap is-pop";
            wrap.innerHTML = `
              ${renderCardHTML(card, { compact: true })}
              <span class="special-bount-badge">#${num} +1</span>
            `;
            specialRow.appendChild(wrap);
          }
          sound.playBountTick(num - 21);
        } else {
          sound.playCountTick(num);
        }
      }, tA);
    }

    // Team B's player tosses card #i+1 face-up into piles 2 -> 3 -> 0 -> 1
    if (i < totalB) {
      const card = capturedB[i];
      const num = i + 1;
      const isSpecial = num > 20;
      const pileIdx = (i + 2) % 4;
      later(() => {
        flyFaceUpCard(fromBEl, piles[pileIdx], card, isSpecial);
        landFaceUpOnPile(pileIdx, card, num, isSpecial);
        if (countBEl) {
          countBEl.textContent = isSpecial
            ? `TEAM B: ${num} (+${num - 20})`
            : `TEAM B: ${num}`;
          if (isSpecial) countBEl.classList.add("is-winner-count");
        }
        if (isSpecial) {
          if (phaseEl) {
            phaseEl.textContent = `TEAM B ABOVE 20 — SPECIAL BOUNT CARDS!`;
            phaseEl.classList.add("is-gold");
          }
          if (specialRow) {
            const wrap = document.createElement("div");
            wrap.className = "special-bount-wrap is-pop";
            wrap.innerHTML = `
              ${renderCardHTML(card, { compact: true })}
              <span class="special-bount-badge">#${num} +1</span>
            `;
            specialRow.appendChild(wrap);
          }
          sound.playBountTick(num - 21);
        } else {
          sound.playCountTick(num + 2);
        }
      }, tB);
    }
  }

  const endCountMs = startOffset + maxLen * stepMs + Math.round(320 * speedMult);

  // Gather all 4 piles & fly the 40-card deck to the NEXT DEALER'S seat!
  later(() => {
    if (phaseEl) phaseEl.textContent = "GATHERING 4 PILES & PASSING DECK...";
    const centerPoint = getCenterRect(tableContainer.querySelector(".felt-2x2"));
    piles.forEach((p) => {
      if (!p) return;
      p.classList.add("is-gathered");
      const badge = p.querySelector(".felt-pile-count");
      if (badge) badge.textContent = "10";
    });
    sound.playDeckPass();

    const dest = getCenterRect(nextDealerEl);
    const deckEl = document.createElement("div");
    deckEl.className = "fx-card fx-deck-pass";
    deckEl.innerHTML = renderCardBackHTML();
    deckEl.style.left = `${centerPoint.x}px`;
    deckEl.style.top = `${centerPoint.y}px`;
    layer.appendChild(deckEl);

    const ddx = dest.x - centerPoint.x;
    const ddy = dest.y - centerPoint.y;
    const passAnim = deckEl.animate(
      [
        { transform: "translate(-50%, -50%) scale(1.08) rotate(0deg)", opacity: 1 },
        { transform: `translate(calc(-50% + ${ddx}px), calc(-50% + ${ddy}px)) scale(0.75) rotate(12deg)`, opacity: 0.9 },
        { transform: `translate(calc(-50% + ${ddx}px), calc(-50% + ${ddy}px)) scale(0.6) rotate(12deg)`, opacity: 0 },
      ],
      { duration: Math.round(680 * speedMult), easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
    );
    passAnim.onfinish = () => deckEl.remove();
  }, endCountMs);

  later(() => {
    if (passBanner) {
      passBanner.classList.add("is-visible");
      passBanner.textContent = `DECK PASSED TO NEXT DEALER: ${nextDealerName}`;
    }
    if (onComplete) onComplete();
  }, endCountMs + Math.round(650 * speedMult));

  return finishNow;
}
