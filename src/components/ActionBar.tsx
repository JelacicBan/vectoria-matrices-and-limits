import React from 'react';
import { Flame, FlaskRound, Layers, ShieldAlert, Sparkles, Zap } from 'lucide-react';
import { CARDS } from '../data/cards';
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

  // Pulse "Zug Beenden" gently when the player has 0 playable cards left!
  const hasPlayableCard = state.hand.some((c) => {
    const def = CARDS[c.defId];
    return def && ((state.sandboxMode && state.infiniteEnergy) || state.energy >= def.cost);
  });
  const readyToEndTurn = !hasPlayableCard && !overdriveReady && !parryActive && !state.eigenChallenge;

  return (
    <div className="panel-iron flex flex-col gap-2 rounded-xl px-2.5 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-3.5 sm:py-2">
      {/* Row 1 on Mobile: Sapphire Mana Gems + Chunky End Turn Button */}
      <div className="flex items-center justify-between gap-2 sm:contents">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5 sm:gap-1">
              {Array.from({ length: Math.max(state.maxEnergy, state.energy) }).map((_, i) => {
                const filled = i < state.energy || (state.sandboxMode && state.infiniteEnergy);
                return (
                  <span
                    key={i}
                    className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition ${
                      filled
                        ? 'border-[#fef08a] bg-gradient-to-b from-[#38bdf8] to-[#1d4ed8] text-white shadow-[0_2px_8px_rgba(37,99,235,0.65)]'
                        : 'border-[#5c3e24] bg-[#24160c] text-[#5c3e24]'
                    }`}
                  >
                    <Zap className="h-3 w-3" />
                  </span>
                );
              })}
            </div>
            <span className="font-display text-sm font-bold text-[#fef08a] drop-shadow">
              {state.sandboxMode && state.infiniteEnergy ? '∞' : `${state.energy}/${state.maxEnergy}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 border-l border-[#6b4829] pl-2 font-mono text-[10.5px] font-bold text-[#f2d9aa] sm:gap-2 sm:pl-3 sm:text-[11px]">
            <span className="flex items-center gap-1" title="Karten im Deck">
              <Layers className="h-3.5 w-3.5 text-[#f5c44e]" /> {state.drawPile.length}
            </span>
          </div>
        </div>

        {/* Chunky 3D End Turn Button — glows green/gold when Mana is spent! */}
        <button
          type="button"
          id="btn-end-turn"
          onClick={onEndTurn}
          disabled={Boolean(state.eigenChallenge) || parryActive}
          className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border-2 border-b-4 px-3.5 py-1 font-display text-xs font-extrabold uppercase tracking-wide text-white shadow-md transition hover:brightness-110 active:translate-y-[2px] disabled:opacity-50 sm:order-3 sm:px-4 sm:text-sm ${
            readyToEndTurn
              ? 'animate-pulse border-[#86efac] border-b-[#166534] bg-gradient-to-b from-[#22c55e] to-[#16a34a] shadow-[0_0_22px_rgba(34,197,94,0.7)]'
              : 'border-[#fde047] border-b-[#9a3412] bg-gradient-to-b from-[#f59e0b] via-[#ea580c] to-[#dc2626]'
          }`}
        >
          <ShieldAlert className="h-4 w-4 text-[#fef08a]" />
          <span>{readyToEndTurn ? 'Bereit! Zug Beenden' : 'Zug Beenden'}</span>
          <span className="hidden rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px] text-[#fef9c3] sm:inline">
            Space
          </span>
        </button>
      </div>

      {/* Row 2 on Mobile / Center on Desktop: Potions + Overdrive Ultimate */}
      <div className="grid grid-cols-3 gap-1.5 sm:order-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
        <button
          type="button"
          id="btn-potion-hp"
          onClick={() => onUsePotion('hp')}
          disabled={!canUseHp}
          title="Heiltrank (+25 HP) · Taste [Q]"
          className={`flex min-h-[34px] items-center justify-center gap-1 rounded-lg border-2 px-2 py-1 font-display text-[11px] font-bold transition sm:px-2.5 sm:text-xs ${
            canUseHp
              ? 'border-[#86efac] border-b-4 border-b-[#166534] bg-gradient-to-b from-[#22c55e] to-[#16a34a] text-white hover:brightness-110 active:translate-y-[2px]'
              : 'cursor-not-allowed border-[#523822] bg-[#26180d] text-[#7a5d42]'
          }`}
        >
          <FlaskRound className="h-3.5 w-3.5 shrink-0" />
          <span>Heilen ×{state.rpg.hpPotions}</span>
        </button>

        <button
          type="button"
          id="btn-potion-mana"
          onClick={() => onUsePotion('mana')}
          disabled={!canUseMana}
          title="Mana-Elixier (+2 Mana) · Taste [W]"
          className={`flex min-h-[34px] items-center justify-center gap-1 whitespace-nowrap rounded-lg border-2 px-2 py-1 font-display text-[11px] font-bold transition sm:px-2.5 sm:text-xs ${
            canUseMana
              ? 'border-[#93c5fd] border-b-4 border-b-[#1e40af] bg-gradient-to-b from-[#3b82f6] to-[#2563eb] text-white hover:brightness-110 active:translate-y-[2px]'
              : 'cursor-not-allowed border-[#523822] bg-[#26180d] text-[#7a5d42]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>Mana ×{state.rpg.manaPotions}</span>
        </button>

        <button
          type="button"
          id="btn-overdrive-ult"
          onClick={onUseOverdrive}
          disabled={!overdriveReady}
          title={`${hero.ultimateName}: ${hero.ultimateDesc} · Taste [R]`}
          className={`relative flex min-h-[34px] items-center justify-center overflow-hidden whitespace-nowrap rounded-lg border-2 px-2 py-1 font-display text-[11px] font-bold tracking-wide transition sm:px-3 sm:text-xs ${
            overdriveReady
              ? 'animate-pulse border-[#fef08a] border-b-4 border-b-[#a16207] bg-gradient-to-b from-[#facc15] via-[#f59e0b] to-[#d97706] text-[#3b1c04] shadow-[0_0_20px_rgba(250,204,21,0.75)] hover:brightness-110 active:translate-y-[2px]'
              : 'cursor-not-allowed border-[#7a562d] bg-[#26180d] text-[#f2d9aa]'
          }`}
        >
          {!overdriveReady && (
            <div
              className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-[#d97706] to-[#facc15] opacity-65 transition-all duration-300"
              style={{ width: `${state.rpg.overdrive}%` }}
            />
          )}
          <span className="relative z-10 flex items-center gap-1 drop-shadow-sm">
            <Flame className={`h-3.5 w-3.5 shrink-0 ${overdriveReady ? 'text-[#7c2d12]' : 'text-[#fde047]'}`} />
            {overdriveReady ? (
              <span>ULT!</span>
            ) : (
              <span className="font-mono text-[10px] sm:text-[11px]">ULT {state.rpg.overdrive}%</span>
            )}
          </span>
        </button>
      </div>
    </div>
  );
};
