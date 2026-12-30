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
        className="panel-iron w-full max-w-md rounded-xl p-6"
      >
        <div className="mb-3 flex items-center gap-2 text-[#ebd08d]">
          <Sparkles className="h-4 w-4 text-[#f2c45a]" />
          <span className="font-mono text-xs font-bold uppercase tracking-widest">
            EIGENWERT-DUELL // CHAR. POLYNOM
          </span>
        </div>

        <h3 className="font-display text-lg font-bold text-[#f7ebd2]">
          Wähle einen echten Eigenwert λ von A
        </h3>
        <p className="mt-1 font-serif text-sm text-[#c7b08a]">
          Treffer gewährt <span className="font-bold text-[#65c6bf]">+2 Mana</span> &amp;{' '}
          <span className="font-bold text-[#f2c45a]">20+ CRIT DMG</span>!
        </p>

        {/* Matrix & Characteristic Polynomial */}
        <div className="my-4 space-y-2.5 rounded-lg border border-[#4d3923] bg-[#0e0b09] p-4 text-center">
          <div className="text-[#a9f2ec]">
            <KaTeXMath latex={`A = ${formatMatrixLatex(challenge.matrix, 1)}`} displayMode />
          </div>
          <div className="border-t border-[#3b2c1c] pt-2.5 text-[#f5d07a]">
            <KaTeXMath latex={challenge.polyLatex} />
          </div>
          <div className="font-mono text-[11px] text-[#baa684]">
            Tipp: tr(A) = λ₁ + λ₂ = {fmtNum(challenge.trace)} &nbsp;·&nbsp; det(A) = λ₁·λ₂ ={' '}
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
              className="group flex flex-col items-center justify-center rounded-lg border-2 border-[#7c5c2b] bg-[#1c140e] py-3 font-mono text-lg font-extrabold text-[#f5e7cb] transition hover:scale-[1.03] hover:border-[#ebd08d] hover:bg-[#30200d] active:scale-95"
            >
              <span className="text-[10px] font-normal text-[#bfa782]">λ =</span>
              <span>{fmtNum(opt)}</span>
            </button>
          ))}
        </div>
      </motion.div>
    </div>
  );
};
