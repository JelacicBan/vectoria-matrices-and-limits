import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Compass, Sigma, X } from 'lucide-react';
import type { BossDef, GameState } from '../game/types';
import { MathStageAnalysis } from './MathStageAnalysis';
import { MathStageLinAlg } from './MathStageLinAlg';

interface MathLensModalProps {
  open: boolean;
  onClose: () => void;
  state: GameState;
  boss: BossDef;
  onSelectX0: (x0: number) => void;
}

export const MathLensModal: React.FC<MathLensModalProps> = ({
  open,
  onClose,
  state,
  boss,
  onSelectX0,
}) => {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            className="panel-iron max-h-[90dvh] w-full max-w-5xl overflow-y-auto rounded-xl p-3.5 sm:p-5"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#4d3923] pb-2.5">
              <div>
                <h2 className="font-display text-base font-bold tracking-wider text-[#f5e7cb]">
                  ARKANE MATHEMATIK-LINSE // LIVE STAGE
                </h2>
                <p className="font-mono text-[11px] text-[#baa684]">
                  Echtzeit-Visualisierung der aktiven 2×2-Matrix A &amp; Analysis-Kurve f(x)
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded border border-[#614a2f] bg-[#1a130d] p-1.5 text-[#d9c49e] transition hover:border-[#ebd08d] hover:text-white"
                aria-label="Linse schließen"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="flex flex-col">
                <div className="mb-1.5 flex items-center gap-1.5 font-mono text-xs font-bold text-[#65c6bf]">
                  <Compass className="h-3.5 w-3.5" /> Linear Algebra 1 (det, Eigenvektoren)
                </div>
                <div className="h-[290px] w-full overflow-hidden rounded-lg border border-[#4d3923]">
                  <MathStageLinAlg stage={state.linalg} bossMatrix={boss.bossMatrix} />
                </div>
              </div>

              <div className="flex flex-col">
                <div className="mb-1.5 flex items-center gap-1.5 font-mono text-xs font-bold text-[#e8b35a]">
                  <Sigma className="h-3.5 w-3.5" /> Analysis 1 (Tangente, ε-δ, Reihen)
                </div>
                <div className="h-[290px] w-full overflow-hidden rounded-lg border border-[#4d3923]">
                  <MathStageAnalysis
                    stage={state.analysis}
                    interactive={state.sandboxMode}
                    onSelectX0={onSelectX0}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
