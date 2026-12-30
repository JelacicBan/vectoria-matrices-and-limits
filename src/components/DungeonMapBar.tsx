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
              className={`flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-bold transition ${
                cleared
                  ? 'border-[#49b87c]/60 bg-[#122e1f] text-[#9af0c0]'
                  : active
                    ? 'border-[#e8c47a] bg-[#30200d] text-[#ffe8a6] shadow-[0_0_12px_rgba(232,196,122,0.3)]'
                    : 'border-[#3d2e1e] bg-[#140f0b] text-[#75624a]'
              }`}
              title={`${b.name} (Lv.${b.level})`}
            >
              {cleared ? (
                <Check className="h-3 w-3 text-[#6ee7a8]" />
              ) : isWorld ? (
                <Crown className="h-3 w-3 text-[#f2c45a]" />
              ) : (
                <Skull className="h-3 w-3" />
              )}
              <span>{idx === 0 ? 'Golem' : idx === 1 ? 'Koloss' : idx === 2 ? 'Reihe' : 'Archon'}</span>
            </div>

            {idx < state.bossOrder.length - 1 && (
              <Flame
                className={`h-3 w-3 ${
                  state.screen === 'tavern' && state.bossIndex === idx
                    ? 'animate-pulse text-[#f2c45a]'
                    : 'text-[#423220]'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}

      <div className="ml-2 flex items-center gap-1 rounded border border-[#c99a4b]/60 bg-[#291d0d] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#ffe49e]">
        <Coins className="h-3.5 w-3.5 text-[#f2c45a]" />
        <span>{state.rpg.gold}g</span>
      </div>
    </div>
  );
};
