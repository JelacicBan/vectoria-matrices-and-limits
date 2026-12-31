import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Heart,
  RotateCcw,
  Shield,
  Skull,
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
import { CARD_IMAGE_URLS } from '../game/spriteLoader';
import {
  generateAntiRepeatExamTask,
  type ExamDifficultyMode,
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

const FAN_ANGLES = [-3.2, -1.0, 1.0, 3.2];

const BOSS_INTENTS = [
  { label: 'Eiserner Hieb · 14 DMG', kind: 'attack' as const },
  { label: 'Skelett-Sturm · 2 Einheiten', kind: 'spawn' as const },
  { label: 'Determinanten-Spalter · 20 DMG', kind: 'attack' as const },
];

export const BossBattle: React.FC<BossBattleProps> = ({
  audioOn,
  onToggleAudio,
  onFinishRun,
  onExit,
  onRestart,
}) => {
  const worldRef = useRef<MedievalArenaWorld>(createMedievalWorld(320));

  const [hud, setHud] = useState({
    mana: 5.5,
    playerHp: 260,
    playerMaxHp: 260,
    enemyHp: 320,
    enemyMaxHp: 320,
    furyActive: false,
    winner: null as 'player' | 'enemy' | null,
  });

  // 4-card hand + rotating NEXT queue
  const [hand, setHand] = useState<MedievalCardId[]>(() => DECK_ORDER.slice(0, 4));
  const [queue, setQueue] = useState<MedievalCardId[]>(() => DECK_ORDER.slice(4));
  const [selectedHandIdx, setSelectedHandIdx] = useState<number | null>(null);

  // Inline Parchment Mana-Schmiede state (always visible right below Canvas!)
  const [examMode, setExamMode] = useState<ExamDifficultyMode>('normal');
  const [currentTask, setCurrentTask] = useState<ExamTask>(() =>
    generateAntiRepeatExamTask('mixed', undefined, Math.random, 'normal'),
  );
  const [answerFeedback, setAnswerFeedback] = useState<{
    chosenId: string;
    correct: boolean;
  } | null>(null);
  const [cooldownMs, setCooldownMs] = useState(0);

  const [attemptLog, setAttemptLog] = useState<AttemptRecord[]>([]);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [intentIdx, setIntentIdx] = useState(0);

  // Post-battle Debrief modal
  const [endTab, setEndTab] = useState<'summary' | 'debrief'>('summary');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const reportedRef = useRef(false);

  // Cycle boss intent telegraphing cleanly alongside waves
  useEffect(() => {
    if (hud.winner) return;
    const id = window.setInterval(() => {
      setIntentIdx((i) => (i + 1) % BOSS_INTENTS.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [hud.winner]);

  // 3-second cooldown ticker on wrong answer
  useEffect(() => {
    if (cooldownMs <= 0) return;
    const id = window.setInterval(() => {
      setCooldownMs((prev) => {
        if (prev <= 100) {
          setCurrentTask(generateAntiRepeatExamTask('mixed', undefined, Math.random, examMode));
          setAnswerFeedback(null);
          return 0;
        }
        return prev - 100;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [cooldownMs, examMode]);

  // Report match finish once
  useEffect(() => {
    if (!hud.winner || reportedRef.current) return;
    reportedRef.current = true;
    const won = hud.winner === 'player';
    const solvedCount = attemptLog.filter((a) => a.solved).length;
    const missedDiagnosticTags = attemptLog.filter((a) => !a.solved).map((a) => a.diagnosticTag);
    const score = (won ? 450 : 120) + solvedCount * 120 + Math.round(hud.playerHp);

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

  const handleSwitchMode = useCallback(
    (nextMode: ExamDifficultyMode) => {
      if (nextMode === examMode || cooldownMs > 0) return;
      sfx.playCardSnap();
      setExamMode(nextMode);
      setAnswerFeedback(null);
      setCurrentTask(generateAntiRepeatExamTask('mixed', undefined, Math.random, nextMode));
    },
    [cooldownMs, examMode],
  );

  const handleAnswerInlineMath = useCallback(
    (opt: MathTaskOption) => {
      if (answerFeedback || cooldownMs > 0 || hud.winner) return;
      const correct = opt.isCorrect;
      setAnswerFeedback({ chosenId: opt.id, correct });

      const rec: AttemptRecord = {
        id: `${currentTask.id}_${Date.now()}`,
        diagnosticTag: currentTask.diagnosticTag,
        categoryBadge: currentTask.categoryBadge,
        prompt: currentTask.prompt,
        formulaLatex: currentTask.formulaLatex,
        solved: correct,
        explanationText: currentTask.explanationText,
        solutionSteps: currentTask.solutionSteps,
      };
      setAttemptLog((prev) => [...prev, rec]);

      if (correct) {
        sfx.playConvergenceChime();
        triggerHaptic('crit');
        if (examMode === 'klausur') {
          grantMathForgeReward(worldRef.current, 5, true, 8);
        } else {
          grantMathForgeReward(worldRef.current, 3, false, 4);
        }
        setStreak((s) => {
          const ns = s + 1;
          setMaxStreak((ms) => Math.max(ms, ns));
          return ns;
        });
        window.setTimeout(() => {
          setCurrentTask(generateAntiRepeatExamTask('mixed', undefined, Math.random, examMode));
          setAnswerFeedback(null);
        }, 420);
      } else {
        sfx.playSingularBuzz();
        triggerHaptic('error');
        setStreak(0);
        setCooldownMs(3000);
      }
    },
    [answerFeedback, cooldownMs, currentTask, examMode, hud.winner],
  );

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

      const nextCard = queue[0] ?? cardId;
      setHand((prev) => prev.map((c, idx) => (idx === handIdx ? nextCard : c)));
      setQueue((prev) => [...prev.slice(1), cardId]);
      setSelectedHandIdx(null);
    },
    [hand, queue],
  );

  const handleTapCard = useCallback(
    (idx: number) => {
      if (hud.winner) return;
      const cardId = hand[idx];
      const def = MEDIEVAL_CARDS[cardId];
      if (!def || hud.mana < def.cost) {
        sfx.playSingularBuzz();
        return;
      }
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
    [deployCardToLane, hand, hud.mana, hud.winner, selectedHandIdx],
  );

  const handleCanvasSelectLane = useCallback(
    (lane: LaneId) => {
      if (selectedHandIdx === null || hud.winner) return;
      deployCardToLane(selectedHandIdx, lane);
    },
    [deployCardToLane, hud.winner, selectedHandIdx],
  );

  const bossHpPct = Math.max(0, Math.round((hud.enemyHp / Math.max(1, hud.enemyMaxHp)) * 100));
  const playerShield = worldRef.current.playerShield;
  const manaInt = Math.floor(hud.mana);
  const currentIntent = BOSS_INTENTS[intentIdx];
  const solvedCount = attemptLog.filter((a) => a.solved).length;
  const missedLogs = attemptLog.filter((a) => !a.solved);
  const orderedLogs = [...missedLogs, ...attemptLog.filter((a) => a.solved)];

  return (
    <div className="iron-canvas flex h-[100dvh] w-full justify-center overflow-hidden">
      <div className="relative flex h-full w-full max-w-[440px] flex-col justify-between gap-1.5 px-2 pb-1.5 pt-1.5">
        {/* ══ ZONE 1: TOP-BAR & BOSS-HEADER (PORTRAIT, HP, INTENT) ══════ */}
        <header className="iron-panel-gold flex items-center gap-2 px-2 py-1.5">
          <button
            type="button"
            onClick={onExit}
            className="btn-forged btn-iron flex h-8 w-8 shrink-0 items-center justify-center"
            aria-label="Zurück zur Arena"
          >
            <ArrowLeft className="h-4 w-4 text-[#C89B3C]" />
          </button>

          {/* Real Illustrated Boss Portrait */}
          <div className="h-10 w-10 shrink-0 overflow-hidden border-2 border-[#C89B3C] bg-[#14110E]">
            <img
              src={CARD_IMAGE_URLS.boss}
              alt="Der Eiserne Determinator"
              className="h-full w-full object-cover"
              draggable={false}
            />
          </div>

          {/* Boss Name, HP Bar & Telegraphed Intent */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="truncate font-display text-[11.5px] font-extrabold text-[#F3E7D0]">
                Der Eiserne Determinator
              </span>
              <span className="shrink-0 font-mono text-[10px] font-extrabold text-[#E0B95F]">
                {Math.ceil(hud.enemyHp)}/{hud.enemyMaxHp}
              </span>
            </div>

            <div className="mt-0.5 h-2 w-full border border-[#4A3F32] bg-[#0B0A09]">
              <div
                className="h-full bg-[#B02020] transition-all duration-150"
                style={{ width: `${bossHpPct}%` }}
              />
            </div>

            <div className="mt-0.5 flex items-center justify-between text-[9.5px]">
              <span className="truncate font-mono font-bold text-[#F5B5B5]">
                Absicht: {currentIntent.label}
              </span>
              {hud.furyActive && (
                <span className="ml-1 flex shrink-0 items-center gap-0.5 bg-[#9E7526] px-1 font-display text-[8.5px] font-black text-[#14100B] uppercase">
                  <Flame className="h-2.5 w-2.5" /> CRIT
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleAudio}
            className="btn-forged btn-iron flex h-8 w-8 shrink-0 items-center justify-center"
            aria-label="Ton umschalten"
          >
            {audioOn ? (
              <Volume2 className="h-4 w-4 text-[#C89B3C]" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#73685B]" />
            )}
          </button>
        </header>

        {/* ══ ZONE 2: MITTELALTER-ARENA (<canvas>, ~42% HÖHE) ═══════════ */}
        <section className="relative min-h-0 flex-1 w-full">
          <MedievalCanvas
            worldRef={worldRef}
            slowMo={false}
            highlightLanes={selectedHandIdx !== null}
            onSelectLane={handleCanvasSelectLane}
            onHudSync={setHud}
            onAudioEvent={handleAudioEvent}
          />
          {selectedHandIdx !== null && (
            <div className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap border-2 border-[#E0B95F] bg-[#14110E]/95 px-2.5 py-0.5 font-display text-[10px] font-bold text-[#F5E7C4] shadow-[2px_2px_0_#050404]">
              {MEDIEVAL_CARDS[hand[selectedHandIdx]]?.name}: Tippe auf{' '}
              <span className="text-[#E0B95F]">LINKS</span> oder{' '}
              <span className="text-[#E0B95F]">RECHTS</span>
            </div>
          )}
        </section>

        {/* ══ ZONE 3: INLINE MANA-SCHMIEDE (PERGAMENT-TAFEL) ════════════ */}
        <section className="parchment-tablet shrink-0 space-y-1.5 px-2.5 py-2">
          {/* Header with Normal (+3 Mana) | Klausur (+5 Mana & CRIT) Switch */}
          <div className="flex items-center justify-between gap-1.5 border-b border-[#8A6D3B]/45 pb-1">
            <span className="font-display text-[10px] font-black tracking-wider text-[#3A2914] uppercase">
              Mana-Schmiede
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                id="btn-mode-normal"
                onClick={() => handleSwitchMode('normal')}
                className={`border px-1.5 py-0.5 font-mono text-[9px] font-extrabold transition ${
                  examMode === 'normal'
                    ? 'border-[#1C1611] bg-[#1C1611] text-[#E0B95F]'
                    : 'border-[#8A6D3B]/60 bg-[#F4ECE0] text-[#5C4426]'
                }`}
              >
                Normal +3
              </button>
              <button
                type="button"
                id="btn-mode-klausur"
                onClick={() => handleSwitchMode('klausur')}
                className={`border px-1.5 py-0.5 font-mono text-[9px] font-extrabold transition ${
                  examMode === 'klausur'
                    ? 'border-[#7D1515] bg-[#8C1616] text-[#FAF3E6]'
                    : 'border-[#8A6D3B]/60 bg-[#F4ECE0] text-[#5C4426]'
                }`}
              >
                Klausur +5 &amp; CRIT
              </button>
            </div>
          </div>

          {/* Prompt + Crisp KaTeX Formula */}
          <div className="flex items-center justify-between gap-2">
            <p className="truncate font-serif text-[12px] font-bold text-[#1C1611]">
              {currentTask.prompt}
            </p>
            {streak >= 2 && (
              <span className="shrink-0 bg-[#9E7526] px-1.5 py-0.2 font-mono text-[9px] font-black text-[#14100B]">
                {streak}×
              </span>
            )}
          </div>

          <div className="no-scrollbar overflow-x-auto border border-[#8A6D3B]/65 bg-[#F6F0E4] px-2 py-1 text-center text-[12.5px] text-[#1C1611]">
            <KaTeXMath latex={currentTask.formulaLatex} />
          </div>

          {/* 3s Wrong-Answer Cooldown Bar OR Clean 2x2 Answer Grid (NO hints!) */}
          {cooldownMs > 0 ? (
            <div className="space-y-1 border-2 border-[#9E1B1B] bg-[#2B1212] px-2.5 py-1.5 text-[#F5E6E6]">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="font-display font-bold text-[#F5B0B0] uppercase">
                  Falsch · Cooldown {(cooldownMs / 1000).toFixed(1)}s
                </span>
                <span className="font-mono text-[9.5px] text-[#E0B95F]">Im Review gespeichert</span>
              </div>
              <p className="truncate font-serif text-[11px] italic text-[#E8D5D5]">
                {currentTask.explanationText}
              </p>
              <div className="h-1.5 w-full bg-[#120808]">
                <div
                  className="h-full bg-[#C93838] transition-all duration-100"
                  style={{ width: `${(cooldownMs / 3000) * 100}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              {currentTask.options.map((opt) => {
                const isChosen = answerFeedback?.chosenId === opt.id;
                let cls = 'btn-parchment-opt';
                if (answerFeedback) {
                  if (opt.isCorrect) cls = 'border-2 border-[#2D5A3C] bg-[#2D5A3C] text-[#FAF3E6]';
                  else if (isChosen) cls = 'border-2 border-[#9E1B1B] bg-[#9E1B1B] text-[#FAF3E6]';
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(answerFeedback)}
                    onClick={() => handleAnswerInlineMath(opt)}
                    className={`btn-forged ${cls} no-scrollbar flex min-h-[36px] items-center justify-center overflow-x-auto px-1.5 py-1 text-[11px] font-bold`}
                  >
                    <KaTeXMath latex={opt.latex} />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* ══ ZONE 4: STATUS-LEISTE & ILLUSTRIERTE 4-KARTEN-HAND + NEXT ═ */}
        <footer className="shrink-0 space-y-1.5">
          {/* Compact Player HP + Shield + 10-Segment Mana Bar */}
          <div className="iron-panel flex items-center gap-2 px-2 py-1">
            <span className="flex shrink-0 items-center gap-1 font-mono text-[10.5px] font-extrabold text-[#F3E7D0]">
              <Heart className="h-3.5 w-3.5 fill-[#9E1B1B] text-[#E05252]" />
              {Math.ceil(hud.playerHp)}
            </span>

            <span className="flex shrink-0 items-center gap-0.5 border border-[#4D8A62] bg-[#172C1E] px-1.5 py-0.2 font-mono text-[9.5px] font-extrabold text-[#8ED6A6]">
              <Shield className="h-2.5 w-2.5" />+{playerShield} S
            </span>

            <div className="flex flex-1 items-center gap-1.5">
              <span className="flex shrink-0 items-center gap-0.5 font-mono text-[10px] font-black text-[#C084FC]">
                <Zap className="h-3 w-3 fill-[#9333EA]" />
                {manaInt}/10
              </span>
              <div className="grid flex-1 grid-cols-10 gap-[2px]">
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
          </div>

          {/* 4 Illustrated Cards + 1 Compact NEXT Preview */}
          <div className="grid grid-cols-[repeat(4,minmax(0,1fr))_48px] gap-1 pt-0.5">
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
            <MedievalCard cardId={queue[0] ?? 'ritter'} compactNext />
          </div>
        </footer>

        {/* ══ POST-MATCH REVIEW MODAL (BILANZ + KATEX RECHENWEGE) ═══════ */}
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
                      {orderedLogs.map((entry) => {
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
                      })}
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
