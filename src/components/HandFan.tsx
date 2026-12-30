import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CARDS } from '../data/cards';
import { getLiveCardPreview } from '../game/cardPreview';
import type { GameState } from '../game/types';
import { Card } from './Card';

interface HandFanProps {
  state: GameState;
  onPlayCard: (cardUid: string) => void;
}

export const HandFan: React.FC<HandFanProps> = ({ state, onPlayCard }) => {
  const [hoveredUid, setHoveredUid] = useState<string | null>(null);
  const count = state.hand.length;

  return (
    <div className="relative flex min-h-[218px] w-full items-end justify-center px-2 pb-2 pt-2">
      <div className="flex items-end justify-center">
        <AnimatePresence mode="popLayout">
          {state.hand.map((cardInst, idx) => {
            const def = CARDS[cardInst.defId];
            if (!def) return null;

            const canPlay =
              !state.eigenChallenge &&
              ((state.sandboxMode && state.infiniteEnergy) || state.energy >= def.cost);

            const mid = (count - 1) / 2;
            const offset = idx - mid;
            const isHovered = hoveredUid === cardInst.uid;
            const fanAngle = isHovered ? 0 : offset * (count > 5 ? 2.4 : 3.0);
            const archY = isHovered ? -18 : Math.abs(offset) * Math.abs(offset) * 1.8;
            const overlapMargin = count > 5 ? -20 : count > 4 ? -10 : 4;
            const preview = getLiveCardPreview(cardInst.defId, state, Boolean(cardInst.upgraded));

            return (
              <motion.div
                key={cardInst.uid}
                layout
                initial={{ opacity: 0, y: 70, scale: 0.82, rotate: -8 }}
                animate={{
                  opacity: 1,
                  y: archY,
                  scale: isHovered ? 1.07 : 1,
                  rotate: fanAngle,
                }}
                exit={{ opacity: 0, y: -90, scale: 0.72, transition: { duration: 0.18 } }}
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
  );
};
