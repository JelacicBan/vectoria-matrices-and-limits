import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Flame, FlaskConical, Heart, Shield, Swords } from 'lucide-react';
import { HERO_CLASSES } from '../data/rpg';
import type { DeckArchetype, Difficulty } from '../game/types';

interface TitleScreenProps {
  initialArchetype: DeckArchetype;
  initialDifficulty: Difficulty;
  onStart: (archetype: DeckArchetype, difficulty: Difficulty, sandboxMode: boolean) => void;
}

const CLASS_ORDER: DeckArchetype[] = ['spectral_vanguard', 'series_architect', 'mixed_exam'];

const CLASS_ART: Record<DeckArchetype, string> = {
  spectral_vanguard: './art/hero_knight.webp',
  series_architect: './art/hero_mage.webp',
  mixed_exam: './art/hero_scholar.webp',
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  initialArchetype,
  initialDifficulty,
  onStart,
}) => {
  const [archetype, setArchetype] = useState<DeckArchetype>(initialArchetype);
  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden px-3 py-5 sm:px-8">
      {/* Bright Sunlit Royal Sky-Castle Backdrop */}
      <img
        src="./art/dungeon_arena.jpg"
        alt="Royal Sky Arena"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover brightness-[0.82] saturate-[1.08]"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#1e3a6d]/40 via-[#2a1b10]/35 to-[#24160d]/80" />

      <div className="relative z-10 mx-auto w-full max-w-5xl">
        {/* Chunky Gold Hearthstone-Style Logo */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-5 text-center"
        >
          <span className="inline-block rounded-full border-2 border-[#fde047] bg-[#1e40af]/90 px-3.5 py-0.5 font-mono text-[10.5px] font-extrabold uppercase tracking-[0.22em] text-[#fef08a] shadow">
            FANTASY CARD BATTLE RPG
          </span>
          <h1 className="mt-2 font-display text-5xl font-bold tracking-wide text-[#fff8dc] drop-shadow-[0_5px_0_#78350f] sm:text-6xl">
            VECTORIA
          </h1>
          <p className="mx-auto mt-1.5 max-w-xl text-sm font-bold text-[#fff8ea] drop-shadow sm:text-base">
            Wähle deinen Helden, wirke Mathe-Zauber, pariere Boss-Hiebe und plündere die Taverne!
          </p>
        </motion.div>

        {/* 3 Bright Warm Parchment & Oak Hero Cards */}
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          {CLASS_ORDER.map((id, idx) => {
            const hero = HERO_CLASSES[id];
            const selected = archetype === id;

            return (
              <motion.button
                key={id}
                type="button"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06 }}
                onClick={() => setArchetype(id)}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border-[3px] p-3.5 text-left transition duration-200 ${
                  selected
                    ? 'border-[#fde047] bg-gradient-to-b from-[#fffdf4] to-[#f7e2b5] text-[#2b1a0c] shadow-[0_6px_0_#a16207,0_0_32px_rgba(253,224,71,0.55)]'
                    : 'border-[#c49245] bg-gradient-to-b from-[#fff9eb]/95 to-[#ebd6ac]/95 text-[#2b1a0c] shadow-[0_5px_0_#4a3019] hover:border-[#fde047]'
                }`}
              >
                {/* Sunlit Sky Portrait Stage */}
                <div className="relative flex h-32 w-full items-center justify-center overflow-hidden rounded-xl border-2 border-[#d4aa63] bg-gradient-to-b from-[#60a5fa]/35 via-[#fef3c7]/70 to-[#fde68a]/65 sm:h-44">
                  <img
                    src={CLASS_ART[id]}
                    alt={hero.className}
                    className={`h-28 w-auto object-contain drop-shadow-[0_8px_10px_rgba(0,0,0,0.3)] transition duration-300 sm:h-40 ${
                      selected ? 'scale-105' : 'group-hover:scale-105'
                    }`}
                  />
                  <span className="absolute right-2 top-2 flex items-center gap-1 rounded-lg border-2 border-[#86efac] bg-[#16a34a] px-2 py-0.5 font-mono text-[10px] font-extrabold text-white shadow">
                    <Heart className="h-3 w-3 fill-current" /> {hero.baseHp} HP
                  </span>
                  {selected && (
                    <span className="absolute bottom-2 left-2 rounded-lg border-2 border-[#fef08a] bg-[#ea580c] px-2 py-0.5 font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-white shadow">
                      ★ AUSGEWÄHLT
                    </span>
                  )}
                </div>

                <div className="mt-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-display text-lg font-bold text-[#2b1a0c]">
                      {hero.className}
                    </h2>
                    <span className="rounded bg-[#2563eb] px-1.5 py-0.5 font-mono text-[9.5px] font-extrabold text-white">
                      {hero.disciplineLabel}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#785129]">{hero.roleTitle}</p>

                  <div className="mt-2 space-y-1.5 rounded-xl border border-[#d6b276] bg-[#fffdf7] p-2.5 text-xs">
                    <div className="flex items-start gap-1.5">
                      <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563eb]" />
                      <div className="leading-snug text-[#3d2814]">
                        <span className="font-extrabold text-[#1e40af]">{hero.passiveName}: </span>
                        {hero.passiveDesc}
                      </div>
                    </div>
                    <div className="flex items-start gap-1.5 border-t border-[#ebd6b0] pt-1.5">
                      <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ea580c]" />
                      <div className="leading-snug text-[#3d2814]">
                        <span className="font-extrabold text-[#c2410c]">ULT: </span>
                        {hero.ultimateDesc}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Carved Oak & Royal Gold Launch Bar */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16 }}
          className="panel-iron mt-4 flex flex-col items-center justify-between gap-3 rounded-2xl p-3.5 sm:flex-row sm:px-5"
        >
          <div className="flex items-center gap-2.5">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-[#fef08a]">
              Modus
            </span>
            <div className="inline-flex rounded-xl border-2 border-[#78522d] bg-[#24160c] p-1">
              <button
                type="button"
                onClick={() => setDifficulty('chill')}
                className={`rounded-lg px-3 py-1 font-mono text-xs font-extrabold transition ${
                  difficulty === 'chill'
                    ? 'bg-[#16a34a] text-white shadow'
                    : 'text-[#d6b78d] hover:text-white'
                }`}
              >
                Normal (4 Mana)
              </button>
              <button
                type="button"
                onClick={() => setDifficulty('klausur_hard')}
                className={`rounded-lg px-3 py-1 font-mono text-xs font-extrabold transition ${
                  difficulty === 'klausur_hard'
                    ? 'bg-[#dc2626] text-white shadow'
                    : 'text-[#d6b78d] hover:text-white'
                }`}
              >
                Heroic (3 Mana)
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              id="btn-start-sandbox"
              onClick={() => onStart(archetype, difficulty, true)}
              className="flex items-center gap-1.5 rounded-xl border-2 border-[#93c5fd] border-b-4 border-b-[#1e40af] bg-gradient-to-b from-[#3b82f6] to-[#2563eb] px-4 py-2 font-display text-xs font-bold text-white shadow transition hover:brightness-110 active:translate-y-[2px]"
            >
              <FlaskConical className="h-4 w-4" />
              Sandbox
            </button>

            <button
              type="button"
              id="btn-start-duel"
              onClick={() => onStart(archetype, difficulty, false)}
              className="flex items-center gap-2 rounded-xl border-2 border-[#fef08a] border-b-4 border-b-[#9a3412] bg-gradient-to-b from-[#facc15] via-[#f59e0b] to-[#ea580c] px-6 py-2 font-display text-sm font-extrabold uppercase tracking-wide text-white shadow-lg transition hover:brightness-110 active:translate-y-[2px]"
            >
              <Swords className="h-4 w-4 text-[#fff8dc]" />
              Arena Starten!
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
