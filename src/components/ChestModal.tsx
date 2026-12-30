import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Coins, Gift, Sparkles } from 'lucide-react';
import { sfx } from '../audio/sfx';
import { CLASH_CARDS, type ChestTier } from '../game/clashDeck';

export interface ChestLootResult {
  tier: ChestTier;
  gold: number;
  cards: { cardId: string; count: number; isNewLegendary: boolean }[];
}

interface ChestModalProps {
  loot: ChestLootResult | null;
  onClose: () => void;
}

const TIER_META: Record<ChestTier, { label: string; emoji: string; glow: string; bg: string }> = {
  silver: {
    label: 'Silbertruhe',
    emoji: '🪙',
    glow: 'shadow-[0_0_40px_rgba(148,163,184,0.65)]',
    bg: 'from-[#e2e8f0] to-[#94a3b8]',
  },
  gold: {
    label: 'Goldtruhe',
    emoji: '🎁',
    glow: 'shadow-[0_0_45px_rgba(250,204,21,0.75)]',
    bg: 'from-[#fef08a] to-[#f59e0b]',
  },
  magic: {
    label: 'Magietruhe',
    emoji: '👑',
    glow: 'shadow-[0_0_55px_rgba(192,132,252,0.85)]',
    bg: 'from-[#e879f9] to-[#7c3aed]',
  },
};

export const ChestModal: React.FC<ChestModalProps> = ({ loot, onClose }) => {
  const [step, setStep] = useState(0);

  if (!loot) return null;

  const meta = TIER_META[loot.tier];
  const totalSteps = 1 + loot.cards.length; // step 0 = closed chest, step 1 = gold, steps 2.. = cards!

  const handleTap = () => {
    if (step === 0) {
      sfx.playLevelUp();
      setStep(1);
      return;
    }
    if (step < totalSteps) {
      const nextCard = loot.cards[step - 1];
      if (nextCard?.isNewLegendary) {
        sfx.playOverdriveUlt();
      } else {
        sfx.playCoin();
      }
      setStep((s) => s + 1);
      return;
    }
    setStep(0);
    onClose();
  };

  const revealedCard = step >= 2 ? loot.cards[step - 2] : null;
  const revealedMeta = revealedCard ? CLASH_CARDS[revealedCard.cardId] : null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleTap}
        className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      >
        <div className="flex w-full max-w-[360px] flex-col items-center text-center">
          <span className="rounded-full border-2 border-[#fde047] bg-[#1e40af] px-3 py-0.5 font-display text-xs font-extrabold uppercase tracking-wider text-[#fef08a]">
            {meta.label}
          </span>

          {step === 0 && (
            <motion.div
              animate={{ rotate: [-3, 3, -3], scale: [1, 1.06, 1] }}
              transition={{ repeat: Infinity, duration: 0.9 }}
              className={`mt-6 flex h-40 w-40 items-center justify-center rounded-3xl border-4 border-[#fef08a] bg-gradient-to-b ${meta.bg} text-7xl ${meta.glow}`}
            >
              {meta.emoji}
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="loot_gold"
              initial={{ scale: 0.4, rotate: -10 }}
              animate={{ scale: 1, rotate: 0 }}
              className="mt-6 flex w-full flex-col items-center rounded-3xl border-4 border-[#fde047] bg-gradient-to-b from-[#fffdf4] to-[#fde68a] p-6 text-[#2b1a0c] shadow-2xl"
            >
              <Coins className="h-14 w-14 text-[#d97706]" />
              <div className="mt-2 font-display text-4xl font-extrabold text-[#b45309]">
                +{loot.gold} Gold
              </div>
              <p className="mt-1 text-xs font-bold text-[#785129]">
                Zum Aufleveln deiner Karten im Deck!
              </p>
            </motion.div>
          )}

          {step >= 2 && revealedCard && revealedMeta && (
            <motion.div
              key={`loot_card_${step}`}
              initial={{ scale: 0.35, y: 30, rotate: -8 }}
              animate={{ scale: 1, y: 0, rotate: 0 }}
              className={`mt-6 flex w-full flex-col items-center rounded-3xl border-4 p-5 shadow-2xl ${
                revealedCard.isNewLegendary
                  ? 'border-[#f0abfc] bg-gradient-to-b from-[#fef08a] via-[#f472b6] to-[#7c3aed] text-white shadow-[0_0_50px_rgba(240,171,252,0.9)]'
                  : 'border-[#fde047] bg-gradient-to-b from-[#fffdf4] to-[#dbeafe] text-[#1e3a8a]'
              }`}
            >
              {revealedCard.isNewLegendary && (
                <span className="mb-2 flex items-center gap-1 rounded-full bg-black/35 px-3 py-0.5 font-display text-xs font-extrabold text-[#fef08a]">
                  <Sparkles className="h-3.5 w-3.5" /> NEUE LEGENDÄRE KARTE!
                </span>
              )}
              <span className="text-6xl drop-shadow">{revealedMeta.emoji}</span>
              <h3 className="mt-2 font-display text-2xl font-extrabold">{revealedMeta.name}</h3>
              <span className="mt-1 rounded-full bg-black/20 px-3 py-0.5 font-mono text-xs font-extrabold">
                ×{revealedCard.count} Karte{revealedCard.count > 1 ? 'n' : ''} · {revealedMeta.topicLabel}
              </span>
              <p className="mt-2 text-xs font-bold opacity-90">{revealedMeta.flavor}</p>
            </motion.div>
          )}

          <div className="mt-6 flex items-center gap-2 rounded-full border-2 border-[#fde047] bg-[#2a170a]/90 px-4 py-1.5 font-display text-xs font-extrabold text-[#fef08a]">
            <Gift className="h-4 w-4" />
            <span>
              {step === 0
                ? 'TIPPEN ZUM ÖFFNEN!'
                : step < totalSteps
                  ? `Noch ${totalSteps - step} Belohnung${totalSteps - step > 1 ? 'en' : ''} · Tippen!`
                  : 'ALLES EINSAMMELN!'}
            </span>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
