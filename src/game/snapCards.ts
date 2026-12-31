import type { CardArtKind } from '../components/icons/GameIcons';
import type { TaskTopic } from '../math/taskGenerator';

export type SnapDiscipline = 'linalg' | 'analysis';
export type SnapRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type VaultTier = 'silver' | 'gold' | 'magic';
export type CardType = 'unit' | 'spell';

export type CardKeyword =
  | 'Schild'
  | 'Durchbruch'
  | 'Erstschlag'
  | 'Spott'
  | 'Flanken-Buff';

export type SpellKind =
  | 'damage_lane'
  | 'aoe_enemy'
  | 'buff_ally'
  | 'shield_ally'
  | 'debuff_enemy';

export interface SnapCardDef {
  id: string;
  name: string;
  shortName: string;
  discipline: SnapDiscipline;
  rarity: SnapRarity;
  type: CardType;
  cost: number; // 1..6 Energy
  atk: number; // unit ATK or spell magnitude
  hp: number; // unit HP (0 for spells)
  keywords: CardKeyword[];
  spellKind?: SpellKind;
  artKind: CardArtKind;
  taskTopic: TaskTopic;
  abilityTitle: string;
  abilityText: string;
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
  vaults: SnapVault[];
  quests: SnapQuest[];
  topicStats: Partial<Record<TaskTopic, { solved: number; total: number }>>;
  /** Tracks missed Klausur diagnosticTags for targeted Schwachstellen-Drill */
  weaknessLog: Record<string, number>;
}

export const SNAP_CARDS: Record<string, SnapCardDef> = {
  // ── LINEARE ALGEBRA 1 (COBALT BLUE — STRUKTUR, SCHUTZ & SKALIERUNG) ──
  matrix_blade: {
    id: 'matrix_blade',
    name: 'Matrix-Klinge',
    shortName: 'Matrix',
    discipline: 'linalg',
    rarity: 'common',
    type: 'unit',
    cost: 1,
    atk: 2,
    hp: 2,
    keywords: ['Erstschlag'],
    artKind: 'matrix_blade',
    taskTopic: 'matrizen',
    abilityTitle: 'Erstschlag',
    abilityText: 'Schlägt im Lane-Kampf zuerst zu, bevor der Gegner kontert.',
  },
  kernel_shield: {
    id: 'kernel_shield',
    name: 'Kern-Wächter',
    shortName: 'Kern',
    discipline: 'linalg',
    rarity: 'common',
    type: 'unit',
    cost: 2,
    atk: 1,
    hp: 5,
    keywords: ['Schild', 'Spott'],
    artKind: 'kernel_shield',
    taskTopic: 'vektorraeume',
    abilityTitle: 'Schild & Spott',
    abilityText: 'Blockt den ersten Treffer komplett und hält die Lane stabil.',
  },
  basis_twin: {
    id: 'basis_twin',
    name: 'Basis-Verbund',
    shortName: 'Basis',
    discipline: 'linalg',
    rarity: 'common',
    type: 'unit',
    cost: 2,
    atk: 2,
    hp: 3,
    keywords: ['Flanken-Buff'],
    artKind: 'basis_twin',
    taskTopic: 'matrizen',
    abilityTitle: 'Flanken-Buff',
    abilityText: 'Gibt benachbarten eigenen Einheiten sofort +1 ATK / +1 HP.',
  },
  gram_orb: {
    id: 'gram_orb',
    name: 'Orthogonal-Schild',
    shortName: 'Orthogonal',
    discipline: 'linalg',
    rarity: 'rare',
    type: 'spell',
    cost: 2,
    atk: 2,
    hp: 0,
    keywords: ['Schild'],
    spellKind: 'shield_ally',
    artKind: 'gram_orb',
    taskTopic: 'vektorraeume',
    abilityTitle: 'Orthogonal-Zauber',
    abilityText: 'Gibt einer eigenen Einheit Schild sowie +1 ATK / +2 HP.',
  },
  det_hammer: {
    id: 'det_hammer',
    name: 'Det-Brecher',
    shortName: 'det(A)',
    discipline: 'linalg',
    rarity: 'rare',
    type: 'unit',
    cost: 3,
    atk: 4,
    hp: 3,
    keywords: ['Durchbruch'],
    artKind: 'det_hammer',
    taskTopic: 'determinanten',
    abilityTitle: 'Durchbruch',
    abilityText: 'Überschüssiger Schaden trifft direkt den gegnerischen Turm.',
  },
  transpose_mirror: {
    id: 'transpose_mirror',
    name: 'Rang-Reduktion',
    shortName: 'Rang -2',
    discipline: 'linalg',
    rarity: 'epic',
    type: 'spell',
    cost: 3,
    atk: 3,
    hp: 0,
    keywords: [],
    spellKind: 'debuff_enemy',
    artKind: 'transpose_mirror',
    taskTopic: 'determinanten',
    abilityTitle: 'Kollaps-Zauber',
    abilityText: 'Senkt gegnerische Einheit auf einer Lane um -2 ATK und fügt 2 Schaden zu.',
  },
  rank_titan: {
    id: 'rank_titan',
    name: 'Vollrang-Titan',
    shortName: 'Vollrang',
    discipline: 'linalg',
    rarity: 'epic',
    type: 'unit',
    cost: 4,
    atk: 4,
    hp: 6,
    keywords: ['Schild', 'Durchbruch'],
    artKind: 'rank_titan',
    taskTopic: 'vektorraeume',
    abilityTitle: 'Schild & Durchbruch',
    abilityText: 'Schwerer LinAlg-Koloss mit Schild und direktem Turm-Durchbruch.',
  },
  eigen_prism: {
    id: 'eigen_prism',
    name: 'Eigenwert-Boost',
    shortName: 'Eigenwert',
    discipline: 'linalg',
    rarity: 'legendary',
    type: 'spell',
    cost: 3,
    atk: 3,
    hp: 0,
    keywords: ['Durchbruch'],
    spellKind: 'buff_ally',
    artKind: 'eigen_prism',
    taskTopic: 'eigenwerte',
    abilityTitle: 'Spektral-Skalierung',
    abilityText: 'Skaliert eine eigene Einheit um +3 ATK / +2 HP und verleiht Durchbruch.',
  },

  // ── ANALYSIS 1 (TANGERINE AMBER — GRENZWERTE, BURST & SPELLS) ────────
  limit_comet: {
    id: 'limit_comet',
    name: 'Grenzwert-Läufer',
    shortName: 'Limes',
    discipline: 'analysis',
    rarity: 'common',
    type: 'unit',
    cost: 1,
    atk: 3,
    hp: 1,
    keywords: ['Erstschlag'],
    artKind: 'limit_comet',
    taskTopic: 'folgen',
    abilityTitle: 'Erstschlag',
    abilityText: 'Schneller 1-Energie-Angreifer, ideal um feindliche Einheiten abzuräumen.',
  },
  epsilon_dome: {
    id: 'epsilon_dome',
    name: 'Epsilon-Barriere',
    shortName: 'ε-δ Wall',
    discipline: 'analysis',
    rarity: 'common',
    type: 'unit',
    cost: 2,
    atk: 2,
    hp: 4,
    keywords: ['Schild'],
    artKind: 'epsilon_dome',
    taskTopic: 'stetigkeit',
    abilityTitle: 'Schild-Band',
    abilityText: 'Fängt den ersten Treffer spurlos ab und blockt feindliche Angriffe.',
  },
  tangent_lance: {
    id: 'tangent_lance',
    name: 'Tangenten-Stoß',
    shortName: "f'(x)",
    discipline: 'analysis',
    rarity: 'common',
    type: 'spell',
    cost: 2,
    atk: 3,
    hp: 0,
    keywords: [],
    spellKind: 'damage_lane',
    artKind: 'tangent_lance',
    taskTopic: 'ableitungen',
    abilityTitle: 'Direkt-Zauber',
    abilityText: 'Fügt der feindlichen Einheit auf einer Lane (oder dem Turm) 3 Schaden zu.',
  },
  series_nova: {
    id: 'series_nova',
    name: 'Divergenz-Schwarm',
    shortName: 'Divergenz',
    discipline: 'analysis',
    rarity: 'rare',
    type: 'spell',
    cost: 3,
    atk: 2,
    hp: 0,
    keywords: [],
    spellKind: 'aoe_enemy',
    artKind: 'series_nova',
    taskTopic: 'reihen',
    abilityTitle: 'Flächen-Zauber',
    abilityText: 'Fügt ALLEN gegnerischen Einheiten auf dem Feld 2 Schaden zu.',
  },
  chain_spark: {
    id: 'chain_spark',
    name: 'Ketten-Sprinter',
    shortName: 'Kette',
    discipline: 'analysis',
    rarity: 'rare',
    type: 'unit',
    cost: 3,
    atk: 3,
    hp: 3,
    keywords: ['Flanken-Buff', 'Erstschlag'],
    artKind: 'chain_spark',
    taskTopic: 'ableitungen',
    abilityTitle: 'Kette & Erstschlag',
    abilityText: 'Bufft Nachbar-Lanes (+1/+1) und greift mit Erstschlag an.',
  },
  ivt_piercer: {
    id: 'ivt_piercer',
    name: 'Nullstellen-Speer',
    shortName: 'ZWS',
    discipline: 'analysis',
    rarity: 'epic',
    type: 'unit',
    cost: 4,
    atk: 5,
    hp: 3,
    keywords: ['Erstschlag', 'Durchbruch'],
    artKind: 'ivt_piercer',
    taskTopic: 'stetigkeit',
    abilityTitle: 'Erstschlag & Durchbruch',
    abilityText: 'Schneidet durch Blocker und schickt Restschaden an den Turm.',
  },
  extrema_crown: {
    id: 'extrema_crown',
    name: "L'Hôpital-Strahl",
    shortName: "L'Hôpital",
    discipline: 'analysis',
    rarity: 'epic',
    type: 'spell',
    cost: 4,
    atk: 5,
    hp: 0,
    keywords: [],
    spellKind: 'damage_lane',
    artKind: 'extrema_crown',
    taskTopic: 'extrema',
    abilityTitle: 'Präzisions-Strahl',
    abilityText: 'Fügt einer feindlichen Einheit (oder freiem Turm) 5 Schaden zu.',
  },
  euler_phoenix: {
    id: 'euler_phoenix',
    name: 'Euler-Koloss',
    shortName: 'Euler',
    discipline: 'analysis',
    rarity: 'legendary',
    type: 'unit',
    cost: 5,
    atk: 6,
    hp: 5,
    keywords: ['Schild', 'Durchbruch', 'Flanken-Buff'],
    artKind: 'euler_phoenix',
    taskTopic: 'reihen',
    abilityTitle: 'Legendärer Finisher',
    abilityText: 'Schild, Durchbruch und +1/+1 für angrenzende Einheiten.',
  },
};

export const ALL_SNAP_CARD_IDS = Object.keys(SNAP_CARDS);

export const STARTER_DECK_IDS = [
  'matrix_blade',
  'limit_comet',
  'kernel_shield',
  'tangent_lance',
  'basis_twin',
  'det_hammer',
  'series_nova',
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

const STORAGE_KEY = 'vectoria_lanes_profile_v7';

export function getCardLevel(profile: SnapProfile, cardId: string): number {
  return Math.max(1, Math.min(5, profile.cardLevels[cardId] ?? 1));
}

export function getCardCombatStats(cardId: string, level: number): { atk: number; hp: number } {
  const def = SNAP_CARDS[cardId];
  if (!def) return { atk: 0, hp: 0 };
  const bonus = Math.max(0, level - 1);
  if (def.type === 'spell') {
    return { atk: def.atk + Math.floor(bonus / 2), hp: 0 };
  }
  return {
    atk: def.atk + Math.floor(bonus / 2),
    hp: def.hp + bonus,
  };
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
  const units = pool.filter((id) => SNAP_CARDS[id]?.type === 'unit');
  const spells = pool.filter((id) => SNAP_CARDS[id]?.type === 'spell');
  const picked: string[] = [];
  for (const id of units.slice(0, 6)) picked.push(id);
  for (const id of spells.slice(0, 2)) picked.push(id);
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

  if (locked.length > 0 && (tier !== 'silver' || Math.random() < 0.6)) {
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
        title: '5 Klausur- oder Konzept-Aufgaben lösen',
        kind: 'solve_math',
        progress: 0,
        target: 5,
        rewardGold: 75,
        claimed: false,
      },
      {
        id: 'q_win_2',
        title: '2 Lane-Duelle gewinnen',
        kind: 'win_matches',
        progress: 0,
        target: 2,
        rewardGold: 110,
        rewardVault: 'magic',
        claimed: false,
      },
      {
        id: 'q_play_12',
        title: '12 Karten auf Lanes ausspielen',
        kind: 'play_cards',
        progress: 0,
        target: 12,
        rewardGold: 85,
        rewardVault: 'gold',
        claimed: false,
      },
    ],
    topicStats: {},
    weaknessLog: {},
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
      weaknessLog: parsed.weaknessLog && typeof parsed.weaknessLog === 'object' ? parsed.weaknessLog : {},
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
