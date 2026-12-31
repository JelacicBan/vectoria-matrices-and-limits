import React from 'react';
import { motion } from 'framer-motion';
import { Flame, Heart, Shield, Sword } from 'lucide-react';
import { MEDIEVAL_CARDS, type MedievalCardId } from '../game/medievalArena';

interface MedievalCardProps {
  cardId: MedievalCardId;
  selected: boolean;
  affordable: boolean;
  fanAngle: number;
  onClick: () => void;
}

const CardPortraitSvg: React.FC<{ cardId: MedievalCardId }> = ({ cardId }) => {
  if (cardId === 'ritter') {
    return (
      <svg viewBox="0 0 64 56" className="h-11 w-12" aria-hidden="true">
        <rect x="4" y="4" width="56" height="48" fill="#233754" stroke="#8A6D3B" strokeWidth="2" />
        {/* Knight Helm & Plume */}
        <path d="M26 10 H38 L36 16 H28 Z" fill="#E0B95F" />
        <path d="M22 16 H42 L44 33 L32 42 L20 33 Z" fill="#C9D1DA" stroke="#181412" strokeWidth="2" />
        <line x1="23" y1="26" x2="41" y2="26" stroke="#181412" strokeWidth="3" />
        <line x1="32" y1="18" x2="32" y2="38" stroke="#181412" strokeWidth="2.5" />
        {/* Broadsword behind */}
        <line x1="48" y1="10" x2="48" y2="44" stroke="#F0F4F8" strokeWidth="3.5" />
        <line x1="43" y1="36" x2="53" y2="36" stroke="#C89B3C" strokeWidth="3" />
      </svg>
    );
  }
  if (cardId === 'bogenschuetze') {
    return (
      <svg viewBox="0 0 64 56" className="h-11 w-12" aria-hidden="true">
        <rect x="4" y="4" width="56" height="48" fill="#1F3D29" stroke="#8A6D3B" strokeWidth="2" />
        {/* Hood */}
        <path d="M32 10 L46 28 L42 44 H22 L18 28 Z" fill="#2F6E44" stroke="#14110E" strokeWidth="2" />
        <circle cx="32" cy="26" r="6" fill="#E8DFCE" />
        {/* Longbow & Arrow */}
        <path d="M46 12 Q56 28 46 44" stroke="#C89B3C" strokeWidth="3" fill="none" />
        <line x1="24" y1="28" x2="54" y2="28" stroke="#E8DFCE" strokeWidth="2" />
        <polygon points="56,28 50,25 50,31" fill="#E0B95F" />
      </svg>
    );
  }
  if (cardId === 'golem') {
    return (
      <svg viewBox="0 0 64 56" className="h-11 w-12" aria-hidden="true">
        <rect x="4" y="4" width="56" height="48" fill="#3B332A" stroke="#8A6D3B" strokeWidth="2" />
        {/* Heavy Stone Shoulders & Rune Core */}
        <polygon points="14,46 18,18 32,12 46,18 50,46" fill="#8A7F72" stroke="#181412" strokeWidth="2.2" />
        <rect x="27" y="24" width="10" height="10" fill="#F5C44E" stroke="#5A4212" strokeWidth="1.5" />
        <rect x="24" y="16" width="4" height="3" fill="#FF9A3C" />
        <rect x="36" y="16" width="4" height="3" fill="#FF9A3C" />
      </svg>
    );
  }
  if (cardId === 'feuermagier') {
    return (
      <svg viewBox="0 0 64 56" className="h-11 w-12" aria-hidden="true">
        <rect x="4" y="4" width="56" height="48" fill="#3D1717" stroke="#8A6D3B" strokeWidth="2" />
        {/* Pointed Hat */}
        <polygon points="32,8 46,26 18,26" fill="#8C1D1D" stroke="#E0B95F" strokeWidth="1.8" />
        <circle cx="32" cy="34" r="7" fill="#1C1611" stroke="#C89B3C" strokeWidth="1.5" />
        <circle cx="29" cy="33" r="1.5" fill="#FF9A3C" />
        <circle cx="35" cy="33" r="1.5" fill="#FF9A3C" />
        {/* Fireball Orb */}
        <circle cx="49" cy="20" r="6" fill="#FF6A1A" />
        <circle cx="49" cy="20" r="3" fill="#FFF0A8" />
      </svg>
    );
  }
  if (cardId === 'feuerregen') {
    return (
      <svg viewBox="0 0 64 56" className="h-11 w-12" aria-hidden="true">
        <rect x="4" y="4" width="56" height="48" fill="#381212" stroke="#C89B3C" strokeWidth="2" />
        <line x1="16" y1="10" x2="28" y2="32" stroke="#FF8C24" strokeWidth="4" />
        <circle cx="28" cy="34" r="6" fill="#FF5722" />
        <line x1="34" y1="8" x2="46" y2="34" stroke="#FFB347" strokeWidth="4" />
        <circle cx="46" cy="36" r="7" fill="#FF6A1A" />
        <circle cx="46" cy="36" r="3" fill="#FFF3B0" />
      </svg>
    );
  }
  // frostwelle
  return (
    <svg viewBox="0 0 64 56" className="h-11 w-12" aria-hidden="true">
      <rect x="4" y="4" width="56" height="48" fill="#163042" stroke="#7DD3FC" strokeWidth="2" />
      <polygon points="32,10 40,28 32,46 24,28" fill="#7DD3FC" stroke="#E0F2FE" strokeWidth="1.8" />
      <polygon points="14,28 32,21 50,28 32,35" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.5" />
    </svg>
  );
};

export const MedievalCard: React.FC<MedievalCardProps> = ({
  cardId,
  selected,
  affordable,
  fanAngle,
  onClick,
}) => {
  const def = MEDIEVAL_CARDS[cardId];
  const isSpell = def.kind === 'spell';

  return (
    <motion.button
      type="button"
      onClick={onClick}
      animate={{
        y: selected ? -14 : 0,
        rotate: selected ? 0 : fanAngle,
        scale: selected ? 1.07 : 1,
      }}
      whileTap={{ scale: 0.94 }}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      className={`relative flex h-[112px] w-full flex-col items-center justify-between border-2 p-1.5 text-center transition-opacity ${
        selected
          ? 'z-20 border-[#F5C44E] bg-[#F5ECD9] shadow-[0_0_0_2px_#C89B3C,4px_8px_0_#050404]'
          : affordable
            ? 'border-[#8A6D3B] bg-gradient-to-b from-[#EFE6D4] to-[#DED0B6] shadow-[2px_4px_0_#050404]'
            : 'border-[#4A4138] bg-[#26221E] opacity-55 shadow-[2px_2px_0_#050404]'
      }`}
    >
      {/* Top-Left Mana Crystal Gem */}
      <span
        className={`absolute -left-1.5 -top-1.5 flex h-6 w-6 items-center justify-center border-2 font-mono text-[11px] font-black shadow-[1px_2px_0_#050404] ${
          affordable
            ? 'border-[#E0B95F] bg-[#5B21B6] text-[#FAF3E6]'
            : 'border-[#645A50] bg-[#1F1B18] text-[#9E9282]'
        }`}
      >
        {def.cost}
      </span>

      {/* Portrait Frame */}
      <div className="mt-0.5 flex items-center justify-center">
        <CardPortraitSvg cardId={cardId} />
      </div>

      {/* Card Title */}
      <div
        className={`w-full truncate font-display text-[9.5px] font-extrabold leading-tight ${
          affordable || selected ? 'text-[#1C1611]' : 'text-[#C7B9A3]'
        }`}
      >
        {def.name}
      </div>

      {/* Bottom ATK/HP Emblems or Spell Seal */}
      {!isSpell ? (
        <div className="flex w-full items-center justify-between gap-1">
          <span className="flex flex-1 items-center justify-center gap-0.5 border border-[#7D1515] bg-[#9E1B1B] py-0.5 font-mono text-[9.5px] font-extrabold text-[#FAF3E6]">
            <Sword className="h-2.5 w-2.5" />
            {def.atk}
          </span>
          <span className="flex flex-1 items-center justify-center gap-0.5 border border-[#1E472D] bg-[#2D5A3C] py-0.5 font-mono text-[9.5px] font-extrabold text-[#FAF3E6]">
            <Heart className="h-2.5 w-2.5 fill-current" />
            {def.hp}
          </span>
        </div>
      ) : (
        <div className="flex w-full items-center justify-center gap-1 border border-[#7D1515] bg-[#7D1515] py-0.5 font-display text-[9px] font-extrabold tracking-wider text-[#F5C44E] uppercase">
          {cardId === 'feuerregen' ? <Flame className="h-2.5 w-2.5" /> : <Shield className="h-2.5 w-2.5" />}
          <span>Zauber</span>
        </div>
      )}
    </motion.button>
  );
};
