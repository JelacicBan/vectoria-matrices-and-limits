import { ARENAS, CLASH_CARDS, getCardEffectiveStats } from './clashDeck';

export type LaneSide = 'left' | 'right';
export type TowerSlot = 'left' | 'right' | 'king';

export interface TowerState {
  slot: TowerSlot;
  hp: number;
  maxHp: number;
  shield: number;
  fireCd: number;
}

export interface LaneUnit {
  id: number;
  side: 'player' | 'enemy';
  lane: LaneSide;
  y: number; // 0 (top enemy king) .. 100 (bottom player king)
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  attackCd: number;
  splash: boolean;
  revivesLeft: number;
  emoji: string;
  label: string;
  isSuper: boolean;
}

export interface LaneEvent {
  kind:
    | 'tower_hit'
    | 'tower_destroyed'
    | 'unit_clash'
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
  arenaIndex: number;
  timeLeft: number; // 90s -> 0s
  doubleElixir: boolean;
  nextUnitId: number;
  enemySpawnTimer: number;
  enemyWaveCount: number;
  enemyTowers: Record<TowerSlot, TowerState>;
  playerTowers: Record<TowerSlot, TowerState>;
  units: LaneUnit[];
  playerCrowns: number;
  enemyCrowns: number;
  winner: 'player' | 'enemy' | null;
}

const ENEMY_MINION_TEMPLATES = [
  { emoji: '👾', label: 'Null-Schleim', hp: 38, dmg: 10, speed: 13 },
  { emoji: '🗿', label: 'Kern-Golem', hp: 66, dmg: 14, speed: 9.5 },
  { emoji: '🔥', label: 'Div-Funke', hp: 34, dmg: 13, speed: 16 },
  { emoji: '⚡', label: 'Matrix-Wicht', hp: 46, dmg: 12, speed: 14.5 },
];

export function createLaneSimState(arenaIndex: number, playerLevel: number): LaneSimState {
  const arena = ARENAS[arenaIndex] ?? ARENAS[0];
  const pTowerHp = 82 + (playerLevel - 1) * 10;
  const pKingHp = 135 + (playerLevel - 1) * 14;

  return {
    arenaIndex,
    timeLeft: 90,
    doubleElixir: false,
    nextUnitId: 1,
    enemySpawnTimer: 3.2, // First enemy minion spawns shortly after kickoff!
    enemyWaveCount: 0,
    enemyTowers: {
      left: { slot: 'left', hp: arena.towerHp, maxHp: arena.towerHp, shield: 0, fireCd: 0.6 },
      right: { slot: 'right', hp: arena.towerHp, maxHp: arena.towerHp, shield: 0, fireCd: 0.6 },
      king: { slot: 'king', hp: arena.kingHp, maxHp: arena.kingHp, shield: 0, fireCd: 0.6 },
    },
    playerTowers: {
      left: { slot: 'left', hp: pTowerHp, maxHp: pTowerHp, shield: 8, fireCd: 0.6 },
      right: { slot: 'right', hp: pTowerHp, maxHp: pTowerHp, shield: 8, fireCd: 0.6 },
      king: { slot: 'king', hp: pKingHp, maxHp: pKingHp, shield: 0, fireCd: 0.6 },
    },
    units: [],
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
  return { dealt: remaining, destroyedNow: prevHp > 0 && tower.hp === 0 };
}

function countCrowns(towers: Record<TowerSlot, TowerState>): number {
  if (towers.king.hp <= 0) return 3;
  let c = 0;
  if (towers.left.hp <= 0) c += 1;
  if (towers.right.hp <= 0) c += 1;
  return c;
}

/**
 * Picks the smartest default lane when the player hasn't manually tapped Left/Right:
 * defends an incoming enemy lane first, otherwise targets the weaker living enemy Princess Tower.
 */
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
 * Deploys a resolved player card (after answering its Math Task!) into the 2-lane arena.
 * Returns a fresh state + list of visual events to animate.
 */
export function deployPlayerCard(
  prev: LaneSimState,
  cardId: string,
  cardLevel: number,
  lane: LaneSide,
  multiplier: number,
  isSuperCrit: boolean,
): { state: LaneSimState; events: LaneEvent[] } {
  const card = CLASH_CARDS[cardId];
  if (!card || prev.winner) return { state: prev, events: [] };

  const stats = getCardEffectiveStats(cardId, cardLevel);
  const dmg = Math.round(stats.damage * multiplier);
  const shd = Math.round(stats.shield * multiplier);
  const unitHp = Math.round(stats.unitHp * multiplier);

  const state: LaneSimState = {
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
  };
  const events: LaneEvent[] = [];

  // Apply bonus shield to player's lane tower (and heal for Cauchy Wall!)
  if (shd > 0) {
    const pSlot = getTargetTowerSlot(state.playerTowers, lane);
    state.playerTowers[pSlot].shield += shd;
    if (cardId === 'cauchy_wall') {
      const heal = Math.round(18 * multiplier);
      state.playerTowers[pSlot].hp = Math.min(
        state.playerTowers[pSlot].maxHp,
        state.playerTowers[pSlot].hp + heal,
      );
    }
    events.push({
      kind: 'spell_impact',
      side: 'player',
      lane,
      tower: pSlot,
      amount: shd,
      label: cardId === 'cauchy_wall' ? `+${shd} 🛡️ & HEIL` : `+${shd} 🛡️`,
    });
  }

  if (card.deployKind === 'tower_shield') {
    // Also zap closest enemy minion on that lane if card has counter damage
    if (dmg > 0) {
      const enemy = state.units.find((u) => u.side === 'enemy' && u.lane === lane);
      if (enemy) {
        enemy.hp -= dmg;
        events.push({ kind: 'unit_clash', lane, y: enemy.y, amount: dmg });
      } else {
        const eSlot = getTargetTowerSlot(state.enemyTowers, lane);
        const res = applyDamageToTower(state.enemyTowers, eSlot, dmg);
        events.push({ kind: 'tower_hit', side: 'enemy', lane, tower: eSlot, amount: res.dealt });
        if (res.destroyedNow) events.push({ kind: 'tower_destroyed', side: 'enemy', lane, tower: eSlot });
      }
    }
  } else if (card.deployKind === 'spell_bolt') {
    // Direct spell hits enemy minions near top of lane + hits target enemy tower!
    for (const u of state.units) {
      if (u.side === 'enemy' && u.lane === lane && u.y <= 55) {
        u.hp -= Math.round(dmg * 0.85);
      }
    }
    const eSlot = getTargetTowerSlot(state.enemyTowers, lane);
    const res = applyDamageToTower(state.enemyTowers, eSlot, dmg);
    events.push({
      kind: 'spell_impact',
      side: 'enemy',
      lane,
      tower: eSlot,
      amount: res.dealt,
      label: isSuperCrit ? 'SUPER-CRIT!' : card.name,
    });
    if (res.destroyedNow) events.push({ kind: 'tower_destroyed', side: 'enemy', lane, tower: eSlot });
  } else if (card.deployKind === 'lane_laser') {
    // Piercing laser hits ALL enemy units on the chosen lane + slams tower!
    for (const u of state.units) {
      if (u.side === 'enemy' && u.lane === lane) {
        u.hp -= Math.round(dmg * 1.15);
      }
    }
    const eSlot = getTargetTowerSlot(state.enemyTowers, lane);
    const res = applyDamageToTower(state.enemyTowers, eSlot, dmg);
    events.push({
      kind: 'lane_laser',
      side: 'enemy',
      lane,
      tower: eSlot,
      amount: res.dealt,
      label: isSuperCrit ? 'SUPER-LASER!' : card.name,
    });
    if (res.destroyedNow) events.push({ kind: 'tower_destroyed', side: 'enemy', lane, tower: eSlot });
  } else if (card.deployKind === 'twin_troop') {
    // Legendary Eigen-Zwillinge spawns TWO synchronized knights on BOTH lanes!
    (['left', 'right'] as LaneSide[]).forEach((l) => {
      state.units.push({
        id: state.nextUnitId++,
        side: 'player',
        lane: l,
        y: 74,
        hp: Math.max(24, unitHp),
        maxHp: Math.max(24, unitHp),
        damage: Math.max(10, dmg),
        speed: card.unitSpeed,
        attackCd: 0.2,
        splash: false,
        revivesLeft: 0,
        emoji: card.emoji,
        label: card.shortName,
        isSuper: isSuperCrit,
      });
    });
  } else {
    // Troop / Tank / Splash Dragon / Phoenix!
    state.units.push({
      id: state.nextUnitId++,
      side: 'player',
      lane,
      y: 74,
      hp: Math.max(26, unitHp),
      maxHp: Math.max(26, unitHp),
      damage: Math.max(12, dmg),
      speed: card.unitSpeed,
      attackCd: 0.2,
      splash: card.deployKind === 'splash_troop',
      revivesLeft: card.deployKind === 'phoenix' ? 1 : 0,
      emoji: card.emoji,
      label: card.shortName,
      isSuper: isSuperCrit,
    });
  }

  state.units = state.units.filter((u) => u.hp > 0);
  state.playerCrowns = countCrowns(state.enemyTowers);
  if (state.enemyTowers.king.hp <= 0) {
    state.winner = 'player';
  }
  return { state, events };
}

/**
 * Fires the Player's 100% Ultimate Crown Strike down BOTH lanes!
 */
export function deployUltimateStrike(
  prev: LaneSimState,
  playerLevel: number,
): { state: LaneSimState; events: LaneEvent[] } {
  if (prev.winner) return { state: prev, events: [] };
  const dmg = 34 + (playerLevel - 1) * 5;
  const state: LaneSimState = {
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
  };
  const events: LaneEvent[] = [];

  // Wipe enemy minions across both lanes!
  for (const u of state.units) {
    if (u.side === 'enemy') u.hp -= dmg;
  }
  state.units = state.units.filter((u) => u.hp > 0);

  // Hit both active front enemy towers + shield player king!
  const hitSlots = new Set<TowerSlot>([
    getTargetTowerSlot(state.enemyTowers, 'left'),
    getTargetTowerSlot(state.enemyTowers, 'right'),
  ]);
  for (const slot of hitSlots) {
    const res = applyDamageToTower(state.enemyTowers, slot, dmg);
    events.push({
      kind: 'lane_laser',
      side: 'enemy',
      lane: slot === 'right' ? 'right' : 'left',
      tower: slot,
      amount: res.dealt,
      label: 'ULTIMATE!',
    });
    if (res.destroyedNow) events.push({ kind: 'tower_destroyed', side: 'enemy', tower: slot });
  }
  state.playerTowers.left.shield += 12;
  state.playerTowers.right.shield += 12;
  state.playerTowers.king.shield += 15;

  state.playerCrowns = countCrowns(state.enemyTowers);
  if (state.enemyTowers.king.hp <= 0) state.winner = 'player';
  return { state, events };
}

/**
 * Advances the 2-lane Clash Royale simulation by dtSec seconds.
 * Pure & deterministic (when paused during quiz, caller simply doesn't invoke it).
 */
export function stepLaneBattle(
  prev: LaneSimState,
  dtSec: number,
): { state: LaneSimState; events: LaneEvent[] } {
  if (prev.winner) return { state: prev, events: [] };

  const arena = ARENAS[prev.arenaIndex] ?? ARENAS[0];
  const state: LaneSimState = {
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
  };
  const events: LaneEvent[] = [];

  // 1. Match Clock + Double Elixir Trigger (last 30 seconds!)
  state.timeLeft = Math.max(0, state.timeLeft - dtSec);
  if (!state.doubleElixir && state.timeLeft <= 30) {
    state.doubleElixir = true;
    events.push({ kind: 'double_elixir' });
  }

  // 2. Enemy Boss Spawns Minions down Left & Right Lanes
  const spawnRate = state.doubleElixir ? 1.45 : 1;
  state.enemySpawnTimer -= dtSec * spawnRate;
  if (state.enemySpawnTimer <= 0) {
    const wave = state.enemyWaveCount++;
    const lane: LaneSide = wave % 2 === 0 ? 'left' : 'right';
    const tmpl = ENEMY_MINION_TEMPLATES[(wave + state.arenaIndex) % ENEMY_MINION_TEMPLATES.length];
    const scale = 1 + state.arenaIndex * 0.14;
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
      splash: false,
      revivesLeft: 0,
      emoji: tmpl.emoji,
      label: tmpl.label,
      isSuper: false,
    });
    state.enemySpawnTimer = arena.minionIntervalSec;
  }

  // 3. Move & Fight Units on Both Lanes
  for (const unit of state.units) {
    if (unit.hp <= 0) continue;
    unit.attackCd = Math.max(0, unit.attackCd - dtSec);

    // Look for opposing unit within clash range on the SAME lane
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
      // Melee / Ranged clash!
      if (unit.attackCd <= 0) {
        unit.attackCd = 0.95;
        if (unit.splash) {
          for (const foe of foes) {
            if (Math.abs(foe.y - unit.y) <= 13) foe.hp -= unit.damage;
          }
        } else {
          nearestFoe.hp -= unit.damage;
        }
        events.push({ kind: 'unit_clash', lane: unit.lane, y: unit.y, amount: unit.damage });
      }
      continue;
    }

    // Check target tower position
    const targetTowers = unit.side === 'player' ? state.enemyTowers : state.playerTowers;
    const targetSlot = getTargetTowerSlot(targetTowers, unit.lane);
    const stopY =
      unit.side === 'player'
        ? targetSlot === 'king'
          ? 16
          : 29
        : targetSlot === 'king'
          ? 84
          : 71;

    const reachedTower = unit.side === 'player' ? unit.y <= stopY : unit.y >= stopY;
    if (reachedTower) {
      if (unit.attackCd <= 0) {
        unit.attackCd = 1.1;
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
      // March smoothly across the bridge!
      const dir = unit.side === 'player' ? -1 : 1;
      unit.y += dir * unit.speed * dtSec;
    }
  }

  // 4. Defensive Tower Arrows against Invading Units!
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
      const target = state.units.find(
        (u) =>
          u.hp > 0 &&
          u.side !== defenderSide &&
          (slot === 'king' || u.lane === slot) &&
          Math.abs(u.y - tY) <= 24,
      );
      if (target) {
        target.hp -= towerDmg;
        t.fireCd = 1.25;
      }
    });
  };
  fireTowerSet(state.playerTowers, 'player');
  fireTowerSet(state.enemyTowers, 'enemy');

  // 5. Euler-Phönix Revival Check + Cleanup dead units!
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
