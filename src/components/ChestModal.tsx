import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Coins, Sparkles } from 'lucide-react';
import { triggerHaptic } from '../audio/haptics';
import { sfx } from '../audio/sfx';
import { CLASH_CARDS, COUNTER_INFO, type ChestTier } from '../game/clashDeck';

export interface ChestLootResult {
  tier: ChestTier;
  gold: number;
  cards: { cardId: string; count: number; isNewLegendary: boolean }[];
}

interface ChestModalProps {
  loot: ChestLootResult | null;
  onClose: () => void;
}

const TIER_META: Record<
  ChestTier,
  {
    label: string;
    art: string;
    glow: string;
    ring: string;
    badgeBg: string;
    isMagic?: boolean;
  }
> = {
  silver: {
    label: 'Silbertruhe',
    art: './art/chest_silver.webp',
    glow: 'rgba(148, 197, 255, 0.65)',
    ring: 'from-[#93c5fd] to-[#3b82f6]',
    badgeBg: 'from-[#475569] to-[#1e293b]',
  },
  gold: {
    label: 'Goldtruhe',
    art: './art/chest_gold.webp',
    glow: 'rgba(250, 204, 21, 0.8)',
    ring: 'from-[#fef08a] to-[#ea580c]',
    badgeBg: 'from-[#f59e0b] to-[#b45309]',
  },
  magic: {
    label: 'Magietruhe',
    art: './art/chest_magic.webp',
    glow: 'rgba(217, 70, 239, 0.9)',
    ring: 'from-[#f0abfc] via-[#c084fc] to-[#38bdf8]',
    badgeBg: 'from-[#a855f7] to-[#6b21a8]',
    isMagic: true,
  },
};

export const ChestModal: React.FC<ChestModalProps> = ({ loot, onClose }) => {
  const [step, setStep] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [displayGold, setDisplayGold] = useState(0);
  const [flash, setFlash] = useState(false);

  // Precompute radial explosion particles for every tap!
  const burstParticles = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const angle = (i / 22) * Math.PI * 2 + (i % 3) * 0.14;
        const dist = 78 + (i % 4) * 32;
        return {
          id: i,
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist - 14,
          size: 7 + (i % 3) * 4,
          color:
            i % 3 === 0
              ? '#fef08a'
              : i % 3 === 1
                ? '#38bdf8'
                : '#f0abfc',
          rot: (i * 47) % 360,
        };
      }),
    [],
  );

  // Smooth gold rolling count-up on Stage 1
  useEffect(() => {
    if (!loot || step !== 1) return;
    let raf = 0;
    const start = performance.now();
    const dur = 480;
    const animate = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayGold(Math.round(loot.gold * eased));
      if (p < 1) raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [loot, step]);

  if (!loot) return null;

  const meta = TIER_META[loot.tier];
  const totalSteps = 1 + loot.cards.length;
  const remaining = Math.max(0, totalSteps - step);

  const triggerBurst = (isLegendary?: boolean) => {
    setBurstKey((k) => k + 1);
    setFlash(true);
    triggerHaptic(isLegendary ? 'tower' : 'crit');
    window.setTimeout(() => setFlash(false), 180);
  };

  const handleTap = () => {
    if (step === 0) {
      sfx.playLevelUp();
      triggerBurst(loot.tier === 'magic');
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
      triggerBurst(nextCard?.isNewLegendary);
      setStep((s) => s + 1);
      return;
    }
    setStep(0);
    setDisplayGold(0);
    onClose();
  };

  const revealedCard = step >= 2 ? loot.cards[step - 2] : null;
  const revealedMeta = revealedCard ? CLASH_CARDS[revealedCard.cardId] : null;
  const isLegendaryReveal = Boolean(revealedCard?.isNewLegendary || revealedMeta?.rarity === 'legendary');

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleTap}
        className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center overflow-hidden bg-[#060f24]/92 p-4 backdrop-blur-md select-none"
      >
        {/* Rotating Radiant Sunburst Backdrop */}
        <div
          className={`pointer-events-none absolute h-[620px] w-[620px] rounded-full opacity-75 blur-[1px] ${
            meta.isMagic || isLegendaryReveal ? 'cr-sunburst-magic' : 'cr-sunburst-gold'
          }`}
          style={{
            maskImage: 'radial-gradient(circle, black 12%, transparent 66%)',
            WebkitMaskImage: 'radial-gradient(circle, black 12%, transparent 66%)',
          }}
        />

        {/* Explosive White Screen Flash on Chest Pop & Reveal */}
        <AnimatePresence>
          {flash && (
            <motion.div
              initial={{ opacity: 0.72 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="pointer-events-none fixed inset-0 z-50 bg-white"
            />
          )}
        </AnimatePresence>

        {/* Radial Burst Particles */}
        {burstKey > 0 && (
          <div key={`burst_${burstKey}`} className="pointer-events-none absolute left-1/2 top-1/2 z-40">
            {burstParticles.map((p) => (
              <motion.span
                key={p.id}
                initial={{ x: 0, y: 0, scale: 1.3, opacity: 1, rotate: 0 }}
                animate={{ x: p.x, y: p.y, scale: 0, opacity: 0, rotate: p.rot }}
                transition={{ duration: 0.58, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.color,
                  boxShadow: `0 0 10px ${p.color}`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 rounded-sm"
              />
            ))}
          </div>
        )}

        <div className="relative z-20 flex w-full max-w-[350px] flex-col items-center text-center">
          {/* Crisp Tier Banner */}
          <motion.span
            initial={{ y: -16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className={`cr-stroke-sm rounded-full border-2 border-[#fef08a] bg-gradient-to-b ${meta.badgeBg} px-4 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-white shadow-xl`}
          >
            {meta.label}
          </motion.span>

          {/* STAGE 0: 2.5D ILLUSTRATED CHEST BOUNCING ON GLOWING PEDESTAL */}
          {step === 0 && (
            <motion.div
              key="chest_closed"
              initial={{ scale: 0.55, y: 36, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 18 }}
              className="relative mt-6 flex flex-col items-center"
            >
              {/* Pedestal Glow */}
              <div
                className="pointer-events-none absolute bottom-1 h-16 w-48 rounded-full blur-2xl"
                style={{ backgroundColor: meta.glow }}
              />
              <motion.img
                src={meta.art}
                alt={meta.label}
                animate={{
                  y: [0, -10, 0, -4, 0],
                  rotate: [0, -4, 4, -2, 0],
                  scaleX: [1, 0.94, 1.07, 0.98, 1],
                  scaleY: [1, 1.07, 0.93, 1.02, 1],
                }}
                transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
                className="relative z-10 h-52 w-52 object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.65)]"
              />
            </motion.div>
          )}

          {/* STAGE 1: ANIMATED GOLD FOUNTAIN */}
          {step === 1 && (
            <motion.div
              key="loot_gold"
              initial={{ scale: 0.35, y: 45, rotate: -8 }}
              animate={{ scale: 1, y: 0, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 19 }}
              className="relative mt-6 flex w-full flex-col items-center overflow-hidden rounded-3xl border-[3px] border-[#fef08a] bg-gradient-to-b from-[#1e3a8a] via-[#172554] to-[#0f172a] p-6 text-white shadow-[0_0_50px_rgba(250,204,21,0.45)]"
            >
              <div className="flex h-20 w-20 items-center justify-center rounded-full border-[3px] border-[#fef08a] bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#b45309] shadow-[0_0_28px_rgba(250,204,21,0.7)]">
                <Coins className="h-11 w-11 text-white drop-shadow" />
              </div>
              <div className="cr-stroke mt-3 font-display text-5xl font-extrabold text-[#fde047]">
                +{displayGold}
              </div>
              <div className="mt-0.5 font-display text-sm font-extrabold uppercase tracking-wider text-[#fef08a]">
                Gold erhalten!
              </div>
            </motion.div>
          )}

          {/* STAGE 2+: 3D COLLECTIBLE CARD REVEAL WITH REAL ILLUSTRATED ARTWORK */}
          {step >= 2 && revealedCard && revealedMeta && (
            <motion.div
              key={`loot_card_${step}`}
              initial={{ scale: 0.3, y: 70, rotateY: 95 }}
              animate={{ scale: 1, y: 0, rotateY: 0 }}
              transition={{ type: 'spring', stiffness: 310, damping: 20 }}
              className={`relative mt-5 flex w-[258px] flex-col items-center overflow-hidden rounded-3xl border-[4px] p-4 shadow-2xl ${
                isLegendaryReveal
                  ? 'border-[#f0abfc] bg-gradient-to-b from-[#4c1d95] via-[#701a75] to-[#1e1b4b] shadow-[0_0_60px_rgba(217,70,239,0.8)]'
                  : revealedMeta.rarity === 'epic'
                    ? 'border-[#c084fc] bg-gradient-to-b from-[#3b0764] via-[#1e1b4b] to-[#0f172a] shadow-[0_0_45px_rgba(168,85,247,0.6)]'
                    : revealedMeta.discipline === 'linalg'
                      ? 'border-[#60a5fa] bg-gradient-to-b from-[#1e40af] via-[#172554] to-[#0f172a] shadow-[0_0_40px_rgba(59,130,246,0.55)]'
                      : 'border-[#fbbf24] bg-gradient-to-b from-[#b45309] via-[#7c2d12] to-[#1c1917] shadow-[0_0_40px_rgba(245,158,11,0.55)]'
              }`}
            >
              {/* Glossy Elixir Drop top-left */}
              <div className="cr-stroke-sm absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#f5d0fe] bg-gradient-to-b from-[#d946ef] to-[#7e22ce] font-display text-sm font-extrabold text-white shadow-lg">
                {revealedMeta.elixir}
              </div>

              {/* Count Badge top-right */}
              <div className="cr-stroke-sm absolute right-3 top-3 rounded-full border border-[#fef08a] bg-[#0f172a]/85 px-2.5 py-0.5 font-display text-xs font-extrabold text-[#fde047]">
                ×{revealedCard.count}
              </div>

              {revealedCard.isNewLegendary && (
                <span className="mb-2 flex items-center gap-1 rounded-full border border-[#fef08a] bg-gradient-to-r from-[#ec4899] to-[#8b5cf6] px-3 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-white shadow">
                  <Sparkles className="h-3 w-3" /> NEUE LEGENDÄRE!
                </span>
              )}

              {/* Illustrated 2.5D Card Portrait */}
              <div className="mt-4 flex h-36 w-36 items-center justify-center rounded-2xl bg-radial from-white/25 via-transparent to-transparent">
                <motion.img
                  src={revealedMeta.artPath}
                  alt={revealedMeta.name}
                  initial={{ scale: 0.75 }}
                  animate={{ scale: 1.04 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 14 }}
                  className="h-32 w-32 object-contain drop-shadow-[0_12px_18px_rgba(0,0,0,0.65)]"
                />
              </div>

              <h3 className="cr-stroke mt-2 font-display text-2xl font-extrabold text-white">
                {revealedMeta.name}
              </h3>

              <div className="mt-1 flex items-center gap-1.5">
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-display text-[10px] font-bold text-[#fde047]">
                  {COUNTER_INFO[revealedMeta.counterClass].emoji}{' '}
                  {COUNTER_INFO[revealedMeta.counterClass].label}
                </span>
                <span className="rounded-full bg-black/35 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#bfdbfe]">
                  {revealedMeta.topicLabel}
                </span>
              </div>
            </motion.div>
          )}

          {/* Bottom Remaining Counter & Tap Cue */}
          <div className="mt-6 flex items-center gap-3">
            {step > 0 && remaining > 0 && (
              <motion.span
                key={`rem_${remaining}`}
                initial={{ scale: 1.45 }}
                animate={{ scale: 1 }}
                className="cr-stroke-sm flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#fef08a] bg-gradient-to-b from-[#ef4444] to-[#b91c1c] font-display text-lg font-extrabold text-white shadow-lg"
              >
                {remaining}
              </motion.span>
            )}
            <span className="cr-stroke-sm rounded-full border-2 border-[#60a5fa]/60 bg-[#0f1d3d]/90 px-4 py-1.5 font-display text-xs font-extrabold uppercase tracking-wide text-[#fef08a] shadow-lg">
              {step === 0
                ? 'Antippen zum Öffnen!'
                : remaining > 0
                  ? 'Tippen für nächste Karte'
                  : 'Einsammeln!'}
            </span>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
