import type { MathTask, TaskTier, TaskTopic } from '../math/taskGenerator';
import {
  SNAP_CARDS,
  getCardCombatStats,
  type CardKeyword,
} from './snapCards';

export type LaneIndex = 0 | 1 | 2;
export type BattlePhase = 'choose_tier' | 'math' | 'play' | 'finished';

export interface LaneUnitState {
  instanceId: number;
  cardId: string;
  level: number;
  owner: 'player' | 'enemy';
  atk: number;
  hp: number;
  maxHp: number;
  hasShield: boolean;
  keywords: CardKeyword[];
  overdriven: boolean;
}

export interface LaneSlotState {
  index: LaneIndex;
  name: 'Links' | 'Mitte' | 'Rechts';
  playerUnit: LaneUnitState | null;
  enemyUnit: LaneUnitState | null;
}

export interface MathAttemptRecord {
  id: string;
  round: number;
  tier: TaskTier;
  topic: TaskTopic;
  diagnosticTag: string;
  prompt: string;
  formulaLatex: string;
  solved: boolean;
  explanationText: string;
  solutionSteps: string[];
}

export interface LaneCombatEvent {
  lane: LaneIndex;
  kind: 'unit_clash' | 'tower_hit' | 'shield_break' | 'breakthrough' | 'unit_destroyed';
  actor: 'player' | 'enemy';
  amount: number;
  label: string;
}

export interface LaneMatchState {
  round: number;
  phase: BattlePhase;
  selectedTier: TaskTier | null;
  playerTowerHp: number;
  enemyTowerHp: number;
  maxTowerHp: number;
  energy: number;
  maxEnergy: number;
  overdriveTokens: number;
  mathSolvedTotal: number;
  mathAttemptedTotal: number;
  mathStreak: number;
  maxStreak: number;
  cardsPlayedCount: number;
  nextInstanceId: number;
  lanes: [LaneSlotState, LaneSlotState, LaneSlotState];
  playerHand: string[];
  playerDrawPile: string[];
  enemyDrawPile: string[];
  mathLog: MathAttemptRecord[];
  lastCombatEvents: LaneCombatEvent[];
  winner: 'player' | 'enemy' | null;
}

const LANE_NAMES: ['Links', 'Mitte', 'Rechts'] = ['Links', 'Mitte', 'Rechts'];

const AI_DECK_POOL = [
  'matrix_blade',
  'limit_comet',
  'kernel_shield',
  'epsilon_dome',
  'basis_twin',
  'tangent_lance',
  'det_hammer',
  'chain_spark',
  'series_nova',
  'rank_titan',
  'ivt_piercer',
];

function shuffleDeterministic<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function cloneLanes(lanes: [LaneSlotState, LaneSlotState, LaneSlotState]): [LaneSlotState, LaneSlotState, LaneSlotState] {
  return lanes.map((l) => ({
    ...l,
    playerUnit: l.playerUnit ? { ...l.playerUnit, keywords: [...l.playerUnit.keywords] } : null,
    enemyUnit: l.enemyUnit ? { ...l.enemyUnit, keywords: [...l.enemyUnit.keywords] } : null,
  })) as [LaneSlotState, LaneSlotState, LaneSlotState];
}

export function createLaneMatch(
  playerDeck: string[],
  rng: () => number = Math.random,
): LaneMatchState {
  const shuffledPlayer = shuffleDeterministic(playerDeck, rng);
  const shuffledEnemy = shuffleDeterministic(AI_DECK_POOL, rng);

  return {
    round: 1,
    phase: 'choose_tier',
    selectedTier: null,
    playerTowerHp: 20,
    enemyTowerHp: 20,
    maxTowerHp: 20,
    energy: 0,
    maxEnergy: 0,
    overdriveTokens: 0,
    mathSolvedTotal: 0,
    mathAttemptedTotal: 0,
    mathStreak: 0,
    maxStreak: 0,
    cardsPlayedCount: 0,
    nextInstanceId: 1,
    lanes: [
      { index: 0, name: LANE_NAMES[0], playerUnit: null, enemyUnit: null },
      { index: 1, name: LANE_NAMES[1], playerUnit: null, enemyUnit: null },
      { index: 2, name: LANE_NAMES[2], playerUnit: null, enemyUnit: null },
    ],
    playerHand: shuffledPlayer.slice(0, 4),
    playerDrawPile: shuffledPlayer.slice(4),
    enemyDrawPile: shuffledEnemy,
    mathLog: [],
    lastCombatEvents: [],
    winner: null,
  };
}

/**
 * Step 1: Player picks 'concept' (+2 Energy) or 'exam' (+4 Energy + 1 Overdrive).
 */
export function selectMathTier(state: LaneMatchState, tier: TaskTier): LaneMatchState {
  if (state.phase !== 'choose_tier') return state;
  return {
    ...state,
    phase: 'math',
    selectedTier: tier,
  };
}

/**
 * Step 2: Resolves the round's math challenge without timer stress.
 * - Concept solved: +2 Energy
 * - Exam solved: +4 Energy + 1 Overdrive-Token
 * - Wrong answer: +1 base Energy (match never stalls!) + saves diagnosticTag in mathLog
 */
export function resolveMathChallenge(
  state: LaneMatchState,
  task: MathTask,
  solved: boolean,
): LaneMatchState {
  if (state.phase !== 'math') return state;
  const tier: TaskTier = state.selectedTier ?? task.tier ?? 'concept';
  const gainedEnergy = solved ? (tier === 'exam' ? 4 : 2) : 1;
  const gainedOverdrive = solved && tier === 'exam' ? 1 : 0;
  const nextStreak = solved ? state.mathStreak + 1 : 0;

  // Carry over up to 2 unspent energy + newly earned energy (capped at 8)
  const nextEnergy = Math.min(8, Math.min(2, state.energy) + gainedEnergy);

  const record: MathAttemptRecord = {
    id: `${task.id}_r${state.round}`,
    round: state.round,
    tier,
    topic: task.topic,
    diagnosticTag: task.diagnosticTag ?? task.topicBadge,
    prompt: task.prompt,
    formulaLatex: task.formulaLatex,
    solved,
    explanationText: task.explanationText,
    solutionSteps: task.solutionSteps && task.solutionSteps.length > 0
      ? task.solutionSteps
      : [task.explanationLatex],
  };

  return {
    ...state,
    phase: 'play',
    energy: nextEnergy,
    maxEnergy: nextEnergy,
    overdriveTokens: Math.min(3, state.overdriveTokens + gainedOverdrive),
    mathAttemptedTotal: state.mathAttemptedTotal + 1,
    mathSolvedTotal: state.mathSolvedTotal + (solved ? 1 : 0),
    mathStreak: nextStreak,
    maxStreak: Math.max(state.maxStreak, nextStreak),
    mathLog: [...state.mathLog, record],
  };
}

function applyCardEffectInternal(
  state: LaneMatchState,
  owner: 'player' | 'enemy',
  cardId: string,
  cardLevel: number,
  laneIdx: LaneIndex,
): { lanes: [LaneSlotState, LaneSlotState, LaneSlotState]; playerTowerHp: number; enemyTowerHp: number; nextInstanceId: number; applied: boolean } {
  const def = SNAP_CARDS[cardId];
  if (!def) {
    return {
      lanes: state.lanes,
      playerTowerHp: state.playerTowerHp,
      enemyTowerHp: state.enemyTowerHp,
      nextInstanceId: state.nextInstanceId,
      applied: false,
    };
  }

  const lanes = cloneLanes(state.lanes);
  let playerTowerHp = state.playerTowerHp;
  let enemyTowerHp = state.enemyTowerHp;
  let nextInstanceId = state.nextInstanceId;
  const stats = getCardCombatStats(cardId, cardLevel);
  const lane = lanes[laneIdx];

  if (def.type === 'unit') {
    const occupied = owner === 'player' ? lane.playerUnit : lane.enemyUnit;
    if (occupied) {
      return { lanes: state.lanes, playerTowerHp, enemyTowerHp, nextInstanceId, applied: false };
    }

    const newUnit: LaneUnitState = {
      instanceId: nextInstanceId++,
      cardId,
      level: cardLevel,
      owner,
      atk: stats.atk,
      hp: stats.hp,
      maxHp: stats.hp,
      hasShield: def.keywords.includes('Schild'),
      keywords: [...def.keywords],
      overdriven: false,
    };

    if (owner === 'player') {
      lane.playerUnit = newUnit;
    } else {
      lane.enemyUnit = newUnit;
    }

    // Trigger Flanken-Buff (+1/+1 to adjacent friendly units!)
    if (def.keywords.includes('Flanken-Buff')) {
      for (const adj of [laneIdx - 1, laneIdx + 1]) {
        if (adj >= 0 && adj <= 2) {
          const ally = owner === 'player' ? lanes[adj].playerUnit : lanes[adj].enemyUnit;
          if (ally) {
            ally.atk += 1;
            ally.hp += 1;
            ally.maxHp += 1;
          }
        }
      }
    }

    return { lanes, playerTowerHp, enemyTowerHp, nextInstanceId, applied: true };
  }

  // SPELLS
  const foeUnit = owner === 'player' ? lane.enemyUnit : lane.playerUnit;
  const ownUnit = owner === 'player' ? lane.playerUnit : lane.enemyUnit;

  switch (def.spellKind) {
    case 'damage_lane': {
      if (foeUnit) {
        if (foeUnit.hasShield) {
          foeUnit.hasShield = false;
        } else {
          foeUnit.hp -= stats.atk;
          if (foeUnit.hp <= 0) {
            if (owner === 'player') lane.enemyUnit = null;
            else lane.playerUnit = null;
          }
        }
      } else {
        if (owner === 'player') enemyTowerHp = Math.max(0, enemyTowerHp - stats.atk);
        else playerTowerHp = Math.max(0, playerTowerHp - stats.atk);
      }
      return { lanes, playerTowerHp, enemyTowerHp, nextInstanceId, applied: true };
    }
    case 'aoe_enemy': {
      for (const l of lanes) {
        const target = owner === 'player' ? l.enemyUnit : l.playerUnit;
        if (!target) continue;
        if (target.hasShield) {
          target.hasShield = false;
        } else {
          target.hp -= stats.atk;
          if (target.hp <= 0) {
            if (owner === 'player') l.enemyUnit = null;
            else l.playerUnit = null;
          }
        }
      }
      return { lanes, playerTowerHp, enemyTowerHp, nextInstanceId, applied: true };
    }
    case 'debuff_enemy': {
      if (!foeUnit) {
        return { lanes: state.lanes, playerTowerHp, enemyTowerHp, nextInstanceId, applied: false };
      }
      foeUnit.atk = Math.max(1, foeUnit.atk - 2);
      if (foeUnit.hasShield) {
        foeUnit.hasShield = false;
      } else {
        foeUnit.hp -= 2;
        if (foeUnit.hp <= 0) {
          if (owner === 'player') lane.enemyUnit = null;
          else lane.playerUnit = null;
        }
      }
      return { lanes, playerTowerHp, enemyTowerHp, nextInstanceId, applied: true };
    }
    case 'shield_ally': {
      if (!ownUnit) {
        return { lanes: state.lanes, playerTowerHp, enemyTowerHp, nextInstanceId, applied: false };
      }
      ownUnit.hasShield = true;
      ownUnit.atk += 1;
      ownUnit.hp += 2;
      ownUnit.maxHp += 2;
      if (!ownUnit.keywords.includes('Schild')) ownUnit.keywords.push('Schild');
      return { lanes, playerTowerHp, enemyTowerHp, nextInstanceId, applied: true };
    }
    case 'buff_ally': {
      if (!ownUnit) {
        return { lanes: state.lanes, playerTowerHp, enemyTowerHp, nextInstanceId, applied: false };
      }
      ownUnit.atk += stats.atk;
      ownUnit.hp += 2;
      ownUnit.maxHp += 2;
      if (!ownUnit.keywords.includes('Durchbruch')) ownUnit.keywords.push('Durchbruch');
      return { lanes, playerTowerHp, enemyTowerHp, nextInstanceId, applied: true };
    }
    default:
      return { lanes: state.lanes, playerTowerHp, enemyTowerHp, nextInstanceId, applied: false };
  }
}

export function canPlayCardOnLane(
  state: LaneMatchState,
  cardId: string,
  laneIdx: LaneIndex,
): boolean {
  const def = SNAP_CARDS[cardId];
  if (!def || state.phase !== 'play' || state.energy < def.cost) return false;
  const lane = state.lanes[laneIdx];
  if (def.type === 'unit') return lane.playerUnit === null;
  if (def.spellKind === 'shield_ally' || def.spellKind === 'buff_ally') {
    return lane.playerUnit !== null;
  }
  if (def.spellKind === 'debuff_enemy') {
    return lane.enemyUnit !== null;
  }
  return true; // damage_lane & aoe_enemy can always be cast!
}

export function playPlayerCardOnLane(
  state: LaneMatchState,
  handIndex: number,
  laneIdx: LaneIndex,
  cardLevel: number,
): LaneMatchState {
  if (state.phase !== 'play') return state;
  const cardId = state.playerHand[handIndex];
  const def = SNAP_CARDS[cardId];
  if (!def || !canPlayCardOnLane(state, cardId, laneIdx)) return state;

  const res = applyCardEffectInternal(state, 'player', cardId, cardLevel, laneIdx);
  if (!res.applied) return state;

  const nextHand = state.playerHand.filter((_, i) => i !== handIndex);
  const winner = res.enemyTowerHp <= 0 ? 'player' : null;

  return {
    ...state,
    energy: state.energy - def.cost,
    cardsPlayedCount: state.cardsPlayedCount + 1,
    nextInstanceId: res.nextInstanceId,
    lanes: res.lanes,
    playerTowerHp: res.playerTowerHp,
    enemyTowerHp: res.enemyTowerHp,
    playerHand: nextHand,
    phase: winner ? 'finished' : state.phase,
    winner,
  };
}

/**
 * Spends 1 Overdrive-Token to supercharge a friendly unit on a lane (+2 ATK, Schild, Durchbruch!).
 */
export function applyOverdriveToLane(
  state: LaneMatchState,
  laneIdx: LaneIndex,
): LaneMatchState {
  if (state.phase !== 'play' || state.overdriveTokens <= 0) return state;
  const unit = state.lanes[laneIdx].playerUnit;
  if (!unit) return state;

  const lanes = cloneLanes(state.lanes);
  const target = lanes[laneIdx].playerUnit!;
  target.atk += 2;
  target.hasShield = true;
  target.overdriven = true;
  if (!target.keywords.includes('Schild')) target.keywords.push('Schild');
  if (!target.keywords.includes('Durchbruch')) target.keywords.push('Durchbruch');

  return {
    ...state,
    overdriveTokens: state.overdriveTokens - 1,
    lanes,
  };
}

/**
 * Applies a remote 1v1 opponent play onto a lane (supports optional overdrive flag).
 */
export function applyRemoteEnemyAction(
  state: LaneMatchState,
  cardId: string,
  laneIdx: LaneIndex,
  cardLevel: number,
  overdriven = false,
): LaneMatchState {
  const res = applyCardEffectInternal(state, 'enemy', cardId, cardLevel, laneIdx);
  if (!res.applied) return state;
  if (overdriven && res.lanes[laneIdx].enemyUnit) {
    const u = res.lanes[laneIdx].enemyUnit!;
    u.atk += 2;
    u.hasShield = true;
    u.overdriven = true;
    if (!u.keywords.includes('Schild')) u.keywords.push('Schild');
    if (!u.keywords.includes('Durchbruch')) u.keywords.push('Durchbruch');
  }
  const winner = res.playerTowerHp <= 0 ? 'enemy' : state.winner;
  return {
    ...state,
    nextInstanceId: res.nextInstanceId,
    lanes: res.lanes,
    playerTowerHp: res.playerTowerHp,
    enemyTowerHp: res.enemyTowerHp,
    phase: winner ? 'finished' : state.phase,
    winner,
  };
}

/**
 * Smart Tactical AI:
 * 1. Blocks uncontested threatening player units with highest ATK.
 * 2. Uses direct damage spells on dangerous player units.
 * 3. Deploys attackers onto open lanes to pressure player tower!
 */
function runSmartAiTurn(state: LaneMatchState, aiLevel: number, rng: () => number): LaneMatchState {
  let next = state;
  let aiEnergy = Math.min(6, state.round + 1);
  const drawPool = [...next.enemyDrawPile];
  let plays = 0;

  while (aiEnergy > 0 && plays < 2 && drawPool.length > 0) {
    const idx = drawPool.findIndex((id) => (SNAP_CARDS[id]?.cost ?? 99) <= aiEnergy);
    if (idx < 0) break;

    const cardId = drawPool.splice(idx, 1)[0];
    const def = SNAP_CARDS[cardId];
    if (!def) break;

    let chosenLane: LaneIndex | null = null;

    if (def.type === 'unit') {
      // Priority 1: Block an unblocked player unit (highest ATK first)
      const threatLanes = ([0, 1, 2] as LaneIndex[])
        .filter((i) => next.lanes[i].enemyUnit === null && next.lanes[i].playerUnit !== null)
        .sort((a, b) => (next.lanes[b].playerUnit?.atk ?? 0) - (next.lanes[a].playerUnit?.atk ?? 0));

      if (threatLanes.length > 0) {
        chosenLane = threatLanes[0];
      } else {
        // Priority 2: Deploy onto an open lane
        const emptyLanes = ([0, 1, 2] as LaneIndex[]).filter((i) => next.lanes[i].enemyUnit === null);
        if (emptyLanes.length > 0) {
          chosenLane = emptyLanes[Math.floor(rng() * emptyLanes.length)];
        }
      }
    } else if (def.spellKind === 'damage_lane' || def.spellKind === 'aoe_enemy') {
      const targetLane = ([0, 1, 2] as LaneIndex[])
        .filter((i) => next.lanes[i].playerUnit !== null)
        .sort((a, b) => (next.lanes[b].playerUnit?.atk ?? 0) - (next.lanes[a].playerUnit?.atk ?? 0))[0];
      chosenLane = targetLane ?? (Math.floor(rng() * 3) as LaneIndex);
    }

    if (chosenLane !== null) {
      const res = applyCardEffectInternal(next, 'enemy', cardId, aiLevel, chosenLane);
      if (res.applied) {
        next = {
          ...next,
          lanes: res.lanes,
          playerTowerHp: res.playerTowerHp,
          enemyTowerHp: res.enemyTowerHp,
          nextInstanceId: res.nextInstanceId,
        };
        aiEnergy -= def.cost;
        plays += 1;
      }
    } else {
      break;
    }
  }

  return {
    ...next,
    enemyDrawPile: drawPool.length > 2 ? drawPool : [...drawPool, ...shuffleDeterministic(AI_DECK_POOL, rng)],
  };
}

/**
 * Step 3: Resolves Combat strictly Left (0) -> Center (1) -> Right (2)!
 * - Supports Erstschlag, Schild, Durchbruch, unit-vs-unit clashes, and direct tower attacks.
 * - Surviving units stay on their lanes for the next round!
 */
export function resolveCombatRound(
  state: LaneMatchState,
  options: { isLivePvp: boolean; aiLevel?: number; rng?: () => number },
): LaneMatchState {
  if (state.phase !== 'play') return state;
  const rng = options.rng ?? Math.random;

  const prepared = options.isLivePvp ? state : runSmartAiTurn(state, options.aiLevel ?? 1, rng);
  const lanes = cloneLanes(prepared.lanes);
  let playerTowerHp = prepared.playerTowerHp;
  let enemyTowerHp = prepared.enemyTowerHp;
  const events: LaneCombatEvent[] = [];

  const applyHit = (
    attacker: LaneUnitState,
    defender: LaneUnitState,
    laneIdx: LaneIndex,
  ): { excess: number; defenderDied: boolean } => {
    if (defender.hasShield) {
      defender.hasShield = false;
      events.push({
        lane: laneIdx,
        kind: 'shield_break',
        actor: attacker.owner,
        amount: 0,
        label: 'Schild gebrochen!',
      });
      return { excess: 0, defenderDied: false };
    }
    const prevHp = defender.hp;
    defender.hp -= attacker.atk;
    const excess = Math.max(0, attacker.atk - prevHp);
    events.push({
      lane: laneIdx,
      kind: 'unit_clash',
      actor: attacker.owner,
      amount: attacker.atk,
      label: `-${attacker.atk}`,
    });
    return { excess, defenderDied: defender.hp <= 0 };
  };

  for (const laneIdx of [0, 1, 2] as LaneIndex[]) {
    if (playerTowerHp <= 0 || enemyTowerHp <= 0) break;

    const lane = lanes[laneIdx];
    const pUnit = lane.playerUnit;
    const eUnit = lane.enemyUnit;

    if (pUnit && !eUnit) {
      // Open lane -> Player unit hits Enemy Tower directly!
      enemyTowerHp = Math.max(0, enemyTowerHp - pUnit.atk);
      events.push({
        lane: laneIdx,
        kind: 'tower_hit',
        actor: 'player',
        amount: pUnit.atk,
        label: `Turm -${pUnit.atk}`,
      });
    } else if (!pUnit && eUnit) {
      // Open lane -> Enemy unit hits Player Tower directly!
      playerTowerHp = Math.max(0, playerTowerHp - eUnit.atk);
      events.push({
        lane: laneIdx,
        kind: 'tower_hit',
        actor: 'enemy',
        amount: eUnit.atk,
        label: `Turm -${eUnit.atk}`,
      });
    } else if (pUnit && eUnit) {
      const pFirst = pUnit.keywords.includes('Erstschlag');
      const eFirst = eUnit.keywords.includes('Erstschlag');

      let pExcess = 0;
      let eExcess = 0;

      if (pFirst && !eFirst) {
        const resP = applyHit(pUnit, eUnit, laneIdx);
        pExcess = resP.excess;
        if (!resP.defenderDied) {
          const resE = applyHit(eUnit, pUnit, laneIdx);
          eExcess = resE.excess;
        }
      } else if (eFirst && !pFirst) {
        const resE = applyHit(eUnit, pUnit, laneIdx);
        eExcess = resE.excess;
        if (!resE.defenderDied) {
          const resP = applyHit(pUnit, eUnit, laneIdx);
          pExcess = resP.excess;
        }
      } else {
        // Simultaneous clash!
        const resP = applyHit(pUnit, eUnit, laneIdx);
        const resE = applyHit(eUnit, pUnit, laneIdx);
        pExcess = resP.excess;
        eExcess = resE.excess;
      }

      // Durchbruch: excess damage (or at least 1 piercing) hits enemy tower!
      if (pUnit.keywords.includes('Durchbruch') && pExcess > 0) {
        enemyTowerHp = Math.max(0, enemyTowerHp - pExcess);
        events.push({
          lane: laneIdx,
          kind: 'breakthrough',
          actor: 'player',
          amount: pExcess,
          label: `Durchbruch -${pExcess}`,
        });
      }
      if (eUnit.keywords.includes('Durchbruch') && eExcess > 0) {
        playerTowerHp = Math.max(0, playerTowerHp - eExcess);
        events.push({
          lane: laneIdx,
          kind: 'breakthrough',
          actor: 'enemy',
          amount: eExcess,
          label: `Durchbruch -${eExcess}`,
        });
      }

      if (pUnit.hp <= 0) {
        lane.playerUnit = null;
        events.push({ lane: laneIdx, kind: 'unit_destroyed', actor: 'enemy', amount: 0, label: 'KO' });
      }
      if (eUnit.hp <= 0) {
        lane.enemyUnit = null;
        events.push({ lane: laneIdx, kind: 'unit_destroyed', actor: 'player', amount: 0, label: 'KO' });
      }
    }
  }

  let winner: 'player' | 'enemy' | null = null;
  if (enemyTowerHp <= 0) winner = 'player';
  else if (playerTowerHp <= 0) winner = 'enemy';

  if (winner) {
    return {
      ...prepared,
      lanes,
      playerTowerHp,
      enemyTowerHp,
      lastCombatEvents: events,
      phase: 'finished',
      winner,
    };
  }

  // Draw cards back up to 4 (cycle deck seamlessly so long tactical matches never run dry!)
  let drawPile = [...prepared.playerDrawPile];
  const hand = [...prepared.playerHand];
  while (hand.length < 4) {
    if (drawPile.length === 0) {
      // Reshuffle a fresh copy of non-hand cards
      const pool = Object.keys(SNAP_CARDS).filter((id) => !hand.includes(id));
      drawPile = shuffleDeterministic(pool.slice(0, 8), rng);
    }
    const nextCard = drawPile.shift();
    if (nextCard) hand.push(nextCard);
    else break;
  }

  return {
    ...prepared,
    round: prepared.round + 1,
    phase: 'choose_tier',
    selectedTier: null,
    lanes,
    playerTowerHp,
    enemyTowerHp,
    playerHand: hand,
    playerDrawPile: drawPile,
    lastCombatEvents: events,
  };
}
