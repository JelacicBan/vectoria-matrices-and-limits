import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Flame,
  Heart,
  Lightbulb,
  Shield,
  Skull,
  Swords,
  X,
} from 'lucide-react';
import { HERO_CLASSES, RELICS } from '../data/rpg';
import { getBattleDialogue, getSmartCoachTip } from '../game/combatCoach';
import { isSingular } from '../math/linalg';
import type { BossDef, BossIntent, GameState } from '../game/types';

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
  showTips: boolean;
  onDismissTips: () => void;
  onResolveParry: (result: 'perfect' | 'guard' | 'miss') => void;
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
  showTips,
  onDismissTips,
  onResolveParry,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const [heroLunge, setHeroLunge] = useState(0);
  const [bossFlash, setBossFlash] = useState(false);

  // Delayed trailing HP chunk bars for super juicy impact feedback!
  const heroHpPct = Math.max(0, Math.min(100, (state.playerHp / Math.max(1, state.playerMaxHp)) * 100));
  const bossHpPct = Math.max(0, Math.min(100, (state.bossHp / Math.max(1, state.bossMaxHp)) * 100));
  const [heroTrailPct, setHeroTrailPct] = useState(heroHpPct);
  const [bossTrailPct, setBossTrailPct] = useState(bossHpPct);

  useEffect(() => {
    const t = window.setTimeout(() => setHeroTrailPct(heroHpPct), 320);
    return () => window.clearTimeout(t);
  }, [heroHpPct]);

  useEffect(() => {
    const t = window.setTimeout(() => setBossTrailPct(bossHpPct), 340);
    return () => window.clearTimeout(t);
  }, [bossHpPct]);

  // Parry state with fair 340ms windup before needle moves!
  const [parryCursor, setParryCursor] = useState(0);
  const [parryPhase, setParryPhase] = useState<'windup' | 'live'>('windup');
  const parryResolvedRef = useRef(false);
  const parryCursorRef = useRef(0);
  const parryLiveRef = useRef(false);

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
      const t = window.setTimeout(() => setBossFlash(false), 200);
      return () => window.clearTimeout(t);
    }
  }, [vfxTrigger]);

  useEffect(() => {
    if (!parryState?.active) {
      parryResolvedRef.current = false;
      parryLiveRef.current = false;
      setParryPhase('windup');
      setParryCursor(0);
      return;
    }

    parryResolvedRef.current = false;
    parryLiveRef.current = false;
    setParryPhase('windup');
    setParryCursor(0);

    const windupMs = 360;
    const durationMs = 1280;
    let rafId = 0;

    const startTimer = window.setTimeout(() => {
      if (parryResolvedRef.current) return;
      parryLiveRef.current = true;
      setParryPhase('live');
      const start = performance.now();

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
    }, windupMs);

    const evaluateTap = () => {
      if (parryResolvedRef.current || !parryState || !parryLiveRef.current) return;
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
      window.clearTimeout(startTimer);
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [parryState, onResolveParry]);

  const handleArenaParryPointerDown = (e: React.PointerEvent) => {
    if (!parryState?.active || parryResolvedRef.current || !parryLiveRef.current) return;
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
        const spd = 1.8 + Math.random() * 6.2;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.3,
          life: 0,
          maxLife: 280 + Math.random() * 340,
          size: 2.2 + Math.random() * 3.6,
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

        // Gentle sunlit magic sparkles drifting upward
        if (Math.random() < 0.22 && particlesRef.current.length < 55) {
          particlesRef.current.push({
            x: Math.random() * w,
            y: h * (0.68 + Math.random() * 0.32),
            vx: (Math.random() - 0.5) * 0.35,
            vy: -(0.35 + Math.random() * 0.6),
            life: 0,
            maxLife: 1800 + Math.random() * 1400,
            size: 1.4 + Math.random() * 2.1,
            color: Math.random() > 0.4 ? '#fde047' : '#93c5fd',
          });
        }

        const heroX = w * 0.25;
        const heroY = h * 0.60;
        const bossX = w * 0.75;
        const bossY = h * 0.54;

        const nextProjs: Projectile[] = [];
        for (const p of projectilesRef.current) {
          const prevT = p.t;
          p.t += dt / p.duration;
          const t = Math.min(1, p.t);

          if (p.kind === 'slash') {
            ctx.save();
            ctx.strokeStyle = `rgba(56, 189, 248, ${1 - t * 0.85})`;
            ctx.shadowColor = '#2563eb';
            ctx.shadowBlur = 18;
            ctx.lineWidth = 6 * (1 - t * 0.4);
            ctx.beginPath();
            ctx.arc(bossX, bossY, 34 + t * 50, -Math.PI * 0.78, -Math.PI * 0.78 + Math.PI * 1.15 * Math.min(1, t * 1.7));
            ctx.stroke();

            ctx.strokeStyle = `rgba(254, 240, 138, ${1 - t})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(bossX - 56, bossY + 34);
            ctx.lineTo(bossX - 56 + 112 * Math.min(1, t * 1.9), bossY + 34 - 74 * Math.min(1, t * 1.9));
            ctx.stroke();
            ctx.restore();
            if (prevT < 0.35 && t >= 0.35) spawnBurst(bossX, bossY, '#38bdf8', 18);
          } else if (p.kind === 'beam' || p.kind === 'ult') {
            const isUlt = p.kind === 'ult';
            const alpha = t < 0.25 ? t * 4 : Math.max(0, 1 - (t - 0.25) / 0.75);
            ctx.save();
            ctx.strokeStyle = isUlt
              ? `rgba(250, 204, 21, ${alpha})`
              : `rgba(251, 191, 36, ${alpha})`;
            ctx.shadowColor = '#f59e0b';
            ctx.shadowBlur = isUlt ? 34 : 22;
            ctx.lineWidth = (isUlt ? 24 : 12) * alpha;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(heroX + 20, heroY - 10);
            ctx.lineTo(bossX, bossY);
            ctx.stroke();

            ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
            ctx.lineWidth = (isUlt ? 9 : 4.5) * alpha;
            ctx.beginPath();
            ctx.moveTo(heroX + 20, heroY - 10);
            ctx.lineTo(bossX, bossY);
            ctx.stroke();
            ctx.restore();
            if (prevT < 0.2 && t >= 0.2) spawnBurst(bossX, bossY, '#fde047', isUlt ? 38 : 22);
          } else if (p.kind === 'meteor') {
            [0, 0.14, 0.28].forEach((delay) => {
              const lt = Math.max(0, Math.min(1, (t - delay) / (1 - delay)));
              if (lt <= 0 || lt >= 1) return;
              const px = heroX + (bossX - heroX) * lt;
              const arc = Math.sin(lt * Math.PI) * Math.min(85, h * 0.28);
              const py = heroY + (bossY - heroY) * lt - arc;
              ctx.save();
              ctx.fillStyle = '#facc15';
              ctx.shadowColor = '#ea580c';
              ctx.shadowBlur = 16;
              ctx.beginPath();
              ctx.arc(px, py, 7.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            });
            if (prevT < 0.72 && t >= 0.72) spawnBurst(bossX, bossY, '#f97316', 22);
          } else if (p.kind === 'shield' || p.kind === 'parry') {
            const isParry = p.kind === 'parry';
            ctx.save();
            ctx.strokeStyle = isParry
              ? `rgba(250, 204, 21, ${1 - t})`
              : `rgba(74, 222, 128, ${1 - t})`;
            ctx.shadowColor = isParry ? '#facc15' : '#22c55e';
            ctx.shadowBlur = 22;
            ctx.lineWidth = isParry ? 6 : 4;
            ctx.beginPath();
            ctx.arc(heroX, heroY, 28 + t * 72, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            if (prevT < 0.15 && t >= 0.15) spawnBurst(heroX, heroY, isParry ? '#fde047' : '#4ade80', 20);
          } else if (p.kind === 'boss_hit') {
            const px = bossX + (heroX - bossX) * Math.min(1, t * 1.4);
            const py = bossY + (heroY - bossY) * Math.min(1, t * 1.4);
            ctx.save();
            ctx.strokeStyle = `rgba(239, 68, 68, ${1 - t})`;
            ctx.shadowColor = '#dc2626';
            ctx.shadowBlur = 20;
            ctx.lineWidth = 8.5 * (1 - t * 0.45);
            ctx.beginPath();
            ctx.moveTo(bossX - 15, bossY);
            ctx.lineTo(px, py);
            ctx.stroke();
            ctx.restore();
            if (prevT < 0.55 && t >= 0.55) spawnBurst(heroX, heroY, '#f87171', 18);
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
  const xpPct = Math.max(0, Math.min(100, (state.rpg.xp / Math.max(1, state.rpg.xpToNext)) * 100));
  const totalIntentDmg = intent.damage + difficultyBonus;
  const isArenaSingular = isSingular(state.linalg.matrix, 1e-2);

  const coachTip = getSmartCoachTip(state, intent, difficultyBonus);
  const dialogue = getBattleDialogue(state);

  return (
    <div
      onPointerDown={handleArenaParryPointerDown}
      className={`relative h-full min-h-[305px] w-full flex-1 overflow-hidden rounded-2xl border-[3px] border-[#e5b347] bg-[#382314] shadow-[0_6px_0_#1f1209,0_16px_36px_rgba(0,0,0,0.45)] sm:min-h-[360px] lg:min-h-[395px] ${
        parryState?.active ? 'cursor-pointer select-none ring-4 ring-[#4ade80]' : ''
      }`}
    >
      {/* 1. Bright Sunlit Royal Sky-Castle Arena Backdrop */}
      <img
        src="./art/dungeon_arena.jpg"
        alt="Sonnige Fantasy-Arena"
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center brightness-[1.04] saturate-[1.08]"
      />
      <div className="vignette-arena absolute inset-0" />

      {/* 2. Clean Responsive Unit Frames (Hero Left, Combo Center, Boss Right) */}
      <div className="relative z-20 grid grid-cols-2 items-start gap-1.5 px-2 pt-2 sm:flex sm:justify-between sm:gap-3 sm:px-4 sm:pt-3">
        {/* HERO UNIT FRAME */}
        <div className="min-w-0 rounded-xl border-2 border-[#fde047] bg-[#1e3a6d]/92 px-2.5 py-1.5 shadow-lg backdrop-blur-sm sm:w-[275px] sm:px-3 sm:py-2">
          <div className="flex items-center justify-between gap-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="shrink-0 rounded-md border border-[#fef08a] bg-gradient-to-b from-[#f59e0b] to-[#b45309] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold text-white shadow">
                LV.{state.rpg.level}
              </span>
              <span className="truncate font-display text-xs font-bold tracking-wide text-white drop-shadow sm:text-sm">
                {hero.className}
              </span>
            </div>
            {state.playerShield > 0 && (
              <motion.span
                key={`shd_${state.playerShield}`}
                initial={{ scale: 1.35 }}
                animate={{ scale: 1 }}
                className="flex shrink-0 items-center gap-0.5 rounded-md border border-[#86efac] bg-[#15803d] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white shadow"
              >
                <Shield className="h-3 w-3" /> {state.playerShield}
              </motion.span>
            )}
          </div>

          {/* HP Bar with Juicy Trailing Hit Bar */}
          <div className="relative mt-1.5 h-4.5 w-full overflow-hidden rounded-full border-2 border-[#93c5fd]/70 bg-[#0f1e3a]">
            <div
              className="absolute inset-y-0 left-0 bg-[#fef08a] transition-all duration-300"
              style={{ width: `${heroTrailPct}%` }}
            />
            <motion.div
              className="relative h-full bg-gradient-to-r from-[#16a34a] via-[#22c55e] to-[#4ade80]"
              initial={false}
              animate={{ width: `${heroHpPct}%` }}
              transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            />
            <div className="absolute inset-0 flex items-center justify-center gap-1 font-mono text-[10px] font-extrabold text-white drop-shadow">
              <Heart className="h-2.5 w-2.5 fill-current" /> {state.playerHp}/{state.playerMaxHp}
            </div>
          </div>

          {/* Subtle XP Bar + Starter Relic */}
          <div className="mt-1 flex items-center justify-between gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#0f1e3a]">
              <div
                className="h-full bg-gradient-to-r from-[#f59e0b] to-[#fde047] transition-all duration-300"
                style={{ width: `${xpPct}%` }}
              />
            </div>
            {state.rpg.relics.slice(0, 1).map((id) => {
              const r = RELICS[id];
              if (!r) return null;
              return (
                <span
                  key={id}
                  title={`${r.name}: ${r.description}`}
                  className="truncate rounded bg-[#78350f]/90 px-1.5 py-0.2 font-mono text-[8.5px] font-bold text-[#fef08a]"
                >
                  ★ {r.name}
                </span>
              );
            })}
          </div>
        </div>

        {/* CENTER: Live Combo Flame & Active Hazard Warnings (No Nerdy Stats!) */}
        <div className="hidden flex-col items-center gap-1.5 pt-1 md:flex">
          <AnimatePresence>
            {state.rpg.comboCount >= 2 && (
              <motion.div
                key={`combo_${state.rpg.comboCount}`}
                initial={{ scale: 0.6, y: -6, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                exit={{ scale: 0.7, opacity: 0 }}
                className="flex items-center gap-1.5 rounded-full border-2 border-[#fef08a] bg-gradient-to-r from-[#ea580c] via-[#f59e0b] to-[#ea580c] px-3.5 py-1 font-display text-sm font-extrabold tracking-wide text-white shadow-[0_4px_16px_rgba(245,158,11,0.7)]"
              >
                <Flame className="h-4 w-4 fill-[#fef08a] text-[#fef08a]" />
                <span>{state.rpg.comboCount}× COMBO!</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex flex-wrap items-center justify-center gap-1.5 font-display text-[11px]">
            {state.linalg.singularLock && (
              <span className="animate-pulse rounded-full border-2 border-[#fca5a5] bg-[#dc2626] px-2.5 py-0.5 font-bold text-white shadow">
                ⚠️ Matrix gesperrt (det=0) — spiel Rang-Rettung!
              </span>
            )}
            {state.analysis.divergenceStacks > 0 && (
              <span className="animate-pulse rounded-full border-2 border-[#fca5a5] bg-[#dc2626] px-2.5 py-0.5 font-bold text-white shadow">
                🔥 Divergenz-Fluch ×{state.analysis.divergenceStacks}
              </span>
            )}
            {state.analysis.epsilonWard && (
              <span className="rounded-full border-2 border-[#86efac] bg-[#16a34a] px-2.5 py-0.5 font-bold text-white shadow">
                🛡️ Parry-Fenster ×2 aktiv!
              </span>
            )}
            {state.analysis.chainRuleActive && (
              <span className="rounded-full border-2 border-[#fef08a] bg-[#d97706] px-2.5 py-0.5 font-bold text-white shadow">
                🔥 Nächster Zauber ×2!
              </span>
            )}
          </div>
        </div>

        {/* BOSS RAID FRAME */}
        <div className="min-w-0 rounded-xl border-2 border-[#fde047] bg-[#6e1c1c]/92 px-2.5 py-1.5 shadow-lg backdrop-blur-sm sm:w-[275px] sm:px-3 sm:py-2">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate font-display text-xs font-bold tracking-wide text-white drop-shadow sm:text-sm">
              {boss.name}
            </span>
            <div className="flex shrink-0 items-center gap-1">
              {state.bossShield > 0 && (
                <span className="flex items-center gap-0.5 rounded-md border border-[#93c5fd] bg-[#2563eb] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold text-white">
                  <Shield className="h-3 w-3" /> {state.bossShield}
                </span>
              )}
              <span className="flex items-center gap-0.5 rounded-md border border-[#fef08a] bg-[#991b1b] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold text-[#fef08a]">
                <Skull className="h-3 w-3" /> LV.{boss.level}
              </span>
            </div>
          </div>

          {/* Boss HP Bar with Trailing White Impact Chunk */}
          <div className="relative mt-1.5 h-4.5 w-full overflow-hidden rounded-full border-2 border-[#fca5a5]/70 bg-[#360d0d]">
            <div
              className="absolute inset-y-0 left-0 bg-[#fff8dc] transition-all duration-300"
              style={{ width: `${bossTrailPct}%` }}
            />
            <motion.div
              className="relative h-full bg-gradient-to-r from-[#dc2626] via-[#ef4444] to-[#f97316]"
              initial={false}
              animate={{ width: `${bossHpPct}%` }}
              transition={{ type: 'spring', stiffness: 240, damping: 24 }}
            />
            <div className="absolute inset-0 flex items-center justify-center font-mono text-[10px] font-extrabold text-white drop-shadow">
              {state.bossHp}/{state.bossMaxHp} HP
            </div>
          </div>

          {/* Clear Boss Next Move Badge */}
          <div className="mt-1 flex items-center justify-between gap-1 text-[10px] sm:text-[11px]">
            <div className="flex min-w-0 items-center gap-1 text-[#fef08a]">
              {intent.type === 'singular_lock' || intent.type === 'divergence_hazard' ? (
                <AlertTriangle className="h-3 w-3 shrink-0 animate-pulse text-[#fde047]" />
              ) : (
                <Swords className="h-3 w-3 shrink-0 text-[#fde047]" />
              )}
              <span className="truncate font-bold">{intent.name}</span>
            </div>
            <span className="shrink-0 rounded-md border border-[#fde047] bg-[#b91c1c] px-1.5 py-0.2 font-mono text-[10px] font-extrabold text-white shadow">
              {totalIntentDmg} DMG
            </span>
          </div>
        </div>
      </div>

      {/* Mobile Combo & Hazard Strip */}
      {(state.rpg.comboCount >= 2 ||
        state.linalg.singularLock ||
        state.analysis.divergenceStacks > 0 ||
        state.analysis.epsilonWard) && (
        <div className="relative z-20 mt-1 flex flex-wrap items-center justify-center gap-1 px-2 md:hidden">
          {state.rpg.comboCount >= 2 && (
            <span className="flex items-center gap-1 rounded-full border border-[#fef08a] bg-[#ea580c] px-2 py-0.5 font-display text-[10px] font-extrabold text-white shadow">
              🔥 {state.rpg.comboCount}× COMBO!
            </span>
          )}
          {state.linalg.singularLock && (
            <span className="animate-pulse rounded-full border border-[#fca5a5] bg-[#dc2626] px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-white">
              ⚠️ Matrix gesperrt!
            </span>
          )}
          {state.analysis.divergenceStacks > 0 && (
            <span className="animate-pulse rounded-full border border-[#fca5a5] bg-[#dc2626] px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-white">
              🔥 Fluch ×{state.analysis.divergenceStacks}
            </span>
          )}
          {state.analysis.epsilonWard && (
            <span className="rounded-full border border-[#86efac] bg-[#16a34a] px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-white">
              🛡️ Parry ×2
            </span>
          )}
        </div>
      )}

      {/* 3. BATTLEFIELD CHARACTERS + EXPRESSIVE COMIC SPEECH BUBBLES */}
      <div className="pointer-events-none absolute inset-0 z-10 flex items-end justify-between px-3 pb-10 sm:px-14 sm:pb-9 lg:px-20">
        {/* HERO SPRITE */}
        <motion.div
          key={`hero_act_${heroLunge}_${state.rpg.heroHitNonce}`}
          animate={
            heroLunge > 0
              ? { x: [0, 44, 0], scale: [1, 1.06, 1] }
              : state.rpg.heroHitNonce > 0
                ? { x: [0, -14, 10, -5, 0] }
                : undefined
          }
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex flex-col items-center"
        >
          {/* Hero Speech Bubble */}
          <AnimatePresence>
            {dialogue?.speaker === 'hero' && !parryState?.active && (
              <motion.div
                key={`hdlg_${dialogue.text}`}
                initial={{ opacity: 0, scale: 0.75, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.85 }}
                className="absolute -top-9 left-2 z-30 max-w-[165px] rounded-2xl rounded-bl-sm border-2 border-[#2563eb] bg-[#fffdf7] px-2.5 py-1 text-center font-display text-[10.5px] font-bold leading-tight text-[#1e3a8a] shadow-lg sm:-top-10 sm:max-w-[215px] sm:text-xs"
              >
                {dialogue.text}
              </motion.div>
            )}
          </AnimatePresence>

          {state.rpg.overdrive >= 100 && (
            <div className="absolute -inset-3 animate-pulse rounded-full bg-[#fde047]/35 blur-xl" />
          )}
          {state.playerShield > 0 && (
            <div className="absolute inset-1 rounded-full border-2 border-[#4ade80]/70 bg-[#4ade80]/15 shadow-[0_0_24px_rgba(74,222,128,0.4)]" />
          )}
          <img
            src={HERO_SPRITE_BY_CLASS[state.archetype]}
            alt={hero.className}
            className="animate-hero-breathe relative z-10 h-[138px] w-auto select-none object-contain drop-shadow-[0_12px_16px_rgba(0,0,0,0.75)] sm:h-[225px] lg:h-[258px]"
          />
          <div className="-mt-3 h-4 w-24 rounded-full bg-black/55 blur-md sm:-mt-4 sm:h-5 sm:w-36" />
        </motion.div>

        {/* BOSS SPRITE */}
        <motion.div
          key={`boss_act_${state.rpg.bossHitNonce}_${parryState?.active ? 'windup' : 'idle'}`}
          animate={
            parryState?.active
              ? { x: [0, -28], scale: [1, 1.08] }
              : state.rpg.bossHitNonce > 0
                ? { x: [0, 18, -10, 5, 0], rotate: [0, 4, -2, 0] }
                : undefined
          }
          transition={{ duration: parryState?.active ? 0.75 : 0.28 }}
          className="relative flex flex-col items-center"
        >
          {/* Boss Speech Bubble */}
          <AnimatePresence>
            {dialogue?.speaker === 'boss' && !parryState?.active && (
              <motion.div
                key={`bdlg_${dialogue.text}`}
                initial={{ opacity: 0, scale: 0.75, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.85 }}
                className="absolute -top-9 right-2 z-30 max-w-[165px] rounded-2xl rounded-br-sm border-2 border-[#dc2626] bg-[#fffdf7] px-2.5 py-1 text-center font-display text-[10.5px] font-bold leading-tight text-[#7f1d1d] shadow-lg sm:-top-10 sm:max-w-[215px] sm:text-xs"
              >
                {dialogue.text}
              </motion.div>
            )}
          </AnimatePresence>

          <div
            className={`absolute -inset-3 rounded-full blur-xl ${
              isArenaSingular || parryState?.active
                ? 'animate-pulse bg-[#ef4444]/35'
                : 'bg-[#f59e0b]/20'
            }`}
          />
          <img
            src={BOSS_SPRITE_BY_SIGIL[boss.sigil]}
            alt={boss.name}
            className={`animate-boss-hover relative z-10 h-[148px] w-auto select-none object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.8)] transition-all duration-100 sm:h-[245px] lg:h-[280px] ${
              bossFlash ? 'brightness-[2.2] contrast-[1.25]' : ''
            }`}
          />
          <div className="-mt-3 h-4 w-32 rounded-full bg-black/60 blur-md sm:-mt-4 sm:h-6 sm:w-48" />
        </motion.div>
      </div>

      {/* 4. REAL-TIME CANVAS SPELL VFX & SPARKLES */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      />

      {/* 5. FAIR & EXCITING TOUCH/KEYBOARD PARRY OVERLAY */}
      <AnimatePresence>
        {parryState?.active && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/50 px-3 backdrop-blur-[2px]"
          >
            <div className="panel-iron w-full max-w-md rounded-2xl p-3.5 text-center sm:p-4">
              <div className="font-display text-xs font-bold uppercase tracking-wider text-[#fca5a5]">
                ⚔️ {parryState.bossAttackName} ({parryState.incomingDmg} DMG)
              </div>
              <div className="mt-0.5 font-display text-base font-extrabold tracking-wide text-[#fff8dc] sm:text-xl">
                {parryPhase === 'windup' ? (
                  <span className="animate-pulse text-[#fde047]">BEREIT MACHEN...</span>
                ) : (
                  <>
                    <span className="text-[#4ade80]">JETZT TIPPEN</span> IM GRÜNEN FELD!
                  </>
                )}
              </div>

              {/* Bright Clear Parry Gauge */}
              <div className="relative mt-2.5 h-11 w-full overflow-hidden rounded-xl border-[3px] border-[#fde047] bg-[#1e120a] shadow-inner">
                {/* Guard outer window */}
                <div
                  className="absolute inset-y-0 bg-[#facc15]/30"
                  style={{
                    left: `${Math.max(0, (parryState.zoneCenter - parryState.zoneHalfWidth * 2.15) * 100)}%`,
                    width: `${Math.min(100, parryState.zoneHalfWidth * 4.3 * 100)}%`,
                  }}
                />
                {/* Perfect green parry window */}
                <div
                  className="absolute inset-y-0 border-x-2 border-[#86efac] bg-[#16a34a]/80 shadow-[0_0_24px_rgba(74,222,128,0.8)]"
                  style={{
                    left: `${Math.max(0, (parryState.zoneCenter - parryState.zoneHalfWidth) * 100)}%`,
                    width: `${Math.min(100, parryState.zoneHalfWidth * 2 * 100)}%`,
                  }}
                >
                  <div className="flex h-full items-center justify-center font-display text-xs font-extrabold tracking-wider text-white">
                    PARRY!
                  </div>
                </div>

                {/* Moving Bright Pointer */}
                <div
                  className="absolute inset-y-0 w-3 -translate-x-1/2 rounded-full bg-gradient-to-b from-white via-[#fef08a] to-[#f97316] shadow-[0_0_16px_#fff]"
                  style={{ left: `${parryCursor * 100}%` }}
                />
              </div>

              <div className="mt-2.5 flex items-center justify-center gap-2">
                <span className="rounded-xl border-2 border-[#86efac] border-b-4 border-b-[#166534] bg-gradient-to-b from-[#22c55e] to-[#16a34a] px-5 py-1.5 font-display text-sm font-extrabold text-white shadow">
                  🛡️ ÜBERALL TIPPEN / SPACE!
                </span>
              </div>
              <div className="mt-1.5 font-mono text-[10px] font-bold text-[#f2d9aa]">
                Perfekt = <span className="text-[#86efac]">0 Schaden + 12 Konter-Schaden!</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 6. BOTTOM-CENTER FRIENDLY SMART-COACH BAR (Dismissible!) */}
      {showTips && !parryState?.active && (
        <div className="absolute bottom-1.5 left-1/2 z-20 w-[95%] max-w-2xl -translate-x-1/2 sm:bottom-2">
          <div
            className={`flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-1 font-display text-[10.5px] font-bold leading-tight shadow-lg backdrop-blur-md sm:rounded-full sm:px-4 sm:py-1.5 sm:text-xs ${
              coachTip.tone === 'gold'
                ? 'border-[#fef08a] bg-[#b45309]/95 text-white'
                : coachTip.tone === 'crimson'
                  ? 'border-[#fca5a5] bg-[#b91c1c]/95 text-white'
                  : coachTip.tone === 'emerald'
                    ? 'border-[#86efac] bg-[#15803d]/95 text-white'
                    : 'border-[#93c5fd] bg-[#1e3a8a]/92 text-white'
            }`}
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[#fef08a]" />
              <span>{coachTip.text}</span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismissTips();
              }}
              className="shrink-0 rounded-full p-0.5 text-white/80 hover:bg-black/20 hover:text-white"
              title="Tipps ausblenden"
              aria-label="Tipps ausblenden"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
