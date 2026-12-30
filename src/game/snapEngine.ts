import {
  SNAP_CARDS,
  SNAP_LOCATIONS,
  getCardPower,
  type SnapLocationDef,
} from './snapCards';

export type SnapPhase = 'math' | 'play' | 'finished';

export interface PlacedCard {
  instanceId: number;
  cardId: string;
  level: number;
  owner: 'player' | 'enemy';
  playedRound: number;
  mathBoosted: boolean;
}

export interface LocationState {
  index: 0 | 1 | 2;
  def: SnapLocationDef;
  playerCards: PlacedCard[];
  enemyCards: PlacedCard[];
}

export interface CardPowerEval {
  instanceId: number;
  cardId: string;
  basePower: number;
  effectivePower: number;
  bonus: number;
}

export interface LocationScoreEval {
  playerPower: number;
  enemyPower: number;
  playerCardEvals: CardPowerEval[];
  enemyCardEvals: CardPowerEval[];
  leader: 'player' | 'enemy' | 'tie';
}

export interface SnapMatchState {
  round: number; // 1..5
  maxRounds: number; // 5
  phase: SnapPhase;
  energy: number;
  maxEnergy: number;
  doubled: boolean; // Marvel Snap "DOPPELT!" cube!
  mathSolvedTotal: number;
  mathAttemptedTotal: number;
  mathStreak: number;
  maxStreak: number;
  roundMathSolved: boolean;
  cardsPlayedCount: number;
  nextInstanceId: number;
  locations: [LocationState, LocationState, LocationState];
  playerHand: string[];
  playerDrawPile: string[];
  enemyDrawPile: string[];
  winner: 'player' | 'enemy' | 'draw' | null;
}

function shuffleDeterministic<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const AI_DECK_POOL = [
  'matrix_blade',
  'limit_comet',
  'kernel_shield',
  'tangent_lance',
  'basis_twin',
  'det_hammer',
  'series_nova',
  'transpose_mirror',
  'chain_spark',
  'rank_titan',
];

export function createSnapMatch(
  playerDeck: string[],
  rng: () => number = Math.random,
): SnapMatchState {
  const pickedLocs = shuffleDeterministic(SNAP_LOCATIONS, rng).slice(0, 3);
  const shuffledPlayer = shuffleDeterministic(playerDeck, rng);
  const shuffledEnemy = shuffleDeterministic(AI_DECK_POOL, rng);

  return {
    round: 1,
    maxRounds: 5,
    phase: 'math',
    energy: 0,
    maxEnergy: 2,
    doubled: false,
    mathSolvedTotal: 0,
    mathAttemptedTotal: 0,
    mathStreak: 0,
    maxStreak: 0,
    roundMathSolved: false,
    cardsPlayedCount: 0,
    nextInstanceId: 1,
    locations: [
      { index: 0, def: pickedLocs[0], playerCards: [], enemyCards: [] },
      { index: 1, def: pickedLocs[1], playerCards: [], enemyCards: [] },
      { index: 2, def: pickedLocs[2], playerCards: [], enemyCards: [] },
    ],
    playerHand: shuffledPlayer.slice(0, 4),
    playerDrawPile: shuffledPlayer.slice(4),
    enemyDrawPile: shuffledEnemy,
    winner: null,
  };
}

/**
 * Pure deterministic Location & Card Power evaluator with full synergy, counter,
 * shield-protection, cross-lane buff, and location multiplier logic!
 */
export function evaluateLocationScores(state: SnapMatchState): [LocationScoreEval, LocationScoreEval, LocationScoreEval] {
  // Precompute cross-lane buffs ('other_lanes') and enemy drain presence
  const playerOtherLaneBuff = [0, 0, 0];
  const enemyOtherLaneBuff = [0, 0, 0];

  for (let i = 0; i < 3; i += 1) {
    const loc = state.locations[i];
    for (const c of loc.playerCards) {
      if (SNAP_CARDS[c.cardId]?.abilityKind === 'other_lanes') {
        for (let j = 0; j < 3; j += 1) {
          if (j !== i) playerOtherLaneBuff[j] += 2;
        }
      }
    }
    for (const c of loc.enemyCards) {
      if (SNAP_CARDS[c.cardId]?.abilityKind === 'other_lanes') {
        for (let j = 0; j < 3; j += 1) {
          if (j !== i) enemyOtherLaneBuff[j] += 2;
        }
      }
    }
  }

  const evalSide = (
    loc: LocationState,
    side: 'player' | 'enemy',
    otherLaneBonus: number,
  ): { total: number; cardEvals: CardPowerEval[] } => {
    const own = side === 'player' ? loc.playerCards : loc.enemyCards;
    const foe = side === 'player' ? loc.enemyCards : loc.playerCards;

    const hasShield = own.some((c) => SNAP_CARDS[c.cardId]?.abilityKind === 'shield_guard');
    const foeDrainCount = foe.filter((c) => SNAP_CARDS[c.cardId]?.abilityKind === 'enemy_drain').length;
    const foeHasHeavy = foe.some((c) => getCardPower(c.cardId, c.level) >= 6);

    const cardEvals: CardPowerEval[] = [];
    let sum = 0;

    for (const placed of own) {
      const def = SNAP_CARDS[placed.cardId];
      if (!def) continue;
      const base = getCardPower(placed.cardId, placed.level);
      let bonus = 0;

      // 1. Card Abilities
      switch (def.abilityKind) {
        case 'ally_boost':
          bonus += Math.max(0, own.length - 1) * 2;
          break;
        case 'linalg_synergy':
          if (own.some((o) => o.instanceId !== placed.instanceId && SNAP_CARDS[o.cardId]?.discipline === 'linalg')) {
            bonus += 3;
          }
          break;
        case 'analysis_synergy':
          if (own.some((o) => o.instanceId !== placed.instanceId && SNAP_CARDS[o.cardId]?.discipline === 'analysis')) {
            bonus += 3;
          }
          break;
        case 'math_double':
          if (placed.mathBoosted) {
            bonus += base;
          }
          break;
        case 'solo_titan':
          if (own.length === 1) {
            bonus += 5;
          }
          break;
        case 'streak_scale':
          bonus += (side === 'player' ? state.mathSolvedTotal : Math.max(1, state.round - 1)) * 2;
          break;
        case 'counter_heavy':
          if (foeHasHeavy) {
            bonus += 5;
          }
          break;
        default:
          break;
      }

      // 2. Location Rules
      if (loc.def.effect === 'boost_linalg' && def.discipline === 'linalg') bonus += 3;
      if (loc.def.effect === 'boost_analysis' && def.discipline === 'analysis') bonus += 3;
      if (loc.def.effect === 'heavy_bonus' && def.cost >= 3) bonus += 3;
      if (loc.def.effect === 'all_plus_two') bonus += 2;
      if (loc.def.effect === 'math_bonus' && placed.mathBoosted) bonus += 2;

      const effectivePower = Math.max(0, base + bonus);
      cardEvals.push({
        instanceId: placed.instanceId,
        cardId: placed.cardId,
        basePower: base,
        effectivePower,
        bonus,
      });
      sum += effectivePower;
    }

    // Location aggregate bonuses
    if (loc.def.effect === 'swarm_bonus' && own.length >= 3) sum += 6;
    if (loc.def.effect === 'solo_bonus' && own.length === 1) sum += 5;
    sum += otherLaneBonus;

    // Enemy drain (blocked if protected by Kernel/Epsilon shield!)
    if (!hasShield && foeDrainCount > 0) {
      sum = Math.max(0, sum - foeDrainCount * 3);
    }

    if (loc.def.effect === 'double_total') {
      sum *= 2;
    }

    return { total: sum, cardEvals };
  };

  return [0, 1, 2].map((i) => {
    const loc = state.locations[i];
    const p = evalSide(loc, 'player', playerOtherLaneBuff[i]);
    const e = evalSide(loc, 'enemy', enemyOtherLaneBuff[i]);
    const leader: LocationScoreEval['leader'] =
      p.total > e.total ? 'player' : e.total > p.total ? 'enemy' : 'tie';
    return {
      playerPower: p.total,
      enemyPower: e.total,
      playerCardEvals: p.cardEvals,
      enemyCardEvals: e.cardEvals,
      leader,
    };
  }) as [LocationScoreEval, LocationScoreEval, LocationScoreEval];
}

/**
 * Phase 1 -> Phase 2: Resolves the round's math challenge and grants tactical energy!
 * Solving correctly gives full round energy (+1 bonus energy on 2+ streak!) and enables mathBoosted cards.
 */
export function resolveMathTurn(state: SnapMatchState, solved: boolean): SnapMatchState {
  if (state.phase !== 'math') return state;
  const baseEnergy = Math.min(6, state.round + 1); // Round 1..5 -> 2, 3, 4, 5, 6 energy
  const nextStreak = solved ? state.mathStreak + 1 : 0;
  const streakBonus = solved && nextStreak >= 2 ? 1 : 0;
  const grantedEnergy = solved ? baseEnergy + streakBonus : Math.max(1, baseEnergy - 1);

  return {
    ...state,
    phase: 'play',
    energy: grantedEnergy,
    maxEnergy: grantedEnergy,
    mathAttemptedTotal: state.mathAttemptedTotal + 1,
    mathSolvedTotal: state.mathSolvedTotal + (solved ? 1 : 0),
    mathStreak: nextStreak,
    maxStreak: Math.max(state.maxStreak, nextStreak),
    roundMathSolved: solved,
  };
}

/**
 * Plays a card from the player's hand onto one of the 3 locations (up to 4 cards per location).
 */
export function playPlayerCardToLocation(
  state: SnapMatchState,
  handIndex: number,
  locationIndex: 0 | 1 | 2,
  cardLevel: number,
): SnapMatchState {
  if (state.phase !== 'play') return state;
  const cardId = state.playerHand[handIndex];
  const def = SNAP_CARDS[cardId];
  if (!def) return state;
  if (state.energy < def.cost) return state;
  if (state.locations[locationIndex].playerCards.length >= 4) return state;

  const nextLocations = state.locations.map((loc, idx) => {
    if (idx !== locationIndex) return loc;
    return {
      ...loc,
      playerCards: [
        ...loc.playerCards,
        {
          instanceId: state.nextInstanceId,
          cardId,
          level: cardLevel,
          owner: 'player' as const,
          playedRound: state.round,
          mathBoosted: state.roundMathSolved,
        },
      ],
    };
  }) as [LocationState, LocationState, LocationState];

  const nextHand = state.playerHand.filter((_, i) => i !== handIndex);
  return {
    ...state,
    energy: state.energy - def.cost,
    cardsPlayedCount: state.cardsPlayedCount + 1,
    nextInstanceId: state.nextInstanceId + 1,
    locations: nextLocations,
    playerHand: nextHand,
  };
}

/**
 * Applies a remote 1v1 opponent's card play onto a specific location.
 */
export function applyEnemyCardToLocation(
  state: SnapMatchState,
  cardId: string,
  locationIndex: 0 | 1 | 2,
  cardLevel: number,
  mathBoosted: boolean,
): SnapMatchState {
  if (!SNAP_CARDS[cardId]) return state;
  if (state.locations[locationIndex].enemyCards.length >= 4) return state;

  const nextLocations = state.locations.map((loc, idx) => {
    if (idx !== locationIndex) return loc;
    return {
      ...loc,
      enemyCards: [
        ...loc.enemyCards,
        {
          instanceId: state.nextInstanceId,
          cardId,
          level: cardLevel,
          owner: 'enemy' as const,
          playedRound: state.round,
          mathBoosted,
        },
      ],
    };
  }) as [LocationState, LocationState, LocationState];

  return {
    ...state,
    nextInstanceId: state.nextInstanceId + 1,
    locations: nextLocations,
  };
}

/**
 * Smart AI opponent turn: spends round energy picking locations that match synergies & contest lanes!
 */
function runAiTurn(state: SnapMatchState, aiLevel: number, rng: () => number): SnapMatchState {
  let next = state;
  let aiEnergy = Math.min(5, state.round + 1);
  const drawPool = [...next.enemyDrawPile];
  let playedThisTurn = 0;

  while (aiEnergy > 0 && playedThisTurn < 2 && drawPool.length > 0) {
    const playableIdx = drawPool.findIndex((id) => (SNAP_CARDS[id]?.cost ?? 99) <= aiEnergy);
    if (playableIdx < 0) break;

    const cardId = drawPool.splice(playableIdx, 1)[0];
    const def = SNAP_CARDS[cardId];
    if (!def) break;

    // Pick best location for this card
    const scores = evaluateLocationScores(next);
    let bestLoc: 0 | 1 | 2 = 0;
    let bestWeight = -999;

    ([0, 1, 2] as const).forEach((locIdx) => {
      const loc = next.locations[locIdx];
      if (loc.enemyCards.length >= 4) return;
      let weight = rng() * 2;
      if (loc.def.effect === 'boost_linalg' && def.discipline === 'linalg') weight += 4;
      if (loc.def.effect === 'boost_analysis' && def.discipline === 'analysis') weight += 4;
      if (loc.def.effect === 'double_total') weight += 3;
      if (loc.def.effect === 'solo_bonus' && loc.enemyCards.length === 0) weight += 3.5;
      // Contest close lanes!
      const gap = scores[locIdx].playerPower - scores[locIdx].enemyPower;
      if (gap >= 0 && gap <= 8) weight += 3.5;
      if (weight > bestWeight) {
        bestWeight = weight;
        bestLoc = locIdx;
      }
    });

    if (next.locations[bestLoc].enemyCards.length < 4) {
      next = applyEnemyCardToLocation(next, cardId, bestLoc, aiLevel, rng() < 0.7);
      aiEnergy -= def.cost;
      playedThisTurn += 1;
    } else {
      break;
    }
  }

  return {
    ...next,
    enemyDrawPile: drawPool.length > 2 ? drawPool : [...drawPool, ...AI_DECK_POOL],
  };
}

/**
 * Ends the current turn: runs AI (in solo mode), draws back up to 4 cards,
 * and either advances to the next round's math phase or crowns the winner after Round 5!
 */
export function endSnapTurn(
  state: SnapMatchState,
  options: { isLivePvp: boolean; aiLevel?: number; rng?: () => number },
): SnapMatchState {
  if (state.phase !== 'play') return state;
  const rng = options.rng ?? Math.random;
  let next = options.isLivePvp ? state : runAiTurn(state, options.aiLevel ?? 1, rng);

  // Check if Round 5 just completed -> Final Winner Calculation!
  if (next.round >= next.maxRounds) {
    const evals = evaluateLocationScores(next);
    const pWins = evals.filter((e) => e.leader === 'player').length;
    const eWins = evals.filter((e) => e.leader === 'enemy').length;
    const pTotal = evals.reduce((a, e) => a + e.playerPower, 0);
    const eTotal = evals.reduce((a, e) => a + e.enemyPower, 0);

    let winner: 'player' | 'enemy' | 'draw' = 'draw';
    if (pWins > eWins) winner = 'player';
    else if (eWins > pWins) winner = 'enemy';
    else if (pTotal > eTotal) winner = 'player';
    else if (eTotal > pTotal) winner = 'enemy';

    return {
      ...next,
      phase: 'finished',
      winner,
    };
  }

  // Draw cards back up to 4 (reshuffling played IDs if draw pile runs low)
  const drawPile = [...next.playerDrawPile];
  const hand = [...next.playerHand];
  while (hand.length < 4 && drawPile.length > 0) {
    const card = drawPile.shift();
    if (card) hand.push(card);
  }

  return {
    ...next,
    round: next.round + 1,
    phase: 'math',
    energy: 0,
    roundMathSolved: false,
    playerHand: hand,
    playerDrawPile: drawPile,
  };
}

export function toggleDoubleStakes(state: SnapMatchState): SnapMatchState {
  if (state.doubled || state.phase === 'finished') return state;
  return { ...state, doubled: true };
}
