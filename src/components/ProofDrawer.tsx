import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, X } from 'lucide-react';
import type { ProofEntry } from '../game/types';
import { KaTeXMath } from './KaTeXMath';

interface ProofDrawerProps {
  open: boolean;
  onClose: () => void;
  entries: ProofEntry[];
}

const OUTCOME_BADGE: Record<ProofEntry['outcome'], { label: string; cls: string }> = {
  crit: { label: 'THEOREM CRIT', cls: 'border-emerald-500/50 bg-emerald-950/70 text-emerald-300' },
  counter: { label: 'COUNTERED', cls: 'border-emerald-500/50 bg-emerald-950/70 text-emerald-300' },
  shield: { label: 'INVARIANT', cls: 'border-cyan-500/50 bg-cyan-950/70 text-cyan-300' },
  fizzle: { label: 'FIZZLE / ERR', cls: 'border-rose-500/50 bg-rose-950/70 text-rose-300' },
  success: { label: 'EVALUATED', cls: 'border-slate-600/60 bg-slate-800/70 text-slate-300' },
};

export const ProofDrawer: React.FC<ProofDrawerProps> = ({ open, onClose, entries }) => {
  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Subtle click-away backdrop on narrow viewports */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] lg:bg-transparent lg:backdrop-blur-none"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="fixed bottom-0 right-0 top-0 z-50 flex w-full max-w-md flex-col border-l border-slate-700/70 bg-[#0b101b]/95 shadow-2xl backdrop-blur-xl"
            aria-label="Mathematical Proof Drawer"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-950/50 text-cyan-300">
                  <BookOpen className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold tracking-wider text-slate-100">
                    PROOF LEDGER // Q.E.D.
                  </h2>
                  <p className="font-mono text-[11px] text-slate-400">
                    Exact deterministic derivations for exam review
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-700/70 bg-slate-900 p-1.5 text-slate-400 transition hover:border-slate-500 hover:text-slate-100"
                aria-label="Close Proof Drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Proof Entries */}
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {entries.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-center text-sm text-slate-400">
                  Play any card to inspect its exact mathematical proof here.
                </div>
              ) : (
                entries.map((entry) => {
                  const badge = OUTCOME_BADGE[entry.outcome];
                  const accentBorder =
                    entry.discipline === 'rpg'
                      ? 'border-l-yellow-400'
                      : entry.discipline === 'linalg'
                        ? 'border-l-cyan-400'
                        : entry.discipline === 'analysis'
                          ? 'border-l-amber-400'
                          : 'border-l-rose-500';
                  return (
                    <div
                      key={entry.id}
                      className={`rounded-xl border border-slate-800/90 border-l-2 ${accentBorder} bg-slate-900/75 p-3.5 shadow-sm`}
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-slate-500">
                            T{entry.turn}
                          </span>
                          <span className="font-display text-xs font-bold tracking-wide text-slate-100">
                            {entry.cardName}
                          </span>
                        </div>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <p className="mb-2 text-xs leading-relaxed text-slate-300">
                        {entry.summary}
                      </p>

                      {entry.linesLatex.length > 0 && (
                        <div className="space-y-1.5 overflow-x-auto rounded-lg border border-slate-800 bg-[#070a12] px-3 py-2 text-slate-100">
                          {entry.linesLatex.map((line, idx) => (
                            <div key={idx} className="katex-compact">
                              <KaTeXMath latex={line} />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
