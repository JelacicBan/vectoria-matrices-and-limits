import React from 'react';
import { Check, Coins, Crown, Flame, Shield } from 'lucide-react';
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
              className={`flex items-center gap-1 rounded-lg border-2 px-2 py-0.5 font-mono text-[10px] font-extrabold transition ${
                cleared
                  ? 'border-[#4ade80] bg-[#15803d] text-white'
                  : active
                    ? 'border-[#fde047] bg-gradient-to-b from-[#f59e0b] to-[#b45309] text-white shadow'
                    : 'border-[#634326] bg-[#291a0e] text-[#b8976e]'
              }`}
              title={`${b.name} (Lv.${b.level})`}
            >
              {cleared ? (
                <Check className="h-3 w-3 text-white" />
              ) : isWorld ? (
                <Crown className="h-3 w-3 text-[#fef08a]" />
              ) : (
                <Shield className="h-3 w-3" />
              )}
              <span>{idx === 0 ? 'Golem' : idx === 1 ? 'Koloss' : idx === 2 ? 'Djinn' : 'Titan'}</span>
            </div>

            {idx < state.bossOrder.length - 1 && (
              <Flame
                className={`h-3.5 w-3.5 ${
                  state.screen === 'tavern' && state.bossIndex === idx
                    ? 'animate-pulse text-[#fde047]'
                    : 'text-[#6e4c2c]'
                }`}
              />
            )}
          </React.Fragment>
        );
      })}

      <div className="ml-2 flex items-center gap-1 rounded-lg border-2 border-[#fde047] bg-gradient-to-b from-[#d97706] to-[#92400e] px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-white shadow">
        <Coins className="h-3.5 w-3.5 text-[#fef08a]" />
        <span>{state.rpg.gold}g</span>
      </div>
    </div>
  );
};
