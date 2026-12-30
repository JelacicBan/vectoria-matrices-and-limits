import { BOSSES, BOSS_ORDER } from '../data/bosses';
import { CARDS, REWARD_POOL_BY_ARCHETYPE, STARTER_DECKS } from '../data/cards';
import { ALL_RELIC_IDS, HERO_CLASSES, RELICS } from '../data/rpg';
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
  DeckEntry,
  Difficulty,
  Discipline,
  EigenChallengeState,
  FloatingFX,
  GameState,
  HeroRpgState,
  ProofEntry,
  RaidLogEntry,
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

function initialHeroRpg(archetype: DeckArchetype): HeroRpgState {
  // Give each hero class a signature starter relic so RPG feel hits from Turn 1!
  const starterRelic =
    archetype === 'spectral_vanguard'
      ? 'aegis_rank_two'
      : archetype === 'series_architect'
        ? 'cauchy_ring'
        : 'blade_of_eigen';

  return {
    level: 1,
    xp: 0,
    xpToNext: 80,
    gold: 25,
    attackBonus: 0,
    overdrive: 25, // Start with 25% charge so Overdrive builds fast and excitingly!
    hpPotions: 2,
    manaPotions: 1,
    relics: [starterRelic],
    comboCount: 0,
    lastDisciplinePlayed: null,
    analysisCastCounter: 0,
    bossHitNonce: 0,
    heroHitNonce: 0,
  };
}

function pushRaidLog(
  existing: RaidLogEntry[],
  turn: number,
  text: string,
  tone: RaidLogEntry['tone'],
): RaidLogEntry[] {
  return [{ id: nextUid('log'), turn, text, tone }, ...existing].slice(0, 18);
}

function createCombatStateForBoss(
  archetype: DeckArchetype,
  difficulty: Difficulty,
  bossIndex: number,
  masterDeck: DeckEntry[],
  stats: CombatStats,
  rpg: HeroRpgState,
  sandboxMode: boolean,
  existingHp?: number,
  existingMaxHp?: number,
): GameState {
  const bossOrder = [...BOSS_ORDER];
  const bossId = bossOrder[bossIndex] ?? BOSS_ORDER[0];
  const boss = BOSSES[bossId];
  const heroClass = HERO_CLASSES[archetype];

  const baseMaxHp = difficulty === 'chill' ? heroClass.baseHp : heroClass.baseHp - 12;
  const playerMaxHp = existingMaxHp ?? baseMaxHp;
  const maxEnergy = difficulty === 'chill' ? 4 : 3;
  const bossMaxHp = difficulty === 'chill' ? boss.baseHp : boss.hardHp;
  const playerHp = existingHp !== undefined ? Math.min(playerMaxHp, existingHp) : playerMaxHp;

  const hasTaylor = rpg.relics.includes('taylor_grimoire');
  const hasAegis = rpg.relics.includes('aegis_rank_two');

  const instances: CardInstance[] = shuffle(
    masterDeck.map((entry) => ({
      uid: nextUid('card'),
      defId: entry.defId,
      upgraded: entry.upgraded,
    })),
  );

  const initialDrawCount = hasTaylor ? 6 : 5;
  const { drawPile, discardPile, hand } = drawCards(instances, [], [], initialDrawCount);

  const initialStage: Discipline =
    boss.discipline === 'analysis'
      ? 'analysis'
      : boss.discipline === 'linalg'
        ? 'linalg'
        : archetype === 'series_architect'
          ? 'analysis'
          : 'linalg';

  const initialBossPhase: Discipline = boss.intents[0]?.phase ?? initialStage;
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
    rewardRelicChoices: [],
    tavernShopRelics: [],
    tavernVisitedAfterBoss: null,
    lastLoot: null,
    turn: 1,
    playerHp,
    playerMaxHp,
    playerShield: hasAegis ? 5 : 0,
    energy: hasTaylor ? maxEnergy + 1 : maxEnergy,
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
    rpg: {
      ...rpg,
      comboCount: 0,
      lastDisciplinePlayed: null,
      overdrive: Math.max(rpg.overdrive, 20),
    },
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
        summary: `Raid-Begegnung gestartet: ${boss.title} (Lv.${boss.level})`,
        linesLatex: [
          `A_{\\mathrm{boss}} = ${formatMatrixLatex(boss.bossMatrix, 1)},\\quad ${getAnalysisFunctionById(boss.functionId).latex}`,
        ],
      },
    ],
    raidLog: [
      {
        id: nextUid('log'),
        turn: 1,
        text: `⚔️ Raid gestartet: ${boss.name} (Lv.${boss.level}) erscheint!`,
        tone: 'crimson',
      },
      {
        id: nextUid('log'),
        turn: 1,
        text: `✨ ${heroClass.className} bereit · Passive: ${heroClass.passiveName}`,
        tone: 'gold',
      },
    ],
    toast: {
      id: nextUid('toast'),
      title: sandboxMode ? 'SANDBOX LAB AKTIV' : `${boss.name} (LV.${boss.level})`,
      detail: sandboxMode
        ? 'Teste jede Kombo, Relikte & Overdrive-Ults frei auf der Live-Stage.'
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
  const deckEntries: DeckEntry[] = STARTER_DECKS.spectral_vanguard.cards.map((defId) => ({ defId }));
  const base = createCombatStateForBoss(
    'spectral_vanguard',
    'chill',
    0,
    deckEntries,
    emptyStats(),
    initialHeroRpg('spectral_vanguard'),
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
  ],
  [
    [4, 1],
    [0, 2],
  ],
  [
    [3, 2],
    [1, 2],
  ],
  [
    [5, -2],
    [2, 1],
  ],
  [
    [3, 1],
    [1, 3],
  ],
  [
    [1, 2],
    [2, 1],
  ],
];

function buildEigenChallenge(cardUid: string, turn: number): EigenChallengeState {
  const mat = CLEAN_EIGEN_MATRICES[turn % CLEAN_EIGEN_MATRICES.length];
  const tr = roundClean(trace(mat), 1);
  const det = roundClean(determinant(mat), 1);
  const eig = eigenvalues2x2(mat);
  const uniqueCorrect = Array.from(new Set(eig.eigenvalues.map((v) => roundClean(v, 1))));
  const trueVal = uniqueCorrect[0] ?? 2;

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

function addOverdrive(rpg: HeroRpgState, baseAmount: number): number {
  const mult = rpg.relics.includes('cauchy_ring') ? 1.35 : 1;
  return Math.min(100, Math.round(rpg.overdrive + baseAmount * mult));
}

// ── Actions ───────────────────────────────────────────────────────

export type GameAction =
  | { type: 'START_RUN'; archetype: DeckArchetype; difficulty: Difficulty; sandboxMode?: boolean }
  | { type: 'RETURN_TITLE' }
  | { type: 'PLAY_CARD'; cardUid: string }
  | { type: 'USE_POTION'; kind: 'hp' | 'mana' }
  | { type: 'USE_OVERDRIVE' }
  | { type: 'RESOLVE_EIGEN_CHALLENGE'; selectedLambda: number }
  | { type: 'END_TURN'; parryResult?: 'perfect' | 'guard' | 'miss' }
  | { type: 'PICK_REWARD'; cardDefId: string | null }
  | { type: 'TAVERN_HEAL' }
  | { type: 'TAVERN_BUY_RELIC'; relicId: string }
  | { type: 'TAVERN_BUY_POTION'; kind: 'hp' | 'mana' }
  | { type: 'TAVERN_FORGE_CARD'; deckIndex: number }
  | { type: 'TAVERN_CONTINUE_RAID' }
  | { type: 'SET_STAGE_VIEW'; view: Discipline }
  | { type: 'CLEAR_FX'; id: string }
  | { type: 'TOGGLE_SANDBOX' }
  | { type: 'SANDBOX_TOGGLE_INF_ENERGY' }
  | { type: 'SANDBOX_ADD_CARD'; cardDefId: string }
  | { type: 'SANDBOX_SET_X0'; x0: number }
  | { type: 'SANDBOX_SET_FUNCTION'; functionId: string }
  | { type: 'SANDBOX_TRIGGER_HAZARD'; hazard: 'singular' | 'divergence' | 'skew' | 'reset_arena' | 'fill_overdrive' };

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
      const deck: DeckEntry[] = STARTER_DECKS[action.archetype].cards.map((defId) => ({ defId }));
      return createCombatStateForBoss(
        action.archetype,
        action.difficulty,
        0,
        deck,
        emptyStats(),
        initialHeroRpg(action.archetype),
        Boolean(action.sandboxMode),
      );
    }

    case 'SET_STAGE_VIEW': {
      return { ...state, activeStageView: action.view };
    }

    case 'CLEAR_FX': {
      return { ...state, fxQueue: state.fxQueue.filter((fx) => fx.id !== action.id) };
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
          title: nextSandbox ? 'SANDBOX LAB AKTIV' : 'SANDBOX DEAKTIVIERT',
          detail: nextSandbox
            ? 'Unendlich Energie aktiv. Teste beliebige Karten, Hazards & Overdrive!'
            : 'Zurück im regulären Raid-Modus.',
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
      if (action.hazard === 'fill_overdrive') {
        return {
          ...state,
          rpg: { ...state.rpg, overdrive: 100 },
          toast: {
            id: nextUid('toast'),
            title: 'OVERDRIVE 100% READY!',
            detail: 'Drücke [R] oder klicke OVERDRIVE für deine Klassen-Ultimate!',
            tone: 'gold',
          },
        };
      }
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
            detail: 'det(A) = 0! Teste Inverse A⁻¹ (Fizzle) oder Rank Restoration.',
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
            detail: 'Kontere mit Ratio / Root Test für riesigen Konterschaden!',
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
            detail: 'Reinige ihn mit Gram-Schmidt für Bonus-Schild!',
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
          title: 'ARENA ZURÜCKGESETZT',
          detail: 'Matrix auf I₂ und Analysis-Stage zurückgesetzt.',
          tone: 'emerald',
        },
      };
    }

    // ── MMORPG POTIONS (Q / W) ─────────────────────────────────────
    case 'USE_POTION': {
      if (state.screen !== 'battle' || state.eigenChallenge) return state;
      if (action.kind === 'hp') {
        if (state.rpg.hpPotions <= 0 || state.playerHp >= state.playerMaxHp) return state;
        const bonus = state.rpg.relics.includes('cauchy_ring') ? 10 : 0;
        const healAmt = 25 + bonus;
        const nextHp = Math.min(state.playerMaxHp, state.playerHp + healAmt);
        const actualHeal = nextHp - state.playerHp;
        return {
          ...state,
          playerHp: nextHp,
          rpg: { ...state.rpg, hpPotions: state.rpg.hpPotions - 1 },
          raidLog: pushRaidLog(state.raidLog, state.turn, `🧪 Heiltrank getrunken (+${actualHeal} HP)`, 'emerald'),
          fxQueue: [
            ...state.fxQueue,
            { id: nextUid('fx'), text: `+${actualHeal} HP`, subtext: 'HEILTRANK', tone: 'emerald', target: 'player' },
          ],
          toast: {
            id: nextUid('toast'),
            title: `HEILTRANK (+${actualHeal} HP)`,
            detail: `Noch ${state.rpg.hpPotions - 1} Heiltränke im Inventar.`,
            tone: 'emerald',
          },
        };
      }
      if (state.rpg.manaPotions <= 0) return state;
      return {
        ...state,
        energy: state.energy + 2,
        rpg: { ...state.rpg, manaPotions: state.rpg.manaPotions - 1 },
        raidLog: pushRaidLog(state.raidLog, state.turn, '⚡ Mana-Elixier gezündet (+2 Energie!)', 'cyan'),
        fxQueue: [
          ...state.fxQueue,
          { id: nextUid('fx'), text: '+2 MANA', subtext: 'ELIXIER', tone: 'cyan', target: 'player' },
        ],
        toast: {
          id: nextUid('toast'),
          title: 'MANA-ELIXIER (+2 ENERGIE)',
          detail: 'Volle Zauberkraft für deine nächste Kombo!',
          tone: 'cyan',
        },
      };
    }

    // ── MMORPG OVERDRIVE ULTIMATE (R) ──────────────────────────────
    case 'USE_OVERDRIVE': {
      if (state.screen !== 'battle' || state.eigenChallenge || state.rpg.overdrive < 100) {
        return state;
      }
      const bossId = state.bossOrder[state.bossIndex] ?? 'nullspace_golem';
      const boss = BOSSES[bossId] ?? BOSSES.nullspace_golem;
      const heroClass = HERO_CLASSES[state.archetype];
      const bonusAtk = state.rpg.attackBonus + (state.rpg.relics.includes('blade_of_eigen') ? 6 : 0);

      let bossHp = state.bossHp;
      let bossShield = state.bossShield;
      let playerShield = state.playerShield;
      let energy = state.energy;
      let linalg = { ...state.linalg };
      let analysis = { ...state.analysis };
      let dmg = 34 + bonusAtk;
      let pierce = false;

      if (state.archetype === 'spectral_vanguard') {
        dmg = 32 + bonusAtk;
        playerShield += 15;
        linalg = { ...linalg, prevMatrix: linalg.matrix, matrix: IDENTITY_MAT, singularLock: false, debuffVector: null };
      } else if (state.archetype === 'series_architect') {
        dmg = 36 + bonusAtk;
        pierce = true;
        analysis = { ...analysis, divergenceStacks: 0 };
      } else {
        dmg = 34 + bonusAtk;
        playerShield += 12;
        energy += 1;
        linalg = { ...linalg, singularLock: false };
        analysis = { ...analysis, divergenceStacks: 0 };
      }

      const hit = applyDamageToBoss(bossHp, bossShield, dmg, pierce);
      bossHp = hit.bossHp;
      bossShield = hit.bossShield;

      const drawn = drawCards(state.drawPile, state.discardPile, state.hand, 2);

      const proof: ProofEntry = {
        id: nextUid('proof'),
        turn: state.turn,
        cardName: heroClass.ultimateName,
        discipline: 'rpg',
        outcome: 'crit',
        summary: `OVERDRIVE ULTIMATE ausgelöst! ${dmg} DMG & +2 Karten gezogen!`,
        linesLatex: [`\\text{LIMIT BREAK} \\implies ${dmg}\\;\\mathrm{DMG}${pierce ? '\\;(\\text{Shield Pierce!})' : ''}`],
      };

      const nextState: GameState = {
        ...state,
        bossHp,
        bossShield,
        playerShield,
        energy,
        drawPile: drawn.drawPile,
        discardPile: drawn.discardPile,
        hand: drawn.hand,
        streak: state.streak + 1,
        rpg: {
          ...state.rpg,
          overdrive: 0,
          comboCount: state.rpg.comboCount + 1,
          bossHitNonce: state.rpg.bossHitNonce + 1,
        },
        linalg,
        analysis,
        proofLog: [proof, ...state.proofLog].slice(0, 30),
        raidLog: pushRaidLog(
          state.raidLog,
          state.turn,
          `🔥 ULTIMATE: ${heroClass.ultimateName} trifft für ${dmg} DMG!`,
          'gold',
        ),
        toast: {
          id: nextUid('toast'),
          title: `⚡ ${heroClass.ultimateName}!`,
          detail: `${dmg} MASSIVER SCHADEN + 2 Karten gezogen!`,
          tone: 'gold',
        },
        fxQueue: [
          ...state.fxQueue,
          {
            id: nextUid('fx'),
            text: `-${dmg} ULT!!`,
            subtext: heroClass.ultimateName,
            tone: 'gold',
            target: 'boss',
            isCrit: true,
          },
        ],
        shakeKind: 'heavy',
        shakeNonce: state.shakeNonce + 1,
        hitstopNonce: state.hitstopNonce + 1,
        stats: {
          ...state.stats,
          crits: state.stats.crits + 1,
          theoremsTriggered: state.stats.theoremsTriggered + 1,
          damageDealt: state.stats.damageDealt + dmg,
        },
      };

      return checkBossDefeated(nextState, boss);
    }

    // ── PLAY CARD ──────────────────────────────────────────────────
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
            title: 'NICHT GENUG MANA',
            detail: `${def.name} benötigt ${def.cost} Energie (nutze Mana-Elixier [W] oder Zug beenden).`,
            tone: 'crimson',
          },
          shakeKind: 'fizzle',
          shakeNonce: state.shakeNonce + 1,
        };
      }

      const nextHand = state.hand.filter((c) => c.uid !== cardInst.uid);
      const nextDiscard = [...state.discardPile, cardInst];
      const nextEnergy =
        state.sandboxMode && state.infiniteEnergy ? state.maxEnergy : state.energy - def.cost;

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

      return resolveStandardCard(state, def, Boolean(cardInst.upgraded), nextHand, nextDiscard, nextEnergy);
    }

    case 'RESOLVE_EIGEN_CHALLENGE': {
      const ch = state.eigenChallenge;
      if (!ch) return state;
      const correct = ch.correctValues.some((v) => Math.abs(v - action.selectedLambda) < 1e-4);

      const boss = BOSSES[state.bossOrder[state.bossIndex]] ?? BOSSES.nullspace_golem;
      let nextBossHp = state.bossHp;
      let nextBossShield = state.bossShield;
      let nextEnergy = state.energy;
      let nextStreak = state.streak;
      let nextStats = { ...state.stats };
      let nextRpg = { ...state.rpg };
      const fx: FloatingFX[] = [];

      let proof: ProofEntry;
      let toastTitle: string;
      let toastDetail: string;
      let toastTone: 'emerald' | 'crimson' | 'gold';
      let shakeKind: GameState['shakeKind'] = 'none';
      let hitstopNonce = state.hitstopNonce;
      let raidLog = state.raidLog;

      if (correct) {
        const dmg = 20 + state.rpg.attackBonus + (state.rpg.relics.includes('blade_of_eigen') ? 10 : 0);
        const hit = applyDamageToBoss(nextBossHp, nextBossShield, dmg, false);
        nextBossHp = hit.bossHp;
        nextBossShield = hit.bossShield;
        nextEnergy = Math.min(state.maxEnergy + 3, state.energy + 2);
        nextStreak += 1;
        nextRpg = {
          ...nextRpg,
          overdrive: addOverdrive(nextRpg, 26),
          comboCount: nextRpg.comboCount + 1,
          bossHitNonce: nextRpg.bossHitNonce + 1,
        };
        nextStats = {
          ...nextStats,
          theoremsTriggered: nextStats.theoremsTriggered + 1,
          crits: nextStats.crits + 1,
          damageDealt: nextStats.damageDealt + dmg,
        };
        hitstopNonce += 1;
        shakeKind = 'heavy';
        toastTitle = `EIGENWERT GEKNACKT · λ = ${fmtNum(action.selectedLambda)}`;
        toastDetail = `+2 Mana, +26% Overdrive & ${dmg} CRIT DMG!`;
        toastTone = 'gold';
        raidLog = pushRaidLog(raidLog, state.turn, `💥 Eigenwert λ=${fmtNum(action.selectedLambda)} gelöst → ${dmg} CRIT!`, 'gold');
        fx.push(
          { id: nextUid('fx'), text: `-${dmg} CRIT!`, subtext: `λ = ${fmtNum(action.selectedLambda)}`, tone: 'gold', target: 'boss', isCrit: true },
          { id: nextUid('fx'), text: '+2 MANA', tone: 'cyan', target: 'player' },
        );
        proof = {
          id: nextUid('proof'),
          turn: state.turn,
          cardName: 'Char. Polynomial',
          discipline: 'linalg',
          outcome: 'crit',
          summary: `Eigenwert λ = ${fmtNum(action.selectedLambda)} korrekt (+2 Mana, ${dmg} CRIT).`,
          linesLatex: [
            `A = ${formatMatrixLatex(ch.matrix, 1)},\\quad \\mathrm{tr}(A) = ${fmtNum(ch.trace)},\\; \\det(A) = ${fmtNum(ch.det)}`,
            `${ch.polyLatex} \\implies \\lambda \\in \\{${ch.correctValues.map((v) => fmtNum(v)).join(', ')}\\}`,
          ],
        };
      } else {
        nextStreak = 0;
        nextRpg = { ...nextRpg, comboCount: 0 };
        nextStats = { ...nextStats, fizzles: nextStats.fizzles + 1 };
        shakeKind = 'fizzle';
        toastTitle = `DANEBEN · λ ≠ ${fmtNum(action.selectedLambda)}`;
        toastDetail = `Echte Eigenwerte: λ ∈ {${ch.correctValues.map((v) => fmtNum(v)).join(', ')}}.`;
        toastTone = 'crimson';
        raidLog = pushRaidLog(raidLog, state.turn, `❌ Char. Polynom verfehlt (λ ∈ {${ch.correctValues.join(', ')}})`, 'crimson');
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
          summary: `λ = ${fmtNum(action.selectedLambda)} erfüllt det(A - λI) = 0 nicht.`,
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
        rpg: nextRpg,
        proofLog: [proof, ...state.proofLog].slice(0, 30),
        raidLog,
        toast: { id: nextUid('toast'), title: toastTitle, detail: toastDetail, tone: toastTone },
        fxQueue: [...state.fxQueue, ...fx],
        shakeKind,
        shakeNonce: state.shakeNonce + 1,
        hitstopNonce,
        stats: nextStats,
      };

      return checkBossDefeated(updated, boss);
    }

    case 'END_TURN': {
      if (state.screen !== 'battle' || state.eigenChallenge) return state;
      return resolveEndTurn(state, action.parryResult ?? 'miss');
    }

    case 'PICK_REWARD': {
      if (state.screen !== 'reward') return state;
      const nextDeck: DeckEntry[] = action.cardDefId
        ? [...state.masterDeck, { defId: action.cardDefId }]
        : [...state.masterDeck];
      const nextBossIndex = state.bossIndex + 1;
      if (nextBossIndex >= state.bossOrder.length) {
        return { ...state, screen: 'victory', masterDeck: nextDeck };
      }

      // Open Tavern Camp between Raid encounters so players can spend Gold, forge +1 cards & heal!
      const unownedRelics = shuffle(
        ALL_RELIC_IDS.filter((id) => !state.rpg.relics.includes(id)),
      ).slice(0, 3);

      return {
        ...state,
        screen: 'tavern',
        masterDeck: nextDeck,
        tavernShopRelics: unownedRelics,
        tavernVisitedAfterBoss: state.bossIndex,
      };
    }

    // ── TAVERN / MERCHANT CAMP ACTIONS ─────────────────────────────
    case 'TAVERN_HEAL': {
      if (state.screen !== 'tavern') return state;
      const cost = 15;
      if (state.rpg.gold < cost || state.playerHp >= state.playerMaxHp) return state;
      const nextHp = Math.min(state.playerMaxHp, state.playerHp + 35);
      return {
        ...state,
        playerHp: nextHp,
        rpg: { ...state.rpg, gold: state.rpg.gold - cost },
      };
    }

    case 'TAVERN_BUY_RELIC': {
      if (state.screen !== 'tavern') return state;
      const relic = RELICS[action.relicId];
      if (!relic || state.rpg.relics.includes(relic.id) || state.rpg.gold < relic.cost) {
        return state;
      }
      return {
        ...state,
        rpg: {
          ...state.rpg,
          gold: state.rpg.gold - relic.cost,
          relics: [...state.rpg.relics, relic.id],
        },
        tavernShopRelics: state.tavernShopRelics.filter((id) => id !== relic.id),
      };
    }

    case 'TAVERN_BUY_POTION': {
      if (state.screen !== 'tavern') return state;
      const cost = action.kind === 'hp' ? 18 : 22;
      if (state.rpg.gold < cost) return state;
      return {
        ...state,
        rpg: {
          ...state.rpg,
          gold: state.rpg.gold - cost,
          hpPotions: action.kind === 'hp' ? state.rpg.hpPotions + 1 : state.rpg.hpPotions,
          manaPotions: action.kind === 'mana' ? state.rpg.manaPotions + 1 : state.rpg.manaPotions,
        },
      };
    }

    case 'TAVERN_FORGE_CARD': {
      if (state.screen !== 'tavern') return state;
      const cost = 25;
      const target = state.masterDeck[action.deckIndex];
      if (!target || target.upgraded || state.rpg.gold < cost) return state;
      const nextDeck = state.masterDeck.map((entry, idx) =>
        idx === action.deckIndex ? { ...entry, upgraded: true } : entry,
      );
      return {
        ...state,
        masterDeck: nextDeck,
        rpg: { ...state.rpg, gold: state.rpg.gold - cost },
      };
    }

    case 'TAVERN_CONTINUE_RAID': {
      if (state.screen !== 'tavern') return state;
      const nextBossIndex = state.bossIndex + 1;
      if (nextBossIndex >= state.bossOrder.length) {
        return { ...state, screen: 'victory' };
      }
      return createCombatStateForBoss(
        state.archetype,
        state.difficulty,
        nextBossIndex,
        state.masterDeck,
        state.stats,
        state.rpg,
        state.sandboxMode,
        Math.min(state.playerMaxHp, state.playerHp + 12), // Small campfire regen on departure
        state.playerMaxHp,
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
  upgraded: boolean,
  nextHand: CardInstance[],
  nextDiscard: CardInstance[],
  initialNextEnergy: number,
): GameState {
  const bossId = state.bossOrder[state.bossIndex] ?? 'nullspace_golem';
  const boss = BOSSES[bossId] ?? BOSSES.nullspace_golem;

  let drawPile = [...state.drawPile];
  let discardPile = [...nextDiscard];
  let hand = [...nextHand];

  let bossHp = state.bossHp;
  let bossShield = state.bossShield;
  let playerHp = state.playerHp;
  let playerShield = state.playerShield;
  let energy = initialNextEnergy;
  let streak = state.streak;

  let linalg = { ...state.linalg };
  let analysis = { ...state.analysis };
  let rpg = { ...state.rpg };
  let raidLog = state.raidLog;

  let stats = bumpConcept(
    { ...state.stats, cardsPlayed: state.stats.cardsPlayed + 1 },
    def.topicLabel,
  );

  // Track monotone sequence across played cards
  const nextMonoHistory = [...analysis.monotoneHistory, def.sequenceValue].slice(-5);
  const monoCheck = checkMonotonicity(nextMonoHistory);
  analysis.monotoneHistory = monoCheck.isMonotone ? nextMonoHistory : [def.sequenceValue];

  // Combo & Overdrive charge
  rpg.comboCount += 1;
  rpg.overdrive = addOverdrive(rpg, 12);

  // Hero Class Passives!
  const fx: FloatingFX[] = [];
  let classBonusDmg = 0;

  if (state.archetype === 'spectral_vanguard' && def.kind === 'matrix') {
    playerShield += 3;
    rpg.overdrive = addOverdrive(rpg, 8);
  } else if (state.archetype === 'series_architect' && def.discipline === 'analysis') {
    rpg.analysisCastCounter += 1;
    if (rpg.analysisCastCounter % 3 === 0) {
      energy += 1;
      rpg.overdrive = addOverdrive(rpg, 10);
      fx.push({ id: nextUid('fx'), text: '+1 MANA', subtext: 'CHRONO PASSIVE', tone: 'amber', target: 'player' });
    }
  } else if (
    state.archetype === 'mixed_exam' &&
    rpg.lastDisciplinePlayed &&
    rpg.lastDisciplinePlayed !== def.discipline
  ) {
    classBonusDmg = 5;
    rpg.overdrive = addOverdrive(rpg, 10);
    fx.push({ id: nextUid('fx'), text: '+5 RESONANZ', subtext: 'DUAL MAGE', tone: 'emerald', target: 'stage' });
  }
  rpg.lastDisciplinePlayed = def.discipline;

  // Relic + Level + Upgrade bonuses
  const relicFlatAtk = rpg.relics.includes('blade_of_eigen') ? 4 : 0;
  const comboFire = rpg.relics.includes('gauss_gauntlet') && rpg.comboCount >= 3 ? 5 : 0;
  const upgDmg = upgraded ? 5 : 0;
  const upgShd = upgraded ? 4 : 0;
  const totalFlatAtk = rpg.attackBonus + relicFlatAtk + comboFire + upgDmg + classBonusDmg;
  const totalFlatShd = (rpg.relics.includes('aegis_rank_two') ? 2 : 0) + upgShd;

  let proofLines: string[] = [];
  let proofSummary = '';
  let proofOutcome: ProofEntry['outcome'] = 'success';
  let toastTitle = `${def.name.toUpperCase()}${upgraded ? ' +1' : ''}`;
  let toastDetail = '';
  let toastTone: 'cyan' | 'amber' | 'crimson' | 'emerald' | 'gold' =
    def.discipline === 'linalg' ? 'cyan' : 'amber';
  let shakeKind: GameState['shakeKind'] = 'none';
  let shakeNonce = state.shakeNonce;
  let hitstopNonce = state.hitstopNonce;

  const isAnalysisAttack =
    def.discipline === 'analysis' && (def.kind === 'attack' || def.id === 'differentiate');
  const chainMult =
    def.discipline === 'analysis' && analysis.chainRuleActive && def.id !== 'chain_rule' ? 2 : 1;
  const diffBuff = isAnalysisAttack && def.id !== 'differentiate' ? analysis.derivativeBuff : 0;

  if (def.discipline === 'analysis' && def.id !== 'chain_rule' && analysis.chainRuleActive) {
    analysis.chainRuleActive = false;
  }
  if (diffBuff > 0) {
    analysis.derivativeBuff = 0;
  }

  const fn = getAnalysisFunctionById(analysis.functionId);

  const dealHit = (
    baseDmg: number,
    opts?: { pierce?: boolean; crit?: boolean; subtext?: string; tone?: FloatingFX['tone'] },
  ) => {
    const critRelic = opts?.crit && rpg.relics.includes('blade_of_eigen') ? 6 : 0;
    const finalDmg = Math.max(0, Math.round(baseDmg + totalFlatAtk + critRelic));
    const hit = applyDamageToBoss(bossHp, bossShield, finalDmg, Boolean(opts?.pierce));
    bossHp = hit.bossHp;
    bossShield = hit.bossShield;
    rpg.bossHitNonce += 1;
    stats = { ...stats, damageDealt: stats.damageDealt + finalDmg };

    if (opts?.crit) {
      stats = { ...stats, crits: stats.crits + 1, theoremsTriggered: stats.theoremsTriggered + 1 };
      streak += 1;
      rpg.overdrive = addOverdrive(rpg, 14);
      shakeKind = 'heavy';
      shakeNonce += 1;
      hitstopNonce += 1;
      if (rpg.relics.includes('euler_crown')) {
        playerHp = Math.min(state.playerMaxHp, playerHp + 5);
        energy += 1;
        fx.push({ id: nextUid('fx'), text: '+5 HP · +1 MANA', subtext: 'EULER CROWN', tone: 'gold', target: 'player' });
      }
    }

    raidLog = pushRaidLog(
      raidLog,
      state.turn,
      `${opts?.crit ? '💥 CRIT ' : '⚔️ '}${def.name}: ${finalDmg} DMG${opts?.subtext ? ` (${opts.subtext})` : ''}`,
      opts?.crit ? 'gold' : def.discipline === 'linalg' ? 'cyan' : 'amber',
    );

    fx.push({
      id: nextUid('fx'),
      text: opts?.crit ? `-${finalDmg} CRIT!` : `-${finalDmg}`,
      subtext: opts?.subtext,
      tone: opts?.tone ?? (opts?.crit ? 'gold' : def.discipline === 'linalg' ? 'cyan' : 'amber'),
      target: 'boss',
      isCrit: opts?.crit,
    });
    return finalDmg;
  };

  const gainShield = (baseAmount: number, subtext?: string) => {
    const amt = Math.max(0, Math.round(baseAmount + totalFlatShd));
    playerShield += amt;
    raidLog = pushRaidLog(raidLog, state.turn, `🛡️ ${def.name}: +${amt} Schild`, 'emerald');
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
    case 'linear_combination': {
      const targetAxis: Vec2 = [1, 0.7];
      const nextVec = linearCombination(0.8, linalg.activeVector, 0.9, targetAxis);
      const capped: Vec2 =
        vecNorm(nextVec) > 2.6
          ? [nextVec[0] * (2.6 / vecNorm(nextVec)), nextVec[1] * (2.6 / vecNorm(nextVec))]
          : nextVec;
      const baseDmg = Math.round(7 + 3 * vecNorm(capped));
      linalg = { ...linalg, activeVector: capped };
      const dealt = dealHit(baseDmg, { subtext: `‖v‖ = ${fmtNum(vecNorm(capped))}` });
      toastDetail = `Vektor v gestärkt → ${dealt} DMG!`;
      proofSummary = `Linearkombination erhöhte ‖v‖ auf ${fmtNum(vecNorm(capped))} (${dealt} DMG).`;
      proofLines = [
        `v' = 0.8\\,${formatVecLatex(state.linalg.activeVector)} + 0.9\\,${formatVecLatex(targetAxis)} = ${formatVecLatex(capped)}`,
        `\\|v'\\|_2 = ${fmtNum(vecNorm(capped))} \\implies \\mathrm{DMG} = ${dealt}`,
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
      toastDetail = `v auf Eigenvektor (λ=${fmtNum(bossEig.eigenvalues[0] ?? 1)}) eingerastet! +1 Karte.`;
      proofOutcome = 'shield';
      proofSummary = 'Basiswechsel richtete v exakt auf den Boss-Eigenvektor aus — bereit für Eigen-Strike!';
      proofLines = [
        `A_{\\mathrm{boss}} v = \\lambda v,\\quad \\lambda_1 = ${fmtNum(bossEig.eigenvalues[0] ?? 1)}`,
        `v \\leftarrow ${formatVecLatex(alignedVec)} \\in E_{\\lambda_1}`,
      ];
      fx.push({ id: nextUid('fx'), text: 'EIGEN ALIGN', subtext: '+1 KARTE', tone: 'emerald', target: 'stage' });
      break;
    }

    case 'subspace_shield': {
      const rk = matrixRank(linalg.matrix, 1e-2);
      const nul = nullity(linalg.matrix, 1e-2);
      const shd = nul > 0 ? 7 + 14 * nul : 7 + 5 * rk;
      const gained = gainShield(shd, nul > 0 ? `dim ker=${nul}` : `rg(A)=${rk}`);
      toastTone = 'emerald';
      toastDetail = nul > 0 ? `Kern-Energie (dim ker=${nul}) → +${gained} Schild!` : `Voller Rang (rg=${rk}) → +${gained} Schild.`;
      proofOutcome = 'shield';
      proofSummary = `Rangsatz: dim ker(A) + rg(A) = ${nul} + ${rk} = 2 → +${gained} Schild.`;
      proofLines = [
        `\\mathrm{rg}(A) = ${rk},\\quad \\dim\\ker(A) = ${nul}`,
        `\\dim\\ker(A) + \\mathrm{rg}(A) = ${nul} + ${rk} = 2 \\implies +${gained}\\;\\mathrm{Schild}`,
      ];
      break;
    }

    case 'gram_schmidt': {
      const v2: Vec2 = linalg.debuffVector ?? [1.1, 1.3];
      const gs = gramSchmidt2D(linalg.activeVector, v2);
      const hadDebuff = Boolean(linalg.debuffVector);
      const baseShd = Math.round(10 + gs.residualNorm * (hadDebuff ? 4.5 : 2.5));
      linalg = {
        ...linalg,
        activeVector: [roundClean(gs.u1[0] * 1.6, 2), roundClean(gs.u1[1] * 1.6, 2)],
        debuffVector: null,
      };
      const gained = gainShield(baseShd, hadDebuff ? 'SKEW GEREINIGT' : 'ORTHOGONAL');
      if (hadDebuff) {
        stats = { ...stats, theoremsTriggered: stats.theoremsTriggered + 1 };
        streak += 1;
      }
      toastTone = 'emerald';
      toastDetail = hadDebuff
        ? `Skew-Debuff gereinigt! +${gained} Schild!`
        : `Basis orthogonalisiert → +${gained} Schild.`;
      proofOutcome = hadDebuff ? 'counter' : 'shield';
      proofSummary = `Gram-Schmidt orthogonalisierte v₂ gegen u₁ (‖w₂‖ = ${fmtNum(gs.residualNorm)}).`;
      proofLines = [
        `w_2 = v_2 - \\langle v_2, u_1 \\rangle u_1 = ${formatVecLatex(gs.orthogonalResidual)}`,
        `\\langle u_1, u_2 \\rangle = 0,\\quad \\|w_2\\|_2 = ${fmtNum(gs.residualNorm)} \\implies +${gained}\\;\\mathrm{Schild}`,
      ];
      break;
    }

    case 'shear_matrix': {
      const S = shearMatrix(1.0);
      const nextMat = clampMatrixForArena(matMul(S, linalg.matrix));
      const detBefore = determinant(linalg.matrix);
      const detAfter = determinant(nextMat);
      const baseDmg = Math.round(4 * frobeniusNorm(nextMat));
      linalg = {
        ...linalg,
        prevMatrix: linalg.matrix,
        matrix: nextMat,
        activeVector: matVec(S, linalg.activeVector),
        lastMatrixPlayed: { name: 'Shear S', matrix: S },
        matrixChainCount: linalg.matrixChainCount + 1,
      };
      const dealt = dealHit(baseDmg, { subtext: `‖A‖=${fmtNum(frobeniusNorm(nextMat))}` });
      toastDetail = `Scherung S (det bleibt ${fmtNum(detAfter)}) → ${dealt} DMG!`;
      proofSummary = `Scherung erhält det(A) und erhöht die Frobenius-Norm.`;
      proofLines = [
        `A' = S \\cdot A = ${formatMatrixLatex(S, 1)} \\cdot ${formatMatrixLatex(state.linalg.matrix)} = ${formatMatrixLatex(nextMat)}`,
        `\\det(S) = 1 \\implies \\det(A') = ${fmtNum(detAfter)} \\;(\\text{vorher: } ${fmtNum(detBefore)})`,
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
      const dealt = dealHit(6, { subtext: 'SO(2) · 45°' });
      const gained = gainShield(5, 'ISOMETRIE');
      toastDetail = `Raum um 45° gedreht → ${dealt} DMG + ${gained} Schild.`;
      proofSummary = `Orthogonale Rotation R₄₅ erhält Länge und Determinante.`;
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
      const baseDmg = Math.round(5 * frobeniusNorm(nextMat));
      linalg = {
        ...linalg,
        prevMatrix: linalg.matrix,
        matrix: nextMat,
        lastMatrixPlayed: { name: 'Scale D', matrix: D },
        matrixChainCount: linalg.matrixChainCount + 1,
      };
      const dealt = dealHit(baseDmg, { subtext: `|det|=${fmtNum(Math.abs(detAfter))}` });
      toastDetail = `Arena skaliert (|det| = ${fmtNum(Math.abs(detAfter))}) → ${dealt} DMG!`;
      proofSummary = `Diagonale Skalierung multiplizierte det(A) mit 2.08.`;
      proofLines = [
        `\\det(D \\cdot A) = 2.08 \\cdot ${fmtNum(determinant(state.linalg.matrix))} = ${fmtNum(detAfter)}`,
        `\\|A'\\|_F = ${fmtNum(frobeniusNorm(nextMat))} \\implies \\mathrm{DMG} = ${dealt}`,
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
      const baseDmg = Math.round(9 + 3 * frobeniusNorm(nextMat) + nonCommBonus);

      linalg = {
        ...linalg,
        prevMatrix: linalg.matrix,
        matrix: nextMat,
        lastMatrixPlayed: { name: 'Prod B', matrix: B },
        matrixChainCount: linalg.matrixChainCount + 1,
      };
      const dealt = dealHit(baseDmg, {
        crit: nonCommBonus > 0,
        subtext: nonCommBonus > 0 ? 'B·A ≠ A·B!' : 'MATRIX MUL',
        tone: nonCommBonus > 0 ? 'gold' : 'cyan',
      });
      toastTone = nonCommBonus > 0 ? 'gold' : 'cyan';
      toastDetail =
        nonCommBonus > 0
          ? `Nicht-kommutative Kombo! ‖BA-AB‖=${fmtNum(comm)} → ${dealt} CRIT DMG!`
          : `Produkt B·A ausgeführt (${dealt} DMG). Kette nach einer Matrix für Bonus!`;
      proofOutcome = nonCommBonus > 0 ? 'crit' : 'success';
      proofSummary =
        nonCommBonus > 0
          ? `Nicht-kommutative Matrixkette (‖[B,A]‖ = ${fmtNum(comm)}) traf für ${dealt} CRIT!`
          : `Matrixprodukt B·A angewandt.`;
      proofLines = [
        `A' = B \\cdot A = ${formatMatrixLatex(nextMat)}`,
        nonCommBonus > 0
          ? `\\|B \\cdot M - M \\cdot B\\|_F = ${fmtNum(comm)} > 0 \\implies \\text{Combo-Crit!}`
          : `\\det(B \\cdot A) = ${fmtNum(determinant(nextMat))}`,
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
      const gained = gainShield(9, sym ? 'SYMMETRISCH' : 'GESPIEGELT');
      if (sym) {
        const dealt = dealHit(14, { crit: true, subtext: 'Aᵀ = A!', tone: 'gold' });
        toastTone = 'gold';
        toastDetail = `Symmetrie-Bonus (Aᵀ = A)! ${dealt} CRIT DMG + ${gained} Schild!`;
        proofOutcome = 'crit';
        proofSummary = `Spektralsatz: Symmetrische Matrix Aᵀ = A löste ${dealt} CRIT DMG aus!`;
        proofLines = [
          `A^T = ${formatMatrixLatex(AT)} = A \\implies \\lambda \\in \\mathbb{R} \\;(${dealt}\\text{ CRIT})`,
        ];
      } else {
        toastDetail = `A ↦ Aᵀ transponiert → +${gained} Schild.`;
        proofOutcome = 'shield';
        proofSummary = `Transposition erhielt det(Aᵀ) = det(A) = ${fmtNum(determinant(AT))}.`;
        proofLines = [`A^T = ${formatMatrixLatex(AT)},\\quad \\det(A^T) = ${fmtNum(determinant(AT))}`];
      }
      break;
    }

    case 'inverse_matrix': {
      const det = determinant(linalg.matrix);
      const inv = inverse(linalg.matrix, 1e-2);
      if (!inv) {
        stats = { ...stats, fizzles: stats.fizzles + 1 };
        streak = 0;
        rpg.comboCount = 0;
        shakeKind = 'fizzle';
        shakeNonce += 1;
        toastTone = 'crimson';
        toastTitle = 'SINGULÄRER FIZZLE · det(A) = 0';
        toastDetail = 'A ist NICHT invertierbar! Stelle zuerst vollen Rang wieder her.';
        proofOutcome = 'fizzle';
        proofSummary = 'Inverse gescheitert: det(A) = ad - bc = 0 ⇒ A⁻¹ existiert nicht.';
        proofLines = [
          `A = ${formatMatrixLatex(linalg.matrix)}`,
          `\\det(A) = ${fmtNum(det)} = 0 \\implies A^{-1} \\text{ existiert nicht!}`,
        ];
        raidLog = pushRaidLog(raidLog, state.turn, '❌ Inverse A⁻¹ gefizzelt — det(A) = 0!', 'crimson');
        fx.push({ id: nextUid('fx'), text: 'FIZZLE!', subtext: 'det(A) = 0', tone: 'crimson', target: 'stage' });
      } else {
        const clampedInv = clampMatrixForArena(inv);
        linalg = {
          ...linalg,
          prevMatrix: linalg.matrix,
          matrix: clampedInv,
          debuffVector: null,
          lastMatrixPlayed: { name: 'A⁻¹', matrix: clampedInv },
        };
        const dealt = dealHit(16, { subtext: `det=${fmtNum(det)}≠0` });
        const gained = gainShield(8, 'INVERTIERT');
        stats = { ...stats, theoremsTriggered: stats.theoremsTriggered + 1 };
        toastTone = 'emerald';
        toastDetail = `A invertiert! ${dealt} DMG + ${gained} Schild.`;
        proofOutcome = 'counter';
        proofSummary = `Matrix mit det(A) = ${fmtNum(det)} ≠ 0 erfolgreich invertiert.`;
        proofLines = [
          `\\det(A) = ${fmtNum(det)} \\neq 0 \\implies A \\in GL_2(\\mathbb{R})`,
          `A^{-1} = ${formatMatrixLatex(clampedInv)}`,
        ];
      }
      break;
    }

    case 'determinant_burst': {
      const det = determinant(linalg.matrix);
      const absDet = Math.abs(det);
      const baseDmg = Math.round(8 + 7 * absDet);
      const isCrit = absDet >= 2.0;
      const dealt = dealHit(baseDmg, { crit: isCrit, subtext: `|det(A)| = ${fmtNum(absDet)}` });
      toastTone = isCrit ? 'gold' : absDet < 0.05 ? 'crimson' : 'cyan';
      toastDetail =
        absDet < 0.05
          ? `det = 0! Nur Basisschaden (${dealt} DMG). Skaliere die Matrix zuerst!`
          : `Parallelogramm-Fläche |det|=${fmtNum(absDet)} explodiert für ${dealt} DMG!`;
      proofOutcome = isCrit ? 'crit' : absDet < 0.05 ? 'fizzle' : 'success';
      proofSummary = `Determinanten-Fläche |ad - bc| = ${fmtNum(absDet)} ergab ${dealt} DMG.`;
      proofLines = [
        `\\det(A) = ${fmtNum(det)} \\implies \\mathrm{DMG} = ${dealt}`,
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
      const gained = gainShield(10, wasSingular ? 'LOCK GEBROCHEN!' : 'RANG 2');
      const dealt = dealHit(wasSingular ? 12 : 8, {
        crit: wasSingular,
        subtext: 'rg(A)=2',
        tone: 'emerald',
      });
      if (wasSingular) {
        toastTone = 'emerald';
        toastTitle = 'SINGULAR LOCK GEBROCHEN!';
        toastDetail = `det(A) = ${fmtNum(finalDet)} ≠ 0 wiederhergestellt! +${gained} Schild & ${dealt} DMG!`;
        proofOutcome = 'counter';
      } else {
        toastDetail = `Voller Rang verstärkt: +${gained} Schild & ${dealt} DMG.`;
        proofOutcome = 'shield';
      }
      proofSummary = `Regularisierung A + 0.6·I₂ stellte vollen Rang rg(A) = 2 wieder her.`;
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
      const dealt = dealHit(isCrit ? 23 : 9, {
        crit: isCrit,
        subtext: isCrit ? `Av = ${fmtNum(matched!.eigenvalue ?? 1)}v` : `Δθ=${fmtNum(bossAlign.angleDeg, 0)}°`,
        tone: isCrit ? 'gold' : 'cyan',
      });
      toastTone = isCrit ? 'gold' : 'cyan';
      toastTitle = isCrit ? 'EIGEN-STRIKE KRITISCH!!' : 'EIGEN-STRIKE';
      toastDetail = isCrit
        ? `Volltreffer auf Eigenvektor (λ≈${fmtNum(matched!.eigenvalue ?? 1)}) → ${dealt} CRIT DMG!`
        : `Nicht auf Eigenachse (Δθ=${fmtNum(bossAlign.angleDeg, 0)}°): ${dealt} DMG. Nutze Basis Change!`;
      proofOutcome = isCrit ? 'crit' : 'success';
      proofSummary = isCrit
        ? `Eigenvektor-Gleichung Av = λv erfüllt → 2.5× Kritischer Treffer!`
        : `Aktiver Vektor v weicht um ${fmtNum(bossAlign.angleDeg, 0)}° ab.`;
      proofLines = [
        `v = ${formatVecLatex(linalg.activeVector)},\\quad A v = ${formatVecLatex(bossAlign.transformed)}`,
        isCrit
          ? `Av \\approx ${fmtNum(matched!.eigenvalue ?? 1)}\\,v \\implies 2.5\\times\\text{ CRIT (${dealt} DMG)!}`
          : `\\angle(v, Av) = ${fmtNum(bossAlign.angleDeg, 0)}^\\circ > 16^\\circ`,
      ];
      break;
    }

    // ── ANALYSIS 1 ─────────────────────────────────────────────────
    case 'monotonic_bound': {
      analysis.monotoneActive = true;
      const monoStreak = Math.max(1, checkMonotonicity(analysis.monotoneHistory).streak);
      const gained = gainShield(9 + monoStreak * 4, `MONOTON ×${monoStreak}`);
      toastTone = 'emerald';
      toastDetail = `Monotonie-Barriere aktiv (+${gained} Schild) + automatischer Schild pro Zug!`;
      proofOutcome = 'shield';
      proofSummary = `Monotoniekriterium aktiv (Streak ${monoStreak}) → +${gained} Schild.`;
      proofLines = [
        `\\text{Folge: } (${analysis.monotoneHistory.join(', ')}) \\implies +${gained}\\;\\mathrm{Schild}`,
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
        const dealt = dealHit((26 + diffBuff) * chainMult, { crit: true, subtext: 'lim aₙ = L!', tone: 'gold' });
        toastTone = 'gold';
        toastTitle = 'GRENZWERT-ENTLADUNG!!';
        toastDetail = `Folge erreichte Grenzwert L=26 → ${dealt} CRIT DMG!`;
        proofOutcome = 'crit';
        proofSummary = `Konvergente Folge erreichte Grenzwert-Umgebung → ${dealt} Burst-Schaden!`;
        proofLines = [
          `a_{${nextN}} = ${fmtNum(seq.value)} \\to 26 \\implies ${dealt}\\text{ CRIT DMG!}`,
        ];
      } else {
        const dealt = dealHit((7 + diffBuff) * chainMult, { subtext: `n=${nextN}/3` });
        toastDetail = `Folge geladen auf n=${nextN}/3 (${dealt} DMG).`;
        proofSummary = `Folgenglied erhöht auf n = ${nextN} (Explosion bei n = 3).`;
        proofLines = [`a_{${nextN}} = 26\\left(1 - \\frac{1}{${nextN + 1}}\\right) = ${fmtNum(seq.value)}`];
      }
      break;
    }

    case 'geometric_series': {
      const gs = geometricSeries(6, 0.6, 4);
      const baseSum = Math.round(gs.partialSums[gs.partialSums.length - 1]);
      const convBonus = gs.converges ? 6 : 0;
      analysis.seriesBars = gs.partialSums;
      analysis.seriesLimit = gs.exactLimit;
      analysis.partialSumCharge += 4;

      const dealt = dealHit((baseSum + convBonus + diffBuff) * chainMult, {
        crit: gs.converges && chainMult > 1,
        subtext: '4 HITS · |q|=0.6',
        tone: 'amber',
      });
      toastTone = 'emerald';
      toastDetail = `Geometrische Reihe (4 Treffer + Konvergenz-Finisher) → ${dealt} DMG!`;
      proofOutcome = 'crit';
      proofSummary = `|q| = 0.6 < 1 garantiert Konvergenz gegen S∞ = ${fmtNum(gs.exactLimit ?? 15)}.`;
      proofLines = [
        `|q| = 0.6 < 1 \\implies \\sum_{k=0}^{\\infty} 6(0.6)^k = ${fmtNum(gs.exactLimit ?? 15)} \\;(${dealt}\\text{ DMG})`,
      ];
      break;
    }

    case 'partial_sum': {
      const N = state.cardsPlayedThisTurn + 1;
      const raw = 8 + state.cardsPlayedThisTurn * 6 + analysis.partialSumCharge + diffBuff;
      analysis.seriesBars = Array.from({ length: N }, (_, i) => 8 + i * 6);
      analysis.seriesLimit = null;
      analysis.partialSumCharge = 0;

      const dealt = dealHit(raw * chainMult, { crit: N >= 3 || chainMult > 1, subtext: `S_${N} SUM`, tone: 'amber' });
      toastDetail = `Partialsumme S_${N} aus ${N} Zügen entfesselt → ${dealt} DMG!`;
      proofOutcome = N >= 3 ? 'crit' : 'success';
      proofSummary = `Partialsumme bündelte ${N} Züge zu ${dealt} DMG.`;
      proofLines = [`S_{${N}} = \\sum_{k=1}^{${N}} c_k = ${dealt}`];
      break;
    }

    case 'ratio_root_test': {
      const stacks = analysis.divergenceStacks;
      const testRes = ratioTest(0.5);
      if (stacks > 0) {
        const dealt = dealHit(stacks * 7 * chainMult, { crit: true, subtext: 'KONVERGENZ-KONTER', tone: 'gold' });
        const gained = gainShield(6 + stacks * 2, 'GEREINIGT');
        analysis.divergenceStacks = 0;
        toastTone = 'gold';
        toastTitle = 'DIVERGENZ NEUTRALISIERT!';
        toastDetail = `${stacks} Stacks gereinigt → ${dealt} CRIT DMG + ${gained} Schild!`;
        proofOutcome = 'counter';
        proofSummary = `Quotientenkriterium (L=0.5 < 1) vernichtete ${stacks} Divergenz-Stacks!`;
        proofLines = [
          `${testRes.latex} \\implies \\text{absolut konvergent!}`,
          `${stacks}\\text{ Stacks} \\implies ${dealt}\\text{ DMG} + ${gained}\\text{ Schild}`,
        ];
      } else {
        const gained = gainShield(6, 'L = 0.5 < 1');
        const dealt = dealHit(5 * chainMult, { subtext: 'RATIO TEST' });
        toastDetail = `Konvergenz bestätigt: +${gained} Schild & ${dealt} DMG.`;
        proofOutcome = 'shield';
        proofSummary = `Quotientenkriterium bereit zum Kontern von Divergenz-Flüchen.`;
        proofLines = [`${testRes.latex} \\implies \\text{konvergent}`];
      }
      break;
    }

    case 'epsilon_delta_ward': {
      const eps = 1.35;
      const delta = computeDeltaForEpsilon(fn, analysis.x0, eps);
      analysis.epsilonWard = { epsilon: eps, delta };
      const gained = gainShield(7, `δ = ${fmtNum(delta)}`);
      stats = { ...stats, theoremsTriggered: stats.theoremsTriggered + 1 };
      toastTone = 'emerald';
      toastDetail = `ε-δ Schild aktiv (δ=${fmtNum(delta)}): Negiert Boss-Angriffe mit δ ≤ ${fmtNum(delta)} komplett (+${gained} SHD)!`;
      proofOutcome = 'shield';
      proofSummary = `Stetigkeits-Barriere um x₀ = ${fmtNum(analysis.x0)} aktiv (δ = ${fmtNum(delta)}).`;
      proofLines = [
        `|x - ${fmtNum(analysis.x0)}| < ${fmtNum(delta)} \\implies |f(x) - f(${fmtNum(analysis.x0)})| < ${fmtNum(eps)}`,
      ];
      break;
    }

    case 'ivt_strike': {
      const a = roundClean(analysis.x0 - 1.35, 2);
      const b = roundClean(analysis.x0 + 1.35, 2);
      const ivt = checkIVT(fn, a, b);
      if (ivt.hasZeroCrossing) {
        analysis.lastIVTRoot = ivt.rootApprox;
        analysis.prevX0 = analysis.x0;
        analysis.x0 = ivt.rootApprox ?? analysis.x0;
        const dealt = dealHit((16 + diffBuff) * chainMult, { pierce: true, crit: true, subtext: 'SCHILD-DURCHBRUCH!', tone: 'gold' });
        toastTone = 'gold';
        toastTitle = 'ZWISCHENWERTSATZ-DURCHBRUCH!!';
        toastDetail = `Nullstelle c≈${fmtNum(ivt.rootApprox ?? 0)} gefunden → ${dealt} PIERCING CRIT DMG!`;
        proofOutcome = 'crit';
        proofSummary = `Zwischenwertsatz garantierte Nullstelle c ≈ ${fmtNum(ivt.rootApprox ?? 0)} — Schild durchbrochen!`;
        proofLines = [
          `f(${fmtNum(a)})\\cdot f(${fmtNum(b)}) < 0 \\implies \\exists c \\approx ${fmtNum(ivt.rootApprox ?? 0)}: f(c)=0`,
        ];
      } else {
        const dealt = dealHit((8 + diffBuff) * chainMult, { subtext: 'KEIN VORZEICHENW.' });
        toastDetail = `Kein Nullstellen-Übergang auf [${fmtNum(a)}, ${fmtNum(b)}]: ${dealt} DMG.`;
        proofSummary = `Kein Vorzeichenwechsel im Intervall — Basisschaden.`;
        proofLines = [`f(${fmtNum(a)}) = ${fmtNum(ivt.fa)},\\quad f(${fmtNum(b)}) = ${fmtNum(ivt.fb)}`];
      }
      break;
    }

    case 'differentiate': {
      const tan = tangentLineAt(fn, analysis.x0);
      const absSlope = Math.abs(tan.slope);
      const buff = Math.round(Math.max(3, absSlope * 4) * chainMult);
      analysis.derivativeBuff += buff;
      analysis.tangentFlashAt = Date.now();
      analysis.partialSumCharge += 4;
      const dealt = dealHit((5 + 3 * absSlope) * chainMult, { subtext: `f'=${fmtNum(tan.slope)}` });
      fx.push({ id: nextUid('fx'), text: `+${buff} NEXT`, subtext: 'TANGENT BUFF', tone: 'amber', target: 'stage' });
      toastDetail = `Tangentensteigung f'=${fmtNum(tan.slope)} → ${dealt} DMG & +${buff} auf nächsten Angriff!`;
      proofSummary = `Ableitung bei x₀=${fmtNum(analysis.x0)} verstärkte nächsten Zauber um +${buff}.`;
      proofLines = [`${fn.derivativeLatex},\\quad f'(${fmtNum(analysis.x0)}) = ${fmtNum(tan.slope)}`];
      break;
    }

    case 'chain_rule': {
      const cr = evaluateChainRule(fn, analysis.x0);
      const chained = analysis.analysisCardsPlayedThisTurn > 0;
      analysis.chainRuleActive = true;
      analysis.partialSumCharge += 5;
      if (chained) {
        const dealt = dealHit(7 + Math.min(10, Math.abs(cr.chainDerivative) * 2), { crit: true, subtext: '×2 NÄCHSTE KARTE', tone: 'gold' });
        toastTone = 'gold';
        toastDetail = `Kettenregel-Kombo! ${dealt} CRIT DMG & nächster Analysis-Zauber ×2!`;
        proofOutcome = 'crit';
      } else {
        fx.push({ id: nextUid('fx'), text: '×2 COMBO', subtext: 'KETTENREGEL', tone: 'amber', target: 'stage' });
        toastDetail = `Kettenregel aktiv! Dein nächster Analysis-Zauber skaliert ×2.`;
        proofOutcome = 'shield';
      }
      proofSummary = `Kettenregel (g∘f)'(x₀) = ${fmtNum(cr.chainDerivative)} aktiviert ×2 Multiplikator.`;
      proofLines = [cr.latex];
      break;
    }

    case 'extrema_hunter': {
      const ext = checkExtrema(fn, analysis.x0, 0.38);
      if (ext.isExtremum) {
        const dealt = dealHit((27 + diffBuff) * chainMult, { crit: true, subtext: `LOKALES ${ext.kind.toUpperCase()}!`, tone: 'gold' });
        toastTone = 'gold';
        toastTitle = `EXTREMA-VOLLTREFFER (${ext.kind.toUpperCase()})!!`;
        toastDetail = `f'(${fmtNum(analysis.x0)}) ≈ 0 → Vernichtender ${dealt} CRIT DMG!`;
        proofOutcome = 'crit';
        proofSummary = `Lokales ${ext.kind} bei x₀=${fmtNum(analysis.x0)} getroffen → 3× Kritischer Treffer!`;
        proofLines = [
          `f'(${fmtNum(analysis.x0)}) = ${fmtNum(ext.slope)} \\approx 0,\\quad f''(${fmtNum(analysis.x0)}) = ${fmtNum(ext.curvature)}`,
        ];
      } else {
        const dealt = dealHit((9 + diffBuff) * chainMult, { subtext: `f'=${fmtNum(ext.slope)}` });
        toastDetail = `Steigung f'=${fmtNum(ext.slope)} ≠ 0 (${dealt} DMG). Nutze Domain Shift für x*=${fmtNum(ext.nearestCriticalPoint)}!`;
        proofSummary = `Kein Extremum bei x₀=${fmtNum(analysis.x0)} (nächstes bei x*=${fmtNum(ext.nearestCriticalPoint)}).`;
        proofLines = [`f'(${fmtNum(analysis.x0)}) = ${fmtNum(ext.slope)} \\neq 0`];
      }
      break;
    }

    case 'domain_shift': {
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
      toastDetail = `x₀ → ${fmtNum(targetX)} (Extremum f'=0 bereit!) +1 Karte gezogen.`;
      proofOutcome = 'shield';
      proofSummary = `x₀ direkt auf kritischen Punkt x* = ${fmtNum(targetX)} geschoben.`;
      proofLines = [`x_0 \\mapsto ${fmtNum(targetX)},\\quad f'(${fmtNum(targetX)}) = ${fmtNum(fn.derivative(targetX))}`];
      fx.push({ id: nextUid('fx'), text: `x₀ → ${fmtNum(targetX)}`, subtext: '+1 KARTE', tone: 'emerald', target: 'stage' });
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
    cardName: `${def.name}${upgraded ? ' +1' : ''}`,
    discipline: def.discipline,
    outcome: proofOutcome,
    summary: proofSummary,
    linesLatex: proofLines,
  };

  const nextState: GameState = {
    ...state,
    energy,
    drawPile,
    hand,
    discardPile,
    bossHp,
    bossShield,
    playerHp,
    playerShield,
    cardsPlayedThisTurn: state.cardsPlayedThisTurn + 1,
    streak,
    rpg,
    activeStageView: def.discipline,
    linalg,
    analysis,
    proofLog: [proof, ...state.proofLog].slice(0, 30),
    raidLog,
    toast: { id: nextUid('toast'), title: toastTitle, detail: toastDetail, tone: toastTone },
    fxQueue: [...state.fxQueue, ...fx],
    shakeKind,
    shakeNonce,
    hitstopNonce,
    stats,
  };

  return checkBossDefeated(nextState, boss);
}

// ── Boss Defeat + XP / Level-Up / Gold Loot ───────────────────────

function checkBossDefeated(state: GameState, boss: (typeof BOSSES)[string]): GameState {
  if (state.bossHp > 0) return state;

  if (state.sandboxMode) {
    return {
      ...state,
      bossHp: state.bossMaxHp,
      bossShield: 0,
      toast: {
        id: nextUid('toast'),
        title: `${boss.name} BESIEGT (SANDBOX)`,
        detail: 'Boss-HP zurückgesetzt — teste endlos weitere Kombos!',
        tone: 'gold',
      },
    };
  }

  // Award XP & Gold Loot!
  const xpGain = boss.xpReward + state.stats.crits * 6;
  const goldGain = boss.goldReward + state.stats.crits * 4;
  let nextXp = state.rpg.xp + xpGain;
  let nextLevel = state.rpg.level;
  let nextXpToNext = state.rpg.xpToNext;
  let nextAttackBonus = state.rpg.attackBonus;
  let nextPlayerMaxHp = state.playerMaxHp;
  let nextPlayerHp = state.playerHp;
  let leveledUp = false;

  while (nextXp >= nextXpToNext) {
    nextXp -= nextXpToNext;
    nextLevel += 1;
    nextXpToNext = Math.round(nextXpToNext * 1.45);
    nextAttackBonus += 2;
    nextPlayerMaxHp += 10;
    nextPlayerHp = Math.min(nextPlayerMaxHp, nextPlayerHp + 18);
    leveledUp = true;
  }

  const updatedRpg: HeroRpgState = {
    ...state.rpg,
    level: nextLevel,
    xp: nextXp,
    xpToNext: nextXpToNext,
    gold: state.rpg.gold + goldGain,
    attackBonus: nextAttackBonus,
  };

  const isFinalBoss = state.bossIndex >= state.bossOrder.length - 1;
  if (isFinalBoss) {
    return {
      ...state,
      screen: 'victory',
      playerHp: nextPlayerHp,
      playerMaxHp: nextPlayerMaxHp,
      rpg: updatedRpg,
      lastLoot: { xp: xpGain, gold: goldGain, leveledUp },
      toast: {
        id: nextUid('toast'),
        title: 'WELTBOSS BEZWUNGEN!!',
        detail: `+${xpGain} XP · +${goldGain} Gold · Du bist Legende von VECTORIA!`,
        tone: 'gold',
      },
    };
  }

  const pool = shuffle(REWARD_POOL_BY_ARCHETYPE[state.archetype]);
  const choices = Array.from(new Set(pool)).slice(0, 3);

  return {
    ...state,
    screen: 'reward',
    playerHp: nextPlayerHp,
    playerMaxHp: nextPlayerMaxHp,
    rpg: updatedRpg,
    rewardChoices: choices,
    lastLoot: { xp: xpGain, gold: goldGain, leveledUp },
    toast: {
      id: nextUid('toast'),
      title: leveledUp ? `LEVEL UP → LV.${nextLevel}!!` : `${boss.name} BESIEGT!`,
      detail: `+${xpGain} XP · +${goldGain} Gold · Wähle deine Loot-Karte!`,
      tone: 'gold',
    },
  };
}

// ── End Turn & Boss Intent Resolution ─────────────────────────────

function resolveEndTurn(
  state: GameState,
  parryResult: 'perfect' | 'guard' | 'miss' = 'miss',
): GameState {
  const bossId = state.bossOrder[state.bossIndex] ?? 'nullspace_golem';
  const boss = BOSSES[bossId] ?? BOSSES.nullspace_golem;
  const intent = boss.intents[state.bossIntentIndex % boss.intents.length];
  const fn = getAnalysisFunctionById(state.analysis.functionId);

  let playerHp = state.playerHp;
  let playerShield = state.playerShield;
  let bossHp = state.bossHp;
  let bossShield = state.bossShield;
  let linalg = { ...state.linalg };
  let analysis = { ...state.analysis };
  let rpg = { ...state.rpg };
  let stats = { ...state.stats };
  let raidLog = state.raidLog;
  const newProofs: ProofEntry[] = [];
  const fx: FloatingFX[] = [];
  let shakeKind: GameState['shakeKind'] = 'none';
  let shakeNonce = state.shakeNonce;
  let hitstopNonce = state.hitstopNonce;

  const hardBonus = state.difficulty === 'klausur_hard' ? 3 : 0;

  // 1. Singular Lock Penalty
  if (linalg.singularLock && isSingular(linalg.matrix, 1e-2)) {
    const pierce = 14 + hardBonus;
    playerHp = Math.max(0, playerHp - pierce);
    rpg.heroHitNonce += 1;
    shakeKind = 'heavy';
    shakeNonce += 1;
    raidLog = pushRaidLog(raidLog, state.turn, `☠️ Singular Lock traf direkt für -${pierce} HP!`, 'crimson');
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
      cardName: 'Singular Lock Strafe',
      discipline: 'hazard',
      outcome: 'fizzle',
      summary: `Zug mit det(A) = 0 beendet → -${pierce} Piercing HP!`,
      linesLatex: [`\\det(A) = 0 \\implies \\mathrm{rg}(A) < 2 \\implies -${pierce}\\text{ HP}`],
    });
  } else if (linalg.singularLock) {
    linalg.singularLock = false;
  }

  // 2. Divergence Warning Hazard
  if (analysis.divergenceStacks > 0) {
    const divDmg = analysis.divergenceStacks * (state.difficulty === 'klausur_hard' ? 4 : 3);
    const blocked = Math.min(playerShield, divDmg);
    playerShield -= blocked;
    const hpLoss = divDmg - blocked;
    playerHp = Math.max(0, playerHp - hpLoss);
    if (hpLoss > 0) rpg.heroHitNonce += 1;
    stats = { ...stats, damageBlocked: stats.damageBlocked + blocked };
    analysis.divergenceStacks += 1;
    raidLog = pushRaidLog(raidLog, state.turn, `🔥 Divergenz-DoT: ${hpLoss > 0 ? `-${hpLoss} HP` : 'GEBLOCKT'}`, hpLoss > 0 ? 'crimson' : 'emerald');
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
      cardName: 'Divergenz-Fluch',
      discipline: 'hazard',
      outcome: 'fizzle',
      summary: `Unbeschränkte Reihe traf für ${divDmg} DMG (Stacks → ${analysis.divergenceStacks}).`,
      linesLatex: [`\\sum a_n = \\infty \\implies -${divDmg}\\text{ DMG}`],
    });
  }

  // 3. Boss Intent + Real-Time Skill Parry!
  const rawIncoming = intent.damage + hardBonus;
  let wardNegated = false;
  let perfectParried = false;

  if (parryResult === 'perfect' && rawIncoming > 0) {
    perfectParried = true;
    const counterDmg = 12 + rpg.attackBonus;
    const hit = applyDamageToBoss(bossHp, bossShield, counterDmg, false);
    bossHp = hit.bossHp;
    bossShield = hit.bossShield;
    rpg.bossHitNonce += 1;
    rpg.overdrive = addOverdrive(rpg, 22);
    rpg.comboCount += 1;
    shakeKind = 'heavy';
    shakeNonce += 1;
    hitstopNonce += 1;
    stats = {
      ...stats,
      damageBlocked: stats.damageBlocked + rawIncoming,
      damageDealt: stats.damageDealt + counterDmg,
      crits: stats.crits + 1,
    };
    raidLog = pushRaidLog(
      raidLog,
      state.turn,
      `⚔️ PERFECT PARRY!! 0 DMG + ${counterDmg} KONTER-HIEB!`,
      'gold',
    );
    fx.push(
      {
        id: nextUid('fx'),
        text: 'PERFECT PARRY!!',
        subtext: '+22% OVERDRIVE',
        tone: 'gold',
        target: 'player',
        isCrit: true,
      },
      {
        id: nextUid('fx'),
        text: `-${counterDmg} KONTER!`,
        subtext: 'RIPOSTE',
        tone: 'gold',
        target: 'boss',
        isCrit: true,
      },
    );
  } else if (analysis.epsilonWard && rawIncoming > 0) {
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
      rpg.overdrive = addOverdrive(rpg, 18);
      stats = {
        ...stats,
        damageBlocked: stats.damageBlocked + rawIncoming,
        theoremsTriggered: stats.theoremsTriggered + 1,
      };
      raidLog = pushRaidLog(raidLog, state.turn, `✨ ε-δ Ward negierte ${intent.name} (0 DMG)!`, 'emerald');
      fx.push({
        id: nextUid('fx'),
        text: 'ε-δ NEGIERT!',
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
        summary: `Stetigkeits-Schild negierte ${intent.name} (${rawIncoming} DMG) komplett!`,
        linesLatex: [`|x - x_0| = ${fmtNum(atkDelta)} \\le \\delta = ${fmtNum(check.deltaWindow)} \\implies 0\\text{ DMG}`],
      });
    }
  }

  if (!perfectParried && !wardNegated && rawIncoming > 0) {
    const effectiveDmg = parryResult === 'guard' ? Math.ceil(rawIncoming * 0.5) : rawIncoming;
    const guardedSaved = rawIncoming - effectiveDmg;
    const blocked = Math.min(playerShield, effectiveDmg);
    playerShield -= blocked;
    const hpLoss = effectiveDmg - blocked;
    playerHp = Math.max(0, playerHp - hpLoss);
    stats = { ...stats, damageBlocked: stats.damageBlocked + blocked + guardedSaved };
    if (parryResult === 'guard') {
      rpg.overdrive = addOverdrive(rpg, 10);
    }
    if (hpLoss > 0) {
      rpg.heroHitNonce += 1;
      rpg.overdrive = addOverdrive(rpg, 10);
      shakeKind = 'heavy';
      shakeNonce += 1;
    }
    raidLog = pushRaidLog(
      raidLog,
      state.turn,
      hpLoss > 0
        ? `🩸 ${boss.name} trifft: -${hpLoss} HP${parryResult === 'guard' ? ' (Halb-Block!)' : ''}`
        : `🛡️ ${intent.name} komplett geblockt!`,
      hpLoss > 0 ? 'crimson' : 'emerald',
    );
    fx.push({
      id: nextUid('fx'),
      text: hpLoss > 0 ? `-${hpLoss} HP` : `GEBLOCKT!`,
      subtext: parryResult === 'guard' ? 'GUARD -50%' : intent.name,
      tone: hpLoss > 0 ? 'crimson' : 'emerald',
      target: 'player',
    });
  }

  if (intent.shieldGain && !perfectParried) {
    bossShield += intent.shieldGain;
    fx.push({ id: nextUid('fx'), text: `+${intent.shieldGain} SHD`, tone: 'cyan', target: 'boss' });
  }

  if (intent.type === 'singular_lock' && !perfectParried) {
    const angle = 25 + ((state.turn * 23) % 110);
    const P = singularProjectionMatrix(angle);
    linalg = { ...linalg, prevMatrix: linalg.matrix, matrix: P, singularLock: true };
    newProofs.push({
      id: nextUid('proof'),
      turn: state.turn,
      cardName: intent.name,
      discipline: 'hazard',
      outcome: 'fizzle',
      summary: 'Boss kollabierte Arena-Matrix auf Rang 1 (det = 0)!',
      linesLatex: [`A \\leftarrow ${formatMatrixLatex(P, 2)},\\quad \\det(A) = 0`],
    });
  } else if (intent.type === 'skew_debuff' && !perfectParried) {
    linalg = {
      ...linalg,
      debuffVector: [roundClean(1.3 + (state.turn % 3) * 0.25, 2), roundClean(1.7 - (state.turn % 2) * 0.3, 2)],
    };
  } else if (intent.type === 'divergence_hazard' && !perfectParried) {
    analysis.divergenceStacks += 2;
  }

  if (playerHp <= 0 && !state.sandboxMode) {
    return {
      ...state,
      playerHp: 0,
      screen: 'defeat',
      rpg,
      proofLog: [...newProofs, ...state.proofLog].slice(0, 30),
      raidLog,
      fxQueue: [...state.fxQueue, ...fx],
      shakeKind: 'heavy',
      shakeNonce: shakeNonce + 1,
      stats,
    };
  }
  if (playerHp <= 0 && state.sandboxMode) {
    playerHp = state.playerMaxHp;
  }

  // 4. Advance Turn
  const nextIntentIdx = (state.bossIntentIndex + 1) % boss.intents.length;
  const nextIntent = boss.intents[nextIntentIdx];
  const nextPhase = nextIntent.phase;

  let nextTurnShield = rpg.relics.includes('aegis_rank_two') ? 5 : 0;
  if (analysis.monotoneActive) {
    const mono = checkMonotonicity(analysis.monotoneHistory);
    if (mono.isMonotone && mono.streak >= 2) {
      nextTurnShield += mono.streak * 4;
      fx.push({
        id: nextUid('fx'),
        text: `+${mono.streak * 4} SHD`,
        subtext: 'MONOTON-BONUS',
        tone: 'emerald',
        target: 'player',
      });
    }
  }

  const combinedDiscard = [...state.discardPile, ...state.hand];
  const drawn = drawCards(state.drawPile, combinedDiscard, [], 5);
  const shouldSwitchStage = boss.discipline === 'hybrid' && nextPhase !== state.bossPhase;

  const nextState: GameState = {
    ...state,
    turn: state.turn + 1,
    playerHp,
    playerShield: nextTurnShield,
    bossHp,
    bossShield,
    energy: state.maxEnergy,
    bossIntentIndex: nextIntentIdx,
    bossPhase: nextPhase,
    activeStageView: shouldSwitchStage ? nextPhase : state.activeStageView,
    drawPile: drawn.drawPile,
    hand: drawn.hand,
    discardPile: drawn.discardPile,
    cardsPlayedThisTurn: 0,
    rpg,
    linalg,
    analysis: {
      ...analysis,
      epsilonWard: null,
      chainRuleActive: false,
      analysisCardsPlayedThisTurn: 0,
      partialSumCharge: 0,
    },
    proofLog: [...newProofs, ...state.proofLog].slice(0, 30),
    raidLog,
    toast: {
      id: nextUid('toast'),
      title: perfectParried
        ? 'PERFECT PARRY + KONTER!!'
        : wardNegated
          ? 'ε-δ WARD NEGIERTE ANGRIFF!'
          : `ZUG ${state.turn + 1} · ${nextIntent.name.toUpperCase()}`,
      detail: perfectParried
        ? `Boss-Angriff pariert & zurückgeschlagen! Nächster Zauber: ${nextIntent.name}.`
        : wardNegated
          ? `Boss-Angriff abgeprallt! Nächster Zauber: ${nextIntent.name}.`
          : nextIntent.description,
      tone: perfectParried ? 'gold' : wardNegated ? 'emerald' : nextPhase === 'linalg' ? 'cyan' : 'amber',
    },
    fxQueue: [...state.fxQueue, ...fx],
    shakeKind,
    shakeNonce,
    hitstopNonce,
    stats,
  };

  return checkBossDefeated(nextState, boss);
}

export function getNormalizedBossEigenRays(bossId: string): { eigenvalues: number[]; eigenvectors: Vec2[] } {
  const boss = BOSSES[bossId] ?? BOSSES.nullspace_golem;
  const eig = eigenvalues2x2(boss.bossMatrix);
  return {
    eigenvalues: eig.eigenvalues,
    eigenvectors: eig.eigenvectors.map((v) => normalize(v)),
  };
}
