import assert from "node:assert/strict";
import {
  RANKS,
  createDeck,
  createRng,
  shuffleDeck,
  createInitialGameState,
  runDraw12,
  finishDraw12,
  startNewDeal,
  playCard,
  detectHandBonus,
  compareBonuses,
  getCapturePreview,
  processBank,
  totalPoints,
  hasWon,
  getPublicStateForSeat,
} from "../src/engine.js";
import { chooseAiCard } from "../src/ai.js";

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

function assertZoneInvariants(state) {
  const seen = new Set();
  const add = (cards, label) => {
    for (const c of cards) {
      assert.ok(c && c.id, `Invalid card in ${label}`);
      assert.ok(!seen.has(c.id), `Duplicate card ${c.id} in ${label}`);
      seen.add(c.id);
    }
  };
  add(state.deck, "deck");
  add(state.table, "table");
  for (const p of state.players) add(p.hand, `hand-${p.seat}`);
  add(state.teams[0].captured, "captured-0");
  add(state.teams[1].captured, "captured-1");
  assert.equal(seen.size, 40, `Expected 40 total cards, got ${seen.size}`);
  // In 2v2, dealer never holds eaten cards (gives them to partner); in 1v1, each player holds their own
  if (state.playerCount === 4) {
    assert.equal(state.players[state.dealerSeat].eatenCount, 0, "Dealer should never hold eaten cards in 2v2");
  }
  const eatenSum = state.players.reduce((acc, p) => acc + (p.eatenCount || 0), 0);
  assert.equal(eatenSum, state.teams[0].captured.length + state.teams[1].captured.length, "eatenCount sum mismatch");
}

console.log("\n=== Hbal o Bant Rules Engine Test Suite ===\n");

test("1. Deck has 40 unique Spanish cards (4 suits x 10 ranks)", () => {
  const deck = createDeck();
  assert.equal(deck.length, 40);
  assert.equal(new Set(deck.map((c) => c.id)).size, 40);
  const ranks = new Set(deck.map((c) => c.rank));
  assert.deepEqual([...ranks].sort((a, b) => a - b), RANKS);
});

test("2. Shuffle uniformity (4-card deck, 24,000 shuffles, chi-square < 41.6)", () => {
  const rng = createRng(123456);
  const base = [1, 2, 3, 4];
  const counts = new Map();
  const N = 24000;
  for (let i = 0; i < N; i++) {
    const key = shuffleDeck(base, rng).join(",");
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  assert.equal(counts.size, 24);
  let chi2 = 0;
  const expected = N / 24;
  for (const obs of counts.values()) {
    chi2 += ((obs - expected) ** 2) / expected;
  }
  assert.ok(chi2 < 41.6, `Chi-square ${chi2.toFixed(2)} >= 41.6 (biased shuffle)`);
});

test("3. Deterministic replay: same seed + same moves -> identical state", () => {
  const run = () => {
    const s = createInitialGameState({ seed: 99999 });
    for (let i = 0; i < 40 && s.phase === "PLAYING"; i++) {
      const p = s.players[s.currentSeat];
      playCard(s, s.currentSeat, p.hand[0].id);
    }
    return JSON.stringify(s);
  };
  assert.equal(run(), run());
});

test("4. Dealing structure: 4-3-3 across 3 rounds, table starts empty, dealer plays last", () => {
  const s = createInitialGameState({ seed: 42, startingDealer: 0 });
  assert.equal(s.dealerSeat, 0);
  assert.equal(s.currentSeat, 1); // Player after dealer goes first
  assert.equal(s.table.length, 0);
  assert.equal(s.deck.length, 24); // 40 - 16
  for (const p of s.players) assert.equal(p.hand.length, 4);

  // Play all 16 cards of Round 1
  for (let i = 0; i < 16; i++) {
    const expectedSeat = (1 + i) % 4;
    assert.equal(s.currentSeat, expectedSeat);
    const res = playCard(s, s.currentSeat, s.players[s.currentSeat].hand[0].id);
    assert.equal(res.ok, true);
    assertZoneInvariants(s);
  }

  // Round 2: 3 cards each
  assert.equal(s.roundIndex, 1);
  assert.equal(s.deck.length, 12);
  for (const p of s.players) assert.equal(p.hand.length, 3);

  // Play all 12 cards of Round 2
  for (let i = 0; i < 12; i++) {
    playCard(s, s.currentSeat, s.players[s.currentSeat].hand[0].id);
    assertZoneInvariants(s);
  }

  // Round 3: 3 cards each, deck empty
  assert.equal(s.roundIndex, 2);
  assert.equal(s.deck.length, 0);
  for (const p of s.players) assert.equal(p.hand.length, 3);

  // Play 11 cards, last card must be played by dealer (seat 0)
  for (let i = 0; i < 11; i++) {
    playCard(s, s.currentSeat, s.players[s.currentSeat].hand[0].id);
  }
  assert.equal(s.currentSeat, s.dealerSeat);
  playCard(s, s.currentSeat, s.players[s.currentSeat].hand[0].id);
  assertZoneInvariants(s);
  assert.ok(s.phase === "DEAL_SUMMARY" || s.phase === "GAME_OVER");
  assert.equal(s.teams[0].captured.length + s.teams[1].captured.length, 40);

  // Next deal rotates dealer to seat 1
  if (s.phase === "DEAL_SUMMARY") {
    startNewDeal(s);
    assert.equal(s.dealerSeat, 1);
    assert.equal(s.currentSeat, 2);
  }
});

test("5. Ascending sequence sweep capture (including 7 -> 10 -> 11 -> 12)", () => {
  const table = [
    { id: "flous-3", suit: "flous", rank: 3 },
    { id: "flous-6", suit: "flous", rank: 6 },
    { id: "syouf-7", suit: "syouf", rank: 7 },
    { id: "zrawet-10", suit: "zrawet", rank: 10 },
    { id: "choubada-12", suit: "choubada", rank: 12 },
  ];
  const played = { id: "syouf-6", suit: "syouf", rank: 6 };
  const cap = getCapturePreview(table, played);
  assert.deepEqual(
    cap.map((c) => c.rank),
    [6, 7, 10] // stops before 12 because 11 is missing
  );
});

test("6. Hit Chain: Card 1 drop -> Card 2 Derba (+1 bount) -> Card 3 7bel (+1 7bel) -> Card 4 2 7bal (+2 7bel)", () => {
  const s = createInitialGameState({ seed: 1, startingDealer: 0 });
  s.table = [];
  s.roundBonuses = [];
  s.players[1].hand = [{ id: "flous-5", suit: "flous", rank: 5 }, { id: "flous-2", suit: "flous", rank: 2 }];
  s.players[2].hand = [{ id: "syouf-5", suit: "syouf", rank: 5 }, { id: "syouf-3", suit: "syouf", rank: 3 }];
  s.players[3].hand = [{ id: "choubada-5", suit: "choubada", rank: 5 }, { id: "choubada-4", suit: "choubada", rank: 4 }];
  s.players[0].hand = [{ id: "zrawet-5", suit: "zrawet", rank: 5 }, { id: "zrawet-6", suit: "zrawet", rank: 6 }];
  s.currentSeat = 1;

  // Seat 1 (Team B) drops 5
  playCard(s, 1, "flous-5");
  assert.equal(s.table.length, 1);
  assert.equal(s.chain.count, 1);

  // Seat 2 (Team A) hits 5 -> DERBA (+1 bount PENDING) + MISSA (+1 bount immediate)
  playCard(s, 2, "syouf-5");
  assert.equal(s.teams[0].bount, 1); // Missa only while Derba is pending counter-hit
  assert.equal(s.chain.count, 2);

  // Seat 3 (Team B) plays 3rd 5 -> 7BEL (+1 7bel PENDING), CANCELS Team A's Derba bount & steals the 5s!
  playCard(s, 3, "choubada-5");
  assert.equal(s.teams[0].bount, 1); // Team A did NOT get Derba bount!
  assert.equal(s.teams[1].hbel, 0); // 7bel pending in case of 4th 5
  assert.equal(s.teams[1].captured.length, 3);
  assert.equal(s.teams[0].captured.length, 0);
  assert.equal(s.chain.count, 3);

  // Seat 0 (Team A) plays 4th 5 -> 2 7BAL (+2 7bel immediate), CANCELS Team B's 7bel & takes all 4 5s!
  playCard(s, 0, "zrawet-5");
  assert.equal(s.teams[1].hbel, 0); // Team B lost their 7bel AND cards!
  assert.equal(s.teams[0].hbel, 2); // Team A gets 2 7bal!
  assert.equal(s.teams[0].bount, 1); // Only earlier Missa (Derba was cancelled)
  assert.equal(s.teams[0].captured.length, 4);
  assert.equal(s.teams[1].captured.length, 0);
  assert.equal(s.chain, null);
});

test("6b. Uncountered Derba and uncountered 7bel pay out once next player plays a different rank", () => {
  // Case A: Derba not countered -> pays +1 bount on next player's non-matching play
  const s1 = createInitialGameState({ seed: 1, startingDealer: 0 });
  s1.table = [];
  s1.roundBonuses = [];
  s1.players[1].hand = [{ id: "flous-5", suit: "flous", rank: 5 }, { id: "flous-2", suit: "flous", rank: 2 }];
  s1.players[2].hand = [{ id: "syouf-5", suit: "syouf", rank: 5 }, { id: "syouf-3", suit: "syouf", rank: 3 }];
  s1.players[3].hand = [{ id: "choubada-7", suit: "choubada", rank: 7 }, { id: "choubada-4", suit: "choubada", rank: 4 }];
  s1.players[0].hand = [{ id: "zrawet-6", suit: "zrawet", rank: 6 }, { id: "zrawet-10", suit: "zrawet", rank: 10 }];
  s1.currentSeat = 1;

  playCard(s1, 1, "flous-5");
  playCard(s1, 2, "syouf-5"); // Missa (+1) + Derba (pending)
  assert.equal(s1.teams[0].bount, 1);
  playCard(s1, 3, "choubada-7"); // Different rank -> Derba flushes (+1 -> total 2)!
  assert.equal(s1.teams[0].bount, 2);

  // Case B: 7bel not countered -> cancels Derba, pays +1 7bel on next non-matching play
  const s2 = createInitialGameState({ seed: 1, startingDealer: 0 });
  s2.table = [];
  s2.roundBonuses = [];
  s2.players[1].hand = [{ id: "flous-5", suit: "flous", rank: 5 }, { id: "flous-2", suit: "flous", rank: 2 }];
  s2.players[2].hand = [{ id: "syouf-5", suit: "syouf", rank: 5 }, { id: "syouf-3", suit: "syouf", rank: 3 }];
  s2.players[3].hand = [{ id: "choubada-5", suit: "choubada", rank: 5 }, { id: "choubada-4", suit: "choubada", rank: 4 }];
  s2.players[0].hand = [{ id: "zrawet-10", suit: "zrawet", rank: 10 }, { id: "zrawet-11", suit: "zrawet", rank: 11 }];
  s2.currentSeat = 1;

  playCard(s2, 1, "flous-5");
  playCard(s2, 2, "syouf-5"); // Missa (+1), Derba pending
  playCard(s2, 3, "choubada-5"); // 7bel pending, cancels Team A's Derba!
  playCard(s2, 0, "zrawet-10"); // Different rank -> 7bel flushes to Team B (+1 7bel)!
  assert.equal(s2.teams[0].bount, 1); // Only Missa, NO Derba
  assert.equal(s2.teams[1].hbel, 1); // Team B paid 7bel!
  assert.equal(s2.teams[1].captured.length, 3);
});

test("7. Hand bonuses: Ronda, Double Ronda (2 pairs & 4-of-a-kind), Tringa, comparisons", () => {
  const r = detectHandBonus(
    [
      { id: "a", suit: "flous", rank: 7 },
      { id: "b", suit: "syouf", rank: 7 },
      { id: "c", suit: "syouf", rank: 2 },
      { id: "d", suit: "flous", rank: 10 },
    ],
    true
  );
  assert.equal(r.type, "RONDA");
  assert.equal(r.bount, 1);

  const drPairs = detectHandBonus(
    [
      { id: "a", suit: "flous", rank: 12 },
      { id: "b", suit: "syouf", rank: 12 },
      { id: "c", suit: "syouf", rank: 3 },
      { id: "d", suit: "flous", rank: 3 },
    ],
    true
  );
  assert.equal(drPairs.type, "DOUBLE_RONDA");
  assert.equal(drPairs.bount, 2);

  const drQuads = detectHandBonus(
    [
      { id: "a", suit: "flous", rank: 5 },
      { id: "b", suit: "syouf", rank: 5 },
      { id: "c", suit: "choubada", rank: 5 },
      { id: "d", suit: "zrawet", rank: 5 },
    ],
    true
  );
  assert.equal(drQuads.type, "DOUBLE_RONDA");
  assert.equal(drQuads.bount, 2);

  const tr = detectHandBonus(
    [
      { id: "a", suit: "flous", rank: 1 },
      { id: "b", suit: "syouf", rank: 1 },
      { id: "c", suit: "choubada", rank: 1 },
    ],
    false
  );
  assert.equal(tr.type, "TRINGA");
  assert.equal(tr.hbel, 1);

  // Hierarchy: Tringa > Double Ronda > Ronda
  assert.ok(compareBonuses(tr, drPairs) > 0);
  assert.ok(compareBonuses(drPairs, r) > 0);
});

test("8. Tied Ronda: direct hit steals all Ronda bounts", () => {
  const s = createInitialGameState({ seed: 7, startingDealer: 0 });
  s.table = [];
  s.roundIndex = 1;
  s.players[1].hand = [{ id: "flous-10", suit: "flous", rank: 10 }];
  s.players[2].hand = [{ id: "syouf-10", suit: "syouf", rank: 10 }];
  s.players[3].hand = [{ id: "choubada-2", suit: "choubada", rank: 2 }];
  s.players[0].hand = [{ id: "zrawet-3", suit: "zrawet", rank: 3 }];
  s.currentSeat = 1;
  // Simulate both teams having Ronda of 10s
  s.roundBonuses = [
    { seat: 1, team: 1, type: "RONDA", label: "RONDA", ranks: [10], highRank: 10, lowRank: 10, bount: 1, hbel: 0 },
    { seat: 2, team: 0, type: "RONDA", label: "RONDA", ranks: [10], highRank: 10, lowRank: 10, bount: 1, hbel: 0 },
  ];
  s.tiedRondaRank = 10;
  s.tiedRondaStealTeam = null;

  // Seat 1 (Team B) plays 10; Seat 2 (Team A) Derba-hits it!
  playCard(s, 1, "flous-10");
  playCard(s, 2, "syouf-10"); // Team A gets Derba (+1) + Missa (+1) + steals tied Ronda!
  playCard(s, 3, "choubada-2");
  playCard(s, 0, "zrawet-3"); // End of round resolves bonuses -> Team A gets +2 bounts (both Rondas)!

  // Team A should have 2 (Derba+Missa) + 2 (both Rondas) = 4 bounts; Team B = 0
  assert.equal(s.teams[0].bount, 4);
  assert.equal(s.teams[1].bount, 0);
});

test("9. 9a3a rules on final card of Round 3: b 12, b 1, no 9a3a, and no Missa on last card", () => {
  // Case A: 9a3a b 12 (dealer eats last card with 12 -> +1 7bel, NO Missa)
  const s1 = createInitialGameState({ seed: 2, startingDealer: 0 });
  s1.roundIndex = 2;
  s1.roundBonuses = [];
  s1.table = [{ id: "flous-12", suit: "flous", rank: 12 }];
  s1.players[0].hand = [{ id: "syouf-12", suit: "syouf", rank: 12 }];
  s1.players[1].hand = [];
  s1.players[2].hand = [];
  s1.players[3].hand = [];
  s1.teams[0].captured = new Array(18).fill({ id: "x", suit: "flous", rank: 2 });
  s1.teams[1].captured = new Array(20).fill({ id: "y", suit: "syouf", rank: 3 });
  s1.currentSeat = 0;

  playCard(s1, 0, "syouf-12");
  assert.equal(s1.teams[0].hbel, 1); // 9a3a b 12
  assert.equal(s1.teams[0].bount, 0); // NO Missa on last card, and Makla is 20-20!
  assert.equal(s1.dealSummary.qaaResult, "9A3A B 12");

  // Case B: 9a3a b 1 (dealer eats with 1 -> opponent gets +1 7bel)
  const s2 = createInitialGameState({ seed: 2, startingDealer: 0 });
  s2.roundIndex = 2;
  s2.roundBonuses = [];
  s2.table = [{ id: "flous-1", suit: "flous", rank: 1 }];
  s2.players[0].hand = [{ id: "syouf-1", suit: "syouf", rank: 1 }];
  s2.players[1].hand = [];
  s2.players[2].hand = [];
  s2.players[3].hand = [];
  s2.teams[0].captured = new Array(18).fill({ id: "x", suit: "flous", rank: 2 });
  s2.teams[1].captured = new Array(20).fill({ id: "y", suit: "syouf", rank: 3 });
  s2.currentSeat = 0;

  playCard(s2, 0, "syouf-1");
  assert.equal(s2.teams[1].hbel, 1);
  assert.equal(s2.dealSummary.qaaResult, "9A3A B 1");

  // Case C: NO 9a3a (dealer does not eat -> opponent gets +1 7bel, last capturer gets table)
  const s3 = createInitialGameState({ seed: 2, startingDealer: 0 });
  s3.roundIndex = 2;
  s3.roundBonuses = [];
  s3.table = [{ id: "flous-4", suit: "flous", rank: 4 }];
  s3.players[0].hand = [{ id: "syouf-7", suit: "syouf", rank: 7 }];
  s3.players[1].hand = [];
  s3.players[2].hand = [];
  s3.players[3].hand = [];
  s3.lastCapturerSeat = 1; // Team B
  s3.teams[0].captured = new Array(19).fill({ id: "x", suit: "flous", rank: 2 });
  s3.teams[1].captured = new Array(19).fill({ id: "y", suit: "syouf", rank: 3 });
  s3.currentSeat = 0;

  playCard(s3, 0, "syouf-7");
  assert.equal(s3.teams[1].hbel, 1); // NO 9a3a
  assert.equal(s3.teams[1].captured.length, 21); // 19 + 2 leftover table cards
  assert.equal(s3.teams[1].bount, 1); // Makla: 21 - 20 = +1 bount
  assert.equal(s3.dealSummary.qaaResult, "NO 9A3A");
});

test("10. Bank conversion parity (Defa3 Sghir, Defa3 Kbir, auto-break, 41pt win)", () => {
  const t = { name: "TEAM A", bount: 0, hbel: 4, defa3Sghir: 0, defa3Kbir: 0 };
  processBank(t, () => {});
  assert.equal(t.defa3Sghir, 1);
  assert.equal(t.hbel, 0);
  assert.equal(totalPoints(t), 20);

  // Now give 5 hbel -> auto-breaks 1 hbel to 5 bount -> banks Defa3 Kbir (4 hbel + 1 bount) -> wins!
  t.hbel = 5;
  processBank(t, () => {});
  assert.equal(t.defa3Kbir, 1);
  assert.equal(t.bount, 4);
  assert.equal(hasWon(t), true);
});

test("11. Public state view hides other players' hands", () => {
  const s = createInitialGameState({ seed: 55 });
  const pub0 = getPublicStateForSeat(s, 0);
  assert.equal(pub0.players[0].hand.length, 4);
  assert.equal(pub0.players[1].hand, null);
  assert.equal(pub0.players[2].hand, null);
  assert.equal(pub0.players[3].hand, null);
});

test("12. Stress test: 10,000 random legal turns maintain card conservation & complete cleanly", () => {
  const rng = createRng(20261220);
  let state = createInitialGameState({ seed: 101 });
  let dealsCompleted = 0;
  let matchesCompleted = 0;

  for (let turn = 0; turn < 10000; turn++) {
    if (state.phase === "GAME_OVER") {
      matchesCompleted++;
      state = createInitialGameState({ seed: Math.floor(rng() * 1e9) });
      continue;
    } else if (state.phase === "DEAL_SUMMARY") {
      dealsCompleted++;
      startNewDeal(state);
      continue;
    }

    const p = state.players[state.currentSeat];
    const card = p.hand[Math.floor(rng() * p.hand.length)];
    const res = playCard(state, state.currentSeat, card.id);
    assert.equal(res.ok, true, `Illegal move at turn ${turn}: ${res.error}`);
    assertZoneInvariants(state);
  }

  console.log(`        (10,000 turns OK: ${dealsCompleted} deals, ${matchesCompleted} full matches finished)`);
  assert.ok(dealsCompleted > 100);
  assert.ok(matchesCompleted > 10);
});

test("13. AI player: takes Derba / 9a3a b 12 and completes 20 full AI vs AI matches cleanly", () => {
  // Smart decision check: AI prefers Derba + capture over random discard
  const s = createInitialGameState({ seed: 10, startingDealer: 0 });
  s.table = [{ id: "flous-7", suit: "flous", rank: 7 }];
  s.chain = { rank: 7, count: 1, lastSeat: 0 };
  s.currentSeat = 1;
  s.players[1].hand = [
    { id: "syouf-2", suit: "syouf", rank: 2 },
    { id: "syouf-7", suit: "syouf", rank: 7 },
    { id: "zrawet-4", suit: "zrawet", rank: 4 },
  ];
  const pick = chooseAiCard(getPublicStateForSeat(s, 1), 1);
  assert.equal(pick, "syouf-7", "AI should take Derba on 7");

  // Full 20 matches of 4 AI bots playing strictly from public state
  let matches = 0;
  let totalTurns = 0;
  for (let m = 0; m < 20; m++) {
    const g = createInitialGameState({ seed: 5000 + m });
    while (g.phase !== "GAME_OVER") {
      if (g.phase === "DEAL_SUMMARY") {
        startNewDeal(g);
        continue;
      }
      const seat = g.currentSeat;
      const cardId = chooseAiCard(getPublicStateForSeat(g, seat), seat);
      const res = playCard(g, seat, cardId);
      assert.equal(res.ok, true);
      assertZoneInvariants(g);
      totalTurns++;
    }
    matches++;
  }
  console.log(`        (20 full AI vs AI matches OK across ${totalTurns} turns)`);
  assert.equal(matches, 20);
});

test("14. First ever round of match (Deal 1, Round 1): Ronda & Tringa do NOT count", () => {
  // Check across 30 different seeds that Deal 1, Round 1 NEVER declares any roundBonuses
  for (let seed = 1; seed <= 30; seed++) {
    const s = createInitialGameState({ seed });
    assert.equal(s.dealNumber, 1);
    assert.equal(s.roundIndex, 0);
    assert.equal(s.roundBonuses.length, 0, `Seed ${seed} should have 0 bonuses on Deal 1 Round 1`);
  }
});

test("15. Tringa pays immediately on deal (no waiting until round end) and does not double-pay", () => {
  // Find a seed where Round 2 of Deal 1 deals a Tringa
  let tested = false;
  for (let seed = 1; seed <= 400 && !tested; seed++) {
    const s = createInitialGameState({ seed });
    // Play through Round 1 (16 cards)
    for (let i = 0; i < 16 && s.phase === "PLAYING"; i++) {
      playCard(s, s.currentSeat, s.players[s.currentSeat].hand[0].id);
    }
    const hasTringa = s.roundBonuses.some((b) => b.type === "TRINGA");
    if (hasTringa) {
      assert.equal(s.roundBonusesResolved, true, "Tringa should be resolved immediately when dealt");
      const ptsAfterDeal = totalPoints(s.teams[0]) + totalPoints(s.teams[1]);
      assert.ok(ptsAfterDeal >= 5, "Tringa (+1 7bel = 5 pts) must already be paid on deal");
      tested = true;
    }
  }
  assert.equal(tested, true, "Expected to find a seed with a Tringa in Round 2");
});

test("16. 1v1 dealing structure: 4-4-4-4-4 across 5 rounds, dealer plays last, rotates between 2 players", () => {
  const s = createInitialGameState({
    format: "1v1",
    players: ["AMINE", "YASSINE"],
    seed: 1234,
    startingDealer: 0,
  });
  assert.equal(s.format, "1v1");
  assert.equal(s.playerCount, 2);
  assert.deepEqual(s.roundDealCounts, [4, 4, 4, 4, 4]);
  assert.equal(s.dealerSeat, 0);
  assert.equal(s.currentSeat, 1);
  assert.equal(s.table.length, 0);
  assert.equal(s.deck.length, 32); // 40 - 8
  assert.equal(s.roundBonuses.length, 0); // Deal 1 Round 1 still ignores bonuses

  const expectedDeckAfterDeal = [32, 24, 16, 8, 0];
  for (let round = 0; round < 5; round++) {
    assert.equal(s.roundIndex, round);
    assert.equal(s.deck.length, expectedDeckAfterDeal[round]);
    for (const p of s.players) assert.equal(p.hand.length, 4);

    for (let turn = 0; turn < 8; turn++) {
      const expectedSeat = (1 + turn) % 2;
      assert.equal(s.currentSeat, expectedSeat);
      if (round === 4 && turn === 7) {
        assert.equal(s.currentSeat, s.dealerSeat, "Dealer must play the very last card of Round 5");
      }
      const res = playCard(s, s.currentSeat, s.players[s.currentSeat].hand[0].id);
      assert.equal(res.ok, true);
      assertZoneInvariants(s);
    }
  }

  assert.ok(s.phase === "DEAL_SUMMARY" || s.phase === "GAME_OVER");
  assert.equal(s.teams[0].captured.length + s.teams[1].captured.length, 40);

  if (s.phase === "DEAL_SUMMARY") {
    startNewDeal(s);
    assert.equal(s.dealerSeat, 1);
    assert.equal(s.currentSeat, 0);
    assert.equal(s.deck.length, 32);
  }
});

test("17. 1v1 9a3a on Round 5 last card & AI vs AI stress test (15 full matches)", () => {
  // Verify 9a3a b 12 on Round 5 (roundIndex 4) with NO Missa
  const s = createInitialGameState({ format: "1v1", seed: 99, startingDealer: 0 });
  s.roundIndex = 4;
  s.roundBonuses = [];
  s.table = [{ id: "flous-12", suit: "flous", rank: 12 }];
  s.players[0].hand = [{ id: "syouf-12", suit: "syouf", rank: 12 }];
  s.players[1].hand = [];
  s.teams[0].captured = new Array(18).fill({ id: "x", suit: "flous", rank: 2 });
  s.teams[1].captured = new Array(20).fill({ id: "y", suit: "syouf", rank: 3 });
  s.currentSeat = 0;

  playCard(s, 0, "syouf-12");
  assert.equal(s.teams[0].hbel, 1);
  assert.equal(s.teams[0].bount, 0);
  assert.equal(s.dealSummary.qaaResult, "9A3A B 12");

  // Full 15 matches of 1v1 AI vs AI
  let totalTurns = 0;
  for (let m = 0; m < 15; m++) {
    const g = createInitialGameState({ format: "1v1", players: ["BOT 1", "BOT 2"], seed: 8000 + m });
    while (g.phase !== "GAME_OVER") {
      if (g.phase === "DEAL_SUMMARY") {
        startNewDeal(g);
        continue;
      }
      const seat = g.currentSeat;
      const pub = getPublicStateForSeat(g, seat);
      assert.equal(pub.format, "1v1");
      assert.equal(pub.totalRounds, 5);
      const cardId = chooseAiCard(pub, seat);
      const res = playCard(g, seat, cardId);
      assert.equal(res.ok, true);
      assertZoneInvariants(g);
      totalTurns++;
    }
  }
  console.log(`        (15 full 1v1 AI vs AI matches OK across ${totalTurns} turns)`);
});

test("18. 12-draw (Qer3a dial 12): picks first dealer and 2v2 teams from 1st & 2nd 12s, and 1v1 first dealer", () => {
  // 2v2: 1st & 2nd players to get a 12 become Team A (seats 0 & 2), 1st becomes Dealer
  const players4 = ["AMINE", "YASSINE", "OMAR", "KARIM"];
  const d4 = runDraw12({ players: players4, format: "2v2", seed: 777 });
  assert.equal(d4.winners.length, 2);
  assert.notEqual(d4.winners[0], d4.winners[1]);
  assert.equal(d4.orderedSlots[0], d4.winners[0]);
  assert.equal(d4.orderedSlots[2], d4.winners[1]);
  assert.equal(d4.startingDealer, 0);
  const twelveSteps = d4.steps.filter((s) => s.isTwelve);
  assert.equal(twelveSteps.length, 2);
  assert.equal(twelveSteps[0].card.rank, 12);
  assert.equal(twelveSteps[1].card.rank, 12);

  // Start in DRAW_12 phase and transition cleanly via finishDraw12
  const orderedNames = d4.orderedSlots.map((i) => players4[i]);
  const s = createInitialGameState({
    players: orderedNames,
    format: "2v2",
    seed: 777,
    startingDealer: d4.startingDealer,
    draw12: d4,
  });
  assert.equal(s.phase, "DRAW_12");
  assert.equal(finishDraw12(s), true);
  assert.equal(s.phase, "PLAYING");
  assert.equal(s.dealerSeat, 0);
  assert.equal(s.players[0].name, d4.firstDealerName);
  assert.equal(s.players[2].name, d4.partnerName);
  assertZoneInvariants(s);

  // 1v1: 1st player to get a 12 becomes Dealer
  const d2 = runDraw12({ players: ["AMINE", "YASSINE"], format: "1v1", seed: 888 });
  assert.equal(d2.winners.length, 1);
  assert.equal(d2.startingDealer, d2.winners[0]);
  assert.equal(d2.steps.filter((x) => x.isTwelve).length, 1);
});

console.log(`\n${passed} tests passed.\n`);
