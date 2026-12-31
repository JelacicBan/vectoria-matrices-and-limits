import React from 'react';
import { motion } from 'framer-motion';
import { Flame, Heart, Shield, Sword } from 'lucide-react';
import { MEDIEVAL_CARDS, type MedievalCardId } from '../game/medievalArena';
import { CARD_IMAGE_URLS } from '../game/spriteLoader';

interface MedievalCardProps {
  cardId: MedievalCardId;
  selected?: boolean;
  affordable?: boolean;
  fanAngle?: number;
  compactNext?: boolean;
  onClick?: () => void;
}

function getCardImageUrl(cardId: MedievalCardId): string {
  switch (cardId) {
    case 'ritter':
      return CARD_IMAGE_URLS.knight;
    case 'bogenschuetze':
      return CARD_IMAGE_URLS.archer;
    case 'feuermagier':
      return CARD_IMAGE_URLS.mage;
    case 'golem':
      return CARD_IMAGE_URLS.golem;
    case 'feuerregen':
      return CARD_IMAGE_URLS.lance;
    case 'frostwelle':
    default:
      return CARD_IMAGE_URLS.frost;
  }
}

export const MedievalCard: React.FC<MedievalCardProps> = ({
  cardId,
  selected = false,
  affordable = true,
  fanAngle = 0,
  compactNext = false,
  onClick,
}) => {
  const def = MEDIEVAL_CARDS[cardId];
  const isSpell = def.kind === 'spell';
  const imgUrl = getCardImageUrl(cardId);

  // Small NEXT card preview slot on the right of the 4-card hand
  if (compactNext) {
    return (
      <div className="flex h-[98px] w-full min-w-0 flex-col items-center justify-between overflow-hidden border-2 border-[#4A3F32] bg-[#161310] p-1 text-center opacity-90">
        <span className="font-mono text-[8px] font-extrabold tracking-widest text-[#C89B3C] uppercase">
          NEXT
        </span>
        <div className="relative h-12 w-full overflow-hidden border border-[#6E5632]">
          <img
            src={imgUrl}
            alt={def.name}
            className="h-full w-full object-cover"
            draggable={false}
          />
          <span className="absolute left-0.5 top-0.5 bg-[#5B21B6] px-1 font-mono text-[8.5px] font-black text-white">
            {def.cost}
          </span>
        </div>
        <span className="w-full truncate font-display text-[8px] font-bold text-[#C7B9A3]">
          {def.name}
        </span>
      </div>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={onClick}
      animate={{
        y: selected ? -12 : 0,
        rotate: selected ? 0 : fanAngle,
        scale: selected ? 1.07 : 1,
      }}
      whileTap={{ scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      className={`relative flex h-[98px] w-full min-w-0 flex-col justify-between border-2 p-1 text-center transition-opacity ${
        selected
          ? 'z-20 border-[#F5C44E] bg-[#F5ECD9] shadow-[0_0_0_2px_#C89B3C,3px_6px_0_#050404]'
          : affordable
            ? 'border-[#8A6D3B] bg-gradient-to-b from-[#EDE3CE] to-[#D9C9AA] shadow-[2px_3px_0_#050404]'
            : 'border-[#4A4138] bg-[#24201C] opacity-55 shadow-[2px_2px_0_#050404]'
      }`}
    >
      {/* Top-Left Mana Crystal Gem */}
      <span
        className={`absolute -left-1.5 -top-1.5 z-10 flex h-5.5 w-5.5 items-center justify-center border-2 font-mono text-[10.5px] font-black shadow-[1px_2px_0_#050404] ${
          affordable
            ? 'border-[#E0B95F] bg-[#5B21B6] text-[#FAF3E6]'
            : 'border-[#645A50] bg-[#1F1B18] text-[#9E9282]'
        }`}
      >
        {def.cost}
      </span>

      {/* Real Illustrated Medieval Portrait from /assets/cards/*.png */}
      <div className="relative h-[54px] w-full overflow-hidden border border-[#5A4624] bg-[#14110E]">
        <img
          src={imgUrl}
          alt={def.name}
          className={`h-full w-full object-cover ${
            cardId === 'frostwelle' ? 'hue-rotate-180 saturate-150' : ''
          }`}
          draggable={false}
        />
      </div>

      {/* Card Title */}
      <div
        className={`w-full truncate font-display text-[8.5px] font-extrabold leading-none ${
          affordable || selected ? 'text-[#1C1611]' : 'text-[#C7B9A3]'
        }`}
      >
        {def.name}
      </div>

      {/* Bottom ATK/HP Emblems or Spell Seal */}
      {!isSpell ? (
        <div className="flex w-full items-center justify-between gap-0.5">
          <span className="flex flex-1 items-center justify-center gap-0.5 border border-[#7D1515] bg-[#9E1B1B] py-[1px] font-mono text-[8.5px] font-extrabold text-[#FAF3E6]">
            <Sword className="h-2.5 w-2.5" />
            {def.atk}
          </span>
          <span className="flex flex-1 items-center justify-center gap-0.5 border border-[#1E472D] bg-[#2D5A3C] py-[1px] font-mono text-[8.5px] font-extrabold text-[#FAF3E6]">
            <Heart className="h-2.5 w-2.5 fill-current" />
            {def.hp}
          </span>
        </div>
      ) : (
        <div className="flex w-full items-center justify-center gap-0.5 border border-[#7D1515] bg-[#7D1515] py-[1px] font-display text-[8px] font-extrabold tracking-wider text-[#F5C44E] uppercase">
          {cardId === 'feuerregen' ? <Flame className="h-2.5 w-2.5" /> : <Shield className="h-2.5 w-2.5" />}
          <span>Zauber</span>
        </div>
      )}
    </motion.button>
  );
};
