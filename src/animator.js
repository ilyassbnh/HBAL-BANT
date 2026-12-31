// Visual Animation Layer for Hbal o Bant
// Animates card flights from seats -> table, capture highlights -> team Makla pile,
// and bold center callouts (DERBA, MISSA, 7BEL, 2 7BAL, 9A3A, ROUND DEAL).

import { ICONS, renderCardHTML, renderCardBackHTML } from "./cards.js";
import { teamOfSeat } from "./engine.js";
import { sound } from "./audio.js";
import { t, getLang } from "./i18n.js";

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
 * Fast, GPU-only card play animation:
 * - Normal drop: animates the real rendered card directly from the player's seat into its exact final slot (no middle detour, no clone).
 * - Eat / Direct Hit: keeps the eaten card(s) at their exact table position, lands the played card directly above/on top of the eaten card, then sweeps them cleanly to the capturing player!
 */
export function animatePlayMove({
  relativePos,
  holderRelPos = relativePos,
  holderSeat = null,
  card,
  didCapture,
  capturedCards = [],
  prevCardRects = new Map(),
  actorSeat,
  events = [],
  actorName = "",
  speedMult = 1,
}) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    triggerEventCallouts(events, actorName);
    return;
  }

  const fromEl = document.querySelector(SEAT_SELECTORS[relativePos] || "#tableCards");
  const from = getCenterRect(fromEl);

  // 1. NORMAL DROP: animate the real DOM card straight from seat -> its exact fixed table slot!
  if (!didCapture) {
    const realCardEl = document.querySelector(`#tableCards .mcard[data-card-id="${card.id}"]`);
    if (realCardEl) {
      const to = getCenterRect(realCardEl);
      const dx = from.x - to.x;
      const dy = from.y - to.y;
      realCardEl.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(0.84)`, opacity: 0.8 },
          { transform: "translate(0, 0) scale(1)", opacity: 1 },
        ],
        { duration: Math.round(320 * speedMult), easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
    } else {
      // Fallback when table transitions immediately (e.g. final card of deal before leftover sweep)
      const layer = getFxLayer();
      const tableCenter = getCenterRect(document.querySelector("#tableCards"));
      const dropClone = createFlyingCardEl(card, from.x, from.y);
      layer.appendChild(dropClone);
      const dx = tableCenter.x - from.x;
      const dy = tableCenter.y - from.y;
      const anim = dropClone.animate(
        [
          { transform: "translate(-50%, -50%) scale(0.84)", opacity: 0.85 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1)`, opacity: 1 },
        ],
        { duration: Math.round(340 * speedMult), easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
      );
      anim.onfinish = () => setTimeout(() => dropClone.remove(), Math.round(80 * speedMult));
    }
    triggerEventCallouts(events, actorName);
    return;
  }

  // 2. EAT / DIRECT HIT:
  //    Place eaten card(s) at their exact fixed spots; played card lands on the first eaten card,
  //    picks it up into a moving stack, and collects each next eaten card ONE BY ONE as it travels across them!
  const layer = getFxLayer();
  const tableEl = document.querySelector("#tableCards");
  const tableCenter = getCenterRect(tableEl);

  const flightMs = Math.round(300 * speedMult);
  const hopMs = Math.round(260 * speedMult);
  const holdMs = Math.round(280 * speedMult);
  const sweepMs = Math.round(360 * speedMult);

  // Exact screen position of each eaten card (from pre-render snapshot, or table center for 7bel/2 7bal steal)
  const eatenClones = capturedCards.map((c, idx) => {
    const r = prevCardRects.get(c.id);
    const cx = r ? r.left + r.width / 2 : tableCenter.x + (idx - (capturedCards.length - 1) / 2) * 38;
    const cy = r ? r.top + r.height / 2 : tableCenter.y;
    const el = createFlyingCardEl(c, cx, cy, "");
    layer.appendChild(el);
    return { el, card: c, cx, cy };
  });

  const stops = eatenClones.length
    ? eatenClones.map((ec) => ({ x: ec.cx, y: ec.cy - 10 }))
    : [{ x: tableCenter.x, y: tableCenter.y - 10 }];

  // Single GPU-animated stack container carrying the played card + every card picked up one-by-one!
  const stackEl = document.createElement("div");
  stackEl.className = "fx-card fx-sweep-stack fx-capture-glow";
  stackEl.style.left = `${from.x}px`;
  stackEl.style.top = `${from.y}px`;
  stackEl.innerHTML = `<div class="fx-stack-layer fx-stack-top">${renderCardHTML(card)}</div>`;
  layer.appendChild(stackEl);

  let curX = from.x;
  let curY = from.y;
  let totalDx = 0;
  let totalDy = 0;
  let pickedCount = 0;

  const visitStop = (idx) => {
    const target = stops[idx];
    const stepDx = target.x - curX;
    const stepDy = target.y - curY;
    const prevTransform =
      idx === 0
        ? "translate(-50%, -50%) scale(0.84)"
        : `translate(calc(-50% + ${totalDx}px), calc(-50% + ${totalDy}px)) scale(1.03) rotate(4deg)`;

    totalDx += stepDx;
    totalDy += stepDy;
    curX = target.x;
    curY = target.y;

    const nextTransform = `translate(calc(-50% + ${totalDx}px), calc(-50% + ${totalDy}px)) scale(1.03) rotate(4deg)`;
    const dur = idx === 0 ? flightMs : hopMs;

    const anim = stackEl.animate(
      [
        { transform: prevTransform, opacity: idx === 0 ? 0.85 : 1 },
        { transform: nextTransform, opacity: 1 },
      ],
      { duration: dur, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
    );

    anim.onfinish = () => {
      // Pick up this eaten card from the table into our moving stack!
      const eaten = eatenClones[idx];
      if (eaten) {
        eaten.el.remove();
        pickedCount++;
        const under = document.createElement("div");
        under.className = "fx-stack-layer";
        const rot = ((pickedCount % 2 === 0 ? 1 : -1) * (4 + pickedCount * 2));
        under.style.transform = `translate(${pickedCount * 2}px, ${pickedCount * 3}px) rotate(${rot}deg)`;
        under.innerHTML = renderCardHTML(eaten.card);
        // Insert underneath the top played card so the played card stays on top as it sweeps!
        stackEl.insertBefore(under, stackEl.firstChild);
      }

      if (idx + 1 < stops.length) {
        sound.playCountTick(idx + 1);
        visitStop(idx + 1);
      } else {
        // All eaten cards picked up! Show callouts, pause briefly, then sweep the whole stack to the eaten pile!
        triggerEventCallouts(events, actorName);
        setTimeout(() => {
          sound.playCollectCards();
          const pileEl = holderSeat !== null ? document.querySelector(`#eatenPile-${holderSeat}`) : null;
          const holderEl = pileEl || document.querySelector(SEAT_SELECTORS[holderRelPos] || SEAT_SELECTORS[relativePos]);
          const dest = getCenterRect(holderEl);

          const sdx = dest.x - curX;
          const sdy = dest.y - curY;
          const sweepAnim = stackEl.animate(
            [
              { transform: `translate(calc(-50% + ${totalDx}px), calc(-50% + ${totalDy}px)) scale(1.03) rotate(4deg)`, opacity: 1 },
              { transform: `translate(calc(-50% + ${totalDx + sdx}px), calc(-50% + ${totalDy + sdy}px)) scale(0.45) rotate(10deg)`, opacity: 0 },
            ],
            { duration: sweepMs, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" }
          );
          sweepAnim.onfinish = () => stackEl.remove();
        }, holdMs);
      }
    };
  };

  visitStop(0);
}

function triggerEventCallouts(events, actorName) {
  if (!events || !events.length) return;
  const types = new Set(events.map((e) => e.type));

  if (types.has("TWO_7BAL") && types.has("MISSA")) {
    showCallout(t("callout2Hbel"), t("callout2HbelSub", { actor: actorName }), "fire");
    sound.playVoice("two_hbel_missa", getLang());
  } else if (types.has("TWO_7BAL")) {
    showCallout(t("callout2Hbel"), t("callout2HbelSub", { actor: actorName }), "fire");
    sound.playVoice("two_hbel", getLang());
  } else if (types.has("7BEL") && types.has("MISSA")) {
    showCallout(t("calloutHbel"), t("calloutHbelSub", { actor: actorName }), "fire");
    sound.playVoice("hbel_missa", getLang());
  } else if (types.has("7BEL")) {
    showCallout(t("calloutHbel"), t("calloutHbelSub", { actor: actorName }), "fire");
    sound.playVoice("hbel", getLang());
  } else if (types.has("9A3A_12")) {
    showCallout(t("calloutQaa12"), t("calloutHbelSub", { actor: actorName }), "gold");
    sound.playVoice("qaa12", getLang());
  } else if (types.has("9A3A_1")) {
    showCallout(t("calloutQaa1"), t("calloutOppHbel"), "danger");
    sound.playVoice("qaa1", getLang());
  } else if (types.has("NO_9A3A")) {
    showCallout(t("calloutNoQaa"), t("calloutOppHbel"), "danger");
    sound.playVoice("no_qaa", getLang());
  } else if (types.has("DERBA") && types.has("MISSA")) {
    showCallout(t("calloutDerbaMissa"), t("calloutDerbaMissaSub", { actor: actorName }), "gold");
    sound.playVoice("derba_missa", getLang());
  } else if (types.has("DERBA")) {
    showCallout(t("calloutDerba"), t("calloutDerbaSub", { actor: actorName }), "gold");
    sound.playVoice("derba", getLang());
  } else if (types.has("MISSA")) {
    showCallout(t("calloutMissa"), t("calloutMissaSub", { actor: actorName }), "emerald");
    sound.playVoice("missa", getLang());
  }
}

/**
 * Animate the end-of-deal leftover table cards being swept up and collected
 * by whichever player made the last capture!
 */
export function animateLeftoverCollect({
  cards = [],
  prevCardRects = new Map(),
  collectorRelPos = 0,
  holderRelPos = collectorRelPos,
  holderSeat = null,
  collectorName = "",
  delayMs = 450,
  droppedCard = null,
  dropFromRelPos = null,
  dropEvents = [],
  dropActorName = "",
  speedMult = 1,
}) {
  if (!cards.length) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    if (dropEvents.length) triggerEventCallouts(dropEvents, dropActorName);
    showCallout(t("calloutLastEat"), t("calloutLastEatSub", { actor: collectorName, n: cards.length }), "emerald");
    return;
  }

  const layer = getFxLayer();
  const tableEl = document.querySelector("#tableCards");
  const tableCenter = getCenterRect(tableEl);
  const startDelay = Math.round(delayMs * speedMult);

  // Pick a clean open spot on the table for the dealer's newly dropped final card
  // so it sits visibly beside existing table cards instead of overlapping them.
  let dropX = tableCenter.x;
  let dropY = tableCenter.y;
  if (droppedCard) {
    const existingRects = cards
      .map((c) => prevCardRects.get(c.id))
      .filter(Boolean);
    if (existingRects.length) {
      const rightMost = Math.max(...existingRects.map((r) => r.right));
      const avgY = existingRects.reduce((s, r) => s + r.top + r.height / 2, 0) / existingRects.length;
      const cardW = existingRects[0].width || 76;
      const maxRight = tableEl ? tableEl.getBoundingClientRect().right - cardW / 2 : window.innerWidth - 60;
      if (rightMost + cardW * 0.65 <= maxRight) {
        dropX = rightMost + cardW * 0.58;
        dropY = avgY;
      } else {
        dropX = tableCenter.x;
        dropY = Math.max(...existingRects.map((r) => r.bottom)) + 34;
      }
    }
  }

  // Immediately pin every card that was ALREADY on the table at its exact pre-render position
  // so it NEVER blinks out or disappears while the dealer's final card animation plays!
  const pinnedEntries = cards.map((card, idx) => {
    const r = prevCardRects.get(card.id);
    if (r) {
      const startX = r.left + r.width / 2;
      const startY = r.top + r.height / 2;
      const el = createFlyingCardEl(card, startX, startY, "");
      layer.appendChild(el);
      return { card, idx, el, startX, startY };
    }

    // Dealer's final non-hitting card: fly it from dealer's seat to the open table spot and let it rest there!
    if (droppedCard && card.id === droppedCard.id && dropFromRelPos !== null) {
      const fromEl = document.querySelector(SEAT_SELECTORS[dropFromRelPos] || "#tableCards");
      const from = getCenterRect(fromEl);
      const el = createFlyingCardEl(card, dropX, dropY, "");
      layer.appendChild(el);
      const fdx = from.x - dropX;
      const fdy = from.y - dropY;
      el.animate(
        [
          { transform: `translate(calc(-50% + ${fdx}px), calc(-50% + ${fdy}px)) scale(0.84)`, opacity: 0.85 },
          { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
        ],
        { duration: Math.round(380 * speedMult), easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
      );
      if (dropEvents.length) {
        setTimeout(() => triggerEventCallouts(dropEvents, dropActorName), Math.round(220 * speedMult));
      }
      return { card, idx, el, startX: dropX, startY: dropY };
    }

    return { card, idx, el: null, startX: tableCenter.x, startY: tableCenter.y };
  });

  setTimeout(() => {
    const pileEl = holderSeat !== null ? document.querySelector(`#eatenPile-${holderSeat}`) : null;
    const destEl = pileEl || document.querySelector(SEAT_SELECTORS[holderRelPos] || SEAT_SELECTORS[collectorRelPos]);
    const dest = getCenterRect(destEl);

    showCallout(t("calloutLastEat"), t("calloutLastEatSub", { actor: collectorName, n: cards.length }), "emerald");
    sound.playCollectCards();
    sound.playVoice("last_eat", getLang());

    const gatherMs = Math.round(680 * speedMult);
    const holdMs = Math.round(320 * speedMult);
    const sweepMs = Math.round(920 * speedMult);
    const staggerMs = Math.round(125 * speedMult);
    const totalDur = gatherMs + holdMs + sweepMs;
    const gatherOffset = gatherMs / totalDur;
    const holdOffset = (gatherMs + holdMs) / totalDur;

    pinnedEntries.forEach((entry) => {
      const { card, idx, startX, startY } = entry;
      let el = entry.el;
      if (!el) {
        el = createFlyingCardEl(card, startX, startY, "fx-capture-glow");
        layer.appendChild(el);
      } else {
        el.classList.add("fx-capture-glow");
      }

      const midDx = tableCenter.x - startX + (idx - (cards.length - 1) / 2) * 8;
      const midDy = tableCenter.y - startY - 10;
      const endDx = dest.x - startX;
      const endDy = dest.y - startY;
      const rot = (idx % 2 === 0 ? 1 : -1) * (5 + (idx % 3) * 3);

      const anim = el.animate(
        [
          { transform: "translate(-50%, -50%) scale(1) rotate(0deg)", opacity: 1 },
          {
            transform: `translate(calc(-50% + ${midDx}px), calc(-50% + ${midDy}px)) scale(1.06) rotate(${rot}deg)`,
            opacity: 1,
            offset: gatherOffset,
          },
          {
            transform: `translate(calc(-50% + ${midDx}px), calc(-50% + ${midDy}px)) scale(1.06) rotate(${rot}deg)`,
            opacity: 1,
            offset: holdOffset,
          },
          {
            transform: `translate(calc(-50% + ${endDx}px), calc(-50% + ${endDy}px)) scale(0.45) rotate(${rot * 1.6}deg)`,
            opacity: 0,
          },
        ],
        {
          duration: totalDur,
          delay: idx * staggerMs,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "forwards",
        }
      );
      anim.onfinish = () => el.remove();
    });
  }, startDelay);
}

/**
 * Visually deal cards one-by-one from the dealer's deck to every player's seat
 * around the table (just like the 12-decider), revealing your own hand cards as they arrive!
 */
export function animateDealRound({
  dealerRelPos = 0,
  playerCount = 4,
  cardsPerPlayer = 4,
  delayMs = 0,
  speedMult = 1,
}) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const myHandCards = Array.from(document.querySelectorAll("#myHand .mcard"));
  const stepMs = Math.round(80 * speedMult);
  const flightMs = Math.round(240 * speedMult);
  const startDelay = Math.round(delayMs * speedMult);

  // Build dealing order: round-robin starting after dealer, ending on dealer
  const order = [];
  for (let c = 0; c < cardsPerPlayer; c++) {
    for (let offset = 1; offset <= playerCount; offset++) {
      const targetRelPos =
        playerCount === 2
          ? offset === 1
            ? dealerRelPos === 0
              ? 2
              : 0
            : dealerRelPos
          : (dealerRelPos + offset) % 4;
      order.push({ targetRelPos, cardIdx: c });
    }
  }

  // Hide South's newly dealt hand cards until each flying card arrives in hand
  myHandCards.forEach((el) => {
    el.style.opacity = "0";
  });

  setTimeout(() => {
    const layer = getFxLayer();
    const deckEl = document.querySelector("#dealerDeck");
    const dealerFallback = document.querySelector(SEAT_SELECTORS[dealerRelPos] || "#tableCards");
    const from = getCenterRect(deckEl || dealerFallback);

    order.forEach(({ targetRelPos, cardIdx }, idx) => {
      const t = idx * stepMs;
      setTimeout(() => {
        const destEl =
          targetRelPos === 0
            ? myHandCards[cardIdx] || document.querySelector("#myHand")
            : document.querySelector(SEAT_SELECTORS[targetRelPos] || "#tableCards");
        const to = getCenterRect(destEl);
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const endRot = targetRelPos === 1 ? -90 : targetRelPos === 3 ? 90 : 0;

        const el = document.createElement("div");
        el.className = "fx-card fx-faceup-fly";
        el.innerHTML = renderCardBackHTML({ compact: targetRelPos !== 0 });
        el.style.left = `${from.x}px`;
        el.style.top = `${from.y}px`;
        layer.appendChild(el);

        const anim = el.animate(
          [
            { transform: "translate(-50%, -50%) scale(0.68) rotate(-12deg)", opacity: 0.9 },
            {
              transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${targetRelPos === 0 ? 0.96 : 0.8}) rotate(${endRot}deg)`,
              opacity: 1,
            },
          ],
          { duration: flightMs, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
        );
        anim.onfinish = () => {
          el.remove();
          if (targetRelPos === 0 && myHandCards[cardIdx]) {
            myHandCards[cardIdx].style.opacity = "";
            myHandCards[cardIdx].classList.add("is-dealt");
          }
        };
      }, t);
    });

    // Safety fallback: ensure all hand cards are visible after dealing finishes
    const totalMs = order.length * stepMs + flightMs + 120;
    setTimeout(() => {
      myHandCards.forEach((el) => {
        el.style.opacity = "";
      });
    }, totalMs);
  }, startDelay);
}

/**
 * Purely visual Moroccan 12-draw ("Qer3a dial 12") on the felt table:
 * Deals cards face-up from the center deck directly in front of each player's seat
 * (South=0, East=1, North=2, West=3). No readable text — just flying cards & gold 12 highlights!
 */
export function runDraw12Animation({
  tableContainer,
  draw12,
  mySeat = 0,
  playerCount = 4,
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
  const deckEl = tableContainer.querySelector("#draw12Deck");
  const steps = draw12?.steps || [];
  const orderedSlots = draw12?.orderedSlots || [];

  const relPosForOrigSlot = (origSlot) => {
    // Players remain in their original lobby seats during DRAW_12,
    // so cards fly directly to each player's current seat around the table!
    if (playerCount === 2) return origSlot === (mySeat ?? 0) ? 0 : 2;
    return (origSlot - (mySeat ?? 0) + 4) % 4;
  };

  const landCardOnSpot = (relPos, card, isTwelve, pickOrder, idx) => {
    const spotEl = tableContainer.querySelector(`#draw12Spot-${relPos}`);
    if (!spotEl) return;
    const stack = spotEl.querySelector(".draw12-spot-stack");
    if (stack) {
      const rot = isTwelve ? 0 : ((idx * 9) % 15) - 7;
      const cardWrap = document.createElement("div");
      cardWrap.className = `draw12-landed-card ${isTwelve ? "is-twelve-card" : ""}`;
      cardWrap.style.transform = `rotate(${rot}deg)`;
      cardWrap.innerHTML = renderCardHTML(card, { compact: true });
      stack.appendChild(cardWrap);
      while (stack.children.length > 3) {
        stack.removeChild(stack.firstChild);
      }
    }
    if (isTwelve) {
      spotEl.classList.add("is-twelve-hit");
      const badge = spotEl.querySelector(".draw12-spot-badge");
      if (badge) {
        badge.textContent = pickOrder === 1 ? "12 · D" : "12";
      }
    }
  };

  const flyFromDeckToSpot = (relPos, card, isTwelve) => {
    const spotEl = tableContainer.querySelector(`#draw12Spot-${relPos}`);
    if (!deckEl || !spotEl) return;
    const from = getCenterRect(deckEl);
    const to = getCenterRect(spotEl);
    const dx = to.x - from.x;
    const dy = to.y - from.y;

    const el = document.createElement("div");
    el.className = `fx-card fx-faceup-fly ${isTwelve ? "fx-special-faceup" : ""}`;
    el.innerHTML = renderCardHTML(card, { compact: true });
    el.style.left = `${from.x}px`;
    el.style.top = `${from.y}px`;
    layer.appendChild(el);

    const anim = el.animate(
      [
        { transform: "translate(-50%, -50%) scale(0.72) rotate(-10deg)", opacity: 0.85 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(0deg)`, opacity: 1 },
      ],
      { duration: Math.round(240 * speedMult), easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
    );
    anim.onfinish = () => el.remove();
  };

  const finishNow = () => {
    cancelled = true;
    timers.forEach(clearTimeout);
    steps.forEach((step, idx) => {
      if (step.isTwelve) {
        landCardOnSpot(relPosForOrigSlot(step.origSlot), step.card, true, step.pickOrder, idx);
      }
    });
    if (onComplete) onComplete();
  };

  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || !steps.length) {
    finishNow();
    return () => {};
  }

  const stepMs = Math.round(320 * speedMult);
  let cursorMs = Math.round(260 * speedMult);

  steps.forEach((step, idx) => {
    const t = cursorMs;
    const relPos = relPosForOrigSlot(step.origSlot);
    later(() => {
      flyFromDeckToSpot(relPos, step.card, step.isTwelve);
      later(() => {
        landCardOnSpot(relPos, step.card, step.isTwelve, step.pickOrder, idx);
        if (step.isTwelve) {
          sound.playHbel();
        } else {
          sound.playCountTick(idx + 1);
        }
      }, Math.round(210 * speedMult));
    }, t);

    cursorMs += step.isTwelve ? Math.round(920 * speedMult) : stepMs;
  });

  later(() => {
    if (onComplete) onComplete();
  }, cursorMs + Math.round(1350 * speedMult));

  return finishNow;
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
  initialDelayMs = 0,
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
      myCountEl.textContent = `${myTeamName}: ${totalMy}${extrasMy > 0 ? ` (+${extrasMy})` : ""}`;
      if (extrasMy > 0) myCountEl.classList.add("is-winner-count");
    }
    if (oppCountEl) {
      oppCountEl.textContent = `${oppTeamName}: ${totalOpp}${extrasOpp > 0 ? ` (+${extrasOpp})` : ""}`;
      if (extrasOpp > 0) oppCountEl.classList.add("is-winner-count");
    }
    if (phaseEl) phaseEl.textContent = "L'7SAB SALA · L'KARTA DAZET";
    [...myPiles, ...oppPiles].forEach((p) => p?.classList.add("is-gathered"));
    renderFinalExtras(mySpecialRow, myCaptured);
    renderFinalExtras(oppSpecialRow, oppCaptured);
    if (passBanner) {
      passBanner.classList.add("is-visible");
      passBanner.textContent = `L'KARTA DAZET L'LWZ3: ${nextDealerName}`;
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
  const startOffset = Math.round((220 + initialDelayMs) * speedMult);

  if (initialDelayMs > 0 && phaseEl) {
    phaseEl.textContent = "AKHER MAKLA KAYJME3 L'WARA9...";
    later(() => {
      phaseEl.textContent = "KOL FRIQ KAY7SEB GDDAMO...";
    }, Math.round(initialDelayMs * speedMult));
  }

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
            ? `${myTeamName}: ${num} (+${num - 20})`
            : `${myTeamName}: ${num}`;
          if (isSpecial) myCountEl.classList.add("is-winner-count");
        }
        if (isSpecial) {
          if (phaseEl) {
            phaseEl.textContent = `${myTeamName} FAWET 20 — BOUNTAT ZAYDIN!`;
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
            ? `${oppTeamName}: ${num} (+${num - 20})`
            : `${oppTeamName}: ${num}`;
          if (isSpecial) oppCountEl.classList.add("is-winner-count");
        }
        if (isSpecial) {
          if (phaseEl) {
            phaseEl.textContent = `${oppTeamName} FAWET 20 — BOUNTAT ZAYDIN!`;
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
    if (phaseEl) phaseEl.textContent = "L'KARTA KATJME3 L'LWZ3...";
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
      passBanner.textContent = `L'KARTA DAZET L'LWZ3: ${nextDealerName}`;
    }
    if (onComplete) onComplete();
  }, endCountMs + Math.round(680 * speedMult));

  return finishNow;
}
