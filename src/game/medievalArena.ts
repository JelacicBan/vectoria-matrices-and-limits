export type LaneId = 0 | 1; // 0 = Links, 1 = Rechts
export type UnitTeam = 'player' | 'enemy';

export type MedievalCardId =
  | 'ritter'
  | 'bogenschuetze'
  | 'golem'
  | 'feuermagier'
  | 'feuerregen'
  | 'frostwelle';

export type UnitKind =
  | 'ritter'
  | 'bogenschuetze'
  | 'golem'
  | 'feuermagier'
  | 'ork'
  | 'skelett'
  | 'dunkelritter';

export interface MedievalCardDef {
  id: MedievalCardId;
  name: string;
  cost: number;
  kind: 'unit' | 'spell';
  atk: number;
  hp: number;
  spawnCount: number;
  range: number;
  speed: number;
  attackInterval: number;
  badge: string;
  description: string;
  accent: string;
}

export const MEDIEVAL_CARDS: Record<MedievalCardId, MedievalCardDef> = {
  ritter: {
    id: 'ritter',
    name: 'Ritter',
    cost: 3,
    kind: 'unit',
    atk: 18,
    hp: 115,
    spawnCount: 1,
    range: 28,
    speed: 38,
    attackInterval: 0.95,
    badge: 'Nahkampf',
    description: 'Schild & Breitschwert — hält die Brücke.',
    accent: '#4A89DC',
  },
  bogenschuetze: {
    id: 'bogenschuetze',
    name: 'Bogenschütze',
    cost: 2,
    kind: 'unit',
    atk: 14,
    hp: 65,
    spawnCount: 2,
    range: 112,
    speed: 42,
    attackInterval: 1.05,
    badge: 'Fernkampf ×2',
    description: '2 Schützen mit fliegenden Langbogen-Pfeilen.',
    accent: '#48A868',
  },
  golem: {
    id: 'golem',
    name: 'Steingolem',
    cost: 5,
    kind: 'unit',
    atk: 32,
    hp: 245,
    spawnCount: 1,
    range: 32,
    speed: 24,
    attackInterval: 1.35,
    badge: 'Koloss',
    description: 'Schwerer Steinkoloss mit Flächen-Wucht.',
    accent: '#C89B3C',
  },
  feuermagier: {
    id: 'feuermagier',
    name: 'Feuermagier',
    cost: 4,
    kind: 'unit',
    atk: 26,
    hp: 78,
    spawnCount: 1,
    range: 105,
    speed: 34,
    attackInterval: 1.25,
    badge: 'Feuerball',
    description: 'Schleudert explodierende Feuerbälle.',
    accent: '#D9532F',
  },
  feuerregen: {
    id: 'feuerregen',
    name: 'Feuerregen',
    cost: 4,
    kind: 'spell',
    atk: 52,
    hp: 0,
    spawnCount: 0,
    range: 0,
    speed: 0,
    attackInterval: 0,
    badge: 'Zauber · AoE',
    description: 'Lässt 5 Meteore auf die gewählte Lane regnen.',
    accent: '#C93838',
  },
  frostwelle: {
    id: 'frostwelle',
    name: 'Frostwelle',
    cost: 3,
    kind: 'spell',
    atk: 26,
    hp: 0,
    spawnCount: 0,
    range: 0,
    speed: 0,
    attackInterval: 0,
    badge: 'Zauber · Slow',
    description: 'Schadet & friert Gegner auf der Lane 4s ein.',
    accent: '#3B9ED8',
  },
};

export const DECK_ORDER: MedievalCardId[] = [
  'ritter',
  'bogenschuetze',
  'feuermagier',
  'golem',
  'feuerregen',
  'frostwelle',
];

export interface ArenaUnit {
  id: number;
  team: UnitTeam;
  kind: UnitKind;
  lane: LaneId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  range: number;
  speed: number;
  attackInterval: number;
  attackCooldown: number;
  animTime: number;
  swingTimer: number; // > 0 during weapon slash / bow draw
  hitFlashTimer: number; // > 0 white flash on damage
  knockbackY: number;
  slowTimer: number;
  deadTimer: number; // 0 = alive, > 0 dying animation
}

export interface ArenaProjectile {
  id: number;
  team: UnitTeam;
  kind: 'arrow' | 'fireball' | 'meteor';
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  damage: number;
  splashRadius: number;
  lane: LaneId;
}

export interface ArenaSlashArc {
  id: number;
  x: number;
  y: number;
  team: UnitTeam;
  color: string;
  radius: number;
  life: number;
  maxLife: number;
}

export interface ArenaParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ArenaFloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  large?: boolean;
}

export type CampaignRelicId =
  | 'blutkelch'
  | 'runenschild'
  | 'schleifstein'
  | 'stundenglas'
  | 'eisenherz'
  | 'kettenbrecher';

export interface CampaignBossIntent {
  kind: 'strike' | 'wave';
  label: string;
  damage: number;
  cooldownSec: number;
}

export interface CampaignBossDef {
  id: string;
  name: string;
  title: string;
  discipline: 'linalg' | 'analysis' | 'mixed';
  portraitKey: 'boss' | 'hydra' | 'inquisitor';
  maxHp: number;
  intents: CampaignBossIntent[];
}

export const CAMPAIGN_BOSSES: CampaignBossDef[] = [
  {
    id: 'determinator',
    name: 'Der Eiserne Determinator',
    title: 'Lineare Algebra 1',
    discipline: 'linalg',
    portraitKey: 'boss',
    maxHp: 260,
    intents: [
      { kind: 'strike', label: 'Eiserner Hieb · 16 DMG', damage: 16, cooldownSec: 8.5 },
      { kind: 'wave', label: 'Skelett-Sturm · 2 Lanes', damage: 0, cooldownSec: 9.0 },
      { kind: 'strike', label: 'Determinanten-Spalter · 24 DMG', damage: 24, cooldownSec: 9.5 },
    ],
  },
  {
    id: 'hydra',
    name: 'Die Reihen-Hydra',
    title: 'Analysis 1',
    discipline: 'analysis',
    portraitKey: 'hydra',
    maxHp: 320,
    intents: [
      { kind: 'strike', label: 'Divergenz-Biss · 20 DMG', damage: 20, cooldownSec: 8.0 },
      { kind: 'wave', label: 'Ork-Flut · 2 Lanes', damage: 0, cooldownSec: 8.5 },
      { kind: 'strike', label: 'Partialsummen-Woge · 28 DMG', damage: 28, cooldownSec: 9.0 },
    ],
  },
  {
    id: 'inquisitor',
    name: "Großinquisitor L'Hôpital",
    title: 'LinAlg 1 & Analysis 1',
    discipline: 'mixed',
    portraitKey: 'inquisitor',
    maxHp: 390,
    intents: [
      { kind: 'strike', label: 'Inquisitions-Urteil · 22 DMG', damage: 22, cooldownSec: 7.5 },
      { kind: 'wave', label: 'Dunkelritter-Garde · 2 Lanes', damage: 0, cooldownSec: 8.5 },
      { kind: 'strike', label: '0/0-Exekution · 32 DMG', damage: 32, cooldownSec: 9.0 },
    ],
  },
];

export interface MedievalArenaWorld {
  width: number;
  height: number;
  elapsed: number;
  bossIndex: number; // 0..2
  isLivePvp: boolean;
  relics: CampaignRelicId[];
  runeShieldAvailable: boolean;
  intentIndex: number;
  intentTimer: number;
  intentDuration: number;
  playerCastleHp: number;
  playerCastleMaxHp: number;
  playerShield: number;
  enemyCastleHp: number;
  enemyCastleMaxHp: number;
  playerCastleFlash: number;
  enemyCastleFlash: number;
  mana: number;
  maxMana: number;
  furyTimer: number; // +35% player ATK buff after solving Grimoire math!
  shakeTime: number;
  shakeMagnitude: number;
  enemySpawnTimer: number;
  waveCount: number;
  nextEntityId: number;
  units: ArenaUnit[];
  projectiles: ArenaProjectile[];
  slashes: ArenaSlashArc[];
  particles: ArenaParticle[];
  floatingTexts: ArenaFloatingText[];
  winner: 'player' | 'enemy' | null;
}

export const WORLD_W = 390;
export const WORLD_H = 440;
export const LANE_X: [number, number] = [110, 280];
export const ENEMY_CASTLE_Y = 58;
export const PLAYER_CASTLE_Y = 384;

export function getActiveCampaignBoss(world: MedievalArenaWorld): CampaignBossDef {
  return CAMPAIGN_BOSSES[Math.min(world.bossIndex, CAMPAIGN_BOSSES.length - 1)];
}

export function getActiveBossIntent(world: MedievalArenaWorld): CampaignBossIntent {
  const boss = getActiveCampaignBoss(world);
  return boss.intents[world.intentIndex % boss.intents.length];
}

export function createMedievalWorld(
  bossIndex = 0,
  isLivePvp = false,
): MedievalArenaWorld {
  const boss = CAMPAIGN_BOSSES[Math.min(bossIndex, CAMPAIGN_BOSSES.length - 1)];
  const firstIntent = boss.intents[0];
  const world: MedievalArenaWorld = {
    width: WORLD_W,
    height: WORLD_H,
    elapsed: 0,
    bossIndex,
    isLivePvp,
    relics: [],
    runeShieldAvailable: false,
    intentIndex: 0,
    intentTimer: firstIntent.cooldownSec,
    intentDuration: firstIntent.cooldownSec,
    playerCastleHp: 260,
    playerCastleMaxHp: 260,
    playerShield: 12,
    enemyCastleHp: isLivePvp ? 300 : boss.maxHp,
    enemyCastleMaxHp: isLivePvp ? 300 : boss.maxHp,
    playerCastleFlash: 0,
    enemyCastleFlash: 0,
    mana: 5.5,
    maxMana: 10,
    furyTimer: 0,
    shakeTime: 0,
    shakeMagnitude: 0,
    enemySpawnTimer: isLivePvp ? 9999 : 2.6,
    waveCount: 0,
    nextEntityId: 1,
    units: [],
    projectiles: [],
    slashes: [],
    particles: [],
    floatingTexts: [],
    winner: null,
  };

  // Start with immediate living medieval skirmish so frame 1 is alive!
  spawnUnit(world, 'player', 'ritter', 0, PLAYER_CASTLE_Y - 34);
  if (!isLivePvp) {
    spawnUnit(world, 'enemy', 'skelett', 0, ENEMY_CASTLE_Y + 34);
    spawnUnit(world, 'enemy', 'ork', 1, ENEMY_CASTLE_Y + 26);
  }

  return world;
}

/**
 * Equips the chosen Relic after defeating a Boss and transitions the arena to the next Boss!
 */
export function advanceToNextCampaignBoss(
  world: MedievalArenaWorld,
  chosenRelic: CampaignRelicId,
): void {
  if (!world.relics.includes(chosenRelic)) {
    world.relics.push(chosenRelic);
  }
  const nextIdx = Math.min(world.bossIndex + 1, CAMPAIGN_BOSSES.length - 1);
  const nextBoss = CAMPAIGN_BOSSES[nextIdx];
  const firstIntent = nextBoss.intents[0];

  if (chosenRelic === 'eisenherz') {
    world.playerCastleMaxHp += 40;
    world.playerCastleHp = Math.min(world.playerCastleMaxHp, world.playerCastleHp + 75);
  } else {
    world.playerCastleHp = Math.min(world.playerCastleMaxHp, world.playerCastleHp + 55);
  }

  world.bossIndex = nextIdx;
  world.enemyCastleHp = nextBoss.maxHp;
  world.enemyCastleMaxHp = nextBoss.maxHp;
  world.playerShield = Math.max(world.playerShield, 12);
  world.runeShieldAvailable = world.relics.includes('runenschild');
  world.intentIndex = 0;
  world.intentTimer = firstIntent.cooldownSec;
  world.intentDuration = firstIntent.cooldownSec;
  world.mana = world.relics.includes('kettenbrecher') ? 7.5 : 5.5;
  world.furyTimer = 0;
  world.enemySpawnTimer = 2.4;
  world.waveCount = 0;
  world.units = [];
  world.projectiles = [];
  world.slashes = [];
  world.particles = [];
  world.floatingTexts = [];
  world.winner = null;

  spawnUnit(world, 'player', 'ritter', 0, PLAYER_CASTLE_Y - 34);
  spawnUnit(world, 'enemy', nextIdx === 2 ? 'dunkelritter' : 'ork', 1, ENEMY_CASTLE_Y + 26);
  spawnUnit(world, 'enemy', 'skelett', 0, ENEMY_CASTLE_Y + 34);
}

/**
 * Spawns a remote 1v1 friend's played card onto the enemy side of the lane!
 */
export function spawnRemotePvpCard(
  world: MedievalArenaWorld,
  cardId: MedievalCardId,
  lane: LaneId,
): void {
  if (world.winner) return;
  if (cardId === 'ritter') spawnUnit(world, 'enemy', 'ork', lane);
  else if (cardId === 'bogenschuetze') {
    spawnUnit(world, 'enemy', 'skelett', lane, ENEMY_CASTLE_Y + 24, -12);
    spawnUnit(world, 'enemy', 'skelett', lane, ENEMY_CASTLE_Y + 34, 12);
  } else if (cardId === 'golem') spawnUnit(world, 'enemy', 'dunkelritter', lane);
  else if (cardId === 'feuermagier') spawnUnit(world, 'enemy', 'ork', lane);
  else {
    // Remote spell deals 20 siege damage (absorbed by playerShield first)
    const blocked = Math.min(world.playerShield, 20);
    world.playerShield -= blocked;
    const through = 20 - blocked;
    world.playerCastleHp = Math.max(0, world.playerCastleHp - through);
    world.playerCastleFlash = 0.2;
    world.shakeTime = 0.2;
    world.shakeMagnitude = 4;
    world.floatingTexts.push({
      x: LANE_X[lane],
      y: PLAYER_CASTLE_Y - 20,
      text: through > 0 ? `-${through} ZAUBER!` : 'GEBLOCKT!',
      color: through > 0 ? '#FF6B6B' : '#8ED6A6',
      life: 1.0,
      maxLife: 1.0,
      large: true,
    });
  }
}

export function spawnUnit(
  world: MedievalArenaWorld,
  team: UnitTeam,
  kind: UnitKind,
  lane: LaneId,
  yOverride?: number,
  xOffset = 0,
): void {
  const baseX = LANE_X[lane] + xOffset;
  const startY =
    yOverride ?? (team === 'player' ? PLAYER_CASTLE_Y - 24 : ENEMY_CASTLE_Y + 24);

  let hp = 100;
  let atk = 16;
  let range = 28;
  let speed = 36;
  let attackInterval = 1.0;

  if (kind === 'ritter' || kind === 'bogenschuetze' || kind === 'golem' || kind === 'feuermagier') {
    const def = MEDIEVAL_CARDS[kind];
    hp = def.hp;
    atk = def.atk;
    range = def.range;
    speed = def.speed;
    attackInterval = def.attackInterval;
  } else if (kind === 'skelett') {
    hp = 58;
    atk = 12;
    range = 24;
    speed = 46;
    attackInterval = 0.85;
  } else if (kind === 'ork') {
    hp = 110;
    atk = 17;
    range = 28;
    speed = 34;
    attackInterval = 1.05;
  } else if (kind === 'dunkelritter') {
    hp = 205;
    atk = 27;
    range = 30;
    speed = 27;
    attackInterval = 1.2;
  }

  world.units.push({
    id: world.nextEntityId++,
    team,
    kind,
    lane,
    x: baseX,
    y: startY,
    hp,
    maxHp: hp,
    atk,
    range,
    speed,
    attackInterval,
    attackCooldown: 0.2,
    animTime: Math.random() * 4,
    swingTimer: 0,
    hitFlashTimer: 0,
    knockbackY: 0,
    slowTimer: 0,
    deadTimer: 0,
  });

  // Spawn dust burst
  spawnParticles(world, baseX, startY, team === 'player' ? '#E0B95F' : '#C93838', 7);
}

export function spawnParticles(
  world: MedievalArenaWorld,
  x: number,
  y: number,
  color: string,
  count: number,
): void {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const spd = 25 + Math.random() * 85;
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 15,
      size: 2 + Math.random() * 3,
      color,
      life: 0.35 + Math.random() * 0.28,
      maxLife: 0.63,
    });
  }
}

export function playMedievalCard(
  world: MedievalArenaWorld,
  cardId: MedievalCardId,
  lane: LaneId,
): boolean {
  if (world.winner) return false;
  const def = MEDIEVAL_CARDS[cardId];
  if (!def || world.mana < def.cost) return false;

  world.mana = Math.max(0, world.mana - def.cost);

  if (def.kind === 'unit') {
    const unitKind = cardId as UnitKind;
    if (def.spawnCount === 2) {
      spawnUnit(world, 'player', unitKind, lane, PLAYER_CASTLE_Y - 22, -14);
      spawnUnit(world, 'player', unitKind, lane, PLAYER_CASTLE_Y - 32, 14);
    } else {
      spawnUnit(world, 'player', unitKind, lane, PLAYER_CASTLE_Y - 26, 0);
    }
    world.floatingTexts.push({
      x: LANE_X[lane],
      y: PLAYER_CASTLE_Y - 46,
      text: def.name.toUpperCase(),
      color: '#F5E7C4',
      life: 0.85,
      maxLife: 0.85,
    });
    return true;
  }

  // SPELLS!
  if (cardId === 'feuerregen') {
    const lx = LANE_X[lane];
    for (let i = 0; i < 5; i += 1) {
      world.projectiles.push({
        id: world.nextEntityId++,
        team: 'player',
        kind: 'meteor',
        x: lx + (i - 2) * 16 + 45,
        y: 60 + i * 24,
        targetX: lx + (i - 2) * 12,
        targetY: 165 + i * 32,
        speed: 310,
        damage: def.atk,
        splashRadius: 56,
        lane,
      });
    }
    world.shakeTime = 0.25;
    world.shakeMagnitude = 5;
    world.floatingTexts.push({
      x: lx,
      y: 210,
      text: 'FEUERREGEN!',
      color: '#FF9A3C',
      life: 1.0,
      maxLife: 1.0,
      large: true,
    });
    return true;
  }

  if (cardId === 'frostwelle') {
    const lx = LANE_X[lane];
    let hitCount = 0;
    for (const u of world.units) {
      if (u.team === 'enemy' && u.lane === lane && u.deadTimer === 0) {
        applyDamageToUnit(world, u, def.atk, false);
        u.slowTimer = 4.0;
        hitCount += 1;
      }
    }
    spawnParticles(world, lx, 220, '#7DD3FC', 22);
    world.slashes.push({
      id: world.nextEntityId++,
      x: lx,
      y: 220,
      team: 'player',
      color: '#7DD3FC',
      radius: 54,
      life: 0.42,
      maxLife: 0.42,
    });
    world.floatingTexts.push({
      x: lx,
      y: 205,
      text: hitCount > 0 ? `FROSTWELLE! (${hitCount})` : 'FROSTWELLE!',
      color: '#BAE6FD',
      life: 0.95,
      maxLife: 0.95,
      large: true,
    });
    return true;
  }

  return false;
}

export function grantMathForgeReward(
  world: MedievalArenaWorld,
  manaAmount = 3,
  grantCrit = false,
  shieldGain = 0,
): void {
  world.mana = Math.min(world.maxMana, world.mana + manaAmount);
  if (grantCrit) {
    world.furyTimer = 6.5;
  }
  if (shieldGain > 0) {
    world.playerShield = Math.min(40, world.playerShield + shieldGain);
  }
  if (grantCrit && world.relics.includes('blutkelch')) {
    world.playerCastleHp = Math.min(world.playerCastleMaxHp, world.playerCastleHp + 12);
  }
  world.floatingTexts.push({
    x: WORLD_W / 2,
    y: PLAYER_CASTLE_Y - 58,
    text: grantCrit ? `+${manaAmount} MANA · CRIT!` : `+${manaAmount} MANA`,
    color: grantCrit ? '#F5C44E' : '#C084FC',
    life: 1.2,
    maxLife: 1.2,
    large: true,
  });
  spawnParticles(world, WORLD_W / 2, PLAYER_CASTLE_Y - 30, grantCrit ? '#E0B95F' : '#A855F7', 16);
}

function applyDamageToPlayerCastle(world: MedievalArenaWorld, rawDmg: number, label: string, x: number): void {
  if (world.runeShieldAvailable) {
    world.runeShieldAvailable = false;
    world.floatingTexts.push({
      x,
      y: PLAYER_CASTLE_Y - 18,
      text: 'RUNENSCHILD!',
      color: '#8ED6A6',
      life: 1.1,
      maxLife: 1.1,
      large: true,
    });
    spawnParticles(world, x, PLAYER_CASTLE_Y - 10, '#8ED6A6', 12);
    return;
  }
  const blocked = Math.min(world.playerShield, rawDmg);
  world.playerShield -= blocked;
  const through = rawDmg - blocked;
  world.playerCastleHp = Math.max(0, world.playerCastleHp - through);
  world.playerCastleFlash = 0.2;
  world.floatingTexts.push({
    x,
    y: PLAYER_CASTLE_Y - 14,
    text: through > 0 ? `-${through} ${label}` : 'SCHILD BLOCKT!',
    color: through > 0 ? '#FF6B6B' : '#8ED6A6',
    life: 0.95,
    maxLife: 0.95,
    large: true,
  });
  spawnParticles(world, x, PLAYER_CASTLE_Y - 8, through > 0 ? '#C93838' : '#8ED6A6', 10);
}

function applyDamageToUnit(
  world: MedievalArenaWorld,
  target: ArenaUnit,
  dmg: number,
  isCrit: boolean,
): void {
  target.hp = Math.max(0, target.hp - dmg);
  target.hitFlashTimer = 0.14;
  target.knockbackY = target.team === 'enemy' ? -6 : 6;
  spawnParticles(world, target.x, target.y, target.team === 'enemy' ? '#C93838' : '#E0B95F', isCrit ? 11 : 6);
  world.floatingTexts.push({
    x: target.x + (Math.random() - 0.5) * 12,
    y: target.y - 16,
    text: isCrit ? `CRIT -${dmg}!` : `-${dmg}`,
    color: isCrit ? '#F5C44E' : target.team === 'enemy' ? '#FFF3E0' : '#FF7B7B',
    life: 0.72,
    maxLife: 0.72,
    large: isCrit,
  });

  if (target.hp <= 0 && target.deadTimer === 0) {
    target.deadTimer = 0.45;
    spawnParticles(world, target.x, target.y, '#9E1B1B', 10);
  }
}

export interface StepEvents {
  hadHeavyHit: boolean;
  hadCastleHit: boolean;
  hadSlash: boolean;
}

/**
 * Advances the real-time 60-FPS medieval battle simulation by `dt` seconds
 * (scaled by `timeScale`, e.g. 0.15 during Grimoire bullet-time!).
 */
export function stepMedievalWorld(
  world: MedievalArenaWorld,
  rawDt: number,
  timeScale = 1.0,
): StepEvents {
  const events: StepEvents = { hadHeavyHit: false, hadCastleHit: false, hadSlash: false };
  if (world.winner) return events;

  const dt = Math.min(0.05, rawDt) * timeScale;
  world.elapsed += dt;
  const manaRegenRate = world.relics.includes('stundenglas') ? 0.65 : 0.52;
  world.mana = Math.min(world.maxMana, world.mana + dt * manaRegenRate);
  if (world.furyTimer > 0) world.furyTimer = Math.max(0, world.furyTimer - dt);
  if (world.shakeTime > 0) world.shakeTime = Math.max(0, world.shakeTime - rawDt);
  if (world.playerCastleFlash > 0) world.playerCastleFlash = Math.max(0, world.playerCastleFlash - dt);
  if (world.enemyCastleFlash > 0) world.enemyCastleFlash = Math.max(0, world.enemyCastleFlash - dt);

  // Live Telegraphed Boss Intent Countdown (Campaign mode)
  if (!world.isLivePvp) {
    world.intentTimer -= dt;
    if (world.intentTimer <= 0) {
      const boss = getActiveCampaignBoss(world);
      const intent = getActiveBossIntent(world);
      if (intent.kind === 'strike') {
        applyDamageToPlayerCastle(world, intent.damage, 'BOSS-HIEB!', WORLD_W / 2);
        world.shakeTime = 0.24;
        world.shakeMagnitude = 5.0;
        events.hadCastleHit = true;
      } else {
        // Coordinated 2-lane boss wave!
        const heavyKind: UnitKind = world.bossIndex === 2 ? 'dunkelritter' : 'ork';
        spawnUnit(world, 'enemy', heavyKind, 0, ENEMY_CASTLE_Y + 26);
        spawnUnit(world, 'enemy', 'skelett', 1, ENEMY_CASTLE_Y + 28);
        world.floatingTexts.push({
          x: WORLD_W / 2,
          y: ENEMY_CASTLE_Y + 46,
          text: 'BOSS-WELLE!',
          color: '#FF7B7B',
          life: 1.0,
          maxLife: 1.0,
          large: true,
        });
      }
      world.intentIndex = (world.intentIndex + 1) % boss.intents.length;
      const nextIntent = boss.intents[world.intentIndex];
      world.intentTimer = nextIntent.cooldownSec;
      world.intentDuration = nextIntent.cooldownSec;
    }

    // Standard Enemy AI wave spawning
    world.enemySpawnTimer -= dt;
    if (world.enemySpawnTimer <= 0) {
      world.waveCount += 1;
      const lane: LaneId = world.waveCount % 2 === 0 ? 0 : 1;
      if (world.waveCount % 4 === 0 || (world.bossIndex === 2 && world.waveCount % 3 === 0)) {
        spawnUnit(world, 'enemy', 'dunkelritter', lane);
      } else if (world.waveCount % 2 === 0) {
        spawnUnit(world, 'enemy', 'ork', lane);
      } else {
        spawnUnit(world, 'enemy', 'skelett', lane, ENEMY_CASTLE_Y + 24, -10);
        spawnUnit(world, 'enemy', 'skelett', lane, ENEMY_CASTLE_Y + 34, 10);
      }
      world.enemySpawnTimer = Math.max(3.8, 6.0 - world.waveCount * 0.1 - world.bossIndex * 0.35);
    }
  }

  // Update units
  for (const u of world.units) {
    if (u.deadTimer > 0) {
      u.deadTimer -= dt;
      continue;
    }
    u.animTime += dt;
    if (u.swingTimer > 0) u.swingTimer = Math.max(0, u.swingTimer - dt);
    if (u.hitFlashTimer > 0) u.hitFlashTimer = Math.max(0, u.hitFlashTimer - dt);
    if (u.slowTimer > 0) u.slowTimer = Math.max(0, u.slowTimer - dt);
    if (Math.abs(u.knockbackY) > 0.1) u.knockbackY *= Math.pow(0.05, dt);
    else u.knockbackY = 0;

    if (u.attackCooldown > 0) u.attackCooldown = Math.max(0, u.attackCooldown - dt);

    // Find closest alive enemy unit in same lane
    let targetUnit: ArenaUnit | null = null;
    let bestDist = Infinity;
    for (const other of world.units) {
      if (other.team === u.team || other.deadTimer > 0 || other.lane !== u.lane) continue;
      const dist = Math.hypot(other.x - u.x, other.y - u.y);
      if (dist < bestDist) {
        bestDist = dist;
        targetUnit = other;
      }
    }

    const castleY = u.team === 'player' ? ENEMY_CASTLE_Y + 14 : PLAYER_CASTLE_Y - 14;
    const distToCastle = Math.abs(castleY - u.y);
    const inUnitRange = targetUnit !== null && bestDist <= u.range;
    const inCastleRange = !targetUnit && distToCastle <= Math.max(u.range, 30);

    if (inUnitRange || inCastleRange) {
      if (u.attackCooldown <= 0) {
        u.attackCooldown = u.attackInterval * (u.slowTimer > 0 ? 1.5 : 1.0);
        u.swingTimer = 0.24;

        const isFury = u.team === 'player' && world.furyTimer > 0;
        const relicAtkMult = u.team === 'player' && world.relics.includes('schleifstein') ? 1.2 : 1.0;
        const dmg = Math.round(u.atk * (isFury ? 1.35 : 1.0) * relicAtkMult);

        if (u.kind === 'bogenschuetze' || u.kind === 'feuermagier') {
          const tx = targetUnit ? targetUnit.x : LANE_X[u.lane];
          const ty = targetUnit ? targetUnit.y : castleY;
          world.projectiles.push({
            id: world.nextEntityId++,
            team: u.team,
            kind: u.kind === 'bogenschuetze' ? 'arrow' : 'fireball',
            x: u.x,
            y: u.y - 6,
            targetX: tx,
            targetY: ty,
            speed: u.kind === 'bogenschuetze' ? 240 : 185,
            damage: dmg,
            splashRadius: u.kind === 'feuermagier' ? 34 : 0,
            lane: u.lane,
          });
        } else if (targetUnit) {
          applyDamageToUnit(world, targetUnit, dmg, isFury || u.kind === 'golem');
          world.slashes.push({
            id: world.nextEntityId++,
            x: targetUnit.x,
            y: targetUnit.y,
            team: u.team,
            color: u.kind === 'golem' ? '#E0B95F' : u.team === 'player' ? '#E8DFCE' : '#E05252',
            radius: u.kind === 'golem' ? 28 : 18,
            life: 0.22,
            maxLife: 0.22,
          });
          events.hadSlash = true;
          if (u.kind === 'golem' || u.kind === 'dunkelritter' || isFury) {
            events.hadHeavyHit = true;
            world.shakeTime = 0.14;
            world.shakeMagnitude = 3.5;
          }
        } else {
          // Castle siege hit!
          if (u.team === 'player') {
            world.enemyCastleHp = Math.max(0, world.enemyCastleHp - dmg);
            world.enemyCastleFlash = 0.18;
            world.floatingTexts.push({
              x: LANE_X[u.lane],
              y: ENEMY_CASTLE_Y + 6,
              text: `-${dmg} BURG!`,
              color: '#F5C44E',
              life: 0.85,
              maxLife: 0.85,
              large: true,
            });
            spawnParticles(world, LANE_X[u.lane], ENEMY_CASTLE_Y + 12, '#E0B95F', 10);
          } else {
            applyDamageToPlayerCastle(world, dmg, 'BURG!', LANE_X[u.lane]);
          }
          world.shakeTime = 0.2;
          world.shakeMagnitude = 4.5;
          events.hadCastleHit = true;
        }
      }
    } else {
      // March along lane toward enemy fortress
      const dir = u.team === 'player' ? -1 : 1;
      const effSpeed = u.speed * (u.slowTimer > 0 ? 0.5 : 1.0);
      u.y += dir * effSpeed * dt;
      // Gently steer back toward lane center
      u.x += (LANE_X[u.lane] - u.x) * Math.min(1, dt * 2.5);
    }
  }

  // Remove finished dead units
  world.units = world.units.filter((u) => u.deadTimer >= 0 && (u.hp > 0 || u.deadTimer > 0));

  // Update projectiles
  const survivingProj: ArenaProjectile[] = [];
  for (const p of world.projectiles) {
    const dx = p.targetX - p.x;
    const dy = p.targetY - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= p.speed * dt + 6) {
      // Impact!
      if (p.splashRadius > 0) {
        spawnParticles(world, p.targetX, p.targetY, '#FF8C24', 14);
        world.slashes.push({
          id: world.nextEntityId++,
          x: p.targetX,
          y: p.targetY,
          team: p.team,
          color: '#FF9A3C',
          radius: p.splashRadius * 0.65,
          life: 0.26,
          maxLife: 0.26,
        });
        let hitAny = false;
        for (const u of world.units) {
          if (u.team === p.team || u.deadTimer > 0) continue;
          if (Math.hypot(u.x - p.targetX, u.y - p.targetY) <= p.splashRadius) {
            applyDamageToUnit(world, u, p.damage, p.kind === 'meteor');
            hitAny = true;
          }
        }
        if (!hitAny && p.team === 'player' && p.targetY < ENEMY_CASTLE_Y + 48) {
          world.enemyCastleHp = Math.max(0, world.enemyCastleHp - Math.round(p.damage * 0.6));
          world.enemyCastleFlash = 0.16;
        }
        events.hadHeavyHit = true;
      } else {
        // Single-target arrow
        let hitUnit: ArenaUnit | null = null;
        let minD = 36;
        for (const u of world.units) {
          if (u.team === p.team || u.deadTimer > 0 || u.lane !== p.lane) continue;
          const d = Math.hypot(u.x - p.targetX, u.y - p.targetY);
          if (d < minD) {
            minD = d;
            hitUnit = u;
          }
        }
        if (hitUnit) {
          applyDamageToUnit(world, hitUnit, p.damage, false);
        } else if (p.team === 'player' && p.targetY <= ENEMY_CASTLE_Y + 36) {
          world.enemyCastleHp = Math.max(0, world.enemyCastleHp - p.damage);
          world.enemyCastleFlash = 0.14;
          events.hadCastleHit = true;
        }
      }
    } else {
      p.x += (dx / dist) * p.speed * dt;
      p.y += (dy / dist) * p.speed * dt;
      if (p.kind === 'fireball' || p.kind === 'meteor') {
        if (Math.random() < 0.55) {
          world.particles.push({
            x: p.x,
            y: p.y,
            vx: (Math.random() - 0.5) * 18,
            vy: (Math.random() - 0.5) * 18,
            size: 2.5,
            color: '#FFB347',
            life: 0.22,
            maxLife: 0.22,
          });
        }
      }
      survivingProj.push(p);
    }
  }
  world.projectiles = survivingProj;

  // Update slashes, particles & floating texts
  world.slashes = world.slashes.filter((s) => {
    s.life -= dt;
    return s.life > 0;
  });
  world.particles = world.particles.filter((pt) => {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 90 * dt;
    pt.life -= dt;
    return pt.life > 0;
  });
  world.floatingTexts = world.floatingTexts.filter((ft) => {
    ft.y -= 26 * dt;
    ft.life -= dt;
    return ft.life > 0;
  });

  // Check victory / defeat
  if (world.enemyCastleHp <= 0) {
    world.winner = 'player';
  } else if (world.playerCastleHp <= 0) {
    world.winner = 'enemy';
  }

  return events;
}
