import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CARDS } from '../data/cards';
import { getLiveCardPreview } from '../game/cardPreview';
import type { GameState } from '../game/types';
import { Card } from './Card';

interface HandFanProps {
  state: GameState;
  disabled?: boolean;
  onPlayCard: (cardUid: string) => void;
}

export const HandFan: React.FC<HandFanProps> = ({ state, disabled = false, onPlayCard }) => {
  const [hoveredUid, setHoveredUid] = useState<string | null>(null);
  const count = state.hand.length;

  return (
    <div className="relative w-full">
      {/* ── MOBILE (< md): Silky Horizontal Touch Snap-Carousel ── */}
      <div className="md:hidden">
        <div
          className="no-scrollbar flex snap-x snap-mandatory items-stretch gap-2.5 overflow-x-auto px-1 pb-2 pt-1.5"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <AnimatePresence mode="popLayout">
            {state.hand.map((cardInst) => {
              const def = CARDS[cardInst.defId];
              if (!def) return null;
              const canPlay =
                !disabled &&
                !state.eigenChallenge &&
                ((state.sandboxMode && state.infiniteEnergy) || state.energy >= def.cost);
              const preview = getLiveCardPreview(cardInst.defId, state, Boolean(cardInst.upgraded));

              return (
                <motion.div
                  key={cardInst.uid}
                  layout
                  initial={{ opacity: 0, y: 24, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -40, scale: 0.78, transition: { duration: 0.16 } }}
                  className="snap-start"
                >
                  <Card
                    defId={cardInst.defId}
                    upgraded={Boolean(cardInst.upgraded)}
                    canPlay={canPlay}
                    preview={preview}
                    mobile
                    disableDrag
                    onPlay={() => onPlayCard(cardInst.uid)}
                  />
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
        {count > 2 && (
          <div className="text-center font-mono text-[9.5px] text-[#9c8767]">
            ← Wischen für alle {count} Handkarten · Tippen zum Wirken →
          </div>
        )}
      </div>

      {/* ── DESKTOP (md+): Tactile Angled Card Fan ─────────────── */}
      <div className="relative hidden min-h-[206px] w-full items-end justify-center px-2 pb-1 pt-2 md:flex">
        <div className="flex items-end justify-center">
          <AnimatePresence mode="popLayout">
            {state.hand.map((cardInst, idx) => {
              const def = CARDS[cardInst.defId];
              if (!def) return null;

              const canPlay =
                !disabled &&
                !state.eigenChallenge &&
                ((state.sandboxMode && state.infiniteEnergy) || state.energy >= def.cost);

              const mid = (count - 1) / 2;
              const offset = idx - mid;
              const isHovered = hoveredUid === cardInst.uid;
              const fanAngle = isHovered ? 0 : offset * (count > 5 ? 2.2 : 2.8);
              const archY = isHovered ? -10 : Math.abs(offset) * Math.abs(offset) * 1.6;
              const overlapMargin = count > 5 ? -18 : count > 4 ? -6 : 6;
              const preview = getLiveCardPreview(cardInst.defId, state, Boolean(cardInst.upgraded));

              return (
                <motion.div
                  key={cardInst.uid}
                  layout
                  initial={{ opacity: 0, y: 65, scale: 0.84, rotate: -7 }}
                  animate={{
                    opacity: 1,
                    y: archY,
                    scale: isHovered ? 1.08 : 1,
                    rotate: fanAngle,
                  }}
                  exit={{ opacity: 0, y: -95, scale: 0.72, transition: { duration: 0.16 } }}
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  onMouseEnter={() => setHoveredUid(cardInst.uid)}
                  onMouseLeave={() => setHoveredUid(null)}
                  style={{
                    marginLeft: idx === 0 ? 0 : `${overlapMargin}px`,
                    zIndex: isHovered ? 40 : 10 + idx,
                  }}
                  className="origin-bottom"
                >
                  <Card
                    defId={cardInst.defId}
                    upgraded={Boolean(cardInst.upgraded)}
                    canPlay={canPlay}
                    shortcut={idx < 7 ? idx + 1 : undefined}
                    preview={preview}
                    compact={count >= 6}
                    onPlay={() => onPlayCard(cardInst.uid)}
                  />
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
