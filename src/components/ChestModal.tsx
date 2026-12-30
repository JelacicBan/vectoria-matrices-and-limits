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
    baseImg: string;
    lidImg: string;
    beamFrom: string;
    beamMid: string;
    glow: string;
    badgeBg: string;
    isMagic?: boolean;
  }
> = {
  silver: {
    label: 'Silbertruhe',
    baseImg: './art/chest_silver_base.webp',
    lidImg: './art/chest_silver_lid.webp',
    beamFrom: 'rgba(186, 230, 253, 0.92)',
    beamMid: 'rgba(56, 189, 248, 0.25)',
    glow: 'rgba(96, 165, 250, 0.72)',
    badgeBg: 'from-[#475569] to-[#1e293b]',
  },
  gold: {
    label: 'Goldtruhe',
    baseImg: './art/chest_gold_base.webp',
    lidImg: './art/chest_gold_lid.webp',
    beamFrom: 'rgba(254, 240, 138, 0.96)',
    beamMid: 'rgba(245, 158, 11, 0.28)',
    glow: 'rgba(250, 204, 21, 0.85)',
    badgeBg: 'from-[#f59e0b] to-[#b45309]',
  },
  magic: {
    label: 'Magietruhe',
    baseImg: './art/chest_magic_base.webp',
    lidImg: './art/chest_magic_lid.webp',
    beamFrom: 'rgba(240, 171, 252, 0.96)',
    beamMid: 'rgba(168, 85, 247, 0.34)',
    glow: 'rgba(217, 70, 239, 0.92)',
    badgeBg: 'from-[#a855f7] to-[#6b21a8]',
    isMagic: true,
  },
};

export const ChestModal: React.FC<ChestModalProps> = ({ loot, onClose }) => {
  // step 0 = closed chest; 'shaking' = anticipation rumble before lid pops; 1 = gold; 2.. = cards
  const [step, setStep] = useState(0);
  const [shaking, setShaking] = useState(false);
  const [chestPopKey, setChestPopKey] = useState(0);
  const [displayGold, setDisplayGold] = useState(0);
  const [flash, setFlash] = useState(false);

  // Reset cleanly whenever a new chest opens
  useEffect(() => {
    if (loot) {
      setStep(0);
      setShaking(false);
      setChestPopKey(0);
      setDisplayGold(0);
      setFlash(false);
    }
  }, [loot]);

  // Ambient rising sparkles from inside the open chest
  const risingSparkles = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        id: i,
        x: (i - 6.5) * 14 + (i % 3) * 5,
        delay: (i * 0.16) % 1.8,
        dur: 1.25 + (i % 4) * 0.25,
        size: 5 + (i % 3) * 3,
      })),
    [],
  );

  // Radial fountain coins/sparks erupting OUT of the chest on every tap!
  const burstParticles = useMemo(
    () =>
      Array.from({ length: 20 }, (_, i) => {
        const angle = -Math.PI * 0.85 + (i / 19) * Math.PI * 0.7; // upward fountain cone!
        const dist = 125 + (i % 4) * 38;
        return {
          id: i,
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist - 40,
          size: 7 + (i % 3) * 4,
          color: i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#38bdf8' : '#f0abfc',
          rot: (i * 63) % 360,
        };
      }),
    [],
  );

  // Smooth gold rolling count-up on Stage 1
  useEffect(() => {
    if (!loot || step !== 1) return;
    let raf = 0;
    const start = performance.now();
    const dur = 520;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayGold(Math.round(loot.gold * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [loot, step]);

  if (!loot) return null;

  const meta = TIER_META[loot.tier];
  const isOpen = step >= 1;
  const totalSteps = 1 + loot.cards.length;
  const remaining = Math.max(0, totalSteps - step);

  const revealedCard = step >= 2 ? loot.cards[step - 2] : null;
  const revealedMeta = revealedCard ? CLASH_CARDS[revealedCard.cardId] : null;
  const isLegendaryReveal = Boolean(revealedCard?.isNewLegendary || revealedMeta?.rarity === 'legendary');

  const fireBurst = (heavy?: boolean) => {
    setChestPopKey((k) => k + 1);
    setFlash(true);
    triggerHaptic(heavy ? 'tower' : 'crit');
    window.setTimeout(() => setFlash(false), 160);
  };

  const handleTap = () => {
    if (shaking) return;

    if (step === 0) {
      // Anticipation squash & violent rumble -> BOOM lid flies open!
      setShaking(true);
      sfx.playCardSnap();
      triggerHaptic('tap');
      window.setTimeout(() => {
        setShaking(false);
        sfx.playLevelUp();
        fireBurst(true);
        setStep(1);
      }, 260);
      return;
    }

    if (step < totalSteps) {
      const nextCard = loot.cards[step - 1];
      if (nextCard?.isNewLegendary) {
        sfx.playOverdriveUlt();
      } else {
        sfx.playCoin();
      }
      fireBurst(nextCard?.isNewLegendary);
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
        className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-between overflow-hidden bg-radial from-[#152d63] via-[#091532] to-[#040917] px-4 pb-8 pt-7 select-none"
      >
        {/* Rotating Radiant Sunburst behind everything when opened */}
        <motion.div
          animate={{ opacity: isOpen ? 0.85 : 0.25, scale: isOpen ? 1.1 : 0.7 }}
          transition={{ duration: 0.4 }}
          className={`pointer-events-none absolute left-1/2 top-[44%] h-[680px] w-[680px] -translate-x-1/2 -translate-y-1/2 rounded-full ${
            meta.isMagic || isLegendaryReveal ? 'cr-sunburst-magic' : 'cr-sunburst-gold'
          }`}
          style={{
            maskImage: 'radial-gradient(circle, black 10%, transparent 65%)',
            WebkitMaskImage: 'radial-gradient(circle, black 10%, transparent 65%)',
          }}
        />

        {/* Quick Impact Flash when Lid Pops or Card Shoots Out */}
        <AnimatePresence>
          {flash && (
            <motion.div
              initial={{ opacity: 0.65 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="pointer-events-none fixed inset-0 z-50 bg-white"
            />
          )}
        </AnimatePresence>

        {/* TOP: Chest Title Pill */}
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="relative z-20"
        >
          <span
            className={`cr-stroke-sm rounded-full border-2 border-[#fef08a] bg-gradient-to-b ${meta.badgeBg} px-5 py-1 font-display text-sm font-extrabold uppercase tracking-wider text-white shadow-xl`}
          >
            {meta.label}
          </span>
        </motion.div>

        {/* CENTER STAGE: Cards & Gold LITERALLY SHOOT UP OUT OF THE OPEN CHEST! */}
        <div className="relative z-30 flex min-h-[280px] w-full max-w-[320px] flex-1 items-center justify-center">
          <AnimatePresence mode="wait">
            {/* GOLD REWARD LAUNCHING FROM CHEST */}
            {step === 1 && (
              <motion.div
                key="loot_gold"
                initial={{ y: 210, scale: 0.18, opacity: 0, rotate: -14 }}
                animate={{ y: 0, scale: 1, opacity: 1, rotate: 0 }}
                exit={{ y: -80, scale: 0.75, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                className="flex w-[240px] flex-col items-center rounded-3xl border-[3px] border-[#fef08a] bg-gradient-to-b from-[#1e3a8a] via-[#172554] to-[#0b132b] p-6 text-center text-white shadow-[0_0_55px_rgba(250,204,21,0.55)]"
              >
                <motion.div
                  animate={{ rotateY: [0, 360] }}
                  transition={{ repeat: Infinity, duration: 2.2, ease: 'linear' }}
                  className="flex h-20 w-20 items-center justify-center rounded-full border-[3px] border-[#fef08a] bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#b45309] shadow-[0_0_30px_rgba(250,204,21,0.8)]"
                >
                  <Coins className="h-11 w-11 text-white drop-shadow" />
                </motion.div>
                <div className="cr-stroke mt-3 font-display text-5xl font-extrabold text-[#fde047]">
                  +{displayGold}
                </div>
                <div className="mt-0.5 font-display text-xs font-extrabold uppercase tracking-widest text-[#fef08a]">
                  Gold
                </div>
              </motion.div>
            )}

            {/* COLLECTIBLE CARD LAUNCHING OUT OF CHEST WITH 3D FLIP! */}
            {step >= 2 && revealedCard && revealedMeta && (
              <motion.div
                key={`loot_card_${step}`}
                initial={{ y: 230, scale: 0.16, rotateY: 180, opacity: 0 }}
                animate={{ y: 0, scale: 1, rotateY: 0, opacity: 1 }}
                exit={{ x: -160, opacity: 0, scale: 0.7, rotate: -12 }}
                transition={{ type: 'spring', stiffness: 290, damping: 21 }}
                className={`relative flex w-[245px] flex-col items-center overflow-hidden rounded-3xl border-[4px] p-4 text-center shadow-2xl ${
                  isLegendaryReveal
                    ? 'border-[#f0abfc] bg-gradient-to-b from-[#701a75] via-[#4c1d95] to-[#1e1b4b] shadow-[0_0_65px_rgba(217,70,239,0.9)]'
                    : revealedMeta.rarity === 'epic'
                      ? 'border-[#c084fc] bg-gradient-to-b from-[#581c87] via-[#3b0764] to-[#172554] shadow-[0_0_45px_rgba(168,85,247,0.65)]'
                      : revealedMeta.discipline === 'linalg'
                        ? 'border-[#60a5fa] bg-gradient-to-b from-[#1d4ed8] via-[#172554] to-[#0b132b] shadow-[0_0_45px_rgba(59,130,246,0.6)]'
                        : 'border-[#fbbf24] bg-gradient-to-b from-[#b45309] via-[#7c2d12] to-[#1c1917] shadow-[0_0_45px_rgba(245,158,11,0.6)]'
                }`}
              >
                {/* Glossy Elixir Drop */}
                <div className="cr-stroke-sm absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#f5d0fe] bg-gradient-to-b from-[#d946ef] to-[#7e22ce] font-display text-sm font-extrabold text-white shadow-lg">
                  {revealedMeta.elixir}
                </div>

                {/* Count Pill */}
                <div className="cr-stroke-sm absolute right-3 top-3 rounded-full border border-[#fef08a] bg-[#0b132b]/90 px-2.5 py-0.5 font-display text-xs font-extrabold text-[#fde047]">
                  ×{revealedCard.count}
                </div>

                {revealedCard.isNewLegendary && (
                  <span className="mb-1 flex items-center gap-1 rounded-full border border-[#fef08a] bg-gradient-to-r from-[#ec4899] to-[#8b5cf6] px-3 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-white shadow">
                    <Sparkles className="h-3 w-3" /> NEUE LEGENDÄRE!
                  </span>
                )}

                <div className="mt-4 flex h-32 w-32 items-center justify-center rounded-full bg-radial from-white/30 via-transparent to-transparent">
                  <motion.img
                    src={revealedMeta.artPath}
                    alt={revealedMeta.name}
                    initial={{ scale: 0.7 }}
                    animate={{ scale: 1.06 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 14 }}
                    className="h-28 w-28 object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,0.7)]"
                  />
                </div>

                <h3 className="cr-stroke mt-2 font-display text-2xl font-extrabold text-white">
                  {revealedMeta.name}
                </h3>

                <span className="mt-1 rounded-full bg-black/35 px-3 py-0.5 font-display text-[11px] font-extrabold text-[#fde047]">
                  {COUNTER_INFO[revealedMeta.counterClass].emoji}{' '}
                  {COUNTER_INFO[revealedMeta.counterClass].label}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* BOTTOM ANCHORED PHYSICAL 2.5D HINGED CHEST (STAYS ON STAGE THE WHOLE TIME!) */}
        <div className="relative z-20 flex w-full max-w-[340px] flex-col items-center">
          {/* Volumetric Vertical Light Cone shooting OUT of the open chest */}
          <AnimatePresence>
            {isOpen && (
              <motion.div
                initial={{ opacity: 0, scaleY: 0.1, scaleX: 0.4 }}
                animate={{ opacity: 1, scaleY: 1, scaleX: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                style={{
                  background: `linear-gradient(0deg, ${meta.beamFrom} 0%, ${meta.beamMid} 55%, transparent 100%)`,
                  clipPath: 'polygon(30% 100%, 70% 100%, 100% 0%, 0% 0%)',
                  transformOrigin: '50% 100%',
                }}
                className="pointer-events-none absolute bottom-[78px] h-[300px] w-[280px] blur-[2px]"
              />
            )}
          </AnimatePresence>

          {/* Continuous Rising Sparkles out of Open Chest */}
          {isOpen && (
            <div className="pointer-events-none absolute bottom-[85px] left-1/2 z-20">
              {risingSparkles.map((s) => (
                <motion.span
                  key={s.id}
                  initial={{ x: s.x, y: 0, opacity: 0, scale: 0.4 }}
                  animate={{ x: s.x + (s.id % 2 === 0 ? 12 : -12), y: -210, opacity: [0, 1, 0], scale: [0.5, 1.2, 0.2] }}
                  transition={{ repeat: Infinity, duration: s.dur, delay: s.delay, ease: 'easeOut' }}
                  style={{ width: s.size, height: s.size }}
                  className="absolute rounded-full bg-[#fef08a] shadow-[0_0_8px_#fde047]"
                />
              ))}
            </div>
          )}

          {/* Fountain Burst Particles on Every Tap */}
          {chestPopKey > 0 && (
            <div key={`fountain_${chestPopKey}`} className="pointer-events-none absolute bottom-[92px] left-1/2 z-30">
              {burstParticles.map((p) => (
                <motion.span
                  key={p.id}
                  initial={{ x: 0, y: 0, scale: 1.2, opacity: 1, rotate: 0 }}
                  animate={{ x: p.x, y: p.y, scale: 0, opacity: 0, rotate: p.rot }}
                  transition={{ duration: 0.62, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    width: p.size,
                    height: p.size,
                    backgroundColor: p.color,
                    boxShadow: `0 0 10px ${p.color}`,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                />
              ))}
            </div>
          )}

          {/* Circular Spotlight Stage Shadow under Chest */}
          <div
            className="pointer-events-none absolute bottom-11 h-10 w-44 rounded-full blur-md"
            style={{ backgroundColor: isOpen ? meta.glow : 'rgba(0,0,0,0.65)' }}
          />

          {/* THE ACTUAL HINGED 2.5D CHEST (Base + Hinged Lid!) */}
          <motion.div
            key={`chest_body_${chestPopKey}`}
            initial={step === 0 ? { y: -260, scaleX: 0.85, scaleY: 1.18 } : { scaleX: 1.18, scaleY: 0.82 }}
            animate={
              shaking
                ? {
                    x: [-6, 6, -7, 7, -4, 4, 0],
                    scaleX: [1, 1.14, 1.16, 1.18],
                    scaleY: [1, 0.86, 0.84, 0.82],
                    y: 4,
                  }
                : step === 0
                  ? {
                      y: [0, -6, 0],
                      scaleX: [1, 0.97, 1],
                      scaleY: [1, 1.03, 1],
                    }
                  : {
                      y: 0,
                      scaleX: 1,
                      scaleY: 1,
                    }
            }
            transition={
              shaking
                ? { duration: 0.25, ease: 'easeInOut' }
                : step === 0
                  ? { y: { repeat: Infinity, duration: 1.7, ease: 'easeInOut' }, duration: 0.45 }
                  : { type: 'spring', stiffness: 420, damping: 16 }
            }
            className={`relative transition-all duration-300 ${isOpen ? 'h-36 w-36' : 'h-48 w-48'}`}
          >
            {/* Glowing Interior Core when Lid is Open */}
            {isOpen && (
              <div
                className="pointer-events-none absolute left-1/2 top-[34%] h-12 w-24 -translate-x-1/2 rounded-full blur-md"
                style={{ backgroundColor: meta.beamFrom }}
              />
            )}

            {/* HINGED LID (Physically tilts & lifts backwards when opened!) */}
            <motion.img
              src={meta.lidImg}
              alt=""
              animate={
                isOpen
                  ? {
                      y: -26,
                      x: 4,
                      rotate: -22,
                      scaleY: 0.72,
                    }
                  : {
                      y: 0,
                      x: 0,
                      rotate: 0,
                      scaleY: 1,
                    }
              }
              transition={{ type: 'spring', stiffness: 280, damping: 16 }}
              style={{ transformOrigin: '78% 48%' }}
              className="pointer-events-none absolute inset-0 z-10 h-full w-full object-contain drop-shadow-[0_12px_16px_rgba(0,0,0,0.6)]"
            />

            {/* CHEST BASE (Anchored in front of interior light beam) */}
            <img
              src={meta.baseImg}
              alt={meta.label}
              className="pointer-events-none absolute inset-0 z-20 h-full w-full object-contain drop-shadow-[0_16px_22px_rgba(0,0,0,0.72)]"
            />

            {/* Remaining Cards Red Counter Badge right on the corner of the open chest (Clash Royale signature!) */}
            {isOpen && remaining > 0 && (
              <motion.span
                key={`rem_${remaining}`}
                initial={{ scale: 1.7, rotate: -14 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 16 }}
                className="cr-stroke-sm absolute -right-2 bottom-2 z-30 flex h-10 w-10 items-center justify-center rounded-xl border-[2.5px] border-[#fef08a] bg-gradient-to-b from-[#ef4444] to-[#b91c1c] font-display text-xl font-extrabold text-white shadow-xl"
              >
                {remaining}
              </motion.span>
            )}
          </motion.div>

          {/* Bottom Tap Cue */}
          <span className="cr-stroke-sm mt-3 rounded-full border-2 border-[#60a5fa]/65 bg-[#0f1d3d]/90 px-5 py-1.5 font-display text-xs font-extrabold uppercase tracking-wide text-[#fef08a] shadow-lg">
            {step === 0
              ? 'Antippen zum Öffnen!'
              : remaining > 0
                ? 'Weiter tippen!'
                : 'Alles einsammeln!'}
          </span>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
