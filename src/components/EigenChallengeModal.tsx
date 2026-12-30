import React from 'react';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { fmtNum, formatMatrixLatex } from '../math/linalg';
import type { EigenChallengeState } from '../game/types';
import { KaTeXMath } from './KaTeXMath';

interface EigenChallengeModalProps {
  challenge: EigenChallengeState;
  onSelect: (lambda: number) => void;
}

export const EigenChallengeModal: React.FC<EigenChallengeModalProps> = ({
  challenge,
  onSelect,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md rounded-2xl border border-cyan-400/50 bg-[#0d1322] p-6 shadow-[0_0_50px_rgba(34,211,238,0.22)]"
      >
        <div className="mb-3 flex items-center gap-2 text-cyan-300">
          <Sparkles className="h-4 w-4" />
          <span className="font-mono text-xs font-bold uppercase tracking-widest">
            CHARACTERISTIC POLYNOMIAL CHECK
          </span>
        </div>

        <h3 className="font-display text-lg font-bold text-slate-50">
          Select a valid eigenvalue λ of matrix A
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          Correct match grants <span className="font-semibold text-cyan-300">+2 Energy</span> &amp;{' '}
          <span className="font-semibold text-emerald-300">20 CRIT DMG</span>.
        </p>

        {/* Matrix & Characteristic Polynomial */}
        <div className="my-4 space-y-2.5 rounded-xl border border-slate-700/80 bg-[#070a12] p-4 text-center">
          <div className="text-cyan-200">
            <KaTeXMath latex={`A = ${formatMatrixLatex(challenge.matrix, 1)}`} displayMode />
          </div>
          <div className="border-t border-slate-800 pt-2.5 text-amber-200">
            <KaTeXMath latex={challenge.polyLatex} />
          </div>
          <div className="font-mono text-[11px] text-slate-400">
            Hint: tr(A) = λ₁ + λ₂ = {fmtNum(challenge.trace)} &nbsp;·&nbsp; det(A) = λ₁·λ₂ ={' '}
            {fmtNum(challenge.det)}
          </div>
        </div>

        {/* 3 Candidate Buttons */}
        <div className="grid grid-cols-3 gap-3">
          {challenge.options.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onSelect(opt)}
              className="group flex flex-col items-center justify-center rounded-xl border border-cyan-500/40 bg-slate-900/90 py-3.5 font-mono text-lg font-bold text-cyan-200 transition hover:scale-[1.03] hover:border-cyan-300 hover:bg-cyan-950/70 hover:text-white active:scale-95"
            >
              <span className="text-[10px] font-normal text-slate-400 group-hover:text-cyan-300">
                λ =
              </span>
              <span>{fmtNum(opt)}</span>
            </button>
          ))}
        </div>
      </motion.div>
    </div>
  );
};
