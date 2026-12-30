import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Compass,
  FlaskConical,
  Layers,
  Sigma,
  Sparkles,
} from 'lucide-react';
import { STARTER_DECKS } from '../data/cards';
import type { DeckArchetype, Difficulty } from '../game/types';
import { KaTeXMath } from './KaTeXMath';

interface TitleScreenProps {
  initialArchetype: DeckArchetype;
  initialDifficulty: Difficulty;
  onStart: (archetype: DeckArchetype, difficulty: Difficulty, sandboxMode: boolean) => void;
}

const ARCHETYPES: {
  id: DeckArchetype;
  icon: React.ReactNode;
  accent: 'cyan' | 'amber' | 'emerald';
  formula: string;
  topics: string[];
}[] = [
  {
    id: 'spectral_vanguard',
    icon: <Compass className="h-5 w-5" />,
    accent: 'cyan',
    formula: 'A v = \\lambda v,\\; \\det(A) \\neq 0',
    topics: ['Vektorräume', 'Matrizen', 'Determinanten', 'Eigenwerte'],
  },
  {
    id: 'series_architect',
    icon: <Sigma className="h-5 w-5" />,
    accent: 'amber',
    formula: "\\lim_{n\\to\\infty} S_n,\\; f'(x_0) = 0",
    topics: ['Folgen', 'Reihen', 'Stetigkeit (ε-δ)', 'Ableitungen'],
  },
  {
    id: 'mixed_exam',
    icon: <Layers className="h-5 w-5" />,
    accent: 'emerald',
    formula: 'GL_2(\\mathbb{R}) \\oplus C^1(\\mathbb{R})',
    topics: ['Full LinAlg 1', 'Full Analysis 1', 'Klausur Hybrid'],
  },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  initialArchetype,
  initialDifficulty,
  onStart,
}) => {
  const [archetype, setArchetype] = useState<DeckArchetype>(initialArchetype);
  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-8">
      <div className="mx-auto w-full max-w-5xl">
        {/* Top Masthead */}
        <motion.div
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 text-center"
        >
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.28em] text-cyan-400">
            TACTILE UNIVERSITY MATHEMATICS DECKBUILDER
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
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
            Every card executes real Linear Algebra 1 &amp; Analysis 1 theorems on a live
            mathematical stage. Morph basis vectors, align eigenvectors, defend with{' '}
            <span className="font-mono text-emerald-300">ε-δ</span> wards, and break singularities
            across 3 Axiom Wardens.
          </p>
        </motion.div>

        {/* Deck Archetype Selector */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {ARCHETYPES.map((item, idx) => {
            const deck = STARTER_DECKS[item.id];
            const selected = archetype === item.id;
            const ringCls =
              item.accent === 'cyan'
                ? selected
                  ? 'border-cyan-400 bg-cyan-950/25 shadow-[0_0_32px_rgba(34,211,238,0.18)]'
                  : 'border-slate-800 bg-[#0d1322]/85 hover:border-cyan-500/40'
                : item.accent === 'amber'
                  ? selected
                    ? 'border-amber-400 bg-amber-950/25 shadow-[0_0_32px_rgba(245,158,11,0.18)]'
                    : 'border-slate-800 bg-[#0d1322]/85 hover:border-amber-500/40'
                  : selected
                    ? 'border-emerald-400 bg-emerald-950/25 shadow-[0_0_32px_rgba(16,185,129,0.18)]'
                    : 'border-slate-800 bg-[#0d1322]/85 hover:border-emerald-500/40';

            const iconCls =
              item.accent === 'cyan'
                ? 'border-cyan-500/40 bg-cyan-950/80 text-cyan-300'
                : item.accent === 'amber'
                  ? 'border-amber-500/40 bg-amber-950/80 text-amber-300'
                  : 'border-emerald-500/40 bg-emerald-950/80 text-emerald-300';

            return (
              <motion.button
                key={item.id}
                type="button"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06 }}
                onClick={() => setArchetype(item.id)}
                className={`group flex flex-col justify-between rounded-2xl border p-5 text-left transition duration-200 ${ringCls}`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl border ${iconCls}`}>
                      {item.icon}
                    </div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      {deck.cards.length} Cards
                    </span>
                  </div>

                  <h2 className="mt-4 font-display text-lg font-bold text-slate-50">
                    {deck.name}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{deck.subtitle}</p>

                  <div className="my-4 rounded-xl border border-slate-800 bg-[#070a12] px-3 py-2.5 text-center text-slate-200">
                    <div className="katex-compact">
                      <KaTeXMath latex={item.formula} />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {item.topics.map((t) => (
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

        {/* Difficulty + Launch Bar */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mt-6 flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0d1322]/90 p-4 sm:flex-row sm:px-6"
        >
          {/* Difficulty Toggle */}
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs uppercase tracking-wider text-slate-400">
              Difficulty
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
                Chill (4 Energy)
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
                Klausur-Hard (3 Energy)
              </button>
            </div>
          </div>

          {/* Launch Buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              id="btn-start-sandbox"
              onClick={() => onStart(archetype, difficulty, true)}
              className="flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-slate-900 px-4 py-2.5 font-mono text-xs font-semibold text-cyan-200 transition hover:border-cyan-400 hover:bg-cyan-950/60"
            >
              <FlaskConical className="h-4 w-4" />
              Sandbox Mode
            </button>

            <button
              type="button"
              id="btn-start-duel"
              onClick={() => onStart(archetype, difficulty, false)}
              className="flex items-center gap-2 rounded-xl border border-cyan-400/70 bg-gradient-to-r from-cyan-600 to-emerald-600 px-6 py-2.5 font-display text-sm font-bold tracking-wide text-white shadow-[0_0_24px_rgba(34,211,238,0.3)] transition hover:brightness-110 active:scale-95"
            >
              <Sparkles className="h-4 w-4" />
              Enter Arena
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </motion.div>

        {/* Keyboard Controls Footnote */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-4 font-mono text-[11px] text-slate-500">
          <span>[1–5] Play Card</span>
          <span>·</span>
          <span>[Space] End Turn</span>
          <span>·</span>
          <span>[P] Proof Ledger</span>
          <span>·</span>
          <span>Click or Drag Cards Up to Cast</span>
        </div>
      </div>
    </div>
  );
};
