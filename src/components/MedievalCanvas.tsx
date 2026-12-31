import React, { useEffect, useRef } from 'react';
import {
  ENEMY_CASTLE_Y,
  LANE_X,
  PLAYER_CASTLE_Y,
  WORLD_H,
  WORLD_W,
  stepMedievalWorld,
  type ArenaUnit,
  type LaneId,
  type MedievalArenaWorld,
} from '../game/medievalArena';

interface MedievalCanvasProps {
  worldRef: React.MutableRefObject<MedievalArenaWorld>;
  slowMo: boolean;
  highlightLanes: boolean;
  onSelectLane: (lane: LaneId) => void;
  onHudSync: (snap: {
    mana: number;
    playerHp: number;
    playerMaxHp: number;
    enemyHp: number;
    enemyMaxHp: number;
    furyActive: boolean;
    winner: 'player' | 'enemy' | null;
  }) => void;
  onAudioEvent?: (ev: 'slash' | 'heavy' | 'castle') => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * Draws the warm dusk-daylight medieval courtyard, twin cobblestone roads,
 * shimmering river moat, wooden bridges, flickering torches, and both Castles.
 */
function drawBattlefield(
  ctx: CanvasRenderingContext2D,
  world: MedievalArenaWorld,
  highlightLanes: boolean,
) {
  const t = world.elapsed;

  // 1. Warm dusk-daylight grassy courtyard background
  const turfGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  turfGrad.addColorStop(0, '#364F31');
  turfGrad.addColorStop(0.5, '#46673D');
  turfGrad.addColorStop(1, '#395734');
  ctx.fillStyle = turfGrad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Grass tuft details
  ctx.fillStyle = 'rgba(25, 42, 22, 0.35)';
  for (let i = 0; i < 28; i += 1) {
    const gx = ((i * 67) % (WORLD_W - 24)) + 12;
    const gy = ((i * 53) % (WORLD_H - 90)) + 45;
    ctx.fillRect(gx, gy, 3, 2);
    ctx.fillRect(gx + 4, gy - 2, 2, 3);
  }

  // 2. Twin Cobblestone Lanes (Links & Rechts)
  for (const lx of LANE_X) {
    const laneW = 86;
    const left = lx - laneW / 2;
    ctx.fillStyle = '#5D564C';
    ctx.fillRect(left, ENEMY_CASTLE_Y, laneW, PLAYER_CASTLE_Y - ENEMY_CASTLE_Y);

    // Engraved stone edges
    ctx.fillStyle = '#3E3831';
    ctx.fillRect(left, ENEMY_CASTLE_Y, 4, PLAYER_CASTLE_Y - ENEMY_CASTLE_Y);
    ctx.fillRect(left + laneW - 4, ENEMY_CASTLE_Y, 4, PLAYER_CASTLE_Y - ENEMY_CASTLE_Y);

    // Staggered paving stones
    for (let y = ENEMY_CASTLE_Y + 8; y < PLAYER_CASTLE_Y - 8; y += 16) {
      const rowOffset = ((y / 16) | 0) % 2 === 0 ? 0 : 10;
      ctx.fillStyle = ((y / 16) | 0) % 2 === 0 ? '#72695D' : '#686055';
      ctx.fillRect(left + 8 + rowOffset, y, 28, 12);
      ctx.fillRect(left + 42 + (rowOffset ? -10 : 4), y, 30, 12);
    }

    // Highlight lane when a card is selected!
    if (highlightLanes) {
      const pulse = 0.22 + 0.12 * Math.sin(t * 7);
      ctx.fillStyle = `rgba(224, 185, 95, ${pulse})`;
      ctx.fillRect(left + 4, 218, laneW - 8, PLAYER_CASTLE_Y - 224);
      ctx.strokeStyle = '#E0B95F';
      ctx.lineWidth = 2;
      ctx.strokeRect(left + 5, 219, laneW - 10, PLAYER_CASTLE_Y - 226);

      ctx.fillStyle = '#FAF3E6';
      ctx.font = 'bold 11px Cinzel, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(lx < WORLD_W / 2 ? 'LINKS' : 'RECHTS', lx, 312);
    }
  }

  // 3. Central Medieval River Moat
  const moatY = 204;
  const moatH = 32;
  const waterGrad = ctx.createLinearGradient(0, moatY, 0, moatY + moatH);
  waterGrad.addColorStop(0, '#1D3C4E');
  waterGrad.addColorStop(0.5, '#2C5C75');
  waterGrad.addColorStop(1, '#1A3445');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, moatY, WORLD_W, moatH);

  // Stone riverbanks
  ctx.fillStyle = '#3B342D';
  ctx.fillRect(0, moatY - 3, WORLD_W, 4);
  ctx.fillRect(0, moatY + moatH - 1, WORLD_W, 4);

  // Animated water shimmer ripples
  ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
  for (let i = 0; i < 9; i += 1) {
    const rx = ((i * 52 + t * 22) % (WORLD_W + 40)) - 20;
    const ry = moatY + 7 + (i % 3) * 8;
    ctx.fillRect(rx, ry, 20, 2);
  }

  // 4. Twin Timber-and-Stone Bridges over the Moat
  for (const lx of LANE_X) {
    const bw = 78;
    const bx = lx - bw / 2;
    ctx.fillStyle = '#6E4B2B';
    ctx.fillRect(bx, moatY - 5, bw, moatH + 10);
    // Wooden planks
    ctx.fillStyle = '#855C36';
    for (let py = moatY - 2; py < moatY + moatH + 2; py += 7) {
      ctx.fillRect(bx + 4, py, bw - 8, 4);
    }
    // Stone bridge rails
    ctx.fillStyle = '#4A433B';
    ctx.fillRect(bx - 3, moatY - 6, 6, moatH + 12);
    ctx.fillRect(bx + bw - 3, moatY - 6, 6, moatH + 12);
  }

  // 5. Flickering Medieval Torches by the Bridges
  const torchPositions = [
    [54, moatY - 12],
    [164, moatY - 12],
    [226, moatY - 12],
    [336, moatY - 12],
  ];
  for (const [tx, ty] of torchPositions) {
    ctx.fillStyle = '#2B241E';
    ctx.fillRect(tx - 2, ty, 4, 12);
    const flicker = Math.sin(t * 16 + tx) * 1.8;
    // Warm torchlight glow
    ctx.fillStyle = 'rgba(255, 168, 45, 0.22)';
    ctx.beginPath();
    ctx.arc(tx, ty - 2, 11 + flicker, 0, Math.PI * 2);
    ctx.fill();
    // Flame core
    ctx.fillStyle = '#FF7B1C';
    ctx.beginPath();
    ctx.arc(tx, ty - 3, 4.2 + flicker * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFE082';
    ctx.beginPath();
    ctx.arc(tx, ty - 3, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. TOP ENEMY FORTRESS (Dark Granite & Crimson Banners)
  drawCastle(ctx, 'enemy', world.enemyCastleHp, world.enemyCastleMaxHp, world.enemyCastleFlash, t);

  // 7. BOTTOM PLAYER CASTLE (Sandstone & Gold/Blue Banners)
  drawCastle(ctx, 'player', world.playerCastleHp, world.playerCastleMaxHp, world.playerCastleFlash, t);
}

function drawCastle(
  ctx: CanvasRenderingContext2D,
  team: 'player' | 'enemy',
  hp: number,
  maxHp: number,
  flash: number,
  t: number,
) {
  const isEnemy = team === 'enemy';
  const yTop = isEnemy ? 6 : PLAYER_CASTLE_Y - 6;
  const wallH = 52;
  const wallX = 34;
  const wallW = WORLD_W - 68;

  // Main fortress stone body
  ctx.fillStyle = flash > 0 ? '#FFF6E0' : isEnemy ? '#3A3533' : '#595146';
  ctx.fillRect(wallX, yTop, wallW, wallH);
  ctx.strokeStyle = isEnemy ? '#1C1715' : '#2C261F';
  ctx.lineWidth = 2;
  ctx.strokeRect(wallX, yTop, wallW, wallH);

  // Crenellations / Battlements
  const crenY = isEnemy ? yTop + wallH - 7 : yTop - 6;
  ctx.fillStyle = isEnemy ? '#4E4743' : '#73685A';
  for (let cx = wallX + 4; cx < wallX + wallW - 14; cx += 22) {
    ctx.fillRect(cx, crenY, 14, 10);
  }

  // Central Iron Portcullis Gate
  const gateW = 46;
  const gateX = WORLD_W / 2 - gateW / 2;
  const gateY = isEnemy ? yTop + 14 : yTop + 10;
  ctx.fillStyle = '#181412';
  ctx.fillRect(gateX, gateY, gateW, 30);
  ctx.strokeStyle = '#8A6D3B';
  ctx.lineWidth = 2;
  ctx.strokeRect(gateX, gateY, gateW, 30);

  // Fluttering Medieval Banners
  const wave = Math.sin(t * 5 + (isEnemy ? 0 : 2)) * 2;
  const bannerColor = isEnemy ? '#9E1B1B' : '#2563A6';
  for (const bx of [wallX + 26, wallX + wallW - 38]) {
    ctx.fillStyle = bannerColor;
    ctx.beginPath();
    ctx.moveTo(bx, yTop + 10);
    ctx.lineTo(bx + 14, yTop + 10);
    ctx.lineTo(bx + 14 + wave, yTop + 34);
    ctx.lineTo(bx + 7 + wave, yTop + 28);
    ctx.lineTo(bx + wave, yTop + 34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#C89B3C';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Crisp Castle HP Bar right on the Keep
  const barW = 132;
  const barX = WORLD_W / 2 - barW / 2;
  const barY = isEnemy ? yTop + 4 : yTop + wallH - 15;
  const pct = Math.max(0, hp / Math.max(1, maxHp));
  ctx.fillStyle = '#110F0D';
  ctx.fillRect(barX, barY, barW, 11);
  ctx.fillStyle = isEnemy ? '#B82020' : '#2E7D47';
  ctx.fillRect(barX + 1, barY + 1, (barW - 2) * pct, 9);
  ctx.strokeStyle = '#C89B3C';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(barX, barY, barW, 11);

  ctx.fillStyle = '#FAF3E6';
  ctx.font = 'bold 9px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.ceil(hp)} / ${maxHp}`, WORLD_W / 2, barY + 8.5);
}

/**
 * Procedural 2D Medieval Pixel-Art / Crisp Sprite Renderer
 * Includes walk-cycle legs, body bobbing, weapon wind-up/slash, hit-flash, and death collapse!
 */
function drawMedievalUnit(ctx: CanvasRenderingContext2D, u: ArenaUnit, furyActive: boolean) {
  ctx.save();

  const isDead = u.deadTimer > 0;
  const bob = isDead ? 0 : Math.abs(Math.sin(u.animTime * 10)) * 2.6;
  const legSwing = isDead ? 0 : Math.sin(u.animTime * 10) * 4;
  const swingProg = u.swingTimer > 0 ? Math.sin((u.swingTimer / 0.24) * Math.PI) : 0;

  ctx.translate(u.x, u.y + u.knockbackY);

  if (isDead) {
    ctx.globalAlpha = Math.max(0, u.deadTimer / 0.45);
    ctx.rotate(u.team === 'player' ? -1.3 : 1.3);
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 12, u.kind === 'golem' ? 15 : 10, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fury golden aura ring
  if (u.team === 'player' && furyActive && !isDead) {
    ctx.strokeStyle = 'rgba(245, 196, 78, 0.8)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 11, 13, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Slow frost tint
  const frosted = u.slowTimer > 0;
  const flash = u.hitFlashTimer > 0;

  const scale = u.kind === 'golem' ? 1.32 : u.kind === 'dunkelritter' ? 1.15 : 1.0;
  ctx.scale(scale, scale);

  // Walking Boots / Legs
  ctx.fillStyle = flash ? '#FFFFFF' : '#26201B';
  ctx.fillRect(-5, 4 + legSwing * 0.5, 4, 7);
  ctx.fillRect(1, 4 - legSwing * 0.5, 4, 7);

  // Torso Armor / Tunic
  const bodyColor = flash
    ? '#FFFFFF'
    : frosted
      ? '#67B8E8'
      : u.kind === 'ritter'
        ? '#2B5EA7'
        : u.kind === 'bogenschuetze'
          ? '#2F6E44'
          : u.kind === 'golem'
            ? '#7D7468'
            : u.kind === 'feuermagier'
              ? '#9E2323'
              : u.kind === 'ork'
                ? '#4A6B38'
                : u.kind === 'skelett'
                  ? '#D8CEBC'
                  : '#2A181B'; // dunkelritter

  ctx.fillStyle = bodyColor;
  drawRoundedRect(ctx, -8, -8 - bob, 16, 14, 3);
  ctx.fill();
  ctx.strokeStyle = '#14110E';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Head / Helmet
  ctx.fillStyle = flash
    ? '#FFFFFF'
    : u.kind === 'ork'
      ? '#638A4B'
      : u.kind === 'skelett'
        ? '#EFE7D6'
        : u.kind === 'golem'
          ? '#968B7C'
          : u.kind === 'dunkelritter'
            ? '#382226'
            : '#C4CBD4';
  ctx.beginPath();
  ctx.arc(0, -13 - bob, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#14110E';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Distinct Character Silhouette Details + Weapon Animation!
  const dir = u.team === 'player' ? -1 : 1;

  if (u.kind === 'ritter') {
    // Plume + Kite Shield + Broadsword
    ctx.fillStyle = '#E0B95F';
    ctx.fillRect(-2, -21 - bob, 4, 4);
    // Shield (left)
    ctx.fillStyle = '#1E407A';
    ctx.fillRect(-13, -6 - bob, 6, 11);
    ctx.strokeStyle = '#E0B95F';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-13, -6 - bob, 6, 11);
    // Swinging Broadsword (right)
    ctx.save();
    ctx.translate(9, -3 - bob);
    ctx.rotate(dir * (0.3 + swingProg * 1.45));
    ctx.fillStyle = '#E6ECF2';
    ctx.fillRect(-1.5, -13, 3, 14);
    ctx.fillStyle = '#C89B3C';
    ctx.fillRect(-4, -1, 8, 2.5);
    ctx.restore();
  } else if (u.kind === 'bogenschuetze') {
    // Ranger Hood + Longbow
    ctx.fillStyle = '#1F4B2E';
    ctx.beginPath();
    ctx.moveTo(-6, -15 - bob);
    ctx.lineTo(0, -22 - bob);
    ctx.lineTo(6, -15 - bob);
    ctx.fill();
    ctx.strokeStyle = '#B88346';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(8, -4 - bob, 8, -1.1, 1.1);
    ctx.stroke();
  } else if (u.kind === 'feuermagier') {
    // Wizard Hat + Glowing Fire Staff
    ctx.fillStyle = '#7D1515';
    ctx.beginPath();
    ctx.moveTo(-8, -15 - bob);
    ctx.lineTo(0, -25 - bob);
    ctx.lineTo(8, -15 - bob);
    ctx.fill();
    ctx.strokeStyle = '#6E4B2B';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(10, 8 - bob);
    ctx.lineTo(10, -14 - bob);
    ctx.stroke();
    ctx.fillStyle = '#FF9A3C';
    ctx.beginPath();
    ctx.arc(10, -16 - bob, 3.8 + swingProg * 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (u.kind === 'golem') {
    // Glowing rune core + heavy stone fists
    ctx.fillStyle = '#F5C44E';
    ctx.fillRect(-3, -4 - bob, 6, 6);
    ctx.fillStyle = '#5E564C';
    ctx.fillRect(-13, -5 - bob + swingProg * 5, 5, 10);
    ctx.fillRect(8, -5 - bob + swingProg * 5, 5, 10);
  } else if (u.kind === 'ork') {
    // Red eyes + Iron Cleaver
    ctx.fillStyle = '#FF4D4D';
    ctx.fillRect(-3, -14 - bob, 2, 2);
    ctx.fillRect(1, -14 - bob, 2, 2);
    ctx.save();
    ctx.translate(9, -2 - bob);
    ctx.rotate(dir * (0.2 + swingProg * 1.4));
    ctx.fillStyle = '#9BA3AD';
    ctx.fillRect(-2, -11, 5, 12);
    ctx.restore();
  } else if (u.kind === 'skelett') {
    // Skull eyes + Spear
    ctx.fillStyle = '#14110E';
    ctx.fillRect(-3, -14 - bob, 2, 2);
    ctx.fillRect(1, -14 - bob, 2, 2);
    ctx.strokeStyle = '#855C36';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, 6 - bob);
    ctx.lineTo(8, -15 - bob + swingProg * 7);
    ctx.stroke();
  } else if (u.kind === 'dunkelritter') {
    // Horned dark helm + Crimson Greatsword
    ctx.strokeStyle = '#E8DFCE';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, -17 - bob);
    ctx.lineTo(-9, -23 - bob);
    ctx.moveTo(5, -17 - bob);
    ctx.lineTo(9, -23 - bob);
    ctx.stroke();
    ctx.save();
    ctx.translate(10, -3 - bob);
    ctx.rotate(dir * (0.25 + swingProg * 1.5));
    ctx.fillStyle = '#C93838';
    ctx.fillRect(-2, -15, 4, 16);
    ctx.restore();
  }

  ctx.restore();

  // Compact overhead unit HP bar (when alive & damaged or heavy unit)
  if (!isDead && (u.hp < u.maxHp || u.kind === 'golem' || u.kind === 'dunkelritter')) {
    const bw = u.kind === 'golem' ? 30 : 22;
    const bx = u.x - bw / 2;
    const by = u.y - (u.kind === 'golem' ? 32 : 26);
    ctx.fillStyle = '#110F0D';
    ctx.fillRect(bx, by, bw, 4);
    ctx.fillStyle = u.team === 'player' ? '#48C774' : '#E05252';
    ctx.fillRect(bx + 0.5, by + 0.5, (bw - 1) * Math.max(0, u.hp / u.maxHp), 3);
  }
}

export const MedievalCanvas: React.FC<MedievalCanvasProps> = ({
  worldRef,
  slowMo,
  highlightLanes,
  onSelectLane,
  onHudSync,
  onAudioEvent,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const slowMoRef = useRef(slowMo);
  const highlightRef = useRef(highlightLanes);
  const onHudSyncRef = useRef(onHudSync);
  const onAudioEventRef = useRef(onAudioEvent);

  slowMoRef.current = slowMo;
  highlightRef.current = highlightLanes;
  onHudSyncRef.current = onHudSync;
  onAudioEventRef.current = onAudioEvent;

  useEffect(() => {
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
      const timeScale = slowMoRef.current ? 0.15 : 1.0;
      const ev = stepMedievalWorld(world, rawDt, timeScale);

      if (ev.hadCastleHit) onAudioEventRef.current?.('castle');
      else if (ev.hadHeavyHit) onAudioEventRef.current?.('heavy');
      else if (ev.hadSlash) onAudioEventRef.current?.('slash');

      // Sync lightweight HUD snapshot ~12x/sec (no 60fps React re-renders!)
      hudTimer += rawDt;
      if (hudTimer >= 0.08 || world.winner) {
        hudTimer = 0;
        onHudSyncRef.current({
          mana: world.mana,
          playerHp: world.playerCastleHp,
          playerMaxHp: world.playerCastleMaxHp,
          enemyHp: world.enemyCastleHp,
          enemyMaxHp: world.enemyCastleMaxHp,
          furyActive: world.furyTimer > 0,
          winner: world.winner,
        });
      }

      // Draw crisp HiDPI frame
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = WORLD_W * dpr;
      const targetH = WORLD_H * dpr;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Screen-shake offset
      if (world.shakeTime > 0) {
        const sx = (Math.random() - 0.5) * 2 * world.shakeMagnitude;
        const sy = (Math.random() - 0.5) * 2 * world.shakeMagnitude;
        ctx.translate(sx, sy);
      }

      drawBattlefield(ctx, world, highlightRef.current);

      // Draw units sorted by Y for natural 2.5D overlap
      const sortedUnits = [...world.units].sort((a, b) => a.y - b.y);
      for (const u of sortedUnits) {
        drawMedievalUnit(ctx, u, world.furyTimer > 0);
      }

      // Draw projectiles (arrows, fireballs, meteors)
      for (const p of world.projectiles) {
        if (p.kind === 'arrow') {
          const angle = Math.atan2(p.targetY - p.y, p.targetX - p.x);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(angle);
          ctx.strokeStyle = '#E8DFCE';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-7, 0);
          ctx.lineTo(7, 0);
          ctx.stroke();
          ctx.fillStyle = '#C89B3C';
          ctx.fillRect(5, -1.5, 3, 3);
          ctx.restore();
        } else {
          ctx.fillStyle = 'rgba(255, 120, 20, 0.35)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.kind === 'meteor' ? 11 : 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FF6A1A';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.kind === 'meteor' ? 6.5 : 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFF0A8';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw Slash Arcs & Spell Shockwaves
      for (const s of world.slashes) {
        const alpha = Math.max(0, s.life / s.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * (1.2 - alpha * 0.4), -Math.PI * 0.75, Math.PI * 0.25);
        ctx.stroke();
        ctx.restore();
      }

      // Draw Sparks & Blood Particles
      for (const pt of world.particles) {
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      ctx.globalAlpha = 1;

      // Draw Floating Damage Numbers
      for (const ft of world.floatingTexts) {
        ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
        ctx.font = ft.large
          ? '900 13px Cinzel, Georgia, serif'
          : '800 11px JetBrains Mono, monospace';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#0E0D0C';
        ctx.lineWidth = 3;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      // Subtle sepia slow-mo tint when Grimoire is open
      if (slowMoRef.current) {
        ctx.fillStyle = 'rgba(14, 13, 12, 0.32)';
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      }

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
      className="h-full w-full cursor-pointer touch-none border-2 border-[#4A3F32] bg-[#395734] shadow-[3px_3px_0_#050404]"
    />
  );
};
