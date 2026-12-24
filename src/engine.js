// Hbal o Bant — Pure 2v2 & 1v1 Moroccan Card Game Rules Engine
// Zero DOM dependencies. Deterministic seeded RNG. Authoritative state machine.

export const SUITS = [
  { id: "flous", name: "Flous", label: "Coins" },
  { id: "choubada", name: "Choubada", label: "Cups" },
  { id: "syouf", name: "Syouf", label: "Swords" },
  { id: "zrawet", name: "Zrawet", label: "Clubs" },
];

export const RANKS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
export const RANK_INDEX = Object.fromEntries(RANKS.map((r, i) => [r, i]));

export const ROUND_DEAL_COUNTS = [4, 3, 3]; // 2v2: 4 + 3 + 3 = 10 cards/player * 4 = 40 cards
export const ROUND_DEAL_COUNTS_1V1 = [4, 4, 4, 4, 4]; // 1v1: 4 * 5 = 20 cards/player * 2 = 40 cards
export const GAME_FORMATS = {
  "2v2": { playerCount: 4, roundDealCounts: ROUND_DEAL_COUNTS },
  "1v1": { playerCount: 2, roundDealCounts: ROUND_DEAL_COUNTS_1V1 },
};
export const WIN_TOTAL_POINTS = 41;
export const ENDGAME_BOUNT_LIMIT = 3;
export const ENDGAME_DISABLED_BONUSES = new Set(["RONDA", "DOUBLE RONDA", "MISSA", "TRINGA"]);

// Team mapping: Seat 0 & 2 -> Team 0 (Team A), Seat 1 & 3 -> Team 1 (Team B)
export function teamOfSeat(seat) {
  return seat % 2;
}

export function partnerOfSeat(seat) {
  return (seat + 2) % 4;
}

export function otherTeam(teamIndex) {
  return teamIndex === 0 ? 1 : 0;
}

// Seeded PRNG (Mulberry32) for deterministic shuffles & replays
export function createRng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `${suit.id}-${rank}`,
        suit: suit.id,
        rank,
      });
    }
  }
  return deck;
}

export function shuffleDeck(cards, rng) {
  const arr = cards.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

// Score helpers (exact parity with Hbal o Bant Calculator)
export function totalPoints(team) {
  return team.defa3Sghir * 20 + team.defa3Kbir * 21 + team.hbel * 5 + team.bount;
}

export function totalBatches(team) {
  return team.defa3Sghir + team.defa3Kbir;
}

export function hasWon(team) {
  return team.defa3Sghir >= 1 && team.defa3Kbir >= 1;
}

export function bountsToWin(team) {
  return Math.max(0, WIN_TOTAL_POINTS - totalPoints(team));
}

export function isTeamInEndgameLimit(team) {
  return !hasWon(team) && bountsToWin(team) <= ENDGAME_BOUNT_LIMIT;
}

export function processBank(team, logFn) {
  if (team.defa3Kbir < 1 && team.hbel >= 4 && team.bount >= 1) {
    team.hbel -= 4;
    team.bount -= 1;
    team.defa3Kbir = 1;
    logFn(`${team.name}: DEFA3 KEBIR`, "kbir");
  }

  if (team.bount >= 5) {
    let gainedHbel = Math.floor(team.bount / 5);
    if (
      team.defa3Sghir >= 1 &&
      team.defa3Kbir < 1 &&
      team.bount % 5 === 0 &&
      team.hbel + gainedHbel >= 5
    ) {
      gainedHbel -= 1;
    }
    if (gainedHbel > 0) {
      team.bount -= gainedHbel * 5;
      team.hbel += gainedHbel;
      logFn(`${team.name}: ${gainedHbel * 5} BOUNT -> ${gainedHbel} 7BEL`, "convert");
    }
  }

  if (team.defa3Kbir < 1 && team.hbel >= 4 && team.bount >= 1) {
    team.hbel -= 4;
    team.bount -= 1;
    team.defa3Kbir = 1;
    logFn(`${team.name}: DEFA3 KEBIR`, "kbir");
  }

  if (team.defa3Sghir < 1 && team.hbel >= 4) {
    team.hbel -= 4;
    team.defa3Sghir = 1;
    logFn(`${team.name}: DEFA3 SEGHIR`, "sghir");
  }

  if (team.defa3Sghir >= 1 && team.defa3Kbir < 1 && team.hbel >= 5) {
    team.hbel -= 1;
    team.bount += 5;
    logFn(`${team.name}: 1 7BEL -> 5 BOUNT`, "convert");
    team.hbel -= 4;
    team.bount -= 1;
    team.defa3Kbir = 1;
    logFn(`${team.name}: DEFA3 KEBIR`, "kbir");
  }

  if (team.bount >= 5) {
    const gainedHbel = Math.floor(team.bount / 5);
    team.bount = team.bount % 5;
    team.hbel += gainedHbel;
    logFn(`${team.name}: ${gainedHbel * 5} BOUNT -> ${gainedHbel} 7BEL`, "convert");
  }
}

// Detect hand bonus at start of a round
// Returns null or { type: 'TRINGA' | 'DOUBLE_RONDA' | 'RONDA', ranks: number[], highRank: number, lowRank: number, bount: number, hbel: number }
export function detectHandBonus(hand, isFirstRound) {
  const counts = new Map();
  for (const card of hand) {
    counts.set(card.rank, (counts.get(card.rank) || 0) + 1);
  }

  const quads = [];
  const trips = [];
  const pairs = [];
  for (const [rank, count] of counts.entries()) {
    if (count === 4) quads.push(rank);
    else if (count === 3) trips.push(rank);
    else if (count === 2) pairs.push(rank);
  }

  if (isFirstRound && quads.length === 1) {
    // 4 of a kind on Round 1 = Double Ronda
    return {
      type: "DOUBLE_RONDA",
      label: "DOUBLE RONDA",
      ranks: [quads[0], quads[0]],
      highRank: quads[0],
      lowRank: quads[0],
      bount: 2,
      hbel: 0,
    };
  }

  if (trips.length === 1) {
    return {
      type: "TRINGA",
      label: "TRINGA",
      ranks: [trips[0]],
      highRank: trips[0],
      lowRank: trips[0],
      bount: 0,
      hbel: 1,
    };
  }

  if (isFirstRound && pairs.length === 2) {
    const sorted = pairs.slice().sort((a, b) => RANK_INDEX[b] - RANK_INDEX[a]);
    return {
      type: "DOUBLE_RONDA",
      label: "DOUBLE RONDA",
      ranks: sorted,
      highRank: sorted[0],
      lowRank: sorted[1],
      bount: 2,
      hbel: 0,
    };
  }

  if (pairs.length === 1) {
    return {
      type: "RONDA",
      label: "RONDA",
      ranks: [pairs[0]],
      highRank: pairs[0],
      lowRank: pairs[0],
      bount: 1,
      hbel: 0,
    };
  }

  return null;
}

// Compare two bonuses: returns > 0 if a > b, < 0 if a < b, 0 if tied
export function compareBonuses(a, b) {
  const tier = { RONDA: 1, DOUBLE_RONDA: 2, TRINGA: 3 };
  if (tier[a.type] !== tier[b.type]) {
    return tier[a.type] - tier[b.type];
  }
  const hiDiff = RANK_INDEX[a.highRank] - RANK_INDEX[b.highRank];
  if (hiDiff !== 0) return hiDiff;
  return RANK_INDEX[a.lowRank] - RANK_INDEX[b.lowRank];
}

// Compute which table cards would be captured by playing `card`
export function getCapturePreview(table, card) {
  const match = table.find((c) => c.rank === card.rank);
  if (!match) return [];

  const captured = [match];
  let nextIdx = RANK_INDEX[card.rank] + 1;
  while (nextIdx < RANKS.length) {
    const nextRank = RANKS[nextIdx];
    const seqCard = table.find((c) => c.rank === nextRank);
    if (!seqCard) break;
    captured.push(seqCard);
    nextIdx++;
  }
  return captured;
}

// Run the traditional Moroccan 12-draw ("Qer3a dial 12") to decide the first dealer
// (and in 2v2, the teams: the 1st and 2nd players to get a 12 become partners on Team A).
export function runDraw12({ players, format = "2v2", seed = Date.now() }) {
  const resolvedFormat = format === "1v1" ? "1v1" : "2v2";
  const n = resolvedFormat === "1v1" ? 2 : 4;
  const rng = createRng((seed ^ 0x12121212) >>> 0);
  const deck = shuffleDeck(createDeck(), rng);

  const steps = [];
  const winners = [];
  const targetWinners = resolvedFormat === "1v1" ? 1 : 2;
  let cursor = 0;

  while (deck.length > 0 && winners.length < targetWinners) {
    const slot = cursor % n;
    cursor++;
    // In 2v2, once the 1st player got a 12, skip them while finding their partner
    if (winners.includes(slot)) continue;

    const card = deck.pop();
    const isTwelve = card.rank === 12;
    let pickOrder = null;
    if (isTwelve) {
      winners.push(slot);
      pickOrder = winners.length;
    }
    steps.push({
      origSlot: slot,
      name: players[slot],
      card,
      isTwelve,
      pickOrder,
    });
  }

  let orderedSlots;
  let startingDealer;
  let teamANames;
  let teamBNames;

  if (resolvedFormat === "2v2") {
    const others = [0, 1, 2, 3].filter((i) => !winners.includes(i));
    // Seat 0 = 1st 12 (Dealer, Team A), Seat 2 = 2nd 12 (Partner, Team A)
    // Seat 1 & Seat 3 = remaining 2 players (Team B)
    orderedSlots = [winners[0], others[0], winners[1], others[1]];
    startingDealer = 0;
    teamANames = [players[winners[0]], players[winners[1]]];
    teamBNames = [players[others[0]], players[others[1]]];
  } else {
    orderedSlots = [0, 1];
    startingDealer = winners[0];
    teamANames = [players[0]];
    teamBNames = [players[1]];
  }

  return {
    format: resolvedFormat,
    steps,
    winners,
    orderedSlots,
    startingDealer,
    firstDealerName: players[winners[0]],
    partnerName: winners.length > 1 ? players[winners[1]] : null,
    teamANames,
    teamBNames,
  };
}

export function createInitialGameState({
  players = null,
  format = null,
  seed = Date.now(),
  startingDealer = 0,
  draw12 = null,
} = {}) {
  const resolvedFormat =
    format === "1v1" || (!format && Array.isArray(players) && players.length === 2)
      ? "1v1"
      : "2v2";
  const cfg = GAME_FORMATS[resolvedFormat];
  const playerCount = cfg.playerCount;
  const roundDealCounts = cfg.roundDealCounts.slice();
  const defaultPlayers =
    resolvedFormat === "1v1"
      ? ["Player 1", "Player 2"]
      : ["Player 1", "Player 2", "Player 3", "Player 4"];
  const playerNames = (players && players.length === playerCount ? players : defaultPlayers).slice(0, playerCount);

  const state = {
    format: resolvedFormat,
    playerCount,
    roundDealCounts,
    seed: seed >>> 0,
    rngStep: 0,
    phase: draw12 ? "DRAW_12" : "PLAYING", // DRAW_12 | PLAYING | DEAL_SUMMARY | GAME_OVER
    draw12: draw12 || null,
    dealNumber: 0,
    roundIndex: 0, // 2v2: 0..2 (4-3-3), 1v1: 0..4 (4-4-4-4-4)
    dealerSeat: (startingDealer - 1 + playerCount) % playerCount, // incremented on startNewDeal
    currentSeat: 0,
    players: playerNames.map((name, seat) => ({
      seat,
      name,
      team: teamOfSeat(seat),
      hand: [],
      eatenCount: 0,
    })),
    teams:
      resolvedFormat === "1v1"
        ? [
            { name: playerNames[0].toUpperCase(), bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0, captured: [] },
            { name: playerNames[1].toUpperCase(), bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0, captured: [] },
          ]
        : [
            { name: "HNA", bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0, captured: [] },
            { name: "HOMA", bount: 0, hbel: 0, defa3Sghir: 0, defa3Kbir: 0, captured: [] },
          ],
    deck: [],
    table: [],
    lastCapturerSeat: null,
    // Hit chain tracking: { rank, count, lastSeat }
    // count=1: card placed on table without capturing
    // count=2: next player captured it -> DERBA (+1 bount)
    // count=3: next player played same rank -> 7BEL (+1 7bel)
    // count=4: next player captured it -> 2 7BAL (+2 7bel)
    chain: null,
    // Pending bonuses for the current round
    roundBonuses: [], // [{ seat, team, ...bonus }]
    roundBonusesResolved: false,
    tiedRondaStealTeam: null, // set if a team Derba-hits the opponent's tied Ronda rank during the round
    tiedRondaRank: null,
    lastEvent: null,
    dealSummary: null,
    winnerTeam: null,
    winReason: null,
    winClass: null,
    history: [],
    actionSeq: 0,
  };

  if (!draw12) {
    startNewDeal(state);
  }
  return state;
}

export function finishDraw12(state) {
  if (!state || state.phase !== "DRAW_12") return false;
  state.draw12 = null;
  startNewDeal(state);
  return true;
}

function getDeckRng(state) {
  // Derive deterministic RNG per deal from base seed + dealNumber
  return createRng((state.seed ^ Math.imul(state.dealNumber + 1, 2654435761)) >>> 0);
}

function pushHistory(state, text, cls = "") {
  state.history.unshift({
    seq: ++state.actionSeq,
    text,
    cls,
    deal: state.dealNumber,
    round: state.roundIndex + 1,
  });
  if (state.history.length > 120) {
    state.history.length = 120;
  }
}

function awardPoints(state, teamIndex, { bount = 0, hbel = 0, reason, bonusType = null, cls = "" }) {
  const team = state.teams[teamIndex];
  if (state.winnerTeam !== null) return false;

  if (bonusType && ENDGAME_DISABLED_BONUSES.has(bonusType) && isTeamInEndgameLimit(team)) {
    pushHistory(state, `${team.name}: ${reason} BLOCKED (ENDGAME LIMIT)`, "limit");
    return false;
  }

  team.bount += bount;
  team.hbel += hbel;
  pushHistory(state, `${team.name}: ${reason}`, cls);
  processBank(team, (msg, c) => pushHistory(state, msg, c));

  if (hasWon(team)) {
    state.winnerTeam = teamIndex;
    state.winReason = reason;
    state.winClass = cls || "";
    state.phase = "GAME_OVER";
    pushHistory(state, `${team.name} RBE7 L'TAR7!`, "win");
  }
  return true;
}

export function startNewDeal(state) {
  if (state.winnerTeam !== null) return;

  state.dealNumber += 1;
  state.dealerSeat = (state.dealerSeat + 1) % state.playerCount;
  state.roundIndex = 0;
  state.phase = "PLAYING";
  state.dealSummary = null;
  state.table = [];
  state.lastCapturerSeat = null;
  state.chain = null;
  state.teams[0].captured = [];
  state.teams[1].captured = [];
  for (const p of state.players) p.eatenCount = 0;

  const rng = getDeckRng(state);
  state.deck = shuffleDeck(createDeck(), rng);

  pushHistory(
    state,
    `TWZI3A ${state.dealNumber} BDAT — LWZ3: ${state.players[state.dealerSeat].name.toUpperCase()}`,
    "deal"
  );

  dealRound(state);
}

function dealRound(state) {
  const n = state.playerCount;
  const cardsPerPlayer = state.roundDealCounts[state.roundIndex];
  const isFourCardRound = cardsPerPlayer >= 4;

  // Deal starting from player after dealer, ending with dealer
  for (let offset = 1; offset <= n; offset++) {
    const seat = (state.dealerSeat + offset) % n;
    const hand = [];
    for (let c = 0; c < cardsPerPlayer; c++) {
      hand.push(state.deck.pop());
    }
    hand.sort((a, b) => RANK_INDEX[a.rank] - RANK_INDEX[b.rank] || a.suit.localeCompare(b.suit));
    state.players[seat].hand = hand;
  }

  state.currentSeat = (state.dealerSeat + 1) % n;
  state.roundBonuses = [];
  state.roundBonusesResolved = false;
  state.tiedRondaStealTeam = null;
  state.tiedRondaRank = null;

  // First ever round of the match (Deal 1, Round 1): Rondas, Double Rondas & Tringas do NOT count!
  const isFirstEverRound = state.dealNumber === 1 && state.roundIndex === 0;
  if (isFirstEverRound) {
    pushHistory(state, "AWEL JAWLA — RONDA O TRINGA MA KAYT7SBOUCH", "limit");
  } else {
    // Auto-detect hand bonuses for all players
    for (let offset = 1; offset <= n; offset++) {
      const seat = (state.dealerSeat + offset) % n;
      const bonus = detectHandBonus(state.players[seat].hand, isFourCardRound);
      if (bonus) {
        state.roundBonuses.push({
          seat,
          team: teamOfSeat(seat),
          ...bonus,
        });
        pushHistory(
          state,
          `${state.players[seat].name.toUpperCase()} DECLARED ${bonus.label}`,
          "bonus"
        );
      }
    }
  }

  // If anyone has a Tringa, it's immediately obvious who wins all round bonuses — pay right away!
  // Otherwise, wait until round end (and track tied highest Ronda for Derba steal).
  const hasTringa = state.roundBonuses.some((b) => b.type === "TRINGA");
  if (hasTringa) {
    resolveRoundBonuses(state);
  } else {
    const bestA = bestTeamBonus(state.roundBonuses, 0);
    const bestB = bestTeamBonus(state.roundBonuses, 1);
    if (bestA && bestB && compareBonuses(bestA, bestB) === 0) {
      state.tiedRondaRank = bestA.highRank;
    }
  }

  state.lastEvent = {
    type: "ROUND_DEALT",
    round: state.roundIndex + 1,
    dealerSeat: state.dealerSeat,
    bonuses: state.roundBonuses.map((b) => ({ seat: b.seat, label: b.label })),
  };
}

function bestTeamBonus(bonuses, teamIndex) {
  const list = bonuses.filter((b) => b.team === teamIndex);
  if (!list.length) return null;
  return list.reduce((best, cur) => (compareBonuses(cur, best) > 0 ? cur : best), list[0]);
}

function resolveRoundBonuses(state) {
  if (state.roundBonusesResolved || !state.roundBonuses.length || state.winnerTeam !== null) return;
  state.roundBonusesResolved = true;

  const bonuses = state.roundBonuses;
  const bestA = bestTeamBonus(bonuses, 0);
  const bestB = bestTeamBonus(bonuses, 1);

  const sumAll = (list) => ({
    bount: list.reduce((acc, b) => acc + b.bount, 0),
    hbel: list.reduce((acc, b) => acc + b.hbel, 0),
  });

  if (bestA && !bestB) {
    for (const b of bonuses) {
      awardPoints(state, 0, {
        bount: b.bount,
        hbel: b.hbel,
        reason: `${b.label} (${b.ranks.join("/")})`,
        bonusType: b.label,
        cls: "bonus",
      });
    }
    return;
  }

  if (bestB && !bestA) {
    for (const b of bonuses) {
      awardPoints(state, 1, {
        bount: b.bount,
        hbel: b.hbel,
        reason: `${b.label} (${b.ranks.join("/")})`,
        bonusType: b.label,
        cls: "bonus",
      });
    }
    return;
  }

  // Both teams have bonuses -> compare highest!
  const cmp = compareBonuses(bestA, bestB);
  if (cmp !== 0) {
    const winnerTeam = cmp > 0 ? 0 : 1;
    const winningBonus = cmp > 0 ? bestA : bestB;
    const totals = sumAll(bonuses);
    awardPoints(state, winnerTeam, {
      bount: totals.bount,
      hbel: totals.hbel,
      reason: `WON ALL ROUND BONUSES (${winningBonus.label} OF ${winningBonus.highRank})`,
      bonusType: winningBonus.label,
      cls: "bonus",
    });
    return;
  }

  // Tie on highest Ronda!
  if (state.tiedRondaStealTeam !== null) {
    const totals = sumAll(bonuses);
    awardPoints(state, state.tiedRondaStealTeam, {
      bount: totals.bount,
      hbel: totals.hbel,
      reason: `STOLE TIED RONDA (${state.tiedRondaRank}) VIA DIRECT HIT`,
      bonusType: "RONDA",
      cls: "bonus",
    });
  } else {
    // Each team gets their own bonuses
    for (const b of bonuses) {
      awardPoints(state, b.team, {
        bount: b.bount,
        hbel: b.hbel,
        reason: `TIED ${b.label} (${b.ranks.join("/")}) — KEPT OWN`,
        bonusType: b.label,
        cls: "bonus",
      });
    }
  }
}

function eatenHolderSeat(state, seat) {
  // In 1v1 there is no partner: each player holds their own eaten cards
  if (state.playerCount === 2) return seat;
  // In 2v2 the dealer holds the draw deck and gives all eaten cards to their partner
  return seat === state.dealerSeat ? partnerOfSeat(seat) : seat;
}

function flushPendingChainAward(state) {
  if (!state.chain || !state.chain.pendingAward) return;
  const award = state.chain.pendingAward;
  state.chain.pendingAward = null;
  awardPoints(state, award.team, {
    bount: award.bount || 0,
    hbel: award.hbel || 0,
    reason: award.reason,
    cls: award.cls,
  });
}

export function playCard(state, seat, cardId) {
  if (state.phase !== "PLAYING") {
    return { ok: false, error: "Game is not in playing phase." };
  }
  if (seat !== state.currentSeat) {
    return { ok: false, error: "Not your turn." };
  }

  const player = state.players[seat];
  const cardIdx = player.hand.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) {
    return { ok: false, error: "Card not in player's hand." };
  }

  // If a previous hit chain (Derba or 7bel) was pending and this card is NOT a counter-hit of the same rank,
  // the chain is over — pay the previous hitter BEFORE removing this card from hand (preserves 40-card invariant if match ends!).
  const peekCard = player.hand[cardIdx];
  if (state.chain && state.chain.pendingAward && state.chain.rank !== peekCard.rank) {
    flushPendingChainAward(state);
    if (state.winnerTeam !== null) {
      state.lastEvent = { type: "PLAY", seat, card: peekCard, didCapture: false, events: [] };
      return { ok: true, events: [] };
    }
  }

  // Remove card from hand (single-zone invariant)
  const [card] = player.hand.splice(cardIdx, 1);
  const teamIdx = teamOfSeat(seat);
  const oppTeamIdx = otherTeam(teamIdx);

  // Is this the very last card of the entire 40-card deal?
  const lastRoundIdx = state.roundDealCounts.length - 1;
  const isVeryLastCardOfDeal =
    state.roundIndex === lastRoundIdx &&
    state.players.every((p) => p.hand.length === 0);

  const capturedFromTable = getCapturePreview(state.table, card);
  let didCapture = capturedFromTable.length > 0;
  const events = [];

  if (didCapture) {
    // Remove captured cards from table
    const capturedIds = new Set(capturedFromTable.map((c) => c.id));
    state.table = state.table.filter((c) => !capturedIds.has(c.id));

    // Add played card + captured table cards to team's Makla pile & physical holder's eaten pile
    const holderSeat = eatenHolderSeat(state, seat);
    state.teams[teamIdx].captured.push(card, ...capturedFromTable);
    state.players[holderSeat].eatenCount += 1 + capturedFromTable.length;
    state.lastCapturerSeat = seat;

    events.push({
      type: "CAPTURE",
      seat,
      holderSeat,
      card,
      captured: capturedFromTable,
    });

    // Check Hit Chain: Derba (2nd) — payment deferred until chain ends (cancelled if next player hits 7bel!)
    if (state.chain && state.chain.rank === card.rank && state.chain.count === 1) {
      const hitCard = capturedFromTable[0];
      state.chain = {
        rank: card.rank,
        count: 2,
        lastSeat: seat,
        lastTeam: teamIdx,
        lastHolderSeat: holderSeat,
        cardIds: [hitCard.id, card.id],
        pendingAward: {
          team: teamIdx,
          bount: 1,
          hbel: 0,
          reason: `DERBA (${player.name.toUpperCase()} HIT ${card.rank}) +1 BOUNT`,
          cls: "derba",
        },
      };
      events.push({ type: "DERBA", seat, team: teamIdx, rank: card.rank });

      // Check tied-Ronda direct hit steal!
      const prevSeat = (seat + state.playerCount - 1) % state.playerCount;
      if (
        state.tiedRondaRank === card.rank &&
        state.tiedRondaStealTeam === null &&
        teamOfSeat(state.chain.lastSeat) !== teamOfSeat(prevSeat)
      ) {
        state.tiedRondaStealTeam = teamIdx;
      }
    } else {
      // Captured a card that was NOT just placed on the immediately previous turn -> no chain started
      state.chain = null;
    }

    // Check Missa (table emptied, NOT on the very last card of Round 3)
    if (state.table.length === 0 && !isVeryLastCardOfDeal && state.winnerTeam === null) {
      events.push({ type: "MISSA", seat, team: teamIdx });
      awardPoints(state, teamIdx, {
        bount: 1,
        reason: `MISSA (${player.name.toUpperCase()} CLEARED TABLE) +1 BOUNT`,
        bonusType: "MISSA",
        cls: "missa",
      });
    }
  } else if (state.chain && state.chain.rank === card.rank && (state.chain.count === 2 || state.chain.count === 3)) {
    // Direct hit on a Derba (3rd card -> 7BEL) or on a 7bel (4th card -> 2 7BAL)!
    // The final hitter takes the hit cards from the previous hitter's captured pile + their own played card!
    didCapture = true;
    const prevTeam = state.chain.lastTeam;
    const prevHolder = state.chain.lastHolderSeat;
    const holderSeat = eatenHolderSeat(state, seat);
    const stealSet = new Set(state.chain.cardIds || []);
    const stolenCards = [];
    if (prevTeam !== undefined && prevTeam !== null) {
      const remaining = [];
      for (const c of state.teams[prevTeam].captured) {
        if (stealSet.has(c.id)) stolenCards.push(c);
        else remaining.push(c);
      }
      state.teams[prevTeam].captured = remaining;
    }
    if (prevHolder !== undefined && prevHolder !== null) {
      state.players[prevHolder].eatenCount = Math.max(
        0,
        state.players[prevHolder].eatenCount - stolenCards.length
      );
    }
    state.teams[teamIdx].captured.push(...stolenCards, card);
    state.players[holderSeat].eatenCount += stolenCards.length + 1;
    state.lastCapturerSeat = seat;

    events.push({
      type: "CAPTURE",
      seat,
      holderSeat,
      card,
      captured: stolenCards,
    });

    if (state.chain.count === 2) {
      // 3rd card of same rank in a row -> 7BEL (+1 7bel). Cancels previous hitter's Derba bount!
      // Payment deferred until chain ends (cancelled if next player hits 2 7bal!)
      state.chain = {
        rank: card.rank,
        count: 3,
        lastSeat: seat,
        lastTeam: teamIdx,
        lastHolderSeat: holderSeat,
        cardIds: [...stolenCards.map((c) => c.id), card.id],
        pendingAward: {
          team: teamIdx,
          bount: 0,
          hbel: 1,
          reason: `7BEL (${player.name.toUpperCase()} 3RD ${card.rank} IN A ROW) +1 7BEL`,
          cls: "hbel",
        },
      };
      events.push({ type: "7BEL", seat, team: teamIdx, rank: card.rank });
    } else {
      // 4th card of same rank in a row -> 2 7BAL (+2 7bel). Cancels previous hitter's 7bel & pays immediately!
      state.chain = null; // all 4 copies played
      events.push({ type: "TWO_7BAL", seat, team: teamIdx, rank: card.rank });
      awardPoints(state, teamIdx, {
        hbel: 2,
        reason: `2 7BAL (${player.name.toUpperCase()} 4TH ${card.rank} IN A ROW) +2 7BEL`,
        cls: "hbel",
      });
    }
  } else {
    // Normal drop onto table (fresh potential Derba target)
    state.table.push(card);
    events.push({ type: "DROP", seat, card });
    state.chain = {
      rank: card.rank,
      count: 1,
      lastSeat: seat,
      lastTeam: teamIdx,
      cardIds: [card.id],
    };
  }

  // Check if the game already ended mid-turn
  if (state.winnerTeam !== null) {
    state.lastEvent = { type: "PLAY", seat, card, didCapture, events };
    return { ok: true, events };
  }

  // Check if all 4 players' hands are now empty (End of Round)
  const roundOver = state.players.every((p) => p.hand.length === 0);

  if (roundOver) {
    // 0. Flush any pending hit-chain award (Derba or 7bel) since no one else can counter-hit this round
    flushPendingChainAward(state);
    if (state.winnerTeam !== null) {
      state.lastEvent = { type: "PLAY", seat, card, didCapture, events };
      return { ok: true, events };
    }

    // 1. Resolve Round Bonuses (Ronda / Double Ronda / Tringa)
    resolveRoundBonuses(state);
    if (state.winnerTeam !== null) {
      state.lastEvent = { type: "PLAY", seat, card, didCapture, events };
      return { ok: true, events };
    }

    if (state.roundIndex < lastRoundIdx) {
      // Advance to next round
      state.roundIndex += 1;
      state.chain = null; // Hit chain resets across deals/rounds
      dealRound(state);
    } else {
      // End of final round (End of Deal): 9a3a + Remaining Table Cards + Makla Count!
      handleEndOfDeal(state, seat, card, didCapture, events);
    }
  } else {
    // Advance turn to next player
    state.currentSeat = (state.currentSeat + 1) % state.playerCount;
  }

  state.lastEvent = { type: "PLAY", seat, card, didCapture, events };
  return { ok: true, events };
}

function handleEndOfDeal(state, dealerSeat, lastCard, dealerCaptured, events) {
  const dealerTeam = teamOfSeat(dealerSeat);
  const oppTeam = otherTeam(dealerTeam);
  let qaaResult = "NORMAL";

  // 1. 9a3a check (dealer plays the final card of Round 3)
  if (dealerCaptured) {
    if (lastCard.rank === 12) {
      qaaResult = "9A3A B 12";
      events.push({ type: "9A3A_12", seat: dealerSeat, team: dealerTeam });
      awardPoints(state, dealerTeam, {
        hbel: 1,
        reason: `9A3A B 12 (${state.players[dealerSeat].name.toUpperCase()}) +1 7BEL`,
        cls: "hbel",
      });
    } else if (lastCard.rank === 1) {
      qaaResult = "9A3A B 1";
      events.push({ type: "9A3A_1", seat: dealerSeat, team: oppTeam });
      awardPoints(state, oppTeam, {
        hbel: 1,
        reason: `9A3A B 1 (${state.players[dealerSeat].name.toUpperCase()}) -> +1 7BEL TO ${state.teams[oppTeam].name}`,
        cls: "hbel",
      });
    }
  } else {
    qaaResult = "NO 9A3A";
    events.push({ type: "NO_9A3A", seat: dealerSeat, team: oppTeam });
    awardPoints(state, oppTeam, {
      hbel: 1,
      reason: `NO 9A3A (${state.players[dealerSeat].name.toUpperCase()}) -> +1 7BEL TO ${state.teams[oppTeam].name}`,
      cls: "hbel",
    });
  }

  // 2. Remaining table cards go to the last player who captured a card
  const leftoverCards = state.table.slice();
  const leftoverCount = leftoverCards.length;
  let leftoverTeam = null;
  let leftoverHolderSeat = null;
  if (leftoverCount > 0 && state.lastCapturerSeat !== null) {
    leftoverTeam = teamOfSeat(state.lastCapturerSeat);
    leftoverHolderSeat = eatenHolderSeat(state, state.lastCapturerSeat);
    state.teams[leftoverTeam].captured.push(...leftoverCards);
    state.players[leftoverHolderSeat].eatenCount += leftoverCount;
    state.table = [];
    events.push({
      type: "LEFTOVER_COLLECT",
      seat: state.lastCapturerSeat,
      holderSeat: leftoverHolderSeat,
      team: leftoverTeam,
      cards: leftoverCards,
    });
    pushHistory(
      state,
      `${state.teams[leftoverTeam].name} COLLECTED ${leftoverCount} REMAINING TABLE CARDS`,
      "makla"
    );
  }

  // 3. Makla count (cards > 20 = +1 bount each)
  const countA = state.teams[0].captured.length;
  const countB = state.teams[1].captured.length;
  let maklaWinner = null;
  let maklaBounts = 0;

  if (state.winnerTeam === null) {
    if (countA > 20) {
      maklaWinner = 0;
      maklaBounts = countA - 20;
      awardPoints(state, 0, {
        bount: maklaBounts,
        reason: `MAKLA (${countA} CARDS) -> +${maklaBounts} BOUNT`,
        cls: "makla",
      });
    } else if (countB > 20) {
      maklaWinner = 1;
      maklaBounts = countB - 20;
      awardPoints(state, 1, {
        bount: maklaBounts,
        reason: `MAKLA (${countB} CARDS) -> +${maklaBounts} BOUNT`,
        cls: "makla",
      });
    } else {
      pushHistory(state, `MAKLA TIED (20 - 20) — 0 BOUNT`, "makla");
    }
  }

  const maklaExtraCards =
    maklaWinner !== null ? state.teams[maklaWinner].captured.slice(20) : [];

  state.dealSummary = {
    dealNumber: state.dealNumber,
    dealerSeat,
    qaaResult,
    leftoverCount,
    leftoverTeam,
    countA,
    countB,
    capturedA: state.teams[0].captured.slice(),
    capturedB: state.teams[1].captured.slice(),
    maklaWinner,
    maklaBounts,
    maklaExtraCards,
  };

  if (state.winnerTeam === null) {
    state.phase = "DEAL_SUMMARY";
  }
}

// Create a filtered state view for a specific seat so clients never see other players' hidden cards
export function getPublicStateForSeat(state, viewerSeat) {
  return {
    format: state.format,
    playerCount: state.playerCount,
    roundDealCounts: state.roundDealCounts,
    totalRounds: state.roundDealCounts.length,
    phase: state.phase,
    draw12: state.phase === "DRAW_12" ? state.draw12 : null,
    dealNumber: state.dealNumber,
    roundIndex: state.roundIndex,
    dealerSeat: state.dealerSeat,
    currentSeat: state.currentSeat,
    deckCount: state.deck.length,
    table: state.table,
    lastCapturerSeat: state.lastCapturerSeat,
    chain: state.chain,
    roundBonuses: state.roundBonuses.map((b) => ({
      seat: b.seat,
      team: b.team,
      type: b.type,
      label: b.label,
      // Only reveal exact ranks to the owner until round ends
      ranks: b.seat === viewerSeat ? b.ranks : null,
    })),
    players: state.players.map((p) => ({
      seat: p.seat,
      name: p.name,
      team: p.team,
      handCount: p.hand.length,
      eatenCount: p.eatenCount || 0,
      hand: p.seat === viewerSeat ? p.hand : null,
    })),
    teams: state.teams.map((t) => ({
      name: t.name,
      bount: t.bount,
      hbel: t.hbel,
      defa3Sghir: t.defa3Sghir,
      defa3Kbir: t.defa3Kbir,
      capturedCount: t.captured.length,
      totalPoints: totalPoints(t),
      bountsToWin: bountsToWin(t),
      endgameLimit: isTeamInEndgameLimit(t),
      won: hasWon(t),
    })),
    lastEvent: state.lastEvent,
    dealSummary: state.dealSummary,
    winnerTeam: state.winnerTeam,
    winReason: state.winReason,
    winClass: state.winClass,
    history: state.history.slice(0, 40),
  };
}
