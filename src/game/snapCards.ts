import type { CardArtKind } from '../components/icons/GameIcons';
import type { TaskTopic } from '../math/taskGenerator';

export type SnapDiscipline = 'linalg' | 'analysis';
export type SnapRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type VaultTier = 'silver' | 'gold' | 'magic';

export type SnapAbilityKind =
  | 'ally_boost'
  | 'linalg_synergy'
  | 'analysis_synergy'
  | 'enemy_drain'
  | 'math_double'
  | 'solo_titan'
  | 'other_lanes'
  | 'streak_scale'
  | 'counter_heavy'
  | 'shield_guard';

export interface SnapCardDef {
  id: string;
  name: string;
  shortName: string;
  discipline: SnapDiscipline;
  rarity: SnapRarity;
  cost: number; // 1..5 Energy
  basePower: number;
  artKind: CardArtKind;
  taskTopic: TaskTopic;
  abilityTitle: string;
  abilityText: string;
  abilityKind: SnapAbilityKind;
}

export interface SnapLocationDef {
  id: string;
  name: string;
  shortRule: string;
  accent: 'blue' | 'amber' | 'violet' | 'emerald';
  effect:
    | 'boost_linalg'
    | 'boost_analysis'
    | 'double_total'
    | 'swarm_bonus'
    | 'solo_bonus'
    | 'heavy_bonus'
    | 'all_plus_two'
    | 'math_bonus';
}

export interface SnapVault {
  id: string;
  tier: VaultTier;
  label: string;
}

export interface SnapQuest {
  id: string;
  title: string;
  kind: 'solve_math' | 'win_matches' | 'play_cards';
  progress: number;
  target: number;
  rewardGold: number;
  rewardVault?: VaultTier;
  claimed: boolean;
}

export interface SnapProfile {
  level: number;
  xp: number;
  gold: number;
  trophies: number;
  wins: number;
  bestStreak: number;
  activeDeck: string[]; // 8 card IDs
  unlockedCards: string[];
  cardLevels: Record<string, number>;
  vaults: SnapVault[]; // up to 3 clean vault slots
  quests: SnapQuest[];
  topicStats: Partial<Record<TaskTopic, { solved: number; total: number }>>;
}

export const SNAP_CARDS: Record<string, SnapCardDef> = {
  // ── LINEARE ALGEBRA 1 (COBALT BLUE) ──────────────────────────
  matrix_blade: {
    id: 'matrix_blade',
    name: 'Matrix-Klinge',
    shortName: 'Matrix',
    discipline: 'linalg',
    rarity: 'common',
    cost: 1,
    basePower: 3,
    artKind: 'matrix_blade',
    taskTopic: 'matrizen',
    abilityTitle: 'LinAlg-Paar',
    abilityText: '+3 Power, wenn hier noch eine LinAlg-Karte liegt.',
    abilityKind: 'linalg_synergy',
  },
  kernel_shield: {
    id: 'kernel_shield',
    name: 'Kern-Wächter',
    shortName: 'Kern',
    discipline: 'linalg',
    rarity: 'common',
    cost: 2,
    basePower: 4,
    artKind: 'kernel_shield',
    taskTopic: 'vektorraeume',
    abilityTitle: 'Invarianz',
    abilityText: 'Schützt diesen Ort vor gegnerischen Power-Abzügen.',
    abilityKind: 'shield_guard',
  },
  det_hammer: {
    id: 'det_hammer',
    name: 'Det-Brecher',
    shortName: 'det(A)',
    discipline: 'linalg',
    rarity: 'rare',
    cost: 3,
    basePower: 5,
    artKind: 'det_hammer',
    taskTopic: 'determinanten',
    abilityTitle: 'Konter-Schlag',
    abilityText: '+5 Power, wenn der Gegner hier eine Karte mit 6+ Power hat.',
    abilityKind: 'counter_heavy',
  },
  gram_orb: {
    id: 'gram_orb',
    name: 'Gram-Schmidt',
    shortName: 'Orthogonal',
    discipline: 'linalg',
    rarity: 'rare',
    cost: 2,
    basePower: 3,
    artKind: 'gram_orb',
    taskTopic: 'vektorraeume',
    abilityTitle: 'Flanken-Impuls',
    abilityText: 'Gibt deinen anderen beiden Orten je +2 Power.',
    abilityKind: 'other_lanes',
  },
  basis_twin: {
    id: 'basis_twin',
    name: 'Basis-Verbund',
    shortName: 'Basis',
    discipline: 'linalg',
    rarity: 'common',
    cost: 2,
    basePower: 3,
    artKind: 'basis_twin',
    taskTopic: 'matrizen',
    abilityTitle: 'Aufspann',
    abilityText: '+2 Power für jede andere deiner Karten an diesem Ort.',
    abilityKind: 'ally_boost',
  },
  transpose_mirror: {
    id: 'transpose_mirror',
    name: 'Transponierte',
    shortName: 'A^T',
    discipline: 'linalg',
    rarity: 'epic',
    cost: 3,
    basePower: 5,
    artKind: 'transpose_mirror',
    taskTopic: 'determinanten',
    abilityTitle: 'Spiegel-Druck',
    abilityText: 'Zieht dem gegnerischen Ort sofort -3 Power ab.',
    abilityKind: 'enemy_drain',
  },
  rank_titan: {
    id: 'rank_titan',
    name: 'Vollrang-Titan',
    shortName: 'Vollrang',
    discipline: 'linalg',
    rarity: 'epic',
    cost: 4,
    basePower: 8,
    artKind: 'rank_titan',
    taskTopic: 'vektorraeume',
    abilityTitle: 'Allein-Herrscher',
    abilityText: '+5 Power, wenn er deine einzige Karte an diesem Ort ist.',
    abilityKind: 'solo_titan',
  },
  eigen_prism: {
    id: 'eigen_prism',
    name: 'Eigen-Prisma',
    shortName: 'Eigenwert',
    discipline: 'linalg',
    rarity: 'legendary',
    cost: 4,
    basePower: 6,
    artKind: 'eigen_prism',
    taskTopic: 'eigenwerte',
    abilityTitle: 'Spektral-Boost',
    abilityText: 'Verdoppelt seine Power, wenn du diese Runde richtig gerechnet hast.',
    abilityKind: 'math_double',
  },

  // ── ANALYSIS 1 (TANGERINE AMBER) ─────────────────────────────
  limit_comet: {
    id: 'limit_comet',
    name: 'Grenzwert-Komet',
    shortName: 'Limes',
    discipline: 'analysis',
    rarity: 'common',
    cost: 1,
    basePower: 3,
    artKind: 'limit_comet',
    taskTopic: 'folgen',
    abilityTitle: 'Analysis-Paar',
    abilityText: '+3 Power, wenn hier noch eine Analysis-Karte liegt.',
    abilityKind: 'analysis_synergy',
  },
  epsilon_dome: {
    id: 'epsilon_dome',
    name: 'Epsilon-Schild',
    shortName: 'ε-δ Wall',
    discipline: 'analysis',
    rarity: 'common',
    cost: 2,
    basePower: 4,
    artKind: 'epsilon_dome',
    taskTopic: 'stetigkeit',
    abilityTitle: 'Stetigkeits-Schutz',
    abilityText: 'Schützt diesen Ort vor gegnerischen Power-Abzügen.',
    abilityKind: 'shield_guard',
  },
  series_nova: {
    id: 'series_nova',
    name: 'Reihen-Nova',
    shortName: 'Reihe',
    discipline: 'analysis',
    rarity: 'rare',
    cost: 3,
    basePower: 4,
    artKind: 'series_nova',
    taskTopic: 'reihen',
    abilityTitle: 'Partialsumme',
    abilityText: '+2 Power für jede gelöste Mathe-Aufgabe im Match.',
    abilityKind: 'streak_scale',
  },
  tangent_lance: {
    id: 'tangent_lance',
    name: 'Tangenten-Lanze',
    shortName: "f'(x)",
    discipline: 'analysis',
    rarity: 'common',
    cost: 2,
    basePower: 4,
    artKind: 'tangent_lance',
    taskTopic: 'ableitungen',
    abilityTitle: 'Steigungs-Stoß',
    abilityText: 'Zieht dem gegnerischen Ort sofort -3 Power ab.',
    abilityKind: 'enemy_drain',
  },
  chain_spark: {
    id: 'chain_spark',
    name: 'Ketten-Funken',
    shortName: 'Kette',
    discipline: 'analysis',
    rarity: 'rare',
    cost: 3,
    basePower: 5,
    artKind: 'chain_spark',
    taskTopic: 'ableitungen',
    abilityTitle: 'Verbund-Effekt',
    abilityText: '+2 Power für jede andere deiner Karten an diesem Ort.',
    abilityKind: 'ally_boost',
  },
  ivt_piercer: {
    id: 'ivt_piercer',
    name: 'Nullstellen-Speer',
    shortName: 'ZWS',
    discipline: 'analysis',
    rarity: 'epic',
    cost: 3,
    basePower: 5,
    artKind: 'ivt_piercer',
    taskTopic: 'stetigkeit',
    abilityTitle: 'Riesen-Konter',
    abilityText: '+5 Power, wenn der Gegner hier eine Karte mit 6+ Power hat.',
    abilityKind: 'counter_heavy',
  },
  extrema_crown: {
    id: 'extrema_crown',
    name: 'Maximum-Krone',
    shortName: 'Extremum',
    discipline: 'analysis',
    rarity: 'epic',
    cost: 4,
    basePower: 7,
    artKind: 'extrema_crown',
    taskTopic: 'extrema',
    abilityTitle: 'Gipfel-Aura',
    abilityText: 'Gibt deinen anderen beiden Orten je +2 Power.',
    abilityKind: 'other_lanes',
  },
  euler_phoenix: {
    id: 'euler_phoenix',
    name: 'Euler-Identität',
    shortName: 'Euler',
    discipline: 'analysis',
    rarity: 'legendary',
    cost: 5,
    basePower: 8,
    artKind: 'euler_phoenix',
    taskTopic: 'reihen',
    abilityTitle: 'Perfekte Harmonie',
    abilityText: 'Verdoppelt seine Power, wenn du diese Runde richtig gerechnet hast.',
    abilityKind: 'math_double',
  },
};

export const ALL_SNAP_CARD_IDS = Object.keys(SNAP_CARDS);

export const SNAP_LOCATIONS: SnapLocationDef[] = [
  {
    id: 'eigen_bridge',
    name: 'Eigenraum',
    shortRule: 'LinAlg +3',
    accent: 'blue',
    effect: 'boost_linalg',
  },
  {
    id: 'taylor_peak',
    name: 'Taylor-Gipfel',
    shortRule: 'Analysis +3',
    accent: 'amber',
    effect: 'boost_analysis',
  },
  {
    id: 'det_core',
    name: 'Det-Kern',
    shortRule: 'Power ×2',
    accent: 'violet',
    effect: 'double_total',
  },
  {
    id: 'convergence_gate',
    name: 'Konvergenz',
    shortRule: '3+ Karten: +6',
    accent: 'emerald',
    effect: 'swarm_bonus',
  },
  {
    id: 'orthogonal_field',
    name: 'Orthogonal',
    shortRule: '1 Karte: +5',
    accent: 'blue',
    effect: 'solo_bonus',
  },
  {
    id: 'chain_chamber',
    name: 'Ketten-Feld',
    shortRule: 'Kosten 3+: +3',
    accent: 'amber',
    effect: 'heavy_bonus',
  },
  {
    id: 'vector_plaza',
    name: 'Vektor-Platz',
    shortRule: 'Alle +2',
    accent: 'emerald',
    effect: 'all_plus_two',
  },
  {
    id: 'klausur_vault',
    name: 'Mathe-Boost',
    shortRule: 'Richtig: +2/K',
    accent: 'violet',
    effect: 'math_bonus',
  },
];

export const STARTER_DECK_IDS = [
  'matrix_blade',
  'limit_comet',
  'kernel_shield',
  'tangent_lance',
  'det_hammer',
  'series_nova',
  'gram_orb',
  'rank_titan',
];

export const STARTER_UNLOCKED_IDS = [
  'matrix_blade',
  'limit_comet',
  'kernel_shield',
  'epsilon_dome',
  'tangent_lance',
  'basis_twin',
  'gram_orb',
  'det_hammer',
  'series_nova',
  'chain_spark',
  'transpose_mirror',
  'rank_titan',
];

export const SNAP_TOPIC_LABELS_DE: Record<TaskTopic, string> = {
  determinanten: 'Determinanten & Invertierbarkeit',
  matrizen: 'Matrizen & Multiplikation',
  vektorraeume: 'Vektorräume, Rang & Kern',
  eigenwerte: 'Eigenwerte & Spur',
  folgen: 'Folgen & Grenzwerte',
  reihen: 'Reihen & Konvergenz',
  stetigkeit: 'Stetigkeit & Zwischenwertsatz',
  ableitungen: 'Ableitungen & Kettenregel',
  extrema: "Extrema & L'Hôpital",
};

const STORAGE_KEY = 'vectoria_snap_profile_v1';

export function getCardLevel(profile: SnapProfile, cardId: string): number {
  return Math.max(1, Math.min(5, profile.cardLevels[cardId] ?? 1));
}

export function getCardPower(cardId: string, level: number): number {
  const def = SNAP_CARDS[cardId];
  if (!def) return 0;
  return def.basePower + (Math.max(1, level) - 1);
}

export function getUpgradeCost(level: number): number {
  return 60 + (level - 1) * 55;
}

export function getDeckAvgCost(deck: string[]): string {
  if (deck.length === 0) return '0.0';
  const sum = deck.reduce((acc, id) => acc + (SNAP_CARDS[id]?.cost ?? 2), 0);
  return (sum / deck.length).toFixed(1);
}

export function buildSmartRandomDeck(unlockedIds: string[]): string[] {
  const pool = [...unlockedIds];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const linalg = pool.filter((id) => SNAP_CARDS[id]?.discipline === 'linalg');
  const analysis = pool.filter((id) => SNAP_CARDS[id]?.discipline === 'analysis');
  const picked: string[] = [];
  for (const id of linalg.slice(0, 4)) picked.push(id);
  for (const id of analysis.slice(0, 4)) picked.push(id);
  for (const id of pool) {
    if (picked.length >= 8) break;
    if (!picked.includes(id)) picked.push(id);
  }
  return picked.slice(0, 8);
}

export function rollVaultReward(
  tier: VaultTier,
  profile: SnapProfile,
): { gold: number; cards: { cardId: string; isNew: boolean }[] } {
  const gold =
    tier === 'magic'
      ? 140 + Math.floor(Math.random() * 50)
      : tier === 'gold'
        ? 85 + Math.floor(Math.random() * 35)
        : 45 + Math.floor(Math.random() * 25);

  const locked = ALL_SNAP_CARD_IDS.filter((id) => !profile.unlockedCards.includes(id));
  const cardCount = tier === 'magic' ? 3 : 2;
  const drops: { cardId: string; isNew: boolean }[] = [];

  if (locked.length > 0 && (tier !== 'silver' || Math.random() < 0.55)) {
    const newId = locked[Math.floor(Math.random() * locked.length)];
    drops.push({ cardId: newId, isNew: true });
  }

  while (drops.length < cardCount) {
    const pick =
      profile.unlockedCards[Math.floor(Math.random() * profile.unlockedCards.length)] ??
      STARTER_DECK_IDS[0];
    if (!drops.some((d) => d.cardId === pick)) {
      drops.push({ cardId: pick, isNew: false });
    } else {
      break;
    }
  }

  return { gold, cards: drops };
}

export function createDefaultProfile(): SnapProfile {
  return {
    level: 1,
    xp: 0,
    gold: 120,
    trophies: 0,
    wins: 0,
    bestStreak: 0,
    activeDeck: [...STARTER_DECK_IDS],
    unlockedCards: [...STARTER_UNLOCKED_IDS],
    cardLevels: {},
    vaults: [{ id: 'welcome_gold_vault', tier: 'gold', label: 'Willkommens-Kapsel' }],
    quests: [
      {
        id: 'q_math_5',
        title: '5 Mathe-Aufgaben lösen',
        kind: 'solve_math',
        progress: 0,
        target: 5,
        rewardGold: 75,
        claimed: false,
      },
      {
        id: 'q_win_2',
        title: '2 Duelle gewinnen',
        kind: 'win_matches',
        progress: 0,
        target: 2,
        rewardGold: 110,
        rewardVault: 'magic',
        claimed: false,
      },
      {
        id: 'q_play_12',
        title: '12 Taktik-Karten ausspielen',
        kind: 'play_cards',
        progress: 0,
        target: 12,
        rewardGold: 85,
        rewardVault: 'gold',
        claimed: false,
      },
    ],
    topicStats: {},
  };
}

export function loadSnapProfile(): SnapProfile {
  if (typeof window === 'undefined') return createDefaultProfile();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<SnapProfile>;
    const base = createDefaultProfile();
    const validDeck =
      Array.isArray(parsed.activeDeck) && parsed.activeDeck.length === 8
        ? parsed.activeDeck.filter((id) => Boolean(SNAP_CARDS[id]))
        : base.activeDeck;
    return {
      ...base,
      ...parsed,
      activeDeck: validDeck.length === 8 ? validDeck : base.activeDeck,
      unlockedCards:
        Array.isArray(parsed.unlockedCards) && parsed.unlockedCards.length >= 8
          ? parsed.unlockedCards.filter((id) => Boolean(SNAP_CARDS[id]))
          : base.unlockedCards,
      vaults: Array.isArray(parsed.vaults) ? parsed.vaults.slice(0, 3) : base.vaults,
      quests: Array.isArray(parsed.quests) && parsed.quests.length > 0 ? parsed.quests : base.quests,
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveSnapProfile(profile: SnapProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues
  }
}

export function getLeagueInfo(trophies: number): { name: string; nextAt: number; color: string } {
  if (trophies >= 500) return { name: 'Vektor-Großmeister', nextAt: 1000, color: '#9333EA' };
  if (trophies >= 250) return { name: 'Eigenwert-Liga', nextAt: 500, color: '#F59E0B' };
  if (trophies >= 100) return { name: 'Matrix-Liga', nextAt: 250, color: '#1CB0F6' };
  return { name: 'Campus-Liga', nextAt: 100, color: '#58CC02' };
}
