import type { DeckArchetype } from './types';
import type { TaskTopic } from '../math/taskGenerator';

export interface ClashCardMeta {
  id: string;
  name: string;
  shortName: string;
  discipline: 'linalg' | 'analysis';
  topicLabel: string;
  emoji: string;
  elixir: number;
  baseDamage: number;
  baseShield: number;
  role: 'attack' | 'shield' | 'hybrid' | 'burst';
  flavor: string;
}

export const CLASH_CARDS: Record<string, ClashCardMeta> = {
  // ── LINEARE ALGEBRA (BLAU) ─────────────────────────────────
  linear_combination: {
    id: 'linear_combination',
    name: 'Vektor-Stoß',
    shortName: 'Vektor',
    discipline: 'linalg',
    topicLabel: 'Vektoren',
    emoji: '⚔️',
    elixir: 2,
    baseDamage: 16,
    baseShield: 0,
    role: 'attack',
    flavor: 'Schneller Vektor-Angriff für wenig Elixier.',
  },
  subspace_shield: {
    id: 'subspace_shield',
    name: 'Raum-Schild',
    shortName: 'Schild',
    discipline: 'linalg',
    topicLabel: 'Rang/Kern',
    emoji: '🛡️',
    elixir: 2,
    baseDamage: 0,
    baseShield: 22,
    role: 'shield',
    flavor: 'Starker Schutzwall für deinen Turm.',
  },
  shear_matrix: {
    id: 'shear_matrix',
    name: 'Scher-Hieb',
    shortName: 'Scherung',
    discipline: 'linalg',
    topicLabel: 'Matrizen',
    emoji: '⚡',
    elixir: 3,
    baseDamage: 22,
    baseShield: 4,
    role: 'hybrid',
    flavor: 'Verbiegt die Arena mit solidem Treffer.',
  },
  rotation_matrix: {
    id: 'rotation_matrix',
    name: 'Wirbel-Drehung',
    shortName: 'Drehung',
    discipline: 'linalg',
    topicLabel: 'Matrizen',
    emoji: '🌀',
    elixir: 3,
    baseDamage: 15,
    baseShield: 14,
    role: 'hybrid',
    flavor: 'Angriff & Schutz in einem Zug!',
  },
  scaling_matrix: {
    id: 'scaling_matrix',
    name: 'Kraft-Matrix',
    shortName: 'Skalier.',
    discipline: 'linalg',
    topicLabel: 'Matrizen',
    emoji: '💎',
    elixir: 3,
    baseDamage: 25,
    baseShield: 0,
    role: 'attack',
    flavor: 'Vergrößert deine Schlagkraft spürbar.',
  },
  inverse_matrix: {
    id: 'inverse_matrix',
    name: 'Umkehr A⁻¹',
    shortName: 'Inverse',
    discipline: 'linalg',
    topicLabel: 'Det ≠ 0',
    emoji: '🔁',
    elixir: 4,
    baseDamage: 26,
    baseShield: 12,
    role: 'hybrid',
    flavor: 'Starker Schlag + fetter Turm-Schild!',
  },
  determinant_burst: {
    id: 'determinant_burst',
    name: 'Det-Explosion',
    shortName: 'Det-Stoß',
    discipline: 'linalg',
    topicLabel: 'Determinante',
    emoji: '💥',
    elixir: 4,
    baseDamage: 34,
    baseShield: 0,
    role: 'burst',
    flavor: 'Schwerer Turm-Brecher über Determinanten.',
  },
  eigen_strike: {
    id: 'eigen_strike',
    name: 'Eigen-Strahl',
    shortName: 'Eigenwert',
    discipline: 'linalg',
    topicLabel: 'Eigenwerte',
    emoji: '🎯',
    elixir: 5,
    baseDamage: 42,
    baseShield: 0,
    role: 'burst',
    flavor: 'Massiver Laser-Treffer auf den Boss-Turm!',
  },
  gram_schmidt: {
    id: 'gram_schmidt',
    name: 'Gram-Schmidt',
    shortName: 'Ortho',
    discipline: 'linalg',
    topicLabel: 'Vektoren',
    emoji: '✨',
    elixir: 3,
    baseDamage: 8,
    baseShield: 24,
    role: 'shield',
    flavor: 'Orthogonaler Mega-Schild + Konter.',
  },
  rank_restore: {
    id: 'rank_restore',
    name: 'Rang-Rettung',
    shortName: 'Rang +',
    discipline: 'linalg',
    topicLabel: 'Rang',
    emoji: '🏰',
    elixir: 2,
    baseDamage: 10,
    baseShield: 14,
    role: 'hybrid',
    flavor: 'Günstiger Allrounder für Turm-Abwehr.',
  },

  // ── ANALYSIS (GOLD) ────────────────────────────────────────
  domain_shift: {
    id: 'domain_shift',
    name: 'Gipfel-Blitz',
    shortName: 'Gipfel',
    discipline: 'analysis',
    topicLabel: 'Extrema',
    emoji: '⚡',
    elixir: 2,
    baseDamage: 17,
    baseShield: 0,
    role: 'attack',
    flavor: 'Blitzschneller Extremwert-Treffer.',
  },
  monotonic_bound: {
    id: 'monotonic_bound',
    name: 'Folgen-Wall',
    shortName: 'Wall',
    discipline: 'analysis',
    topicLabel: 'Folgen',
    emoji: '🧱',
    elixir: 2,
    baseDamage: 0,
    baseShield: 22,
    role: 'shield',
    flavor: 'Monotone Schutzmauer für deinen Turm.',
  },
  differentiate: {
    id: 'differentiate',
    name: "Ableitung f'",
    shortName: "Ableit. f'",
    discipline: 'analysis',
    topicLabel: 'Ableitung',
    emoji: '📈',
    elixir: 3,
    baseDamage: 24,
    baseShield: 0,
    role: 'attack',
    flavor: 'Schneidet mit voller Steigung durch!',
  },
  geometric_series: {
    id: 'geometric_series',
    name: 'Feuer-Salve',
    shortName: 'Salve',
    discipline: 'analysis',
    topicLabel: 'Reihen',
    emoji: '🔥',
    elixir: 3,
    baseDamage: 26,
    baseShield: 0,
    role: 'attack',
    flavor: '4 Feuerbälle der geometrischen Reihe!',
  },
  epsilon_delta_ward: {
    id: 'epsilon_delta_ward',
    name: 'ε-δ Barriere',
    shortName: 'ε-δ Schild',
    discipline: 'analysis',
    topicLabel: 'Stetigkeit',
    emoji: '🔮',
    elixir: 3,
    baseDamage: 6,
    baseShield: 26,
    role: 'shield',
    flavor: 'Unzerbrechliche Stetigkeits-Kuppel!',
  },
  ivt_strike: {
    id: 'ivt_strike',
    name: 'Nullstellen-Speer',
    shortName: 'Nullstelle',
    discipline: 'analysis',
    topicLabel: 'ZWS',
    emoji: '🗡️',
    elixir: 3,
    baseDamage: 25,
    baseShield: 5,
    role: 'hybrid',
    flavor: 'Durchbohrt jeden Boss-Schild direkt!',
  },
  limit_surge: {
    id: 'limit_surge',
    name: 'Limes-Komet',
    shortName: 'Limes',
    discipline: 'analysis',
    topicLabel: 'Grenzwert',
    emoji: '☄️',
    elixir: 4,
    baseDamage: 35,
    baseShield: 0,
    role: 'burst',
    flavor: 'Riesiger Grenzwert-Komet auf den Boss!',
  },
  extrema_hunter: {
    id: 'extrema_hunter',
    name: 'Gipfel-Meteor',
    shortName: 'Meteor',
    discipline: 'analysis',
    topicLabel: "f'(x)=0",
    emoji: '🌋',
    elixir: 5,
    baseDamage: 44,
    baseShield: 0,
    role: 'burst',
    flavor: 'Brutaler Turm-Vernichter bei f\'(x)=0!',
  },
};

export const ALL_CLASH_CARD_IDS = Object.keys(CLASH_CARDS);

export const PRESET_DECKS: Record<DeckArchetype, string[]> = {
  spectral_vanguard: [
    'linear_combination',
    'subspace_shield',
    'rank_restore',
    'shear_matrix',
    'rotation_matrix',
    'scaling_matrix',
    'determinant_burst',
    'eigen_strike',
  ],
  series_architect: [
    'domain_shift',
    'monotonic_bound',
    'differentiate',
    'geometric_series',
    'epsilon_delta_ward',
    'ivt_strike',
    'limit_surge',
    'extrema_hunter',
  ],
  mixed_exam: [
    'linear_combination',
    'subspace_shield',
    'differentiate',
    'geometric_series',
    'rotation_matrix',
    'epsilon_delta_ward',
    'determinant_burst',
    'extrema_hunter',
  ],
};

export interface TopicStat {
  solved: number;
  total: number;
}

export interface PlayerProfile {
  gold: number;
  crowns: number;
  xp: number;
  level: number;
  selectedHero: DeckArchetype;
  activeDeck: string[]; // Always exactly 8 cards!
  cardLevels: Record<string, number>;
  highestArenaUnlocked: number; // 0..3
  wins: number;
  bestStreak: number;
  topicStats: Partial<Record<TaskTopic, TopicStat>>;
}

const STORAGE_KEY = 'vectoria_clash_profile_v1';

export function createDefaultProfile(): PlayerProfile {
  return {
    gold: 120,
    crowns: 0,
    xp: 0,
    level: 1,
    selectedHero: 'mixed_exam',
    activeDeck: [...PRESET_DECKS.mixed_exam],
    cardLevels: {},
    highestArenaUnlocked: 0,
    wins: 0,
    bestStreak: 0,
    topicStats: {},
  };
}

export function loadPlayerProfile(): PlayerProfile {
  if (typeof window === 'undefined') return createDefaultProfile();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const validDeck =
      Array.isArray(parsed.activeDeck) &&
      parsed.activeDeck.length === 8 &&
      parsed.activeDeck.every((id) => Boolean(CLASH_CARDS[id]))
        ? parsed.activeDeck
        : [...PRESET_DECKS.mixed_exam];
    return {
      ...createDefaultProfile(),
      ...parsed,
      activeDeck: validDeck,
      cardLevels: parsed.cardLevels ?? {},
      topicStats: parsed.topicStats ?? {},
    };
  } catch {
    return createDefaultProfile();
  }
}

export function savePlayerProfile(profile: PlayerProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCardLevel(profile: PlayerProfile, cardId: string): number {
  return profile.cardLevels[cardId] ?? 1;
}

export function getCardUpgradeCost(level: number): number {
  return level * 50;
}

export function getCardEffectiveStats(cardId: string, level: number): { damage: number; shield: number } {
  const card = CLASH_CARDS[cardId];
  if (!card) return { damage: 10, shield: 0 };
  const lvlBonus = Math.max(0, level - 1);
  return {
    damage: card.baseDamage > 0 ? card.baseDamage + lvlBonus * 4 : 0,
    shield: card.baseShield > 0 ? card.baseShield + lvlBonus * 4 : 0,
  };
}

export function getAverageElixir(deckIds: string[]): string {
  if (deckIds.length === 0) return '0.0';
  const sum = deckIds.reduce((acc, id) => acc + (CLASH_CARDS[id]?.elixir ?? 3), 0);
  return (sum / deckIds.length).toFixed(1);
}

export const TOPIC_LABELS_DE: Record<TaskTopic, string> = {
  determinanten: 'Determinanten',
  matrizen: 'Matrizen',
  vektorraeume: 'Vektoren & Rang',
  eigenwerte: 'Eigenwerte',
  ableitungen: 'Ableitungen',
  extrema: 'Extremstellen',
  folgen: 'Grenzwerte',
  reihen: 'Reihen',
  stetigkeit: 'Stetigkeit & ZWS',
};
