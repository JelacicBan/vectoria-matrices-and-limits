import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Coins, Sparkles } from 'lucide-react';
import { triggerHaptic } from '../audio/haptics';
import { sfx } from '../audio/sfx';
import type { VaultTier } from '../game/snapCards';
import { RewardCapsuleSvg } from './icons/GameIcons';
import { SnapCard } from './SnapCard';

export interface VaultLootResult {
  tier: VaultTier;
  gold: number;
  cards: { cardId: string; isNew: boolean }[];
}

interface RewardVaultModalProps {
  loot: VaultLootResult | null;
  onClose: () => void;
}

const TIER_LABEL: Record<VaultTier, { title: string; badge: string }> = {
  silver: { title: 'Silber-Kapsel', badge: 'bg-[#1CB0F6]' },
  gold: { title: 'Gold-Kapsel', badge: 'bg-[#FF9600]' },
  magic: { title: 'Magie-Kapsel', badge: 'bg-[#9333EA]' },
};

export const RewardVaultModal: React.FC<RewardVaultModalProps> = ({ loot, onClose }) => {
  const [step, setStep] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [popKey, setPopKey] = useState(0);
  const [displayGold, setDisplayGold] = useState(0);

  useEffect(() => {
    if (loot) {
      setStep(0);
      setShaking(false);
      setPopKey(0);
      setDisplayGold(0);
    }
  }, [loot]);

  const confetti = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        const angle = -Math.PI * 0.9 + (i / 23) * Math.PI * 0.8;
        const dist = 120 + (i % 4) * 42;
        const colors = ['#58CC02', '#1CB0F6', '#FF9600', '#CE82FF', '#FF4B4B', '#FACC15'];
        return {
          id: i,
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist - 30,
          w: 8 + (i % 3) * 4,
          h: 6 + (i % 2) * 5,
          color: colors[i % colors.length],
          rot: (i * 53) % 360,
        };
      }),
    [],
  );

  useEffect(() => {
    if (!loot || step !== 1) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 480);
      setDisplayGold(Math.round(loot.gold * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [loot, step]);

  if (!loot) return null;

  const meta = TIER_LABEL[loot.tier];
  const isOpen = step >= 1;
  const totalSteps = 1 + loot.cards.length;
  const remaining = Math.max(0, totalSteps - step);
  const revealedCard = step >= 2 ? loot.cards[step - 2] : null;

  const handleTap = () => {
    if (shaking) return;
    if (step === 0) {
      setShaking(true);
      sfx.playCardSnap();
      triggerHaptic('tap');
      window.setTimeout(() => {
        setShaking(false);
        sfx.playLevelUp();
        triggerHaptic('crit');
        setPopKey((k) => k + 1);
        setStep(1);
      }, 240);
      return;
    }
    if (step < totalSteps) {
      sfx.playCoin();
      triggerHaptic('crit');
      setPopKey((k) => k + 1);
      setStep((s) => s + 1);
      return;
    }
    onClose();
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleTap}
        className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-between overflow-hidden bg-[#F7F9FC]/96 px-4 pb-8 pt-8 backdrop-blur-md select-none"
      >
        {/* Soft Rotating Golden Rays */}
        <motion.div
          animate={{ opacity: isOpen ? 0.9 : 0.35, scale: isOpen ? 1.15 : 0.75 }}
          className="vault-rays pointer-events-none absolute left-1/2 top-[44%] h-[620px] w-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            maskImage: 'radial-gradient(circle, black 8%, transparent 66%)',
            WebkitMaskImage: 'radial-gradient(circle, black 8%, transparent 66%)',
          }}
        />

        {/* Top Tier Pill */}
        <span
          className={`relative z-20 rounded-full px-4 py-1 font-display text-sm font-extrabold uppercase tracking-wider text-white shadow-md ${meta.badge}`}
        >
          {meta.title}
        </span>

        {/* Center Launch Stage */}
        <div className="relative z-30 flex min-h-[290px] w-full max-w-[320px] flex-1 items-center justify-center">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="vault_gold"
                initial={{ y: 180, scale: 0.25, opacity: 0 }}
                animate={{ y: 0, scale: 1, opacity: 1 }}
                exit={{ y: -70, scale: 0.8, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 360, damping: 22 }}
                className="app-surface flex w-[235px] flex-col items-center rounded-3xl p-6 text-center"
              >
                <div className="flex h-18 w-18 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#D97706]">
                  <Coins className="h-10 w-10" />
                </div>
                <div className="mt-3 font-display text-5xl font-extrabold text-[#D97706]">
                  +{displayGold}
                </div>
                <div className="mt-0.5 font-display text-sm font-bold text-[#64748B]">
                  Gold erhalten
                </div>
              </motion.div>
            )}

            {step >= 2 && revealedCard && (
              <motion.div
                key={`vault_card_${step}`}
                initial={{ y: 200, scale: 0.2, rotateY: 160, opacity: 0 }}
                animate={{ y: 0, scale: 1, rotateY: 0, opacity: 1 }}
                exit={{ x: -150, opacity: 0, scale: 0.75 }}
                transition={{ type: 'spring', stiffness: 300, damping: 22 }}
                className="flex flex-col items-center"
              >
                {revealedCard.isNew && (
                  <span className="mb-2 flex items-center gap-1 rounded-full bg-[#9333EA] px-3 py-0.5 font-display text-xs font-extrabold uppercase tracking-wide text-white shadow">
                    <Sparkles className="h-3.5 w-3.5" /> Neue Karte freigeschaltet!
                  </span>
                )}
                <SnapCard cardId={revealedCard.cardId} size="showcase" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Anchored Mechanical Vector Capsule */}
        <div className="relative z-20 flex flex-col items-center">
          {/* Confetti Explosion out of the open capsule */}
          {popKey > 0 && (
            <div key={`conf_${popKey}`} className="pointer-events-none absolute bottom-24 left-1/2 z-30">
              {confetti.map((c) => (
                <motion.span
                  key={c.id}
                  initial={{ x: 0, y: 0, scale: 1, opacity: 1, rotate: 0 }}
                  animate={{ x: c.x, y: c.y, scale: 0.2, opacity: 0, rotate: c.rot }}
                  transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                  style={{ width: c.w, height: c.h, backgroundColor: c.color }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-sm"
                />
              ))}
            </div>
          )}

          <motion.div
            key={`cap_${popKey}`}
            initial={step === 0 ? { y: -180, scale: 0.85 } : { scaleX: 1.15, scaleY: 0.86 }}
            animate={
              shaking
                ? { x: [-6, 6, -6, 6, 0], scaleX: 1.12, scaleY: 0.88 }
                : step === 0
                  ? { y: [0, -6, 0], scale: 1 }
                  : { y: 0, scaleX: 1, scaleY: 1 }
            }
            transition={
              shaking
                ? { duration: 0.22 }
                : step === 0
                  ? { y: { repeat: Infinity, duration: 1.8, ease: 'easeInOut' }, duration: 0.4 }
                  : { type: 'spring', stiffness: 400, damping: 18 }
            }
            className="relative"
          >
            <RewardCapsuleSvg
              tier={loot.tier}
              open={isOpen}
              className={isOpen ? 'h-32 w-32' : 'h-44 w-44'}
            />
            {isOpen && remaining > 0 && (
              <motion.span
                key={`rem_${remaining}`}
                initial={{ scale: 1.6 }}
                animate={{ scale: 1 }}
                className="absolute -right-1 bottom-3 flex h-9 w-9 items-center justify-center rounded-xl border-2 border-white bg-[#FF4B4B] font-display text-lg font-extrabold text-white shadow-lg"
              >
                {remaining}
              </motion.span>
            )}
          </motion.div>

          <button
            type="button"
            className="btn-3d btn-3d-green mt-3 rounded-2xl px-7 py-2.5 font-display text-sm font-extrabold uppercase tracking-wide"
          >
            {step === 0 ? 'Antippen zum Öffnen' : remaining > 0 ? 'Weiter' : 'Einsammeln'}
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
