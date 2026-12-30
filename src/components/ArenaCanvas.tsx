import React, { useEffect, useRef } from 'react';
import { COUNTER_INFO } from '../game/clashDeck';
import type { LaneSide, LaneSimState, TowerSlot, TowerState } from '../game/laneEngine';

export interface CanvasBeamFx {
  lane: LaneSide;
  kind: 'laser' | 'bolt' | 'ult';
  t: number;
  duration: number;
}

export interface CanvasBurstFx {
  xPct: number;
  yPct: number;
  color: string;
  t: number;
  duration: number;
}

interface ArenaCanvasProps {
  simRef: React.MutableRefObject<LaneSimState>;
  selectedLaneRef: React.MutableRefObject<LaneSide>;
  beamsRef: React.MutableRefObject<CanvasBeamFx[]>;
  burstsRef: React.MutableRefObject<CanvasBurstFx[]>;
  onSelectLane: (lane: LaneSide) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'spark' | 'smoke' | 'ring';
}

interface SlashArc {
  x: number;
  y: number;
  dir: number; // -1 upward (player), +1 downward (enemy)
  color: string;
  t: number;
  radius: number;
}

const PRELOAD_PATHS = [
  './art/arena_topdown.jpg',
  './art/tower_blue.webp',
  './art/tower_red.webp',
  './art/unit_knight.webp',
  './art/unit_golem.webp',
  './art/unit_mage.webp',
  './art/unit_dragon.webp',
  './art/unit_phoenix.webp',
  './art/unit_enemy_golem.webp',
  './art/unit_enemy_imp.webp',
  './art/boss_series.webp',
  './art/spell_shield.webp',
  './art/spell_meteor.webp',
];

const imageCache = new Map<string, HTMLImageElement>();

function getLoadedImage(path: string): HTMLImageElement | null {
  let img = imageCache.get(path);
  if (!img) {
    img = new Image();
    img.src = path;
    imageCache.set(path, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function getTowerCoords(slot: TowerSlot, side: 'enemy' | 'player'): { xPct: number; yPct: number } {
  const isKing = slot === 'king';
  const xPct = isKing ? 50 : slot === 'left' ? 26 : 74;
  // Precisely anchored to the painted stone pads of arena_topdown.jpg!
  const yPct = side === 'enemy' ? (isKing ? 16.5 : 30.5) : isKing ? 83.5 : 70.5;
  return { xPct, yPct };
}

export const ArenaCanvas: React.FC<ArenaCanvasProps> = ({
  simRef,
  selectedLaneRef,
  beamsRef,
  burstsRef,
  onSelectLane,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    PRELOAD_PATHS.forEach((p) => getLoadedImage(p));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastNow = performance.now();

    // Rich 60 FPS visual state (particles, slashes, drop-in timers, camera shake)
    const particles: Particle[] = [];
    const slashes: SlashArc[] = [];
    const unitSpawnTime = new Map<number, number>();
    const unitPrevAttack = new Map<number, number>();
    const unitPrevHp = new Map<number, number>();
    const towerPrevHp = new Map<string, number>();
    let cameraShake = 0;
    let dustTick = 0;

    // Ambient floating golden sunlight motes
    const motes = Array.from({ length: 14 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      speed: 0.008 + (i % 4) * 0.004,
      phase: i * 1.1,
      r: 1.4 + (i % 3) * 0.7,
    }));

    const spawnBurstParticles = (
      x: number,
      y: number,
      count: number,
      colors: string[],
      speedMin: number,
      speedMax: number,
      gravity = 160,
      shape: Particle['shape'] = 'spark',
    ) => {
      for (let i = 0; i < count; i += 1) {
        if (particles.length > 220) particles.shift();
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - (gravity > 0 ? 35 : 0),
          size: shape === 'smoke' ? 7 + Math.random() * 8 : 2.5 + Math.random() * 3.5,
          color: colors[i % colors.length],
          life: 0,
          maxLife: shape === 'smoke' ? 0.65 + Math.random() * 0.35 : 0.32 + Math.random() * 0.28,
          gravity,
          shape,
        });
      }
    };

    const drawTower = (
      t: TowerState,
      side: 'enemy' | 'player',
      w: number,
      h: number,
      now: number,
    ) => {
      const isKing = t.slot === 'king';
      const { xPct, yPct } = getTowerCoords(t.slot, side);
      const cx = (xPct / 100) * w;
      const cy = (yPct / 100) * h;
      const size = Math.min(w, h) * (isKing ? 0.195 : 0.16);

      // Detect damage & destruction for juicy sparks & explosions!
      const key = `${side}_${t.slot}`;
      const prev = towerPrevHp.get(key);
      if (prev !== undefined && t.hp < prev) {
        if (t.hp <= 0 && prev > 0) {
          cameraShake = Math.max(cameraShake, 12);
          spawnBurstParticles(cx, cy, 24, ['#facc15', '#fb923c', '#ef4444', '#e2e8f0'], 65, 220, 260, 'spark');
          spawnBurstParticles(cx, cy, 10, ['rgba(71,85,105,0.75)', 'rgba(148,163,184,0.6)'], 20, 75, -45, 'smoke');
        } else {
          cameraShake = Math.max(cameraShake, 3.2);
          spawnBurstParticles(cx, cy - size * 0.1, 6, ['#fef08a', '#fb923c', '#ffffff'], 45, 115, 150, 'spark');
        }
      }
      towerPrevHp.set(key, t.hp);

      if (t.hp <= 0) {
        // Scorched rubble pad with gentle rising smoke
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + size * 0.14, size * 0.44, size * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Ambient rising smoke puff
        if (Math.random() < 0.08) {
          spawnBurstParticles(cx + (Math.random() - 0.5) * 14, cy, 1, ['rgba(100,116,139,0.45)'], 4, 14, -32, 'smoke');
        }
        ctx.restore();
        return;
      }

      const recoil = t.hitFlash > 0.05 ? Math.sin(now * 0.09) * 3 * t.hitFlash : 0;

      ctx.save();
      // Ground cast shadow
      ctx.fillStyle = 'rgba(10, 18, 14, 0.44)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + size * 0.37, size * 0.46, size * 0.19, 0, 0, Math.PI * 2);
      ctx.fill();

      // Draw 2.5D illustrated castle tower sprite
      const sprite = getLoadedImage(side === 'enemy' ? './art/tower_red.webp' : './art/tower_blue.webp');
      const squashX = 1 + t.hitFlash * 0.08;
      const squashY = 1 - t.hitFlash * 0.06;
      ctx.translate(cx + recoil, cy);
      ctx.scale(squashX, squashY);

      if (sprite) {
        const aspect = sprite.naturalWidth / Math.max(1, sprite.naturalHeight);
        const drawH = size * 1.18;
        const drawW = drawH * aspect;
        if (t.hitFlash > 0.05) {
          ctx.filter = `brightness(${1 + t.hitFlash * 1.4})`;
        }
        ctx.drawImage(sprite, -drawW / 2, -drawH * 0.58, drawW, drawH);
        ctx.filter = 'none';
      } else {
        ctx.fillStyle = side === 'enemy' ? '#dc2626' : '#2563eb';
        drawRoundedRect(ctx, -size * 0.35, -size * 0.35, size * 0.7, size * 0.7, 10);
        ctx.fill();
      }
      ctx.restore();

      // Shimmering Emerald Shield Dome when shielded
      if (t.shield > 0) {
        ctx.save();
        const pulse = 0.65 + Math.sin(now * 0.008) * 0.25;
        ctx.strokeStyle = `rgba(74, 222, 128, ${pulse})`;
        ctx.fillStyle = `rgba(56, 189, 248, ${pulse * 0.14})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(cx, cy + size * 0.04, size * 0.52, size * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Glossy Clash Royale Tower HP Bar
      const barW = Math.max(54, size * 0.82);
      const barH = 9;
      const barX = cx - barW / 2;
      const barY = side === 'enemy' ? cy - size * 0.66 : cy + size * 0.43;
      const pct = Math.max(0, Math.min(1, t.hp / Math.max(1, t.maxHp)));

      ctx.save();
      ctx.fillStyle = 'rgba(9, 17, 36, 0.92)';
      drawRoundedRect(ctx, barX - 2, barY - 2, barW + 4, barH + 4, 5);
      ctx.fill();

      const grad = ctx.createLinearGradient(barX, barY, barX, barY + barH);
      if (side === 'enemy') {
        grad.addColorStop(0, '#fb7185');
        grad.addColorStop(0.45, '#ef4444');
        grad.addColorStop(1, '#991b1b');
      } else {
        grad.addColorStop(0, '#60a5fa');
        grad.addColorStop(0.45, '#2563eb');
        grad.addColorStop(1, '#1e3a8a');
      }
      ctx.fillStyle = grad;
      drawRoundedRect(ctx, barX, barY, Math.max(4, barW * pct), barH, 3.5);
      ctx.fill();

      // Gloss highlight stripe on HP bar
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      drawRoundedRect(ctx, barX + 1, barY + 1, Math.max(2, barW * pct - 2), 2.5, 2);
      ctx.fill();

      // Crisp outlined HP number
      ctx.font = '800 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = '#091124';
      const hpText = t.shield > 0 ? `${t.hp}+${t.shield}` : `${t.hp}`;
      ctx.strokeText(hpText, cx, barY + barH + 10);
      ctx.fillStyle = t.shield > 0 ? '#86efac' : '#ffffff';
      ctx.fillText(hpText, cx, barY + barH + 10);
      ctx.restore();
    };

    const render = (now: number) => {
      const dtMs = Math.min(48, now - lastNow);
      const dt = dtMs / 1000;
      lastNow = now;
      dustTick += dt;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const targetW = Math.round(rect.width * dpr);
        const targetH = Math.round(rect.height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        const w = rect.width;
        const h = rect.height;
        const sim = simRef.current;
        const pickedLane = selectedLaneRef.current;

        // Apply decaying camera shake!
        if (cameraShake > 0.1) {
          const sx = (Math.random() - 0.5) * cameraShake * 1.4;
          const sy = (Math.random() - 0.5) * cameraShake * 1.4;
          ctx.translate(sx, sy);
          cameraShake *= Math.pow(0.04, dt);
        } else {
          cameraShake = 0;
        }

        // 1. Full-Bleed 2.5D Top-Down Clash Royale Arena Map
        const mapImg = getLoadedImage('./art/arena_topdown.jpg');
        if (mapImg) {
          const imgRatio = mapImg.naturalWidth / mapImg.naturalHeight;
          const viewRatio = w / h;
          let dw = w;
          let dh = h;
          let dx = 0;
          let dy = 0;
          if (viewRatio > imgRatio) {
            dh = w / imgRatio;
            dy = (h - dh) / 2;
          } else {
            dw = h * imgRatio;
            dx = (w - dw) / 2;
          }
          ctx.drawImage(mapImg, dx, dy, dw, dh);
        } else {
          ctx.fillStyle = '#4d7c2d';
          ctx.fillRect(0, 0, w, h);
        }

        // 2. Animated Shimmering River Ripples (yPct ~ 50.5%) so the arena breathes!
        ctx.save();
        const riverY = h * 0.506;
        for (let i = 0; i < 9; i += 1) {
          const rx = ((now * 0.022 + i * 68) % (w + 40)) - 20;
          const ry = riverY + Math.sin(now * 0.004 + i) * 5;
          ctx.fillStyle = 'rgba(224, 242, 254, 0.36)';
          drawRoundedRect(ctx, rx, ry, 18 + (i % 3) * 7, 2.6, 2);
          ctx.fill();
        }
        ctx.restore();

        // 3. Tasteful Animated Golden Bridge Indicator (NO ugly yellow wireframe box!)
        const bridgeX = pickedLane === 'left' ? w * 0.26 : w * 0.74;
        const bridgeY = h * 0.505;
        const bob = Math.sin(now * 0.0075) * 4;
        ctx.save();
        // Soft radial warm glow on the active wooden bridge
        const bGlow = ctx.createRadialGradient(bridgeX, bridgeY, 4, bridgeX, bridgeY, 42);
        bGlow.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
        bGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = bGlow;
        ctx.beginPath();
        ctx.arc(bridgeX, bridgeY, 42, 0, Math.PI * 2);
        ctx.fill();

        // Crisp bouncy golden chevron pointing upward over the selected bridge
        ctx.translate(bridgeX, bridgeY + 14 + bob);
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(10, 2);
        ctx.lineTo(4, 2);
        ctx.lineTo(4, 8);
        ctx.lineTo(-4, 8);
        ctx.lineTo(-4, 2);
        ctx.lineTo(-10, 2);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
        ctx.restore();

        // 4. Draw Enemy Towers (Top)
        (['king', 'left', 'right'] as TowerSlot[]).forEach((s) =>
          drawTower(sim.enemyTowers[s], 'enemy', w, h, now),
        );

        // 5. Draw Marching 2.5D Troops (Y-sorted + Drop-In Slam + Squash/Stretch + Slash Arcs!)
        const activeIds = new Set<number>();
        const sortedUnits = [...sim.units].sort((a, b) => a.y - b.y);
        for (const u of sortedUnits) {
          activeIds.add(u.id);
          const ux = (u.lane === 'left' ? 0.26 : 0.74) * w;
          const uy = (u.y / 100) * h;
          const isFlying = u.artPath.includes('dragon') || u.artPath.includes('phoenix');
          const baseSize = Math.min(w, h) * (u.counterClass === 'tank' ? 0.145 : 0.125);

          // Spawn Drop-In Slam detection!
          let spawnAt = unitSpawnTime.get(u.id);
          if (spawnAt === undefined) {
            spawnAt = now;
            unitSpawnTime.set(u.id, spawnAt);
            spawnBurstParticles(
              ux,
              uy + 6,
              12,
              u.side === 'enemy' ? ['#f87171', '#fb923c', '#fef08a'] : ['#38bdf8', '#fef08a', '#ffffff'],
              35,
              110,
              90,
              'spark',
            );
            burstsRef.current.push({
              xPct: u.lane === 'left' ? 26 : 74,
              yPct: u.y,
              color: u.side === 'enemy' ? '#ef4444' : u.isSuper ? '#fde047' : '#38bdf8',
              t: 0,
              duration: 340,
            });
          }
          const age = Math.max(0, (now - spawnAt) / 1000);
          let dropY = 0;
          let spawnScaleX = 1;
          let spawnScaleY = 1;
          if (age < 0.28) {
            const p = age / 0.28;
            if (p < 0.55) {
              const dp = p / 0.55;
              dropY = (1 - dp * dp) * 42;
              spawnScaleX = 0.85 + dp * 0.15;
              spawnScaleY = 1.2 - dp * 0.2;
            } else {
              // Juicy landing squash rebound!
              const sp = (p - 0.55) / 0.45;
              const squash = Math.sin(sp * Math.PI) * 0.24;
              spawnScaleX = 1 + squash;
              spawnScaleY = 1 - squash * 0.85;
            }
          }

          // Detect melee attack peak -> emit crescent weapon slash arc + sparks!
          const prevAtk = unitPrevAttack.get(u.id) ?? 0;
          if (u.attackAnim > 0.72 && prevAtk <= 0.72) {
            const dir = u.side === 'player' ? -1 : 1;
            slashes.push({
              x: ux,
              y: uy + dir * (baseSize * 0.45),
              dir,
              color: u.isSuper ? '#fde047' : u.side === 'enemy' ? '#fb7185' : '#38bdf8',
              t: 0,
              radius: baseSize * 0.55,
            });
            spawnBurstParticles(
              ux,
              uy + dir * (baseSize * 0.5),
              7,
              u.isSuper ? ['#fef08a', '#f59e0b', '#ffffff'] : ['#ffffff', '#38bdf8', '#fde047'],
              40,
              120,
              120,
              'spark',
            );
          }
          unitPrevAttack.set(u.id, u.attackAnim);

          // Detect unit hit -> quick spark burst
          const prevHp = unitPrevHp.get(u.id);
          const gotHit = prevHp !== undefined && u.hp < prevHp;
          if (gotHit) {
            spawnBurstParticles(ux, uy - 6, 5, ['#fef08a', '#fb7185', '#ffffff'], 30, 90, 140, 'spark');
          }
          unitPrevHp.set(u.id, u.hp);

          // Subtle walking dust puffs or flying embers
          if (dustTick > 0.16 && u.attackAnim < 0.15) {
            if (isFlying) {
              particles.push({
                x: ux + (Math.random() - 0.5) * 10,
                y: uy - 6,
                vx: (Math.random() - 0.5) * 14,
                vy: 18 + Math.random() * 14,
                size: 3,
                color: u.artPath.includes('phoenix') ? '#fb923c' : '#38bdf8',
                life: 0,
                maxLife: 0.35,
                gravity: -20,
                shape: 'circle',
              });
            } else if (Math.random() < 0.32) {
              particles.push({
                x: ux + (Math.random() - 0.5) * 12,
                y: uy + baseSize * 0.25,
                vx: (Math.random() - 0.5) * 12,
                vy: (u.side === 'player' ? 14 : -14),
                size: 4.5,
                color: 'rgba(235, 224, 195, 0.52)',
                life: 0,
                maxLife: 0.34,
                gravity: -10,
                shape: 'smoke',
              });
            }
          }

          // Expressive walking squash-and-stretch + bounce + attack lunge
          const stepSin = Math.sin(u.walkPhase);
          const stepBounce = isFlying
            ? Math.sin(now * 0.0085 + u.id) * 6 + 10
            : Math.abs(stepSin) * 6.5;
          const walkSquashX = isFlying ? 1 : 1 + Math.cos(u.walkPhase * 2) * 0.06;
          const walkSquashY = isFlying ? 1 : 1 - Math.cos(u.walkPhase * 2) * 0.06;
          const tilt = isFlying
            ? Math.sin(now * 0.006 + u.id) * 0.09
            : stepSin * 0.11;
          const lungeY = (u.side === 'player' ? -1 : 1) * Math.sin(u.attackAnim * Math.PI) * 14;

          ctx.save();
          // Ground shadow (scales smoothly with altitude!)
          const shadowScale = Math.max(0.45, 1 - (stepBounce + dropY) * 0.012);
          ctx.fillStyle = 'rgba(8, 16, 12, 0.42)';
          ctx.beginPath();
          ctx.ellipse(
            ux,
            uy + baseSize * 0.28,
            baseSize * (isFlying ? 0.3 : 0.42) * shadowScale,
            baseSize * (isFlying ? 0.12 : 0.17) * shadowScale,
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();

          // Crisp team ownership ring on the ground
          ctx.strokeStyle =
            u.side === 'enemy'
              ? 'rgba(239, 68, 68, 0.92)'
              : u.isPartner
                ? 'rgba(45, 212, 191, 0.95)'
                : u.isSuper
                  ? 'rgba(250, 204, 21, 0.98)'
                  : 'rgba(56, 189, 248, 0.92)';
          ctx.lineWidth = u.isSuper ? 3 : 2;
          ctx.beginPath();
          ctx.ellipse(ux, uy + baseSize * 0.24, baseSize * 0.43, baseSize * 0.17, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Draw animated 2.5D troop sprite
          const sprite = getLoadedImage(u.artPath);
          ctx.translate(ux, uy - stepBounce - dropY + lungeY);
          ctx.rotate(tilt);
          ctx.scale(spawnScaleX * walkSquashX, spawnScaleY * walkSquashY);
          if (sprite) {
            const asp = sprite.naturalWidth / Math.max(1, sprite.naturalHeight);
            const dh = baseSize * 1.15;
            const dw = dh * asp;
            if (u.isSuper) {
              ctx.shadowColor = '#facc15';
              ctx.shadowBlur = 16;
            }
            if (gotHit) {
              ctx.filter = 'brightness(2.0)';
            }
            ctx.drawImage(sprite, -dw / 2, -dh * 0.68, dw, dh);
            ctx.filter = 'none';
            ctx.shadowBlur = 0;
          } else {
            ctx.fillStyle = u.side === 'player' ? '#2563eb' : '#dc2626';
            ctx.beginPath();
            ctx.arc(0, -10, 14, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // Sleek Mini HP Bar + Counter Icon right above troop
          const hpBarW = 36;
          const hpBarH = 5.5;
          const bx = ux - hpBarW / 2;
          const by = uy - stepBounce - dropY - baseSize * 0.88;
          const pct = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));

          ctx.save();
          ctx.fillStyle = '#091124';
          drawRoundedRect(ctx, bx - 1.5, by - 1.5, hpBarW + 3, hpBarH + 3, 3);
          ctx.fill();
          ctx.fillStyle =
            u.side === 'enemy' ? '#ef4444' : u.isPartner ? '#2dd4bf' : '#38bdf8';
          drawRoundedRect(ctx, bx, by, Math.max(2, hpBarW * pct), hpBarH, 2.5);
          ctx.fill();

          const cInfo = COUNTER_INFO[u.counterClass];
          ctx.font = '700 9.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(cInfo.emoji, bx - 7.5, by + 6);
          ctx.restore();
        }
        if (dustTick > 0.16) dustTick = 0;

        // Clean up dead unit maps & spawn death puff!
        for (const id of Array.from(unitSpawnTime.keys())) {
          if (!activeIds.has(id)) {
            unitSpawnTime.delete(id);
            unitPrevAttack.delete(id);
            unitPrevHp.delete(id);
          }
        }

        // 6. Draw Player Towers (Bottom, in front of units)
        (['left', 'right', 'king'] as TowerSlot[]).forEach((s) =>
          drawTower(sim.playerTowers[s], 'player', w, h, now),
        );

        // 7. Glowing Comet Tower Arrows & Spell Projectiles (multi-segment glowing tails!)
        for (const p of sim.projectiles) {
          const calcPos = (prog: number) => ({
            x: ((p.fromX + (p.toX - p.fromX) * prog) / 100) * w,
            y: ((p.fromY + (p.toY - p.fromY) * prog) / 100) * h - Math.sin(prog * Math.PI) * 32,
          });
          const head = calcPos(p.progress);
          const tail = calcPos(Math.max(0, p.progress - 0.18));

          ctx.save();
          const trailGrad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
          trailGrad.addColorStop(0, 'rgba(255,255,255,0)');
          trailGrad.addColorStop(1, p.color);
          ctx.strokeStyle = trailGrad;
          ctx.lineWidth = p.size * 1.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tail.x, tail.y);
          ctx.lineTo(head.x, head.y);
          ctx.stroke();

          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(head.x, head.y, p.size * 1.05, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(head.x, head.y, p.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 8. Glowing Melee Weapon Slash Arcs
        for (let i = slashes.length - 1; i >= 0; i -= 1) {
          const sl = slashes[i];
          sl.t += dt / 0.22;
          if (sl.t >= 1) {
            slashes.splice(i, 1);
            continue;
          }
          const alpha = 1 - sl.t;
          ctx.save();
          ctx.translate(sl.x, sl.y);
          ctx.strokeStyle = sl.color;
          ctx.shadowColor = sl.color;
          ctx.shadowBlur = 12;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 4.5 * alpha;
          ctx.lineCap = 'round';
          const baseAng = sl.dir < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
          const sweep = 0.75 + sl.t * 0.65;
          ctx.beginPath();
          ctx.arc(0, 0, sl.radius * (0.85 + sl.t * 0.25), baseAng - sweep, baseAng + sweep);
          ctx.stroke();
          ctx.restore();
        }

        // 9. Piercing Lane Lasers & Ultimate Beams (with camera shake!)
        const nextBeams: CanvasBeamFx[] = [];
        for (const b of beamsRef.current) {
          if (b.t === 0) {
            cameraShake = Math.max(cameraShake, b.kind === 'ult' ? 11 : 6.5);
          }
          b.t += dtMs / b.duration;
          const t = Math.min(1, b.t);
          const lx = (b.lane === 'left' ? 0.26 : 0.74) * w;
          const alpha = 1 - t * 0.85;
          ctx.save();
          ctx.strokeStyle =
            b.kind === 'laser' || b.kind === 'ult'
              ? `rgba(250, 204, 21, ${alpha})`
              : `rgba(56, 189, 248, ${alpha})`;
          ctx.shadowColor = b.kind === 'laser' || b.kind === 'ult' ? '#f59e0b' : '#2563eb';
          ctx.shadowBlur = 28;
          ctx.lineWidth = (b.kind === 'ult' ? 26 : b.kind === 'laser' ? 18 : 12) * alpha;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(lx, h * 0.74);
          ctx.lineTo(lx, h * 0.24);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
          ctx.lineWidth = 5 * alpha;
          ctx.beginPath();
          ctx.moveTo(lx, h * 0.74);
          ctx.lineTo(lx, h * 0.24);
          ctx.stroke();
          ctx.restore();
          if (b.t < 1) nextBeams.push(b);
        }
        beamsRef.current = nextBeams;

        // 10. Expanding Impact Shockwaves
        const nextBursts: CanvasBurstFx[] = [];
        for (const br of burstsRef.current) {
          if (br.t === 0) {
            const bx = (br.xPct / 100) * w;
            const by = (br.yPct / 100) * h;
            spawnBurstParticles(bx, by, 10, [br.color, '#ffffff', '#fef08a'], 45, 135, 120, 'spark');
          }
          br.t += dtMs / br.duration;
          const t = Math.min(1, br.t);
          const bx = (br.xPct / 100) * w;
          const by = (br.yPct / 100) * h;
          ctx.save();
          ctx.strokeStyle = br.color;
          ctx.shadowColor = br.color;
          ctx.shadowBlur = 12;
          ctx.globalAlpha = 1 - t;
          ctx.lineWidth = 4.5 * (1 - t * 0.65);
          ctx.beginPath();
          ctx.arc(bx, by, 10 + t * 56, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          if (br.t < 1) nextBursts.push(br);
        }
        burstsRef.current = nextBursts;

        // 11. Physics Particle Engine (sparks, dust puffs, explosions)
        for (let i = particles.length - 1; i >= 0; i -= 1) {
          const p = particles[i];
          p.life += dt;
          if (p.life >= p.maxLife) {
            particles.splice(i, 1);
            continue;
          }
          const prog = p.life / p.maxLife;
          p.vy += p.gravity * dt;
          p.vx *= Math.pow(0.28, dt);
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - prog);
          ctx.fillStyle = p.color;
          if (p.shape === 'smoke') {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * (0.7 + prog * 0.8), 0, Math.PI * 2);
            ctx.fill();
          } else {
            const s = p.size * (1 - prog * 0.55);
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 6;
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(0.8, s), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // 12. Subtle Drifting Sunlight Motes (atmospheric polish!)
        ctx.save();
        for (const m of motes) {
          const mx = ((m.x + now * 0.000012 * (1 + m.phase * 0.1)) % 1) * w;
          const my = ((m.y - now * 0.000015 * m.speed * 40 + 10) % 1) * h;
          const alpha = 0.16 + Math.sin(now * 0.002 + m.phase) * 0.12;
          ctx.fillStyle = `rgba(254, 249, 195, ${alpha})`;
          ctx.beginPath();
          ctx.arc(mx, my, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [simRef, selectedLaneRef, beamsRef, burstsRef]);

  return (
    <canvas
      ref={canvasRef}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / rect.width;
        onSelectLane(relX < 0.5 ? 'left' : 'right');
      }}
      className="h-full w-full cursor-pointer touch-manipulation"
    />
  );
};
