import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { FloatingFX } from '../game/types';

interface FXLayerProps {
  fxQueue: FloatingFX[];
  onExpire: (id: string) => void;
  hitstopNonce: number;
}

const TONE_CLASSES: Record<FloatingFX['tone'], string> = {
  cyan: 'text-cyan-300 drop-shadow-[0_0_16px_rgba(34,211,238,0.85)]',
  amber: 'text-amber-300 drop-shadow-[0_0_16px_rgba(245,158,11,0.85)]',
  crimson: 'text-rose-400 drop-shadow-[0_0_16px_rgba(244,63,94,0.9)]',
  emerald: 'text-emerald-300 drop-shadow-[0_0_18px_rgba(16,185,129,0.9)]',
  gold: 'text-yellow-300 drop-shadow-[0_0_24px_rgba(251,191,36,0.95)]',
};

const TARGET_POS: Record<FloatingFX['target'], string> = {
  boss: 'top-[16%] left-[52%] -translate-x-1/2',
  stage: 'top-[46%] left-1/2 -translate-x-1/2',
  player: 'bottom-[24%] left-[22%] -translate-x-1/2',
};

const FXItem: React.FC<{ item: FloatingFX; onExpire: (id: string) => void }> = ({
  item,
  onExpire,
}) => {
  useEffect(() => {
    const timer = window.setTimeout(() => onExpire(item.id), item.isCrit ? 1150 : 880);
    return () => window.clearTimeout(timer);
  }, [item.id, item.isCrit, onExpire]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: item.isCrit ? 0.5 : 0.78 }}
      animate={{ opacity: 1, y: -42, scale: item.isCrit ? 1.18 : 1 }}
      exit={{ opacity: 0, y: -76, scale: 0.9 }}
      transition={{ duration: item.isCrit ? 0.55 : 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`pointer-events-none absolute z-50 flex flex-col items-center ${TARGET_POS[item.target]}`}
    >
      <span
        className={`font-display font-extrabold tracking-tight ${
          item.isCrit ? 'text-3xl sm:text-4xl' : 'text-xl sm:text-2xl'
        } ${TONE_CLASSES[item.tone]}`}
      >
        {item.text}
      </span>
      {item.subtext && (
        <span className="mt-0.5 rounded border border-slate-700/70 bg-slate-950/85 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-slate-200">
          {item.subtext}
        </span>
      )}

      {/* Radial geometric particle burst on CRIT */}
      {item.isCrit && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const dx = Math.cos(rad) * 58;
            const dy = Math.sin(rad) * 44;
            return (
              <motion.span
                key={deg}
                initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                animate={{ x: dx, y: dy, opacity: 0, scale: 0.2 }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
                className={`absolute h-2 w-2 rotate-45 ${
                  item.tone === 'crimson'
                    ? 'bg-rose-400'
                    : item.tone === 'amber'
                      ? 'bg-amber-300'
                      : 'bg-emerald-300'
                }`}
              />
            );
          })}
        </div>
      )}
    </motion.div>
  );
};

export const FXLayer: React.FC<FXLayerProps> = ({ fxQueue, onExpire, hitstopNonce }) => {
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {/* Subtle full-screen flash pulse on critical hitstop */}
      <AnimatePresence>
        {hitstopNonce > 0 && (
          <motion.div
            key={`flash_${hitstopNonce}`}
            initial={{ opacity: 0.22 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.28 }}
            className="absolute inset-0 bg-emerald-400/20"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {fxQueue.map((item) => (
          <FXItem key={item.id} item={item} onExpire={onExpire} />
        ))}
      </AnimatePresence>
    </div>
  );
};
