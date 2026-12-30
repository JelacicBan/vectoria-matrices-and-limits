import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Flame, FlaskConical, Heart, Shield, Sparkles, Swords } from 'lucide-react';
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

const CLASS_TAGLINE: Record<DeckArchetype, string> = {
  spectral_vanguard: 'Ideal für Einsteiger · Hohe HP & starke Matrix-Combos',
  series_architect: 'Schnelle Zauber-Ketten · Extrem hoher Burst-Schaden',
  mixed_exam: 'Abwechslungsreich · Kombiniert Blau & Gold für Bonus-DMG',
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
        alt="Sonnige Himmelsburg-Arena"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover brightness-[0.86] saturate-[1.08]"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#1e3a6d]/35 via-[#2a1b10]/30 to-[#24160d]/82" />

      <div className="relative z-10 mx-auto w-full max-w-5xl">
        {/* Inviting Chunky Fantasy Header */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-4 text-center sm:mb-5"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#fde047] bg-[#1e40af]/92 px-3.5 py-0.5 font-display text-xs font-bold tracking-wide text-[#fef08a] shadow">
            <Sparkles className="h-3.5 w-3.5" /> KARTEN-DUELLE · COMBOS · PARRY-ACTION
          </span>
          <h1 className="mt-2 font-display text-5xl font-bold tracking-wide text-[#fff8dc] drop-shadow-[0_5px_0_#78350f] sm:text-6xl">
            VECTORIA
          </h1>
          <p className="mx-auto mt-1.5 max-w-xl text-sm font-bold text-[#fff8ea] drop-shadow sm:text-base">
            Wähle deinen Helden, spiele starke Karten-Combos und besiege 4 Arena-Bosse — ganz ohne Vorwissen!
          </p>
        </motion.div>

        {/* 3 Clean, Inviting Hero Cards */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 sm:gap-4">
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
                <div className="relative flex h-32 w-full items-center justify-center overflow-hidden rounded-xl border-2 border-[#d4aa63] bg-gradient-to-b from-[#60a5fa]/35 via-[#fef3c7]/70 to-[#fde68a]/65 sm:h-40">
                  <img
                    src={CLASS_ART[id]}
                    alt={hero.className}
                    className={`h-28 w-auto object-contain drop-shadow-[0_8px_10px_rgba(0,0,0,0.3)] transition duration-300 sm:h-36 ${
                      selected ? 'scale-105' : 'group-hover:scale-105'
                    }`}
                  />
                  <span className="absolute right-2 top-2 flex items-center gap-1 rounded-lg border-2 border-[#86efac] bg-[#16a34a] px-2 py-0.5 font-mono text-[10px] font-extrabold text-white shadow">
                    <Heart className="h-3 w-3 fill-current" /> {hero.baseHp} HP
                  </span>
                  {selected && (
                    <span className="absolute bottom-2 left-2 rounded-lg border-2 border-[#fef08a] bg-[#ea580c] px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-white shadow">
                      ★ AUSGEWÄHLT
                    </span>
                  )}
                </div>

                <div className="mt-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-display text-lg font-bold text-[#2b1a0c]">
                      {hero.className}
                    </h2>
                    <span className="rounded-md bg-[#2563eb] px-2 py-0.5 font-display text-[10px] font-bold text-white">
                      {hero.disciplineLabel}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs font-bold text-[#785129]">{CLASS_TAGLINE[id]}</p>

                  <div className="mt-2 space-y-1.5 rounded-xl border border-[#d6b276] bg-[#fffdf7] p-2.5 text-xs">
                    <div className="flex items-start gap-1.5">
                      <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563eb]" />
                      <div className="leading-snug text-[#3d2814]">
                        <span className="font-extrabold text-[#1e40af]">Passiv: </span>
                        {hero.passiveDesc}
                      </div>
                    </div>
                    <div className="flex items-start gap-1.5 border-t border-[#ebd6b0] pt-1.5">
                      <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ea580c]" />
                      <div className="leading-snug text-[#3d2814]">
                        <span className="font-extrabold text-[#c2410c]">Ultimate: </span>
                        {hero.ultimateDesc}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Clean Carved Oak Launch Bar */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.14 }}
          className="panel-iron mt-4 flex flex-col items-center justify-between gap-3 rounded-2xl p-3.5 sm:flex-row sm:px-5"
        >
          <div className="flex items-center gap-2.5">
            <span className="font-display text-xs font-bold uppercase tracking-wider text-[#fef08a]">
              Schwierigkeit
            </span>
            <div className="inline-flex rounded-xl border-2 border-[#78522d] bg-[#24160c] p-1">
              <button
                type="button"
                onClick={() => setDifficulty('chill')}
                className={`rounded-lg px-3 py-1 font-display text-xs font-bold transition ${
                  difficulty === 'chill'
                    ? 'bg-[#16a34a] text-white shadow'
                    : 'text-[#d6b78d] hover:text-white'
                }`}
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => setDifficulty('klausur_hard')}
                className={`rounded-lg px-3 py-1 font-display text-xs font-bold transition ${
                  difficulty === 'klausur_hard'
                    ? 'bg-[#dc2626] text-white shadow'
                    : 'text-[#d6b78d] hover:text-white'
                }`}
              >
                Profi
              </button>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center justify-center gap-2.5 sm:w-auto">
            <button
              type="button"
              id="btn-start-sandbox"
              onClick={() => onStart(archetype, difficulty, true)}
              className="flex items-center gap-1.5 rounded-xl border-2 border-[#8a6035] bg-[#291a0e] px-3.5 py-2 font-display text-xs font-bold text-[#f2d9aa] transition hover:border-[#fde047] hover:text-white"
              title="Freier Übungs- & Testmodus"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Übungsmodus
            </button>

            <button
              type="button"
              id="btn-start-duel"
              onClick={() => onStart(archetype, difficulty, false)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-[#fef08a] border-b-4 border-b-[#9a3412] bg-gradient-to-b from-[#facc15] via-[#f59e0b] to-[#ea580c] px-7 py-2.5 font-display text-base font-extrabold uppercase tracking-wide text-white shadow-lg transition hover:brightness-110 active:translate-y-[2px] sm:flex-initial"
            >
              <Swords className="h-4 w-4 text-[#fff8dc]" />
              Jetzt Spielen!
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
