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
  Sparkles,
  Sword,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { triggerHaptic } from '../audio/haptics';
import { sfx } from '../audio/sfx';
import {
  BOSS_ROSTER,
  RELICS,
  STANCES,
  chooseRelicAndAdvance,
  createBossRun,
  getCurrentBoss,
  getCurrentIntent,
  resolveBossTurn,
  selectStance,
  type BossRunState,
  type RelicId,
  type StanceId,
} from '../game/bossEngine';
import { generateBossMathTask, type BossMathTask } from '../math/bossMath';
import type { MathTaskOption } from '../math/taskGenerator';
import { BossCrestSvg } from './icons/BossCrests';
import { KaTeXMath } from './KaTeXMath';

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

export const BossBattle: React.FC<BossBattleProps> = ({
  audioOn,
  onToggleAudio,
  onFinishRun,
  onExit,
  onRestart,
}) => {
  const [run, setRun] = useState<BossRunState>(() => createBossRun());
  const [currentTask, setCurrentTask] = useState<BossMathTask | null>(null);
  const [answerFeedback, setAnswerFeedback] = useState<{
    chosenId: string;
    correct: boolean;
  } | null>(null);

  // Impact juice: screen-shake + floating damage callout
  const [shakeKind, setShakeKind] = useState<'none' | 'light' | 'heavy'>('none');
  const [floatingHit, setFloatingHit] = useState<{
    id: number;
    text: string;
    tone: 'crit' | 'boss_hit' | 'shield';
  } | null>(null);

  // Post-fight Debrief modal tabs
  const [endTab, setEndTab] = useState<'summary' | 'debrief'>('summary');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const reportedRef = useRef(false);

  const boss = getCurrentBoss(run);
  const intent = getCurrentIntent(run);

  const triggerShake = useCallback((kind: 'light' | 'heavy') => {
    setShakeKind('none');
    requestAnimationFrame(() => {
      setShakeKind(kind);
      window.setTimeout(() => setShakeKind('none'), 380);
    });
  }, []);

  const showFloatingHit = useCallback((text: string, tone: 'crit' | 'boss_hit' | 'shield') => {
    const id = Date.now();
    setFloatingHit({ id, text, tone });
    window.setTimeout(() => {
      setFloatingHit((cur) => (cur?.id === id ? null : cur));
    }, 1050);
  }, []);

  // Report finished run once
  useEffect(() => {
    if ((run.phase !== 'victory' && run.phase !== 'defeat') || reportedRef.current) return;
    reportedRef.current = true;
    const won = run.phase === 'victory';
    const bossesSlain = won ? BOSS_ROSTER.length : run.bossIndex;
    const missedDiagnosticTags = run.attemptLog
      .filter((a) => !a.solved)
      .map((a) => a.diagnosticTag);

    if (won) {
      sfx.playConvergenceChime();
      triggerHaptic('crit');
    } else {
      sfx.playSingularBuzz();
      triggerHaptic('tower');
    }

    onFinishRun({
      won,
      score: run.score,
      bossesSlain,
      solvedCount: run.solvedCount,
      attemptedCount: run.attemptedCount,
      maxStreak: run.maxStreak,
      missedDiagnosticTags,
    });
  }, [onFinishRun, run]);

  // ── CHOOSE RISK/REWARD STANCE ──────────────────────────────────────────
  const handleChooseStance = useCallback(
    (stanceId: StanceId) => {
      if (run.phase !== 'choose_stance') return;
      sfx.playCardSnap();
      triggerHaptic('tap');
      const stance = STANCES[stanceId];
      const task = generateBossMathTask(stance.tier, boss.discipline);
      setCurrentTask(task);
      setAnswerFeedback(null);
      setRun((prev) => selectStance(prev, stanceId));
    },
    [boss.discipline, run.phase],
  );

  // ── COMMIT RESOLUTION AFTER ANSWER ─────────────────────────────────────
  const commitTurn = useCallback(
    (task: BossMathTask, solved: boolean) => {
      const next = resolveBossTurn(run, task, solved);
      setRun(next);
      setCurrentTask(null);
      setAnswerFeedback(null);

      const out = next.lastOutcome;
      if (!out) return;
      if (out.solved) {
        if (out.isCrit || out.bossStunned) {
          sfx.playCritImpact();
          triggerHaptic('crit');
          triggerShake('heavy');
          showFloatingHit(
            out.bossStunned ? `-${out.damageDealt} CRIT · STUN!` : `-${out.damageDealt} CRIT!`,
            'crit',
          );
        } else {
          sfx.playMatrixLock();
          triggerHaptic('tap');
          triggerShake('light');
          showFloatingHit(`-${out.damageDealt} DMG`, 'shield');
        }
      } else {
        sfx.playSingularBuzz();
        triggerHaptic('tower');
        triggerShake('heavy');
        showFloatingHit(
          out.runeShieldTriggered
            ? 'RUNENSCHILD!'
            : out.damageTaken > 0
              ? `-${out.damageTaken} HP!`
              : 'ABGEPRALLT!',
          out.runeShieldTriggered ? 'shield' : 'boss_hit',
        );
      }
    },
    [run, showFloatingHit, triggerShake],
  );

  const handleAnswerOption = useCallback(
    (opt: MathTaskOption) => {
      if (!currentTask || answerFeedback) return;
      const correct = opt.isCorrect;
      setAnswerFeedback({ chosenId: opt.id, correct });

      if (correct) {
        sfx.playConvergenceChime();
        triggerHaptic('crit');
        // Crisp hitstop then commit damage
        window.setTimeout(() => {
          commitTurn(currentTask, true);
        }, 520);
      } else {
        sfx.playSingularBuzz();
        triggerHaptic('error');
        triggerShake('light');
      }
    },
    [answerFeedback, commitTurn, currentTask, triggerShake],
  );

  const handlePickRelic = useCallback((relicId: RelicId) => {
    sfx.playConvergenceChime();
    triggerHaptic('crit');
    setRun((prev) => chooseRelicAndAdvance(prev, relicId));
  }, []);

  const bossHpPct = Math.max(0, Math.round((run.bossHp / Math.max(1, run.bossMaxHp)) * 100));
  const playerHpPct = Math.max(0, Math.round((run.playerHp / Math.max(1, run.playerMaxHp)) * 100));

  const missedLogs = run.attemptLog.filter((a) => !a.solved);
  const orderedLogs = [...missedLogs, ...run.attemptLog.filter((a) => a.solved)];

  return (
    <div className="iron-canvas flex h-[100dvh] w-full justify-center overflow-hidden">
      <div
        className={`relative flex h-full w-full max-w-[440px] flex-col justify-between px-3 pb-2.5 pt-2.5 ${
          shakeKind === 'heavy' ? 'shake-heavy' : shakeKind === 'light' ? 'shake-light' : ''
        }`}
      >
        {/* ── FLOATING DAMAGE / CRIT BANNER ─────────────────────────────── */}
        <AnimatePresence>
          {floatingHit && (
            <motion.div
              key={floatingHit.id}
              initial={{ opacity: 0, y: 18, scale: 0.75 }}
              animate={{ opacity: 1, y: -12, scale: 1.08 }}
              exit={{ opacity: 0, y: -36, scale: 0.9 }}
              transition={{ duration: 0.35 }}
              className={`pointer-events-none fixed left-1/2 top-[23%] z-40 -translate-x-1/2 border-2 px-4 py-1.5 font-display text-lg font-black tracking-wider uppercase shadow-[4px_4px_0_#050404] ${
                floatingHit.tone === 'crit'
                  ? 'border-[#E0B95F] bg-[#9E7526] text-[#14100B]'
                  : floatingHit.tone === 'boss_hit'
                    ? 'border-[#E05252] bg-[#8C1616] text-[#FAF3E6]'
                    : 'border-[#5CA374] bg-[#234730] text-[#FAF3E6]'
              }`}
            >
              {floatingHit.text}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── TOP HEADER & BOSS CHAMBER ─────────────────────────────────── */}
        <header className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onExit}
              className="btn-forged btn-iron flex h-9 w-9 items-center justify-center"
              aria-label="Zurück zur Arena"
            >
              <ArrowLeft className="h-4 w-4 text-[#C89B3C]" />
            </button>

            <div className="flex items-center gap-1.5">
              <span className="iron-panel px-2.5 py-1 font-display text-[11px] font-bold tracking-wider text-[#E8DFCE] uppercase">
                Boss {run.bossIndex + 1} / {BOSS_ROSTER.length}
              </span>
              <span
                className={`border-2 px-2.5 py-1 font-mono text-[11px] font-extrabold ${
                  run.comboMultiplier >= 2.0
                    ? 'border-[#E0B95F] bg-[#9E7526] text-[#14100B]'
                    : run.comboMultiplier > 1.0
                      ? 'border-[#C89B3C] bg-[#241D14] text-[#E0B95F]'
                      : 'border-[#4A3F32] bg-[#171513] text-[#9E9282]'
                }`}
              >
                Kombo ×{run.comboMultiplier.toFixed(1)}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleAudio}
              className="btn-forged btn-iron flex h-9 w-9 items-center justify-center"
              aria-label="Ton umschalten"
            >
              {audioOn ? (
                <Volume2 className="h-4 w-4 text-[#C89B3C]" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#73685B]" />
              )}
            </button>
          </div>

          {/* Boss Card with Woodcut Crest, HP Bar & Telegraphed Intent */}
          <div className="iron-panel-gold p-2.5">
            <div className="flex items-center gap-2.5">
              <BossCrestSvg kind={boss.crest} className="h-14 w-14 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <h2 className="truncate font-display text-sm font-extrabold tracking-wide text-[#F3E7D0]">
                    {boss.name}
                  </h2>
                  <span className="shrink-0 font-mono text-[11px] font-extrabold text-[#E0B95F]">
                    {run.bossHp}/{run.bossMaxHp}
                  </span>
                </div>
                <p className="truncate text-[11px] italic text-[#A89A86]">
                  {boss.title} · {boss.disciplineLabel}
                </p>

                {/* Boss Blood HP Bar */}
                <div className="mt-1.5 flex items-center gap-1.5">
                  <div className="h-3 flex-1 border border-[#4A3F32] bg-[#0B0A09] p-[1px]">
                    <motion.div
                      className="h-full bg-[#9E1B1B]"
                      animate={{ width: `${bossHpPct}%` }}
                      transition={{ duration: 0.25 }}
                    />
                  </div>
                  {run.bossShield > 0 && (
                    <span className="flex items-center gap-0.5 border border-[#73685B] bg-[#26221E] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#E8DFCE]">
                      <Shield className="h-2.5 w-2.5 text-[#C89B3C]" />
                      {run.bossShield}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Telegraphed Boss Intent */}
            <div
              className={`mt-2 flex items-center justify-between border px-2.5 py-1 text-xs ${
                intent.kind === 'fortify'
                  ? 'border-[#5A4D3E] bg-[#1F1B17] text-[#D7C9B4]'
                  : 'border-[#7D1515] bg-[#261111] text-[#F5C6C6]'
              }`}
            >
              <span className="flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wide uppercase">
                {intent.kind === 'fortify' ? (
                  <Shield className="h-3.5 w-3.5 text-[#C89B3C]" />
                ) : (
                  <Swords className="h-3.5 w-3.5 text-[#E05252]" />
                )}
                Absicht: {intent.name}
              </span>
              <span className="font-mono text-xs font-extrabold">
                {intent.kind === 'fortify' ? `+${intent.value} Schild` : `${intent.value} DMG`}
              </span>
            </div>
          </div>
        </header>

        {/* ── CENTER STAGE: PARCHMENT TABLET / STANCE BRIEFING / RELIC ALTAR ── */}
        <main className="my-2 flex min-h-0 flex-1 flex-col justify-center overflow-y-auto">
          {/* ANSWERING: AGED PARCHMENT EXAM TABLET */}
          {run.phase === 'answering' && currentTask && (
            <motion.div
              key={currentTask.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="parchment-tablet flex flex-col gap-2 p-3"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#8A6D3B]/45 pb-1.5">
                <span className="bg-[#1C1611] px-2 py-0.5 font-display text-[10px] font-bold tracking-wider text-[#E0B95F] uppercase">
                  {run.activeStance ? STANCES[run.activeStance].name : 'Prüfung'}
                </span>
                <span className="font-mono text-[10px] font-bold text-[#5C4426]">
                  {currentTask.categoryBadge}
                </span>
              </div>

              <p className="font-serif text-[14px] font-bold leading-snug text-[#1C1611]">
                {currentTask.prompt}
              </p>

              {/* Main Formula Box */}
              <div className="no-scrollbar overflow-x-auto border border-[#8A6D3B]/60 bg-[#F6F0E4] px-2.5 py-2 text-center text-sm text-[#1C1611]">
                <KaTeXMath latex={currentTask.formulaLatex} />
              </div>

              {/* Optional 4-line Proof Error-Hunt Block */}
              {currentTask.proofLines && currentTask.proofLines.length > 0 && (
                <div className="space-y-1 border border-[#8A6D3B]/60 bg-[#F3EBD9] p-2">
                  {currentTask.proofLines.map((line, idx) => (
                    <div
                      key={idx}
                      className="no-scrollbar overflow-x-auto border-b border-[#8A6D3B]/20 pb-0.5 text-[11.5px] text-[#1C1611] last:border-b-0 last:pb-0"
                    >
                      <KaTeXMath latex={line} />
                    </div>
                  ))}
                </div>
              )}

              {/* 2x2 Option Grid */}
              <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                {currentTask.options.map((opt) => {
                  const isChosen = answerFeedback?.chosenId === opt.id;
                  let extraCls = 'btn-parchment-opt';
                  if (answerFeedback) {
                    if (opt.isCorrect) {
                      extraCls = 'border-2 border-[#2D5A3C] bg-[#2D5A3C] text-[#FAF3E6]';
                    } else if (isChosen) {
                      extraCls = 'border-2 border-[#9E1B1B] bg-[#9E1B1B] text-[#FAF3E6]';
                    }
                  }
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(answerFeedback)}
                      onClick={() => handleAnswerOption(opt)}
                      className={`btn-forged ${extraCls} no-scrollbar flex min-h-[44px] items-center justify-center overflow-x-auto px-1.5 py-1.5 text-[11px] font-bold`}
                    >
                      <KaTeXMath latex={opt.latex} />
                    </button>
                  );
                })}
              </div>

              {/* Wrong-Answer Immediate Explanation + Continue Button */}
              {answerFeedback && !answerFeedback.correct && (
                <div className="space-y-2 border-2 border-[#9E1B1B] bg-[#2B1212] p-2.5 text-[#F5E6E6]">
                  <p className="font-serif text-xs font-semibold leading-snug">
                    <strong className="font-display text-[#E05252] uppercase">Fehlschlag: </strong>
                    {currentTask.explanationText}
                  </p>
                  <button
                    type="button"
                    onClick={() => commitTurn(currentTask, false)}
                    className="btn-forged btn-blood w-full py-2 font-display text-xs font-bold tracking-wider uppercase"
                  >
                    Treffer einstecken & weiter
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {/* RELIC SELECT BETWEEN BOSSES */}
          {run.phase === 'relic_select' && (
            <div className="iron-panel-gold space-y-2.5 p-3.5">
              <div className="text-center">
                <span className="font-mono text-[10px] font-bold tracking-widest text-[#C89B3C] uppercase">
                  Boss bezwungen · +18 HP Lager-Rast
                </span>
                <h3 className="mt-0.5 font-display text-lg font-extrabold text-[#F3E7D0]">
                  Wähle 1 Relikt für den Run
                </h3>
              </div>

              <div className="space-y-2">
                {run.relicChoices.map((rid) => {
                  const relic = RELICS[rid];
                  return (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => handlePickRelic(rid)}
                      className="btn-forged btn-iron flex w-full items-start gap-2.5 p-2.5 text-left"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#C89B3C] bg-[#261E14] text-[#E0B95F]">
                        <Sparkles className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-display text-xs font-extrabold text-[#E0B95F]">
                          {relic.name}
                        </div>
                        <p className="mt-0.5 text-xs leading-snug text-[#D6C9B5]">
                          {relic.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* CHOOSE STANCE: ATMOSPHERIC COMBAT LOG & RELIC BELT */}
          {run.phase === 'choose_stance' && (
            <div className="space-y-2.5">
              {run.lastOutcome ? (
                <div
                  className={`p-3 text-center ${
                    run.lastOutcome.solved ? 'iron-panel-gold' : 'iron-panel-blood'
                  }`}
                >
                  <div className="font-display text-xs font-extrabold tracking-wider text-[#F3E7D0] uppercase">
                    {run.lastOutcome.banner}
                  </div>
                  <div className="mt-1 flex items-center justify-center gap-3 font-mono text-[11px] font-bold text-[#C7B9A3]">
                    {run.lastOutcome.damageDealt > 0 && (
                      <span className="text-[#E0B95F]">Ausgeteilt: {run.lastOutcome.damageDealt}</span>
                    )}
                    {run.lastOutcome.damageTaken > 0 && (
                      <span className="text-[#E05252]">Erlitten: -{run.lastOutcome.damageTaken} HP</span>
                    )}
                    {run.lastOutcome.healed > 0 && (
                      <span className="text-[#69B582]">Geheilt: +{run.lastOutcome.healed} HP</span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="iron-panel p-3 text-center">
                  <div className="font-display text-xs font-bold tracking-widest text-[#C89B3C] uppercase">
                    Zug {run.turn} · Wähle deine Risiko-Haltung
                  </div>
                  <p className="mt-1 text-xs italic text-[#B5A792]">
                    Richtiges Lösen steigert deine Kombo (bis ×2.5). Ein Fehltritt beim Henkerschlag lässt dich den vollen Boss-Hieb kassieren.
                  </p>
                </div>
              )}

              {/* Active Relics Strip */}
              {run.relics.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {run.relics.map((rid) => (
                    <span
                      key={rid}
                      className="flex items-center gap-1 border border-[#8A6D3B] bg-[#1D1813] px-2 py-0.5 font-display text-[10px] font-bold text-[#E0B95F]"
                    >
                      <Sparkles className="h-3 w-3" />
                      {RELICS[rid].name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>

        {/* ── BOTTOM: PLAYER IRON STATUS + 3 RISK/REWARD STANCES ────────── */}
        <footer className="space-y-2">
          {/* Player HP & Shield Bar */}
          <div className="iron-panel flex items-center gap-2.5 px-3 py-2">
            <Heart className="h-4 w-4 shrink-0 fill-[#9E1B1B] text-[#C93838]" />
            <div className="flex-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-display font-bold tracking-wide text-[#E8DFCE] uppercase">
                  Dein Leben
                </span>
                <span className="font-mono font-extrabold text-[#E8DFCE]">
                  {run.playerHp} / {run.playerMaxHp} HP
                </span>
              </div>
              <div className="mt-1 h-2.5 w-full border border-[#4A3F32] bg-[#0B0A09] p-[1px]">
                <motion.div
                  className="h-full bg-[#2D5A3C]"
                  animate={{ width: `${playerHpPct}%` }}
                  transition={{ duration: 0.25 }}
                />
              </div>
            </div>
            <div className="flex items-center gap-1 border border-[#4D8A62] bg-[#172C1E] px-2 py-1 font-mono text-xs font-extrabold text-[#8ED6A6]">
              <Shield className="h-3.5 w-3.5" />
              {run.playerShield}
            </div>
          </div>

          {/* 3 Risk/Reward Stance Buttons */}
          {run.phase === 'choose_stance' && (
            <div className="grid grid-cols-3 gap-1.5">
              {/* 1. SCHILDSTOSS */}
              <button
                type="button"
                id="btn-stance-shield"
                onClick={() => handleChooseStance('shield_bash')}
                className="btn-forged btn-shield flex flex-col items-start justify-between p-2 text-left"
              >
                <div className="flex w-full items-center justify-between">
                  <Shield className="h-4 w-4 text-[#A7E3BB]" />
                  <span className="font-mono text-[9px] font-bold uppercase text-[#A7E3BB]">
                    Sicher
                  </span>
                </div>
                <div className="mt-1.5 font-display text-[11.5px] font-extrabold leading-tight">
                  Schildstoß
                </div>
                <div className="mt-0.5 font-mono text-[9.5px] font-bold text-[#D7F3E0]">
                  10 DMG · +8 S
                </div>
              </button>

              {/* 2. SCHWERTHIEB */}
              <button
                type="button"
                id="btn-stance-sword"
                onClick={() => handleChooseStance('sword_strike')}
                className="btn-forged btn-bronze flex flex-col items-start justify-between p-2 text-left"
              >
                <div className="flex w-full items-center justify-between">
                  <Sword className="h-4 w-4 text-[#1C1611]" />
                  <span className="font-mono text-[9px] font-extrabold uppercase text-[#2A1F0D]">
                    Mittel
                  </span>
                </div>
                <div className="mt-1.5 font-display text-[11.5px] font-extrabold leading-tight text-[#14100B]">
                  Schwerthieb
                </div>
                <div className="mt-0.5 font-mono text-[9.5px] font-extrabold text-[#2A1F0D]">
                  25 DMG · Klausur
                </div>
              </button>

              {/* 3. HENKERSCHLAG */}
              <button
                type="button"
                id="btn-stance-executioner"
                onClick={() => handleChooseStance('executioner')}
                className="btn-forged btn-blood flex flex-col items-start justify-between p-2 text-left"
              >
                <div className="flex w-full items-center justify-between">
                  <Flame className="h-4 w-4 text-[#F7B5B5]" />
                  <span className="font-mono text-[9px] font-bold uppercase text-[#F7B5B5]">
                    All-In
                  </span>
                </div>
                <div className="mt-1.5 font-display text-[11.5px] font-extrabold leading-tight">
                  Henkerschlag
                </div>
                <div className="mt-0.5 font-mono text-[9.5px] font-bold text-[#FAD2D2]">
                  55 DMG + Stun
                </div>
              </button>
            </div>
          )}
        </footer>

        {/* ── POST-FIGHT DEBRIEF MODAL (VICTORY / DEFEAT + KATEX RECHENWEGE) ── */}
        <AnimatePresence>
          {(run.phase === 'victory' || run.phase === 'defeat') && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#060505]/85 p-3"
            >
              <motion.div
                initial={{ scale: 0.94, y: 12 }}
                animate={{ scale: 1, y: 0 }}
                className={`flex max-h-[88dvh] w-full max-w-[390px] flex-col overflow-hidden p-4 ${
                  run.phase === 'victory' ? 'iron-panel-gold' : 'iron-panel-blood'
                }`}
              >
                <div className="text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center border-2 border-[#C89B3C] bg-[#14110E] text-[#E0B95F]">
                    {run.phase === 'victory' ? (
                      <Swords className="h-6 w-6" />
                    ) : (
                      <Skull className="h-6 w-6 text-[#E05252]" />
                    )}
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-black tracking-wider text-[#F3E7D0] uppercase">
                    {run.phase === 'victory' ? 'TRIUMPH' : 'GEFALLEN'}
                  </h2>
                  <p className="text-xs italic text-[#B5A792]">
                    {run.phase === 'victory'
                      ? 'Alle 3 Klausur-Bosse bezwungen!'
                      : `Gefallen gegen ${boss.name}`}
                  </p>
                </div>

                {/* Modal Tabs: Bilanz | Rechenwege */}
                <div className="mt-3 grid grid-cols-2 gap-1.5 border border-[#4A3F32] bg-[#0F0D0C] p-1">
                  <button
                    type="button"
                    onClick={() => setEndTab('summary')}
                    className={`py-1.5 font-display text-xs font-bold uppercase ${
                      endTab === 'summary'
                        ? 'bg-[#C89B3C] text-[#14100B]'
                        : 'text-[#A89A86]'
                    }`}
                  >
                    Bilanz
                  </button>
                  <button
                    type="button"
                    onClick={() => setEndTab('debrief')}
                    className={`flex items-center justify-center gap-1 py-1.5 font-display text-xs font-bold uppercase ${
                      endTab === 'debrief'
                        ? 'bg-[#C89B3C] text-[#14100B]'
                        : 'text-[#A89A86]'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Rechenwege ({run.attemptLog.length})
                  </button>
                </div>

                <div className="mt-3 flex-1 overflow-y-auto pr-0.5">
                  {endTab === 'summary' ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="iron-panel p-2.5">
                          <div className="font-mono text-base font-extrabold text-[#E0B95F]">
                            {run.score}
                          </div>
                          <div className="font-display text-[10px] uppercase text-[#A89A86]">
                            Punkte
                          </div>
                        </div>
                        <div className="iron-panel p-2.5">
                          <div className="font-mono text-base font-extrabold text-[#E8DFCE]">
                            {run.solvedCount}/{run.attemptedCount}
                          </div>
                          <div className="font-display text-[10px] uppercase text-[#A89A86]">
                            Gelöst
                          </div>
                        </div>
                        <div className="iron-panel p-2.5">
                          <div className="font-mono text-base font-extrabold text-[#8ED6A6]">
                            {run.maxStreak}×
                          </div>
                          <div className="font-display text-[10px] uppercase text-[#A89A86]">
                            Serie
                          </div>
                        </div>
                      </div>

                      {missedLogs.length > 0 && (
                        <div className="border-2 border-[#7D1515] bg-[#221010] p-2.5 text-left">
                          <div className="font-display text-xs font-bold text-[#F5B0B0] uppercase">
                            Im Grimoire vermerkt ({missedLogs.length})
                          </div>
                          <p className="mt-0.5 text-xs text-[#E2C2C2]">
                            {Array.from(new Set(missedLogs.map((m) => m.diagnosticTag))).join(' · ')}
                          </p>
                        </div>
                      )}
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
                              onClick={() => setExpandedId((cur) => (cur === entry.id ? null : entry.id))}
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
                                    {entry.diagnosticTag} · {entry.stanceName}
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
                                <div className="parchment-tablet overflow-x-auto p-2 text-center text-xs">
                                  <KaTeXMath latex={entry.formulaLatex} />
                                </div>
                                {entry.solutionSteps.map((step, i) => (
                                  <div
                                    key={i}
                                    className="overflow-x-auto border border-[#4A3F32] bg-[#12100E] px-2 py-1 text-[11px] text-[#E8DFCE]"
                                  >
                                    <span className="mr-1.5 font-mono text-[10px] font-bold text-[#C89B3C]">
                                      {i + 1}.
                                    </span>
                                    <KaTeXMath latex={step} />
                                  </div>
                                ))}
                                <p className="text-[11px] italic text-[#C7B9A3]">
                                  {entry.explanationText}
                                </p>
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
                    Neuer Run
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
