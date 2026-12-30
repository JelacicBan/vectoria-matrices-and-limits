import React from 'react';
import { Flame, FlaskRound, Layers, ShieldAlert, Sparkles, Zap } from 'lucide-react';
import { HERO_CLASSES } from '../data/rpg';
import type { GameState } from '../game/types';

interface ActionBarProps {
  state: GameState;
  parryActive: boolean;
  onUsePotion: (kind: 'hp' | 'mana') => void;
  onUseOverdrive: () => void;
  onEndTurn: () => void;
}

export const ActionBar: React.FC<ActionBarProps> = ({
  state,
  parryActive,
  onUsePotion,
  onUseOverdrive,
  onEndTurn,
}) => {
  const hero = HERO_CLASSES[state.archetype];
  const overdriveReady = state.rpg.overdrive >= 100 && !state.eigenChallenge && !parryActive;
  const canUseHp =
    state.rpg.hpPotions > 0 && state.playerHp < state.playerMaxHp && !state.eigenChallenge && !parryActive;
  const canUseMana = state.rpg.manaPotions > 0 && !state.eigenChallenge && !parryActive;

  return (
    <div className="panel-iron flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-1.5">
      {/* Left: Mana Orbs + Grimoire Piles */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1">
            {Array.from({ length: Math.max(state.maxEnergy, state.energy) }).map((_, i) => {
              const filled = i < state.energy || (state.sandboxMode && state.infiniteEnergy);
              return (
                <span
                  key={i}
                  className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition ${
                    filled
                      ? 'border-[#65c6bf] bg-[#163837] text-[#a9f5ef] shadow-[0_0_10px_rgba(74,179,173,0.5)]'
                      : 'border-[#3d2e1e] bg-[#140f0b] text-[#4a3a2a]'
                  }`}
                >
                  <Zap className="h-3 w-3" />
                </span>
              );
            })}
          </div>
          <span className="font-mono text-xs font-extrabold text-[#ebd08d]">
            {state.sandboxMode && state.infiniteEnergy ? '∞' : `${state.energy}/${state.maxEnergy}`}
          </span>
        </div>

        <div className="hidden items-center gap-2 border-l border-[#473522] pl-3 font-mono text-[11px] text-[#a89373] sm:flex">
          <span className="flex items-center gap-1" title="Nachziehstapel">
            <Layers className="h-3.5 w-3.5 text-[#c99a4b]" /> {state.drawPile.length}
          </span>
          <span>·</span>
          <span>Ablage {state.discardPile.length}</span>
        </div>
      </div>

      {/* Center: Potions + Overdrive Limit Break */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          id="btn-potion-hp"
          onClick={() => onUsePotion('hp')}
          disabled={!canUseHp}
          title="Heiltrank (+25 HP) · Taste [Q]"
          className={`flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[11px] font-bold transition ${
            canUseHp
              ? 'border-[#49b87c] bg-[#143020] text-[#b4f5d0] hover:bg-[#1b452d] active:scale-95'
              : 'cursor-not-allowed border-[#36291d] bg-[#140f0b] text-[#5e4d3b]'
          }`}
        >
          <FlaskRound className="h-3.5 w-3.5 text-[#5cd694]" />
          <span>HP ×{state.rpg.hpPotions}</span>
          <span className="rounded bg-[#0d0a08] px-1 text-[9px] text-[#9e8a6b]">Q</span>
        </button>

        <button
          type="button"
          id="btn-potion-mana"
          onClick={() => onUsePotion('mana')}
          disabled={!canUseMana}
          title="Mana-Elixier (+2 Energie) · Taste [W]"
          className={`flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[11px] font-bold transition ${
            canUseMana
              ? 'border-[#4ab3ad] bg-[#132e2e] text-[#b5f2ee] hover:bg-[#1b4242] active:scale-95'
              : 'cursor-not-allowed border-[#36291d] bg-[#140f0b] text-[#5e4d3b]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 text-[#65c6bf]" />
          <span>Mana ×{state.rpg.manaPotions}</span>
          <span className="rounded bg-[#0d0a08] px-1 text-[9px] text-[#9e8a6b]">W</span>
        </button>

        <button
          type="button"
          id="btn-overdrive-ult"
          onClick={onUseOverdrive}
          disabled={!overdriveReady}
          title={`${hero.ultimateName}: ${hero.ultimateDesc} · Taste [R]`}
          className={`relative overflow-hidden rounded border px-3 py-1 font-display text-xs font-bold tracking-wider transition ${
            overdriveReady
              ? 'animate-pulse border-[#ffe28a] bg-gradient-to-r from-[#b8731a] via-[#d98a26] to-[#c93b3b] text-[#fff8e6] shadow-[0_0_24px_rgba(232,179,71,0.7)] hover:brightness-110 active:scale-95'
              : 'cursor-not-allowed border-[#5e4527] bg-[#17110c] text-[#bfa782]'
          }`}
        >
          {!overdriveReady && (
            <div
              className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-[#8f5616]/55 to-[#c9882c]/55 transition-all duration-300"
              style={{ width: `${state.rpg.overdrive}%` }}
            />
          )}
          <span className="relative z-10 flex items-center gap-1.5">
            <Flame className={`h-3.5 w-3.5 ${overdriveReady ? 'text-[#fff3b8]' : 'text-[#d99b44]'}`} />
            {overdriveReady ? (
              <span>ULTIMATE! [R]</span>
            ) : (
              <span className="font-mono text-[11px]">OVERDRIVE {state.rpg.overdrive}%</span>
            )}
          </span>
        </button>
      </div>

      {/* Right: End Turn -> Triggers Real-Time Parry Phase! */}
      <button
        type="button"
        id="btn-end-turn"
        onClick={onEndTurn}
        disabled={Boolean(state.eigenChallenge) || parryActive}
        className="flex items-center gap-1.5 rounded border-2 border-[#c99a4b] bg-gradient-to-b from-[#8f2626] to-[#591515] px-4 py-1 font-display text-xs font-bold uppercase tracking-wider text-[#fff2d9] shadow-[0_0_16px_rgba(184,50,50,0.4)] transition hover:brightness-115 active:scale-95 disabled:opacity-50"
      >
        <ShieldAlert className="h-3.5 w-3.5 text-[#f2cf7e]" />
        <span>Zug Beenden</span>
        <span className="font-mono text-[10px] text-[#e8c47a]">[Space]</span>
      </button>
    </div>
  );
};
