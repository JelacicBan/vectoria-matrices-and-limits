import React from 'react';
import { motion } from 'framer-motion';
import { Flame, Heart, Shield, Sparkles, Sword, Zap } from 'lucide-react';
import { SNAP_CARDS, getCardCombatStats } from '../game/snapCards';
import type { LaneUnitState } from '../game/snapEngine';
import { CardArtSvg } from './icons/GameIcons';

interface SnapCardProps {
  cardId: string;
  level?: number;
  unit?: LaneUnitState;
  size?: 'lane' | 'hand' | 'deck' | 'showcase';
  selected?: boolean;
  disabled?: boolean;
  highlightOverdrive?: boolean;
  isAttacking?: boolean;
  owner?: 'player' | 'enemy';
  onClick?: () => void;
}

export const SnapCard: React.FC<SnapCardProps> = ({
  cardId,
  level = 1,
  unit,
  size = 'hand',
  selected = false,
  disabled = false,
  highlightOverdrive = false,
  isAttacking = false,
  owner = 'player',
  onClick,
}) => {
  const def = SNAP_CARDS[cardId];
  if (!def) return null;

  const baseStats = getCardCombatStats(cardId, unit?.level ?? level);
  const shownAtk = unit ? unit.atk : baseStats.atk;
  const shownHp = unit ? unit.hp : baseStats.hp;
  const maxHp = unit ? unit.maxHp : baseStats.hp;
  const hasShield = unit ? unit.hasShield : def.keywords.includes('Schild');
  const keywords = unit ? unit.keywords : def.keywords;
  const isOverdriven = unit?.overdriven ?? false;
  const isSpell = def.type === 'spell';

  const isLinAlg = def.discipline === 'linalg';
  const isLegendary = def.rarity === 'legendary';

  const frameStyles =
    owner === 'enemy' && size === 'lane'
      ? 'border-[#FCA5A5] bg-gradient-to-b from-[#FFFFFF] to-[#FFF1F2]'
      : isOverdriven
        ? 'border-[#A855F7] bg-gradient-to-b from-[#FAF5FF] to-[#F3E8FF]'
        : isLegendary
          ? 'border-[#C084FC] bg-gradient-to-b from-[#FAF5FF] to-[#F3E8FF]'
          : isLinAlg
            ? 'border-[#7DD3FC] bg-gradient-to-b from-[#FFFFFF] to-[#F0F9FF]'
            : 'border-[#FCD34D] bg-gradient-to-b from-[#FFFFFF] to-[#FFFBEB]';

  const lipShadow =
    selected
      ? '0 6px 0 #1899D6, 0 12px 24px rgba(28, 176, 246, 0.35)'
      : highlightOverdrive
        ? '0 4px 0 #7E22CE, 0 0 16px rgba(147, 51, 234, 0.35)'
        : isLegendary
          ? '0 4px 0 #A855F7'
          : isLinAlg
            ? '0 4px 0 #38BDF8'
            : '0 4px 0 #F59E0B';

  // ── ON-BOARD LANE UNIT ─────────────────────────────────────────────────
  if (size === 'lane') {
    const isDamaged = shownHp < maxHp;
    const isBuffedAtk = shownAtk > baseStats.atk;
    const hasFirstStrike = keywords.includes('Erstschlag');
    const hasBreakthrough = keywords.includes('Durchbruch');

    return (
      <motion.div
        layout
        initial={{ scale: 0.5, y: owner === 'player' ? 28 : -28, opacity: 0 }}
        animate={{
          scale: isAttacking ? 1.08 : 1,
          y: isAttacking ? (owner === 'player' ? -12 : 12) : 0,
          opacity: 1,
        }}
        exit={{ scale: 0.4, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 22 }}
        onClick={onClick}
        style={{
          boxShadow: highlightOverdrive
            ? '0 4px 0 #7E22CE, 0 0 0 3px rgba(168,85,247,0.45)'
            : owner === 'enemy'
              ? '0 3px 0 #F87171'
              : isOverdriven
                ? '0 3px 0 #9333EA'
                : '0 3px 0 #38BDF8',
        }}
        className={`relative flex h-[78px] w-full flex-col items-center justify-between rounded-2xl border-2 px-1.5 py-1.5 transition-all ${frameStyles} ${
          onClick ? 'cursor-pointer' : ''
        } ${hasShield ? 'ring-2 ring-[#38BDF8] ring-offset-1' : ''}`}
      >
        {/* Top Keyword Icons */}
        <div className="flex w-full items-center justify-between">
          <div className="flex items-center gap-0.5">
            {hasShield && (
              <span
                title="Schild"
                className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0EA5E9] text-white shadow-xs"
              >
                <Shield className="h-2.5 w-2.5" />
              </span>
            )}
            {hasFirstStrike && (
              <span
                title="Erstschlag"
                className="flex h-4 w-4 items-center justify-center rounded-full bg-[#F59E0B] text-white shadow-xs"
              >
                <Zap className="h-2.5 w-2.5" />
              </span>
            )}
            {hasBreakthrough && (
              <span
                title="Durchbruch"
                className="flex h-4 w-4 items-center justify-center rounded-full bg-[#EF4444] text-white shadow-xs"
              >
                <Flame className="h-2.5 w-2.5" />
              </span>
            )}
          </div>
          {isOverdriven && (
            <span className="flex h-4 items-center gap-0.5 rounded-full bg-[#9333EA] px-1 font-mono text-[8px] font-extrabold text-white">
              <Sparkles className="h-2.5 w-2.5" />
              OD
            </span>
          )}
        </div>

        {/* Crisp Vector Art + Short Name */}
        <div className="flex flex-col items-center leading-none">
          <CardArtSvg kind={def.artKind} className="h-8 w-8" />
          <span className="mt-0.5 max-w-[78px] truncate font-display text-[9px] font-extrabold text-[#1E293B]">
            {def.shortName}
          </span>
        </div>

        {/* Bottom ATK (Left) & HP (Right) Badges */}
        <div className="flex w-full items-center justify-between">
          <span
            className={`flex h-5 min-w-[24px] items-center justify-center gap-0.5 rounded-lg border border-white px-1 font-display text-[10px] font-extrabold text-white shadow-xs ${
              isBuffedAtk ? 'bg-[#9333EA]' : 'bg-[#F97316]'
            }`}
          >
            <Sword className="h-2.5 w-2.5" />
            {shownAtk}
          </span>
          <span
            className={`flex h-5 min-w-[24px] items-center justify-center gap-0.5 rounded-lg border border-white px-1 font-display text-[10px] font-extrabold text-white shadow-xs ${
              isDamaged ? 'bg-[#EF4444]' : 'bg-[#16A34A]'
            }`}
          >
            <Heart className="h-2.5 w-2.5 fill-current" />
            {shownHp}
          </span>
        </div>
      </motion.div>
    );
  }

  // ── SHOWCASE (DECK INSPECTION MODAL) ───────────────────────────────────
  if (size === 'showcase') {
    return (
      <div
        style={{ boxShadow: lipShadow }}
        className={`relative flex w-[248px] flex-col items-center rounded-3xl border-[3px] p-4 text-center ${frameStyles}`}
      >
        {/* Energy Gem */}
        <span className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#9333EA] font-display text-sm font-extrabold text-white shadow-md">
          {def.cost}
        </span>

        {/* Type Badge */}
        <span
          className={`absolute right-3 top-3 rounded-full border-2 border-white px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase text-white shadow-sm ${
            isSpell ? 'bg-[#9333EA]' : 'bg-[#0F172A]'
          }`}
        >
          {isSpell ? 'Zauber' : 'Einheit'}
        </span>

        <div className="mt-6 flex h-24 w-24 items-center justify-center rounded-2xl bg-white/90 shadow-inner">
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

        {/* Combat Stats Row */}
        {!isSpell ? (
          <div className="mt-2.5 flex items-center justify-center gap-2">
            <span className="flex items-center gap-1 rounded-xl bg-[#FFF7ED] px-2.5 py-1 font-display text-xs font-extrabold text-[#EA580C] border border-[#FED7AA]">
              <Sword className="h-3.5 w-3.5" /> {shownAtk} ATK
            </span>
            <span className="flex items-center gap-1 rounded-xl bg-[#F0FDF4] px-2.5 py-1 font-display text-xs font-extrabold text-[#15803D] border border-[#BBF7D0]">
              <Heart className="h-3.5 w-3.5 fill-current" /> {shownHp} HP
            </span>
          </div>
        ) : (
          <div className="mt-2.5 flex items-center justify-center">
            <span className="flex items-center gap-1 rounded-xl bg-[#FAF5FF] px-3 py-1 font-display text-xs font-extrabold text-[#7E22CE] border border-[#E9D5FF]">
              <Sparkles className="h-3.5 w-3.5" /> Stärke {shownAtk}
            </span>
          </div>
        )}

        {/* Keyword Pills */}
        {keywords.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1">
            {keywords.map((kw) => (
              <span
                key={kw}
                className="rounded-full bg-[#E2E8F0] px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-[#334155]"
              >
                {kw}
              </span>
            ))}
          </div>
        )}

        <div className="mt-3 w-full rounded-2xl border border-[#E2E8F0] bg-white p-2.5 text-left">
          <div className="font-display text-xs font-extrabold text-[#0F172A]">{def.abilityTitle}</div>
          <p className="mt-0.5 text-[11.5px] font-semibold leading-snug text-[#475569]">
            {def.abilityText}
          </p>
        </div>
      </div>
    );
  }

  // ── HAND / DECK CARD ───────────────────────────────────────────────────
  const heightCls = size === 'hand' ? 'h-[114px]' : 'h-[124px]';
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
      {/* Top Row: Energy Cost (Left) + Type/Keyword Icon (Right) */}
      <div className="flex w-full items-center justify-between">
        <span className="flex h-5.5 w-5.5 items-center justify-center rounded-full border-2 border-white bg-[#9333EA] font-display text-[11px] font-extrabold text-white shadow-sm">
          {def.cost}
        </span>
        {isSpell ? (
          <span className="flex h-5 items-center gap-0.5 rounded-full bg-[#9333EA] px-1.5 font-mono text-[8.5px] font-extrabold uppercase text-white">
            <Sparkles className="h-2.5 w-2.5" />
            Zauber
          </span>
        ) : (
          <div className="flex items-center gap-0.5">
            {keywords.includes('Schild') && <Shield className="h-3.5 w-3.5 text-[#0284C7]" />}
            {keywords.includes('Erstschlag') && <Zap className="h-3.5 w-3.5 text-[#D97706]" />}
            {keywords.includes('Durchbruch') && <Flame className="h-3.5 w-3.5 text-[#DC2626]" />}
          </div>
        )}
      </div>

      {/* Crisp Geometric Vector Emblem */}
      <CardArtSvg kind={def.artKind} className={size === 'hand' ? 'h-9 w-9' : 'h-10 w-10'} />

      {/* Card Name */}
      <div className="w-full truncate font-display text-[10px] font-extrabold leading-tight text-[#0F172A]">
        {def.shortName}
      </div>

      {/* Bottom Stats Row: ATK & HP (Unit) or Effect Strength (Spell) */}
      {!isSpell ? (
        <div className="flex w-full items-center justify-between gap-1">
          <span className="flex flex-1 items-center justify-center gap-0.5 rounded-lg bg-[#FFF7ED] py-0.5 font-display text-[10px] font-extrabold text-[#EA580C] border border-[#FED7AA]">
            <Sword className="h-2.5 w-2.5" />
            {shownAtk}
          </span>
          <span className="flex flex-1 items-center justify-center gap-0.5 rounded-lg bg-[#F0FDF4] py-0.5 font-display text-[10px] font-extrabold text-[#15803D] border border-[#BBF7D0]">
            <Heart className="h-2.5 w-2.5 fill-current" />
            {shownHp}
          </span>
        </div>
      ) : (
        <div className="flex w-full items-center justify-center rounded-lg bg-[#FAF5FF] py-0.5 font-mono text-[9px] font-extrabold text-[#7E22CE] border border-[#E9D5FF]">
          {size === 'deck' ? `Lv.${level} · Effekt ${shownAtk}` : def.abilityTitle}
        </div>
      )}
    </motion.button>
  );
};
