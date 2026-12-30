import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { FloatingFX } from '../game/types';

interface FXLayerProps {
  fxQueue: FloatingFX[];
  onExpire: (id: string) => void;
  hitstopNonce: number;
}

const TONE_CLASSES: Record<FloatingFX['tone'], string> = {
  cyan: 'text-[#38bdf8]',
  amber: 'text-[#fbbf24]',
  crimson: 'text-[#fb7185]',
  emerald: 'text-[#4ade80]',
  gold: 'text-[#fef08a]',
};

const TARGET_POS: Record<FloatingFX['target'], string> = {
  boss: 'top-[24%] left-[72%] -translate-x-1/2',
  stage: 'top-[32%] left-1/2 -translate-x-1/2',
  player: 'top-[26%] left-[26%] -translate-x-1/2',
};

const FXItem: React.FC<{ item: FloatingFX; onExpire: (id: string) => void }> = ({
  item,
  onExpire,
}) => {
  useEffect(() => {
    const timer = window.setTimeout(() => onExpire(item.id), item.isCrit ? 1200 : 920);
    return () => window.clearTimeout(timer);
  }, [item.id, item.isCrit, onExpire]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: item.isCrit ? 0.38 : 0.65, rotate: item.isCrit ? -6 : 0 }}
      animate={{ opacity: 1, y: -48, scale: item.isCrit ? 1.24 : 1.04, rotate: item.isCrit ? 2 : 0 }}
      exit={{ opacity: 0, y: -86, scale: 0.85 }}
      transition={{ type: 'spring', stiffness: 360, damping: 20 }}
      className={`pointer-events-none absolute z-50 flex flex-col items-center ${TARGET_POS[item.target]}`}
    >
      <span
        className={`font-display font-extrabold tracking-wide ${
          item.isCrit ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-3xl'
        } ${TONE_CLASSES[item.tone]}`}
        style={{
          textShadow:
            '0 3px 0 #1f1208, 0 -2px 0 #1f1208, 2px 0 0 #1f1208, -2px 0 0 #1f1208, 0 8px 18px rgba(0,0,0,0.65)',
        }}
      >
        {item.text}
      </span>

      {item.subtext && (
        <span className="mt-0.5 rounded-full border-2 border-[#fde047] bg-[#2a170a]/95 px-2.5 py-0.5 font-display text-[11px] font-bold tracking-wide text-[#fff8dc] shadow-md">
          {item.subtext}
        </span>
      )}

      {/* Comic Starburst Particles on CRIT */}
      {item.isCrit && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const dx = Math.cos(rad) * 68;
            const dy = Math.sin(rad) * 52;
            return (
              <motion.span
                key={deg}
                initial={{ x: 0, y: 0, opacity: 1, scale: 1.2 }}
                animate={{ x: dx, y: dy, opacity: 0, scale: 0.25 }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
                className={`absolute h-2.5 w-2.5 rotate-45 rounded-xs ${
                  item.tone === 'crimson'
                    ? 'bg-[#fb7185]'
                    : item.tone === 'emerald'
                      ? 'bg-[#4ade80]'
                      : 'bg-[#fde047]'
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
      {/* Warm golden comic impact flash on critical hitstop */}
      <AnimatePresence>
        {hitstopNonce > 0 && (
          <motion.div
            key={`flash_${hitstopNonce}`}
            initial={{ opacity: 0.28 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.26 }}
            className="absolute inset-0 bg-[#fde047]/30"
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
