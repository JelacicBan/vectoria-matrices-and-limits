import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Flame,
  FlaskConical,
  Heart,
  Shield,
  Swords,
} from 'lucide-react';
import { HERO_CLASSES } from '../data/rpg';
import type { DeckArchetype, Difficulty } from '../game/types';
import { KaTeXMath } from './KaTeXMath';

interface TitleScreenProps {
  initialArchetype: DeckArchetype;
  initialDifficulty: Difficulty;
  onStart: (archetype: DeckArchetype, difficulty: Difficulty, sandboxMode: boolean) => void;
}

const CLASS_ORDER: DeckArchetype[] = ['spectral_vanguard', 'series_architect', 'mixed_exam'];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  initialArchetype,
  initialDifficulty,
  onStart,
}) => {
  const [archetype, setArchetype] = useState<DeckArchetype>(initialArchetype);
  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-7 sm:px-8">
      <div className="mx-auto w-full max-w-5xl">
        {/* MMORPG Masthead */}
        <motion.div
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-7 text-center"
        >
          <p className="font-mono text-xs font-bold uppercase tracking-[0.28em] text-amber-400">
            MMORPG RAID DECKBUILDER // LINALG 1 &amp; ANALYSIS 1
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-slate-50 sm:text-6xl">
            VECTORIA{' '}
            <span className="font-mono text-2xl font-medium text-slate-500 sm:text-4xl">
              //
            </span>{' '}
            <span className="text-cyan-300">MATRICES</span>{' '}
            <span className="text-slate-400">&amp;</span>{' '}
            <span className="text-amber-300">LIMITS</span>
          </h1>
          <p className="mx-auto mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
            Wähle deine Heldenklasse, bekämpfe 4 Raid-Bosse, sammle <span className="font-semibold text-amber-300">XP, Gold &amp; Relikte</span>, schmiede <span className="font-semibold text-amber-200">+1 Zauberkarten</span> in der Taverne und entfessle deine <span className="font-semibold text-rose-300">Overdrive-Ultimate</span>!
          </p>
        </motion.div>

        {/* Hero Class Selection Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {CLASS_ORDER.map((id, idx) => {
            const hero = HERO_CLASSES[id];
            const selected = archetype === id;

            const ringCls =
              hero.accent === 'cyan'
                ? selected
                  ? 'border-cyan-400 bg-cyan-950/30 shadow-[0_0_34px_rgba(34,211,238,0.22)]'
                  : 'border-slate-800 bg-[#0d1322]/90 hover:border-cyan-500/45'
                : hero.accent === 'amber'
                  ? selected
                    ? 'border-amber-400 bg-amber-950/30 shadow-[0_0_34px_rgba(245,158,11,0.22)]'
                    : 'border-slate-800 bg-[#0d1322]/90 hover:border-amber-500/45'
                  : selected
                    ? 'border-emerald-400 bg-emerald-950/30 shadow-[0_0_34px_rgba(16,185,129,0.22)]'
                    : 'border-slate-800 bg-[#0d1322]/90 hover:border-emerald-500/45';

            return (
              <motion.button
                key={id}
                type="button"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06 }}
                onClick={() => setArchetype(id)}
                className={`group flex flex-col justify-between rounded-2xl border p-5 text-left transition duration-200 ${ringCls}`}
              >
                <div>
                  {/* Crest + Base HP */}
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-700 bg-[#070b14]">
                      <svg viewBox="0 0 48 48" className="h-9 w-9">
                        {id === 'spectral_vanguard' && (
                          <g>
                            <path
                              d="M24 5 L39 11 V23 C39 33 32 40 24 43 C16 40 9 33 9 23 V11 Z"
                              fill="rgba(34,211,238,0.18)"
                              stroke="#22d3ee"
                              strokeWidth="2"
                            />
                            <path d="M16 28 L24 14 L32 28 Z" fill="none" stroke="#67e8f9" strokeWidth="1.8" />
                          </g>
                        )}
                        {id === 'series_architect' && (
                          <g>
                            <circle cx="24" cy="24" r="17" fill="rgba(245,158,11,0.16)" stroke="#f59e0b" strokeWidth="2" />
                            <path d="M15 16 H33 L24 24 L33 32 H15 L24 24 Z" fill="rgba(251,191,36,0.3)" stroke="#fde68a" strokeWidth="1.6" />
                          </g>
                        )}
                        {id === 'mixed_exam' && (
                          <g>
                            <polygon points="24,6 41,24 24,42 7,24" fill="rgba(16,185,129,0.18)" stroke="#10b981" strokeWidth="2" />
                            <circle cx="24" cy="24" r="7" fill="none" stroke="#22d3ee" strokeWidth="1.8" />
                            <circle cx="24" cy="24" r="2.5" fill="#fbbf24" />
                          </g>
                        )}
                      </svg>
                    </div>

                    <div className="flex flex-col items-end gap-1 font-mono text-[10px]">
                      <span className="flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-950/60 px-2 py-0.5 font-bold text-emerald-300">
                        <Heart className="h-3 w-3" /> {hero.baseHp} HP
                      </span>
                      <span className="text-slate-400">{hero.disciplineLabel}</span>
                    </div>
                  </div>

                  <h2 className="mt-3.5 font-display text-lg font-bold tracking-wide text-slate-50">
                    {hero.className}
                  </h2>
                  <p className="font-mono text-[11px] text-slate-400">{hero.roleTitle}</p>

                  {/* Passive + Ultimate */}
                  <div className="mt-3 space-y-2 rounded-xl border border-slate-800/90 bg-[#070a12]/90 p-2.5 text-[11px]">
                    <div className="flex items-start gap-1.5">
                      <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                      <div>
                        <span className="font-bold text-cyan-200">{hero.passiveName}: </span>
                        <span className="text-slate-300">{hero.passiveDesc}</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-1.5 border-t border-slate-800/80 pt-1.5">
                      <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <div>
                        <span className="font-bold text-amber-200">ULT · {hero.ultimateName}: </span>
                        <span className="text-slate-300">{hero.ultimateDesc}</span>
                      </div>
                    </div>
                  </div>

                  <div className="my-3 rounded-lg border border-slate-800 bg-[#070a12] px-3 py-2 text-center text-slate-200">
                    <div className="katex-compact">
                      <KaTeXMath latex={hero.formula} />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {hero.topics.map((t) => (
                    <span
                      key={t}
                      className="rounded border border-slate-700/80 bg-slate-900/90 px-2 py-0.5 font-mono text-[10px] text-slate-300"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Difficulty + Raid Launch Bar */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-5 flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0d1322]/92 p-4 sm:flex-row sm:px-6"
        >
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs uppercase tracking-wider text-slate-400">
              Raid-Grad
            </span>
            <div className="inline-flex rounded-xl border border-slate-700/80 bg-[#070a12] p-1">
              <button
                type="button"
                onClick={() => setDifficulty('chill')}
                className={`rounded-lg px-3.5 py-1.5 font-mono text-xs font-semibold transition ${
                  difficulty === 'chill'
                    ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Chill (4 Mana)
              </button>
              <button
                type="button"
                onClick={() => setDifficulty('klausur_hard')}
                className={`rounded-lg px-3.5 py-1.5 font-mono text-xs font-semibold transition ${
                  difficulty === 'klausur_hard'
                    ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/50'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Klausur-Heroic (3 Mana)
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              id="btn-start-sandbox"
              onClick={() => onStart(archetype, difficulty, true)}
              className="flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-slate-900 px-4 py-2.5 font-mono text-xs font-semibold text-cyan-200 transition hover:border-cyan-400 hover:bg-cyan-950/60"
            >
              <FlaskConical className="h-4 w-4" />
              Sandbox Lab
            </button>

            <button
              type="button"
              id="btn-start-duel"
              onClick={() => onStart(archetype, difficulty, false)}
              className="flex items-center gap-2 rounded-xl border border-amber-400/70 bg-gradient-to-r from-amber-600 via-orange-600 to-rose-600 px-6 py-2.5 font-display text-sm font-bold tracking-wide text-white shadow-[0_0_28px_rgba(245,158,11,0.38)] transition hover:brightness-110 active:scale-95"
            >
              <Swords className="h-4 w-4" />
              Raid Starten
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </motion.div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-4 font-mono text-[11px] text-slate-500">
          <span>[1–7] Zauberkarten</span>
          <span>·</span>
          <span>[Q] Heiltrank</span>
          <span>·</span>
          <span>[W] Mana-Elixier</span>
          <span>·</span>
          <span className="text-amber-400/80">[R] Overdrive Ultimate</span>
          <span>·</span>
          <span>[Space] Zug beenden</span>
          <span>·</span>
          <span>[P] Beweis-Buch</span>
        </div>
      </div>
    </div>
  );
};
