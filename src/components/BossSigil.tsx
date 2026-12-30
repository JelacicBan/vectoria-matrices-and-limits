import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Shield, Swords } from 'lucide-react';
import type { BossDef, BossIntent } from '../game/types';
import { KaTeXMath } from './KaTeXMath';

interface BossSigilProps {
  boss: BossDef;
  hp: number;
  maxHp: number;
  shield: number;
  intent: BossIntent;
  difficultyBonus: number;
}

export const BossSigil: React.FC<BossSigilProps> = ({
  boss,
  hp,
  maxHp,
  shield,
  intent,
  difficultyBonus,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  const totalIntentDmg = intent.damage + difficultyBonus;

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-700/70 bg-[#0d1322]/90 p-3.5 shadow-xl backdrop-blur-md">
      {/* Header + Sigil */}
      <div className="flex items-start gap-3">
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-rose-500/35 bg-[#090d18]">
          <svg viewBox="0 0 64 64" className="h-11 w-11">
            {boss.sigil === 'determinant' && (
              <g>
                <motion.polygon
                  animate={{ rotate: [0, 6, 0, -6, 0] }}
                  transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                  points="14,48 26,14 52,18 40,52"
                  fill="rgba(34,211,238,0.14)"
                  stroke="#22d3ee"
                  strokeWidth="2"
                  style={{ transformOrigin: '32px 32px' }}
                />
                <line x1="12" y1="52" x2="54" y2="12" stroke="#f43f5e" strokeWidth="2" strokeDasharray="4 3" />
                <circle cx="32" cy="32" r="4" fill="#f43f5e" />
              </g>
            )}
            {boss.sigil === 'series' && (
              <g>
                {[12, 22, 32, 42, 52].map((x, idx) => (
                  <motion.rect
                    key={x}
                    x={x - 3}
                    y={50 - (idx + 1) * 8}
                    width="6"
                    height={(idx + 1) * 8}
                    rx="1.5"
                    fill={idx === 4 ? '#f43f5e' : '#f59e0b'}
                    animate={{ opacity: [0.55, 1, 0.55] }}
                    transition={{ duration: 1.8, delay: idx * 0.15, repeat: Infinity }}
                  />
                ))}
              </g>
            )}
            {boss.sigil === 'warden' && (
              <g>
                <motion.circle
                  cx="32"
                  cy="32"
                  r="22"
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="1.8"
                  strokeDasharray="8 4"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
                  style={{ transformOrigin: '32px 32px' }}
                />
                <motion.polygon
                  points="32,12 50,44 14,44"
                  fill="rgba(244,63,94,0.16)"
                  stroke="#f59e0b"
                  strokeWidth="2"
                  animate={{ scale: [0.96, 1.04, 0.96] }}
                  transition={{ duration: 3, repeat: Infinity }}
                  style={{ transformOrigin: '32px 32px' }}
                />
                <circle cx="32" cy="33" r="4.5" fill="#10b981" />
              </g>
            )}
          </svg>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-[10px] font-semibold uppercase tracking-widest text-rose-400">
              {boss.title}
            </span>
            {shield > 0 && (
              <span className="flex shrink-0 items-center gap-1 rounded border border-cyan-500/40 bg-cyan-950/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                <Shield className="h-3 w-3" /> {shield}
              </span>
            )}
          </div>
          <h2 className="truncate font-display text-sm font-bold tracking-wide text-slate-50 sm:text-base">
            {boss.name}
          </h2>

          {/* HP Bar */}
          <div className="mt-2">
            <div className="mb-1 flex items-center justify-between font-mono text-[11px]">
              <span className="text-slate-400">HP</span>
              <span className="font-bold text-rose-200">
                {hp} / {maxHp}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900 ring-1 ring-slate-700/80">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500"
                initial={false}
                animate={{ width: `${hpPct}%` }}
                transition={{ type: 'spring', stiffness: 220, damping: 28 }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Telegraphed Intent Panel */}
      <div className="mt-3 rounded-lg border border-rose-500/35 bg-rose-950/25 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-rose-300">
            {intent.type === 'singular_lock' || intent.type === 'divergence_hazard' ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 animate-pulse" />
            ) : (
              <Swords className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="font-display text-xs font-bold tracking-wide">
              NEXT INTENT: {intent.name}
            </span>
          </div>
          <span className="shrink-0 rounded border border-rose-500/50 bg-rose-950/90 px-2 py-0.5 font-mono text-xs font-bold text-rose-200">
            {totalIntentDmg} DMG
          </span>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2">
          <p className="text-[11px] leading-snug text-slate-300">{intent.description}</p>
        </div>

        <div className="mt-1.5 flex items-center justify-between rounded border border-rose-500/20 bg-[#070a12]/90 px-2.5 py-1 text-rose-200">
          <div className="katex-compact">
            <KaTeXMath latex={intent.formulaLatex} />
          </div>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${
              intent.phase === 'linalg'
                ? 'bg-cyan-950/90 text-cyan-300'
                : 'bg-amber-950/90 text-amber-300'
            }`}
          >
            {intent.phase === 'linalg' ? 'LINALG PHASE' : 'ANALYSIS PHASE'}
          </span>
        </div>
      </div>
    </div>
  );
};
