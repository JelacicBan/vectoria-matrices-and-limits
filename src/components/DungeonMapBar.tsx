import React from 'react';
import { Check, Coins, Crown, Flame, Skull } from 'lucide-react';
import { BOSSES } from '../data/bosses';
import type { GameState } from '../game/types';

interface DungeonMapBarProps {
  state: GameState;
}

export const DungeonMapBar: React.FC<DungeonMapBarProps> = ({ state }) => {
  return (
    <div className="hidden items-center gap-1.5 md:flex">
      {state.bossOrder.map((bossId, idx) => {
        const b = BOSSES[bossId];
        if (!b) return null;
        const cleared = idx < state.bossIndex;
        const active = idx === state.bossIndex && state.screen === 'battle';
        const isWorld = b.tier === 'world_boss';

        return (
          <React.Fragment key={bossId}>
            <div
              className={`flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                cleared
                  ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
                  : active
                    ? 'border-amber-400/70 bg-amber-950/70 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.3)]'
                    : 'border-slate-800 bg-slate-900/70 text-slate-500'
              }`}
              title={`${b.name} (Lv.${b.level})`}
            >
              {cleared ? (
                <Check className="h-3 w-3 text-emerald-400" />
              ) : isWorld ? (
                <Crown className="h-3 w-3 text-amber-400" />
              ) : (
                <Skull className="h-3 w-3" />
              )}
              <span>{idx === 0 ? 'Golem' : idx === 1 ? 'Det' : idx === 2 ? 'Reihe' : 'Weltboss'}</span>
            </div>

            {idx < state.bossOrder.length - 1 && (
              <span className="text-slate-700">
                <Flame
                  className={`h-3 w-3 ${
                    state.screen === 'tavern' && state.bossIndex === idx
                      ? 'animate-pulse text-amber-400'
                      : 'text-slate-700'
                  }`}
                />
              </span>
            )}
          </React.Fragment>
        );
      })}

      {/* Gold Pouch */}
      <div className="ml-2 flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-950/45 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
        <Coins className="h-3.5 w-3.5 text-amber-400" />
        <span>{state.rpg.gold}g</span>
      </div>
    </div>
  );
};
