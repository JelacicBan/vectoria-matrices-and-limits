import type { DeckArchetype } from './types';
import type { TaskTopic } from '../math/taskGenerator';

export type CardRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type CardDeployKind =
  | 'troop'
  | 'tank_troop'
  | 'splash_troop'
  | 'twin_troop'
  | 'phoenix'
  | 'spell_bolt'
  | 'lane_laser'
  | 'tower_shield';

export interface ClashCardMeta {
  id: string;
  name: string;
  shortName: string;
  discipline: 'linalg' | 'analysis';
  rarity: CardRarity;
  deployKind: CardDeployKind;
  topicLabel: string;
  emoji: string;
  elixir: number;
  baseDamage: number;
  baseShield: number;
  unitHp: number;
  unitSpeed: number; // arena units per second (0..100 lane)
  flavor: string;
}

export const CLASH_CARDS: Record<string, ClashCardMeta> = {
  // ── LINEARE ALGEBRA (BLAU) ─────────────────────────────────
  linear_combination: {
    id: 'linear_combination',
    name: 'Vektor-Ritter',
    shortName: 'Ritter',
    discipline: 'linalg',
    rarity: 'common',
    deployKind: 'troop',
    topicLabel: 'Vektoren',
    emoji: '⚔️',
    elixir: 2,
    baseDamage: 18,
    baseShield: 0,
    unitHp: 46,
    unitSpeed: 18,
    flavor: 'Flinker Ritter, der schnell zur Brücke sprintet.',
  },
  subspace_shield: {
    id: 'subspace_shield',
    name: 'Raum-Schild',
    shortName: 'Schild',
    discipline: 'linalg',
    rarity: 'common',
    deployKind: 'tower_shield',
    topicLabel: 'Blitz-Check',
    emoji: '🛡️',
    elixir: 2,
    baseDamage: 0,
    baseShield: 26,
    unitHp: 0,
    unitSpeed: 0,
    flavor: '2-Sekunden Wahr/Falsch-Konter! Schützt deine Türme.',
  },
  rank_restore: {
    id: 'rank_restore',
    name: 'Rang-Wächter',
    shortName: 'Wächter',
    discipline: 'linalg',
    rarity: 'common',
    deployKind: 'tower_shield',
    topicLabel: 'Blitz-Check',
    emoji: '🏰',
    elixir: 2,
    baseDamage: 12,
    baseShield: 18,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Blitz-Check: Heilt Turm-Schild & kontert Gegner.',
  },
  shear_matrix: {
    id: 'shear_matrix',
    name: 'Scher-Golem',
    shortName: 'Golem',
    discipline: 'linalg',
    rarity: 'rare',
    deployKind: 'tank_troop',
    topicLabel: 'Matrizen',
    emoji: '🗿',
    elixir: 3,
    baseDamage: 22,
    baseShield: 6,
    unitHp: 82,
    unitSpeed: 12,
    flavor: 'Zäher Tank mit hohen HP — blockt Gegner-Wellen.',
  },
  rotation_matrix: {
    id: 'rotation_matrix',
    name: 'Wirbel-Klinge',
    shortName: 'Wirbel',
    discipline: 'linalg',
    rarity: 'rare',
    deployKind: 'splash_troop',
    topicLabel: 'Matrizen',
    emoji: '🌀',
    elixir: 3,
    baseDamage: 20,
    baseShield: 10,
    unitHp: 56,
    unitSpeed: 17,
    flavor: 'Wirbelt Gegner auf der Brücke mit Flächenschaden weg.',
  },
  scaling_matrix: {
    id: 'scaling_matrix',
    name: 'Kraft-Lanze',
    shortName: 'Lanze',
    discipline: 'linalg',
    rarity: 'rare',
    deployKind: 'troop',
    topicLabel: 'Matrizen',
    emoji: '💎',
    elixir: 3,
    baseDamage: 28,
    baseShield: 0,
    unitHp: 54,
    unitSpeed: 19,
    flavor: 'Hoher Einzelschaden — knackt Türme rasant.',
  },
  inverse_matrix: {
    id: 'inverse_matrix',
    name: 'Umkehr-Paladin',
    shortName: 'Paladin',
    discipline: 'linalg',
    rarity: 'epic',
    deployKind: 'tank_troop',
    topicLabel: 'Det ≠ 0',
    emoji: '🔁',
    elixir: 4,
    baseDamage: 28,
    baseShield: 16,
    unitHp: 94,
    unitSpeed: 13,
    flavor: 'Starker Tank + sofortiger Turm-Schild!',
  },
  determinant_burst: {
    id: 'determinant_burst',
    name: 'Det-Explosion',
    shortName: 'Det-Stoß',
    discipline: 'linalg',
    rarity: 'rare',
    deployKind: 'spell_bolt',
    topicLabel: 'Determinante',
    emoji: '💥',
    elixir: 4,
    baseDamage: 38,
    baseShield: 0,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Direkter Turm-Zauber — trifft sofort ohne Laufzeit!',
  },
  eigen_strike: {
    id: 'eigen_strike',
    name: 'Eigen-Strahl',
    shortName: 'Eigenwert',
    discipline: 'linalg',
    rarity: 'epic',
    deployKind: 'lane_laser',
    topicLabel: 'Eigenwerte',
    emoji: '🎯',
    elixir: 5,
    baseDamage: 46,
    baseShield: 0,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Durchschlägt die GANZE Spur bis zum Turm!',
  },
  gram_schmidt: {
    id: 'gram_schmidt',
    name: 'Ortho-Kleriker',
    shortName: 'Ortho',
    discipline: 'linalg',
    rarity: 'rare',
    deployKind: 'tower_shield',
    topicLabel: 'Vektoren',
    emoji: '✨',
    elixir: 3,
    baseDamage: 12,
    baseShield: 28,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Riesiger Turm-Schild + Konter-Blitz!',
  },

  // ── ANALYSIS (GOLD) ────────────────────────────────────────
  domain_shift: {
    id: 'domain_shift',
    name: 'Gipfel-Späher',
    shortName: 'Späher',
    discipline: 'analysis',
    rarity: 'common',
    deployKind: 'troop',
    topicLabel: 'Extrema',
    emoji: '⚡',
    elixir: 2,
    baseDamage: 19,
    baseShield: 0,
    unitHp: 42,
    unitSpeed: 21,
    flavor: 'Blitzschneller Läufer für Druck auf der freien Spur!',
  },
  monotonic_bound: {
    id: 'monotonic_bound',
    name: 'Folgen-Wall',
    shortName: 'Wall',
    discipline: 'analysis',
    rarity: 'common',
    deployKind: 'tower_shield',
    topicLabel: 'Blitz-Check',
    emoji: '🧱',
    elixir: 2,
    baseDamage: 0,
    baseShield: 26,
    unitHp: 0,
    unitSpeed: 0,
    flavor: '2-Sekunden Wahr/Falsch-Check für starken Schild!',
  },
  differentiate: {
    id: 'differentiate',
    name: "Ableit.-Magier",
    shortName: "Magier f'",
    discipline: 'analysis',
    rarity: 'rare',
    deployKind: 'troop',
    topicLabel: 'Ableitung',
    emoji: '📈',
    elixir: 3,
    baseDamage: 26,
    baseShield: 0,
    unitHp: 50,
    unitSpeed: 16,
    flavor: 'Feuert scharfe Tangenten-Geschosse auf Gegner & Türme.',
  },
  geometric_series: {
    id: 'geometric_series',
    name: 'Feuer-Salve',
    shortName: 'Salve',
    discipline: 'analysis',
    rarity: 'rare',
    deployKind: 'spell_bolt',
    topicLabel: 'Reihen',
    emoji: '🔥',
    elixir: 3,
    baseDamage: 30,
    baseShield: 0,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Sofortiger Feuerball-Regen auf Feinde & Turm!',
  },
  epsilon_delta_ward: {
    id: 'epsilon_delta_ward',
    name: 'ε-δ Kuppel',
    shortName: 'ε-δ Schild',
    discipline: 'analysis',
    rarity: 'rare',
    deployKind: 'tower_shield',
    topicLabel: 'Stetigkeit',
    emoji: '🔮',
    elixir: 3,
    baseDamage: 10,
    baseShield: 30,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Heilt & panzert deinen Turm mit Stetigkeit!',
  },
  ivt_strike: {
    id: 'ivt_strike',
    name: 'Nullstellen-Speer',
    shortName: 'Speer',
    discipline: 'analysis',
    rarity: 'rare',
    deployKind: 'troop',
    topicLabel: 'ZWS',
    emoji: '🗡️',
    elixir: 3,
    baseDamage: 27,
    baseShield: 6,
    unitHp: 54,
    unitSpeed: 18,
    flavor: 'Durchbricht feindliche Linien & Türme direkt!',
  },
  limit_surge: {
    id: 'limit_surge',
    name: 'Limes-Komet',
    shortName: 'Komet',
    discipline: 'analysis',
    rarity: 'epic',
    deployKind: 'spell_bolt',
    topicLabel: 'Grenzwert',
    emoji: '☄️',
    elixir: 4,
    baseDamage: 40,
    baseShield: 0,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Einschlag-Komet mit riesigem Turm-Schaden!',
  },
  extrema_hunter: {
    id: 'extrema_hunter',
    name: 'Gipfel-Meteor',
    shortName: 'Meteor',
    discipline: 'analysis',
    rarity: 'epic',
    deployKind: 'spell_bolt',
    topicLabel: "f'(x)=0",
    emoji: '🌋',
    elixir: 5,
    baseDamage: 48,
    baseShield: 0,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Vernichtet ganze Wellen & zerschmettert Türme!',
  },

  // ── 6 NEUE LEGENDÄRE & EPISCHE v2.0 KARTEN! ────────────────
  gauss_cannon: {
    id: 'gauss_cannon',
    name: 'Gauß-Kanone',
    shortName: 'Gauß',
    discipline: 'linalg',
    rarity: 'epic',
    deployKind: 'lane_laser',
    topicLabel: '3×3 Det',
    emoji: '🔫',
    elixir: 4,
    baseDamage: 40,
    baseShield: 0,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'EPISCH: Eliminations-Laser fegt die GANZE Spur leer!',
  },
  lhopital_bolt: {
    id: 'lhopital_bolt',
    name: "L'Hôpital-Blitz",
    shortName: 'Hôpital',
    discipline: 'analysis',
    rarity: 'epic',
    deployKind: 'spell_bolt',
    topicLabel: "0/0 Pro",
    emoji: '🌩️',
    elixir: 3,
    baseDamage: 34,
    baseShield: 0,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'EPISCH: Sofortiger Hochspannungs-Schlag auf den Turm!',
  },
  cauchy_wall: {
    id: 'cauchy_wall',
    name: 'Cauchy-Mauer',
    shortName: 'Cauchy',
    discipline: 'analysis',
    rarity: 'epic',
    deployKind: 'tower_shield',
    topicLabel: 'Blitz-Check',
    emoji: '🏛️',
    elixir: 3,
    baseDamage: 0,
    baseShield: 36,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'EPISCH: Heilt +18 Turm-HP & gibt +36 Schild!',
  },
  euler_phoenix: {
    id: 'euler_phoenix',
    name: 'Euler-Phönix',
    shortName: 'Phönix',
    discipline: 'analysis',
    rarity: 'legendary',
    deployKind: 'phoenix',
    topicLabel: 'e^iπ + 1',
    emoji: '🦅',
    elixir: 4,
    baseDamage: 34,
    baseShield: 0,
    unitHp: 74,
    unitSpeed: 20,
    flavor: 'LEGENDÄR: Schneller Feuervogel — steht 1× aus der Asche auf!',
  },
  taylor_dragon: {
    id: 'taylor_dragon',
    name: 'Taylor-Drache',
    shortName: 'Drache',
    discipline: 'analysis',
    rarity: 'legendary',
    deployKind: 'splash_troop',
    topicLabel: 'Kettenregel',
    emoji: '🐉',
    elixir: 5,
    baseDamage: 42,
    baseShield: 0,
    unitHp: 96,
    unitSpeed: 15,
    flavor: 'LEGENDÄR: Mächtiger Drache mit Flächenfeuer auf der Spur!',
  },
  eigen_clone: {
    id: 'eigen_clone',
    name: 'Eigen-Zwillinge',
    shortName: 'Zwillinge',
    discipline: 'linalg',
    rarity: 'legendary',
    deployKind: 'twin_troop',
    topicLabel: 'Eigenwerte',
    emoji: '👥',
    elixir: 3,
    baseDamage: 24,
    baseShield: 0,
    unitHp: 58,
    unitSpeed: 19,
    flavor: 'LEGENDÄR: Spawnt ZWEI Ritter gleichzeitig auf BEIDEN Spuren!',
  },
};

export const ALL_CLASH_CARD_IDS = Object.keys(CLASH_CARDS);

export const LEGENDARY_IDS = ['euler_phoenix', 'taylor_dragon', 'eigen_clone'] as const;
export const STARTER_UNLOCKED_IDS = ALL_CLASH_CARD_IDS.filter(
  (id) => CLASH_CARDS[id].rarity !== 'legendary',
);

export const PRESET_DECKS: Record<DeckArchetype, string[]> = {
  spectral_vanguard: [
    'linear_combination',
    'subspace_shield',
    'rank_restore',
    'shear_matrix',
    'rotation_matrix',
    'scaling_matrix',
    'gauss_cannon',
    'eigen_strike',
  ],
  series_architect: [
    'domain_shift',
    'monotonic_bound',
    'differentiate',
    'geometric_series',
    'cauchy_wall',
    'lhopital_bolt',
    'limit_surge',
    'extrema_hunter',
  ],
  mixed_exam: [
    'linear_combination',
    'subspace_shield',
    'differentiate',
    'lhopital_bolt',
    'rotation_matrix',
    'cauchy_wall',
    'gauss_cannon',
    'limit_surge',
  ],
};

// ── 6 THEMATISCHE TROPHÄEN-ARENEN (0 → 1000 🏆) ─────────────────────────────

export interface ArenaDef {
  index: number;
  name: string;
  bossName: string;
  bossArt: string;
  minTrophies: number;
  towerHp: number;
  kingHp: number;
  minionIntervalSec: number;
  rewardGold: number;
  tagline: string;
}

export const ARENAS: ArenaDef[] = [
  {
    index: 0,
    name: 'Arena 1 · Vektor-Wiese',
    bossName: 'Kristall-Golem',
    bossArt: './art/boss_determinant.webp',
    minTrophies: 0,
    towerHp: 72,
    kingHp: 115,
    minionIntervalSec: 7.5,
    rewardGold: 55,
    tagline: 'Perfekt zum Aufwärmen — lerne deine 2 Brücken kennen!',
  },
  {
    index: 1,
    name: 'Arena 2 · Determinanten-Tor',
    bossName: 'Determinanten-Koloss',
    bossArt: './art/boss_determinant.webp',
    minTrophies: 60,
    towerHp: 88,
    kingHp: 140,
    minionIntervalSec: 6.6,
    rewardGold: 75,
    tagline: 'Schickt zähe Nullraum-Golems auf beide Spuren!',
  },
  {
    index: 2,
    name: 'Arena 3 · Reihen-Basar',
    bossName: 'Uhrwerk-Djinn',
    bossArt: './art/boss_series.webp',
    minTrophies: 140,
    towerHp: 102,
    kingHp: 162,
    minionIntervalSec: 5.9,
    rewardGold: 95,
    tagline: 'Schnelle Divergenz-Funken — nutze Flächenzauber!',
  },
  {
    index: 3,
    name: 'Arena 4 · Himmels-Zitadelle',
    bossName: 'Himmelstitan',
    bossArt: './art/boss_warden.webp',
    minTrophies: 240,
    towerHp: 118,
    kingHp: 185,
    minionIntervalSec: 5.3,
    rewardGold: 120,
    tagline: 'Schaltet Klausur-Profi-Aufgaben (L’Hôpital & 3×3) frei!',
  },
  {
    index: 4,
    name: 'Arena 5 · Eigenwert-Gipfel',
    bossName: 'Spektral-Kaiser',
    bossArt: './art/boss_series.webp',
    minTrophies: 380,
    towerHp: 135,
    kingHp: 215,
    minionIntervalSec: 4.8,
    rewardGold: 150,
    tagline: 'Hohes Tempo — nur echte Super-Crit-Ketten bestehen!',
  },
  {
    index: 5,
    name: 'Arena 6 · Klausur-Olymp',
    bossName: 'Großmeister Cauchy-Gauß',
    bossArt: './art/boss_warden.webp',
    minTrophies: 550,
    towerHp: 155,
    kingHp: 250,
    minionIntervalSec: 4.4,
    rewardGold: 200,
    tagline: 'Die ultimative LinAlg-1 & Analysis-1 Meisterprüfung!',
  },
];

// ── TRUHEN & TÄGLICHE QUESTS ────────────────────────────────────────────────

export type ChestTier = 'silver' | 'gold' | 'magic';

export interface PendingChest {
  id: string;
  tier: ChestTier;
  sourceLabel: string;
}

export interface DailyQuest {
  id: string;
  title: string;
  target: number;
  progress: number;
  rewardGold: number;
  rewardChest?: ChestTier;
  claimed: boolean;
  kind: 'solve_tasks' | 'win_battles' | 'fast_crits';
}

export interface TopicStat {
  solved: number;
  total: number;
}

export interface PlayerProfile {
  gold: number;
  crowns: number;
  trophies: number;
  xp: number;
  level: number;
  elo: number; // Adaptive Klausur difficulty rating (1000 baseline)
  selectedHero: DeckArchetype;
  activeDeck: string[]; // Always 8 cards
  unlockedCards: string[];
  cardLevels: Record<string, number>;
  cardCopies: Record<string, number>;
  chests: PendingChest[];
  quests: DailyQuest[];
  wins: number;
  bestStreak: number;
  musicOn: boolean;
  topicStats: Partial<Record<TaskTopic, TopicStat>>;
}

const STORAGE_KEY = 'vectoria_clash_profile_v2';

export function createInitialQuests(): DailyQuest[] {
  return [
    {
      id: 'q_solve_8',
      title: 'Löse 8 Mathe-Aufgaben richtig',
      target: 8,
      progress: 0,
      rewardGold: 85,
      claimed: false,
      kind: 'solve_tasks',
    },
    {
      id: 'q_crit_4',
      title: 'Lande 4 schnelle SUPER-CRITS',
      target: 4,
      progress: 0,
      rewardGold: 65,
      rewardChest: 'gold',
      claimed: false,
      kind: 'fast_crits',
    },
    {
      id: 'q_win_2',
      title: 'Gewinne 2 Arena-Kämpfe',
      target: 2,
      progress: 0,
      rewardGold: 100,
      rewardChest: 'magic',
      claimed: false,
      kind: 'win_battles',
    },
  ];
}

export function createDefaultProfile(): PlayerProfile {
  return {
    gold: 140,
    crowns: 0,
    trophies: 0,
    xp: 0,
    level: 1,
    elo: 1000,
    selectedHero: 'mixed_exam',
    activeDeck: [...PRESET_DECKS.mixed_exam],
    unlockedCards: [...STARTER_UNLOCKED_IDS],
    cardLevels: {},
    cardCopies: {},
    chests: [{ id: 'welcome_gold', tier: 'gold', sourceLabel: 'Willkommens-Truhe!' }],
    quests: createInitialQuests(),
    wins: 0,
    bestStreak: 0,
    musicOn: false,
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
    const unlocked = Array.isArray(parsed.unlockedCards)
      ? Array.from(new Set([...STARTER_UNLOCKED_IDS, ...parsed.unlockedCards])).filter((id) =>
          Boolean(CLASH_CARDS[id]),
        )
      : [...STARTER_UNLOCKED_IDS];
    return {
      ...createDefaultProfile(),
      ...parsed,
      activeDeck: validDeck,
      unlockedCards: unlocked,
      cardLevels: parsed.cardLevels ?? {},
      cardCopies: parsed.cardCopies ?? {},
      chests: Array.isArray(parsed.chests) ? parsed.chests : [],
      quests: Array.isArray(parsed.quests) && parsed.quests.length > 0 ? parsed.quests : createInitialQuests(),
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
    // ignore storage errors
  }
}

export function getCardLevel(profile: PlayerProfile, cardId: string): number {
  return profile.cardLevels[cardId] ?? 1;
}

export function getCardUpgradeCost(level: number): number {
  return level * 50;
}

export function getCardEffectiveStats(
  cardId: string,
  level: number,
): { damage: number; shield: number; unitHp: number } {
  const card = CLASH_CARDS[cardId];
  if (!card) return { damage: 10, shield: 0, unitHp: 40 };
  const lvlBonus = Math.max(0, level - 1);
  return {
    damage: card.baseDamage > 0 ? card.baseDamage + lvlBonus * 4 : 0,
    shield: card.baseShield > 0 ? card.baseShield + lvlBonus * 4 : 0,
    unitHp: card.unitHp > 0 ? card.unitHp + lvlBonus * 10 : 0,
  };
}

export function getAverageElixir(deckIds: string[]): string {
  if (deckIds.length === 0) return '0.0';
  const sum = deckIds.reduce((acc, id) => acc + (CLASH_CARDS[id]?.elixir ?? 3), 0);
  return (sum / deckIds.length).toFixed(1);
}

export function rollChestLoot(
  tier: ChestTier,
  profile: PlayerProfile,
): { gold: number; cards: { cardId: string; count: number; isNewLegendary: boolean }[] } {
  const gold =
    tier === 'magic' ? 120 + Math.floor(Math.random() * 50) : tier === 'gold' ? 75 + Math.floor(Math.random() * 35) : 35 + Math.floor(Math.random() * 20);

  const lockedLegendaries = LEGENDARY_IDS.filter((id) => !profile.unlockedCards.includes(id));
  const cards: { cardId: string; count: number; isNewLegendary: boolean }[] = [];

  // Magic chest guarantees a Legendary unlock if any remain; Gold chest has 45% chance!
  if (lockedLegendaries.length > 0 && (tier === 'magic' || (tier === 'gold' && Math.random() < 0.45))) {
    const leg = lockedLegendaries[Math.floor(Math.random() * lockedLegendaries.length)];
    cards.push({ cardId: leg, count: 1, isNewLegendary: true });
  }

  const slots = tier === 'magic' ? 3 : tier === 'gold' ? 2 : 2;
  const pool = [...profile.unlockedCards];
  for (let i = 0; i < slots; i += 1) {
    if (pool.length === 0) break;
    const idx = Math.floor(Math.random() * pool.length);
    const cardId = pool.splice(idx, 1)[0];
    const count = tier === 'magic' ? 4 : tier === 'gold' ? 3 : 2;
    cards.push({ cardId, count, isNewLegendary: false });
  }

  return { gold, cards };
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
