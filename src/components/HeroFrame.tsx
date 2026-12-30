import React from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Crown,
  Flame,
  Gem,
  Heart,
  Shield,
  Sparkles,
  Sword,
} from 'lucide-react';
import { HERO_CLASSES, RELICS } from '../data/rpg';
import type { GameState, RelicDef } from '../game/types';

interface HeroFrameProps {
  state: GameState;
}

function RelicIcon({ icon, className }: { icon: RelicDef['icon']; className?: string }) {
  switch (icon) {
    case 'sword':
      return <Sword className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'gem':
      return <Gem className={className} />;
    case 'crown':
      return <Crown className={className} />;
  }
}

export const HeroFrame: React.FC<HeroFrameProps> = ({ state }) => {
  const hero = HERO_CLASSES[state.archetype];
  const hpPct = Math.max(0, Math.min(100, (state.playerHp / Math.max(1, state.playerMaxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (state.rpg.xp / Math.max(1, state.rpg.xpToNext)) * 100));

  const accentBorder =
    hero.accent === 'cyan'
      ? 'border-cyan-500/45'
      : hero.accent === 'amber'
        ? 'border-amber-500/45'
        : 'border-emerald-500/45';

  const hpBarGradient =
    hpPct > 55
      ? 'from-emerald-600 via-emerald-500 to-teal-400'
      : hpPct > 28
        ? 'from-amber-600 via-amber-500 to-yellow-400'
        : 'from-rose-700 via-rose-500 to-orange-500';

  return (
    <motion.div
      key={`hero_hit_${state.rpg.heroHitNonce}`}
      animate={state.rpg.heroHitNonce > 0 ? { x: [0, -6, 6, -3, 0] } : undefined}
      transition={{ duration: 0.28 }}
      className={`rounded-xl border ${accentBorder} bg-[#0d1322]/92 p-3 shadow-xl backdrop-blur-md`}
    >
      <div className="flex items-center gap-3">
        {/* Hero Class Portrait Crest */}
        <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-[#080c17]">
          <svg viewBox="0 0 48 48" className="h-9 w-9">
            {state.archetype === 'spectral_vanguard' && (
              <g>
                <path
                  d="M24 5 L39 11 V23 C39 33 32 40 24 43 C16 40 9 33 9 23 V11 Z"
                  fill="rgba(34,211,238,0.16)"
                  stroke="#22d3ee"
                  strokeWidth="2"
                />
                <path d="M16 28 L24 14 L32 28 Z" fill="none" stroke="#67e8f9" strokeWidth="1.8" />
                <circle cx="24" cy="24" r="3" fill="#34d399" />
              </g>
            )}
            {state.archetype === 'series_architect' && (
              <g>
                <circle cx="24" cy="24" r="17" fill="rgba(245,158,11,0.14)" stroke="#f59e0b" strokeWidth="2" />
                <path d="M15 16 H33 L24 24 L33 32 H15 L24 24 Z" fill="rgba(251,191,36,0.28)" stroke="#fde68a" strokeWidth="1.6" />
              </g>
            )}
            {state.archetype === 'mixed_exam' && (
              <g>
                <polygon
                  points="24,6 41,24 24,42 7,24"
                  fill="rgba(16,185,129,0.16)"
                  stroke="#10b981"
                  strokeWidth="2"
                />
                <circle cx="24" cy="24" r="7" fill="none" stroke="#22d3ee" strokeWidth="1.8" />
                <circle cx="24" cy="24" r="2.5" fill="#fbbf24" />
              </g>
            )}
          </svg>
          {/* Level Badge */}
          <span className="absolute -bottom-1.5 -right-1.5 rounded border border-amber-400/70 bg-amber-950 px-1.5 py-0.2 font-mono text-[9px] font-extrabold text-amber-200 shadow">
            LV.{state.rpg.level}
          </span>
        </div>

        {/* Name, HP Bar, XP Bar */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 truncate">
              <span className="truncate font-display text-xs font-bold tracking-wide text-slate-50">
                {hero.className}
              </span>
              {state.rpg.attackBonus > 0 && (
                <span className="rounded bg-amber-500/20 px-1 py-0.5 font-mono text-[9px] font-bold text-amber-300">
                  +{state.rpg.attackBonus} ATK
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {state.rpg.comboCount >= 2 && (
                <span className="flex items-center gap-0.5 rounded border border-amber-400/60 bg-amber-950/80 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-200">
                  <Sparkles className="h-2.5 w-2.5" /> ×{state.rpg.comboCount}
                </span>
              )}
              <span
                className={`flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                  state.playerShield > 0
                    ? 'border-emerald-400/60 bg-emerald-950/80 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                <Shield className="h-3 w-3" /> {state.playerShield}
              </span>
            </div>
          </div>

          {/* HP Bar */}
          <div className="mt-1.5">
            <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-slate-900 ring-1 ring-slate-700/80">
              <motion.div
                className={`h-full rounded-full bg-gradient-to-r ${hpBarGradient}`}
                initial={false}
                animate={{ width: `${hpPct}%` }}
                transition={{ type: 'spring', stiffness: 220, damping: 28 }}
              />
              <div className="absolute inset-0 flex items-center justify-center gap-1 font-mono text-[9.5px] font-extrabold text-white drop-shadow">
                <Heart className="h-2.5 w-2.5 text-white" />
                {state.playerHp} / {state.playerMaxHp} HP
              </div>
            </div>
          </div>

          {/* XP Bar */}
          <div className="mt-1 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-900">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-300"
                style={{ width: `${xpPct}%` }}
              />
            </div>
            <span className="font-mono text-[9px] text-amber-300/80">
              XP {state.rpg.xp}/{state.rpg.xpToNext}
            </span>
          </div>
        </div>
      </div>

      {/* Equipped Relics Strip */}
      <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {state.rpg.relics.map((relicId) => {
            const relic = RELICS[relicId];
            if (!relic) return null;
            const rarityCls =
              relic.rarity === 'legendary'
                ? 'border-amber-400/70 bg-amber-950/70 text-amber-200'
                : relic.rarity === 'epic'
                  ? 'border-cyan-400/60 bg-cyan-950/60 text-cyan-200'
                  : 'border-emerald-500/45 bg-emerald-950/50 text-emerald-200';
            return (
              <span
                key={relic.id}
                title={`${relic.name}: ${relic.description}`}
                className={`flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${rarityCls}`}
              >
                <RelicIcon icon={relic.icon} className="h-2.5 w-2.5" />
                <span className="max-w-[96px] truncate">{relic.name}</span>
              </span>
            );
          })}
        </div>
        <span className="shrink-0 font-mono text-[9px] text-slate-400" title={hero.passiveDesc}>
          Passive: <span className="text-slate-200">{hero.passiveName}</span>
        </span>
      </div>
    </motion.div>
  );
};
