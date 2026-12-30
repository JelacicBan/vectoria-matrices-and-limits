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
export type ScreenView = 'title' | 'battle' | 'reward' | 'tavern' | 'victory' | 'defeat';

export interface HeroClassDef {
  id: DeckArchetype;
  className: string;
  roleTitle: string;
  disciplineLabel: string;
  passiveName: string;
  passiveDesc: string;
  ultimateName: string;
  ultimateDesc: string;
  baseHp: number;
  accent: 'cyan' | 'amber' | 'emerald';
  formula: string;
  topics: string[];
}

export interface RelicDef {
  id: string;
  name: string;
  slot: 'weapon' | 'grimoire' | 'amulet';
  rarity: 'rare' | 'epic' | 'legendary';
  cost: number;
  icon: 'sword' | 'book' | 'shield' | 'flame' | 'gem' | 'crown';
  description: string;
}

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
  sequenceValue: number;
  rarity: 'core' | 'advanced' | 'theorem';
  kind: 'attack' | 'skill' | 'matrix' | 'theorem';
  tag?: string;
}

export interface CardInstance {
  uid: string;
  defId: string;
  upgraded?: boolean;
}

export interface DeckEntry {
  defId: string;
  upgraded?: boolean;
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
  attackDelta?: number;
  shieldGain?: number;
  description: string;
  formulaLatex: string;
  phase: Discipline;
}

export interface BossDef {
  id: string;
  name: string;
  title: string;
  tier: 'miniboss' | 'raid_boss' | 'world_boss';
  level: number;
  discipline: Discipline | 'hybrid';
  baseHp: number;
  hardHp: number;
  xpReward: number;
  goldReward: number;
  bossMatrix: Mat2;
  functionId: string;
  flavor: string;
  sigil: 'golem' | 'determinant' | 'series' | 'warden';
  intents: BossIntent[];
}

export interface ProofEntry {
  id: string;
  turn: number;
  cardName: string;
  discipline: Discipline | 'hazard' | 'rpg';
  outcome: 'success' | 'crit' | 'fizzle' | 'counter' | 'shield';
  summary: string;
  linesLatex: string[];
}

export interface RaidLogEntry {
  id: string;
  turn: number;
  text: string;
  tone: 'cyan' | 'amber' | 'crimson' | 'emerald' | 'gold';
}

export interface FloatingFX {
  id: string;
  text: string;
  subtext?: string;
  tone: 'cyan' | 'amber' | 'crimson' | 'emerald' | 'gold';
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
  derivativeBuff: number;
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

export interface HeroRpgState {
  level: number;
  xp: number;
  xpToNext: number;
  gold: number;
  attackBonus: number; // Scales with Level + Relics
  overdrive: number; // 0..100 Ultimate Limit Break gauge
  hpPotions: number;
  manaPotions: number;
  relics: string[]; // RelicDef IDs
  comboCount: number;
  lastDisciplinePlayed: Discipline | null;
  analysisCastCounter: number; // For Chrono Mage passive
  bossHitNonce: number; // Triggers boss hit recoil flash
  heroHitNonce: number; // Triggers hero hit recoil flash
}

export interface GameState {
  screen: ScreenView;
  archetype: DeckArchetype;
  difficulty: Difficulty;
  sandboxMode: boolean;
  infiniteEnergy: boolean;

  // Raid / Dungeon progression
  bossIndex: number;
  bossOrder: string[];
  masterDeck: DeckEntry[];
  rewardChoices: string[];
  rewardRelicChoices: string[];
  tavernShopRelics: string[];
  tavernVisitedAfterBoss: number | null;
  lastLoot: { xp: number; gold: number; leveledUp: boolean } | null;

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

  // MMORPG Hero state
  rpg: HeroRpgState;

  // Live Math Stage state
  activeStageView: Discipline;
  linalg: LinAlgStageState;
  analysis: AnalysisStageState;

  // Interactive modals, feedback, logs
  eigenChallenge: EigenChallengeState | null;
  proofLog: ProofEntry[];
  raidLog: RaidLogEntry[];
  toast: {
    id: string;
    title: string;
    detail: string;
    tone: 'cyan' | 'amber' | 'crimson' | 'emerald' | 'gold';
  } | null;
  fxQueue: FloatingFX[];
  shakeKind: 'none' | 'heavy' | 'fizzle';
  shakeNonce: number;
  hitstopNonce: number;

  stats: CombatStats;
}
