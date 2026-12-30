import React from 'react';
import { motion } from 'framer-motion';
import { Award, FlaskConical, RotateCcw, SkipForward, Trophy } from 'lucide-react';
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
  const concepts = Object.entries(state.stats.conceptsTriggered).sort((a, b) => b[1] - a[1]);
  const nextBoss = BOSSES[state.bossOrder[state.bossIndex + 1] ?? ''];

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-8">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-4xl rounded-2xl border border-slate-700/80 bg-[#0d1322]/95 p-6 shadow-2xl backdrop-blur-xl sm:p-8"
      >
        {/* Header */}
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-950/60 text-emerald-300">
            {isDefeat ? <RotateCcw className="h-6 w-6 text-rose-400" /> : isVictory ? <Trophy className="h-6 w-6 text-amber-300" /> : <Award className="h-6 w-6" />}
          </div>
          <p
            className={`font-mono text-xs font-bold uppercase tracking-[0.25em] ${
              isDefeat ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {isDefeat
              ? 'PROOF CONTRADICTION // DEFEAT'
              : isVictory
                ? 'Q.E.D. // ALL AXIOM WARDENS CONQUERED'
                : 'WARDEN PROVEN // SELECT THEOREM REWARD'}
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold text-slate-50">
            {isDefeat
              ? 'Matrix Collapsed'
              : isVictory
                ? 'Exam Mastery Achieved'
                : 'Draft 1 of 3 Unlockable Cards'}
          </h2>
          {isReward && nextBoss && (
            <p className="mt-1.5 font-mono text-xs text-slate-400">
              Up next: <span className="text-rose-300">{nextBoss.name}</span> — {nextBoss.title}
            </p>
          )}
        </div>

        {/* Stats Summary */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#070a12] p-3 text-center">
            <div className="font-mono text-[10px] uppercase text-slate-400">Proof Accuracy</div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-300">{accuracy}%</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#070a12] p-3 text-center">
            <div className="font-mono text-[10px] uppercase text-slate-400">Theorems / Crits</div>
            <div className="mt-1 font-mono text-xl font-bold text-cyan-300">
              {state.stats.theoremsTriggered} / {state.stats.crits}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#070a12] p-3 text-center">
            <div className="font-mono text-[10px] uppercase text-slate-400">Damage Dealt</div>
            <div className="mt-1 font-mono text-xl font-bold text-amber-300">
              {state.stats.damageDealt}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#070a12] p-3 text-center">
            <div className="font-mono text-[10px] uppercase text-slate-400">Damage Blocked</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-200">
              {state.stats.damageBlocked}
            </div>
          </div>
        </div>

        {/* Concepts Triggered Pills */}
        {concepts.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {concepts.map(([topic, count]) => (
              <span
                key={topic}
                className="rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-slate-300"
              >
                {topic}: <span className="font-bold text-cyan-300">×{count}</span>
              </span>
            ))}
          </div>
        )}

        {/* Reward Card Draft (1 of 3) */}
        {isReward && (
          <div className="mt-7">
            <div className="flex flex-wrap items-center justify-center gap-5">
              {state.rewardChoices.map((cardId) => (
                <div key={cardId} className="flex flex-col items-center gap-2">
                  <Card
                    defId={cardId}
                    canPlay
                    interactive
                    onPlay={() => onPickReward(cardId)}
                  />
                  <button
                    type="button"
                    onClick={() => onPickReward(cardId)}
                    className="rounded-lg border border-emerald-500/50 bg-emerald-950/60 px-4 py-1.5 font-mono text-xs font-semibold text-emerald-200 transition hover:bg-emerald-900"
                  >
                    Draft Card
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onPickReward(null)}
                className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 font-mono text-xs text-slate-300 transition hover:border-slate-500 hover:text-white"
              >
                <SkipForward className="h-3.5 w-3.5" /> Skip Card &amp; Advance
              </button>
              <button
                type="button"
                onClick={onEnterSandbox}
                className="flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-950/40 px-4 py-2 font-mono text-xs text-cyan-200 transition hover:bg-cyan-950/80"
              >
                <FlaskConical className="h-3.5 w-3.5" /> Open Sandbox Lab
              </button>
            </div>
          </div>
        )}

        {/* Victory / Defeat Actions */}
        {(isVictory || isDefeat) && (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onRestart}
              className="flex items-center gap-2 rounded-xl border border-cyan-400/70 bg-gradient-to-r from-cyan-600 to-emerald-600 px-6 py-2.5 font-display text-sm font-bold text-white transition hover:brightness-110"
            >
              <RotateCcw className="h-4 w-4" /> New Run
            </button>
            <button
              type="button"
              onClick={onEnterSandbox}
              className="flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-950/50 px-5 py-2.5 font-mono text-xs font-semibold text-cyan-200 transition hover:bg-cyan-950/80"
            >
              <FlaskConical className="h-4 w-4" /> Sandbox Mode
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 font-mono text-xs text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              Change Deck
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
