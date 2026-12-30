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

  const costBadgeCls = !canPlay
    ? 'border-[#9e3333] bg-[#301010] text-[#f5a3a3]'
    : upgraded
      ? 'border-[#f0cf7d] bg-[#3a280e] text-[#fff0c2]'
      : isLinAlg
        ? 'border-[#65c6bf] bg-[#132b2a] text-[#bff5f0]'
        : 'border-[#d99b44] bg-[#33210d] text-[#fce0ad]';

  const previewCls =
    preview?.tone === 'gold'
      ? 'border-[#e8c47a] bg-[#38270c] text-[#fff0bd]'
      : preview?.tone === 'emerald'
        ? 'border-[#49b87c] bg-[#112e1e] text-[#a9f5cb]'
        : preview?.tone === 'crimson'
          ? 'border-[#c93b3b] bg-[#331010] text-[#ffbdbd]'
          : isLinAlg
            ? 'border-[#4ab3ad]/60 bg-[#112424] text-[#b4ebe7]'
            : 'border-[#c99a4b]/60 bg-[#291d0f] text-[#f5dca8]';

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
      ? 'h-[194px] w-[172px] p-2'
      : 'h-[208px] w-[192px] p-2.5';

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
      className={`group relative flex select-none flex-col justify-between overflow-hidden rounded-lg ${cardSurface} ${
        interactive && canPlay
          ? 'cursor-pointer active:scale-95 hover:-translate-y-1 hover:brightness-110'
          : interactive
            ? 'cursor-not-allowed opacity-60 grayscale-[35%]'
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
      {/* Subtle candle-gold sheen following mouse */}
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        style={{
          background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(235, 200, 120, 0.16), transparent 62%)`,
        }}
      />

      {/* Brass Corner Rivets */}
      <span className="pointer-events-none absolute left-1 top-1 h-1 w-1 rounded-full bg-[#c99a4b]/60" />
      <span className="pointer-events-none absolute right-1 top-1 h-1 w-1 rounded-full bg-[#c99a4b]/60" />
      <span className="pointer-events-none absolute bottom-1 left-1 h-1 w-1 rounded-full bg-[#c99a4b]/60" />
      <span className="pointer-events-none absolute bottom-1 right-1 h-1 w-1 rounded-full bg-[#c99a4b]/60" />

      {/* Top Row: Mana Crystal + Discipline Tag + Keybind */}
      <div className="relative z-10 flex items-center justify-between gap-1">
        <div
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 font-mono text-[11px] font-extrabold shadow ${costBadgeCls}`}
        >
          {def.cost}
        </div>
        <span className="truncate font-mono text-[8.5px] font-bold uppercase tracking-[0.14em] text-[#c7b08a]">
          {def.topicLabel}
        </span>
        {shortcut !== undefined ? (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#5e482c] bg-[#16110c] font-mono text-[10px] font-bold text-[#bfa782]">
            {shortcut}
          </span>
        ) : (
          <span className="font-mono text-[8.5px] text-[#8f7958]">a={def.sequenceValue}</span>
        )}
      </div>

      {/* Engraved Card Title */}
      <div className="relative z-10 mt-1 text-center">
        <h3 className="truncate font-display text-[12.5px] font-bold tracking-wide text-[#f5e7cb]">
          {def.name}
          {upgraded && <span className="ml-1 text-[#f5c85b]">+1</span>}
        </h3>
      </div>

      {/* Recessed Iron Formula Plate */}
      <div className="relative z-10 my-1 flex min-h-[38px] items-center justify-center overflow-hidden rounded border border-[#594329]/70 bg-[#0d0a08]/95 px-1.5 py-1 text-[#f2dfba]">
        <div className="katex-card flex max-w-full items-center justify-center text-center">
          <KaTeXMath latex={def.formulaLatex} />
        </div>
      </div>

      {/* Big Tactile Live Damage / Crit / Shield Banner */}
      {preview && (
        <div
          className={`relative z-10 mb-1 truncate rounded border px-1.5 py-0.5 text-center font-mono text-[9.5px] font-extrabold tracking-wide ${previewCls} ${
            preview.highlight ? 'animate-pulse' : ''
          }`}
        >
          {preview.label}
        </div>
      )}

      {/* Punchy 2-line Grimoire Description */}
      <p className="relative z-10 line-clamp-2 text-center font-serif text-[11px] leading-[1.25] text-[#d6c5a7]">
        {def.description}
      </p>

      {/* Bottom Tag Strip */}
      <div className="relative z-10 mt-1 flex items-center justify-between border-t border-[#4a3723]/60 pt-0.5 font-mono text-[8px] uppercase tracking-wider text-[#8e7858]">
        <span>{def.tag ?? def.kind}</span>
        <span>aₙ={def.sequenceValue}</span>
      </div>
    </motion.div>
  );
};
