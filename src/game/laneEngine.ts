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
  isPartner?: boolean; // True for 2v2 Koop teammate units!
  lane: LaneSide;
  y: number; // 0 (top enemy king) .. 100 (bottom player king)
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  attackCd: number;
  attackAnim: number; // 0..1 lunge animation timer
  walkPhase: number; // continuous animation phase for smooth 60 FPS bounce
  splash: boolean;
  revivesLeft: number;
  counterClass: CounterClass;
  artPath: string;
  label: string;
  isSuper: boolean;
}

export interface FlyingProjectile {
  id: number;
  fromX: number; // 0..100 %
  fromY: number; // 0..100 %
  toX: number;
  toY: number;
  progress: number; // 0..1
  speed: number; // progress per second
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
  y?: number;
  amount?: number;
  label?: string;
}

export interface LaneSimState {
  mode: BattleMode;
  arenaIndex: number;
  timeLeft: number; // 90s -> 0s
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
  label: string;
  counterClass: CounterClass;
  hp: number;
  dmg: number;
  speed: number;
  splash: boolean;
}[] = [
  {
    artPath: './art/unit_enemy_golem.webp',
    label: 'Magma-Golem',
    counterClass: 'tank',
    hp: 76,
    dmg: 14,
    speed: 9.5,
    splash: false,
  },
  {
    artPath: './art/unit_enemy_imp.webp',
    label: 'Feuer-Kobold',
    counterClass: 'breaker',
    hp: 38,
    dmg: 13,
    speed: 17.5,
    splash: false,
  },
  {
    artPath: './art/boss_series.webp',
    label: 'Divergenz-Geist',
    counterClass: 'splash',
    hp: 46,
    dmg: 12,
    speed: 13.5,
    splash: true,
  },
];

export function createLaneSimState(
  arenaIndex: number,
  playerLevel: number,
  mode: BattleMode = 'solo',
): LaneSimState {
  const arena = ARENAS[arenaIndex] ?? ARENAS[0];
  const coopMult = mode === 'coop_2v2' ? 1.85 : 1;
  const pTowerHp = Math.round((86 + (playerLevel - 1) * 10) * (mode === 'coop_2v2' ? 1.35 : 1));
  const pKingHp = Math.round((140 + (playerLevel - 1) * 14) * (mode === 'coop_2v2' ? 1.35 : 1));

  // In 1v1 PvP both sides have symmetrical fair Tower HP!
  const eTowerHp = mode === 'pvp_1v1' ? pTowerHp : Math.round(arena.towerHp * coopMult);
  const eKingHp = mode === 'pvp_1v1' ? pKingHp : Math.round(arena.kingHp * coopMult);

  return {
    mode,
    arenaIndex,
    timeLeft: 90,
    doubleElixir: false,
    nextUnitId: 1,
    enemySpawnTimer: mode === 'pvp_1v1' ? 99999 : 2.6,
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

/**
 * Inspects the strongest threatening enemy unit on the selected lane and returns
 * the CounterClass that deals 1.5x counter damage against it!
 */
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

/**
 * Deploys any card for either the local player ('player'), a 2v2 Koop partner ('player' + isPartner),
 * or a live 1v1 remote opponent ('enemy', mirrored from top to bottom!).
 */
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
  const spawnY = side === 'player' ? 74 : 26;
  const laneX = lane === 'left' ? 25 : 75;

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
        events.push({ kind: 'unit_clash', lane, y: foe.y, amount: dmg });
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
        if (isCounter) {
          events.push({ kind: 'counter_hit', lane, y: u.y, label: '⚡ KONTER ×1.5!' });
        }
      }
    }
    const slot = getTargetTowerSlot(foeTowers, lane);
    const res = applyDamageToTower(foeTowers, slot, dmg);
    state.projectiles.push({
      id: state.nextUnitId++,
      fromX: laneX,
      fromY: side === 'player' ? 84 : 16,
      toX: slot === 'king' ? 50 : laneX,
      toY: side === 'player' ? (slot === 'king' ? 12 : 25) : slot === 'king' ? 88 : 75,
      progress: 0,
      speed: 2.8,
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
    (['left', 'right'] as LaneSide[]).forEach((l) => {
      state.units.push({
        id: state.nextUnitId++,
        side,
        isPartner,
        lane: l,
        y: spawnY,
        hp: Math.max(26, unitHp),
        maxHp: Math.max(26, unitHp),
        damage: Math.max(12, dmg),
        speed: card.unitSpeed,
        attackCd: 0.2,
        attackAnim: 0,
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
    state.units.push({
      id: state.nextUnitId++,
      side,
      isPartner,
      lane,
      y: spawnY,
      hp: Math.max(28, unitHp),
      maxHp: Math.max(28, unitHp),
      damage: Math.max(12, dmg),
      speed: card.unitSpeed,
      attackCd: 0.2,
      attackAnim: 0,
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
    if (u.side === foeSide) u.hp -= dmg;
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
 * Pure deterministic simulation tick (called smoothly at 60 FPS inside requestAnimationFrame!).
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
    state.enemyTowers[s].hitFlash = Math.max(0, state.enemyTowers[s].hitFlash - dtSec * 3.5);
    state.playerTowers[s].hitFlash = Math.max(0, state.playerTowers[s].hitFlash - dtSec * 3.5);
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

  // 2. Boss AI Minion Spawner (Solo & 2v2 Koop only — disabled in real 1v1 PvP!)
  if (state.mode !== 'pvp_1v1') {
    const coopBoost = state.mode === 'coop_2v2' ? 1.45 : 1;
    const spawnRate = (state.doubleElixir ? 1.45 : 1) * coopBoost;
    state.enemySpawnTimer -= dtSec * spawnRate;
    if (state.enemySpawnTimer <= 0) {
      const wave = state.enemyWaveCount++;
      const lane: LaneSide = wave % 2 === 0 ? 'left' : 'right';
      const tmpl = ENEMY_MINION_TEMPLATES[(wave + state.arenaIndex) % ENEMY_MINION_TEMPLATES.length];
      const scale = (1 + state.arenaIndex * 0.14) * (state.mode === 'coop_2v2' ? 1.18 : 1);
      state.units.push({
        id: state.nextUnitId++,
        side: 'enemy',
        lane,
        y: 26,
        hp: Math.round(tmpl.hp * scale),
        maxHp: Math.round(tmpl.hp * scale),
        damage: Math.round(tmpl.dmg * scale),
        speed: tmpl.speed,
        attackCd: 0.3,
        attackAnim: 0,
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

  // 3. Move & Fight Units with REAL Counter Triangle (×1.5 Counter Multiplier!)
  for (const unit of state.units) {
    if (unit.hp <= 0) continue;
    unit.attackCd = Math.max(0, unit.attackCd - dtSec);
    unit.attackAnim = Math.max(0, unit.attackAnim - dtSec * 3.8);

    const foes = state.units.filter(
      (other) => other.hp > 0 && other.side !== unit.side && other.lane === unit.lane,
    );
    let nearestFoe: LaneUnit | null = null;
    let bestDist = Infinity;
    for (const foe of foes) {
      const d = Math.abs(foe.y - unit.y);
      if (d < bestDist) {
        bestDist = d;
        nearestFoe = foe;
      }
    }

    if (nearestFoe && bestDist <= 8.5) {
      if (unit.attackCd <= 0) {
        unit.attackCd = 0.95;
        unit.attackAnim = 1;

        const hitTarget = (target: LaneUnit) => {
          const isCounter = doesCounter(unit.counterClass, target.counterClass);
          const dmgDealt = Math.round(unit.damage * (isCounter ? 1.5 : 1));
          target.hp -= dmgDealt;
          if (isCounter && unit.side === 'player') {
            events.push({
              kind: 'counter_hit',
              lane: unit.lane,
              y: target.y,
              amount: dmgDealt,
              label: `⚡ KONTER ×1.5!`,
            });
          }
        };

        if (unit.splash) {
          for (const foe of foes) {
            if (Math.abs(foe.y - unit.y) <= 13) hitTarget(foe);
          }
        } else {
          hitTarget(nearestFoe);
        }
        events.push({ kind: 'unit_clash', lane: unit.lane, y: unit.y, amount: unit.damage });
      }
      continue;
    }

    const targetTowers = unit.side === 'player' ? state.enemyTowers : state.playerTowers;
    const targetSlot = getTargetTowerSlot(targetTowers, unit.lane);
    const stopY =
      unit.side === 'player'
        ? targetSlot === 'king'
          ? 17
          : 30
        : targetSlot === 'king'
          ? 83
          : 70;

    const reachedTower = unit.side === 'player' ? unit.y <= stopY : unit.y >= stopY;
    if (reachedTower) {
      if (unit.attackCd <= 0) {
        unit.attackCd = 1.1;
        unit.attackAnim = 1;
        const res = applyDamageToTower(targetTowers, targetSlot, unit.damage);
        const hitSide = unit.side === 'player' ? 'enemy' : 'player';
        events.push({
          kind: 'tower_hit',
          side: hitSide,
          lane: unit.lane,
          tower: targetSlot,
          amount: res.dealt,
        });
        if (res.destroyedNow) {
          events.push({ kind: 'tower_destroyed', side: hitSide, lane: unit.lane, tower: targetSlot });
        }
      }
    } else {
      const dir = unit.side === 'player' ? -1 : 1;
      unit.y += dir * unit.speed * dtSec;
      unit.walkPhase += dtSec * (unit.speed * 0.65);
    }
  }

  // 4. Defensive Tower Arrows (spawn visual flying projectiles!)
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

      const tY =
        defenderSide === 'player' ? (slot === 'king' ? 89 : 76) : slot === 'king' ? 11 : 24;
      const tX = slot === 'king' ? 50 : slot === 'left' ? 25 : 75;
      const target = state.units.find(
        (u) =>
          u.hp > 0 &&
          u.side !== defenderSide &&
          (slot === 'king' || u.lane === slot) &&
          Math.abs(u.y - tY) <= 25,
      );
      if (target) {
        target.hp -= towerDmg;
        t.fireCd = 1.2;
        state.projectiles.push({
          id: state.nextUnitId++,
          fromX: tX,
          fromY: tY,
          toX: target.lane === 'left' ? 25 : 75,
          toY: target.y,
          progress: 0,
          speed: 3.6,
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
      events.push({ kind: 'phoenix_revive', lane: unit.lane, y: unit.y });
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
