import type { DeckArchetype } from './types';
import type { TaskTopic } from '../math/taskGenerator';

export type CardRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type CounterClass = 'tank' | 'breaker' | 'splash' | 'utility';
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
  counterClass: CounterClass;
  deployKind: CardDeployKind;
  topicLabel: string;
  artPath: string;
  emoji: string;
  elixir: number;
  baseDamage: number;
  baseShield: number;
  unitHp: number;
  unitSpeed: number; // arena units per second (0..100 lane)
  flavor: string;
}

export const COUNTER_INFO: Record<
  CounterClass,
  { label: string; short: string; emoji: string; beats: CounterClass | null; beatsText: string; badgeCls: string }
> = {
  tank: {
    label: 'Tank',
    short: 'TANK',
    emoji: '🛡️',
    beats: 'splash',
    beatsText: 'Stark gegen 🔥 Fläche · Schwach gegen 🗡️ Brecher',
    badgeCls: 'bg-[#1d4ed8] text-white',
  },
  breaker: {
    label: 'Brecher',
    short: 'BRECH',
    emoji: '🗡️',
    beats: 'tank',
    beatsText: 'Kontert 🛡️ Tanks (×1.5!) · Schwach gegen 🔥 Fläche',
    badgeCls: 'bg-[#0891b2] text-white',
  },
  splash: {
    label: 'Fläche',
    short: 'FLÄCH',
    emoji: '🔥',
    beats: 'breaker',
    beatsText: 'Kontert 🗡️ Brecher & Schwärme (×1.5!) · Geblockt von 🛡️ Tanks',
    badgeCls: 'bg-[#ea580c] text-white',
  },
  utility: {
    label: 'Schutz',
    short: 'SCHUTZ',
    emoji: '🔮',
    beats: null,
    beatsText: 'Schützt & heilt Türme oder löst Sofort-Blitzkonter aus',
    badgeCls: 'bg-[#15803d] text-white',
  },
};

export function doesCounter(attacker: CounterClass, defender: CounterClass): boolean {
  return COUNTER_INFO[attacker].beats === defender;
}

export const CLASH_CARDS: Record<string, ClashCardMeta> = {
  // ── LINEARE ALGEBRA (BLAU) ─────────────────────────────────
  linear_combination: {
    id: 'linear_combination',
    name: 'Vektor-Ritter',
    shortName: 'Ritter',
    discipline: 'linalg',
    rarity: 'common',
    counterClass: 'breaker',
    deployKind: 'troop',
    topicLabel: 'Vektoren',
    artPath: './art/unit_knight.webp',
    emoji: '⚔️',
    elixir: 2,
    baseDamage: 19,
    baseShield: 0,
    unitHp: 48,
    unitSpeed: 18,
    flavor: 'Flinker Brecher — zerlegt gegnerische Tanks mit ×1,5 Konter!',
  },
  subspace_shield: {
    id: 'subspace_shield',
    name: 'Raum-Schild',
    shortName: 'Schild',
    discipline: 'linalg',
    rarity: 'common',
    counterClass: 'utility',
    deployKind: 'tower_shield',
    topicLabel: 'Blitz-Check',
    artPath: './art/spell_shield.webp',
    emoji: '🛡️',
    elixir: 2,
    baseDamage: 0,
    baseShield: 26,
    unitHp: 0,
    unitSpeed: 0,
    flavor: '2-Sekunden Wahr/Falsch-Check! Panzert deinen Turm sofort.',
  },
  rank_restore: {
    id: 'rank_restore',
    name: 'Rang-Wächter',
    shortName: 'Wächter',
    discipline: 'linalg',
    rarity: 'common',
    counterClass: 'utility',
    deployKind: 'tower_shield',
    topicLabel: 'Blitz-Check',
    artPath: './art/spell_shield.webp',
    emoji: '🏰',
    elixir: 2,
    baseDamage: 12,
    baseShield: 18,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Blitz-Check: Gibt Schild & feuert Abwehr-Blitz auf Gegner!',
  },
  shear_matrix: {
    id: 'shear_matrix',
    name: 'Scher-Golem',
    shortName: 'Golem',
    discipline: 'linalg',
    rarity: 'rare',
    counterClass: 'tank',
    deployKind: 'tank_troop',
    topicLabel: 'Matrizen',
    artPath: './art/unit_golem.webp',
    emoji: '🗿',
    elixir: 3,
    baseDamage: 22,
    baseShield: 6,
    unitHp: 90,
    unitSpeed: 12,
    flavor: 'Massiver Tank — fängt Magier & Turmpfeile souverän ab!',
  },
  rotation_matrix: {
    id: 'rotation_matrix',
    name: 'Wirbel-Magier',
    shortName: 'Wirbel',
    discipline: 'linalg',
    rarity: 'rare',
    counterClass: 'splash',
    deployKind: 'splash_troop',
    topicLabel: 'Matrizen',
    artPath: './art/unit_mage.webp',
    emoji: '🌀',
    elixir: 3,
    baseDamage: 21,
    baseShield: 8,
    unitHp: 56,
    unitSpeed: 16,
    flavor: 'Flächen-Konter gegen schnelle Brecher & Kobold-Wellen!',
  },
  scaling_matrix: {
    id: 'scaling_matrix',
    name: 'Kraft-Ritter',
    shortName: 'Lanze',
    discipline: 'linalg',
    rarity: 'rare',
    counterClass: 'breaker',
    deployKind: 'troop',
    topicLabel: 'Matrizen',
    artPath: './art/unit_knight.webp',
    emoji: '💎',
    elixir: 3,
    baseDamage: 28,
    baseShield: 0,
    unitHp: 56,
    unitSpeed: 19,
    flavor: 'Schwerer Tank-Brecher mit hohem Einzelschaden!',
  },
  inverse_matrix: {
    id: 'inverse_matrix',
    name: 'Umkehr-Koloss',
    shortName: 'Koloss',
    discipline: 'linalg',
    rarity: 'epic',
    counterClass: 'tank',
    deployKind: 'tank_troop',
    topicLabel: 'Det ≠ 0',
    artPath: './art/unit_golem.webp',
    emoji: '🔁',
    elixir: 4,
    baseDamage: 28,
    baseShield: 16,
    unitHp: 105,
    unitSpeed: 12.5,
    flavor: 'Mächtiger Front-Tank + sofortiger Turm-Schild!',
  },
  determinant_burst: {
    id: 'determinant_burst',
    name: 'Det-Meteor',
    shortName: 'Det-Stoß',
    discipline: 'linalg',
    rarity: 'rare',
    counterClass: 'splash',
    deployKind: 'spell_bolt',
    topicLabel: 'Determinante',
    artPath: './art/spell_meteor.webp',
    emoji: '💥',
    elixir: 4,
    baseDamage: 38,
    baseShield: 0,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Sofortiger Flächen-Zauber auf Feinde & gegnerischen Turm!',
  },
  eigen_strike: {
    id: 'eigen_strike',
    name: 'Eigen-Strahl',
    shortName: 'Eigenwert',
    discipline: 'linalg',
    rarity: 'epic',
    counterClass: 'splash',
    deployKind: 'lane_laser',
    topicLabel: 'Eigenwerte',
    artPath: './art/spell_meteor.webp',
    emoji: '🎯',
    elixir: 5,
    baseDamage: 46,
    baseShield: 0,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Durchschlägt die GANZE Spur bis zum gegnerischen Turm!',
  },
  gram_schmidt: {
    id: 'gram_schmidt',
    name: 'Ortho-Schild',
    shortName: 'Ortho',
    discipline: 'linalg',
    rarity: 'rare',
    counterClass: 'utility',
    deployKind: 'tower_shield',
    topicLabel: 'Vektoren',
    artPath: './art/spell_shield.webp',
    emoji: '✨',
    elixir: 3,
    baseDamage: 12,
    baseShield: 28,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Riesiger Turm-Schild + Gegen-Blitz auf Angreifer!',
  },

  // ── ANALYSIS (GOLD) ────────────────────────────────────────
  domain_shift: {
    id: 'domain_shift',
    name: 'Gipfel-Späher',
    shortName: 'Späher',
    discipline: 'analysis',
    rarity: 'common',
    counterClass: 'breaker',
    deployKind: 'troop',
    topicLabel: 'Extrema',
    artPath: './art/unit_knight.webp',
    emoji: '⚡',
    elixir: 2,
    baseDamage: 20,
    baseShield: 0,
    unitHp: 44,
    unitSpeed: 21,
    flavor: 'Schneller Brecher für plötzlichen Druck auf der freien Spur!',
  },
  monotonic_bound: {
    id: 'monotonic_bound',
    name: 'Folgen-Wall',
    shortName: 'Wall',
    discipline: 'analysis',
    rarity: 'common',
    counterClass: 'utility',
    deployKind: 'tower_shield',
    topicLabel: 'Blitz-Check',
    artPath: './art/spell_shield.webp',
    emoji: '🧱',
    elixir: 2,
    baseDamage: 0,
    baseShield: 26,
    unitHp: 0,
    unitSpeed: 0,
    flavor: '2-Sekunden Wahr/Falsch-Check für sofortigen Turm-Wall!',
  },
  differentiate: {
    id: 'differentiate',
    name: "Ableit.-Magier",
    shortName: "Magier f'",
    discipline: 'analysis',
    rarity: 'rare',
    counterClass: 'splash',
    deployKind: 'splash_troop',
    topicLabel: 'Ableitung',
    artPath: './art/unit_mage.webp',
    emoji: '📈',
    elixir: 3,
    baseDamage: 25,
    baseShield: 0,
    unitHp: 52,
    unitSpeed: 15.5,
    flavor: 'Arkaner Flächen-Magier — fegt schnelle Gegner weg!',
  },
  geometric_series: {
    id: 'geometric_series',
    name: 'Feuer-Salve',
    shortName: 'Salve',
    discipline: 'analysis',
    rarity: 'rare',
    counterClass: 'splash',
    deployKind: 'spell_bolt',
    topicLabel: 'Reihen',
    artPath: './art/spell_meteor.webp',
    emoji: '🔥',
    elixir: 3,
    baseDamage: 30,
    baseShield: 0,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Feuerball-Regen auf Feinde & Turm!',
  },
  epsilon_delta_ward: {
    id: 'epsilon_delta_ward',
    name: 'ε-δ Kuppel',
    shortName: 'ε-δ Schild',
    discipline: 'analysis',
    rarity: 'rare',
    counterClass: 'utility',
    deployKind: 'tower_shield',
    topicLabel: 'Stetigkeit',
    artPath: './art/spell_shield.webp',
    emoji: '🔮',
    elixir: 3,
    baseDamage: 10,
    baseShield: 30,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Starke Stetigkeits-Barriere + Konter-Funken!',
  },
  ivt_strike: {
    id: 'ivt_strike',
    name: 'Nullstellen-Speer',
    shortName: 'Speer',
    discipline: 'analysis',
    rarity: 'rare',
    counterClass: 'breaker',
    deployKind: 'troop',
    topicLabel: 'ZWS',
    artPath: './art/unit_knight.webp',
    emoji: '🗡️',
    elixir: 3,
    baseDamage: 27,
    baseShield: 6,
    unitHp: 56,
    unitSpeed: 18,
    flavor: 'Durchbricht feindliche Tanks mit gezieltem Stoß!',
  },
  limit_surge: {
    id: 'limit_surge',
    name: 'Limes-Komet',
    shortName: 'Komet',
    discipline: 'analysis',
    rarity: 'epic',
    counterClass: 'splash',
    deployKind: 'spell_bolt',
    topicLabel: 'Grenzwert',
    artPath: './art/spell_meteor.webp',
    emoji: '☄️',
    elixir: 4,
    baseDamage: 40,
    baseShield: 0,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Gewaltiger Grenzwert-Komet auf Spur & Turm!',
  },
  extrema_hunter: {
    id: 'extrema_hunter',
    name: 'Gipfel-Meteor',
    shortName: 'Meteor',
    discipline: 'analysis',
    rarity: 'epic',
    counterClass: 'splash',
    deployKind: 'spell_bolt',
    topicLabel: "f'(x)=0",
    artPath: './art/spell_meteor.webp',
    emoji: '🌋',
    elixir: 5,
    baseDamage: 48,
    baseShield: 0,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'Vernichtet ganze Wellen & zerschmettert Türme!',
  },

  // ── 6 LEGENDÄRE & EPISCHE KARTEN ───────────────────────────
  gauss_cannon: {
    id: 'gauss_cannon',
    name: 'Gauß-Kanone',
    shortName: 'Gauß',
    discipline: 'linalg',
    rarity: 'epic',
    counterClass: 'splash',
    deployKind: 'lane_laser',
    topicLabel: '3×3 Det',
    artPath: './art/spell_meteor.webp',
    emoji: '🔫',
    elixir: 4,
    baseDamage: 40,
    baseShield: 0,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'EPISCH: Eliminations-Laser räumt die GANZE Spur leer!',
  },
  lhopital_bolt: {
    id: 'lhopital_bolt',
    name: "L'Hôpital-Blitz",
    shortName: 'Hôpital',
    discipline: 'analysis',
    rarity: 'epic',
    counterClass: 'breaker',
    deployKind: 'spell_bolt',
    topicLabel: '0/0 Pro',
    artPath: './art/spell_meteor.webp',
    emoji: '🌩️',
    elixir: 3,
    baseDamage: 34,
    baseShield: 0,
    unitHp: 0,
    unitSpeed: 0,
    flavor: 'EPISCH: Präziser Blitz-Treffer gegen schwere Tanks & Türme!',
  },
  cauchy_wall: {
    id: 'cauchy_wall',
    name: 'Cauchy-Mauer',
    shortName: 'Cauchy',
    discipline: 'analysis',
    rarity: 'epic',
    counterClass: 'utility',
    deployKind: 'tower_shield',
    topicLabel: 'Blitz-Check',
    artPath: './art/spell_shield.webp',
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
    counterClass: 'breaker',
    deployKind: 'phoenix',
    topicLabel: 'e^iπ + 1',
    artPath: './art/unit_phoenix.webp',
    emoji: '🦅',
    elixir: 4,
    baseDamage: 34,
    baseShield: 0,
    unitHp: 76,
    unitSpeed: 20,
    flavor: 'LEGENDÄR: Fliegender Tank-Brecher — steht 1× aus der Asche auf!',
  },
  taylor_dragon: {
    id: 'taylor_dragon',
    name: 'Taylor-Drache',
    shortName: 'Drache',
    discipline: 'analysis',
    rarity: 'legendary',
    counterClass: 'splash',
    deployKind: 'splash_troop',
    topicLabel: 'Kettenregel',
    artPath: './art/unit_dragon.webp',
    emoji: '🐉',
    elixir: 5,
    baseDamage: 42,
    baseShield: 0,
    unitHp: 98,
    unitSpeed: 15,
    flavor: 'LEGENDÄR: Mächtiger Feuerdrache mit gewaltigem Flächenschaden!',
  },
  eigen_clone: {
    id: 'eigen_clone',
    name: 'Eigen-Zwillinge',
    shortName: 'Zwillinge',
    discipline: 'linalg',
    rarity: 'legendary',
    counterClass: 'breaker',
    deployKind: 'twin_troop',
    topicLabel: 'Eigenwerte',
    artPath: './art/unit_knight.webp',
    emoji: '👥',
    elixir: 3,
    baseDamage: 24,
    baseShield: 0,
    unitHp: 58,
    unitSpeed: 19,
    flavor: 'LEGENDÄR: Spawnt ZWEI Ritter gleichzeitig auf BEIDEN Brücken!',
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
    'shear_matrix',
    'rotation_matrix',
    'subspace_shield',
    'scaling_matrix',
    'inverse_matrix',
    'gauss_cannon',
    'gram_schmidt',
  ],
  series_architect: [
    'domain_shift',
    'differentiate',
    'monotonic_bound',
    'geometric_series',
    'ivt_strike',
    'cauchy_wall',
    'lhopital_bolt',
    'limit_surge',
  ],
  mixed_exam: [
    'linear_combination',
    'shear_matrix',
    'differentiate',
    'subspace_shield',
    'ivt_strike',
    'inverse_matrix',
    'gauss_cannon',
    'cauchy_wall',
  ],
};

/**
 * 1-Tap Smart Deck Mixer: builds a balanced 8-card Clash Royale deck
 * covering all 4 counter roles (Tanks, Breakers, Splash, Shields) from unlocked cards!
 */
export function buildBalancedRandomDeck(unlockedIds: string[]): string[] {
  const valid = unlockedIds.filter((id) => Boolean(CLASH_CARDS[id]));
  const pickFrom = (role: CounterClass, count: number, used: Set<string>): string[] => {
    const candidates = valid.filter((id) => !used.has(id) && CLASH_CARDS[id].counterClass === role);
    const shuffled = [...candidates].sort(() => Math.random() - 0.5);
    const chosen = shuffled.slice(0, count);
    chosen.forEach((id) => used.add(id));
    return chosen;
  };

  const used = new Set<string>();
  const deck: string[] = [
    ...pickFrom('tank', 2, used),
    ...pickFrom('breaker', 2, used),
    ...pickFrom('splash', 2, used),
    ...pickFrom('utility', 2, used),
  ];

  // Fill up to 8 if a category had fewer than 2 unlocked
  const rest = valid.filter((id) => !used.has(id)).sort(() => Math.random() - 0.5);
  while (deck.length < 8 && rest.length > 0) {
    deck.push(rest.shift()!);
  }
  return deck.slice(0, 8);
}

export function getDeckBalance(deckIds: string[]): Record<CounterClass, number> {
  const counts: Record<CounterClass, number> = { tank: 0, breaker: 0, splash: 0, utility: 0 };
  for (const id of deckIds) {
    const c = CLASH_CARDS[id];
    if (c) counts[c.counterClass] += 1;
  }
  return counts;
}

// ── 6 THEMATISCHE TROPHÄEN-ARENEN (0 → 550+ 🏆) ─────────────────────────────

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
    towerHp: 76,
    kingHp: 120,
    minionIntervalSec: 7.4,
    rewardGold: 55,
    tagline: 'Meistere das Konter-Dreieck: 🛡️ Tank ↔ 🗡️ Brecher ↔ 🔥 Fläche!',
  },
  {
    index: 1,
    name: 'Arena 2 · Determinanten-Tor',
    bossName: 'Determinanten-Koloss',
    bossArt: './art/boss_determinant.webp',
    minTrophies: 60,
    towerHp: 90,
    kingHp: 145,
    minionIntervalSec: 6.5,
    rewardGold: 75,
    tagline: 'Schickt schwere Magma-Golems (Tank) — kontere mit Rittern!',
  },
  {
    index: 2,
    name: 'Arena 3 · Reihen-Basar',
    bossName: 'Uhrwerk-Djinn',
    bossArt: './art/boss_series.webp',
    minTrophies: 140,
    towerHp: 105,
    kingHp: 168,
    minionIntervalSec: 5.8,
    rewardGold: 95,
    tagline: 'Flotte Feuer-Kobolde (Brecher) — feg sie mit Magiern & Lasern weg!',
  },
  {
    index: 3,
    name: 'Arena 4 · Himmels-Zitadelle',
    bossName: 'Himmelstitan',
    bossArt: './art/boss_warden.webp',
    minTrophies: 240,
    towerHp: 120,
    kingHp: 192,
    minionIntervalSec: 5.2,
    rewardGold: 120,
    tagline: 'Schaltet Klausur-Profi-Aufgaben (L’Hôpital & 3×3) frei!',
  },
  {
    index: 4,
    name: 'Arena 5 · Eigenwert-Gipfel',
    bossName: 'Spektral-Kaiser',
    bossArt: './art/boss_series.webp',
    minTrophies: 380,
    towerHp: 138,
    kingHp: 220,
    minionIntervalSec: 4.7,
    rewardGold: 150,
    tagline: 'Hohes Tempo auf beiden Brücken — Super-Crits entscheiden!',
  },
  {
    index: 5,
    name: 'Arena 6 · Klausur-Olymp',
    bossName: 'Großmeister Cauchy-Gauß',
    bossArt: './art/boss_warden.webp',
    minTrophies: 550,
    towerHp: 160,
    kingHp: 260,
    minionIntervalSec: 4.3,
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
  elo: number;
  selectedHero: DeckArchetype;
  activeDeck: string[];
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
    tier === 'magic'
      ? 120 + Math.floor(Math.random() * 50)
      : tier === 'gold'
        ? 75 + Math.floor(Math.random() * 35)
        : 35 + Math.floor(Math.random() * 20);

  const lockedLegendaries = LEGENDARY_IDS.filter((id) => !profile.unlockedCards.includes(id));
  const cards: { cardId: string; count: number; isNewLegendary: boolean }[] = [];

  if (lockedLegendaries.length > 0 && (tier === 'magic' || (tier === 'gold' && Math.random() < 0.45))) {
    const leg = lockedLegendaries[Math.floor(Math.random() * lockedLegendaries.length)];
    cards.push({ cardId: leg, count: 1, isNewLegendary: true });
  }

  const slots = tier === 'magic' ? 3 : 2;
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
