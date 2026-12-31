import React, { useEffect, useRef } from 'react';
import {
  LANE_X,
  WORLD_H,
  WORLD_W,
  getActiveBossIntent,
  stepMedievalWorld,
  type ArenaUnit,
  type LaneId,
  type MedievalArenaWorld,
  type UnitKind,
} from '../game/medievalArena';
import { spriteLoader, type SpriteAnimName, type SpriteUnitKey } from '../game/spriteLoader';

interface MedievalCanvasProps {
  worldRef: React.MutableRefObject<MedievalArenaWorld>;
  slowMo: boolean;
  highlightLanes: boolean;
  dragLane?: LaneId | null;
  onSelectLane: (lane: LaneId) => void;
  onHudSync: (snap: {
    mana: number;
    playerHp: number;
    playerMaxHp: number;
    playerShield: number;
    enemyHp: number;
    enemyMaxHp: number;
    bossIndex: number;
    intentLabel: string;
    intentProgress: number;
    furyActive: boolean;
    winner: 'player' | 'enemy' | null;
  }) => void;
  onAudioEvent?: (ev: 'slash' | 'heavy' | 'castle') => void;
}

function mapUnitKindToSpriteKey(kind: UnitKind): SpriteUnitKey {
  switch (kind) {
    case 'ritter':
      return 'knight';
    case 'bogenschuetze':
      return 'archer';
    case 'feuermagier':
      return 'mage';
    case 'golem':
      return 'golem';
    case 'ork':
      return 'orc';
    case 'dunkelritter':
      return 'darkknight';
    default:
      return 'skeleton';
  }
}

function drawArenaBackground(
  ctx: CanvasRenderingContext2D,
  world: MedievalArenaWorld,
  highlightLanes: boolean,
  dragLane: LaneId | null,
) {
  const bgImg = spriteLoader.getReadyImage('arena_bg');
  if (bgImg) {
    // Aspect-fill draw of /assets/arena_bg.png
    const scale = Math.max(WORLD_W / bgImg.naturalWidth, WORLD_H / bgImg.naturalHeight);
    const dw = bgImg.naturalWidth * scale;
    const dh = bgImg.naturalHeight * scale;
    const dx = (WORLD_W - dw) / 2;
    const dy = (WORLD_H - dh) / 2;
    ctx.drawImage(bgImg, dx, dy, dw, dh);
  } else {
    // Clean dark-courtyard fallback while arena_bg.png finishes loading
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    grad.addColorStop(0, '#2B2825');
    grad.addColorStop(0.5, '#3A4A35');
    grad.addColorStop(1, '#262320');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  // Subtle castle hit-flash tint at top or bottom battlements
  if (world.enemyCastleFlash > 0) {
    ctx.fillStyle = `rgba(255, 196, 80, ${Math.min(0.45, world.enemyCastleFlash * 2.2)})`;
    ctx.fillRect(0, 0, WORLD_W, 64);
  }
  if (world.playerCastleFlash > 0) {
    ctx.fillStyle = `rgba(210, 42, 42, ${Math.min(0.45, world.playerCastleFlash * 2.2)})`;
    ctx.fillRect(0, WORLD_H - 64, WORLD_W, 64);
  }

  // Interactive lane deployment highlights when selecting or dragging a card
  if (highlightLanes || dragLane !== null) {
    const pulse = 0.2 + 0.1 * Math.sin(world.elapsed * 7);
    for (let i = 0; i < 2; i += 1) {
      const isHovered = dragLane === i;
      const lx = LANE_X[i];
      const boxW = 108;
      const left = lx - boxW / 2;
      ctx.fillStyle = isHovered
        ? 'rgba(245, 196, 78, 0.44)'
        : `rgba(224, 185, 95, ${pulse})`;
      ctx.fillRect(left, 224, boxW, 152);
      ctx.strokeStyle = isHovered ? '#FFF3B0' : '#F5C44E';
      ctx.lineWidth = isHovered ? 3 : 2;
      ctx.strokeRect(left + 1, 225, boxW - 2, 150);

      ctx.fillStyle = isHovered ? '#9E7526' : '#14110E';
      ctx.fillRect(lx - 36, 286, 72, 22);
      ctx.strokeStyle = '#E0B95F';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lx - 36, 286, 72, 22);

      ctx.fillStyle = isHovered ? '#14100B' : '#FAF3E6';
      ctx.font = 'bold 11px Cinzel, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(i === 0 ? 'LINKS' : 'RECHTS', lx, 297);
    }
  }
}

function drawSpriteUnit(ctx: CanvasRenderingContext2D, u: ArenaUnit, furyActive: boolean) {
  const spriteKey = mapUnitKindToSpriteKey(u.kind);
  let anim: SpriteAnimName = 'walk';
  let animTime = u.animTime;

  if (u.deadTimer > 0) {
    anim = 'die';
    animTime = Math.max(0, 0.45 - u.deadTimer);
  } else if (u.swingTimer > 0) {
    anim = 'attack';
    animTime = Math.max(0, 0.24 - u.swingTimer);
  }

  const drawSize =
    u.kind === 'golem'
      ? 62
      : u.kind === 'dunkelritter'
        ? 56
        : u.kind === 'ork'
          ? 50
          : 46;

  spriteLoader.drawSpriteFrame(
    ctx,
    spriteKey,
    anim,
    animTime,
    u.x,
    u.y + u.knockbackY,
    drawSize,
    {
      hitFlash: u.hitFlashTimer > 0,
      frosted: u.slowTimer > 0,
      fury: u.team === 'player' && furyActive,
      team: u.team,
    },
  );

  // Crisp overhead HP bar for every living unit
  if (u.deadTimer === 0) {
    const bw = u.kind === 'golem' ? 36 : 28;
    const bx = u.x - bw / 2;
    const by = u.y + u.knockbackY - drawSize * 0.54;
    ctx.fillStyle = '#0E0D0C';
    ctx.fillRect(bx, by, bw, 5);
    ctx.fillStyle = u.team === 'player' ? '#48C774' : '#D93838';
    ctx.fillRect(bx + 1, by + 1, (bw - 2) * Math.max(0, u.hp / Math.max(1, u.maxHp)), 3);
  }
}

export const MedievalCanvas: React.FC<MedievalCanvasProps> = ({
  worldRef,
  slowMo,
  highlightLanes,
  dragLane = null,
  onSelectLane,
  onHudSync,
  onAudioEvent,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const slowMoRef = useRef(slowMo);
  const highlightRef = useRef(highlightLanes);
  const dragLaneRef = useRef<LaneId | null>(dragLane);
  const onHudSyncRef = useRef(onHudSync);
  const onAudioEventRef = useRef(onAudioEvent);

  slowMoRef.current = slowMo;
  highlightRef.current = highlightLanes;
  dragLaneRef.current = dragLane;
  onHudSyncRef.current = onHudSync;
  onAudioEventRef.current = onAudioEvent;

  useEffect(() => {
    spriteLoader.preloadAll();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    const renderLoop = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const world = worldRef.current;
      const timeScale = slowMoRef.current ? 0.0 : 1.0;
      const ev = stepMedievalWorld(world, rawDt, timeScale);

      if (ev.hadCastleHit) onAudioEventRef.current?.('castle');
      else if (ev.hadHeavyHit) onAudioEventRef.current?.('heavy');
      else if (ev.hadSlash) onAudioEventRef.current?.('slash');

      hudTimer += rawDt;
      if (hudTimer >= 0.08 || world.winner) {
        hudTimer = 0;
        const activeIntent = getActiveBossIntent(world);
        const intentProgress = world.isLivePvp
          ? 0
          : Math.max(0, Math.min(1, 1 - world.intentTimer / Math.max(0.1, world.intentDuration)));
        onHudSyncRef.current({
          mana: world.mana,
          playerHp: world.playerCastleHp,
          playerMaxHp: world.playerCastleMaxHp,
          playerShield: world.playerShield,
          enemyHp: world.enemyCastleHp,
          enemyMaxHp: world.enemyCastleMaxHp,
          bossIndex: world.bossIndex,
          intentLabel: world.isLivePvp ? 'Live 1v1 · Gegner-Züge' : activeIntent.label,
          intentProgress,
          furyActive: world.furyTimer > 0,
          winner: world.winner,
        });
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = WORLD_W * dpr;
      const targetH = WORLD_H * dpr;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      if (world.shakeTime > 0) {
        const sx = (Math.random() - 0.5) * 2 * world.shakeMagnitude;
        const sy = (Math.random() - 0.5) * 2 * world.shakeMagnitude;
        ctx.translate(sx, sy);
      }

      // 1. Static Painted Medieval Courtyard / Bridge Background
      drawArenaBackground(ctx, world, highlightRef.current, dragLaneRef.current);

      // 2. Sprite-Sheet Units sorted by Y for natural depth
      const sortedUnits = [...world.units].sort((a, b) => a.y - b.y);
      for (const u of sortedUnits) {
        drawSpriteUnit(ctx, u, world.furyTimer > 0);
      }

      // 3. Flying Projectiles (Arrows, Fireballs, Meteors)
      for (const p of world.projectiles) {
        if (p.kind === 'arrow') {
          const angle = Math.atan2(p.targetY - p.y, p.targetX - p.x);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(angle);
          ctx.strokeStyle = '#F5E7C4';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-9, 0);
          ctx.lineTo(9, 0);
          ctx.stroke();
          ctx.fillStyle = '#E0B95F';
          ctx.beginPath();
          ctx.moveTo(11, 0);
          ctx.lineTo(5, -3);
          ctx.lineTo(5, 3);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillStyle = 'rgba(255, 115, 20, 0.38)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.kind === 'meteor' ? 13 : 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FF6A1A';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.kind === 'meteor' ? 7 : 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFF0A8';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Slash Arcs & Spell Shockwaves
      for (const s of world.slashes) {
        const alpha = Math.max(0, s.life / s.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * (1.25 - alpha * 0.35), -Math.PI * 0.8, Math.PI * 0.25);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Blood & Spark Particles
      for (const pt of world.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      ctx.globalAlpha = 1;

      // 6. Floating Damage Numbers (-18, -35 CRIT!)
      for (const ft of world.floatingTexts) {
        ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
        ctx.font = ft.large
          ? '900 14px Cinzel, Georgia, serif'
          : '800 12px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = '#0E0D0C';
        ctx.lineWidth = 3.5;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(rafId);
  }, [worldRef]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    const lane: LaneId = relX < 0.5 ? 0 : 1;
    onSelectLane(lane);
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handleCanvasPointer}
      className="h-full w-full cursor-pointer touch-none border-2 border-[#4A3F32] bg-[#262320] shadow-[3px_3px_0_#050404]"
    />
  );
};
