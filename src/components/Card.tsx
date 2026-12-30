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
  interactive = true,
}) => {
  const def = CARDS[defId];
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [isDragging, setIsDragging] = useState(false);

  if (!def) return null;

  const isLinAlg = def.discipline === 'linalg';

  const borderCls = upgraded
    ? canPlay
      ? 'border-amber-400/80 hover:border-yellow-300 shadow-[0_0_20px_rgba(245,158,11,0.22)]'
      : 'border-amber-500/40'
    : isLinAlg
      ? canPlay
        ? 'border-cyan-500/45 hover:border-cyan-300/90'
        : 'border-slate-700/70'
      : canPlay
        ? 'border-amber-500/45 hover:border-amber-300/90'
        : 'border-slate-700/70';

  const glowShadow = upgraded
    ? 'hover:shadow-[0_14px_36px_-6px_rgba(251,191,36,0.48)]'
    : isLinAlg
      ? 'hover:shadow-[0_14px_34px_-8px_rgba(34,211,238,0.38)]'
      : 'hover:shadow-[0_14px_34px_-8px_rgba(245,158,11,0.38)]';

  const topicPillCls = isLinAlg
    ? 'bg-cyan-950/90 text-cyan-300 border-cyan-500/35'
    : 'bg-amber-950/90 text-amber-300 border-amber-500/35';

  const costBadgeCls = !canPlay
    ? 'border-rose-500/50 bg-rose-950/80 text-rose-300'
    : isLinAlg
      ? 'border-cyan-400/80 bg-cyan-950 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.45)]'
      : 'border-amber-400/80 bg-amber-950 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.45)]';

  const previewCls =
    preview?.tone === 'gold'
      ? 'border-amber-300/80 bg-amber-950/95 text-yellow-200 shadow-[0_0_10px_rgba(251,191,36,0.35)]'
      : preview?.tone === 'emerald'
        ? 'border-emerald-400/60 bg-emerald-950/90 text-emerald-200'
        : preview?.tone === 'crimson'
          ? 'border-rose-500/70 bg-rose-950/90 text-rose-200'
          : preview?.tone === 'amber'
            ? 'border-amber-500/40 bg-amber-950/80 text-amber-200'
            : 'border-cyan-500/40 bg-cyan-950/80 text-cyan-200';

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive || isDragging || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 18;
    const rx = (0.5 - py) * 16;
    setTilt({ rx, ry, gx: px * 100, gy: py * 100 });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setIsDragging(false);
    if (canPlay && onPlay && info.offset.y < -65) {
      onPlay();
    }
  };

  return (
    <motion.div
      ref={cardRef}
      drag={interactive && canPlay ? 'y' : false}
      dragSnapToOrigin
      dragElastic={0.22}
      dragConstraints={{ top: -150, bottom: 16 }}
      onDragStart={() => setIsDragging(true)}
      onDragEnd={handleDragEnd}
      onMouseEnter={() => {
        if (interactive) sfx.playCardHover();
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={() => {
        if (interactive && canPlay && onPlay && !isDragging) {
          onPlay();
        }
      }}
      style={{
        transform: `perspective(800px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        transition: isDragging ? 'none' : 'transform 140ms ease-out',
      }}
      className={`group relative flex select-none flex-col justify-between overflow-hidden rounded-xl border bg-gradient-to-b from-[#161e31] via-[#101625] to-[#0b0f1b] ${borderCls} ${
        interactive && canPlay ? `cursor-pointer ${glowShadow}` : interactive ? 'cursor-not-allowed opacity-65' : ''
      } ${compact ? 'h-[208px] w-[178px] p-2.5' : 'h-[224px] w-[198px] p-2.5'} shadow-xl`}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={`${def.name}, cost ${def.cost} energy. ${def.description}`}
      onKeyDown={(e) => {
        if (interactive && canPlay && onPlay && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onPlay();
        }
      }}
    >
      {/* Dynamic holographic specular highlight */}
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        style={{
          background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, ${
            isLinAlg ? 'rgba(34,211,238,0.16)' : 'rgba(251,191,36,0.16)'
          }, transparent 60%)`,
        }}
      />

      {/* Subtle top hairline accent */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${
          isLinAlg
            ? 'bg-gradient-to-r from-transparent via-cyan-400/80 to-transparent'
            : 'bg-gradient-to-r from-transparent via-amber-400/80 to-transparent'
        }`}
      />

      {/* Top Row: Cost + Topic + Shortcut */}
      <div className="relative z-10 flex items-center justify-between gap-1.5">
        <div
          className={`flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-md border font-mono text-[11px] font-bold ${costBadgeCls}`}
        >
          {def.cost}
        </div>
        <span
          className={`truncate rounded border px-1.5 py-0.5 font-mono text-[8.5px] font-semibold uppercase tracking-wider ${topicPillCls}`}
        >
          {def.topicLabel}
        </span>
        {shortcut !== undefined ? (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-slate-700/80 bg-slate-900/90 font-mono text-[10px] font-semibold text-slate-400">
            {shortcut}
          </span>
        ) : (
          <span className="font-mono text-[9px] text-slate-500">a={def.sequenceValue}</span>
        )}
      </div>

      {/* Card Title */}
      <div className="relative z-10 mt-1">
        <div className="flex items-center justify-between gap-1">
          <h3 className="truncate font-display text-[12.5px] font-bold leading-snug text-slate-50">
            {def.name}
            {upgraded && <span className="ml-1 text-amber-300">+1</span>}
          </h3>
          {def.tag && (
            <span className="shrink-0 rounded bg-slate-800/90 px-1 py-0.5 font-mono text-[8px] font-semibold text-slate-300">
              {def.tag}
            </span>
          )}
        </div>
        <p className="truncate font-mono text-[9px] leading-snug text-slate-400">{def.subtitle}</p>
      </div>

      {/* Centerpiece KaTeX Formula Box */}
      <div
        className={`relative z-10 my-1 flex min-h-[42px] items-center justify-center overflow-hidden rounded-lg border bg-[#070a12]/90 px-1.5 py-1 ${
          isLinAlg ? 'border-cyan-500/20 text-cyan-100' : 'border-amber-500/20 text-amber-100'
        }`}
      >
        <div className="katex-card flex max-w-full items-center justify-center text-center">
          <KaTeXMath latex={def.formulaLatex} />
        </div>
      </div>

      {/* Live Preview Chip */}
      {preview && (
        <div
          className={`relative z-10 mb-1 truncate rounded border px-1.5 py-0.5 text-center font-mono text-[9px] font-semibold ${previewCls} ${
            preview.highlight ? 'animate-pulse' : ''
          }`}
        >
          {preview.label}
        </div>
      )}

      {/* Description */}
      <p className="relative z-10 text-[10px] leading-[1.3] text-slate-300">
        {def.description}
      </p>

      {/* Bottom micro-footer: Sequence value for Monotonic Bound */}
      <div className="relative z-10 mt-1 flex items-center justify-between border-t border-slate-800/80 pt-0.5 font-mono text-[8.5px] text-slate-500">
        <span>{isLinAlg ? 'LINALG 1' : 'ANALYSIS 1'}</span>
        <span>aₙ={def.sequenceValue}</span>
      </div>
    </motion.div>
  );
};
