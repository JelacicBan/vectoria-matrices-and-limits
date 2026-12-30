import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Crown, Shield, Skull, Swords } from 'lucide-react';
import type { BossDef, BossIntent, RaidLogEntry } from '../game/types';
import { KaTeXMath } from './KaTeXMath';

interface BossSigilProps {
  boss: BossDef;
  hp: number;
  maxHp: number;
  shield: number;
  intent: BossIntent;
  difficultyBonus: number;
  hitNonce: number;
  raidLog: RaidLogEntry[];
}

export const BossSigil: React.FC<BossSigilProps> = ({
  boss,
  hp,
  maxHp,
  shield,
  intent,
  difficultyBonus,
  hitNonce,
  raidLog,
}) => {
  const hpPct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  const totalIntentDmg = intent.damage + difficultyBonus;

  return (
    <motion.div
      key={`boss_recoil_${hitNonce}`}
      animate={hitNonce > 0 ? { x: [0, 8, -7, 4, 0], scale: [1, 0.985, 1] } : undefined}
      transition={{ duration: 0.24 }}
      className="flex flex-col justify-between rounded-xl border border-rose-500/35 bg-[#0d1322]/92 p-3 shadow-xl backdrop-blur-md"
    >
      {/* Header + Boss Portrait */}
      <div className="flex items-start gap-3">
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-rose-500/45 bg-[#090d18] shadow-[0_0_20px_rgba(244,63,94,0.18)]">
          <svg viewBox="0 0 64 64" className="h-11 w-11">
            {boss.sigil === 'golem' && (
              <g>
                <motion.polygon
                  animate={{ y: [0, -2, 0] }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                  points="32,8 52,20 48,48 32,56 16,48 12,20"
                  fill="rgba(34,211,238,0.15)"
                  stroke="#38bdf8"
                  strokeWidth="2.2"
                />
                <circle cx="24" cy="28" r="3.2" fill="#f43f5e" />
                <circle cx="40" cy="28" r="3.2" fill="#f43f5e" />
                <path d="M23 40 H41" stroke="#22d3ee" strokeWidth="2.2" strokeLinecap="round" />
              </g>
            )}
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
                <circle cx="32" cy="32" r="4.5" fill="#f43f5e" />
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
                  fill="rgba(244,63,94,0.18)"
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
          <span className="absolute -bottom-1.5 -right-1.5 flex items-center gap-0.5 rounded border border-rose-400/70 bg-rose-950 px-1.5 py-0.2 font-mono text-[9px] font-extrabold text-rose-200 shadow">
            {boss.tier === 'world_boss' ? <Crown className="h-2.5 w-2.5 text-amber-300" /> : <Skull className="h-2.5 w-2.5" />}
            LV.{boss.level}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-[9.5px] font-semibold uppercase tracking-widest text-rose-400">
              {boss.title}
            </span>
            {shield > 0 && (
              <span className="flex shrink-0 items-center gap-1 rounded border border-cyan-500/40 bg-cyan-950/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                <Shield className="h-3 w-3" /> {shield}
              </span>
            )}
          </div>
          <h2 className="truncate font-display text-sm font-bold tracking-wide text-slate-50">
            {boss.name}
          </h2>

          {/* Raid Boss HP Bar */}
          <div className="mt-1.5">
            <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-slate-900 ring-1 ring-rose-500/40">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-rose-700 via-rose-500 to-amber-500"
                initial={false}
                animate={{ width: `${hpPct}%` }}
                transition={{ type: 'spring', stiffness: 220, damping: 28 }}
              />
              <div className="absolute inset-0 flex items-center justify-center font-mono text-[9.5px] font-extrabold text-white drop-shadow">
                {hp} / {maxHp} HP
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Boss Spell Cast Bar */}
      <div className="mt-2.5 rounded-lg border border-rose-500/35 bg-rose-950/25 p-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-rose-300">
            {intent.type === 'singular_lock' || intent.type === 'divergence_hazard' ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 animate-pulse" />
            ) : (
              <Swords className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="truncate font-display text-xs font-bold tracking-wide">
              CAST: {intent.name}
            </span>
          </div>
          <span className="shrink-0 rounded border border-rose-500/50 bg-rose-950/90 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-200">
            {totalIntentDmg} DMG
          </span>
        </div>

        <p className="mt-1 text-[10.5px] leading-snug text-slate-300">{intent.description}</p>

        <div className="mt-1.5 flex items-center justify-between rounded border border-rose-500/20 bg-[#070a12]/90 px-2 py-0.5 text-rose-200">
          <div className="katex-compact">
            <KaTeXMath latex={intent.formulaLatex} />
          </div>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[8.5px] font-semibold uppercase ${
              intent.phase === 'linalg'
                ? 'bg-cyan-950/90 text-cyan-300'
                : 'bg-amber-950/90 text-amber-300'
            }`}
          >
            {intent.phase === 'linalg' ? 'LINALG' : 'ANALYSIS'}
          </span>
        </div>
      </div>

      {/* Compact MMORPG Live Raid Combat Log */}
      {raidLog.length > 0 && (
        <div className="mt-2 space-y-0.5 rounded-lg border border-slate-800/90 bg-[#070a12]/80 px-2.5 py-1.5 font-mono text-[10px]">
          {raidLog.slice(0, 3).map((entry) => {
            const cls =
              entry.tone === 'gold'
                ? 'text-amber-300'
                : entry.tone === 'crimson'
                  ? 'text-rose-300'
                  : entry.tone === 'emerald'
                    ? 'text-emerald-300'
                    : entry.tone === 'amber'
                      ? 'text-amber-200'
                      : 'text-cyan-200';
            return (
              <div key={entry.id} className={`truncate ${cls}`}>
                <span className="mr-1.5 text-slate-600">[T{entry.turn}]</span>
                {entry.text}
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
};
