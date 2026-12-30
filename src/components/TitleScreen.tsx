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
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-6 sm:px-8">
      {/* Full-Bleed Painterly Observatory Backdrop */}
      <img
        src="./art/dungeon_arena.jpg"
        alt="Gothic Dungeon Sanctuary"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover brightness-[0.38] contrast-[1.08]"
      />
      <div className="vignette-arena fixed inset-0" />

      <div className="relative z-10 mx-auto w-full max-w-5xl">
        {/* Engraved Gothic Title */}
        <motion.div
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 text-center"
        >
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.32em] text-[#c99a4b]">
            ARCANE DUNGEON DECKBUILDER RPG
          </p>
          <h1 className="mt-1 font-display text-4xl font-black tracking-[0.08em] text-[#f5e7cb] drop-shadow-[0_6px_18px_rgba(0,0,0,0.95)] sm:text-6xl">
            VECTORIA
          </h1>
          <div className="mx-auto mt-1 h-[2px] w-48 bg-gradient-to-r from-transparent via-[#c99a4b] to-transparent" />
          <p className="mx-auto mt-2.5 max-w-2xl font-serif text-base text-[#d9c7a8] sm:text-lg">
            Wähle deinen Helden, pariere Boss-Hiebe in Echtzeit, sammle Relikte &amp; schmiede +1 Zauber in der Taverne.
          </p>
        </motion.div>

        {/* 3 Hand-Inked Illustrated Hero Class Archways */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {CLASS_ORDER.map((id, idx) => {
            const hero = HERO_CLASSES[id];
            const selected = archetype === id;

            return (
              <motion.button
                key={id}
                type="button"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.07 }}
                onClick={() => setArchetype(id)}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-xl border-2 p-4 text-left transition duration-200 ${
                  selected
                    ? 'border-[#e8c47a] bg-[#1d1610]/95 shadow-[0_0_38px_rgba(201,154,75,0.35)]'
                    : 'border-[#544028]/80 bg-[#140f0c]/88 hover:border-[#b88940]'
                }`}
              >
                {/* Illustrated Character Portrait */}
                <div className="relative flex h-32 w-full items-center justify-center overflow-hidden rounded-lg border border-[#4a3723]/70 bg-[radial-gradient(circle_at_50%_60%,rgba(196,144,64,0.18),rgba(12,9,7,0.95)_75%)] sm:h-44">
                  <img
                    src={CLASS_ART[id]}
                    alt={hero.className}
                    className={`h-28 w-auto object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.9)] transition duration-300 sm:h-40 ${
                      selected ? 'scale-105' : 'group-hover:scale-105'
                    }`}
                  />
                  <span className="absolute right-2 top-2 flex items-center gap-1 rounded border border-[#49b87c]/60 bg-[#10291c]/90 px-2 py-0.5 font-mono text-[10px] font-bold text-[#9bf0c0]">
                    <Heart className="h-3 w-3" /> {hero.baseHp} HP
                  </span>
                  {selected && (
                    <span className="absolute bottom-2 left-2 rounded border border-[#e8c47a] bg-[#36240c]/95 px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase tracking-wider text-[#ffe7a8]">
                      ★ AUSGEWÄHLT
                    </span>
                  )}
                </div>

                <div className="mt-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-display text-lg font-bold tracking-wide text-[#f7ebd2]">
                      {hero.className}
                    </h2>
                    <span className="font-mono text-[10px] text-[#c99a4b]">
                      {hero.disciplineLabel}
                    </span>
                  </div>
                  <p className="font-serif text-xs italic text-[#bda988]">{hero.roleTitle}</p>

                  <div className="mt-2.5 space-y-1.5 rounded-lg border border-[#423220] bg-[#0e0b09]/90 p-2.5 text-xs">
                    <div className="flex items-start gap-1.5">
                      <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#65c6bf]" />
                      <div className="leading-snug text-[#d8c6a6]">
                        <span className="font-bold text-[#93e6e0]">{hero.passiveName}: </span>
                        {hero.passiveDesc}
                      </div>
                    </div>
                    <div className="flex items-start gap-1.5 border-t border-[#2e2318] pt-1.5">
                      <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e8a446]" />
                      <div className="leading-snug text-[#d8c6a6]">
                        <span className="font-bold text-[#f7ce7c]">ULT: </span>
                        {hero.ultimateDesc}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Bottom Wrought-Iron Launch Bar */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="panel-iron mt-5 flex flex-col items-center justify-between gap-4 rounded-xl p-3.5 sm:flex-row sm:px-5"
        >
          <div className="flex items-center gap-3">
            <span className="font-display text-xs font-bold uppercase tracking-widest text-[#c99a4b]">
              Schwierigkeit
            </span>
            <div className="inline-flex rounded-lg border border-[#4f3b25] bg-[#0e0b09] p-1">
              <button
                type="button"
                onClick={() => setDifficulty('chill')}
                className={`rounded px-3 py-1 font-mono text-xs font-bold transition ${
                  difficulty === 'chill'
                    ? 'bg-[#1c3d2a] text-[#a7f3c8] ring-1 ring-[#49b87c]'
                    : 'text-[#9e8969] hover:text-[#e6d5b8]'
                }`}
              >
                Normal (4 Mana)
              </button>
              <button
                type="button"
                onClick={() => setDifficulty('klausur_hard')}
                className={`rounded px-3 py-1 font-mono text-xs font-bold transition ${
                  difficulty === 'klausur_hard'
                    ? 'bg-[#451515] text-[#ffc2ba] ring-1 ring-[#c93b3b]'
                    : 'text-[#9e8969] hover:text-[#e6d5b8]'
                }`}
              >
                Heroic (3 Mana)
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              id="btn-start-sandbox"
              onClick={() => onStart(archetype, difficulty, true)}
              className="flex items-center gap-2 rounded-lg border border-[#6b5336] bg-[#1a130d] px-4 py-2 font-mono text-xs font-bold text-[#dcc7a1] transition hover:border-[#c99a4b] hover:text-[#fff3d6]"
            >
              <FlaskConical className="h-4 w-4 text-[#65c6bf]" />
              Sandbox
            </button>

            <button
              type="button"
              id="btn-start-duel"
              onClick={() => onStart(archetype, difficulty, false)}
              className="flex items-center gap-2 rounded-lg border-2 border-[#ebd08d] bg-gradient-to-b from-[#a82d2d] to-[#6b1818] px-6 py-2 font-display text-sm font-extrabold uppercase tracking-wider text-[#fff5df] shadow-[0_0_26px_rgba(196,58,58,0.45)] transition hover:brightness-115 active:scale-95"
            >
              <Swords className="h-4 w-4 text-[#f5d07a]" />
              Dungeon Betreten
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
