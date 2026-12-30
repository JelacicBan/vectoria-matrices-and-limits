import {
  ARENAS,
  CLASH_CARDS,
  COUNTER_INFO,
  doesCounter,
  getCardEffectiveStats,
  type CounterClass,
} from './clashDeck';

export type LaneSide = 'left' | 'right';
export type TowerSlot = 'left' | 'right' | 'king';
export type BattleMode = 'solo' | 'pvp_1v1' | 'coop_2v2';

export type UnitArchetype =
  | 'knight'
  | 'golem'
  | 'mage'
  | 'dragon'
  | 'phoenix'
  | 'enemy_golem'
  | 'enemy_imp'
  | 'enemy_mage';

export interface TowerState {
  slot: TowerSlot;
  hp: number;
  maxHp: number;
  shield: number;
  fireCd: number;
  hitFlash: number; // 0..1 visual flash decay
}

export interface LaneUnit {
  id: number;
  side: 'player' | 'enemy';
  isPartner?: boolean;
  lane: LaneSide;
  x: number; // 0..100 % horizontal arena position (real 2D steering!)
  y: number; // 0 (top enemy king) .. 100 (bottom player king)
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  range: number; // attack reach in % arena units
  isRanged: boolean;
  isFlying: boolean;
  archetype: UnitArchetype;
  attackCd: number;
  attackAnim: number; // 0..1 weapon windup -> swing -> follow-through
  hitFlash: number; // 0..1 brief white hit flash
  walkPhase: number; // continuous smooth walk/wing cycle
  splash: boolean;
  revivesLeft: number;
  counterClass: CounterClass;
  artPath: string;
  label: string;
  isSuper: boolean;
}

export interface FlyingProjectile {
  id: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  progress: number; // 0..1
  speed: number;
  color: string;
  size: number;
}

export interface LaneEvent {
  kind:
    | 'tower_hit'
    | 'tower_destroyed'
    | 'unit_clash'
    | 'counter_hit'
    | 'phoenix_revive'
    | 'spell_impact'
    | 'lane_laser'
    | 'double_elixir';
  side?: 'player' | 'enemy';
  lane?: LaneSide;
  tower?: TowerSlot;
  x?: number;
  y?: number;
  amount?: number;
  label?: string;
}

export interface LaneSimState {
  mode: BattleMode;
  arenaIndex: number;
  timeLeft: number;
  doubleElixir: boolean;
  nextUnitId: number;
  enemySpawnTimer: number;
  enemyWaveCount: number;
  enemyTowers: Record<TowerSlot, TowerState>;
  playerTowers: Record<TowerSlot, TowerState>;
  units: LaneUnit[];
  projectiles: FlyingProjectile[];
  playerCrowns: number;
  enemyCrowns: number;
  winner: 'player' | 'enemy' | null;
}

const ENEMY_MINION_TEMPLATES: {
  artPath: string;
  archetype: UnitArchetype;
  label: string;
  counterClass: CounterClass;
  hp: number;
  dmg: number;
  speed: number;
  range: number;
  isRanged: boolean;
  isFlying: boolean;
  splash: boolean;
}[] = [
  {
    artPath: './art/unit_enemy_golem.webp',
    archetype: 'enemy_golem',
    label: 'Magma-Golem',
    counterClass: 'tank',
    hp: 76,
    dmg: 14,
    speed: 9.2,
    range: 7.5,
    isRanged: false,
    isFlying: false,
    splash: false,
  },
  {
    artPath: './art/unit_enemy_imp.webp',
    archetype: 'enemy_imp',
    label: 'Feuer-Kobold',
    counterClass: 'breaker',
    hp: 38,
    dmg: 13,
    speed: 17.0,
    range: 6.5,
    isRanged: false,
    isFlying: false,
    splash: false,
  },
  {
    artPath: './art/boss_series.webp',
    archetype: 'enemy_mage',
    label: 'Divergenz-Geist',
    counterClass: 'splash',
    hp: 46,
    dmg: 12,
    speed: 12.5,
    range: 17.5,
    isRanged: true,
    isFlying: true,
    splash: true,
  },
];

function inferArchetype(artPath: string): {
  archetype: UnitArchetype;
  range: number;
  isRanged: boolean;
  isFlying: boolean;
} {
  if (artPath.includes('phoenix')) {
    return { archetype: 'phoenix', range: 16.5, isRanged: true, isFlying: true };
  }
  if (artPath.includes('dragon')) {
    return { archetype: 'dragon', range: 17.5, isRanged: true, isFlying: true };
  }
  if (artPath.includes('mage')) {
    return { archetype: 'mage', range: 18.5, isRanged: true, isFlying: false };
  }
  if (artPath.includes('golem')) {
    return { archetype: 'golem', range: 7.5, isRanged: false, isFlying: false };
  }
  return { archetype: 'knight', range: 7.2, isRanged: false, isFlying: false };
}

export function getTowerPosition(slot: TowerSlot, side: 'enemy' | 'player'): { x: number; y: number } {
  const x = slot === 'king' ? 50 : slot === 'left' ? 26 : 74;
  const y = side === 'enemy' ? (slot === 'king' ? 16.5 : 30.5) : slot === 'king' ? 83.5 : 70.5;
  return { x, y };
}

export function createLaneSimState(
  arenaIndex: number,
  playerLevel: number,
  mode: BattleMode = 'solo',
): LaneSimState {
  const arena = ARENAS[arenaIndex] ?? ARENAS[0];
  const coopMult = mode === 'coop_2v2' ? 1.85 : 1;
  const pTowerHp = Math.round((86 + (playerLevel - 1) * 10) * (mode === 'coop_2v2' ? 1.35 : 1));
  const pKingHp = Math.round((140 + (playerLevel - 1) * 14) * (mode === 'coop_2v2' ? 1.35 : 1));

  const eTowerHp = mode === 'pvp_1v1' ? pTowerHp : Math.round(arena.towerHp * coopMult);
  const eKingHp = mode === 'pvp_1v1' ? pKingHp : Math.round(arena.kingHp * coopMult);

  return {
    mode,
    arenaIndex,
    timeLeft: 90,
    doubleElixir: false,
    nextUnitId: 1,
    enemySpawnTimer: mode === 'pvp_1v1' ? 99999 : 2.5,
    enemyWaveCount: 0,
    enemyTowers: {
      left: { slot: 'left', hp: eTowerHp, maxHp: eTowerHp, shield: 0, fireCd: 0.6, hitFlash: 0 },
      right: { slot: 'right', hp: eTowerHp, maxHp: eTowerHp, shield: 0, fireCd: 0.6, hitFlash: 0 },
      king: { slot: 'king', hp: eKingHp, maxHp: eKingHp, shield: 0, fireCd: 0.6, hitFlash: 0 },
    },
    playerTowers: {
      left: { slot: 'left', hp: pTowerHp, maxHp: pTowerHp, shield: 8, fireCd: 0.6, hitFlash: 0 },
      right: { slot: 'right', hp: pTowerHp, maxHp: pTowerHp, shield: 8, fireCd: 0.6, hitFlash: 0 },
      king: { slot: 'king', hp: pKingHp, maxHp: pKingHp, shield: 0, fireCd: 0.6, hitFlash: 0 },
    },
    units: [],
    projectiles: [],
    playerCrowns: 0,
    enemyCrowns: 0,
    winner: null,
  };
}

function getTargetTowerSlot(towers: Record<TowerSlot, TowerState>, lane: LaneSide): TowerSlot {
  return towers[lane].hp > 0 ? lane : 'king';
}

function applyDamageToTower(
  towers: Record<TowerSlot, TowerState>,
  slot: TowerSlot,
  rawDmg: number,
): { dealt: number; destroyedNow: boolean } {
  const tower = towers[slot];
  if (tower.hp <= 0 || rawDmg <= 0) return { dealt: 0, destroyedNow: false };

  const absorbed = Math.min(tower.shield, rawDmg);
  tower.shield -= absorbed;
  const remaining = rawDmg - absorbed;
  const prevHp = tower.hp;
  tower.hp = Math.max(0, tower.hp - remaining);
  tower.hitFlash = 1;
  return { dealt: remaining, destroyedNow: prevHp > 0 && tower.hp === 0 };
}

function countCrowns(towers: Record<TowerSlot, TowerState>): number {
  if (towers.king.hp <= 0) return 3;
  let c = 0;
  if (towers.left.hp <= 0) c += 1;
  if (towers.right.hp <= 0) c += 1;
  return c;
}

export function pickSmartLane(sim: LaneSimState): LaneSide {
  const leftThreat = sim.units
    .filter((u) => u.side === 'enemy' && u.lane === 'left')
    .reduce((acc, u) => acc + u.y, 0);
  const rightThreat = sim.units
    .filter((u) => u.side === 'enemy' && u.lane === 'right')
    .reduce((acc, u) => acc + u.y, 0);
  if (leftThreat > rightThreat + 10) return 'left';
  if (rightThreat > leftThreat + 10) return 'right';

  const lHp = sim.enemyTowers.left.hp;
  const rHp = sim.enemyTowers.right.hp;
  if (lHp > 0 && rHp > 0) return lHp <= rHp ? 'left' : 'right';
  if (lHp > 0) return 'left';
  return 'right';
}

export function getRecommendedCounterClass(
  sim: LaneSimState,
  lane: LaneSide,
): { threatLabel: string; threatClass: CounterClass; counterWith: CounterClass } | null {
  const enemiesOnLane = sim.units
    .filter((u) => u.side === 'enemy' && u.lane === lane)
    .sort((a, b) => b.y - a.y);
  const top = enemiesOnLane[0] ?? sim.units.filter((u) => u.side === 'enemy').sort((a, b) => b.y - a.y)[0];
  if (!top) return null;

  const counterWith: CounterClass =
    top.counterClass === 'tank'
      ? 'breaker'
      : top.counterClass === 'breaker'
        ? 'splash'
        : 'tank';
  return {
    threatLabel: top.label,
    threatClass: top.counterClass,
    counterWith,
  };
}

function cloneSim(prev: LaneSimState): LaneSimState {
  return {
    ...prev,
    enemyTowers: {
      left: { ...prev.enemyTowers.left },
      right: { ...prev.enemyTowers.right },
      king: { ...prev.enemyTowers.king },
    },
    playerTowers: {
      left: { ...prev.playerTowers.left },
      right: { ...prev.playerTowers.right },
      king: { ...prev.playerTowers.king },
    },
    units: prev.units.map((u) => ({ ...u })),
    projectiles: prev.projectiles.map((p) => ({ ...p })),
  };
}

export function deployCardAction(
  prev: LaneSimState,
  side: 'player' | 'enemy',
  cardId: string,
  cardLevel: number,
  lane: LaneSide,
  multiplier: number,
  isSuperCrit: boolean,
  isPartner = false,
): { state: LaneSimState; events: LaneEvent[] } {
  const card = CLASH_CARDS[cardId];
  if (!card || prev.winner) return { state: prev, events: [] };

  const stats = getCardEffectiveStats(cardId, cardLevel);
  const dmg = Math.round(stats.damage * multiplier);
  const shd = Math.round(stats.shield * multiplier);
  const unitHp = Math.round(stats.unitHp * multiplier);

  const state = cloneSim(prev);
  const events: LaneEvent[] = [];

  const ownTowers = side === 'player' ? state.playerTowers : state.enemyTowers;
  const foeTowers = side === 'player' ? state.enemyTowers : state.playerTowers;
  const foeSide = side === 'player' ? 'enemy' : 'player';
  const spawnY = side === 'player' ? 68 : 32;
  const laneX = lane === 'left' ? 26 : 74;
  const jitterX = ((state.nextUnitId % 3) - 1) * 2.8;

  // Apply bonus shield / Cauchy heal to own lane tower
  if (shd > 0) {
    const slot = getTargetTowerSlot(ownTowers, lane);
    ownTowers[slot].shield += shd;
    if (cardId === 'cauchy_wall') {
      const heal = Math.round(18 * multiplier);
      ownTowers[slot].hp = Math.min(ownTowers[slot].maxHp, ownTowers[slot].hp + heal);
    }
    events.push({
      kind: 'spell_impact',
      side,
      lane,
      tower: slot,
      amount: shd,
      label: cardId === 'cauchy_wall' ? `+${shd} 🛡️ & HEIL` : `+${shd} 🛡️`,
    });
  }

  if (card.deployKind === 'tower_shield') {
    if (dmg > 0) {
      const foe = state.units.find((u) => u.side === foeSide && u.lane === lane);
      if (foe) {
        foe.hp -= dmg;
        foe.hitFlash = 1;
        events.push({ kind: 'unit_clash', lane, x: foe.x, y: foe.y, amount: dmg });
      } else {
        const slot = getTargetTowerSlot(foeTowers, lane);
        const res = applyDamageToTower(foeTowers, slot, dmg);
        events.push({ kind: 'tower_hit', side: foeSide, lane, tower: slot, amount: res.dealt });
        if (res.destroyedNow) events.push({ kind: 'tower_destroyed', side: foeSide, lane, tower: slot });
      }
    }
  } else if (card.deployKind === 'spell_bolt') {
    for (const u of state.units) {
      if (u.side === foeSide && u.lane === lane) {
        const isCounter = doesCounter(card.counterClass, u.counterClass);
        u.hp -= Math.round(dmg * (isCounter ? 1.35 : 0.85));
        u.hitFlash = 1;
        if (isCounter) {
          events.push({ kind: 'counter_hit', lane, x: u.x, y: u.y, label: '⚡ KONTER ×1.5!' });
        }
      }
    }
    const slot = getTargetTowerSlot(foeTowers, lane);
    const tPos = getTowerPosition(slot, foeSide);
    const res = applyDamageToTower(foeTowers, slot, dmg);
    state.projectiles.push({
      id: state.nextUnitId++,
      fromX: laneX,
      fromY: side === 'player' ? 80 : 20,
      toX: tPos.x,
      toY: tPos.y,
      progress: 0,
      speed: 2.7,
      color: isSuperCrit ? '#facc15' : '#38bdf8',
      size: 11,
    });
    events.push({
      kind: 'spell_impact',
      side: foeSide,
      lane,
      tower: slot,
      amount: res.dealt,
      label: isSuperCrit ? 'SUPER-CRIT!' : card.name,
    });
    if (res.destroyedNow) events.push({ kind: 'tower_destroyed', side: foeSide, lane, tower: slot });
  } else if (card.deployKind === 'lane_laser') {
    for (const u of state.units) {
      if (u.side === foeSide && u.lane === lane) {
        const isCounter = doesCounter(card.counterClass, u.counterClass);
        u.hp -= Math.round(dmg * (isCounter ? 1.5 : 1.15));
        u.hitFlash = 1;
      }
    }
    const slot = getTargetTowerSlot(foeTowers, lane);
    const res = applyDamageToTower(foeTowers, slot, dmg);
    events.push({
      kind: 'lane_laser',
      side: foeSide,
      lane,
      tower: slot,
      amount: res.dealt,
      label: isSuperCrit ? 'SUPER-LASER!' : card.name,
    });
    if (res.destroyedNow) events.push({ kind: 'tower_destroyed', side: foeSide, lane, tower: slot });
  } else if (card.deployKind === 'twin_troop') {
    const info = inferArchetype(card.artPath);
    (['left', 'right'] as LaneSide[]).forEach((l) => {
      state.units.push({
        id: state.nextUnitId++,
        side,
        isPartner,
        lane: l,
        x: l === 'left' ? 26 : 74,
        y: spawnY,
        vx: 0,
        vy: side === 'player' ? -card.unitSpeed : card.unitSpeed,
        facingX: 0,
        facingY: side === 'player' ? -1 : 1,
        hp: Math.max(26, unitHp),
        maxHp: Math.max(26, unitHp),
        damage: Math.max(12, dmg),
        speed: card.unitSpeed,
        range: info.range,
        isRanged: info.isRanged,
        isFlying: info.isFlying,
        archetype: info.archetype,
        attackCd: 0.25,
        attackAnim: 0,
        hitFlash: 0,
        walkPhase: Math.random() * 6,
        splash: false,
        revivesLeft: 0,
        counterClass: card.counterClass,
        artPath: card.artPath,
        label: card.shortName,
        isSuper: isSuperCrit,
      });
    });
  } else {
    const info = inferArchetype(card.artPath);
    state.units.push({
      id: state.nextUnitId++,
      side,
      isPartner,
      lane,
      x: laneX + jitterX,
      y: spawnY,
      vx: 0,
      vy: side === 'player' ? -card.unitSpeed : card.unitSpeed,
      facingX: 0,
      facingY: side === 'player' ? -1 : 1,
      hp: Math.max(28, unitHp),
      maxHp: Math.max(28, unitHp),
      damage: Math.max(12, dmg),
      speed: card.unitSpeed,
      range: info.range,
      isRanged: info.isRanged,
      isFlying: info.isFlying,
      archetype: info.archetype,
      attackCd: 0.25,
      attackAnim: 0,
      hitFlash: 0,
      walkPhase: Math.random() * 6,
      splash: card.deployKind === 'splash_troop',
      revivesLeft: card.deployKind === 'phoenix' ? 1 : 0,
      counterClass: card.counterClass,
      artPath: card.artPath,
      label: card.shortName,
      isSuper: isSuperCrit,
    });
  }

  state.units = state.units.filter((u) => u.hp > 0);
  state.playerCrowns = countCrowns(state.enemyTowers);
  state.enemyCrowns = countCrowns(state.playerTowers);
  if (state.enemyTowers.king.hp <= 0) state.winner = 'player';
  if (state.playerTowers.king.hp <= 0) state.winner = 'enemy';
  return { state, events };
}

export function deployPlayerCard(
  prev: LaneSimState,
  cardId: string,
  cardLevel: number,
  lane: LaneSide,
  multiplier: number,
  isSuperCrit: boolean,
): { state: LaneSimState; events: LaneEvent[] } {
  return deployCardAction(prev, 'player', cardId, cardLevel, lane, multiplier, isSuperCrit, false);
}

export function deployUltimateStrike(
  prev: LaneSimState,
  playerLevel: number,
  side: 'player' | 'enemy' = 'player',
): { state: LaneSimState; events: LaneEvent[] } {
  if (prev.winner) return { state: prev, events: [] };
  const dmg = 34 + (playerLevel - 1) * 5;
  const state = cloneSim(prev);
  const events: LaneEvent[] = [];

  const foeSide = side === 'player' ? 'enemy' : 'player';
  const ownTowers = side === 'player' ? state.playerTowers : state.enemyTowers;
  const foeTowers = side === 'player' ? state.enemyTowers : state.playerTowers;

  for (const u of state.units) {
    if (u.side === foeSide) {
      u.hp -= dmg;
      u.hitFlash = 1;
    }
  }
  state.units = state.units.filter((u) => u.hp > 0);

  const hitSlots = new Set<TowerSlot>([
    getTargetTowerSlot(foeTowers, 'left'),
    getTargetTowerSlot(foeTowers, 'right'),
  ]);
  for (const slot of hitSlots) {
    const res = applyDamageToTower(foeTowers, slot, dmg);
    events.push({
      kind: 'lane_laser',
      side: foeSide,
      lane: slot === 'right' ? 'right' : 'left',
      tower: slot,
      amount: res.dealt,
      label: 'ULTIMATE!',
    });
    if (res.destroyedNow) events.push({ kind: 'tower_destroyed', side: foeSide, tower: slot });
  }
  ownTowers.left.shield += 12;
  ownTowers.right.shield += 12;
  ownTowers.king.shield += 15;

  state.playerCrowns = countCrowns(state.enemyTowers);
  state.enemyCrowns = countCrowns(state.playerTowers);
  if (state.enemyTowers.king.hp <= 0) state.winner = 'player';
  if (state.playerTowers.king.hp <= 0) state.winner = 'enemy';
  return { state, events };
}

/**
 * Pure deterministic 2D simulation tick (60 FPS smooth steering, bridge funneling,
 * crowd separation, king-tower curving, and ranged combat!).
 */
export function stepLaneBattle(
  prev: LaneSimState,
  dtSec: number,
): { state: LaneSimState; events: LaneEvent[] } {
  if (prev.winner) return { state: prev, events: [] };

  const arena = ARENAS[prev.arenaIndex] ?? ARENAS[0];
  const state = cloneSim(prev);
  const events: LaneEvent[] = [];

  // Decay tower hit flashes
  (['left', 'right', 'king'] as TowerSlot[]).forEach((s) => {
    state.enemyTowers[s].hitFlash = Math.max(0, state.enemyTowers[s].hitFlash - dtSec * 3.8);
    state.playerTowers[s].hitFlash = Math.max(0, state.playerTowers[s].hitFlash - dtSec * 3.8);
  });

  // Advance flying projectiles
  for (const p of state.projectiles) {
    p.progress += p.speed * dtSec;
  }
  state.projectiles = state.projectiles.filter((p) => p.progress < 1);

  // 1. Match Clock + Double Elixir Trigger (last 30s)
  state.timeLeft = Math.max(0, state.timeLeft - dtSec);
  if (!state.doubleElixir && state.timeLeft <= 30) {
    state.doubleElixir = true;
    events.push({ kind: 'double_elixir' });
  }

  // 2. Boss AI Minion Spawner (Solo & 2v2 Koop only)
  if (state.mode !== 'pvp_1v1') {
    const coopBoost = state.mode === 'coop_2v2' ? 1.45 : 1;
    const spawnRate = (state.doubleElixir ? 1.45 : 1) * coopBoost;
    state.enemySpawnTimer -= dtSec * spawnRate;
    if (state.enemySpawnTimer <= 0) {
      const wave = state.enemyWaveCount++;
      const lane: LaneSide = wave % 2 === 0 ? 'left' : 'right';
      const tmpl = ENEMY_MINION_TEMPLATES[(wave + state.arenaIndex) % ENEMY_MINION_TEMPLATES.length];
      const scale = (1 + state.arenaIndex * 0.14) * (state.mode === 'coop_2v2' ? 1.18 : 1);
      const laneX = lane === 'left' ? 26 : 74;
      state.units.push({
        id: state.nextUnitId++,
        side: 'enemy',
        lane,
        x: laneX + ((wave % 3) - 1) * 2.5,
        y: 31,
        vx: 0,
        vy: tmpl.speed,
        facingX: 0,
        facingY: 1,
        hp: Math.round(tmpl.hp * scale),
        maxHp: Math.round(tmpl.hp * scale),
        damage: Math.round(tmpl.dmg * scale),
        speed: tmpl.speed,
        range: tmpl.range,
        isRanged: tmpl.isRanged,
        isFlying: tmpl.isFlying,
        archetype: tmpl.archetype,
        attackCd: 0.3,
        attackAnim: 0,
        hitFlash: 0,
        walkPhase: Math.random() * 6,
        splash: tmpl.splash,
        revivesLeft: 0,
        counterClass: tmpl.counterClass,
        artPath: tmpl.artPath,
        label: tmpl.label,
        isSuper: false,
      });
      state.enemySpawnTimer = arena.minionIntervalSec;
    }
  }

  // 3. Smooth 2D Steering, Crowd Separation, Aggro & Combat!
  for (const unit of state.units) {
    if (unit.hp <= 0) continue;
    unit.attackCd = Math.max(0, unit.attackCd - dtSec);
    unit.attackAnim = Math.max(0, unit.attackAnim - dtSec * 3.1);
    unit.hitFlash = Math.max(0, unit.hitFlash - dtSec * 5.0);

    // Find nearest living enemy within aggro range (real 2D Euclidean distance!)
    let nearestFoe: LaneUnit | null = null;
    let bestFoeDist = Infinity;
    for (const other of state.units) {
      if (other.hp <= 0 || other.side === unit.side) continue;
      const dist = Math.hypot(other.x - unit.x, other.y - unit.y);
      if (dist < bestFoeDist) {
        bestFoeDist = dist;
        nearestFoe = other;
      }
    }

    // Target tower coordinates (curves smoothly into King Tower once Princess Tower falls!)
    const targetTowers = unit.side === 'player' ? state.enemyTowers : state.playerTowers;
    const foeSide: 'player' | 'enemy' = unit.side === 'player' ? 'enemy' : 'player';
    const targetSlot = getTargetTowerSlot(targetTowers, unit.lane);
    const towerPos = getTowerPosition(targetSlot, foeSide);
    const towerDist = Math.hypot(towerPos.x - unit.x, towerPos.y - unit.y);
    const towerReach = unit.range + (targetSlot === 'king' ? 5.5 : 3.5);

    // Case A: Fight Enemy Unit in Attack Range
    if (nearestFoe && bestFoeDist <= unit.range) {
      const dx = nearestFoe.x - unit.x;
      const dy = nearestFoe.y - unit.y;
      const len = Math.max(0.01, Math.hypot(dx, dy));
      unit.facingX = dx / len;
      unit.facingY = dy / len;
      unit.vx *= 0.6;
      unit.vy *= 0.6;
      if (unit.isFlying) unit.walkPhase += dtSec * 8;

      if (unit.attackCd <= 0) {
        unit.attackCd = unit.isRanged ? 1.05 : 0.92;
        unit.attackAnim = 1;

        if (unit.isRanged) {
          state.projectiles.push({
            id: state.nextUnitId++,
            fromX: unit.x,
            fromY: unit.y,
            toX: nearestFoe.x,
            toY: nearestFoe.y,
            progress: 0,
            speed: 3.5,
            color:
              unit.archetype === 'phoenix'
                ? '#fb923c'
                : unit.archetype === 'enemy_mage'
                  ? '#c084fc'
                  : unit.archetype === 'dragon'
                    ? '#38bdf8'
                    : '#fde047',
            size: unit.splash ? 6.5 : 5,
          });
        }

        const hitTarget = (target: LaneUnit) => {
          const isCounter = doesCounter(unit.counterClass, target.counterClass);
          const dmgDealt = Math.round(unit.damage * (isCounter ? 1.5 : 1));
          target.hp -= dmgDealt;
          target.hitFlash = 1;
          if (isCounter && unit.side === 'player') {
            events.push({
              kind: 'counter_hit',
              lane: unit.lane,
              x: target.x,
              y: target.y,
              amount: dmgDealt,
              label: '⚡ KONTER ×1.5!',
            });
          }
        };

        if (unit.splash) {
          for (const other of state.units) {
            if (other.hp > 0 && other.side !== unit.side) {
              if (Math.hypot(other.x - nearestFoe.x, other.y - nearestFoe.y) <= 13) {
                hitTarget(other);
              }
            }
          }
        } else {
          hitTarget(nearestFoe);
        }
        events.push({ kind: 'unit_clash', lane: unit.lane, x: nearestFoe.x, y: nearestFoe.y, amount: unit.damage });
      }
      continue;
    }

    // Case B: Attack Target Tower in Range
    if (towerDist <= towerReach) {
      const dx = towerPos.x - unit.x;
      const dy = towerPos.y - unit.y;
      const len = Math.max(0.01, Math.hypot(dx, dy));
      unit.facingX = dx / len;
      unit.facingY = dy / len;
      unit.vx *= 0.6;
      unit.vy *= 0.6;
      if (unit.isFlying) unit.walkPhase += dtSec * 8;

      if (unit.attackCd <= 0) {
        unit.attackCd = 1.08;
        unit.attackAnim = 1;
        if (unit.isRanged) {
          state.projectiles.push({
            id: state.nextUnitId++,
            fromX: unit.x,
            fromY: unit.y,
            toX: towerPos.x,
            toY: towerPos.y,
            progress: 0,
            speed: 3.4,
            color:
              unit.archetype === 'phoenix'
                ? '#fb923c'
                : unit.archetype === 'enemy_mage'
                  ? '#c084fc'
                  : '#38bdf8',
            size: 6.5,
          });
        }
        const res = applyDamageToTower(targetTowers, targetSlot, unit.damage);
        events.push({
          kind: 'tower_hit',
          side: foeSide,
          lane: unit.lane,
          tower: targetSlot,
          x: towerPos.x,
          y: towerPos.y,
          amount: res.dealt,
        });
        if (res.destroyedNow) {
          events.push({
            kind: 'tower_destroyed',
            side: foeSide,
            lane: unit.lane,
            tower: targetSlot,
            x: towerPos.x,
            y: towerPos.y,
          });
        }
      }
      continue;
    }

    // Case C: Smooth 2D Steering towards Aggro Foe, Wooden Bridge, or Target Tower!
    let goalX = towerPos.x;
    let goalY = towerPos.y;

    const bridgeX = unit.lane === 'left' ? 26 : 74;
    const needsBridge =
      !unit.isFlying &&
      ((unit.side === 'player' && unit.y > 51.5) || (unit.side === 'enemy' && unit.y < 49.5));

    if (nearestFoe && bestFoeDist <= 22 && (!needsBridge || Math.abs(nearestFoe.y - unit.y) < 16)) {
      goalX = nearestFoe.x;
      goalY = nearestFoe.y;
    } else if (needsBridge) {
      goalX = bridgeX;
      goalY = 50.5;
    }

    let dirX = goalX - unit.x;
    let dirY = goalY - unit.y;
    const dist = Math.max(0.01, Math.hypot(dirX, dirY));
    dirX /= dist;
    dirY /= dist;

    // Soft 2D Crowd Separation so troops form clean side-by-side Clash Royale squads!
    let sepX = 0;
    let sepY = 0;
    for (const other of state.units) {
      if (other.id === unit.id || other.hp <= 0 || other.isFlying !== unit.isFlying) continue;
      const sx = unit.x - other.x;
      const sy = unit.y - other.y;
      const sd = Math.hypot(sx, sy);
      if (sd > 0.01 && sd < 7.2) {
        const push = (7.2 - sd) / 7.2;
        sepX += (sx / sd) * push * 1.45;
        sepY += (sy / sd) * push * 0.45;
      }
    }

    const desiredVx = (dirX + sepX * 0.55) * unit.speed;
    const desiredVy = (dirY + sepY * 0.35) * unit.speed;
    const blend = Math.min(1, dtSec * 8.5);
    unit.vx += (desiredVx - unit.vx) * blend;
    unit.vy += (desiredVy - unit.vy) * blend;

    unit.x += unit.vx * dtSec;
    unit.y += unit.vy * dtSec;

    // Keep ground units cleanly on bridges when crossing the river (46 < y < 55)
    if (!unit.isFlying && unit.y > 46 && unit.y < 55) {
      unit.x = Math.max(bridgeX - 5.5, Math.min(bridgeX + 5.5, unit.x));
    } else {
      unit.x = Math.max(13, Math.min(87, unit.x));
    }
    unit.y = Math.max(14, Math.min(86, unit.y));

    const vLen = Math.hypot(unit.vx, unit.vy);
    if (vLen > 0.4) {
      unit.facingX += (unit.vx / vLen - unit.facingX) * Math.min(1, dtSec * 10);
      unit.facingY += (unit.vy / vLen - unit.facingY) * Math.min(1, dtSec * 10);
    }
    unit.walkPhase += dtSec * (Math.max(4, vLen) * 0.85);
  }

  // 4. Defensive Tower Arrows targeting exact 2D unit (x, y)
  const fireTowerSet = (
    towers: Record<TowerSlot, TowerState>,
    defenderSide: 'player' | 'enemy',
  ) => {
    const towerDmg = defenderSide === 'player' ? 8 : 7 + state.arenaIndex;
    (['left', 'right', 'king'] as TowerSlot[]).forEach((slot) => {
      const t = towers[slot];
      if (t.hp <= 0) return;
      t.fireCd = Math.max(0, t.fireCd - dtSec);
      if (t.fireCd > 0) return;

      const tPos = getTowerPosition(slot, defenderSide);
      let target: LaneUnit | null = null;
      let bestD = Infinity;
      for (const u of state.units) {
        if (u.hp <= 0 || u.side === defenderSide) continue;
        const d = Math.hypot(u.x - tPos.x, u.y - tPos.y);
        if (d <= 28 && d < bestD) {
          bestD = d;
          target = u;
        }
      }
      if (target) {
        target.hp -= towerDmg;
        target.hitFlash = 1;
        t.fireCd = 1.15;
        state.projectiles.push({
          id: state.nextUnitId++,
          fromX: tPos.x,
          fromY: tPos.y - 3,
          toX: target.x,
          toY: target.y,
          progress: 0,
          speed: 3.8,
          color: defenderSide === 'player' ? '#60a5fa' : '#f87171',
          size: 5,
        });
      }
    });
  };
  fireTowerSet(state.playerTowers, 'player');
  fireTowerSet(state.enemyTowers, 'enemy');

  // 5. Euler-Phönix Revival Check + Cleanup
  for (const unit of state.units) {
    if (unit.hp <= 0 && unit.revivesLeft > 0) {
      unit.revivesLeft -= 1;
      unit.hp = Math.round(unit.maxHp * 0.65);
      events.push({ kind: 'phoenix_revive', lane: unit.lane, x: unit.x, y: unit.y });
    }
  }
  state.units = state.units.filter((u) => u.hp > 0);

  // 6. Crowns & Win Condition
  state.playerCrowns = countCrowns(state.enemyTowers);
  state.enemyCrowns = countCrowns(state.playerTowers);

  if (state.enemyTowers.king.hp <= 0) {
    state.winner = 'player';
  } else if (state.playerTowers.king.hp <= 0) {
    state.winner = 'enemy';
  } else if (state.timeLeft <= 0) {
    if (state.playerCrowns !== state.enemyCrowns) {
      state.winner = state.playerCrowns > state.enemyCrowns ? 'player' : 'enemy';
    } else {
      const pSum =
        state.playerTowers.left.hp + state.playerTowers.right.hp + state.playerTowers.king.hp;
      const eSum =
        state.enemyTowers.left.hp + state.enemyTowers.right.hp + state.enemyTowers.king.hp;
      state.winner = pSum >= eSum ? 'player' : 'enemy';
    }
  }

  return { state, events };
}

export { COUNTER_INFO };
