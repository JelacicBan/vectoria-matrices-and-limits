import type { BossDisciplineFilter, BossMathTask, BossMathTier } from '../math/bossMath';

export type StanceId = 'shield_bash' | 'sword_strike' | 'executioner';

export interface StanceDef {
  id: StanceId;
  tier: BossMathTier;
  name: string;
  riskLabel: string;
  baseDamage: number;
  shieldGain: number;
  stunsBoss: boolean;
  summary: string;
}

export const STANCES: Record<StanceId, StanceDef> = {
  shield_bash: {
    id: 'shield_bash',
    tier: 1,
    name: 'Schildstoß',
    riskLabel: 'Sicher',
    baseDamage: 10,
    shieldGain: 8,
    stunsBoss: false,
    summary: '10 DMG · +8 Schild · Konzept-Check',
  },
  sword_strike: {
    id: 'sword_strike',
    tier: 2,
    name: 'Schwerthieb',
    riskLabel: 'Mittel',
    baseDamage: 25,
    shieldGain: 0,
    stunsBoss: false,
    summary: '25 DMG · Klausur-Rechnen',
  },
  executioner: {
    id: 'executioner',
    tier: 3,
    name: 'Henkerschlag',
    riskLabel: 'All-In Crit',
    baseDamage: 55,
    shieldGain: 0,
    stunsBoss: true,
    summary: '55 DMG + Stun · Klausur-Falle',
  },
};

export type BossIntentKind = 'attack' | 'heavy_attack' | 'fortify';

export interface BossIntent {
  kind: BossIntentKind;
  name: string;
  value: number;
}

export type BossCrestKind = 'determinator' | 'hydra' | 'inquisitor';

export interface BossDef {
  id: string;
  name: string;
  title: string;
  discipline: BossDisciplineFilter;
  disciplineLabel: string;
  crest: BossCrestKind;
  maxHp: number;
  intents: BossIntent[];
}

export const BOSS_ROSTER: BossDef[] = [
  {
    id: 'determinator',
    name: 'Der Eiserne Determinator',
    title: 'Wächter der Singulären Pforte',
    discipline: 'linalg',
    disciplineLabel: 'Lineare Algebra 1',
    crest: 'determinator',
    maxHp: 110,
    intents: [
      { kind: 'attack', name: 'Eiserner Hieb', value: 14 },
      { kind: 'fortify', name: 'Eisenrüstung', value: 12 },
      { kind: 'heavy_attack', name: 'Determinanten-Spalter', value: 20 },
    ],
  },
  {
    id: 'hydra',
    name: 'Die Reihen-Hydra',
    title: 'Verschlingerin der Konvergenz',
    discipline: 'analysis',
    disciplineLabel: 'Analysis 1',
    crest: 'hydra',
    maxHp: 135,
    intents: [
      { kind: 'attack', name: 'Divergenz-Biss', value: 16 },
      { kind: 'heavy_attack', name: 'Partialsummen-Flut', value: 24 },
      { kind: 'fortify', name: 'Grenzwert-Panzer', value: 14 },
    ],
  },
  {
    id: 'inquisitor',
    name: "Großinquisitor L'Hôpital",
    title: 'Richter der 0/0-Ketzer',
    discipline: 'mixed',
    disciplineLabel: 'LinAlg 1 & Analysis 1',
    crest: 'inquisitor',
    maxHp: 165,
    intents: [
      { kind: 'attack', name: 'Inquisitions-Urteil', value: 18 },
      { kind: 'fortify', name: 'Axiom-Barriere', value: 16 },
      { kind: 'heavy_attack', name: '0/0-Exekution', value: 28 },
    ],
  },
];

export type RelicId =
  | 'blutkelch'
  | 'runenschild'
  | 'schleifstein'
  | 'stundenglas'
  | 'eisenherz'
  | 'kettenbrecher';

export interface RelicDef {
  id: RelicId;
  name: string;
  description: string;
}

export const RELICS: Record<RelicId, RelicDef> = {
  blutkelch: {
    id: 'blutkelch',
    name: 'Blutkelch',
    description: '+8 HP bei jedem Crit (Henkerschlag) und +4 HP bei Schwerthieb.',
  },
  runenschild: {
    id: 'runenschild',
    name: 'Runenschild',
    description: 'Der erste Fehler pro Boss-Kampf wird komplett geblockt (kein Schaden, Kombo bleibt).',
  },
  schleifstein: {
    id: 'schleifstein',
    name: 'Schleifstein',
    description: '+10 Bonus-Schaden auf alle gelösten Lineare-Algebra-Aufgaben.',
  },
  stundenglas: {
    id: 'stundenglas',
    name: 'Sanduhr des Limes',
    description: '+10 Bonus-Schaden auf alle gelösten Analysis-Aufgaben.',
  },
  eisenherz: {
    id: 'eisenherz',
    name: 'Eisenherz',
    description: 'Erhöht maximale Spieler-HP dauerhaft um +20 und heilt sofort 20 HP.',
  },
  kettenbrecher: {
    id: 'kettenbrecher',
    name: 'Kettenbrecher',
    description: 'Startet jeden Boss-Kampf direkt mit Kombo-Multiplikator ×1.5.',
  },
};

export interface BossAttemptLog {
  id: string;
  bossName: string;
  stanceName: string;
  tier: BossMathTier;
  discipline: 'linalg' | 'analysis';
  diagnosticTag: string;
  prompt: string;
  formulaLatex: string;
  proofLines?: string[];
  solved: boolean;
  explanationText: string;
  solutionSteps: string[];
}

export interface TurnOutcome {
  solved: boolean;
  stance: StanceId;
  damageDealt: number;
  damageTaken: number;
  shieldGained: number;
  healed: number;
  bossStunned: boolean;
  runeShieldTriggered: boolean;
  isCrit: boolean;
  banner: string;
}

export type RunPhase = 'choose_stance' | 'answering' | 'relic_select' | 'victory' | 'defeat';

export interface BossRunState {
  phase: RunPhase;
  bossIndex: number; // 0..2
  turn: number;
  playerHp: number;
  playerMaxHp: number;
  playerShield: number;
  bossHp: number;
  bossMaxHp: number;
  bossShield: number;
  bossIntentIndex: number;
  comboMultiplier: number; // 1.0, 1.5, 2.0, 2.5
  streak: number;
  maxStreak: number;
  relics: RelicId[];
  runeShieldUsedThisBoss: boolean;
  relicChoices: RelicId[];
  activeStance: StanceId | null;
  score: number;
  solvedCount: number;
  attemptedCount: number;
  lastOutcome: TurnOutcome | null;
  attemptLog: BossAttemptLog[];
}

export function getCurrentBoss(state: BossRunState): BossDef {
  return BOSS_ROSTER[Math.min(state.bossIndex, BOSS_ROSTER.length - 1)];
}

export function getCurrentIntent(state: BossRunState): BossIntent {
  const boss = getCurrentBoss(state);
  return boss.intents[state.bossIntentIndex % boss.intents.length];
}

export function createBossRun(): BossRunState {
  const firstBoss = BOSS_ROSTER[0];
  return {
    phase: 'choose_stance',
    bossIndex: 0,
    turn: 1,
    playerHp: 80,
    playerMaxHp: 80,
    playerShield: 0,
    bossHp: firstBoss.maxHp,
    bossMaxHp: firstBoss.maxHp,
    bossShield: 0,
    bossIntentIndex: 0,
    comboMultiplier: 1.0,
    streak: 0,
    maxStreak: 0,
    relics: [],
    runeShieldUsedThisBoss: false,
    relicChoices: [],
    activeStance: null,
    score: 0,
    solvedCount: 0,
    attemptedCount: 0,
    lastOutcome: null,
    attemptLog: [],
  };
}

export function selectStance(state: BossRunState, stance: StanceId): BossRunState {
  if (state.phase !== 'choose_stance') return state;
  return {
    ...state,
    phase: 'answering',
    activeStance: stance,
  };
}

function pickRelicChoices(owned: RelicId[], rng: () => number): RelicId[] {
  const all = (Object.keys(RELICS) as RelicId[]).filter((r) => !owned.includes(r));
  const pool = [...all];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

/**
 * Resolves a player's answer to the stance's math challenge, applying Risk/Reward
 * combat damage, Shield, Combo Multiplier, Relic effects, Boss Stun, and Boss Intent.
 */
export function resolveBossTurn(
  state: BossRunState,
  task: BossMathTask,
  solved: boolean,
  rng: () => number = Math.random,
): BossRunState {
  if (state.phase !== 'answering' || !state.activeStance) return state;

  const boss = getCurrentBoss(state);
  const intent = getCurrentIntent(state);
  const stance = STANCES[state.activeStance];

  let playerHp = state.playerHp;
  let playerShield = state.playerShield;
  let bossHp = state.bossHp;
  let bossShield = state.bossShield;
  let combo = state.comboMultiplier;
  let streak = state.streak;
  let runeUsed = state.runeShieldUsedThisBoss;

  let damageDealt = 0;
  let damageTaken = 0;
  let shieldGained = 0;
  let healed = 0;
  let bossStunned = false;
  let runeShieldTriggered = false;
  let isCrit = false;
  let banner = '';

  const logEntry: BossAttemptLog = {
    id: `${task.id}_b${state.bossIndex}_t${state.turn}`,
    bossName: boss.name,
    stanceName: stance.name,
    tier: task.tier,
    discipline: task.discipline,
    diagnosticTag: task.diagnosticTag,
    prompt: task.prompt,
    formulaLatex: task.formulaLatex,
    proofLines: task.proofLines,
    solved,
    explanationText: task.explanationText,
    solutionSteps: task.solutionSteps,
  };

  if (solved) {
    // Calculate player offense
    let rawDmg = Math.round(stance.baseDamage * combo);
    if (task.discipline === 'linalg' && state.relics.includes('schleifstein')) {
      rawDmg += 10;
    }
    if (task.discipline === 'analysis' && state.relics.includes('stundenglas')) {
      rawDmg += 10;
    }

    // Apply damage against boss shield first, then boss HP
    const absorbedByBossShield = Math.min(bossShield, rawDmg);
    bossShield -= absorbedByBossShield;
    const hpDmg = rawDmg - absorbedByBossShield;
    bossHp = Math.max(0, bossHp - hpDmg);
    damageDealt = rawDmg;

    // Player shield & healing
    if (stance.shieldGain > 0) {
      playerShield += stance.shieldGain;
      shieldGained = stance.shieldGain;
    }
    if (state.relics.includes('blutkelch')) {
      const healAmt = stance.id === 'executioner' ? 8 : stance.id === 'sword_strike' ? 4 : 0;
      if (healAmt > 0) {
        const before = playerHp;
        playerHp = Math.min(state.playerMaxHp, playerHp + healAmt);
        healed = playerHp - before;
      }
    }

    // Combo progression
    streak += 1;
    combo = Math.min(2.5, Math.round((combo + 0.5) * 10) / 10);
    isCrit = stance.id === 'executioner' || combo >= 2.0;

    if (stance.stunsBoss && bossHp > 0) {
      bossStunned = true;
      banner = `HENKERSCHLAG! -${damageDealt} DMG · BOSS BETÄUBT`;
    } else if (bossHp <= 0) {
      banner = `${boss.name.toUpperCase()} BESIEGT!`;
    } else {
      banner = `${stance.name.toUpperCase()}! -${damageDealt} DMG${shieldGained ? ` · +${shieldGained} SCHILD` : ''}`;
    }

    // Boss acts only if still alive AND not stunned!
    if (bossHp > 0 && !bossStunned) {
      if (intent.kind === 'fortify') {
        bossShield += intent.value;
      } else {
        // On a correct non-stun hit, boss still executes telegraphed attack (mitigated by player shield)
        const blocked = Math.min(playerShield, intent.value);
        playerShield -= blocked;
        const through = intent.value - blocked;
        playerHp = Math.max(0, playerHp - through);
        damageTaken = through;
      }
    }
  } else {
    // WRONG ANSWER: Risk/Reward punishment!
    if (state.relics.includes('runenschild') && !runeUsed) {
      runeUsed = true;
      runeShieldTriggered = true;
      banner = 'RUNENSCHILD BLOCKT DEN FEHLER!';
    } else {
      streak = 0;
      combo = 1.0;
      if (intent.kind === 'fortify') {
        bossShield += intent.value;
        banner = `ABGEPRALLT! Boss verstärkt +${intent.value} Schild`;
      } else {
        // Full punishment: boss attack slams through!
        const blocked = Math.min(playerShield, intent.value);
        playerShield -= blocked;
        const through = intent.value - blocked;
        playerHp = Math.max(0, playerHp - through);
        damageTaken = through;
        banner = `FEHLSCHLAG! ${intent.name} trifft für -${damageTaken} HP`;
      }
    }
  }

  const outcome: TurnOutcome = {
    solved,
    stance: state.activeStance,
    damageDealt,
    damageTaken,
    shieldGained,
    healed,
    bossStunned,
    runeShieldTriggered,
    isCrit,
    banner,
  };

  const addedScore = solved ? stance.tier * 100 + damageDealt * 2 : 0;
  const nextBase: BossRunState = {
    ...state,
    turn: state.turn + 1,
    playerHp,
    playerShield,
    bossHp,
    bossShield,
    bossIntentIndex: (state.bossIntentIndex + 1) % boss.intents.length,
    comboMultiplier: combo,
    streak,
    maxStreak: Math.max(state.maxStreak, streak),
    runeShieldUsedThisBoss: runeUsed,
    activeStance: null,
    score: state.score + addedScore,
    solvedCount: state.solvedCount + (solved ? 1 : 0),
    attemptedCount: state.attemptedCount + 1,
    lastOutcome: outcome,
    attemptLog: [...state.attemptLog, logEntry],
  };

  // Check player defeat first if player died during exchange
  if (playerHp <= 0) {
    return { ...nextBase, phase: 'defeat' };
  }

  // Check boss defeated
  if (bossHp <= 0) {
    const isFinalBoss = state.bossIndex >= BOSS_ROSTER.length - 1;
    if (isFinalBoss) {
      return {
        ...nextBase,
        score: nextBase.score + 500,
        phase: 'victory',
      };
    }
    return {
      ...nextBase,
      score: nextBase.score + 250,
      relicChoices: pickRelicChoices(state.relics, rng),
      phase: 'relic_select',
    };
  }

  return {
    ...nextBase,
    phase: 'choose_stance',
  };
}

/**
 * Equips the chosen Relic after defeating a boss and advances to the next Boss
 * (restoring +20 HP camp recovery between bosses).
 */
export function chooseRelicAndAdvance(state: BossRunState, relicId: RelicId): BossRunState {
  if (state.phase !== 'relic_select') return state;
  const nextBossIndex = Math.min(state.bossIndex + 1, BOSS_ROSTER.length - 1);
  const nextBoss = BOSS_ROSTER[nextBossIndex];

  const nextRelics = state.relics.includes(relicId)
    ? state.relics
    : [...state.relics, relicId];

  const nextMaxHp = relicId === 'eisenherz' ? state.playerMaxHp + 20 : state.playerMaxHp;
  const campHeal = relicId === 'eisenherz' ? 35 : 18;
  const nextHp = Math.min(nextMaxHp, state.playerHp + campHeal);
  const startCombo = nextRelics.includes('kettenbrecher') ? 1.5 : 1.0;

  return {
    ...state,
    phase: 'choose_stance',
    bossIndex: nextBossIndex,
    turn: 1,
    playerMaxHp: nextMaxHp,
    playerHp: nextHp,
    playerShield: 0,
    bossHp: nextBoss.maxHp,
    bossMaxHp: nextBoss.maxHp,
    bossShield: 0,
    bossIntentIndex: 0,
    comboMultiplier: startCombo,
    relics: nextRelics,
    relicChoices: [],
    runeShieldUsedThisBoss: false,
    lastOutcome: null,
  };
}

// ── PROFILE PERSISTENCE (GRIMOIRE & HIGHSCORE) ───────────────────────────────

export interface BossProfile {
  bestScore: number;
  bossesSlain: number;
  runsWon: number;
  runsPlayed: number;
  totalSolved: number;
  totalAttempted: number;
  weaknessLog: Record<string, number>;
  drillsCracked: number;
}

const BOSS_PROFILE_KEY = 'vectoria_grimoire_v8';

export const DEFAULT_BOSS_PROFILE: BossProfile = {
  bestScore: 0,
  bossesSlain: 0,
  runsWon: 0,
  runsPlayed: 0,
  totalSolved: 0,
  totalAttempted: 0,
  weaknessLog: {},
  drillsCracked: 0,
};

export function loadBossProfile(): BossProfile {
  try {
    const raw = localStorage.getItem(BOSS_PROFILE_KEY);
    if (!raw) return { ...DEFAULT_BOSS_PROFILE, weaknessLog: {} };
    const parsed = JSON.parse(raw) as Partial<BossProfile>;
    return {
      ...DEFAULT_BOSS_PROFILE,
      ...parsed,
      weaknessLog: { ...(parsed.weaknessLog ?? {}) },
    };
  } catch {
    return { ...DEFAULT_BOSS_PROFILE, weaknessLog: {} };
  }
}

export function saveBossProfile(profile: BossProfile): void {
  try {
    localStorage.setItem(BOSS_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}
