import React from 'react';
import { motion } from 'framer-motion';
import { Award, Coins, Flame, FlaskConical, RotateCcw, SkipForward, Sparkles, Trophy } from 'lucide-react';
import { BOSSES } from '../data/bosses';
import type { GameState } from '../game/types';
import { Card } from './Card';

interface RewardScreenProps {
  state: GameState;
  onPickReward: (cardDefId: string | null) => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onEnterSandbox: () => void;
}

export const RewardScreen: React.FC<RewardScreenProps> = ({
  state,
  onPickReward,
  onRestart,
  onReturnTitle,
  onEnterSandbox,
}) => {
  const isVictory = state.screen === 'victory';
  const isDefeat = state.screen === 'defeat';
  const isReward = state.screen === 'reward';

  const totalAttempts = Math.max(1, state.stats.cardsPlayed);
  const accuracy = Math.round(((totalAttempts - state.stats.fizzles) / totalAttempts) * 100);
  const nextBoss = BOSSES[state.bossOrder[state.bossIndex + 1] ?? ''];

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-3 py-6">
      <img
        src="./art/dungeon_arena.jpg"
        alt="Royal Arena Victory"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover brightness-[0.75]"
      />
      <div className="pointer-events-none fixed inset-0 bg-[#24160c]/55" />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="panel-iron relative z-10 w-full max-w-4xl rounded-2xl p-5 sm:p-7"
      >
        <div className="text-center">
          <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#fde047] bg-gradient-to-b from-[#f59e0b] to-[#b45309] text-white shadow-lg">
            {isDefeat ? (
              <RotateCcw className="h-6 w-6" />
            ) : isVictory ? (
              <Trophy className="h-6 w-6 text-[#fef08a]" />
            ) : (
              <Award className="h-6 w-6 text-[#fef08a]" />
            )}
          </div>
          <p className="font-mono text-xs font-extrabold uppercase tracking-[0.22em] text-[#fde047]">
            {isDefeat
              ? 'NIEDERLAGE'
              : isVictory
                ? 'CHAMPION VON VECTORIA!!'
                : 'SIEG! SCHATZTRUHE GEÖFFNET'}
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold text-white drop-shadow">
            {isDefeat
              ? 'Versuche es noch einmal!'
              : isVictory
                ? 'Alle Bosse bezwungen!'
                : 'Wähle 1 von 3 neuen Karten'}
          </h2>

          {state.lastLoot && !isDefeat && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 font-mono text-xs">
              <span className="flex items-center gap-1 rounded-lg border-2 border-[#93c5fd] bg-[#2563eb] px-3 py-1 font-extrabold text-white shadow">
                <Sparkles className="h-3.5 w-3.5" /> +{state.lastLoot.xp} XP
              </span>
              <span className="flex items-center gap-1 rounded-lg border-2 border-[#fde047] bg-[#d97706] px-3 py-1 font-extrabold text-white shadow">
                <Coins className="h-3.5 w-3.5 text-[#fef08a]" /> +{state.lastLoot.gold}g
              </span>
              {state.lastLoot.leveledUp && (
                <span className="animate-pulse rounded-lg border-2 border-white bg-gradient-to-r from-[#22c55e] to-[#16a34a] px-3 py-1 font-extrabold text-white shadow">
                  ★ LEVEL UP → LV.{state.rpg.level}!
                </span>
              )}
            </div>
          )}

          {isReward && nextBoss && (
            <p className="mt-2 font-mono text-xs font-bold text-[#f2d9aa]">
              Danach: 🔥 Taverne &amp; Schmiede → {nextBoss.name} (Lv.{nextBoss.level})
            </p>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border-2 border-[#d4aa63] bg-[#fff9eb] p-2.5 text-center text-[#2b1a0c]">
            <div className="font-mono text-[10px] font-bold uppercase text-[#7a5a36]">Level</div>
            <div className="mt-0.5 font-display text-xl font-bold text-[#d97706]">LV.{state.rpg.level}</div>
          </div>
          <div className="rounded-xl border-2 border-[#d4aa63] bg-[#fff9eb] p-2.5 text-center text-[#2b1a0c]">
            <div className="font-mono text-[10px] font-bold uppercase text-[#7a5a36]">Präzision</div>
            <div className="mt-0.5 font-display text-xl font-bold text-[#16a34a]">{accuracy}%</div>
          </div>
          <div className="rounded-xl border-2 border-[#d4aa63] bg-[#fff9eb] p-2.5 text-center text-[#2b1a0c]">
            <div className="font-mono text-[10px] font-bold uppercase text-[#7a5a36]">Schaden</div>
            <div className="mt-0.5 font-display text-xl font-bold text-[#2563eb]">{state.stats.damageDealt}</div>
          </div>
          <div className="rounded-xl border-2 border-[#d4aa63] bg-[#fff9eb] p-2.5 text-center text-[#2b1a0c]">
            <div className="font-mono text-[10px] font-bold uppercase text-[#7a5a36]">Crits / Geblockt</div>
            <div className="mt-0.5 font-display text-xl font-bold text-[#2b1a0c]">
              {state.stats.crits} / {state.stats.damageBlocked}
            </div>
          </div>
        </div>

        {isReward && (
          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-center gap-4">
              {state.rewardChoices.map((cardId) => (
                <div key={cardId} className="flex flex-col items-center gap-2">
                  <Card defId={cardId} canPlay interactive disableDrag onPlay={() => onPickReward(cardId)} />
                  <button
                    type="button"
                    onClick={() => onPickReward(cardId)}
                    className="flex items-center gap-1.5 rounded-xl border-2 border-[#fde047] border-b-4 border-b-[#9a3412] bg-gradient-to-b from-[#f59e0b] to-[#ea580c] px-4 py-1.5 font-display text-xs font-bold text-white shadow transition hover:brightness-110 active:translate-y-[2px]"
                  >
                    <Flame className="h-3.5 w-3.5" /> Wählen → Taverne
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onPickReward(null)}
                className="flex items-center gap-1.5 rounded-xl border-2 border-[#a87c43] bg-[#291a0e] px-4 py-2 font-mono text-xs font-bold text-[#fef08a] transition hover:brightness-110"
              >
                <SkipForward className="h-3.5 w-3.5" /> Überspringen → Taverne
              </button>
              <button
                type="button"
                onClick={onEnterSandbox}
                className="flex items-center gap-1.5 rounded-xl border-2 border-[#93c5fd] bg-[#2563eb] px-4 py-2 font-mono text-xs font-bold text-white transition hover:brightness-110"
              >
                <FlaskConical className="h-3.5 w-3.5" /> Sandbox
              </button>
            </div>
          </div>
        )}

        {(isVictory || isDefeat) && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onRestart}
              className="flex items-center gap-2 rounded-xl border-2 border-[#fef08a] border-b-4 border-b-[#9a3412] bg-gradient-to-b from-[#facc15] via-[#f59e0b] to-[#ea580c] px-6 py-2.5 font-display text-sm font-extrabold text-white shadow-lg transition hover:brightness-110 active:translate-y-[2px]"
            >
              <RotateCcw className="h-4 w-4" /> Neues Spiel
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="rounded-xl border-2 border-[#a87c43] bg-[#291a0e] px-5 py-2.5 font-mono text-xs font-bold text-[#fef08a] transition hover:brightness-110"
            >
              Held wechseln
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
