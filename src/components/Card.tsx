import React, { useRef, useState } from 'react';
import { motion, type PanInfo } from 'framer-motion';
import { CARDS } from '../data/cards';
import type { LiveCardPreview } from '../game/cardPreview';
import { sfx } from '../audio/sfx';
import { KaTeXMath } from './KaTeXMath';

interface CardProps {
  defId: string;
  upgraded?: boolean;
  canPlay: boolean;
  shortcut?: number;
  preview?: LiveCardPreview | null;
  onPlay?: () => void;
  compact?: boolean;
  mobile?: boolean;
  disableDrag?: boolean;
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  defId,
  upgraded = false,
  canPlay,
  shortcut,
  preview,
  onPlay,
  compact = false,
  mobile = false,
  disableDrag = false,
  interactive = true,
}) => {
  const def = CARDS[defId];
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [isDragging, setIsDragging] = useState(false);

  if (!def) return null;

  const isLinAlg = def.discipline === 'linalg';

  const cardSurface = upgraded
    ? 'card-vellum-forged'
    : isLinAlg
      ? 'card-vellum-linalg'
      : 'card-vellum-analysis';

  // Hearthstone Mana Gem / Clash Royale Elixir Orb!
  const costBadgeCls = !canPlay
    ? 'border-[#b91c1c] bg-gradient-to-b from-[#ef4444] to-[#991b1b] text-white'
    : 'border-[#fef08a] bg-gradient-to-b from-[#38bdf8] via-[#2563eb] to-[#1d4ed8] text-white shadow-[0_2px_6px_rgba(37,99,235,0.65)]';

  const bannerCls = isLinAlg
    ? 'bg-gradient-to-r from-[#1d5fb8] via-[#2b7be0] to-[#1d5fb8] text-white'
    : 'bg-gradient-to-r from-[#b85d12] via-[#e08624] to-[#b85d12] text-white';

  const previewCls =
    preview?.tone === 'gold'
      ? 'border-[#d97706] bg-gradient-to-r from-[#fef08a] to-[#fde047] text-[#78350f]'
      : preview?.tone === 'emerald'
        ? 'border-[#15803d] bg-[#dcfce7] text-[#14532d]'
        : preview?.tone === 'crimson'
          ? 'border-[#b91c1c] bg-[#fee2e2] text-[#7f1d1d]'
          : isLinAlg
            ? 'border-[#2563eb] bg-[#dbeafe] text-[#1e3a8a]'
            : 'border-[#d97706] bg-[#fef3c7] text-[#78350f]';

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive || isDragging || disableDrag || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 16,
      ry: (px - 0.5) * 18,
      gx: px * 100,
      gy: py * 100,
    });
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setIsDragging(false);
    if (canPlay && onPlay && info.offset.y < -60) {
      onPlay();
    }
  };

  const sizeCls = mobile
    ? 'h-[192px] w-[158px] shrink-0 p-2'
    : compact
      ? 'h-[196px] w-[172px] p-2'
      : 'h-[210px] w-[192px] p-2.5';

  return (
    <motion.div
      ref={cardRef}
      drag={interactive && canPlay && !disableDrag ? 'y' : false}
      dragSnapToOrigin
      dragElastic={0.22}
      dragConstraints={{ top: -160, bottom: 16 }}
      onDragStart={() => setIsDragging(true)}
      onDragEnd={handleDragEnd}
      onMouseEnter={() => {
        if (interactive && !disableDrag) sfx.playCardHover();
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
      onClick={() => {
        if (interactive && canPlay && onPlay && !isDragging) {
          onPlay();
        }
      }}
      style={
        disableDrag
          ? undefined
          : {
              transform: `perspective(820px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition: isDragging ? 'none' : 'transform 130ms ease-out',
            }
      }
      className={`group relative flex select-none flex-col justify-between overflow-hidden rounded-xl ${cardSurface} ${
        interactive && canPlay
          ? 'cursor-pointer active:scale-95 hover:-translate-y-1 hover:brightness-[1.03]'
          : interactive
            ? 'cursor-not-allowed opacity-65 grayscale-[30%]'
            : ''
      } ${sizeCls}`}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={`${def.name}, Kost ${def.cost}. ${def.description}`}
      onKeyDown={(e) => {
        if (interactive && canPlay && onPlay && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onPlay();
        }
      }}
    >
      {/* Warm sunlit shimmer on hover */}
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        style={{
          background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255, 255, 255, 0.45), transparent 60%)`,
        }}
      />

      {/* Top Row: Mana Crystal + Topic Pill + Shortcut */}
      <div className="relative z-10 flex items-center justify-between gap-1">
        <div
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 font-display text-sm font-bold ${costBadgeCls}`}
        >
          {def.cost}
        </div>
        <span className="truncate font-mono text-[8.5px] font-extrabold uppercase tracking-wider text-[#6e4b26]">
          {def.topicLabel}
        </span>
        {shortcut !== undefined ? (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[#c9a165] bg-[#f0dcb4] font-mono text-[10px] font-extrabold text-[#5c3c1b]">
            {shortcut}
          </span>
        ) : (
          <span className="font-mono text-[8.5px] font-bold text-[#8a6539]">a={def.sequenceValue}</span>
        )}
      </div>

      {/* Stylized Banner Ribbon Title */}
      <div className={`relative z-10 mt-1 rounded-md px-1.5 py-0.5 text-center shadow-sm ${bannerCls}`}>
        <h3 className="truncate font-display text-[12px] font-bold tracking-wide drop-shadow-sm">
          {def.name}
          {upgraded && <span className="ml-1 text-[#fef08a]">+1</span>}
        </h3>
      </div>

      {/* Clean Cream Formula Medallion */}
      <div className="relative z-10 my-1 flex min-h-[38px] items-center justify-center overflow-hidden rounded-lg border-2 border-[#d4b077] bg-[#fffdf7] px-1.5 py-1 text-[#24160a] shadow-inner">
        <div className="katex-card flex max-w-full items-center justify-center text-center">
          <KaTeXMath latex={def.formulaLatex} />
        </div>
      </div>

      {/* Bold Live Effect Badge */}
      {preview && (
        <div
          className={`relative z-10 mb-1 truncate rounded-md border px-1.5 py-0.5 text-center font-mono text-[9.5px] font-extrabold ${previewCls} ${
            preview.highlight ? 'animate-pulse' : ''
          }`}
        >
          {preview.label}
        </div>
      )}

      {/* Readable Dark Ink Description */}
      <p className="relative z-10 line-clamp-2 text-center text-[10.5px] font-bold leading-[1.25] text-[#3d2814]">
        {def.description}
      </p>

      {/* Bottom Tag */}
      <div className="relative z-10 mt-1 flex items-center justify-between border-t border-[#d9ba86] pt-0.5 font-mono text-[8px] font-bold uppercase tracking-wider text-[#7d5a32]">
        <span>{def.tag ?? def.kind}</span>
        <span>aₙ={def.sequenceValue}</span>
      </div>
    </motion.div>
  );
};
