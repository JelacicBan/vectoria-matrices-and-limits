import React, { useEffect, useRef } from 'react';
import { COUNTER_INFO } from '../game/clashDeck';
import {
  getTowerPosition,
  type LaneSide,
  type LaneSimState,
  type TowerSlot,
  type TowerState,
} from '../game/laneEngine';
import { drawArticulatedTroop, preloadTroopSprites } from './troopRenderer';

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
  shape: 'circle' | 'spark' | 'smoke' | 'elixir';
}

interface SlashArc {
  x: number;
  y: number;
  angle: number;
  color: string;
  t: number;
  radius: number;
}

const PRELOAD_PATHS = [
  './art/arena_topdown.jpg',
  './art/tower_blue.webp',
  './art/tower_red.webp',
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
    preloadTroopSprites();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastNow = performance.now();

    // Rich 60 FPS particle, slash, spawn, death-elixir & camera-shake state
    const particles: Particle[] = [];
    const slashes: SlashArc[] = [];
    const unitSpawnTime = new Map<number, number>();
    const unitLastPos = new Map<number, { x: number; y: number }>();
    const unitPrevAttack = new Map<number, number>();
    const towerPrevHp = new Map<string, number>();
    let cameraShake = 0;
    let dustTick = 0;

    const motes = Array.from({ length: 12 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      speed: 0.008 + (i % 4) * 0.004,
      phase: i * 1.1,
      r: 1.4 + (i % 3) * 0.7,
    }));

    const spawnBurst = (
      x: number,
      y: number,
      count: number,
      colors: string[],
      speedMin: number,
      speedMax: number,
      gravity = 150,
      shape: Particle['shape'] = 'spark',
    ) => {
      for (let i = 0; i < count; i += 1) {
        if (particles.length > 260) particles.shift();
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - (gravity > 0 ? 32 : 12),
          size: shape === 'smoke' ? 8 + Math.random() * 8 : shape === 'elixir' ? 4 + Math.random() * 4 : 2.5 + Math.random() * 3.5,
          color: colors[i % colors.length],
          life: 0,
          maxLife: shape === 'smoke' || shape === 'elixir' ? 0.65 + Math.random() * 0.35 : 0.32 + Math.random() * 0.25,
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
      const pos = getTowerPosition(t.slot, side);
      const cx = (pos.x / 100) * w;
      const cy = (pos.y / 100) * h;
      const size = Math.min(w, h) * (isKing ? 0.195 : 0.16);

      const key = `${side}_${t.slot}`;
      const prev = towerPrevHp.get(key);
      if (prev !== undefined && t.hp < prev) {
        if (t.hp <= 0 && prev > 0) {
          cameraShake = Math.max(cameraShake, 12);
          spawnBurst(cx, cy, 26, ['#facc15', '#fb923c', '#ef4444', '#e2e8f0'], 65, 220, 260, 'spark');
          spawnBurst(cx, cy, 12, ['rgba(71,85,105,0.75)', 'rgba(148,163,184,0.6)'], 20, 75, -45, 'smoke');
        } else {
          cameraShake = Math.max(cameraShake, 3);
          spawnBurst(cx, cy - size * 0.1, 6, ['#fef08a', '#fb923c', '#ffffff'], 45, 115, 150, 'spark');
        }
      }
      towerPrevHp.set(key, t.hp);

      if (t.hp <= 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + size * 0.14, size * 0.44, size * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (Math.random() < 0.08) {
          spawnBurst(cx + (Math.random() - 0.5) * 14, cy, 1, ['rgba(100,116,139,0.45)'], 4, 14, -32, 'smoke');
        }
        ctx.restore();
        return;
      }

      const recoil = t.hitFlash > 0.05 ? Math.sin(now * 0.09) * 3 * t.hitFlash : 0;

      ctx.save();
      ctx.fillStyle = 'rgba(10, 18, 14, 0.44)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + size * 0.37, size * 0.46, size * 0.19, 0, 0, Math.PI * 2);
      ctx.fill();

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

      // Subtle glowing crystal pulse on top of tower!
      const crystalPulse = 0.45 + Math.sin(now * 0.006 + (side === 'enemy' ? 2 : 0)) * 0.3;
      ctx.fillStyle = side === 'enemy' ? `rgba(251, 113, 133, ${crystalPulse})` : `rgba(125, 211, 252, ${crystalPulse})`;
      ctx.beginPath();
      ctx.arc(0, -size * 0.46, 6 + crystalPulse * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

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

      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      drawRoundedRect(ctx, barX + 1, barY + 1, Math.max(2, barW * pct - 2), 2.5, 2);
      ctx.fill();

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
        const unitScale = Math.max(0.85, Math.min(1.25, w / 370));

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

        // 2. Animated Shimmering River Water Ripples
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

        // 3. Clean Animated Golden Bridge Target Indicator
        const bridgeX = pickedLane === 'left' ? w * 0.26 : w * 0.74;
        const bridgeY = h * 0.505;
        const bob = Math.sin(now * 0.0075) * 4;
        ctx.save();
        const bGlow = ctx.createRadialGradient(bridgeX, bridgeY, 4, bridgeX, bridgeY, 38);
        bGlow.addColorStop(0, 'rgba(253, 224, 71, 0.44)');
        bGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = bGlow;
        ctx.beginPath();
        ctx.arc(bridgeX, bridgeY, 38, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(bridgeX, bridgeY + 13 + bob);
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(9, 2);
        ctx.lineTo(3.5, 2);
        ctx.lineTo(3.5, 7);
        ctx.lineTo(-3.5, 7);
        ctx.lineTo(-3.5, 2);
        ctx.lineTo(-9, 2);
        ctx.closePath();
        ctx.stroke();
        ctx.fill();
        ctx.restore();

        // 4. Draw Enemy Towers
        (['king', 'left', 'right'] as TowerSlot[]).forEach((s) =>
          drawTower(sim.enemyTowers[s], 'enemy', w, h, now),
        );

        // 5. Draw Articulated 60 FPS Troops sorted cleanly by Y!
        const activeIds = new Set<number>();
        const sortedUnits = [...sim.units].sort((a, b) => a.y - b.y);
        for (const u of sortedUnits) {
          activeIds.add(u.id);
          const ux = (u.x / 100) * w;
          const uy = (u.y / 100) * h;
          unitLastPos.set(u.id, { x: ux, y: uy });

          let spawnAt = unitSpawnTime.get(u.id);
          if (spawnAt === undefined) {
            spawnAt = now;
            unitSpawnTime.set(u.id, spawnAt);
            spawnBurst(
              ux,
              uy + 6,
              12,
              u.side === 'enemy' ? ['#f87171', '#fb923c', '#fef08a'] : ['#38bdf8', '#fef08a', '#ffffff'],
              35,
              110,
              90,
              'spark',
            );
          }
          const spawnAgeSec = Math.max(0, (now - spawnAt) / 1000);

          // Melee slash arc right at weapon strike moment!
          const prevAtk = unitPrevAttack.get(u.id) ?? 0;
          if (!u.isRanged && u.attackAnim > 0.65 && prevAtk <= 0.65) {
            const aimAngle = Math.atan2(u.facingY, u.facingX);
            slashes.push({
              x: ux + u.facingX * 16 * unitScale,
              y: uy + u.facingY * 16 * unitScale,
              angle: aimAngle,
              color: u.isSuper ? '#fde047' : u.side === 'enemy' ? '#fb7185' : '#7dd3fc',
              t: 0,
              radius: (u.archetype.includes('golem') ? 26 : 19) * unitScale,
            });
            spawnBurst(
              ux + u.facingX * 16 * unitScale,
              uy + u.facingY * 16 * unitScale,
              7,
              u.isSuper ? ['#fef08a', '#f59e0b', '#ffffff'] : ['#ffffff', '#38bdf8', '#fde047'],
              40,
              115,
              120,
              'spark',
            );
          }
          unitPrevAttack.set(u.id, u.attackAnim);

          // Subtle walking dust or flying embers
          if (dustTick > 0.16 && Math.hypot(u.vx, u.vy) > 2) {
            if (u.isFlying) {
              particles.push({
                x: ux + (Math.random() - 0.5) * 10,
                y: uy - 8,
                vx: -u.facingX * 15,
                vy: -u.facingY * 15,
                size: 3,
                color: u.archetype === 'phoenix' ? '#fb923c' : '#38bdf8',
                life: 0,
                maxLife: 0.36,
                gravity: -15,
                shape: 'circle',
              });
            } else if (Math.random() < 0.35) {
              particles.push({
                x: ux + (Math.random() - 0.5) * 10,
                y: uy + 8 * unitScale,
                vx: -u.facingX * 14 + (Math.random() - 0.5) * 10,
                vy: -u.facingY * 10,
                size: u.archetype.includes('golem') ? 6 : 4,
                color: 'rgba(235, 224, 195, 0.55)',
                life: 0,
                maxLife: 0.32,
                gravity: -8,
                shape: 'smoke',
              });
            }
          }

          // Render our articulated 60 FPS animated character!
          drawArticulatedTroop(ctx, u, ux, uy, unitScale, now, spawnAgeSec);

          // Sleek Mini HP Bar + Counter Emoji cleanly above troop head
          const hpBarW = u.archetype.includes('golem') ? 42 : 34;
          const hpBarH = 5;
          const headOffset = (u.isFlying ? 58 : u.archetype.includes('golem') ? 54 : 48) * unitScale;
          const bx = ux - hpBarW / 2;
          const by = uy - headOffset;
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
          ctx.font = '700 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(cInfo.emoji, bx - 7, by + 5.5);
          ctx.restore();
        }
        if (dustTick > 0.16) dustTick = 0;

        // Signature Clash Royale Elixir Mist Pop whenever any troop dies!
        for (const id of Array.from(unitSpawnTime.keys())) {
          if (!activeIds.has(id)) {
            const last = unitLastPos.get(id);
            if (last) {
              spawnBurst(last.x, last.y - 6, 10, ['#e879f9', '#c084fc', '#f5d0fe'], 25, 85, -55, 'elixir');
            }
            unitSpawnTime.delete(id);
            unitLastPos.delete(id);
            unitPrevAttack.delete(id);
          }
        }

        // 6. Draw Player Towers (in front of lower-Y units)
        (['left', 'right', 'king'] as TowerSlot[]).forEach((s) =>
          drawTower(sim.playerTowers[s], 'player', w, h, now),
        );

        // 7. Glowing Comet Projectiles (from Towers & Ranged Troops!)
        for (const p of sim.projectiles) {
          const calcPos = (prog: number) => ({
            x: ((p.fromX + (p.toX - p.fromX) * prog) / 100) * w,
            y: ((p.fromY + (p.toY - p.fromY) * prog) / 100) * h - Math.sin(prog * Math.PI) * 30,
          });
          const head = calcPos(p.progress);
          const tail = calcPos(Math.max(0, p.progress - 0.2));

          ctx.save();
          const trailGrad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
          trailGrad.addColorStop(0, 'rgba(255,255,255,0)');
          trailGrad.addColorStop(1, p.color);
          ctx.strokeStyle = trailGrad;
          ctx.lineWidth = p.size * 1.45;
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
          ctx.arc(head.x, head.y, p.size * 0.48, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 8. Directional Crescent Weapon Slash Arcs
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
          const sweep = 0.72 + sl.t * 0.65;
          ctx.beginPath();
          ctx.arc(0, 0, sl.radius * (0.85 + sl.t * 0.25), sl.angle - sweep, sl.angle + sweep);
          ctx.stroke();
          ctx.restore();
        }

        // 9. Piercing Lane Lasers & Ultimate Beams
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
            spawnBurst(bx, by, 10, [br.color, '#ffffff', '#fef08a'], 45, 135, 120, 'spark');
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

        // 11. Physics Particle Engine (sparks, dust, smoke, death elixir!)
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
            ctx.arc(p.x, p.y, p.size * (0.7 + prog * 0.85), 0, Math.PI * 2);
            ctx.fill();
          } else if (p.shape === 'elixir') {
            ctx.shadowColor = '#d946ef';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * (1.1 - prog * 0.5), 0, Math.PI * 2);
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

        // 12. Subtle Drifting Sunlight Motes
        ctx.save();
        for (const m of motes) {
          const mx = ((m.x + now * 0.000012 * (1 + m.phase * 0.1)) % 1) * w;
          const my = ((m.y - now * 0.000015 * m.speed * 40 + 10) % 1) * h;
          const alpha = 0.15 + Math.sin(now * 0.002 + m.phase) * 0.11;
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
