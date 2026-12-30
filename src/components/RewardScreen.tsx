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
  const concepts = Object.entries(state.stats.conceptsTriggered).sort((a, b) => b[1] - a[1]);
  const nextBoss = BOSSES[state.bossOrder[state.bossIndex + 1] ?? ''];

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-7">
      <img
        src="./art/dungeon_arena.jpg"
        alt="Dungeon Sanctuary"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover brightness-[0.3] contrast-[1.08]"
      />
      <div className="vignette-arena fixed inset-0" />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="panel-iron relative z-10 w-full max-w-4xl rounded-xl p-6 sm:p-8"
      >
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#c99a4b] bg-[#291d0e]">
            {isDefeat ? (
              <RotateCcw className="h-6 w-6 text-[#e05252]" />
            ) : isVictory ? (
              <Trophy className="h-6 w-6 text-[#f5c85b]" />
            ) : (
              <Award className="h-6 w-6 text-[#6ee7a8]" />
            )}
          </div>
          <p
            className={`font-mono text-xs font-bold uppercase tracking-[0.25em] ${
              isDefeat ? 'text-[#e05252]' : 'text-[#c99a4b]'
            }`}
          >
            {isDefeat
              ? 'GEFALLEN IM DUNGEON'
              : isVictory
                ? 'Q.E.D. // WELTBOSS BEZWUNGEN!!'
                : 'BOSS BESIEGT // SCHATZTRUHE GEÖFFNET'}
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold text-[#f7ebd2]">
            {isDefeat
              ? 'Du wurdest besiegt'
              : isVictory
                ? 'Legende von Vectoria!'
                : 'Wähle 1 von 3 neuen Zaubern'}
          </h2>

          {state.lastLoot && !isDefeat && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5 font-mono text-xs">
              <span className="flex items-center gap-1 rounded border border-[#4ab3ad]/60 bg-[#122b2b] px-3 py-1 font-bold text-[#a9f2ec]">
                <Sparkles className="h-3.5 w-3.5 text-[#65c6bf]" /> +{state.lastLoot.xp} XP
              </span>
              <span className="flex items-center gap-1 rounded border border-[#e8c47a]/70 bg-[#2e200c] px-3 py-1 font-bold text-[#ffe6a3]">
                <Coins className="h-3.5 w-3.5 text-[#f2c45a]" /> +{state.lastLoot.gold} Gold
              </span>
              {state.lastLoot.leveledUp && (
                <span className="animate-pulse rounded border border-[#ffe28a] bg-gradient-to-r from-[#b8731a] to-[#d99b44] px-3 py-1 font-extrabold text-[#fff8e6] shadow-[0_0_20px_rgba(242,196,90,0.5)]">
                  ★ LEVEL UP → LV.{state.rpg.level} (+10 MAX HP, +2 ATK)
                </span>
              )}
            </div>
          )}

          {isReward && nextBoss && (
            <p className="mt-2 font-mono text-xs text-[#bba684]">
              Danach: <span className="text-[#f2c45a]">🔥 Lagerfeuer &amp; Schmiede</span> →{' '}
              <span className="text-[#e87c6f]">{nextBoss.name} (Lv.{nextBoss.level})</span>
            </p>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-[#473522] bg-[#120d0a] p-3 text-center">
            <div className="font-mono text-[10px] uppercase text-[#a38e6d]">Helden-Level</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#f2c45a]">
              LV.{state.rpg.level}
            </div>
          </div>
          <div className="rounded-lg border border-[#473522] bg-[#120d0a] p-3 text-center">
            <div className="font-mono text-[10px] uppercase text-[#a38e6d]">Präzision</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#6ee7a8]">{accuracy}%</div>
          </div>
          <div className="rounded-lg border border-[#473522] bg-[#120d0a] p-3 text-center">
            <div className="font-mono text-[10px] uppercase text-[#a38e6d]">Gesamt-DMG</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#65c6bf]">
              {state.stats.damageDealt}
            </div>
          </div>
          <div className="rounded-lg border border-[#473522] bg-[#120d0a] p-3 text-center">
            <div className="font-mono text-[10px] uppercase text-[#a38e6d]">Crits / Pariert</div>
            <div className="mt-1 font-mono text-xl font-bold text-[#f5e7cb]">
              {state.stats.crits} / {state.stats.damageBlocked}
            </div>
          </div>
        </div>

        {concepts.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {concepts.map(([topic, count]) => (
              <span
                key={topic}
                className="rounded border border-[#4f3b24] bg-[#17110d] px-2.5 py-0.5 font-mono text-[11px] text-[#d9c5a3]"
              >
                {topic}: <span className="font-bold text-[#f2c45a]">×{count}</span>
              </span>
            ))}
          </div>
        )}

        {isReward && (
          <div className="mt-6">
            <div className="flex flex-wrap items-center justify-center gap-5">
              {state.rewardChoices.map((cardId) => (
                <div key={cardId} className="flex flex-col items-center gap-2">
                  <Card defId={cardId} canPlay interactive disableDrag onPlay={() => onPickReward(cardId)} />
                  <button
                    type="button"
                    onClick={() => onPickReward(cardId)}
                    className="flex items-center gap-1.5 rounded border border-[#c99a4b] bg-[#2e200d] px-4 py-1.5 font-mono text-xs font-bold text-[#ffe6a3] transition hover:bg-[#453013]"
                  >
                    <Flame className="h-3.5 w-3.5 text-[#f2c45a]" /> Karte nehmen → Lagerfeuer
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onPickReward(null)}
                className="flex items-center gap-1.5 rounded-lg border border-[#544028] bg-[#1a130e] px-4 py-2 font-mono text-xs text-[#d6c29f] transition hover:border-[#c99a4b]"
              >
                <SkipForward className="h-3.5 w-3.5" /> Überspringen → Lagerfeuer
              </button>
              <button
                type="button"
                onClick={onEnterSandbox}
                className="flex items-center gap-1.5 rounded-lg border border-[#4ab3ad]/50 bg-[#122626] px-4 py-2 font-mono text-xs text-[#9be8e2] transition hover:bg-[#193636]"
              >
                <FlaskConical className="h-3.5 w-3.5" /> Sandbox
              </button>
            </div>
          </div>
        )}

        {(isVictory || isDefeat) && (
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onRestart}
              className="flex items-center gap-2 rounded-lg border-2 border-[#ebd08d] bg-gradient-to-b from-[#a82d2d] to-[#6b1818] px-6 py-2 font-display text-sm font-bold text-[#fff5df] transition hover:brightness-115"
            >
              <RotateCcw className="h-4 w-4" /> Neuer Dungeon-Run
            </button>
            <button
              type="button"
              onClick={onEnterSandbox}
              className="flex items-center gap-2 rounded-lg border border-[#4ab3ad]/60 bg-[#122626] px-5 py-2 font-mono text-xs font-semibold text-[#9be8e2] transition hover:bg-[#193636]"
            >
              <FlaskConical className="h-4 w-4" /> Sandbox
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="rounded-lg border border-[#544028] bg-[#1a130e] px-5 py-2 font-mono text-xs text-[#d6c29f] transition hover:border-[#c99a4b]"
            >
              Held wechseln
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};
