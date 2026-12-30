import type { Mat2, Vec2 } from '../math/linalg';

export type Discipline = 'linalg' | 'analysis';

export type TopicId =
  | 'vektorraeume'
  | 'matrizen'
  | 'determinanten'
  | 'eigenwerte'
  | 'folgen'
  | 'reihen'
  | 'stetigkeit'
  | 'ableitungen';

export type DeckArchetype = 'spectral_vanguard' | 'series_architect' | 'mixed_exam';
export type Difficulty = 'chill' | 'klausur_hard';
export type ScreenView = 'title' | 'battle' | 'reward' | 'victory' | 'defeat';

export interface CardDef {
  id: string;
  name: string;
  subtitle: string;
  discipline: Discipline;
  topic: TopicId;
  topicLabel: string;
  cost: number;
  formulaLatex: string;
  description: string;
  sequenceValue: number; // Used for Monotonic Bound tracking
  rarity: 'core' | 'advanced' | 'theorem';
  kind: 'attack' | 'skill' | 'matrix' | 'theorem';
  /** Short badge tag e.g. "CHAIN", "COUNTER", "CRIT" */
  tag?: string;
}

export interface CardInstance {
  uid: string;
  defId: string;
}

export type BossIntentType =
  | 'attack'
  | 'singular_lock'
  | 'skew_debuff'
  | 'divergence_hazard'
  | 'oscillating_strike'
  | 'phase_shift_strike';

export interface BossIntent {
  id: string;
  name: string;
  type: BossIntentType;
  damage: number;
  /** For epsilon-delta comparison on analysis attacks */
  attackDelta?: number;
  /** For boss shield gain */
  shieldGain?: number;
  description: string;
  formulaLatex: string;
  phase: Discipline;
}

export interface BossDef {
  id: string;
  name: string;
  title: string;
  discipline: Discipline | 'hybrid';
  baseHp: number;
  hardHp: number;
  /** Boss reference matrix for Eigen-Strike & phase visualization */
  bossMatrix: Mat2;
  /** Boss Analysis function ID */
  functionId: string;
  flavor: string;
  sigil: 'determinant' | 'series' | 'warden';
  intents: BossIntent[];
}

export interface ProofEntry {
  id: string;
  turn: number;
  cardName: string;
  discipline: Discipline | 'hazard';
  outcome: 'success' | 'crit' | 'fizzle' | 'counter' | 'shield';
  summary: string;
  linesLatex: string[];
}

export interface FloatingFX {
  id: string;
  text: string;
  subtext?: string;
  tone: 'cyan' | 'amber' | 'crimson' | 'emerald';
  target: 'boss' | 'player' | 'stage';
  isCrit?: boolean;
}

export interface EigenChallengeState {
  cardUid: string;
  matrix: Mat2;
  trace: number;
  det: number;
  polyLatex: string;
  options: number[];
  correctValues: number[];
}

export interface CombatStats {
  cardsPlayed: number;
  theoremsTriggered: number;
  fizzles: number;
  crits: number;
  damageDealt: number;
  damageBlocked: number;
  conceptsTriggered: Record<string, number>;
}

export interface LinAlgStageState {
  matrix: Mat2;
  prevMatrix: Mat2;
  activeVector: Vec2;
  debuffVector: Vec2 | null;
  lastMatrixPlayed: { name: string; matrix: Mat2 } | null;
  singularLock: boolean;
  matrixChainCount: number;
}

export interface AnalysisStageState {
  functionId: string;
  x0: number;
  prevX0: number;
  derivativeBuff: number; // Next attack/curve bonus from Differentiate
  chainRuleActive: boolean;
  analysisCardsPlayedThisTurn: number;
  epsilonWard: { epsilon: number; delta: number } | null;
  divergenceStacks: number;
  monotoneHistory: number[];
  monotoneActive: boolean;
  limitSurgeN: number;
  partialSumCharge: number;
  seriesBars: number[];
  seriesLimit: number | null;
  lastIVTRoot: number | null;
  tangentFlashAt: number | null;
}

export interface GameState {
  screen: ScreenView;
  archetype: DeckArchetype;
  difficulty: Difficulty;
  sandboxMode: boolean;
  infiniteEnergy: boolean;

  // Run progress
  bossIndex: number;
  bossOrder: string[];
  masterDeck: string[]; // CardDef IDs
  rewardChoices: string[];

  // Combat entities
  turn: number;
  playerHp: number;
  playerMaxHp: number;
  playerShield: number;
  energy: number;
  maxEnergy: number;

  bossHp: number;
  bossMaxHp: number;
  bossShield: number;
  bossIntentIndex: number;
  bossPhase: Discipline;

  // Cards in combat
  drawPile: CardInstance[];
  hand: CardInstance[];
  discardPile: CardInstance[];
  cardsPlayedThisTurn: number;
  streak: number;

  // Live Math Stage state
  activeStageView: Discipline;
  linalg: LinAlgStageState;
  analysis: AnalysisStageState;

  // Interactive modals, feedback, proofs
  eigenChallenge: EigenChallengeState | null;
  proofLog: ProofEntry[];
  toast: {
    id: string;
    title: string;
    detail: string;
    tone: 'cyan' | 'amber' | 'crimson' | 'emerald';
  } | null;
  fxQueue: FloatingFX[];
  shakeKind: 'none' | 'heavy' | 'fizzle';
  shakeNonce: number;
  hitstopNonce: number;

  stats: CombatStats;
}
