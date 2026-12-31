import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  RotateCcw,
  ScrollText,
  Skull,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { triggerHaptic } from '../audio/haptics';
import { sfx } from '../audio/sfx';
import {
  DECK_ORDER,
  MEDIEVAL_CARDS,
  createMedievalWorld,
  grantMathForgeReward,
  playMedievalCard,
  type LaneId,
  type MedievalArenaWorld,
  type MedievalCardId,
} from '../game/medievalArena';
import {
  generateAntiRepeatExamTask,
  type ExamTask,
} from '../math/examGenerator';
import type { MathTaskOption } from '../math/taskGenerator';
import { KaTeXMath } from './KaTeXMath';
import { MedievalCanvas } from './MedievalCanvas';
import { MedievalCard } from './MedievalCard';

export interface BossRunSummary {
  won: boolean;
  score: number;
  bossesSlain: number;
  solvedCount: number;
  attemptedCount: number;
  maxStreak: number;
  missedDiagnosticTags: string[];
}

interface BossBattleProps {
  audioOn: boolean;
  onToggleAudio: () => void;
  onFinishRun: (summary: BossRunSummary) => void;
  onExit: () => void;
  onRestart: () => void;
}

interface AttemptRecord {
  id: string;
  diagnosticTag: string;
  categoryBadge: string;
  prompt: string;
  formulaLatex: string;
  solved: boolean;
  explanationText: string;
  solutionSteps: string[];
}

const FAN_ANGLES = [-3.5, -1.2, 1.2, 3.5];

export const BossBattle: React.FC<BossBattleProps> = ({
  audioOn,
  onToggleAudio,
  onFinishRun,
  onExit,
  onRestart,
}) => {
  const worldRef = useRef<MedievalArenaWorld>(createMedievalWorld(320));

  // Lightweight HUD state synced from 60-FPS Canvas
  const [hud, setHud] = useState({
    mana: 5.5,
    playerHp: 260,
    playerMaxHp: 260,
    enemyHp: 320,
    enemyMaxHp: 320,
    furyActive: false,
    winner: null as 'player' | 'enemy' | null,
  });

  // 4-card hand + rotating queue
  const [hand, setHand] = useState<MedievalCardId[]>(() => DECK_ORDER.slice(0, 4));
  const [queue, setQueue] = useState<MedievalCardId[]>(() => DECK_ORDER.slice(4));
  const [selectedHandIdx, setSelectedHandIdx] = useState<number | null>(null);

  // Grimoire Math Forge scroll (activates 15% bullet-time on Canvas!)
  const [grimoireTask, setGrimoireTask] = useState<ExamTask | null>(null);
  const [mathFeedback, setMathFeedback] = useState<{ chosenId: string; correct: boolean } | null>(null);
  const [attemptLog, setAttemptLog] = useState<AttemptRecord[]>([]);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);

  // Post-battle Debrief modal
  const [endTab, setEndTab] = useState<'summary' | 'debrief'>('summary');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const reportedRef = useRef(false);

  // Report match finish once
  useEffect(() => {
    if (!hud.winner || reportedRef.current) return;
    reportedRef.current = true;
    const won = hud.winner === 'player';
    const solvedCount = attemptLog.filter((a) => a.solved).length;
    const missedDiagnosticTags = attemptLog.filter((a) => !a.solved).map((a) => a.diagnosticTag);
    const score = (won ? 400 : 100) + solvedCount * 120 + Math.round(hud.playerHp);

    if (won) {
      sfx.playConvergenceChime();
      triggerHaptic('crit');
    } else {
      sfx.playSingularBuzz();
      triggerHaptic('tower');
    }

    onFinishRun({
      won,
      score,
      bossesSlain: won ? 1 : 0,
      solvedCount,
      attemptedCount: attemptLog.length,
      maxStreak,
      missedDiagnosticTags,
    });
  }, [attemptLog, hud.playerHp, hud.winner, maxStreak, onFinishRun]);

  const handleAudioEvent = useCallback((ev: 'slash' | 'heavy' | 'castle') => {
    if (ev === 'castle') {
      sfx.playCritImpact();
      triggerHaptic('tower');
    } else if (ev === 'heavy') {
      sfx.playCritImpact();
      triggerHaptic('crit');
    } else {
      sfx.playCardSnap();
    }
  }, []);

  // Deploy selected card onto chosen Canvas lane
  const deployCardToLane = useCallback(
    (handIdx: number, lane: LaneId) => {
      const cardId = hand[handIdx];
      if (!cardId) return;
      const ok = playMedievalCard(worldRef.current, cardId, lane);
      if (!ok) {
        sfx.playSingularBuzz();
        return;
      }
      sfx.playMatrixLock();
      triggerHaptic('tap');

      // Rotate played card to back of queue and draw next card
      const nextCard = queue[0] ?? cardId;
      setHand((prev) => prev.map((c, idx) => (idx === handIdx ? nextCard : c)));
      setQueue((prev) => [...prev.slice(1), cardId]);
      setSelectedHandIdx(null);
    },
    [hand, queue],
  );

  const handleTapCard = useCallback(
    (idx: number) => {
      if (hud.winner || grimoireTask) return;
      const cardId = hand[idx];
      const def = MEDIEVAL_CARDS[cardId];
      if (!def || hud.mana < def.cost) {
        sfx.playSingularBuzz();
        return;
      }
      // Double-tap same selected card deploys to the lane with more enemies!
      if (selectedHandIdx === idx) {
        const leftThreat = worldRef.current.units.filter(
          (u) => u.team === 'enemy' && u.lane === 0 && u.deadTimer === 0,
        ).length;
        const rightThreat = worldRef.current.units.filter(
          (u) => u.team === 'enemy' && u.lane === 1 && u.deadTimer === 0,
        ).length;
        deployCardToLane(idx, rightThreat > leftThreat ? 1 : 0);
        return;
      }
      sfx.playCardSnap();
      triggerHaptic('tap');
      setSelectedHandIdx(idx);
    },
    [deployCardToLane, grimoireTask, hand, hud.mana, hud.winner, selectedHandIdx],
  );

  const handleCanvasSelectLane = useCallback(
    (lane: LaneId) => {
      if (selectedHandIdx === null || hud.winner || grimoireTask) return;
      deployCardToLane(selectedHandIdx, lane);
    },
    [deployCardToLane, grimoireTask, hud.winner, selectedHandIdx],
  );

  // Open Grimoire Math Forge (slows Canvas to 15% bullet-time!)
  const handleOpenManaForge = useCallback(() => {
    if (hud.winner || grimoireTask) return;
    sfx.playCardSnap();
    triggerHaptic('tap');
    setSelectedHandIdx(null);
    const task = generateAntiRepeatExamTask('mixed');
    setGrimoireTask(task);
    setMathFeedback(null);
  }, [grimoireTask, hud.winner]);

  const handleAnswerMath = useCallback(
    (opt: MathTaskOption) => {
      if (!grimoireTask || mathFeedback) return;
      const correct = opt.isCorrect;
      setMathFeedback({ chosenId: opt.id, correct });

      const rec: AttemptRecord = {
        id: `${grimoireTask.id}_${Date.now()}`,
        diagnosticTag: grimoireTask.diagnosticTag,
        categoryBadge: grimoireTask.categoryBadge,
        prompt: grimoireTask.prompt,
        formulaLatex: grimoireTask.formulaLatex,
        solved: correct,
        explanationText: grimoireTask.explanationText,
        solutionSteps: grimoireTask.solutionSteps,
      };
      setAttemptLog((prev) => [...prev, rec]);

      if (correct) {
        sfx.playConvergenceChime();
        triggerHaptic('crit');
        grantMathForgeReward(worldRef.current);
        setStreak((s) => {
          const ns = s + 1;
          setMaxStreak((ms) => Math.max(ms, ns));
          return ns;
        });
        window.setTimeout(() => {
          setGrimoireTask(null);
          setMathFeedback(null);
        }, 720);
      } else {
        sfx.playSingularBuzz();
        triggerHaptic('error');
        setStreak(0);
      }
    },
    [grimoireTask, mathFeedback],
  );

  const selectedCardDef = selectedHandIdx !== null ? MEDIEVAL_CARDS[hand[selectedHandIdx]] : null;
  const manaInt = Math.floor(hud.mana);
  const solvedCount = attemptLog.filter((a) => a.solved).length;
  const missedLogs = attemptLog.filter((a) => !a.solved);
  const orderedLogs = [...missedLogs, ...attemptLog.filter((a) => a.solved)];

  return (
    <div className="iron-canvas flex h-[100dvh] w-full justify-center overflow-hidden">
      <div className="relative flex h-full w-full max-w-[440px] flex-col justify-between px-2 pb-2 pt-1.5">
        {/* ── COMPACT MEDIEVAL TOP BAR ──────────────────────────────────── */}
        <header className="mb-1 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onExit}
            className="btn-forged btn-iron flex h-8 w-8 items-center justify-center"
            aria-label="Zurück zur Arena"
          >
            <ArrowLeft className="h-4 w-4 text-[#C89B3C]" />
          </button>

          <div className="flex items-center gap-1.5">
            <span className="iron-panel px-2.5 py-0.5 font-display text-[11px] font-extrabold tracking-wider text-[#F3E7D0] uppercase">
              Belagerung · Festung
            </span>
            {hud.furyActive && (
              <span className="flex items-center gap-0.5 border border-[#E0B95F] bg-[#9E7526] px-2 py-0.5 font-display text-[10px] font-black text-[#14100B] uppercase">
                <Flame className="h-3 w-3" /> +35% ATK
              </span>
            )}
            {streak >= 2 && (
              <span className="border border-[#C89B3C] bg-[#241D14] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#E0B95F]">
                {streak}×
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleAudio}
            className="btn-forged btn-iron flex h-8 w-8 items-center justify-center"
            aria-label="Ton umschalten"
          >
            {audioOn ? (
              <Volume2 className="h-4 w-4 text-[#C89B3C]" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#73685B]" />
            )}
          </button>
        </header>

        {/* ── LIVING 60-FPS 2D MEDIEVAL CANVAS (~62% SCREEN HEIGHT) ────── */}
        <div className="relative min-h-0 flex-[1.55] w-full">
          <MedievalCanvas
            worldRef={worldRef}
            slowMo={Boolean(grimoireTask)}
            highlightLanes={selectedHandIdx !== null && !grimoireTask}
            onSelectLane={handleCanvasSelectLane}
            onHudSync={setHud}
            onAudioEvent={handleAudioEvent}
          />

          {/* Subtle contextual deploy hint overlay above river */}
          {selectedCardDef && !grimoireTask && (
            <div className="pointer-events-none absolute left-1/2 top-[43%] -translate-x-1/2 whitespace-nowrap border-2 border-[#E0B95F] bg-[#14110E]/95 px-3 py-1 font-display text-[10.5px] font-bold text-[#F5E7C4] shadow-[2px_2px_0_#050404]">
              {selectedCardDef.name}: Tippe auf <span className="text-[#E0B95F]">LINKS</span> oder{' '}
              <span className="text-[#E0B95F]">RECHTS</span>
            </div>
          )}
        </div>

        {/* ── BOTTOM TACTICAL DOCK: MANA BAR + GRIMOIRE FORGE + 4-CARD HAND ── */}
        <footer className="mt-1.5 space-y-2">
          {/* Mana / Elixir Bar (0..10) + Grimoire Forge CTA */}
          <div className="iron-panel flex items-center gap-2 px-2.5 py-1.5">
            <div className="flex-1">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="flex items-center gap-1 font-display font-extrabold text-[#E0B95F] uppercase">
                  <Zap className="h-3.5 w-3.5 fill-[#9333EA] text-[#C084FC]" />
                  Mana {manaInt} / 10
                </span>
                <span className="font-mono text-[9.5px] text-[#A89A86]">
                  Nächste: {MEDIEVAL_CARDS[queue[0]]?.name}
                </span>
              </div>
              <div className="mt-1 grid grid-cols-10 gap-0.5">
                {Array.from({ length: 10 }).map((_, i) => {
                  const fill = Math.max(0, Math.min(1, hud.mana - i));
                  return (
                    <div
                      key={i}
                      className="h-2.5 overflow-hidden border border-[#4A3F32] bg-[#0B0A09]"
                    >
                      <div
                        className="h-full bg-gradient-to-t from-[#6D28D9] to-[#A855F7]"
                        style={{ width: `${fill * 100}%` }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              id="btn-mana-forge"
              disabled={Boolean(hud.winner)}
              onClick={handleOpenManaForge}
              className="btn-forged btn-bronze flex shrink-0 items-center gap-1.5 px-2.5 py-2 font-display text-[10.5px] font-black tracking-wide uppercase"
            >
              <ScrollText className="h-4 w-4 text-[#1C1611]" />
              <div className="text-left leading-tight">
                <div>Mana</div>
                <div className="font-mono text-[9px] font-extrabold">+4 · Buff</div>
              </div>
            </button>
          </div>

          {/* Physical Fanned 4-Card Medieval Hand */}
          <div className="grid grid-cols-4 gap-1.5 px-0.5 pt-1">
            {hand.map((cardId, idx) => {
              const def = MEDIEVAL_CARDS[cardId];
              return (
                <MedievalCard
                  key={`${cardId}_${idx}`}
                  cardId={cardId}
                  selected={selectedHandIdx === idx}
                  affordable={hud.mana >= def.cost}
                  fanAngle={FAN_ANGLES[idx]}
                  onClick={() => handleTapCard(idx)}
                />
              );
            })}
          </div>
        </footer>

        {/* ── GRIMOIRE MATH FORGE OVERLAY (15% BULLET-TIME ON CANVAS!) ──── */}
        <AnimatePresence>
          {grimoireTask && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3"
            >
              <motion.div
                initial={{ scale: 0.92, y: 18 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.94, y: 12 }}
                className="parchment-tablet w-full max-w-[390px] space-y-2.5 p-3.5"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#8A6D3B]/50 pb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="bg-[#1C1611] px-2 py-0.5 font-display text-[10px] font-bold tracking-wider text-[#E0B95F] uppercase">
                      Grimoire · Zeitlupe 15%
                    </span>
                    <span className="font-mono text-[10px] font-bold text-[#5C4426]">
                      {grimoireTask.categoryBadge}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setGrimoireTask(null);
                      setMathFeedback(null);
                    }}
                    className="flex h-6 w-6 items-center justify-center border border-[#8A6D3B] bg-[#F5ECD9] text-[#5C4426]"
                    aria-label="Schließen"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <p className="font-serif text-sm font-bold leading-snug text-[#1C1611]">
                  {grimoireTask.prompt}
                </p>

                <div className="no-scrollbar overflow-x-auto border border-[#8A6D3B]/70 bg-[#F6F0E4] px-2.5 py-2.5 text-center text-sm text-[#1C1611]">
                  <KaTeXMath latex={grimoireTask.formulaLatex} />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {grimoireTask.options.map((opt) => {
                    const isChosen = mathFeedback?.chosenId === opt.id;
                    let cls = 'btn-parchment-opt';
                    if (mathFeedback) {
                      if (opt.isCorrect) cls = 'border-2 border-[#2D5A3C] bg-[#2D5A3C] text-[#FAF3E6]';
                      else if (isChosen) cls = 'border-2 border-[#9E1B1B] bg-[#9E1B1B] text-[#FAF3E6]';
                    }
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={Boolean(mathFeedback)}
                        onClick={() => handleAnswerMath(opt)}
                        className={`btn-forged ${cls} no-scrollbar flex min-h-[46px] items-center justify-center overflow-x-auto px-1.5 py-1.5 text-[11px] font-bold`}
                      >
                        <KaTeXMath latex={opt.latex} />
                      </button>
                    );
                  })}
                </div>

                {mathFeedback && (
                  <div
                    className={`space-y-2 border-2 p-2.5 text-xs ${
                      mathFeedback.correct
                        ? 'border-[#2D5A3C] bg-[#182E1F] text-[#D7F3E0]'
                        : 'border-[#9E1B1B] bg-[#2B1212] text-[#F5E6E6]'
                    }`}
                  >
                    {mathFeedback.correct ? (
                      <div className="flex items-center gap-1.5 font-display font-bold text-[#8ED6A6] uppercase">
                        <Sparkles className="h-4 w-4 text-[#E0B95F]" />
                        +4 Mana & Kampfrausch (+35% ATK) geschmiedet!
                      </div>
                    ) : (
                      <>
                        <p className="font-serif font-semibold leading-snug">
                          <strong className="font-display text-[#E05252] uppercase">Falsch: </strong>
                          {grimoireTask.explanationText}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setGrimoireTask(null);
                            setMathFeedback(null);
                          }}
                          className="btn-forged btn-blood w-full py-2 font-display text-xs font-bold tracking-wider uppercase"
                        >
                          Zurück zur Schlacht
                        </button>
                      </>
                    )}
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── POST-BATTLE DEBRIEF MODAL (VICTORY / DEFEAT + RECHENWEGE) ── */}
        <AnimatePresence>
          {hud.winner && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3"
            >
              <motion.div
                initial={{ scale: 0.94, y: 12 }}
                animate={{ scale: 1, y: 0 }}
                className={`flex max-h-[86dvh] w-full max-w-[390px] flex-col overflow-hidden p-4 ${
                  hud.winner === 'player' ? 'iron-panel-gold' : 'iron-panel-blood'
                }`}
              >
                <div className="text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center border-2 border-[#C89B3C] bg-[#14110E] text-[#E0B95F]">
                    {hud.winner === 'player' ? (
                      <Swords className="h-6 w-6" />
                    ) : (
                      <Skull className="h-6 w-6 text-[#E05252]" />
                    )}
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-black tracking-wider text-[#F3E7D0] uppercase">
                    {hud.winner === 'player' ? 'FESTUNG EROBERT!' : 'BURG GEFALLEN'}
                  </h2>
                  <p className="text-xs italic text-[#B5A792]">
                    {hud.winner === 'player'
                      ? 'Deine Truppen haben die feindliche Festung gestürmt.'
                      : 'Die feindliche Horde hat dein Burgtor durchbrochen.'}
                  </p>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-1.5 border border-[#4A3F32] bg-[#0F0D0C] p-1">
                  <button
                    type="button"
                    onClick={() => setEndTab('summary')}
                    className={`py-1.5 font-display text-xs font-bold uppercase ${
                      endTab === 'summary' ? 'bg-[#C89B3C] text-[#14100B]' : 'text-[#A89A86]'
                    }`}
                  >
                    Bilanz
                  </button>
                  <button
                    type="button"
                    onClick={() => setEndTab('debrief')}
                    className={`flex items-center justify-center gap-1 py-1.5 font-display text-xs font-bold uppercase ${
                      endTab === 'debrief' ? 'bg-[#C89B3C] text-[#14100B]' : 'text-[#A89A86]'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Rechenwege ({attemptLog.length})
                  </button>
                </div>

                <div className="mt-3 flex-1 overflow-y-auto pr-0.5">
                  {endTab === 'summary' ? (
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="iron-panel p-2.5">
                        <div className="font-mono text-base font-extrabold text-[#E0B95F]">
                          {Math.ceil(hud.playerHp)}
                        </div>
                        <div className="font-display text-[10px] uppercase text-[#A89A86]">
                          Burg-HP
                        </div>
                      </div>
                      <div className="iron-panel p-2.5">
                        <div className="font-mono text-base font-extrabold text-[#E8DFCE]">
                          {solvedCount}/{attemptLog.length}
                        </div>
                        <div className="font-display text-[10px] uppercase text-[#A89A86]">
                          Klausur
                        </div>
                      </div>
                      <div className="iron-panel p-2.5">
                        <div className="font-mono text-base font-extrabold text-[#8ED6A6]">
                          {maxStreak}×
                        </div>
                        <div className="font-display text-[10px] uppercase text-[#A89A86]">
                          Serie
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {orderedLogs.length === 0 ? (
                        <p className="py-4 text-center text-xs italic text-[#A89A86]">
                          Du hast in dieser Schlacht noch keine Mana-Aufgabe geschmiedet.
                        </p>
                      ) : (
                        orderedLogs.map((entry) => {
                          const isOpen = expandedId === entry.id;
                          return (
                            <div
                              key={entry.id}
                              className={`border-2 p-2.5 ${
                                entry.solved
                                  ? 'border-[#3A6B4A] bg-[#142018]'
                                  : 'border-[#8C1C1C] bg-[#241111]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedId((cur) => (cur === entry.id ? null : entry.id))
                                }
                                className="flex w-full items-center justify-between gap-2 text-left"
                              >
                                <div className="flex min-w-0 items-center gap-1.5">
                                  {entry.solved ? (
                                    <Check className="h-4 w-4 shrink-0 text-[#69B582]" />
                                  ) : (
                                    <X className="h-4 w-4 shrink-0 text-[#E05252]" />
                                  )}
                                  <div className="truncate">
                                    <div className="truncate font-display text-xs font-bold text-[#F3E7D0]">
                                      {entry.diagnosticTag}
                                    </div>
                                    <div className="truncate text-[11px] text-[#B5A792]">
                                      {entry.prompt}
                                    </div>
                                  </div>
                                </div>
                                {isOpen ? (
                                  <ChevronUp className="h-4 w-4 shrink-0 text-[#C89B3C]" />
                                ) : (
                                  <ChevronDown className="h-4 w-4 shrink-0 text-[#C89B3C]" />
                                )}
                              </button>
                              {isOpen && (
                                <div className="mt-2 space-y-1.5 border-t border-white/10 pt-2">
                                  <div className="parchment-tablet no-scrollbar overflow-x-auto p-2 text-center text-xs">
                                    <KaTeXMath latex={entry.formulaLatex} />
                                  </div>
                                  {entry.solutionSteps.map((step, i) => (
                                    <div
                                      key={i}
                                      className="no-scrollbar overflow-x-auto border border-[#4A3F32] bg-[#12100E] px-2 py-1 text-[11px] text-[#E8DFCE]"
                                    >
                                      <span className="mr-1.5 font-mono text-[10px] font-bold text-[#C89B3C]">
                                        {i + 1}.
                                      </span>
                                      <KaTeXMath latex={step} />
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onExit}
                    className="btn-forged btn-iron py-2.5 font-display text-xs font-bold tracking-wider uppercase"
                  >
                    Arena
                  </button>
                  <button
                    type="button"
                    onClick={onRestart}
                    className="btn-forged btn-bronze flex items-center justify-center gap-1.5 py-2.5 font-display text-xs font-extrabold tracking-wider uppercase"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Neue Schlacht
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
