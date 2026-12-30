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

    const drawTower = (
      t: TowerState,
      side: 'enemy' | 'player',
      w: number,
      h: number,
    ) => {
      const isKing = t.slot === 'king';
      const xPct = isKing ? 50 : t.slot === 'left' ? 25 : 75;
      const yPct =
        side === 'enemy' ? (isKing ? 14 : 27) : isKing ? 88.5 : 74.5;
      const cx = (xPct / 100) * w;
      const cy = (yPct / 100) * h;
      const size = Math.min(w, h) * (isKing ? 0.19 : 0.155);

      if (t.hp <= 0) {
        // Smoking rubble pad
        ctx.save();
        ctx.fillStyle = 'rgba(30, 24, 20, 0.65)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + size * 0.15, size * 0.48, size * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(120, 100, 80, 0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
        return;
      }

      // Soft 2.5D isometric cast shadow
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 15, 0.42)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + size * 0.4, size * 0.46, size * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Draw illustrated 2.5D castle tower sprite
      const sprite = getLoadedImage(side === 'enemy' ? './art/tower_red.webp' : './art/tower_blue.webp');
      if (sprite) {
        const aspect = sprite.naturalWidth / Math.max(1, sprite.naturalHeight);
        const drawH = size * 1.15;
        const drawW = drawH * aspect;
        if (t.hitFlash > 0.05) {
          ctx.filter = `brightness(${1 + t.hitFlash * 1.3})`;
        }
        ctx.drawImage(sprite, cx - drawW / 2, cy - drawH * 0.56, drawW, drawH);
        ctx.filter = 'none';
      } else {
        ctx.fillStyle = side === 'enemy' ? '#dc2626' : '#2563eb';
        drawRoundedRect(ctx, cx - size * 0.35, cy - size * 0.35, size * 0.7, size * 0.7, 10);
        ctx.fill();
      }

      // Emerald shield aura ring if shielded
      if (t.shield > 0) {
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(cx, cy + size * 0.12, size * 0.52, size * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Crisp floating Clash Royale HP Bar
      const barW = Math.max(52, size * 0.82);
      const barH = 8;
      const barX = cx - barW / 2;
      const barY = side === 'enemy' ? cy - size * 0.66 : cy + size * 0.45;
      const pct = Math.max(0, Math.min(1, t.hp / Math.max(1, t.maxHp)));

      ctx.fillStyle = '#1a1008';
      drawRoundedRect(ctx, barX - 1.5, barY - 1.5, barW + 3, barH + 3, 5);
      ctx.fill();

      const grad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
      if (side === 'enemy') {
        grad.addColorStop(0, '#dc2626');
        grad.addColorStop(1, '#f97316');
      } else {
        grad.addColorStop(0, '#16a34a');
        grad.addColorStop(1, '#4ade80');
      }
      ctx.fillStyle = grad;
      drawRoundedRect(ctx, barX, barY, Math.max(3, barW * pct), barH, 4);
      ctx.fill();

      // Numeric HP label
      ctx.font = '800 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#1a1008';
      const hpText = t.shield > 0 ? `${t.hp} (+${t.shield})` : `${t.hp}`;
      ctx.strokeText(hpText, cx, barY + barH + 10);
      ctx.fillStyle = t.shield > 0 ? '#86efac' : '#fff8dc';
      ctx.fillText(hpText, cx, barY + barH + 10);

      ctx.restore();
    };

    const render = (now: number) => {
      const dt = Math.min(48, now - lastNow);
      lastNow = now;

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

        // 1. Full-Bleed 2.5D Top-Down Clash Royale Arena Map (object-fit: cover)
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

        // 2. Subtle Golden Highlight on Selected Target Bridge Lane
        const laneCenterX = pickedLane === 'left' ? w * 0.25 : w * 0.75;
        const pulse = 0.14 + Math.sin(now * 0.006) * 0.05;
        ctx.save();
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.55 + pulse})`;
        ctx.fillStyle = `rgba(253, 224, 71, ${pulse * 0.65})`;
        ctx.lineWidth = 2.5;
        drawRoundedRect(ctx, laneCenterX - w * 0.16, h * 0.19, w * 0.32, h * 0.62, 18);
        ctx.fill();
        ctx.stroke();

        // Small crisp "◀ SPUR" / "SPUR ▶" bridge marker right below river (never overlaps towers!)
        const pillW = 62;
        const pillH = 16;
        const pillX = laneCenterX - pillW / 2;
        const pillY = h * 0.545;
        ctx.fillStyle = 'rgba(30, 18, 10, 0.85)';
        drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 8);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.font = '800 9px "JetBrains Mono", monospace';
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.fillText(pickedLane === 'left' ? '◀ SPUR' : 'SPUR ▶', laneCenterX, pillY + 11);
        ctx.restore();

        // 3. Draw Enemy Towers (Top)
        (['king', 'left', 'right'] as TowerSlot[]).forEach((s) =>
          drawTower(sim.enemyTowers[s], 'enemy', w, h),
        );

        // 4. Draw Marching 2.5D Troops sorted by Y (proper isometric overlap!)
        const sortedUnits = [...sim.units].sort((a, b) => a.y - b.y);
        for (const u of sortedUnits) {
          const ux = (u.lane === 'left' ? 0.25 : 0.75) * w;
          const uy = (u.y / 100) * h;
          const isFlying = u.artPath.includes('dragon') || u.artPath.includes('phoenix');
          const baseSize = Math.min(w, h) * (u.counterClass === 'tank' ? 0.14 : 0.12);

          // Walking bounce + attack lunge!
          const bounce = isFlying
            ? Math.sin(now * 0.009 + u.id) * 5 + 8
            : Math.abs(Math.sin(u.walkPhase)) * 5.5;
          const tilt = isFlying ? Math.sin(now * 0.006 + u.id) * 0.06 : Math.sin(u.walkPhase) * 0.09;
          const lungeY = (u.side === 'player' ? -1 : 1) * u.attackAnim * 10;

          ctx.save();
          // Ground shadow (smaller when flying high!)
          ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
          ctx.beginPath();
          ctx.ellipse(
            ux,
            uy + baseSize * 0.28,
            baseSize * (isFlying ? 0.3 : 0.42),
            baseSize * (isFlying ? 0.12 : 0.17),
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();

          // Team ring on the ground
          ctx.strokeStyle =
            u.side === 'enemy'
              ? '#ef4444'
              : u.isPartner
                ? '#2dd4bf'
                : u.isSuper
                  ? '#facc15'
                  : '#38bdf8';
          ctx.lineWidth = u.isSuper ? 3 : 2;
          ctx.beginPath();
          ctx.ellipse(ux, uy + baseSize * 0.25, baseSize * 0.44, baseSize * 0.18, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Animated 2.5D illustrated troop sprite
          const sprite = getLoadedImage(u.artPath);
          ctx.translate(ux, uy - bounce + lungeY);
          ctx.rotate(tilt);
          if (sprite) {
            const asp = sprite.naturalWidth / Math.max(1, sprite.naturalHeight);
            const dh = baseSize * 1.12;
            const dw = dh * asp;
            if (u.isSuper) {
              ctx.shadowColor = '#facc15';
              ctx.shadowBlur = 14;
            }
            ctx.drawImage(sprite, -dw / 2, -dh * 0.68, dw, dh);
            ctx.shadowBlur = 0;
          } else {
            ctx.fillStyle = u.side === 'player' ? '#2563eb' : '#dc2626';
            ctx.beginPath();
            ctx.arc(0, -10, 14, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // Unit HP Bar + tiny Counter Icon right above troop
          const hpBarW = 36;
          const hpBarH = 5;
          const bx = ux - hpBarW / 2;
          const by = uy - bounce - baseSize * 0.85;
          const pct = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));

          ctx.save();
          ctx.fillStyle = '#140c06';
          drawRoundedRect(ctx, bx - 1, by - 1, hpBarW + 2, hpBarH + 2, 3);
          ctx.fill();
          ctx.fillStyle =
            u.side === 'enemy' ? '#ef4444' : u.isPartner ? '#2dd4bf' : '#4ade80';
          drawRoundedRect(ctx, bx, by, Math.max(2, hpBarW * pct), hpBarH, 2.5);
          ctx.fill();

          // Tiny Counter Class tag (so player immediately sees 🛡️ TANK / 🗡️ BRECH / 🔥 FLÄCH!)
          const cInfo = COUNTER_INFO[u.counterClass];
          ctx.font = '700 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(cInfo.emoji, bx - 7, by + 5.5);
          ctx.restore();
        }

        // 5. Draw Player Towers (Bottom, in front of units at lower Y)
        (['left', 'right', 'king'] as TowerSlot[]).forEach((s) =>
          drawTower(sim.playerTowers[s], 'player', w, h),
        );

        // 6. Flying Tower Arrows & Spell Projectiles
        for (const p of sim.projectiles) {
          const px = ((p.fromX + (p.toX - p.fromX) * p.progress) / 100) * w;
          const arc = Math.sin(p.progress * Math.PI) * 26;
          const py = ((p.fromY + (p.toY - p.fromY) * p.progress) / 100) * h - arc;
          ctx.save();
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(px, py, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(px, py, p.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 7. Piercing Lane Lasers & Spell Beams
        const nextBeams: CanvasBeamFx[] = [];
        for (const b of beamsRef.current) {
          b.t += dt / b.duration;
          const t = Math.min(1, b.t);
          const lx = (b.lane === 'left' ? 0.25 : 0.75) * w;
          const alpha = 1 - t * 0.85;
          ctx.save();
          ctx.strokeStyle =
            b.kind === 'laser' || b.kind === 'ult'
              ? `rgba(250, 204, 21, ${alpha})`
              : `rgba(56, 189, 248, ${alpha})`;
          ctx.shadowColor = b.kind === 'laser' || b.kind === 'ult' ? '#f59e0b' : '#2563eb';
          ctx.shadowBlur = 24;
          ctx.lineWidth = (b.kind === 'ult' ? 22 : b.kind === 'laser' ? 16 : 10) * alpha;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(lx, h * 0.75);
          ctx.lineTo(lx, h * 0.24);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
          ctx.lineWidth = 4 * alpha;
          ctx.beginPath();
          ctx.moveTo(lx, h * 0.75);
          ctx.lineTo(lx, h * 0.24);
          ctx.stroke();
          ctx.restore();
          if (b.t < 1) nextBeams.push(b);
        }
        beamsRef.current = nextBeams;

        // 8. Expanding Impact Shockwaves
        const nextBursts: CanvasBurstFx[] = [];
        for (const br of burstsRef.current) {
          br.t += dt / br.duration;
          const t = Math.min(1, br.t);
          const bx = (br.xPct / 100) * w;
          const by = (br.yPct / 100) * h;
          ctx.save();
          ctx.strokeStyle = br.color;
          ctx.globalAlpha = 1 - t;
          ctx.lineWidth = 4 * (1 - t * 0.6);
          ctx.beginPath();
          ctx.arc(bx, by, 10 + t * 52, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          if (br.t < 1) nextBursts.push(br);
        }
        burstsRef.current = nextBursts;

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
