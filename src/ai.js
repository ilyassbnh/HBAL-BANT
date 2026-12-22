// Non-cheating utility-scored AI for Hbal o Bant
// Reads ONLY the public state for its own seat (never peeks at hidden hands).

import { RANKS, RANK_INDEX, getCapturePreview, teamOfSeat } from "./engine.js";

export const AI_NAMES = ["BOT SALMA", "BOT RACHID", "BOT TARIK", "BOT NADIA"];

/**
 * Choose the best cardId from the AI player's hand using only publicState.
 * @param {object} publicState - Output of getPublicStateForSeat(state, seat)
 * @param {number} seat - AI's seat index (0..3)
 * @returns {string} cardId
 */
export function chooseAiCard(publicState, seat) {
  const me = publicState.players[seat];
  if (!me || !me.hand || me.hand.length === 0) return null;
  if (me.hand.length === 1) return me.hand[0].id;

  const table = publicState.table || [];
  const chain = publicState.chain;
  const myTeam = teamOfSeat(seat);
  const myTeamData = publicState.teams[myTeam];
  const isLastRound = publicState.roundIndex === (publicState.totalRounds || 3) - 1;
  const isDealer = publicState.dealerSeat === seat;
  const isMyLastCardInDeal = isLastRound && me.hand.length === 1;
  const isVeryLastCardOfDeal =
    isMyLastCardInDeal &&
    publicState.players.every((p) => p.seat === seat || p.handCount === 0);

  // Count how many copies of each rank we hold in our own hand
  const handRankCounts = new Map();
  for (const c of me.hand) {
    handRankCounts.set(c.rank, (handRankCounts.get(c.rank) || 0) + 1);
  }

  // Table ranks set for adjacency checks
  const tableRanks = new Set(table.map((c) => c.rank));

  let bestCard = me.hand[0];
  let bestScore = -Infinity;

  for (const card of me.hand) {
    let score = 0;
    const capture = getCapturePreview(table, card);
    const willCapture = capture.length > 0;

    if (willCapture) {
      // Base Makla value: own card + captured table cards
      score += 10 + (capture.length + 1) * 4.5;

      // Hit chain bonuses
      if (chain && chain.rank === card.rank) {
        if (chain.count === 3) {
          score += 110; // 2 7BAL (+2 7bel!)
        } else if (chain.count === 1) {
          score += 38; // DERBA (+1 bount)
          // Extra value if opponent has a Ronda (potential tied-Ronda steal)
          const oppHasRonda = publicState.roundBonuses.some(
            (b) => b.team !== myTeam && (b.type === "RONDA" || b.type === "DOUBLE_RONDA")
          );
          if (oppHasRonda) score += 12;
        }
      }

      // Missa (clearing the table, when not last card of Round 3 and not under Endgame Limit)
      const clearsTable = capture.length === table.length;
      if (clearsTable && !isVeryLastCardOfDeal && !myTeamData.endgameLimit) {
        score += 30;
      }

      // 9a3a awareness for dealer on final round
      if (isLastRound && isDealer) {
        if (isVeryLastCardOfDeal) {
          if (card.rank === 12) score += 100; // 9a3a b 12!
          else if (card.rank === 1) score -= 60; // 9a3a b 1 hurts own team!
          else score += 40; // safe 9a3a
        } else if (card.rank === 12) {
          // Slight nudge to hold 12 for last card if we have another capture
          score -= 4;
        }
      }
    } else {
      // Not capturing (discarding to table)
      if (chain && chain.rank === card.rank && chain.count === 2) {
        // 3rd card of same rank in a row -> 7BEL (+1 7bel)!
        score += 80;
      } else {
        // Regular discard: avoid giving easy sweeps or 9a3a b 12
        score -= 2;

        // Avoid dropping a card adjacent to existing table cards (extends ascending sequences)
        const idx = RANK_INDEX[card.rank];
        const prevRank = idx > 0 ? RANKS[idx - 1] : null;
        const nextRank = idx < RANKS.length - 1 ? RANKS[idx + 1] : null;
        if (prevRank !== null && tableRanks.has(prevRank)) score -= 4;
        if (nextRank !== null && tableRanks.has(nextRank)) score -= 4;

        // If we hold a duplicate of this rank in hand, safer to drop (we can Derba back or less likely opponent holds it)
        if ((handRankCounts.get(card.rank) || 0) >= 2) {
          score += 5;
        }

        // In final round, don't gift a 12 to the table for an opponent dealer's 9a3a b 12!
        if (isLastRound && !isDealer && teamOfSeat(publicState.dealerSeat) !== myTeam && card.rank === 12) {
          score -= 14;
        }

        // If dealer in final round, prefer keeping 12 or cards that might match later, avoid being stuck with 1
        if (isLastRound && isDealer) {
          if (card.rank === 1) score += 8; // dump 1 early so we don't accidentally 9a3a b 1
          if (card.rank === 12) score -= 10; // save 12 for potential 9a3a b 12
        }
      }
    }

    // Small deterministic tie-breaker based on rank so AI doesn't always pick index 0
    score += (RANK_INDEX[card.rank] % 3) * 0.05;

    if (score > bestScore) {
      bestScore = score;
      bestCard = card;
    }
  }

  return bestCard.id;
}
