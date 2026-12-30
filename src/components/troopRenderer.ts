import type { LaneUnit } from '../game/laneEngine';

const spriteCache = new Map<string, HTMLImageElement>();

export const TROOP_SPRITE_PATHS = [
  './art/unit_knight.webp',
  './art/unit_golem.webp',
  './art/unit_mage.webp',
  './art/unit_dragon.webp',
  './art/unit_phoenix.webp',
  './art/unit_enemy_golem.webp',
  './art/unit_enemy_imp.webp',
  './art/boss_series.webp',
];

export function preloadTroopSprites(): void {
  for (const path of TROOP_SPRITE_PATHS) {
    if (!spriteCache.has(path)) {
      const img = new Image();
      img.src = path;
      spriteCache.set(path, img);
    }
  }
}

function getSprite(path: string): HTMLImageElement | null {
  let img = spriteCache.get(path);
  if (!img) {
    img = new Image();
    img.src = path;
    spriteCache.set(path, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/**
 * Renders our hand-painted 2.5D Supercell troop sprites with butter-smooth 60 FPS
 * Clash Royale motion:
 * - Drop-in spawn slam with landing squash & spinning deploy ring
 * - Smooth 3-phase squash-and-stretch walking stride / soaring wing bob
 * - Directional horizontal flip when curving across lanes/bridges
 * - Expressive 3-phase attack wind-up -> forward lunge -> follow-through
 */
export function drawArticulatedTroop(
  ctx: CanvasRenderingContext2D,
  u: LaneUnit,
  ux: number,
  uy: number,
  scale: number,
  now: number,
  spawnAgeSec: number,
): void {
  const isEnemy = u.side === 'enemy';
  const isGolem = u.archetype === 'golem' || u.archetype === 'enemy_golem';
  const speed = Math.hypot(u.vx, u.vy);
  const isMoving = speed > 1.2;

  // 1. Drop-In Spawn Slam Physics (0 .. 0.34s)
  let dropY = 0;
  let sx = 1;
  let sy = 1;
  if (spawnAgeSec < 0.34) {
    const p = spawnAgeSec / 0.34;
    if (p < 0.5) {
      const dp = p / 0.5;
      dropY = (1 - dp * dp) * 46;
      sx = 0.8 + dp * 0.2;
      sy = 1.24 - dp * 0.24;
    } else {
      const sp = (p - 0.5) / 0.5;
      const bounce = Math.sin(sp * Math.PI) * 0.26;
      sx = 1 + bounce;
      sy = 1 - bounce * 0.85;
    }
  }

  // 2. Smooth 60 FPS Gait / Flight Bob + Lean
  const stepSin = isMoving ? Math.sin(u.walkPhase) : 0;
  const stepCos = isMoving ? Math.cos(u.walkPhase * 2) : Math.sin(now * 0.004 + u.id) * 0.35;
  const bob = u.isFlying
    ? 11 + Math.sin(now * 0.009 + u.id) * 5.5
    : isMoving
      ? Math.abs(stepSin) * (isGolem ? 4.5 : 6.5)
      : Math.sin(now * 0.0045 + u.id) * 1.4;

  const gaitScaleX = u.isFlying ? 1 + Math.sin(now * 0.015 + u.id) * 0.06 : 1 + stepCos * 0.065;
  const gaitScaleY = u.isFlying ? 1 - Math.sin(now * 0.015 + u.id) * 0.05 : 1 - stepCos * 0.065;
  const tilt = u.isFlying
    ? Math.sin(now * 0.007 + u.id) * 0.08 + u.facingX * 0.14
    : (isMoving ? stepSin * 0.11 : 0) + u.facingX * 0.1;

  // 3. Expressive 3-Phase Attack Animation (Windup -> Fast Lunge -> Recover)
  let lungeX = 0;
  let lungeY = 0;
  let atkTilt = 0;
  let atkStretch = 1;
  if (u.attackAnim > 0) {
    if (u.attackAnim > 0.7) {
      // Wind-up pull back!
      const p = (1 - u.attackAnim) / 0.3;
      lungeX = -u.facingX * 5 * p;
      lungeY = -u.facingY * 5 * p;
      atkTilt = -0.14 * p;
      atkStretch = 1 - 0.08 * p;
    } else if (u.attackAnim > 0.32) {
      // Fast snap strike forward!
      const p = (0.7 - u.attackAnim) / 0.38;
      const snap = Math.sin(p * Math.PI);
      lungeX = u.facingX * 12 * snap;
      lungeY = u.facingY * 12 * snap;
      atkTilt = 0.2 * snap;
      atkStretch = 1 + 0.12 * snap;
    } else {
      // Smooth recovery settle
      const p = u.attackAnim / 0.32;
      lungeX = u.facingX * 3 * p;
      lungeY = u.facingY * 3 * p;
    }
  }

  const baseH = (isGolem ? 60 : u.isFlying ? 56 : 52) * scale;

  // 4. Ground Shadow + Team Ring + Clash Deploy Clock Ring
  ctx.save();
  const shadowShrink = Math.max(0.45, 1 - (bob + dropY) * 0.012);
  ctx.fillStyle = 'rgba(7, 16, 12, 0.44)';
  ctx.beginPath();
  ctx.ellipse(
    ux,
    uy + baseH * 0.24,
    baseH * (u.isFlying ? 0.26 : 0.36) * shadowShrink,
    baseH * (u.isFlying ? 0.11 : 0.15) * shadowShrink,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();

  ctx.strokeStyle = isEnemy
    ? 'rgba(239, 68, 68, 0.9)'
    : u.isPartner
      ? 'rgba(45, 212, 191, 0.95)'
      : u.isSuper
        ? 'rgba(250, 204, 21, 0.98)'
        : 'rgba(56, 189, 248, 0.92)';
  ctx.lineWidth = u.isSuper ? 2.8 : 2;
  ctx.beginPath();
  ctx.ellipse(ux, uy + baseH * 0.22, baseH * 0.38, baseH * 0.16, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (spawnAgeSec < 0.45) {
    const dp = spawnAgeSec / 0.45;
    ctx.strokeStyle = `rgba(254, 240, 138, ${1 - dp})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(
      ux,
      uy + baseH * 0.18,
      baseH * (0.28 + dp * 0.32),
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * (1 - dp),
    );
    ctx.stroke();
  }
  ctx.restore();

  // 5. Animated Hand-Painted 2.5D Supercell Sprite!
  ctx.save();
  ctx.translate(ux + lungeX, uy - bob - dropY + lungeY);
  ctx.rotate(tilt + atkTilt);
  // Subtle directional flip when curving horizontally across the arena
  const flipX = u.facingX < -0.22 ? -1 : 1;
  ctx.scale(flipX * sx * gaitScaleX * atkStretch, sy * gaitScaleY * (2 - atkStretch));

  const sprite = getSprite(u.artPath);
  if (sprite) {
    const asp = sprite.naturalWidth / Math.max(1, sprite.naturalHeight);
    const dh = baseH;
    const dw = dh * asp;
    if (u.isSuper) {
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 16;
    }
    if (u.hitFlash > 0.12) {
      ctx.filter = `brightness(${1 + u.hitFlash * 1.45})`;
    }
    ctx.drawImage(sprite, -dw / 2, -dh * 0.72, dw, dh);
    ctx.filter = 'none';
    ctx.shadowBlur = 0;
  } else {
    ctx.fillStyle = isEnemy ? '#dc2626' : '#2563eb';
    ctx.beginPath();
    ctx.arc(0, -14, 15 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
