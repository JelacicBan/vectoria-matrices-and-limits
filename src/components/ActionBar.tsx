import React from 'react';
import { Flame, FlaskRound, Layers, Sparkles, Zap } from 'lucide-react';
import { HERO_CLASSES } from '../data/rpg';
import type { GameState } from '../game/types';

interface ActionBarProps {
  state: GameState;
  onUsePotion: (kind: 'hp' | 'mana') => void;
  onUseOverdrive: () => void;
  onEndTurn: () => void;
}

export const ActionBar: React.FC<ActionBarProps> = ({
  state,
  onUsePotion,
  onUseOverdrive,
  onEndTurn,
}) => {
  const hero = HERO_CLASSES[state.archetype];
  const overdriveReady = state.rpg.overdrive >= 100 && !state.eigenChallenge;
  const canUseHp = state.rpg.hpPotions > 0 && state.playerHp < state.playerMaxHp && !state.eigenChallenge;
  const canUseMana = state.rpg.manaPotions > 0 && !state.eigenChallenge;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-[#0b101d]/95 px-3 py-2 shadow-xl backdrop-blur-md">
      {/* Left: Energy Orbs + Deck Piles */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1">
            {Array.from({ length: Math.max(state.maxEnergy, state.energy) }).map((_, i) => {
              const filled = i < state.energy || (state.sandboxMode && state.infiniteEnergy);
              return (
                <span
                  key={i}
                  className={`flex h-6 w-6 items-center justify-center rounded-md border transition ${
                    filled
                      ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.45)]'
                      : 'border-slate-700 bg-slate-900 text-slate-600'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                </span>
              );
            })}
          </div>
          <span className="font-mono text-xs font-bold text-cyan-200">
            {state.sandboxMode && state.infiniteEnergy ? '∞' : `${state.energy}/${state.maxEnergy}`}
          </span>
        </div>

        <div className="hidden items-center gap-2 border-l border-slate-800 pl-3 font-mono text-[11px] text-slate-400 sm:flex">
          <span className="flex items-center gap-1" title="Nachziehstapel">
            <Layers className="h-3.5 w-3.5 text-cyan-400" /> {state.drawPile.length}
          </span>
          <span>·</span>
          <span title="Ablagestapel">Ablage {state.discardPile.length}</span>
        </div>
      </div>

      {/* Center: MMORPG Consumables (Q / W) + OVERDRIVE ULTIMATE (R) */}
      <div className="flex flex-wrap items-center gap-2">
        {/* HP Potion [Q] */}
        <button
          type="button"
          id="btn-potion-hp"
          onClick={() => onUsePotion('hp')}
          disabled={!canUseHp}
          title="Heiltrank (+25 HP) · Taste [Q]"
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-bold transition ${
            canUseHp
              ? 'border-emerald-500/60 bg-emerald-950/75 text-emerald-200 hover:bg-emerald-900/90 active:scale-95'
              : 'cursor-not-allowed border-slate-800 bg-slate-900/60 text-slate-500'
          }`}
        >
          <FlaskRound className="h-3.5 w-3.5 text-emerald-400" />
          <span>HP ×{state.rpg.hpPotions}</span>
          <span className="rounded bg-slate-950/80 px-1 text-[9px] text-slate-400">Q</span>
        </button>

        {/* Mana Elixir [W] */}
        <button
          type="button"
          id="btn-potion-mana"
          onClick={() => onUsePotion('mana')}
          disabled={!canUseMana}
          title="Mana-Elixier (+2 Energie) · Taste [W]"
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-bold transition ${
            canUseMana
              ? 'border-cyan-500/60 bg-cyan-950/75 text-cyan-200 hover:bg-cyan-900/90 active:scale-95'
              : 'cursor-not-allowed border-slate-800 bg-slate-900/60 text-slate-500'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
          <span>Mana ×{state.rpg.manaPotions}</span>
          <span className="rounded bg-slate-950/80 px-1 text-[9px] text-slate-400">W</span>
        </button>

        {/* OVERDRIVE LIMIT BREAK [R] */}
        <button
          type="button"
          id="btn-overdrive-ult"
          onClick={onUseOverdrive}
          disabled={!overdriveReady}
          title={`${hero.ultimateName}: ${hero.ultimateDesc} · Taste [R]`}
          className={`relative overflow-hidden rounded-lg border px-3 py-1.5 font-display text-xs font-bold tracking-wider transition ${
            overdriveReady
              ? 'animate-pulse border-amber-300 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white shadow-[0_0_24px_rgba(245,158,11,0.65)] hover:brightness-110 active:scale-95'
              : 'cursor-not-allowed border-slate-700/90 bg-slate-900 text-slate-300'
          }`}
        >
          {!overdriveReady && (
            <div
              className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-amber-500/30 to-orange-500/35 transition-all duration-300"
              style={{ width: `${state.rpg.overdrive}%` }}
            />
          )}
          <span className="relative z-10 flex items-center gap-1.5">
            <Flame className={`h-3.5 w-3.5 ${overdriveReady ? 'text-yellow-100' : 'text-amber-400'}`} />
            {overdriveReady ? (
              <span>ULTIMATE READY! [R]</span>
            ) : (
              <span className="font-mono text-[11px]">OVERDRIVE {state.rpg.overdrive}%</span>
            )}
          </span>
        </button>
      </div>

      {/* Right: End Turn */}
      <button
        type="button"
        id="btn-end-turn"
        onClick={onEndTurn}
        disabled={Boolean(state.eigenChallenge)}
        className="rounded-lg border border-amber-400/70 bg-gradient-to-r from-amber-600 to-rose-600 px-4 py-1.5 font-display text-xs font-bold uppercase tracking-wider text-white shadow-[0_0_18px_rgba(245,158,11,0.28)] transition hover:brightness-110 active:scale-95 disabled:opacity-50"
      >
        Zug Beenden <span className="ml-1 font-mono text-[10px] opacity-80">[Space]</span>
      </button>
    </div>
  );
};
