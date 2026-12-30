import React from 'react';
import { motion } from 'framer-motion';
import { SNAP_CARDS, getCardPower } from '../game/snapCards';
import { CardArtSvg } from './icons/GameIcons';

interface SnapCardProps {
  cardId: string;
  level?: number;
  effectivePower?: number;
  size?: 'mini' | 'hand' | 'deck' | 'showcase';
  selected?: boolean;
  disabled?: boolean;
  owner?: 'player' | 'enemy';
  onClick?: () => void;
}

export const SnapCard: React.FC<SnapCardProps> = ({
  cardId,
  level = 1,
  effectivePower,
  size = 'hand',
  selected = false,
  disabled = false,
  owner = 'player',
  onClick,
}) => {
  const def = SNAP_CARDS[cardId];
  if (!def) return null;

  const basePower = getCardPower(cardId, level);
  const shownPower = effectivePower ?? basePower;
  const isBuffed = shownPower > basePower;
  const isDebuffed = shownPower < basePower;

  const isLinAlg = def.discipline === 'linalg';
  const isLegendary = def.rarity === 'legendary';

  const frameStyles =
    owner === 'enemy' && size === 'mini'
      ? 'border-[#FCA5A5] bg-[#FFF5F5]'
      : isLegendary
        ? 'border-[#C084FC] bg-gradient-to-b from-[#FAF5FF] to-[#F3E8FF]'
        : isLinAlg
          ? 'border-[#7DD3FC] bg-gradient-to-b from-[#FFFFFF] to-[#F0F9FF]'
          : 'border-[#FCD34D] bg-gradient-to-b from-[#FFFFFF] to-[#FFFBEB]';

  const lipShadow =
    selected
      ? '0 6px 0 #1899D6, 0 12px 24px rgba(28, 176, 246, 0.35)'
      : isLegendary
        ? '0 4px 0 #A855F7'
        : isLinAlg
          ? '0 4px 0 #38BDF8'
          : '0 4px 0 #F59E0B';

  if (size === 'mini') {
    return (
      <motion.div
        layout
        initial={{ scale: 0.45, y: owner === 'player' ? 24 : -24, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
        className={`relative flex h-[54px] w-full flex-col items-center justify-center rounded-xl border-2 px-1 py-0.5 shadow-sm ${frameStyles}`}
      >
        <CardArtSvg kind={def.artKind} className="h-7 w-7" />
        <span className="w-full truncate text-center font-display text-[8.5px] font-bold text-[#334155]">
          {def.shortName}
        </span>
        {/* Live Power Pill */}
        <span
          className={`absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-white px-1 font-display text-[10px] font-extrabold text-white shadow ${
            isBuffed
              ? 'bg-[#58CC02]'
              : isDebuffed
                ? 'bg-[#FF4B4B]'
                : owner === 'enemy'
                  ? 'bg-[#EF4444]'
                  : 'bg-[#1CB0F6]'
          }`}
        >
          {shownPower}
        </span>
      </motion.div>
    );
  }

  if (size === 'showcase') {
    return (
      <div
        style={{ boxShadow: lipShadow }}
        className={`relative flex w-[230px] flex-col items-center rounded-3xl border-[3px] p-4 text-center ${frameStyles}`}
      >
        {/* Energy Gem */}
        <span className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#9333EA] font-display text-sm font-extrabold text-white shadow-md">
          {def.cost}
        </span>
        {/* Power Gem */}
        <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#FF9600] font-display text-sm font-extrabold text-white shadow-md">
          {shownPower}
        </span>

        <div className="mt-5 flex h-24 w-24 items-center justify-center rounded-2xl bg-white/90 shadow-inner">
          <CardArtSvg kind={def.artKind} className="h-18 w-18" />
        </div>

        <h3 className="mt-3 font-display text-xl font-extrabold text-[#0F172A]">{def.name}</h3>
        <span
          className={`mt-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-white ${
            isLinAlg ? 'bg-[#1CB0F6]' : 'bg-[#FF9600]'
          }`}
        >
          {isLinAlg ? 'LinAlg 1' : 'Analysis 1'} · Lv.{level}
        </span>

        <div className="mt-3 w-full rounded-2xl border border-[#E2E8F0] bg-white p-2.5 text-left">
          <div className="font-display text-xs font-extrabold text-[#0F172A]">{def.abilityTitle}</div>
          <p className="mt-0.5 text-[11.5px] font-semibold leading-snug text-[#475569]">
            {def.abilityText}
          </p>
        </div>
      </div>
    );
  }

  // 'hand' or 'deck'
  const heightCls = size === 'hand' ? 'h-[112px]' : 'h-[118px]';
  return (
    <motion.button
      type="button"
      disabled={disabled}
      onClick={onClick}
      animate={{
        y: selected ? -10 : 0,
        scale: selected ? 1.04 : 1,
      }}
      whileTap={disabled ? undefined : { scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 450, damping: 24 }}
      style={{ boxShadow: disabled ? '0 3px 0 #CBD5E1' : lipShadow }}
      className={`relative flex w-full ${heightCls} flex-col items-center justify-between rounded-2xl border-2 p-1.5 text-center transition-opacity ${
        disabled ? 'border-[#CBD5E1] bg-[#F1F5F9] opacity-55' : frameStyles
      } ${selected ? 'ring-3 ring-[#1CB0F6]/50' : ''}`}
    >
      {/* Top Row: Energy Cost (Left) + Power (Right) */}
      <div className="flex w-full items-center justify-between">
        <span className="flex h-5.5 w-5.5 items-center justify-center rounded-full border-2 border-white bg-[#9333EA] font-display text-[11px] font-extrabold text-white shadow-sm">
          {def.cost}
        </span>
        <span className="flex h-5.5 w-5.5 items-center justify-center rounded-full border-2 border-white bg-[#FF9600] font-display text-[11px] font-extrabold text-white shadow-sm">
          {shownPower}
        </span>
      </div>

      {/* Crisp Geometric Vector Emblem */}
      <CardArtSvg kind={def.artKind} className={size === 'hand' ? 'h-10 w-10' : 'h-11 w-11'} />

      {/* Card Name + Subtle Level/Ability Tag */}
      <div className="w-full leading-tight">
        <div className="truncate font-display text-[10.5px] font-extrabold text-[#0F172A]">
          {def.shortName}
        </div>
        <div className="truncate font-mono text-[8.5px] font-bold text-[#64748B]">
          {size === 'deck' ? `Lv.${level}` : def.abilityTitle}
        </div>
      </div>
    </motion.button>
  );
};
