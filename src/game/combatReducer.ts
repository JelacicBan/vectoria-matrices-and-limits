import { BOSSES, BOSS_ORDER } from '../data/bosses';
import { CARDS, REWARD_POOL_BY_ARCHETYPE, STARTER_DECKS } from '../data/cards';
import {
  ANALYSIS_FUNCTIONS,
  checkEpsilonDeltaWard,
  checkExtrema,
  checkIVT,
  checkMonotonicity,
  computeDeltaForEpsilon,
  evaluateChainRule,
  evaluateConvergentSequence,
  geometricSeries,
  getAnalysisFunctionById,
  ratioTest,
  tangentLineAt,
} from '../math/analysis';
import {
  IDENTITY_MAT,
  checkEigenvectorAlignment,
  clampMatrixForArena,
  commutatorNorm,
  determinant,
  eigenvalues2x2,
  fmtNum,
  formatMatrixLatex,
  formatVecLatex,
  frobeniusNorm,
  gramSchmidt2D,
  inverse,
  isSingular,
  isSymmetric,
  linearCombination,
  matAdd,
  matMul,
  matVec,
  matrixRank,
  normalize,
  nullity,
  rotationMatrix,
  roundClean,
  scalingMatrix,
  shearMatrix,
  singularProjectionMatrix,
  trace,
  transpose,
  vecNorm,
  type Mat2,
  type Vec2,
} from '../math/linalg';
import type {
  CardInstance,
  CombatStats,
  DeckArchetype,
  Difficulty,
  Discipline,
  EigenChallengeState,
  FloatingFX,
  GameState,
  ProofEntry,
} from './types';

let uidSeq = 1;
function nextUid(prefix = 'id'): string {
  uidSeq += 1;
  return `${prefix}_${uidSeq}`;
}

function shuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function drawCards(
  drawPile: CardInstance[],
  discardPile: CardInstance[],
  hand: CardInstance[],
  count: number,
): { drawPile: CardInstance[]; discardPile: CardInstance[]; hand: CardInstance[] } {
  let dPile = [...drawPile];
  let disc = [...discardPile];
  const nextHand = [...hand];

  for (let i = 0; i < count; i += 1) {
    if (nextHand.length >= 7) break;
    if (dPile.length === 0) {
      if (disc.length === 0) break;
      dPile = shuffle(disc);
      disc = [];
    }
    const top = dPile.shift();
    if (top) nextHand.push(top);
  }

  return { drawPile: dPile, discardPile: disc, hand: nextHand };
}

function emptyStats(): CombatStats {
  return {
    cardsPlayed: 0,
    theoremsTriggered: 0,
    fizzles: 0,
    crits: 0,
    damageDealt: 0,
    damageBlocked: 0,
    conceptsTriggered: {},
  };
}

function bumpConcept(stats: CombatStats, topicLabel: string): CombatStats {
  return {
    ...stats,
    conceptsTriggered: {
      ...stats.conceptsTriggered,
      [topicLabel]: (stats.conceptsTriggered[topicLabel] ?? 0) + 1,
    },
  };
}

function createCombatStateForBoss(
  archetype: DeckArchetype,
  difficulty: Difficulty,
  bossIndex: number,
  masterDeck: string[],
  stats: CombatStats,
  sandboxMode: boolean,
  existingHp?: number,
): GameState {
  const bossOrder = [...BOSS_ORDER];
  const bossId = bossOrder[bossIndex] ?? BOSS_ORDER[0];
  const boss = BOSSES[bossId];

  const playerMaxHp = difficulty === 'chill' ? 85 : 70;
  const maxEnergy = difficulty === 'chill' ? 4 : 3;
  const bossMaxHp = difficulty === 'chill' ? boss.baseHp : boss.hardHp;
  const playerHp = existingHp !== undefined ? Math.min(playerMaxHp, existingHp + 18) : playerMaxHp;

  const instances: CardInstance[] = shuffle(
    masterDeck.map((defId) => ({ uid: nextUid('card'), defId })),
  );

  const { drawPile, discardPile, hand } = drawCards(instances, [], [], 5);

  const initialStage: Discipline =
    boss.discipline === 'analysis'
      ? 'analysis'
      : boss.discipline === 'linalg'
        ? 'linalg'
        : archetype === 'series_architect'
          ? 'analysis'
          : 'linalg';

  const initialBossPhase: Discipline = boss.intents[0]?.phase ?? initialStage;

  // Start x0 at an interesting non-extremum point so players can steer or differentiate
  const initialX0 = boss.functionId === 'quartic_well' ? -0.9 : -0.6;

  return {
    screen: 'battle',
    archetype,
    difficulty,
    sandboxMode,
    infiniteEnergy: sandboxMode,
    bossIndex,
    bossOrder,
    masterDeck: [...masterDeck],
    rewardChoices: [],
    turn: 1,
    playerHp,
    playerMaxHp,
    playerShield: 0,
    energy: maxEnergy,
    maxEnergy,
    bossHp: bossMaxHp,
    bossMaxHp,
    bossShield: 0,
    bossIntentIndex: 0,
    bossPhase: initialBossPhase,
    drawPile,
    hand,
    discardPile,
    cardsPlayedThisTurn: 0,
    streak: 0,
    activeStageView: initialStage,
    linalg: {
      matrix: IDENTITY_MAT,
      prevMatrix: IDENTITY_MAT,
      activeVector: [1.3, 0.35],
      debuffVector: null,
      lastMatrixPlayed: null,
      singularLock: false,
      matrixChainCount: 0,
    },
    analysis: {
      functionId: boss.functionId,
      x0: initialX0,
      prevX0: initialX0,
      derivativeBuff: 0,
      chainRuleActive: false,
      analysisCardsPlayedThisTurn: 0,
      epsilonWard: null,
      divergenceStacks: 0,
      monotoneHistory: [],
      monotoneActive: false,
      limitSurgeN: 0,
      partialSumCharge: 0,
      seriesBars: [],
      seriesLimit: null,
      lastIVTRoot: null,
      tangentFlashAt: null,
    },
    eigenChallenge: null,
    proofLog: [
      {
        id: nextUid('proof'),
        turn: 1,
        cardName: boss.name,
        discipline: initialBossPhase,
        outcome: 'success',
        summary: `Encounter initialized: ${boss.title}`,
        linesLatex: [
          `A_{\\mathrm{boss}} = ${formatMatrixLatex(boss.bossMatrix, 1)},\\quad ${getAnalysisFunctionById(boss.functionId).latex}`,
        ],
      },
    ],
    toast: {
      id: nextUid('toast'),
      title: sandboxMode ? 'SANDBOX LAB ACTIVE' : boss.name,
      detail: sandboxMode
        ? 'Test any LinAlg 1 & Analysis 1 combo freely on the Live Math Stage.'
        : boss.flavor,
      tone: initialStage === 'linalg' ? 'cyan' : 'amber',
    },
    fxQueue: [],
    shakeKind: 'none',
    shakeNonce: 0,
    hitstopNonce: 0,
    stats,
  };
}

export function createInitialGameState(): GameState {
  const base = createCombatStateForBoss(
    'spectral_vanguard',
    'chill',
    0,
    STARTER_DECKS.spectral_vanguard.cards,
    emptyStats(),
    false,
  );
  return {
    ...base,
    screen: 'title',
  };
}

// ── Eigenvalue Challenge Generator ────────────────────────────────

const CLEAN_EIGEN_MATRICES: readonly Mat2[] = [
  [
    [2, 1],
    [1, 2],
  ], // tr=4, det=3 -> λ = 3, 1
  [
    [4, 1],
    [0, 2],
  ], // tr=6, det=8 -> λ = 4, 2
  [
    [3, 2],
    [1, 2],
  ], // tr=5, det=4 -> λ = 4, 1
  [
    [5, -2],
    [2, 1],
  ], // tr=6, det=9 -> λ = 3, 3
  [
    [3, 1],
    [1, 3],
  ], // tr=6, det=8 -> λ = 4, 2
  [
    [1, 2],
    [2, 1],
  ], // tr=2, det=-3 -> λ = 3, -1
];

function buildEigenChallenge(cardUid: string, turn: number): EigenChallengeState {
  const mat = CLEAN_EIGEN_MATRICES[turn % CLEAN_EIGEN_MATRICES.length];
  const tr = roundClean(trace(mat), 1);
  const det = roundClean(determinant(mat), 1);
  const eig = eigenvalues2x2(mat);
  const uniqueCorrect = Array.from(new Set(eig.eigenvalues.map((v) => roundClean(v, 1))));
  const trueVal = uniqueCorrect[0] ?? 2;

  // Build 2 plausible distractor eigenvalues not in uniqueCorrect
  const distractors: number[] = [];
  for (const cand of [trueVal + 2, trueVal - 2, -trueVal, trueVal + 1, 0, 5]) {
    if (!uniqueCorrect.includes(cand) && !distractors.includes(cand)) {
      distractors.push(cand);
    }
    if (distractors.length === 2) break;
  }

  const options = shuffle([trueVal, ...distractors]);
  const trSign = tr >= 0 ? `- ${fmtNum(tr)}` : `+ ${fmtNum(Math.abs(tr))}`;
  const detSign = det >= 0 ? `+ ${fmtNum(det)}` : `- ${fmtNum(Math.abs(det))}`;

  return {
    cardUid,
    matrix: mat,
    trace: tr,
    det,
    polyLatex: `\\det(A - \\lambda I) = \\lambda^2 ${trSign}\\lambda ${detSign} = 0`,
    options,
    correctValues: uniqueCorrect,
  };
}

// ── Damage Application Helper ─────────────────────────────────────

function applyDamageToBoss(
  bossHp: number,
  bossShield: number,
  rawDamage: number,
  pierceShield = false,
): { bossHp: number; bossShield: number; actualHpDamage: number; shieldBlocked: number } {
  const dmg = Math.max(0, Math.round(rawDamage));
  if (pierceShield) {
    return {
      bossHp: Math.max(0, bossHp - dmg),
      bossShield,
      actualHpDamage: dmg,
      shieldBlocked: 0,
    };
  }
  const shieldBlocked = Math.min(bossShield, dmg);
  const remaining = dmg - shieldBlocked;
  return {
    bossHp: Math.max(0, bossHp - remaining),
    bossShield: bossShield - shieldBlocked,
    actualHpDamage: remaining,
    shieldBlocked,
  };
}

// ── Actions ───────────────────────────────────────────────────────

export type GameAction =
  | { type: 'START_RUN'; archetype: DeckArchetype; difficulty: Difficulty; sandboxMode?: boolean }
  | { type: 'RETURN_TITLE' }
  | { type: 'PLAY_CARD'; cardUid: string }
  | { type: 'RESOLVE_EIGEN_CHALLENGE'; selectedLambda: number }
  | { type: 'END_TURN' }
  | { type: 'PICK_REWARD'; cardDefId: string | null }
  | { type: 'SET_STAGE_VIEW'; view: Discipline }
  | { type: 'CLEAR_FX'; id: string }
  | { type: 'TOGGLE_SANDBOX' }
  | { type: 'SANDBOX_TOGGLE_INF_ENERGY' }
  | { type: 'SANDBOX_ADD_CARD'; cardDefId: string }
  | { type: 'SANDBOX_SET_X0'; x0: number }
  | { type: 'SANDBOX_SET_FUNCTION'; functionId: string }
  | { type: 'SANDBOX_TRIGGER_HAZARD'; hazard: 'singular' | 'divergence' | 'skew' | 'reset_arena' };

export function combatReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'RETURN_TITLE': {
      return {
        ...createInitialGameState(),
        archetype: state.archetype,
        difficulty: state.difficulty,
      };
    }

    case 'START_RUN': {
      const deck = [...STARTER_DECKS[action.archetype].cards];
      return createCombatStateForBoss(
        action.archetype,
        action.difficulty,
        0,
        deck,
        emptyStats(),
        Boolean(action.sandboxMode),
      );
    }

    case 'SET_STAGE_VIEW': {
      return {
        ...state,
        activeStageView: action.view,
      };
    }

    case 'CLEAR_FX': {
      return {
        ...state,
        fxQueue: state.fxQueue.filter((fx) => fx.id !== action.id),
      };
    }

    case 'TOGGLE_SANDBOX': {
      const nextSandbox = !state.sandboxMode;
      return {
        ...state,
        sandboxMode: nextSandbox,
        infiniteEnergy: nextSandbox,
        energy: nextSandbox ? state.maxEnergy : state.energy,
        toast: {
          id: nextUid('toast'),
          title: nextSandbox ? 'SANDBOX ENABLED' : 'SANDBOX DISABLED',
          detail: nextSandbox
            ? 'Infinite energy active. Inject any card or hazard from the Sandbox Lab bar.'
            : 'Returned to standard combat rules.',
          tone: 'cyan',
        },
      };
    }

    case 'SANDBOX_TOGGLE_INF_ENERGY': {
      return {
        ...state,
        infiniteEnergy: !state.infiniteEnergy,
        energy: !state.infiniteEnergy ? state.maxEnergy : state.energy,
      };
    }

    case 'SANDBOX_ADD_CARD': {
      if (!CARDS[action.cardDefId]) return state;
      const newCard: CardInstance = { uid: nextUid('sbx'), defId: action.cardDefId };
      const trimmedHand = state.hand.length >= 7 ? state.hand.slice(1) : state.hand;
      return {
        ...state,
        hand: [...trimmedHand, newCard],
        activeStageView: CARDS[action.cardDefId].discipline,
      };
    }

    case 'SANDBOX_SET_X0': {
      return {
        ...state,
        activeStageView: 'analysis',
        analysis: {
          ...state.analysis,
          prevX0: state.analysis.x0,
          x0: roundClean(action.x0, 2),
        },
      };
    }

    case 'SANDBOX_SET_FUNCTION': {
      const fn = ANALYSIS_FUNCTIONS.find((f) => f.id === action.functionId);
      if (!fn) return state;
      return {
        ...state,
        activeStageView: 'analysis',
        analysis: {
          ...state.analysis,
          functionId: fn.id,
          x0: 0.4,
          prevX0: 0.4,
          lastIVTRoot: null,
        },
      };
    }

    case 'SANDBOX_TRIGGER_HAZARD': {
      if (action.hazard === 'singular') {
        const P = singularProjectionMatrix(32);
        return {
          ...state,
          activeStageView: 'linalg',
          linalg: {
            ...state.linalg,
            prevMatrix: state.linalg.matrix,
            matrix: P,
            singularLock: true,
          },
          toast: {
            id: nextUid('toast'),
            title: 'SINGULAR LOCK INJECTED',
            detail: 'det(A) = 0! Try playing Inverse A⁻¹ (fizzle) or Rank Restoration.',
            tone: 'crimson',
          },
          shakeKind: 'fizzle',
          shakeNonce: state.shakeNonce + 1,
        };
      }
      if (action.hazard === 'divergence') {
        return {
          ...state,
          activeStageView: 'analysis',
          analysis: {
            ...state.analysis,
            divergenceStacks: state.analysis.divergenceStacks + 2,
          },
          toast: {
            id: nextUid('toast'),
            title: 'DIVERGENCE WARNING +2',
            detail: 'Counter with Ratio / Root Test to convert stacks into damage!',
            tone: 'crimson',
          },
        };
      }
      if (action.hazard === 'skew') {
        return {
          ...state,
          activeStageView: 'linalg',
          linalg: {
            ...state.linalg,
            debuffVector: [1.5, 1.7],
          },
          toast: {
            id: nextUid('toast'),
            title: 'SKEW VECTOR INJECTED',
            detail: 'Cleanse with Gram-Schmidt for orthogonal Shield conversion!',
            tone: 'crimson',
          },
        };
      }
      return {
        ...state,
        linalg: {
          ...state.linalg,
          prevMatrix: state.linalg.matrix,
          matrix: IDENTITY_MAT,
          activeVector: [1.3, 0.35],
          debuffVector: null,
          singularLock: false,
          lastMatrixPlayed: null,
          matrixChainCount: 0,
        },
        analysis: {
          ...state.analysis,
          x0: -0.6,
          prevX0: -0.6,
          divergenceStacks: 0,
          epsilonWard: null,
          derivativeBuff: 0,
          chainRuleActive: false,
          seriesBars: [],
          seriesLimit: null,
        },
        toast: {
          id: nextUid('toast'),
          title: 'ARENA RESET',
          detail: 'Matrix restored to I₂ and Analysis stage cleared.',
          tone: 'emerald',
        },
      };
    }

    case 'PLAY_CARD': {
      if (state.screen !== 'battle' || state.eigenChallenge) return state;

      const cardIdx = state.hand.findIndex((c) => c.uid === action.cardUid);
      if (cardIdx === -1) return state;
      const cardInst = state.hand[cardIdx];
      const def = CARDS[cardInst.defId];
      if (!def) return state;

      const hasEnoughEnergy = (state.sandboxMode && state.infiniteEnergy) || state.energy >= def.cost;
      if (!hasEnoughEnergy) {
        return {
          ...state,
          toast: {
            id: nextUid('toast'),
            title: 'INSUFFICIENT ENERGY',
            detail: `${def.name} requires ${def.cost} Energy.`,
            tone: 'crimson',
          },
          shakeKind: 'fizzle',
          shakeNonce: state.shakeNonce + 1,
        };
      }

      // Remove played card from hand -> discard
      const nextHand = state.hand.filter((c) => c.uid !== cardInst.uid);
      const nextDiscard = [...state.discardPile, cardInst];
      const nextEnergy =
        state.sandboxMode && state.infiniteEnergy ? state.maxEnergy : state.energy - def.cost;

      // Special interactive modal for Characteristic Polynomial Check
      if (def.id === 'char_poly_check') {
        const challenge = buildEigenChallenge(cardInst.uid, state.turn + state.stats.cardsPlayed);
        return {
          ...state,
          energy: nextEnergy,
          hand: nextHand,
          discardPile: nextDiscard,
          activeStageView: 'linalg',
          eigenChallenge: challenge,
          stats: bumpConcept(
            { ...state.stats, cardsPlayed: state.stats.cardsPlayed + 1 },
            def.topicLabel,
          ),
        };
      }

      return resolveStandardCard(state, def, nextHand, nextDiscard, nextEnergy);
    }

    case 'RESOLVE_EIGEN_CHALLENGE': {
      const ch = state.eigenChallenge;
      if (!ch) return state;
      const correct = ch.correctValues.some((v) => Math.abs(v - action.selectedLambda) < 1e-4);

      const boss = BOSSES[state.bossOrder[state.bossIndex]] ?? BOSSES.singular_determinant;
      let nextBossHp = state.bossHp;
      let nextBossShield = state.bossShield;
      let nextEnergy = state.energy;
      let nextStreak = state.streak;
      let nextStats = { ...state.stats };
      const fx: FloatingFX[] = [];

      let proof: ProofEntry;
      let toastTitle: string;
      let toastDetail: string;
      let toastTone: 'emerald' | 'crimson';
      let shakeKind: GameState['shakeKind'] = 'none';
      let hitstopNonce = state.hitstopNonce;

      if (correct) {
        const dmg = 20;
        const hit = applyDamageToBoss(nextBossHp, nextBossShield, dmg, false);
        nextBossHp = hit.bossHp;
        nextBossShield = hit.bossShield;
        nextEnergy = Math.min(state.maxEnergy + 2, state.energy + 2);
        nextStreak += 1;
        nextStats = {
          ...nextStats,
          theoremsTriggered: nextStats.theoremsTriggered + 1,
          crits: nextStats.crits + 1,
          damageDealt: nextStats.damageDealt + dmg,
        };
        hitstopNonce += 1;
        shakeKind = 'heavy';
        toastTitle = `EIGENVALUE VERIFIED · λ = ${fmtNum(action.selectedLambda)}`;
        toastDetail = `Char. polynomial satisfied! +2 Energy & ${dmg} CRIT DMG!`;
        toastTone = 'emerald';
        fx.push(
          { id: nextUid('fx'), text: `-${dmg} CRIT`, subtext: `λ = ${fmtNum(action.selectedLambda)}`, tone: 'emerald', target: 'boss', isCrit: true },
          { id: nextUid('fx'), text: '+2 ENERGY', tone: 'cyan', target: 'player' },
        );
        proof = {
          id: nextUid('proof'),
          turn: state.turn,
          cardName: 'Char. Polynomial',
          discipline: 'linalg',
          outcome: 'crit',
          summary: `Correct eigenvalue λ = ${fmtNum(action.selectedLambda)} verified (+2 Energy, 20 CRIT).`,
          linesLatex: [
            `A = ${formatMatrixLatex(ch.matrix, 1)},\\quad \\mathrm{tr}(A) = ${fmtNum(ch.trace)},\\; \\det(A) = ${fmtNum(ch.det)}`,
            `${ch.polyLatex} \\implies \\lambda \\in \\{${ch.correctValues.map((v) => fmtNum(v)).join(', ')}\\}`,
          ],
        };
      } else {
        nextStreak = 0;
        nextStats = { ...nextStats, fizzles: nextStats.fizzles + 1 };
        shakeKind = 'fizzle';
        toastTitle = `EIGENVALUE MISMATCH · λ ≠ ${fmtNum(action.selectedLambda)}`;
        toastDetail = `True roots: λ ∈ {${ch.correctValues.map((v) => fmtNum(v)).join(', ')}}. Proof fizzled!`;
        toastTone = 'crimson';
        fx.push({
          id: nextUid('fx'),
          text: 'FIZZLE',
          subtext: `λ ∈ {${ch.correctValues.map((v) => fmtNum(v)).join(', ')}}`,
          tone: 'crimson',
          target: 'stage',
        });
        proof = {
          id: nextUid('proof'),
          turn: state.turn,
          cardName: 'Char. Polynomial',
          discipline: 'linalg',
          outcome: 'fizzle',
          summary: `Selected λ = ${fmtNum(action.selectedLambda)} does not satisfy det(A - λI) = 0.`,
          linesLatex: [
            `${ch.polyLatex}`,
            `\\text{Vieta: } \\lambda_1 + \\lambda_2 = ${fmtNum(ch.trace)},\\; \\lambda_1\\lambda_2 = ${fmtNum(ch.det)} \\implies \\lambda \\in \\{${ch.correctValues.map((v) => fmtNum(v)).join(', ')}\\}`,
          ],
        };
      }

      const updated: GameState = {
        ...state,
        eigenChallenge: null,
        bossHp: nextBossHp,
        bossShield: nextBossShield,
        energy: nextEnergy,
        streak: nextStreak,
        cardsPlayedThisTurn: state.cardsPlayedThisTurn + 1,
        proofLog: [proof, ...state.proofLog].slice(0, 30),
        toast: { id: nextUid('toast'), title: toastTitle, detail: toastDetail, tone: toastTone },
        fxQueue: [...state.fxQueue, ...fx],
        shakeKind,
        shakeNonce: state.shakeNonce + 1,
        hitstopNonce,
        stats: nextStats,
      };

      return checkBossDefeated(updated, boss.name);
    }

    case 'END_TURN': {
      if (state.screen !== 'battle' || state.eigenChallenge) return state;
      return resolveEndTurn(state);
    }

    case 'PICK_REWARD': {
      if (state.screen !== 'reward') return state;
      const nextDeck = action.cardDefId ? [...state.masterDeck, action.cardDefId] : [...state.masterDeck];
      const nextBossIndex = state.bossIndex + 1;
      if (nextBossIndex >= state.bossOrder.length) {
        return { ...state, screen: 'victory', masterDeck: nextDeck };
      }
      return createCombatStateForBoss(
        state.archetype,
        state.difficulty,
        nextBossIndex,
        nextDeck,
        state.stats,
        state.sandboxMode,
        state.playerHp,
      );
    }

    default:
      return state;
  }
}

// ── Standard Card Resolution ──────────────────────────────────────

function resolveStandardCard(
  state: GameState,
  def: (typeof CARDS)[string],
  nextHand: CardInstance[],
  nextDiscard: CardInstance[],
  nextEnergy: number,
): GameState {
  const bossId = state.bossOrder[state.bossIndex] ?? 'singular_determinant';
  const boss = BOSSES[bossId] ?? BOSSES.singular_determinant;

  let drawPile = [...state.drawPile];
  let discardPile = [...nextDiscard];
  let hand = [...nextHand];

  let bossHp = state.bossHp;
  let bossShield = state.bossShield;
  let playerShield = state.playerShield;
  let streak = state.streak;

  let linalg = { ...state.linalg };
  let analysis = { ...state.analysis };
  let stats = bumpConcept(
    { ...state.stats, cardsPlayed: state.stats.cardsPlayed + 1 },
    def.topicLabel,
  );

  // Track monotone sequence across played cards
  const nextMonoHistory = [...analysis.monotoneHistory, def.sequenceValue].slice(-5);
  const monoCheck = checkMonotonicity(nextMonoHistory);
  analysis.monotoneHistory = monoCheck.isMonotone ? nextMonoHistory : [def.sequenceValue];

  const fx: FloatingFX[] = [];
  let proofLines: string[] = [];
  let proofSummary = '';
  let proofOutcome: ProofEntry['outcome'] = 'success';
  let toastTitle = def.name.toUpperCase();
  let toastDetail = '';
  let toastTone: 'cyan' | 'amber' | 'crimson' | 'emerald' =
    def.discipline === 'linalg' ? 'cyan' : 'amber';
  let shakeKind: GameState['shakeKind'] = 'none';
  let shakeNonce = state.shakeNonce;
  let hitstopNonce = state.hitstopNonce;

  // Analysis modifiers
  const isAnalysisAttack =
    def.discipline === 'analysis' && (def.kind === 'attack' || def.id === 'differentiate');
  const chainMult = def.discipline === 'analysis' && analysis.chainRuleActive && def.id !== 'chain_rule' ? 2 : 1;
  const diffBuff = isAnalysisAttack && def.id !== 'differentiate' ? analysis.derivativeBuff : 0;

  if (def.discipline === 'analysis' && def.id !== 'chain_rule' && analysis.chainRuleActive) {
    analysis.chainRuleActive = false;
  }
  if (diffBuff > 0) {
    analysis.derivativeBuff = 0;
  }

  const fn = getAnalysisFunctionById(analysis.functionId);

  const dealHit = (dmg: number, opts?: { pierce?: boolean; crit?: boolean; subtext?: string; tone?: FloatingFX['tone'] }) => {
    const finalDmg = Math.max(0, Math.round(dmg));
    const hit = applyDamageToBoss(bossHp, bossShield, finalDmg, Boolean(opts?.pierce));
    bossHp = hit.bossHp;
    bossShield = hit.bossShield;
    stats = { ...stats, damageDealt: stats.damageDealt + finalDmg };
    if (opts?.crit) {
      stats = { ...stats, crits: stats.crits + 1, theoremsTriggered: stats.theoremsTriggered + 1 };
      streak += 1;
      shakeKind = 'heavy';
      shakeNonce += 1;
      hitstopNonce += 1;
    }
    fx.push({
      id: nextUid('fx'),
      text: opts?.crit ? `-${finalDmg} CRIT!` : `-${finalDmg}`,
      subtext: opts?.subtext,
      tone: opts?.tone ?? (def.discipline === 'linalg' ? 'cyan' : 'amber'),
      target: 'boss',
      isCrit: opts?.crit,
    });
    return finalDmg;
  };

  const gainShield = (amount: number, subtext?: string) => {
    const amt = Math.max(0, Math.round(amount));
    playerShield += amt;
    fx.push({
      id: nextUid('fx'),
      text: `+${amt} SHD`,
      subtext,
      tone: 'emerald',
      target: 'player',
    });
    return amt;
  };

  // ── CARD EFFECTS ─────────────────────────────────────────────────

  switch (def.id) {
    // ── LINALG 1 ───────────────────────────────────────────────────
    case 'linear_combination': {
      const targetAxis: Vec2 = [1, 0.7];
      const nextVec = linearCombination(0.8, linalg.activeVector, 0.9, targetAxis);
      const capped: Vec2 = vecNorm(nextVec) > 2.6 ? [nextVec[0] * (2.6 / vecNorm(nextVec)), nextVec[1] * (2.6 / vecNorm(nextVec))] : nextVec;
      const dmg = Math.round(7 + 3 * vecNorm(capped));
      linalg = { ...linalg, activeVector: capped };
      dealHit(dmg, { subtext: `‖v‖ = ${fmtNum(vecNorm(capped))}` });
      toastDetail = `Synthesized v = ${fmtNum(capped[0])}, ${fmtNum(capped[1])} → ${dmg} DMG.`;
      proofSummary = `Linear combination increased vector norm to ${fmtNum(vecNorm(capped))} for ${dmg} DMG.`;
      proofLines = [
        `v' = 0.8\\,${formatVecLatex(state.linalg.activeVector)} + 0.9\\,${formatVecLatex(targetAxis)} = ${formatVecLatex(capped)}`,
        `\\|v'\\|_2 = ${fmtNum(vecNorm(capped))} \\implies \\mathrm{DMG} = ${dmg}`,
      ];
      break;
    }

    case 'basis_change': {
      const bossEig = eigenvalues2x2(boss.bossMatrix);
      const targetEigVec = bossEig.eigenvectors[0] ?? ([1, 0] as Vec2);
      const alignedVec: Vec2 = [roundClean(targetEigVec[0] * 1.8, 2), roundClean(targetEigVec[1] * 1.8, 2)];
      linalg = { ...linalg, activeVector: alignedVec };
      const drawn = drawCards(drawPile, discardPile, hand, 1);
      drawPile = drawn.drawPile;
      discardPile = drawn.discardPile;
      hand = drawn.hand;
      stats = { ...stats, theoremsTriggered: stats.theoremsTriggered + 1 };
      toastTone = 'emerald';
      toastDetail = `Aligned v onto boss eigenvector (λ = ${fmtNum(bossEig.eigenvalues[0] ?? 1)}). Drew 1 card!`;
      proofOutcome = 'shield';
      proofSummary = 'Basis change aligned v directly with the dominant eigenvector ray — ready for Eigen-Strike!';
      proofLines = [
        `A_{\\mathrm{boss}} v = \\lambda v,\\quad \\lambda_1 = ${fmtNum(bossEig.eigenvalues[0] ?? 1)}`,
        `v \\leftarrow ${formatVecLatex(alignedVec)} \\in E_{\\lambda_1}`,
      ];
      fx.push({ id: nextUid('fx'), text: 'EIGEN ALIGN', subtext: '+1 CARD', tone: 'emerald', target: 'stage' });
      break;
    }

    case 'subspace_shield': {
      const rk = matrixRank(linalg.matrix, 1e-2);
      const nul = nullity(linalg.matrix, 1e-2);
      const shd = nul > 0 ? 7 + 14 * nul : 7 + 5 * rk;
      gainShield(shd, nul > 0 ? `dim ker=${nul}` : `rg(A)=${rk}`);
      toastTone = 'emerald';
      toastDetail = nul > 0 ? `Non-trivial kernel (dim ker = ${nul}) converted into +${shd} Shield!` : `Full-rank span (rg = ${rk}) granted +${shd} Shield.`;
      proofOutcome = 'shield';
      proofSummary = `Rank-Nullity Theorem: dim ker(A) + rg(A) = ${nul} + ${rk} = 2 → +${shd} Shield.`;
      proofLines = [
        `\\mathrm{rg}(A) = ${rk},\\quad \\dim\\ker(A) = ${nul}`,
        `\\dim\\ker(A) + \\mathrm{rg}(A) = ${nul} + ${rk} = 2 \\implies +${shd}\\;\\mathrm{Shield}`,
      ];
      break;
    }

    case 'gram_schmidt': {
      const v2: Vec2 = linalg.debuffVector ?? [1.1, 1.3];
      const gs = gramSchmidt2D(linalg.activeVector, v2);
      const hadDebuff = Boolean(linalg.debuffVector);
      const shd = Math.round(10 + gs.residualNorm * (hadDebuff ? 4.5 : 2.5));
      linalg = {
        ...linalg,
        activeVector: [roundClean(gs.u1[0] * 1.6, 2), roundClean(gs.u1[1] * 1.6, 2)],
        debuffVector: null,
      };
      gainShield(shd, hadDebuff ? 'SKEW CLEANSED' : 'ORTHOGONAL');
      if (hadDebuff) {
        stats = { ...stats, theoremsTriggered: stats.theoremsTriggered + 1 };
        streak += 1;
      }
      toastTone = 'emerald';
      toastDetail = hadDebuff
        ? `Gram-Schmidt cleansed Skew debuff! Residual ‖w₂‖=${fmtNum(gs.residualNorm)} → +${shd} Shield!`
        : `Orthonormalized basis u₁ ⊥ u₂ → +${shd} Shield.`;
      proofOutcome = hadDebuff ? 'counter' : 'shield';
      proofSummary = `Gram-Schmidt orthogonalized v₂ against u₁, yielding residual ‖w₂‖ = ${fmtNum(gs.residualNorm)}.`;
      proofLines = [
        `w_2 = v_2 - \\langle v_2, u_1 \\rangle u_1 = ${formatVecLatex(gs.orthogonalResidual)}`,
        `\\langle u_1, u_2 \\rangle = 0,\\quad \\|w_2\\|_2 = ${fmtNum(gs.residualNorm)} \\implies +${shd}\\;\\mathrm{Shield}`,
      ];
      break;
    }

    case 'shear_matrix': {
      const S = shearMatrix(1.0);
      const nextMat = clampMatrixForArena(matMul(S, linalg.matrix));
      const detBefore = determinant(linalg.matrix);
      const detAfter = determinant(nextMat);
      const dmg = Math.round(4 * frobeniusNorm(nextMat));
      linalg = {
        ...linalg,
        prevMatrix: linalg.matrix,
        matrix: nextMat,
        activeVector: matVec(S, linalg.activeVector),
        lastMatrixPlayed: { name: 'Shear S', matrix: S },
        matrixChainCount: linalg.matrixChainCount + 1,
      };
      dealHit(dmg, { subtext: `‖A‖_F=${fmtNum(frobeniusNorm(nextMat))}` });
      toastDetail = `Applied Shear S (det preserved: ${fmtNum(detAfter)}) → ${dmg} DMG.`;
      proofSummary = `Shear transformation preserves determinant area while increasing Frobenius norm.`;
      proofLines = [
        `A' = S \\cdot A = ${formatMatrixLatex(S, 1)} \\cdot ${formatMatrixLatex(state.linalg.matrix)} = ${formatMatrixLatex(nextMat)}`,
        `\\det(S) = 1 \\implies \\det(A') = ${fmtNum(detAfter)} \\;(\\text{prev: } ${fmtNum(detBefore)})`,
      ];
      break;
    }

    case 'rotation_matrix': {
      const R = rotationMatrix(45);
      const nextMat = clampMatrixForArena(matMul(R, linalg.matrix));
      const nextVec = matVec(R, linalg.activeVector);
      linalg = {
        ...linalg,
        prevMatrix: linalg.matrix,
        matrix: nextMat,
        activeVector: [roundClean(nextVec[0], 2), roundClean(nextVec[1], 2)],
        lastMatrixPlayed: { name: 'Rot R₄₅', matrix: R },
        matrixChainCount: linalg.matrixChainCount + 1,
      };
      dealHit(6, { subtext: 'SO(2) · 45°' });
      gainShield(5, 'ISOMETRY');
      toastDetail = `Rotated space by 45° (det = 1, orthogonal isometry): 6 DMG + 5 Shield.`;
      proofSummary = `Orthogonal rotation R₄₅ preserves vector length and determinant area.`;
      proofLines = [
        `R_{45^\\circ}^T R_{45^\\circ} = I_2,\\quad \\det(R_{45^\\circ}) = 1`,
        `v' = R_{45^\\circ} v = ${formatVecLatex(linalg.activeVector)}`,
      ];
      break;
    }

    case 'scaling_matrix': {
      const D = scalingMatrix(1.6, 1.3);
      const nextMat = clampMatrixForArena(matMul(D, linalg.matrix));
      const detAfter = determinant(nextMat);
      const dmg = Math.round(5 * frobeniusNorm(nextMat));
      linalg = {
        ...linalg,
        prevMatrix: linalg.matrix,
        matrix: nextMat,
        lastMatrixPlayed: { name: 'Scale D', matrix: D },
        matrixChainCount: linalg.matrixChainCount + 1,
      };
      dealHit(dmg, { subtext: `|det|=${fmtNum(Math.abs(detAfter))}` });
      toastDetail = `Scaled arena matrix (|det(A)| now ${fmtNum(Math.abs(detAfter))}) → ${dmg} DMG!`;
      proofSummary = `Diagonal scaling multiplied determinant area by det(D) = 2.08.`;
      proofLines = [
        `\\det(D \\cdot A) = \\det(D)\\det(A) = 2.08 \\cdot ${fmtNum(determinant(state.linalg.matrix))} = ${fmtNum(detAfter)}`,
        `\\|A'\\|_F = ${fmtNum(frobeniusNorm(nextMat))} \\implies \\mathrm{DMG} = ${dmg}`,
      ];
      break;
    }

    case 'matrix_product': {
      const B: Mat2 = [
        [1.2, 0.8],
        [-0.3, 1.1],
      ];
      const prevPlayed = linalg.lastMatrixPlayed;
      const nextMat = clampMatrixForArena(matMul(B, linalg.matrix));
      const comm = prevPlayed ? commutatorNorm(B, prevPlayed.matrix) : 0;
      const nonCommBonus = prevPlayed && comm > 0.15 ? 10 : 0;
      const dmg = Math.round(9 + 3 * frobeniusNorm(nextMat) + nonCommBonus);

      linalg = {
        ...linalg,
        prevMatrix: linalg.matrix,
        matrix: nextMat,
        lastMatrixPlayed: { name: 'Prod B', matrix: B },
        matrixChainCount: linalg.matrixChainCount + 1,
      };
      dealHit(dmg, {
        crit: nonCommBonus > 0,
        subtext: nonCommBonus > 0 ? 'B·A ≠ A·B!' : 'MATRIX MUL',
        tone: nonCommBonus > 0 ? 'emerald' : 'cyan',
      });
      toastTone = nonCommBonus > 0 ? 'emerald' : 'cyan';
      toastDetail =
        nonCommBonus > 0
          ? `Non-Commutative Chain (${prevPlayed!.name} → B): ‖BA - AB‖ = ${fmtNum(comm)} → +10 BONUS (${dmg} DMG)!`
          : `Left-multiplied Arena Matrix → ${dmg} DMG. Chain after another matrix for Non-Commutative bonus!`;
      proofOutcome = nonCommBonus > 0 ? 'crit' : 'success';
      proofSummary =
        nonCommBonus > 0
          ? `Chained matrix multiplication proved non-commutativity (‖[B,A]‖ = ${fmtNum(comm)}) for ${dmg} DMG!`
          : `Computed product B · A on live stage.`;
      proofLines = [
        `A' = B \\cdot A = ${formatMatrixLatex(nextMat)}`,
        nonCommBonus > 0
          ? `\\|B \\cdot M - M \\cdot B\\|_F = ${fmtNum(comm)} > 0 \\implies \\text{Non-Commutative Crit!}`
          : `\\det(B \\cdot A) = \\det(B)\\det(A) = ${fmtNum(determinant(nextMat))}`,
      ];
      break;
    }

    case 'transpose_matrix': {
      const AT = transpose(linalg.matrix);
      const sym = isSymmetric(linalg.matrix, 0.08);
      linalg = {
        ...linalg,
        prevMatrix: linalg.matrix,
        matrix: AT,
        debuffVector: null,
        lastMatrixPlayed: { name: 'Aᵀ', matrix: AT },
      };
      gainShield(9, sym ? 'SYMMETRIC' : 'MIRRORED');
      if (sym) {
        dealHit(14, { crit: true, subtext: 'Aᵀ = A!', tone: 'emerald' });
        toastTone = 'emerald';
        toastDetail = `Aᵀ = A (Symmetric Matrix → guaranteed real eigenvalues!): 14 CRIT DMG + 9 Shield!`;
        proofOutcome = 'crit';
        proofSummary = `Spectral Theorem bonus: Symmetric matrix Aᵀ = A triggered 14 bonus DMG + 9 Shield.`;
        proofLines = [
          `A^T = ${formatMatrixLatex(AT)} = A`,
          `A = A^T \\implies \\text{All eigenvalues } \\lambda \\in \\mathbb{R} \\;(+14\\text{ CRIT DMG})`,
        ];
      } else {
        toastDetail = `Transposed A ↦ Aᵀ and reflected debuffs into +9 Shield.`;
        proofOutcome = 'shield';
        proofSummary = `Transpose preserved determinant det(Aᵀ) = det(A) = ${fmtNum(determinant(AT))}.`;
        proofLines = [
          `A^T = ${formatMatrixLatex(AT)},\\quad \\det(A^T) = \\det(A) = ${fmtNum(determinant(AT))}`,
        ];
      }
      break;
    }

    case 'inverse_matrix': {
      const det = determinant(linalg.matrix);
      const inv = inverse(linalg.matrix, 1e-2);
      if (!inv) {
        // Dramatic FIZZLE!
        stats = { ...stats, fizzles: stats.fizzles + 1 };
        streak = 0;
        shakeKind = 'fizzle';
        shakeNonce += 1;
        toastTone = 'crimson';
        toastTitle = 'SINGULAR FIZZLE · det(A) = 0';
        toastDetail = 'A is NOT invertible! Restore full rank before calling A⁻¹.';
        proofOutcome = 'fizzle';
        proofSummary = 'Inverse failed: det(A) = ad - bc = 0 means A is singular and has no inverse.';
        proofLines = [
          `A = ${formatMatrixLatex(linalg.matrix)}`,
          `\\det(A) = ad - bc = ${fmtNum(det)} = 0 \\implies A^{-1} \\text{ existiert nicht!}`,
        ];
        fx.push({
          id: nextUid('fx'),
          text: 'FIZZLE!',
          subtext: 'det(A) = 0',
          tone: 'crimson',
          target: 'stage',
        });
      } else {
        const clampedInv = clampMatrixForArena(inv);
        linalg = {
          ...linalg,
          prevMatrix: linalg.matrix,
          matrix: clampedInv,
          debuffVector: null,
          lastMatrixPlayed: { name: 'A⁻¹', matrix: clampedInv },
        };
        dealHit(16, { subtext: `det=${fmtNum(det)}≠0` });
        gainShield(8, 'INVERTED');
        stats = { ...stats, theoremsTriggered: stats.theoremsTriggered + 1 };
        toastTone = 'emerald';
        toastDetail = `det(A) = ${fmtNum(det)} ≠ 0 → Inverted A cleanly! 16 DMG + 8 Shield.`;
        proofOutcome = 'counter';
        proofSummary = `Matrix inverted using adjugate formula (det(A) = ${fmtNum(det)} ≠ 0).`;
        proofLines = [
          `\\det(A) = ${fmtNum(det)} \\neq 0 \\implies A \\in GL_2(\\mathbb{R})`,
          `A^{-1} = \\frac{1}{${fmtNum(det)}}\\mathrm{adj}(A) = ${formatMatrixLatex(clampedInv)}`,
        ];
      }
      break;
    }

    case 'determinant_burst': {
      const det = determinant(linalg.matrix);
      const absDet = Math.abs(det);
      const dmg = Math.round(8 + 7 * absDet);
      const isCrit = absDet >= 2.0;
      dealHit(dmg, { crit: isCrit, subtext: `|det(A)| = ${fmtNum(absDet)}` });
      toastTone = isCrit ? 'emerald' : absDet < 0.05 ? 'crimson' : 'cyan';
      toastDetail =
        absDet < 0.05
          ? `Arena collapsed (det = 0): minimal base burst (${dmg} DMG). Scale or restore rank first!`
          : `Parallelogram area |det(A)| = ${fmtNum(absDet)} detonated for ${dmg} DMG!`;
      proofOutcome = isCrit ? 'crit' : absDet < 0.05 ? 'fizzle' : 'success';
      proofSummary = `Determinant area |ad - bc| = ${fmtNum(absDet)} scaled burst damage to ${dmg}.`;
      proofLines = [
        `\\det(A) = (${fmtNum(linalg.matrix[0][0])})(${fmtNum(linalg.matrix[1][1])}) - (${fmtNum(linalg.matrix[0][1])})(${fmtNum(linalg.matrix[1][0])}) = ${fmtNum(det)}`,
        `\\mathrm{DMG} = 8 + 7 \\cdot |${fmtNum(det)}| = ${dmg}`,
      ];
      break;
    }

    case 'rank_restore': {
      const wasSingular = linalg.singularLock || isSingular(linalg.matrix, 1e-2);
      const reg: Mat2 = [
        [0.6, 0],
        [0, 0.6],
      ];
      const nextMat = clampMatrixForArena(matAdd(linalg.matrix, reg));
      const newDet = determinant(nextMat);
      linalg = {
        ...linalg,
        prevMatrix: linalg.matrix,
        matrix: Math.abs(newDet) < 0.2 ? IDENTITY_MAT : nextMat,
        singularLock: false,
      };
      const finalDet = determinant(linalg.matrix);
      gainShield(10, wasSingular ? 'LOCK BROKEN!' : 'RANK 2');
      dealHit(wasSingular ? 12 : 8, {
        crit: wasSingular,
        subtext: `rg(A)=2`,
        tone: 'emerald',
      });
      if (wasSingular) {
        toastTone = 'emerald';
        toastTitle = 'SINGULAR LOCK BROKEN!';
        toastDetail = `Regularized A + 0.6I₂ → det(A) = ${fmtNum(finalDet)} ≠ 0! +10 Shield & 12 DMG!`;
        proofOutcome = 'counter';
      } else {
        toastDetail = `Reinforced full rank (det = ${fmtNum(finalDet)}): +10 Shield & 8 DMG.`;
        proofOutcome = 'shield';
      }
      proofSummary = `Added 0.6·I₂ perturbation to guarantee full rank rg(A) = 2.`;
      proofLines = [
        `A' = A + 0.6\\,I_2 = ${formatMatrixLatex(linalg.matrix)}`,
        `\\det(A') = ${fmtNum(finalDet)} \\neq 0 \\implies \\mathrm{rg}(A') = 2`,
      ];
      break;
    }

    case 'eigen_strike': {
      const bossAlign = checkEigenvectorAlignment(boss.bossMatrix, linalg.activeVector, 16);
      const arenaAlign = checkEigenvectorAlignment(linalg.matrix, linalg.activeVector, 16);
      const matched = bossAlign.aligned ? bossAlign : arenaAlign.aligned ? arenaAlign : null;
      const isCrit = Boolean(matched);
      const dmg = isCrit ? 23 : 9;
      dealHit(dmg, {
        crit: isCrit,
        subtext: isCrit ? `Av = ${fmtNum(matched!.eigenvalue ?? 1)}v` : `Δθ=${fmtNum(bossAlign.angleDeg, 0)}°`,
        tone: isCrit ? 'emerald' : 'cyan',
      });
      toastTone = isCrit ? 'emerald' : 'cyan';
      toastTitle = isCrit ? 'EIGEN-STRIKE CRITICAL!' : 'EIGEN-STRIKE';
      toastDetail = isCrit
        ? `Aligned with eigenvector (λ ≈ ${fmtNum(matched!.eigenvalue ?? 1)}, Δθ = ${fmtNum(matched!.angleDeg, 1)}°) → ${dmg} CRIT DMG!`
        : `Vector off eigen-axis (Δθ = ${fmtNum(bossAlign.angleDeg, 0)}°): ${dmg} DMG. Use Basis Change or Rotation to align!`;
      proofOutcome = isCrit ? 'crit' : 'success';
      proofSummary = isCrit
        ? `Eigenvector invariant Av = λv satisfied within ${fmtNum(matched!.angleDeg, 1)}° for 2.5× crit!`
        : `Active vector v is not parallel to A·v (angle ${fmtNum(bossAlign.angleDeg, 0)}°).`;
      proofLines = [
        `v = ${formatVecLatex(linalg.activeVector)},\\quad A v = ${formatVecLatex(bossAlign.transformed)}`,
        isCrit
          ? `Av \\approx ${fmtNum(matched!.eigenvalue ?? 1)}\\,v \\;(\\Delta\\theta = ${fmtNum(matched!.angleDeg, 1)}^\\circ) \\implies 2.5\\times\\text{ CRIT!}`
          : `\\angle(v, Av) = ${fmtNum(bossAlign.angleDeg, 0)}^\\circ > 16^\\circ \\implies \\text{Base hit } 9\\text{ DMG}`,
      ];
      break;
    }

    // ── ANALYSIS 1 ─────────────────────────────────────────────────
    case 'monotonic_bound': {
      analysis.monotoneActive = true;
      const monoStreak = Math.max(1, checkMonotonicity(analysis.monotoneHistory).streak);
      const shd = 9 + monoStreak * 4;
      gainShield(shd, `MONOTONE ×${monoStreak}`);
      toastTone = 'emerald';
      toastDetail = `Monotonic Bound active (streak ${monoStreak}) → +${shd} Shield! Keep card values ordered for turn-start Shield.`;
      proofOutcome = 'shield';
      proofSummary = `Monotone bounded sequence converges (Monotoniekriterium), granting +${shd} Shield.`;
      proofLines = [
        `\\text{Played values: } (${analysis.monotoneHistory.join(', ')}) \\text{ — monotone!}`,
        `\\text{Monotone + bounded } \\implies \\exists \\lim_{n\\to\\infty} a_n \\;(+${shd}\\text{ Shield})`,
      ];
      break;
    }

    case 'limit_surge': {
      const nextN = analysis.limitSurgeN + 1;
      const seq = evaluateConvergentSequence(26, nextN, 0.25);
      analysis.limitSurgeN = seq.reachedThreshold ? 0 : nextN;
      analysis.seriesBars = [1, 2, 3, 4].map((k) => evaluateConvergentSequence(26, k).value).slice(0, nextN);
      analysis.seriesLimit = 26;

      if (seq.reachedThreshold) {
        const dmg = Math.round((26 + diffBuff) * chainMult);
        dealHit(dmg, { crit: true, subtext: 'lim aₙ = L!', tone: 'emerald' });
        toastTone = 'emerald';
        toastTitle = 'LIMIT SURGE CONVERGENCE!';
        toastDetail = `Sequence reached limit neighborhood (n=${nextN}, aₙ=${fmtNum(seq.value)}) → ${dmg} CRIT DMG!`;
        proofOutcome = 'crit';
        proofSummary = `Convergent sequence reached ε-neighborhood of limit L = 26, triggering ${dmg} burst DMG!`;
        proofLines = [
          `a_n = 26\\left(1 - \\frac{1}{n+1}\\right),\\quad a_{${nextN}} = ${fmtNum(seq.value)}`,
          `|a_{${nextN}} - 26| = ${fmtNum(seq.error)} \\le \\varepsilon \\implies \\text{LIMIT BURST } ${dmg}\\text{ DMG!}`,
        ];
      } else {
        const chip = Math.round((7 + diffBuff) * chainMult);
        dealHit(chip, { subtext: `n=${nextN}/3` });
        toastDetail = `Charged sequence to n=${nextN} (aₙ=${fmtNum(seq.value)} → 26) & dealt ${chip} DMG.`;
        proofSummary = `Advanced sequence term to n = ${nextN}; play until n = 3 for Convergence Burst.`;
        proofLines = [
          `a_{${nextN}} = 26\\left(1 - \\frac{1}{${nextN + 1}}\\right) = ${fmtNum(seq.value)} \\to 26`,
        ];
      }
      break;
    }

    case 'geometric_series': {
      const gs = geometricSeries(6, 0.6, 4);
      const baseSum = Math.round(gs.partialSums[gs.partialSums.length - 1]);
      const convBonus = gs.converges ? 6 : 0;
      const totalDmg = Math.round((baseSum + convBonus + diffBuff) * chainMult);
      analysis.seriesBars = gs.partialSums;
      analysis.seriesLimit = gs.exactLimit;
      analysis.partialSumCharge += 4;

      dealHit(totalDmg, {
        crit: gs.converges && chainMult > 1,
        subtext: `4 HITS · |q|=0.6`,
        tone: 'amber',
      });
      toastTone = 'emerald';
      toastDetail = `Geometric Series [${gs.terms.map((t) => fmtNum(t, 1)).join(' + ')}] + Convergence Finisher (+6) = ${totalDmg} DMG!`;
      proofOutcome = 'crit';
      proofSummary = `|q| = 0.6 < 1 guarantees convergence to S∞ = ${fmtNum(gs.exactLimit ?? 15)}, triggering Emerald finisher.`;
      proofLines = [
        `S_4 = ${gs.terms.map((t) => fmtNum(t, 1)).join(' + ')} = ${fmtNum(baseSum)}`,
        `|q| = 0.6 < 1 \\implies \\sum_{k=0}^{\\infty} 6(0.6)^k = \\frac{6}{1-0.6} = ${fmtNum(gs.exactLimit ?? 15)}`,
      ];
      break;
    }

    case 'partial_sum': {
      const N = state.cardsPlayedThisTurn + 1;
      const raw = 8 + state.cardsPlayedThisTurn * 6 + analysis.partialSumCharge + diffBuff;
      const dmg = Math.round(raw * chainMult);
      analysis.seriesBars = Array.from({ length: N }, (_, i) => 8 + i * 6);
      analysis.seriesLimit = null;
      analysis.partialSumCharge = 0;

      dealHit(dmg, { crit: N >= 3 || chainMult > 1, subtext: `S_${N} SUM`, tone: 'amber' });
      toastDetail = `Compounded ${N} played cards into Partial Sum S_${N} for ${dmg} DMG!`;
      proofOutcome = N >= 3 ? 'crit' : 'success';
      proofSummary = `Summed ${N} turn actions into compounding Partial Sum strike (${dmg} DMG).`;
      proofLines = [
        `S_{${N}} = \\sum_{k=1}^{${N}} c_k = ${dmg}`,
      ];
      break;
    }

    case 'ratio_root_test': {
      const stacks = analysis.divergenceStacks;
      const testRes = ratioTest(0.5);
      if (stacks > 0) {
        const counterDmg = Math.round(stacks * 7 * chainMult);
        const shd = 6 + stacks * 2;
        analysis.divergenceStacks = 0;
        dealHit(counterDmg, { crit: true, subtext: 'CONVERGENCE COUNTER', tone: 'emerald' });
        gainShield(shd, 'CLEANSED');
        toastTone = 'emerald';
        toastTitle = 'DIVERGENCE NEUTRALIZED!';
        toastDetail = `Quotientenkriterium cleansed ${stacks} Divergence stacks → ${counterDmg} CRIT DMG + ${shd} Shield!`;
        proofOutcome = 'counter';
        proofSummary = `Ratio Test proved L = 0.5 < 1, cleansing ${stacks} Divergence Warning stacks!`;
        proofLines = [
          `${testRes.latex} \\implies \\text{absolut konvergent!}`,
          `\\text{Cleansed } ${stacks} \\text{ stacks} \\implies ${counterDmg}\\text{ DMG} + ${shd}\\text{ Shield}`,
        ];
      } else {
        gainShield(6, 'L = 0.5 < 1');
        dealHit(Math.round(5 * chainMult), { subtext: 'RATIO TEST' });
        toastDetail = `Verified convergence (L = 0.5 < 1): +6 Shield & 5 DMG.`;
        proofOutcome = 'shield';
        proofSummary = `Ratio Test ready — saves huge counter-damage when Divergence Warning is active.`;
        proofLines = [`${testRes.latex} \\implies \\text{konvergent}`];
      }
      break;
    }

    case 'epsilon_delta_ward': {
      const eps = 1.35;
      const delta = computeDeltaForEpsilon(fn, analysis.x0, eps);
      analysis.epsilonWard = { epsilon: eps, delta };
      gainShield(7, `δ = ${fmtNum(delta)}`);
      stats = { ...stats, theoremsTriggered: stats.theoremsTriggered + 1 };
      toastTone = 'emerald';
      toastDetail = `Raised ε-δ Ward (ε=${fmtNum(eps)}, δ=${fmtNum(delta)}). Negates any enemy attack with δ_atk ≤ ${fmtNum(delta)}!`;
      proofOutcome = 'shield';
      proofSummary = `Continuity band active at x₀ = ${fmtNum(analysis.x0)}: attacks within δ = ${fmtNum(delta)} are completely negated.`;
      proofLines = [
        `\\forall x: |x - ${fmtNum(analysis.x0)}| < ${fmtNum(delta)} \\implies |f(x) - f(${fmtNum(analysis.x0)})| < ${fmtNum(eps)}`,
      ];
      break;
    }

    case 'ivt_strike': {
      const a = roundClean(analysis.x0 - 1.35, 2);
      const b = roundClean(analysis.x0 + 1.35, 2);
      const ivt = checkIVT(fn, a, b);
      if (ivt.hasZeroCrossing) {
        const dmg = Math.round((16 + diffBuff) * chainMult);
        analysis.lastIVTRoot = ivt.rootApprox;
        analysis.prevX0 = analysis.x0;
        analysis.x0 = ivt.rootApprox ?? analysis.x0;
        dealHit(dmg, { pierce: true, crit: true, subtext: 'SHIELD PIERCE!', tone: 'emerald' });
        toastTone = 'emerald';
        toastTitle = 'ZWISCHENWERTSATZ PIERCE!';
        toastDetail = `Sign change f(${fmtNum(a)})=${fmtNum(ivt.fa)} → f(${fmtNum(b)})=${fmtNum(ivt.fb)} found root c≈${fmtNum(ivt.rootApprox ?? 0)} → ${dmg} PIERCING DMG!`;
        proofOutcome = 'crit';
        proofSummary = `Intermediate Value Theorem guaranteed zero-crossing at c ≈ ${fmtNum(ivt.rootApprox ?? 0)}, piercing boss Shield!`;
        proofLines = [
          `f(${fmtNum(a)}) = ${fmtNum(ivt.fa)},\\quad f(${fmtNum(b)}) = ${fmtNum(ivt.fb)} \\implies f(a)\\cdot f(b) < 0`,
          `\\exists c \\approx ${fmtNum(ivt.rootApprox ?? 0)} \\in [a,b]: f(c) = 0 \\implies ${dmg}\\text{ PIERCING CRIT!}`,
        ];
      } else {
        const dmg = Math.round((8 + diffBuff) * chainMult);
        dealHit(dmg, { subtext: 'NO 0-CROSS' });
        toastDetail = `No sign change on [${fmtNum(a)}, ${fmtNum(b)}]: ${dmg} normal DMG. Shift x₀ near a root!`;
        proofSummary = `f(a) and f(b) share the same sign — IVT zero-crossing did not trigger.`;
        proofLines = [
          `f(${fmtNum(a)}) = ${fmtNum(ivt.fa)},\\quad f(${fmtNum(b)}) = ${fmtNum(ivt.fb)} \\implies f(a)\\cdot f(b) > 0`,
        ];
      }
      break;
    }

    case 'differentiate': {
      const tan = tangentLineAt(fn, analysis.x0);
      const absSlope = Math.abs(tan.slope);
      const dmg = Math.round((5 + 3 * absSlope) * chainMult);
      const buff = Math.round(Math.max(3, absSlope * 4) * chainMult);
      analysis.derivativeBuff += buff;
      analysis.tangentFlashAt = Date.now();
      analysis.partialSumCharge += 4;
      dealHit(dmg, { subtext: `f'=${fmtNum(tan.slope)}` });
      fx.push({ id: nextUid('fx'), text: `+${buff} NEXT`, subtext: "TANGENT BUFF", tone: 'amber', target: 'stage' });
      toastDetail = `Tangent slope f'(${fmtNum(analysis.x0)}) = ${fmtNum(tan.slope)} → ${dmg} DMG & +${buff} to next attack!`;
      proofSummary = `Computed derivative at x₀ = ${fmtNum(analysis.x0)}: slope ${fmtNum(tan.slope)} amplified next strike by +${buff}.`;
      proofLines = [
        `${fn.derivativeLatex}`,
        `f'(${fmtNum(analysis.x0)}) = ${fmtNum(tan.slope)} \\implies \\text{Next card } +${buff}\\text{ DMG}`,
      ];
      break;
    }

    case 'chain_rule': {
      const cr = evaluateChainRule(fn, analysis.x0);
      const chained = analysis.analysisCardsPlayedThisTurn > 0;
      analysis.chainRuleActive = true;
      analysis.partialSumCharge += 5;
      if (chained) {
        const dmg = Math.round(7 + Math.min(10, Math.abs(cr.chainDerivative) * 2));
        dealHit(dmg, { crit: true, subtext: '×2 NEXT CARD', tone: 'emerald' });
        toastTone = 'emerald';
        toastDetail = `Chain Rule triggered! Dealt ${dmg} DMG & your next Analysis card deals ×2 COMBO scaling!`;
        proofOutcome = 'crit';
      } else {
        fx.push({ id: nextUid('fx'), text: '×2 COMBO', subtext: 'CHAIN RULE', tone: 'amber', target: 'stage' });
        toastDetail = `Primed Chain Rule! Your next Analysis card scales ×2.`;
        proofOutcome = 'shield';
      }
      proofSummary = `Chain Rule (g∘f)'(x₀) = g'(f(x₀))·f'(x₀) = ${fmtNum(cr.chainDerivative)} doubled next Analysis scaling.`;
      proofLines = [cr.latex];
      break;
    }

    case 'extrema_hunter': {
      const ext = checkExtrema(fn, analysis.x0, 0.38);
      if (ext.isExtremum) {
        const dmg = Math.round((27 + diffBuff) * chainMult);
        dealHit(dmg, { crit: true, subtext: `LOCAL ${ext.kind.toUpperCase()}!`, tone: 'emerald' });
        toastTone = 'emerald';
        toastTitle = `EXTREMA CRITICAL (${ext.kind.toUpperCase()})!`;
        toastDetail = `f'(${fmtNum(analysis.x0)}) ≈ ${fmtNum(ext.slope)} ≈ 0 → Devastating ${dmg} CRIT DMG!`;
        proofOutcome = 'crit';
        proofSummary = `Necessary & sufficient condition satisfied: local ${ext.kind} at x₀ = ${fmtNum(analysis.x0)}!`;
        proofLines = [
          `f'(${fmtNum(analysis.x0)}) = ${fmtNum(ext.slope)} \\approx 0,\\quad f''(${fmtNum(analysis.x0)}) = ${fmtNum(ext.curvature)} ${ext.curvature > 0 ? '> 0\\;(\\text{Min})' : '< 0\\;(\\text{Max})'}`,
          `\\text{3× Extrema Critical Hit} \\implies ${dmg}\\text{ DMG!}`,
        ];
      } else {
        const dmg = Math.round((9 + diffBuff) * chainMult);
        dealHit(dmg, { subtext: `f'=${fmtNum(ext.slope)}` });
        toastDetail = `Slope f'(${fmtNum(analysis.x0)}) = ${fmtNum(ext.slope)} ≠ 0 (${dmg} DMG). Use Domain Shift to snap to x* = ${fmtNum(ext.nearestCriticalPoint)}!`;
        proofSummary = `Point x₀ = ${fmtNum(analysis.x0)} is not a stationary point (nearest extremum at x* = ${fmtNum(ext.nearestCriticalPoint)}).`;
        proofLines = [
          `f'(${fmtNum(analysis.x0)}) = ${fmtNum(ext.slope)} \\neq 0 \\implies \\text{Base hit } ${dmg}\\text{ DMG}`,
        ];
      }
      break;
    }

    case 'domain_shift': {
      // Smartly snaps x0 to a different critical point (so you can immediately trigger Extrema Hunter!)
      const candidates = fn.criticalPoints.filter((cp) => Math.abs(cp - analysis.x0) > 0.35);
      const targetX = roundClean(candidates[0] ?? fn.criticalPoints[0] ?? 1.0, 2);
      analysis.prevX0 = analysis.x0;
      analysis.x0 = targetX;
      analysis.tangentFlashAt = Date.now();
      const drawn = drawCards(drawPile, discardPile, hand, 1);
      drawPile = drawn.drawPile;
      discardPile = drawn.discardPile;
      hand = drawn.hand;
      toastTone = 'emerald';
      toastDetail = `Shifted x₀ → ${fmtNum(targetX)} where f'(${fmtNum(targetX)}) ≈ 0! Drew 1 card.`;
      proofOutcome = 'shield';
      proofSummary = `Steered evaluation point directly to stationary point x* = ${fmtNum(targetX)} — prime for Extrema Hunter!`;
      proofLines = [
        `x_0: ${fmtNum(state.analysis.x0)} \\mapsto ${fmtNum(targetX)},\\quad f'(${fmtNum(targetX)}) = ${fmtNum(fn.derivative(targetX))}`,
      ];
      fx.push({ id: nextUid('fx'), text: `x₀ → ${fmtNum(targetX)}`, subtext: '+1 CARD', tone: 'emerald', target: 'stage' });
      break;
    }

    default:
      break;
  }

  if (def.discipline === 'analysis') {
    analysis.analysisCardsPlayedThisTurn += 1;
    analysis.partialSumCharge += 2;
  }

  const proof: ProofEntry = {
    id: nextUid('proof'),
    turn: state.turn,
    cardName: def.name,
    discipline: def.discipline,
    outcome: proofOutcome,
    summary: proofSummary,
    linesLatex: proofLines,
  };

  const nextState: GameState = {
    ...state,
    energy: nextEnergy,
    drawPile,
    hand,
    discardPile,
    bossHp,
    bossShield,
    playerShield,
    cardsPlayedThisTurn: state.cardsPlayedThisTurn + 1,
    streak,
    activeStageView: def.discipline,
    linalg,
    analysis,
    proofLog: [proof, ...state.proofLog].slice(0, 30),
    toast: { id: nextUid('toast'), title: toastTitle, detail: toastDetail, tone: toastTone },
    fxQueue: [...state.fxQueue, ...fx],
    shakeKind,
    shakeNonce,
    hitstopNonce,
    stats,
  };

  return checkBossDefeated(nextState, boss.name);
}

// ── Boss Defeat Check ─────────────────────────────────────────────

function checkBossDefeated(state: GameState, bossName: string): GameState {
  if (state.bossHp > 0) return state;

  if (state.sandboxMode) {
    return {
      ...state,
      bossHp: state.bossMaxHp,
      bossShield: 0,
      toast: {
        id: nextUid('toast'),
        title: `${bossName} DEFEATED (SANDBOX)`,
        detail: 'Target HP restored for continuous combo testing.',
        tone: 'emerald',
      },
    };
  }

  const isFinalBoss = state.bossIndex >= state.bossOrder.length - 1;
  if (isFinalBoss) {
    return {
      ...state,
      screen: 'victory',
      toast: {
        id: nextUid('toast'),
        title: 'ALL AXIOM WARDENS PROVEN!',
        detail: 'You mastered Linear Algebra 1 & Analysis 1.',
        tone: 'emerald',
      },
    };
  }

  const pool = shuffle(REWARD_POOL_BY_ARCHETYPE[state.archetype]);
  const choices = Array.from(new Set(pool)).slice(0, 3);

  return {
    ...state,
    screen: 'reward',
    rewardChoices: choices,
    toast: {
      id: nextUid('toast'),
      title: `${bossName} PROVEN!`,
      detail: 'Select 1 of 3 theorem cards to add to your deck.',
      tone: 'emerald',
    },
  };
}

// ── End Turn & Boss Intent Resolution ─────────────────────────────

function resolveEndTurn(state: GameState): GameState {
  const bossId = state.bossOrder[state.bossIndex] ?? 'singular_determinant';
  const boss = BOSSES[bossId] ?? BOSSES.singular_determinant;
  const intent = boss.intents[state.bossIntentIndex % boss.intents.length];
  const fn = getAnalysisFunctionById(state.analysis.functionId);

  let playerHp = state.playerHp;
  let playerShield = state.playerShield;
  let bossShield = state.bossShield;
  let linalg = { ...state.linalg };
  let analysis = { ...state.analysis };
  let stats = { ...state.stats };
  const newProofs: ProofEntry[] = [];
  const fx: FloatingFX[] = [];
  let shakeKind: GameState['shakeKind'] = 'none';
  let shakeNonce = state.shakeNonce;

  const hardBonus = state.difficulty === 'klausur_hard' ? 3 : 0;

  // 1. Check Singular Lock penalty (if player failed to restore rank!)
  if (linalg.singularLock && isSingular(linalg.matrix, 1e-2)) {
    const pierce = 14 + hardBonus;
    playerHp = Math.max(0, playerHp - pierce);
    shakeKind = 'heavy';
    shakeNonce += 1;
    fx.push({
      id: nextUid('fx'),
      text: `-${pierce} PIERCE`,
      subtext: 'SINGULAR LOCK',
      tone: 'crimson',
      target: 'player',
      isCrit: true,
    });
    newProofs.push({
      id: nextUid('proof'),
      turn: state.turn,
      cardName: 'Singular Lock Penalty',
      discipline: 'hazard',
      outcome: 'fizzle',
      summary: `Turn ended with det(A) = 0 — took ${pierce} piercing damage!`,
      linesLatex: [
        `\\det(A) = 0 \\implies \\mathrm{rg}(A) < 2 \\implies -${pierce}\\text{ HP (piercing)}`,
      ],
    });
  } else if (linalg.singularLock) {
    linalg.singularLock = false;
  }

  // 2. Check Divergence Warning hazard tick
  if (analysis.divergenceStacks > 0) {
    const divDmg = analysis.divergenceStacks * (state.difficulty === 'klausur_hard' ? 4 : 3);
    const blocked = Math.min(playerShield, divDmg);
    playerShield -= blocked;
    const hpLoss = divDmg - blocked;
    playerHp = Math.max(0, playerHp - hpLoss);
    stats = { ...stats, damageBlocked: stats.damageBlocked + blocked };
    analysis.divergenceStacks += 1; // Escalates!
    fx.push({
      id: nextUid('fx'),
      text: hpLoss > 0 ? `-${hpLoss}` : 'BLOCKED',
      subtext: `DIVERGENCE ×${analysis.divergenceStacks - 1}`,
      tone: hpLoss > 0 ? 'crimson' : 'emerald',
      target: 'player',
    });
    newProofs.push({
      id: nextUid('proof'),
      turn: state.turn,
      cardName: 'Divergence Hazard',
      discipline: 'hazard',
      outcome: 'fizzle',
      summary: `Unbounded series dealt ${divDmg} DMG and escalated to ${analysis.divergenceStacks} stacks!`,
      linesLatex: [
        `\\sum a_n = \\infty \\implies -${divDmg}\\text{ DMG},\\; \\text{stacks } \\to ${analysis.divergenceStacks}`,
      ],
    });
  }

  // 3. Resolve Boss Intent
  const incomingDmg = intent.damage + hardBonus;
  let wardNegated = false;

  if (analysis.epsilonWard && incomingDmg > 0) {
    const atkDelta = intent.attackDelta ?? 0.52;
    const check = checkEpsilonDeltaWard(
      fn,
      analysis.x0,
      atkDelta,
      analysis.epsilonWard.epsilon,
      analysis.epsilonWard.delta,
    );
    if (check.negated) {
      wardNegated = true;
      stats = {
        ...stats,
        damageBlocked: stats.damageBlocked + incomingDmg,
        theoremsTriggered: stats.theoremsTriggered + 1,
      };
      fx.push({
        id: nextUid('fx'),
        text: 'ε-δ NEGATED!',
        subtext: `δ=${fmtNum(atkDelta)} ≤ ${fmtNum(check.deltaWindow)}`,
        tone: 'emerald',
        target: 'player',
        isCrit: true,
      });
      newProofs.push({
        id: nextUid('proof'),
        turn: state.turn,
        cardName: 'ε-δ Ward Block',
        discipline: 'analysis',
        outcome: 'counter',
        summary: `Continuity Ward completely negated ${intent.name} (${incomingDmg} DMG)!`,
        linesLatex: [
          `|x - x_0| = ${fmtNum(atkDelta)} \\le \\delta = ${fmtNum(check.deltaWindow)} \\implies 0\\text{ DMG!}`,
        ],
      });
    }
  }

  if (!wardNegated && incomingDmg > 0) {
    const blocked = Math.min(playerShield, incomingDmg);
    playerShield -= blocked;
    const hpLoss = incomingDmg - blocked;
    playerHp = Math.max(0, playerHp - hpLoss);
    stats = { ...stats, damageBlocked: stats.damageBlocked + blocked };
    if (hpLoss > 0) {
      shakeKind = 'heavy';
      shakeNonce += 1;
    }
    fx.push({
      id: nextUid('fx'),
      text: hpLoss > 0 ? `-${hpLoss} HP` : `BLOCKED ${blocked}`,
      subtext: intent.name,
      tone: hpLoss > 0 ? 'crimson' : 'emerald',
      target: 'player',
    });
  }

  // Boss shield gain
  if (intent.shieldGain) {
    bossShield += intent.shieldGain;
    fx.push({
      id: nextUid('fx'),
      text: `+${intent.shieldGain} SHD`,
      tone: 'cyan',
      target: 'boss',
    });
  }

  // Boss intent special effects
  if (intent.type === 'singular_lock') {
    const angle = 25 + ((state.turn * 23) % 110);
    const P = singularProjectionMatrix(angle);
    linalg = {
      ...linalg,
      prevMatrix: linalg.matrix,
      matrix: P,
      singularLock: true,
    };
    newProofs.push({
      id: nextUid('proof'),
      turn: state.turn,
      cardName: intent.name,
      discipline: 'hazard',
      outcome: 'fizzle',
      summary: 'Boss collapsed Arena Matrix to rank 1 (det = 0). Restore full rank before Turn End!',
      linesLatex: [
        `A \\leftarrow ${formatMatrixLatex(P, 2)},\\quad \\det(A) = 0`,
      ],
    });
  } else if (intent.type === 'skew_debuff') {
    linalg = {
      ...linalg,
      debuffVector: [roundClean(1.3 + (state.turn % 3) * 0.25, 2), roundClean(1.7 - (state.turn % 2) * 0.3, 2)],
    };
  } else if (intent.type === 'divergence_hazard') {
    analysis.divergenceStacks += 2;
  }

  // Check player defeat (in sandbox mode, clamp HP to 1 so you never game-over)
  if (playerHp <= 0 && !state.sandboxMode) {
    return {
      ...state,
      playerHp: 0,
      screen: 'defeat',
      proofLog: [...newProofs, ...state.proofLog].slice(0, 30),
      fxQueue: [...state.fxQueue, ...fx],
      shakeKind: 'heavy',
      shakeNonce: shakeNonce + 1,
      stats,
    };
  }
  if (playerHp <= 0 && state.sandboxMode) {
    playerHp = state.playerMaxHp;
  }

  // 4. Advance to next turn
  const nextIntentIdx = (state.bossIntentIndex + 1) % boss.intents.length;
  const nextIntent = boss.intents[nextIntentIdx];
  const nextPhase = nextIntent.phase;

  // Monotone Bound carry-over shield at start of turn
  let nextTurnShield = 0;
  if (analysis.monotoneActive) {
    const mono = checkMonotonicity(analysis.monotoneHistory);
    if (mono.isMonotone && mono.streak >= 2) {
      nextTurnShield = mono.streak * 4;
      fx.push({
        id: nextUid('fx'),
        text: `+${nextTurnShield} SHD`,
        subtext: 'MONOTONE CARRY',
        tone: 'emerald',
        target: 'player',
      });
    }
  }

  // Discard hand & draw 5 fresh cards
  const combinedDiscard = [...state.discardPile, ...state.hand];
  const drawn = drawCards(state.drawPile, combinedDiscard, [], 5);

  const shouldSwitchStage = boss.discipline === 'hybrid' && nextPhase !== state.bossPhase;

  return {
    ...state,
    turn: state.turn + 1,
    playerHp,
    playerShield: nextTurnShield,
    bossShield,
    energy: state.maxEnergy,
    bossIntentIndex: nextIntentIdx,
    bossPhase: nextPhase,
    activeStageView: shouldSwitchStage ? nextPhase : state.activeStageView,
    drawPile: drawn.drawPile,
    hand: drawn.hand,
    discardPile: drawn.discardPile,
    cardsPlayedThisTurn: 0,
    linalg,
    analysis: {
      ...analysis,
      epsilonWard: null,
      chainRuleActive: false,
      analysisCardsPlayedThisTurn: 0,
      partialSumCharge: 0,
    },
    proofLog: [...newProofs, ...state.proofLog].slice(0, 30),
    toast: {
      id: nextUid('toast'),
      title: wardNegated ? 'ε-δ WARD NEGATED ATTACK!' : `TURN ${state.turn + 1} · ${nextIntent.name.toUpperCase()}`,
      detail: wardNegated
        ? `Boss attack stayed inside δ-window. Next intent: ${nextIntent.name}.`
        : nextIntent.description,
      tone: wardNegated ? 'emerald' : nextPhase === 'linalg' ? 'cyan' : 'amber',
    },
    fxQueue: [...state.fxQueue, ...fx],
    shakeKind,
    shakeNonce,
    stats,
  };
}

// Helper exported for unit testing or UI inspection
export function getNormalizedBossEigenRays(bossId: string): { eigenvalues: number[]; eigenvectors: Vec2[] } {
  const boss = BOSSES[bossId] ?? BOSSES.singular_determinant;
  const eig = eigenvalues2x2(boss.bossMatrix);
  return {
    eigenvalues: eig.eigenvalues,
    eigenvectors: eig.eigenvectors.map((v) => normalize(v)),
  };
}
