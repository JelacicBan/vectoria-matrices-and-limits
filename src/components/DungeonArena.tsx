import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Eye,
  Heart,
  Shield,
  Skull,
  Sparkles,
  Swords,
} from 'lucide-react';
import { HERO_CLASSES, RELICS } from '../data/rpg';
import { determinant, fmtNum, isSingular } from '../math/linalg';
import type { BossDef, BossIntent, GameState } from '../game/types';
import { KaTeXMath } from './KaTeXMath';

export type SpellVfxKind = 'slash' | 'beam' | 'meteor' | 'shield' | 'ult' | 'boss_hit' | 'parry';

export interface ActiveParryState {
  active: boolean;
  bossAttackName: string;
  incomingDmg: number;
  zoneCenter: number;
  zoneHalfWidth: number;
}

interface DungeonArenaProps {
  state: GameState;
  boss: BossDef;
  intent: BossIntent;
  difficultyBonus: number;
  vfxTrigger: { nonce: number; kind: SpellVfxKind } | null;
  parryState: ActiveParryState | null;
  onResolveParry: (result: 'perfect' | 'guard' | 'miss') => void;
  onOpenMathLens: () => void;
}

const HERO_SPRITE_BY_CLASS: Record<GameState['archetype'], string> = {
  spectral_vanguard: './art/hero_knight.webp',
  series_architect: './art/hero_mage.webp',
  mixed_exam: './art/hero_scholar.webp',
};

const BOSS_SPRITE_BY_SIGIL: Record<BossDef['sigil'], string> = {
  golem: './art/boss_determinant.webp',
  determinant: './art/boss_determinant.webp',
  series: './art/boss_series.webp',
  warden: './art/boss_warden.webp',
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface Projectile {
  kind: SpellVfxKind;
  t: number;
  duration: number;
}

export const DungeonArena: React.FC<DungeonArenaProps> = ({
  state,
  boss,
  intent,
  difficultyBonus,
  vfxTrigger,
  parryState,
  onResolveParry,
  onOpenMathLens,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const [heroLunge, setHeroLunge] = useState(0);
  const [bossFlash, setBossFlash] = useState(false);

  const [parryCursor, setParryCursor] = useState(0);
  const parryResolvedRef = useRef(false);
  const parryCursorRef = useRef(0);

  useEffect(() => {
    if (!vfxTrigger) return;
    const { kind } = vfxTrigger;
    projectilesRef.current.push({
      kind,
      t: 0,
      duration: kind === 'ult' ? 620 : kind === 'meteor' ? 460 : 340,
    });

    if (kind === 'slash' || kind === 'beam' || kind === 'meteor' || kind === 'ult' || kind === 'parry') {
      setHeroLunge((n) => n + 1);
      setBossFlash(true);
      const t = window.setTimeout(() => setBossFlash(false), 180);
      return () => window.clearTimeout(t);
    }
  }, [vfxTrigger]);

  useEffect(() => {
    if (!parryState?.active) {
      parryResolvedRef.current = false;
      setParryCursor(0);
      return;
    }

    parryResolvedRef.current = false;
    const start = performance.now();
    const durationMs = 1120;
    let rafId = 0;

    const tick = (now: number) => {
      if (parryResolvedRef.current) return;
      const p = Math.min(1, (now - start) / durationMs);
      parryCursorRef.current = p;
      setParryCursor(p);
      if (p >= 1) {
        parryResolvedRef.current = true;
        onResolveParry('miss');
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    const evaluateTap = () => {
      if (parryResolvedRef.current || !parryState) return;
      parryResolvedRef.current = true;
      const dist = Math.abs(parryCursorRef.current - parryState.zoneCenter);
      if (dist <= parryState.zoneHalfWidth) {
        onResolveParry('perfect');
      } else if (dist <= parryState.zoneHalfWidth * 2.15) {
        onResolveParry('guard');
      } else {
        onResolveParry('miss');
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        evaluateTap();
      }
    };

    window.addEventListener('keydown', onKey, true);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [parryState, onResolveParry]);

  // Instant pointer-down trigger for zero-latency mobile tap parrying!
  const handleArenaParryPointerDown = (e: React.PointerEvent) => {
    if (!parryState?.active || parryResolvedRef.current) return;
    e.preventDefault();
    parryResolvedRef.current = true;
    const dist = Math.abs(parryCursorRef.current - parryState.zoneCenter);
    if (dist <= parryState.zoneHalfWidth) {
      onResolveParry('perfect');
    } else if (dist <= parryState.zoneHalfWidth * 2.15) {
      onResolveParry('guard');
    } else {
      onResolveParry('miss');
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const spawnBurst = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 5.6;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.1,
          life: 0,
          maxLife: 260 + Math.random() * 320,
          size: 1.8 + Math.random() * 3.2,
          color,
        });
      }
    };

    const render = (now: number) => {
      const dt = Math.min(48, now - lastTime);
      lastTime = now;

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
          canvas.width = Math.round(rect.width * dpr);
          canvas.height = Math.round(rect.height * dpr);
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        const w = rect.width;
        const h = rect.height;
        ctx.clearRect(0, 0, w, h);

        if (Math.random() < 0.22 && particlesRef.current.length < 65) {
          particlesRef.current.push({
            x: Math.random() * w,
            y: h * (0.65 + Math.random() * 0.35),
            vx: (Math.random() - 0.5) * 0.4,
            vy: -(0.35 + Math.random() * 0.65),
            life: 0,
            maxLife: 1700 + Math.random() * 1300,
            size: 1.2 + Math.random() * 1.8,
            color: Math.random() > 0.35 ? '#e8b35a' : '#d96b38',
          });
        }

        const heroX = w * 0.24;
        const heroY = h * 0.60;
        const bossX = w * 0.76;
        const bossY = h * 0.54;

        const nextProjs: Projectile[] = [];
        for (const p of projectilesRef.current) {
          const prevT = p.t;
          p.t += dt / p.duration;
          const t = Math.min(1, p.t);

          if (p.kind === 'slash') {
            ctx.save();
            ctx.strokeStyle = `rgba(101, 198, 191, ${1 - t * 0.85})`;
            ctx.shadowColor = '#4ab3ad';
            ctx.shadowBlur = 16;
            ctx.lineWidth = 4.5 * (1 - t * 0.5);
            ctx.beginPath();
            ctx.arc(bossX, bossY, 34 + t * 44, -Math.PI * 0.78, -Math.PI * 0.78 + Math.PI * 1.15 * Math.min(1, t * 1.7));
            ctx.stroke();

            ctx.strokeStyle = `rgba(242, 212, 146, ${1 - t})`;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(bossX - 52, bossY + 32);
            ctx.lineTo(bossX - 52 + 104 * Math.min(1, t * 1.9), bossY + 32 - 70 * Math.min(1, t * 1.9));
            ctx.stroke();
            ctx.restore();
            if (prevT < 0.35 && t >= 0.35) spawnBurst(bossX, bossY, '#65c6bf', 14);
          } else if (p.kind === 'beam' || p.kind === 'ult') {
            const isUlt = p.kind === 'ult';
            const alpha = t < 0.25 ? t * 4 : Math.max(0, 1 - (t - 0.25) / 0.75);
            ctx.save();
            ctx.strokeStyle = isUlt
              ? `rgba(255, 226, 138, ${alpha})`
              : `rgba(235, 192, 92, ${alpha})`;
            ctx.shadowColor = isUlt ? '#f59e0b' : '#e8c47a';
            ctx.shadowBlur = isUlt ? 30 : 20;
            ctx.lineWidth = (isUlt ? 20 : 10) * alpha;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(heroX + 20, heroY - 10);
            ctx.lineTo(bossX, bossY);
            ctx.stroke();

            ctx.strokeStyle = `rgba(255, 255, 245, ${alpha})`;
            ctx.lineWidth = (isUlt ? 7 : 3.5) * alpha;
            ctx.beginPath();
            ctx.moveTo(heroX + 20, heroY - 10);
            ctx.lineTo(bossX, bossY);
            ctx.stroke();
            ctx.restore();
            if (prevT < 0.2 && t >= 0.2) spawnBurst(bossX, bossY, '#fbbf24', isUlt ? 32 : 18);
          } else if (p.kind === 'meteor') {
            [0, 0.14, 0.28].forEach((delay) => {
              const lt = Math.max(0, Math.min(1, (t - delay) / (1 - delay)));
              if (lt <= 0 || lt >= 1) return;
              const px = heroX + (bossX - heroX) * lt;
              const arc = Math.sin(lt * Math.PI) * Math.min(85, h * 0.28);
              const py = heroY + (bossY - heroY) * lt - arc;
              ctx.save();
              ctx.fillStyle = '#f5b95b';
              ctx.shadowColor = '#d97706';
              ctx.shadowBlur = 14;
              ctx.beginPath();
              ctx.arc(px, py, 6.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            });
            if (prevT < 0.72 && t >= 0.72) spawnBurst(bossX, bossY, '#f59e0b', 18);
          } else if (p.kind === 'shield' || p.kind === 'parry') {
            const isParry = p.kind === 'parry';
            ctx.save();
            ctx.strokeStyle = isParry
              ? `rgba(251, 191, 36, ${1 - t})`
              : `rgba(73, 184, 124, ${1 - t})`;
            ctx.shadowColor = isParry ? '#fbbf24' : '#49b87c';
            ctx.shadowBlur = 18;
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(heroX, heroY, 26 + t * 65, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            if (prevT < 0.15 && t >= 0.15) spawnBurst(heroX, heroY, isParry ? '#fde047' : '#49b87c', 16);
          } else if (p.kind === 'boss_hit') {
            const px = bossX + (heroX - bossX) * Math.min(1, t * 1.4);
            const py = bossY + (heroY - bossY) * Math.min(1, t * 1.4);
            ctx.save();
            ctx.strokeStyle = `rgba(217, 65, 65, ${1 - t})`;
            ctx.shadowColor = '#dc2626';
            ctx.shadowBlur = 18;
            ctx.lineWidth = 7.5 * (1 - t * 0.5);
            ctx.beginPath();
            ctx.moveTo(bossX - 15, bossY);
            ctx.lineTo(px, py);
            ctx.stroke();
            ctx.restore();
            if (prevT < 0.55 && t >= 0.55) spawnBurst(heroX, heroY, '#e04848', 16);
          }

          if (p.t < 1) nextProjs.push(p);
        }
        projectilesRef.current = nextProjs;

        const nextParticles: Particle[] = [];
        for (const pt of particlesRef.current) {
          pt.life += dt;
          if (pt.life >= pt.maxLife) continue;
          pt.x += pt.vx;
          pt.y += pt.vy;
          pt.vy += 0.04;
          const alpha = 1 - pt.life / pt.maxLife;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          nextParticles.push(pt);
        }
        particlesRef.current = nextParticles;

        ctx.restore();
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const hero = HERO_CLASSES[state.archetype];
  const heroHpPct = Math.max(0, Math.min(100, (state.playerHp / Math.max(1, state.playerMaxHp)) * 100));
  const bossHpPct = Math.max(0, Math.min(100, (state.bossHp / Math.max(1, state.bossMaxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (state.rpg.xp / Math.max(1, state.rpg.xpToNext)) * 100));
  const totalIntentDmg = intent.damage + difficultyBonus;
  const detVal = determinant(state.linalg.matrix);
  const isArenaSingular = isSingular(state.linalg.matrix, 1e-2);

  return (
    <div
      onPointerDown={handleArenaParryPointerDown}
      className={`relative h-full min-h-[310px] w-full flex-1 overflow-hidden rounded-xl border-2 border-[#7c5c2b]/75 bg-[#0e0b09] shadow-[0_16px_42px_rgba(0,0,0,0.85)] sm:min-h-[365px] lg:min-h-[400px] ${
        parryState?.active ? 'cursor-pointer select-none ring-2 ring-[#49b87c]' : ''
      }`}
    >
      {/* 1. Painterly Gothic Observatory Backdrop */}
      <img
        src="./art/dungeon_arena.jpg"
        alt="Gothic Observatory Dungeon Arena"
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center brightness-[0.86] contrast-[1.06]"
      />
      <div className="vignette-arena absolute inset-0" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0c0907] via-[#0c0907]/50 to-transparent" />

      {/* 2. Responsive Top Unit Frames (2-column grid on mobile, 3-part flex on desktop!) */}
      <div className="relative z-20 grid grid-cols-2 items-start gap-1.5 px-2 pt-2 sm:flex sm:justify-between sm:gap-3 sm:px-4 sm:pt-3">
        {/* HERO UNIT FRAME */}
        <div className="min-w-0 rounded-lg border border-[#c99a4b]/45 bg-[#120e0b]/90 px-2 py-1.5 backdrop-blur-sm sm:w-[290px] sm:px-3 sm:py-2">
          <div className="flex items-center justify-between gap-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="shrink-0 rounded border border-[#c99a4b]/70 bg-[#2a1f12] px-1 py-0.5 font-mono text-[9px] font-bold text-[#ebd08d] sm:px-1.5 sm:text-[10px]">
                LV.{state.rpg.level}
              </span>
              <span className="truncate font-display text-[10.5px] font-bold tracking-wider text-[#f3e6cc] sm:text-xs">
                {hero.className}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {state.rpg.comboCount >= 2 && (
                <span className="hidden items-center gap-0.5 rounded bg-[#4a2e0f] px-1 py-0.5 font-mono text-[9px] font-extrabold text-[#f5c76b] sm:flex">
                  <Sparkles className="h-2.5 w-2.5" /> ×{state.rpg.comboCount}
                </span>
              )}
              {state.playerShield > 0 && (
                <span className="flex items-center gap-0.5 rounded border border-[#49b87c]/70 bg-[#123322] px-1 py-0.5 font-mono text-[9.5px] font-bold text-[#7ee3ad] sm:px-1.5 sm:text-[10px]">
                  <Shield className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> {state.playerShield}
                </span>
              )}
            </div>
          </div>

          <div className="relative mt-1 h-3.5 w-full overflow-hidden rounded border border-[#4a3723] bg-[#1a130e] sm:mt-1.5 sm:h-4">
            <motion.div
              className="h-full bg-gradient-to-r from-[#8f2626] via-[#c93b3b] to-[#df5949]"
              initial={false}
              animate={{ width: `${heroHpPct}%` }}
              transition={{ type: 'spring', stiffness: 220, damping: 26 }}
            />
            <div className="absolute inset-0 flex items-center justify-center gap-1 font-mono text-[9px] font-bold text-[#fff5e6] drop-shadow sm:text-[10px]">
              <Heart className="h-2.5 w-2.5 fill-current" /> {state.playerHp}/{state.playerMaxHp}
            </div>
          </div>

          {/* XP + Relics row (compact on mobile) */}
          <div className="mt-1 flex items-center justify-between gap-1.5">
            <div className="flex flex-1 items-center gap-1">
              <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#241b14] sm:h-1.5">
                <div
                  className="h-full bg-gradient-to-r from-[#b88635] to-[#f2cf7e]"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
              <span className="hidden font-mono text-[9px] text-[#c7b08a] sm:inline">
                XP {state.rpg.xp}/{state.rpg.xpToNext}
              </span>
            </div>
            <div className="flex items-center gap-1">
              {state.rpg.relics.slice(0, 2).map((id) => {
                const r = RELICS[id];
                if (!r) return null;
                return (
                  <span
                    key={id}
                    title={`${r.name}: ${r.description}`}
                    className="rounded border border-[#c99a4b]/50 bg-[#261c12] px-1 py-0.2 font-mono text-[8px] font-semibold text-[#ebd08d] sm:px-1.5 sm:text-[8.5px]"
                  >
                    ✦ {r.name.split(' ')[0]}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* CENTER: Arcane Telemetry + Math Lens (Desktop) */}
        <div className="hidden flex-col items-center gap-1.5 md:flex">
          <button
            type="button"
            id="btn-open-math-lens"
            onClick={(e) => {
              e.stopPropagation();
              onOpenMathLens();
            }}
            className="flex items-center gap-2 rounded-lg border border-[#c99a4b]/50 bg-[#14100c]/88 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#ebd08d] backdrop-blur-sm transition hover:border-[#ebd08d] hover:bg-[#231a12]"
            title="Live 2D Matrix & Analysis Kurve + Beweise öffnen [G]"
          >
            <Eye className="h-3.5 w-3.5 text-[#65c6bf]" />
            <span>
              det(A)={fmtNum(detVal, 1)} · x₀={fmtNum(state.analysis.x0, 1)}
            </span>
            <span className="rounded bg-[#2b2116] px-1.5 py-0.5 text-[9px] text-[#c99a4b]">
              LINSE [G]
            </span>
          </button>

          <div className="flex items-center gap-1.5 font-mono text-[10px]">
            {state.linalg.singularLock && (
              <span className="animate-pulse rounded border border-[#e04848] bg-[#3b1212]/95 px-2 py-0.5 font-bold text-[#ffcccc]">
                ⚠ SINGULAR LOCK (det=0!)
              </span>
            )}
            {state.analysis.divergenceStacks > 0 && (
              <span className="animate-pulse rounded border border-[#e04848] bg-[#3b1212]/95 px-2 py-0.5 font-bold text-[#ffcccc]">
                🔥 DIVERGENZ ×{state.analysis.divergenceStacks}
              </span>
            )}
            {state.analysis.epsilonWard && (
              <span className="rounded border border-[#49b87c] bg-[#103020]/95 px-2 py-0.5 font-bold text-[#8ef0ba]">
                🛡 ε-δ PARRY-ZONE ×2.2!
              </span>
            )}
          </div>
        </div>

        {/* BOSS RAID FRAME */}
        <div className="min-w-0 rounded-lg border border-[#b83232]/55 bg-[#150d0c]/90 px-2 py-1.5 backdrop-blur-sm sm:w-[290px] sm:px-3 sm:py-2">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate font-display text-[10.5px] font-bold tracking-wider text-[#f5dec3] sm:text-xs">
              {boss.name}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              {state.bossShield > 0 && (
                <span className="flex items-center gap-0.5 rounded border border-[#4ab3ad]/70 bg-[#122b2b] px-1 py-0.5 font-mono text-[9px] font-bold text-[#7adbd5] sm:px-1.5 sm:text-[10px]">
                  <Shield className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> {state.bossShield}
                </span>
              )}
              <span className="flex items-center gap-0.5 rounded border border-[#c93b3b]/70 bg-[#361111] px-1 py-0.5 font-mono text-[9px] font-bold text-[#ffb8b8] sm:px-1.5 sm:text-[10px]">
                <Skull className="h-2.5 w-2.5 sm:h-3 sm:w-3" /> LV.{boss.level}
              </span>
            </div>
          </div>

          <div className="relative mt-1 h-3.5 w-full overflow-hidden rounded border border-[#5c2622] bg-[#1b0f0e] sm:mt-1.5 sm:h-4">
            <motion.div
              className="h-full bg-gradient-to-r from-[#7d1919] via-[#bd2c2c] to-[#d97736]"
              initial={false}
              animate={{ width: `${bossHpPct}%` }}
              transition={{ type: 'spring', stiffness: 200, damping: 24 }}
            />
            <div className="absolute inset-0 flex items-center justify-center font-mono text-[9px] font-extrabold text-[#fff4e6] drop-shadow sm:text-[10px]">
              {state.bossHp}/{state.bossMaxHp} HP
            </div>
          </div>

          <div className="mt-1 flex items-center justify-between gap-1 text-[9.5px] sm:mt-1.5 sm:text-[10.5px]">
            <div className="flex min-w-0 items-center gap-1 text-[#f09c8d]">
              {intent.type === 'singular_lock' || intent.type === 'divergence_hazard' ? (
                <AlertTriangle className="h-3 w-3 shrink-0 animate-pulse text-[#f0654a]" />
              ) : (
                <Swords className="h-3 w-3 shrink-0 text-[#e05252]" />
              )}
              <span className="truncate font-semibold">{intent.name}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="katex-compact hidden text-[#e6c8a2] md:inline">
                <KaTeXMath latex={intent.formulaLatex} />
              </span>
              <span className="rounded border border-[#c93b3b]/70 bg-[#3a1212] px-1 py-0.2 font-mono text-[9.5px] font-extrabold text-[#ffd1c7] sm:px-1.5 sm:text-[10px]">
                {totalIntentDmg} DMG
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Hazard Pills (shown just below top unit frames on mobile) */}
      {(state.linalg.singularLock || state.analysis.divergenceStacks > 0 || state.analysis.epsilonWard) && (
        <div className="relative z-20 mt-1 flex flex-wrap items-center justify-center gap-1 px-2 font-mono text-[9px] md:hidden">
          {state.linalg.singularLock && (
            <span className="animate-pulse rounded border border-[#e04848] bg-[#3b1212]/95 px-1.5 py-0.5 font-bold text-[#ffcccc]">
              ⚠ det=0 LOCK
            </span>
          )}
          {state.analysis.divergenceStacks > 0 && (
            <span className="animate-pulse rounded border border-[#e04848] bg-[#3b1212]/95 px-1.5 py-0.5 font-bold text-[#ffcccc]">
              🔥 DIV ×{state.analysis.divergenceStacks}
            </span>
          )}
          {state.analysis.epsilonWard && (
            <span className="rounded border border-[#49b87c] bg-[#103020]/95 px-1.5 py-0.5 font-bold text-[#8ef0ba]">
              🛡 ε-δ PARRY ×2
            </span>
          )}
        </div>
      )}

      {/* 3. BATTLEFIELD CHARACTERS: HERO (LEFT) vs BOSS (RIGHT) */}
      <div className="pointer-events-none absolute inset-0 z-10 flex items-end justify-between px-3 pb-7 sm:px-14 sm:pb-6 lg:px-20">
        {/* HERO SPRITE */}
        <motion.div
          key={`hero_act_${heroLunge}_${state.rpg.heroHitNonce}`}
          animate={
            heroLunge > 0
              ? { x: [0, 40, 0], scale: [1, 1.04, 1] }
              : state.rpg.heroHitNonce > 0
                ? { x: [0, -12, 8, -4, 0] }
                : undefined
          }
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex flex-col items-center"
        >
          {state.rpg.overdrive >= 100 && (
            <div className="absolute -inset-3 animate-pulse rounded-full bg-[#e8b347]/25 blur-xl" />
          )}
          {state.playerShield > 0 && (
            <div className="absolute inset-1 rounded-full border-2 border-[#49b87c]/55 bg-[#49b87c]/10 shadow-[0_0_24px_rgba(73,184,124,0.35)]" />
          )}
          <img
            src={HERO_SPRITE_BY_CLASS[state.archetype]}
            alt={hero.className}
            className="animate-hero-breathe relative z-10 h-[142px] w-auto select-none object-contain drop-shadow-[0_12px_16px_rgba(0,0,0,0.9)] sm:h-[235px] lg:h-[268px]"
          />
          <div className="-mt-3 h-4 w-24 rounded-full bg-black/70 blur-md sm:-mt-4 sm:h-5 sm:w-36" />
        </motion.div>

        {/* BOSS SPRITE */}
        <motion.div
          key={`boss_act_${state.rpg.bossHitNonce}_${parryState?.active ? 'windup' : 'idle'}`}
          animate={
            parryState?.active
              ? { x: [0, -24], scale: [1, 1.07] }
              : state.rpg.bossHitNonce > 0
                ? { x: [0, 16, -8, 4, 0], rotate: [0, 3, -2, 0] }
                : undefined
          }
          transition={{ duration: parryState?.active ? 0.85 : 0.28 }}
          className="relative flex flex-col items-center"
        >
          <div
            className={`absolute -inset-3 rounded-full blur-xl ${
              isArenaSingular || parryState?.active
                ? 'animate-pulse bg-[#c93b3b]/28'
                : 'bg-[#b87b32]/14'
            }`}
          />
          <img
            src={BOSS_SPRITE_BY_SIGIL[boss.sigil]}
            alt={boss.name}
            className={`animate-boss-hover relative z-10 h-[156px] w-auto select-none object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.95)] transition-all duration-100 sm:h-[255px] lg:h-[290px] ${
              bossFlash ? 'brightness-[2.4] contrast-[1.3]' : ''
            }`}
          />
          <div className="-mt-3 h-4 w-32 rounded-full bg-black/75 blur-md sm:-mt-4 sm:h-6 sm:w-48" />
        </motion.div>
      </div>

      {/* 4. REAL-TIME CANVAS SPELL VFX & EMBER LAYER */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      />

      {/* 5. REAL-TIME TOUCH & KEYBOARD ε-δ PARRY TIMING OVERLAY */}
      <AnimatePresence>
        {parryState?.active && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/45 px-3 backdrop-blur-[1px]"
          >
            <div className="panel-iron w-full max-w-md rounded-xl p-3 text-center sm:p-4">
              <div className="font-display text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#f08b75] sm:text-xs">
                ⚔ {parryState.bossAttackName} ({parryState.incomingDmg} DMG)
              </div>
              <div className="mt-0.5 font-display text-sm font-extrabold tracking-wide text-[#fff3d6] sm:text-lg">
                <span className="text-[#6ee7a8]">TIPPE JETZT</span> IM GRÜNEN δ-FENSTER!
              </div>

              {/* Brass Parry Gauge */}
              <div className="relative mt-2.5 h-10 w-full overflow-hidden rounded-lg border-2 border-[#c99a4b] bg-[#140e0a] shadow-inner sm:mt-3">
                <div
                  className="absolute inset-y-0 bg-[#c99a4b]/25"
                  style={{
                    left: `${Math.max(0, (parryState.zoneCenter - parryState.zoneHalfWidth * 2.15) * 100)}%`,
                    width: `${Math.min(100, parryState.zoneHalfWidth * 4.3 * 100)}%`,
                  }}
                />
                <div
                  className="absolute inset-y-0 border-x-2 border-[#6ee7a8] bg-[#369e66]/55 shadow-[0_0_20px_rgba(73,184,124,0.65)]"
                  style={{
                    left: `${Math.max(0, (parryState.zoneCenter - parryState.zoneHalfWidth) * 100)}%`,
                    width: `${Math.min(100, parryState.zoneHalfWidth * 2 * 100)}%`,
                  }}
                >
                  <div className="flex h-full items-center justify-center font-mono text-[10px] font-extrabold tracking-widest text-[#eafff4]">
                    PARRY δ
                  </div>
                </div>

                <div
                  className="absolute inset-y-0 w-2.5 -translate-x-1/2 bg-gradient-to-b from-white via-[#ffd97d] to-[#f05252] shadow-[0_0_16px_#fff]"
                  style={{ left: `${parryCursor * 100}%` }}
                />
              </div>

              <div className="mt-1.5 font-mono text-[9.5px] text-[#cbb692] sm:text-[10.5px]">
                PERFECT PARRY = <span className="font-bold text-[#7ee3ad]">0 DMG + 12 KONTER!</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 6. Bottom-Center Compact Combat Toast */}
      {state.toast && !parryState?.active && (
        <div className="pointer-events-none absolute bottom-1.5 left-1/2 z-20 w-[94%] max-w-xl -translate-x-1/2 text-center sm:bottom-2.5">
          <div
            className={`inline-block max-w-full truncate rounded-full border px-3 py-0.5 font-mono text-[10px] font-semibold backdrop-blur-md sm:px-4 sm:py-1 sm:text-[11px] ${
              state.toast.tone === 'gold'
                ? 'border-[#e8c47a]/70 bg-[#2b1e0c]/92 text-[#ffe8a6]'
                : state.toast.tone === 'crimson'
                  ? 'border-[#d94848]/70 bg-[#2e1010]/92 text-[#ffccc7]'
                  : state.toast.tone === 'emerald'
                    ? 'border-[#49b87c]/70 bg-[#10291c]/92 text-[#b7f5d4]'
                    : 'border-[#c99a4b]/45 bg-[#14100c]/90 text-[#ead8b8]'
            }`}
          >
            <span className="font-bold">{state.toast.title}</span>
            <span className="mx-1 opacity-50">·</span>
            <span className="font-normal opacity-90">{state.toast.detail}</span>
          </div>
        </div>
      )}
    </div>
  );
};
