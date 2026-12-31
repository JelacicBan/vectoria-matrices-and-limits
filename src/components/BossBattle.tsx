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
  Swords,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { triggerHaptic } from '../audio/haptics';
import { sfx } from '../audio/sfx';
import { RELICS, type RelicId } from '../game/bossEngine';
import {
  CAMPAIGN_BOSSES,
  DECK_ORDER,
  MEDIEVAL_CARDS,
  advanceToNextCampaignBoss,
  createMedievalWorld,
  grantMathForgeReward,
  playMedievalCard,
  spawnRemotePvpCard,
  type CampaignRelicId,
  type LaneId,
  type MedievalArenaWorld,
  type MedievalCardId,
} from '../game/medievalArena';
import {
  broadcastRoomAction,
  finalizeMultiplayerRoom,
  recordVerifiedRoomScore,
  rejectPendingRoomFinish,
  subscribeMultiplayerRoom,
  type MultiplayerRoom,
} from '../game/multiplayerService';
import { CARD_IMAGE_URLS } from '../game/spriteLoader';
import {
  generateAntiRepeatExamTask,
  type ExamDifficultyMode,
  type ExamDiscipline,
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
  disciplineFilter?: ExamDiscipline;
  liveRoom?: MultiplayerRoom | null;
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

function pickThreeRelics(owned: CampaignRelicId[]): CampaignRelicId[] {
  const all = (Object.keys(RELICS) as CampaignRelicId[]).filter((r) => !owned.includes(r));
  const copy = [...all];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, 3);
}

export const BossBattle: React.FC<BossBattleProps> = ({
  disciplineFilter = 'mixed',
  liveRoom = null,
  audioOn,
  onToggleAudio,
  onFinishRun,
  onExit,
  onRestart,
}) => {
  const worldRef = useRef<MedievalArenaWorld>(createMedievalWorld(0, Boolean(liveRoom)));
  const canvasBoxRef = useRef<HTMLElement | null>(null);

  const [hud, setHud] = useState({
    mana: 5.5,
    playerHp: 260,
    playerMaxHp: 260,
    playerShield: 12,
    enemyHp: liveRoom ? 300 : CAMPAIGN_BOSSES[0].maxHp,
    enemyMaxHp: liveRoom ? 300 : CAMPAIGN_BOSSES[0].maxHp,
    bossIndex: 0,
    intentLabel: liveRoom ? 'Live 1v1 · Gegner-Züge' : CAMPAIGN_BOSSES[0].intents[0].label,
    intentProgress: 0,
    furyActive: false,
    winner: null as 'player' | 'enemy' | null,
  });

  // 3-Boss Campaign Relic Altar state
  const [relicAltarOpen, setRelicAltarOpen] = useState(false);
  const [relicChoices, setRelicChoices] = useState<CampaignRelicId[]>([]);
  const [bossesDefeatedCount, setBossesDefeatedCount] = useState(0);
  const [campaignOver, setCampaignOver] = useState<'victory' | 'defeat' | null>(null);

  // 4-card hand + rotating NEXT queue + Drag-and-Drop state
  const [hand, setHand] = useState<MedievalCardId[]>(() => DECK_ORDER.slice(0, 4));
  const [queue, setQueue] = useState<MedievalCardId[]>(() => DECK_ORDER.slice(4));
  const [selectedHandIdx, setSelectedHandIdx] = useState<number | null>(null);
  const [dragState, setDragState] = useState<{
    handIdx: number;
    cardId: MedievalCardId;
    x: number;
    y: number;
    overLane: LaneId | null;
  } | null>(null);

  // Determine active math discipline (User filter overrides, else follows active Boss!)
  const resolveDiscipline = useCallback(
    (bossIdx: number): ExamDiscipline => {
      if (disciplineFilter !== 'mixed') return disciplineFilter;
      if (liveRoom) return 'mixed';
      return CAMPAIGN_BOSSES[Math.min(bossIdx, CAMPAIGN_BOSSES.length - 1)].discipline;
    },
    [disciplineFilter, liveRoom],
  );

  // Inline Parchment Mana-Schmiede state
  const [examMode, setExamMode] = useState<ExamDifficultyMode>('normal');
  const [currentTask, setCurrentTask] = useState<ExamTask>(() =>
    generateAntiRepeatExamTask(resolveDiscipline(0), undefined, Math.random, 'normal'),
  );
  const [answerFeedback, setAnswerFeedback] = useState<{
    chosenId: string;
    correct: boolean;
  } | null>(null);
  const [cooldownMs, setCooldownMs] = useState(0);

  const [attemptLog, setAttemptLog] = useState<AttemptRecord[]>([]);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);

  // Post-battle Debrief modal
  const [endTab, setEndTab] = useState<'summary' | 'debrief'>('summary');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const reportedRef = useRef(false);

  // Live 1v1 Multiplayer room sync
  const [remoteRoom, setRemoteRoom] = useState<MultiplayerRoom | null>(liveRoom);
  const seenRemoteIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!liveRoom) return;
    const unsub = subscribeMultiplayerRoom(
      liveRoom.code,
      (room) => {
        setRemoteRoom(room);
        if (room.status === 'pending_finish' && room.finishRequestedBy) {
          rejectPendingRoomFinish(room.code).catch(() => {});
        }
      },
      (action) => {
        if (action.id && seenRemoteIdsRef.current.has(action.id)) return;
        if (action.id) seenRemoteIdsRef.current.add(action.id);
        // Decode "m{0|1}:{cardId}"
        const parts = action.cardId.split(':');
        if (parts.length === 2 && parts[0].startsWith('m')) {
          const lane = parts[0] === 'm1' ? 1 : 0;
          const cid = parts[1] as MedievalCardId;
          if (MEDIEVAL_CARDS[cid]) {
            spawnRemotePvpCard(worldRef.current, cid, lane);
          }
        }
      },
    );
    return unsub;
  }, [liveRoom]);

  // Handle Boss victory -> Relic Altar (Boss 1 & 2) OR Final Campaign Victory / Defeat!
  useEffect(() => {
    if (!hud.winner || relicAltarOpen || campaignOver) return;

    if (hud.winner === 'enemy') {
      setCampaignOver('defeat');
      return;
    }

    // Player destroyed enemy fortress!
    if (liveRoom || hud.bossIndex >= CAMPAIGN_BOSSES.length - 1) {
      setBossesDefeatedCount(liveRoom ? 1 : CAMPAIGN_BOSSES.length);
      setCampaignOver('victory');
      return;
    }

    // Open Relic Altar between Boss 1->2 and Boss 2->3!
    sfx.playConvergenceChime();
    triggerHaptic('crit');
    setBossesDefeatedCount(hud.bossIndex + 1);
    setRelicChoices(pickThreeRelics(worldRef.current.relics));
    setRelicAltarOpen(true);
  }, [campaignOver, hud.bossIndex, hud.winner, liveRoom, relicAltarOpen]);

  // Report finished campaign / 1v1 match once
  useEffect(() => {
    if (!campaignOver || reportedRef.current) return;
    reportedRef.current = true;
    const won = campaignOver === 'victory';
    const solvedCount = attemptLog.filter((a) => a.solved).length;
    const missedDiagnosticTags = attemptLog.filter((a) => !a.solved).map((a) => a.diagnosticTag);
    const slain = won ? (liveRoom ? 1 : CAMPAIGN_BOSSES.length) : bossesDefeatedCount;
    const score = (won ? 500 : 120) + slain * 250 + solvedCount * 120 + Math.round(hud.playerHp);

    if (won) {
      sfx.playConvergenceChime();
      triggerHaptic('crit');
    } else {
      sfx.playSingularBuzz();
      triggerHaptic('tower');
    }

    if (remoteRoom) {
      finalizeMultiplayerRoom(remoteRoom.code, won)
        .then((finishedRoom) => {
          if (finishedRoom && finishedRoom.status === 'finished') {
            return recordVerifiedRoomScore(finishedRoom);
          }
          return undefined;
        })
        .catch(() => {});
    }

    onFinishRun({
      won,
      score,
      bossesSlain: slain,
      solvedCount,
      attemptedCount: attemptLog.length,
      maxStreak,
      missedDiagnosticTags,
    });
  }, [attemptLog, bossesDefeatedCount, campaignOver, hud.playerHp, liveRoom, maxStreak, onFinishRun, remoteRoom]);

  // 3-second cooldown ticker on wrong answer
  useEffect(() => {
    if (cooldownMs <= 0) return;
    const id = window.setInterval(() => {
      setCooldownMs((prev) => {
        if (prev <= 100) {
          setCurrentTask(
            generateAntiRepeatExamTask(
              resolveDiscipline(worldRef.current.bossIndex),
              undefined,
              Math.random,
              examMode,
            ),
          );
          setAnswerFeedback(null);
          return 0;
        }
        return prev - 100;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [cooldownMs, examMode, resolveDiscipline]);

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
      setCurrentTask(
        generateAntiRepeatExamTask(
          resolveDiscipline(worldRef.current.bossIndex),
          undefined,
          Math.random,
          nextMode,
        ),
      );
    },
    [cooldownMs, examMode, resolveDiscipline],
  );

  const handleAnswerInlineMath = useCallback(
    (opt: MathTaskOption) => {
      if (answerFeedback || cooldownMs > 0 || campaignOver || relicAltarOpen) return;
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
          setCurrentTask(
            generateAntiRepeatExamTask(
              resolveDiscipline(worldRef.current.bossIndex),
              undefined,
              Math.random,
              examMode,
            ),
          );
          setAnswerFeedback(null);
        }, 420);
      } else {
        sfx.playSingularBuzz();
        triggerHaptic('error');
        setStreak(0);
        setCooldownMs(3000);
      }
    },
    [answerFeedback, campaignOver, cooldownMs, currentTask, examMode, relicAltarOpen, resolveDiscipline],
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

      if (remoteRoom) {
        broadcastRoomAction(remoteRoom.code, {
          kind: 'card',
          cardId: `m${lane}:${cardId}`,
          cardLevel: 1,
          lane: lane === 0 ? 'left' : 'right',
          multiplier: 1,
          isSuperCrit: false,
        }).catch(() => {});
      }

      const nextCard = queue[0] ?? cardId;
      setHand((prev) => prev.map((c, idx) => (idx === handIdx ? nextCard : c)));
      setQueue((prev) => [...prev.slice(1), cardId]);
      setSelectedHandIdx(null);
    },
    [hand, queue, remoteRoom],
  );

  const handleTapCard = useCallback(
    (idx: number) => {
      if (campaignOver || relicAltarOpen) return;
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
    [campaignOver, deployCardToLane, hand, hud.mana, relicAltarOpen, selectedHandIdx],
  );

  // Pointer Drag-and-Drop from 4-card hand onto Canvas Left/Right lane!
  const handleCardPointerDown = useCallback(
    (idx: number, e: React.PointerEvent) => {
      if (campaignOver || relicAltarOpen) return;
      const cardId = hand[idx];
      const def = MEDIEVAL_CARDS[cardId];
      if (!def || hud.mana < def.cost) return;

      const startX = e.clientX;
      const startY = e.clientY;
      let dragging = false;

      const computeOverLane = (cx: number, cy: number): LaneId | null => {
        const rect = canvasBoxRef.current?.getBoundingClientRect();
        if (!rect) return null;
        if (cx >= rect.left && cx <= rect.right && cy >= rect.top && cy <= rect.bottom + 36) {
          return cx - rect.left < rect.width / 2 ? 0 : 1;
        }
        return null;
      };

      const onMove = (me: PointerEvent) => {
        const dist = Math.hypot(me.clientX - startX, me.clientY - startY);
        if (!dragging && dist > 14) {
          dragging = true;
          setSelectedHandIdx(null);
        }
        if (dragging) {
          setDragState({
            handIdx: idx,
            cardId,
            x: me.clientX,
            y: me.clientY,
            overLane: computeOverLane(me.clientX, me.clientY),
          });
        }
      };

      const onUp = (ue: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        if (dragging) {
          const dropLane = computeOverLane(ue.clientX, ue.clientY);
          setDragState(null);
          if (dropLane !== null) {
            deployCardToLane(idx, dropLane);
          }
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [campaignOver, deployCardToLane, hand, hud.mana, relicAltarOpen],
  );

  const handleCanvasSelectLane = useCallback(
    (lane: LaneId) => {
      if (selectedHandIdx === null || campaignOver || relicAltarOpen) return;
      deployCardToLane(selectedHandIdx, lane);
    },
    [campaignOver, deployCardToLane, relicAltarOpen, selectedHandIdx],
  );

  const handleChooseRelic = useCallback(
    (relicId: CampaignRelicId) => {
      sfx.playConvergenceChime();
      triggerHaptic('crit');
      advanceToNextCampaignBoss(worldRef.current, relicId);
      setRelicAltarOpen(false);
      setCurrentTask(
        generateAntiRepeatExamTask(
          resolveDiscipline(worldRef.current.bossIndex),
          undefined,
          Math.random,
          examMode,
        ),
      );
      setAnswerFeedback(null);
    },
    [examMode, resolveDiscipline],
  );

  const activeBoss = CAMPAIGN_BOSSES[Math.min(hud.bossIndex, CAMPAIGN_BOSSES.length - 1)];
  const bossPortraitUrl = CARD_IMAGE_URLS[activeBoss.portraitKey];
  const bossHpPct = Math.max(0, Math.round((hud.enemyHp / Math.max(1, hud.enemyMaxHp)) * 100));
  const manaInt = Math.floor(hud.mana);
  const solvedCount = attemptLog.filter((a) => a.solved).length;
  const missedLogs = attemptLog.filter((a) => !a.solved);
  const orderedLogs = [...missedLogs, ...attemptLog.filter((a) => a.solved)];

  return (
    <div className="iron-canvas flex h-[100dvh] w-full justify-center overflow-hidden">
      <div className="relative flex h-full w-full max-w-[440px] flex-col justify-between gap-1.5 px-2 pb-1.5 pt-1.5">
        {/* ══ ZONE 1: TOP-BAR & BOSS-HEADER (PORTRAIT, HP, LIVE INTENT) ═ */}
        <header className="iron-panel-gold flex items-center gap-2 px-2 py-1.5">
          <button
            type="button"
            onClick={onExit}
            className="btn-forged btn-iron flex h-8 w-8 shrink-0 items-center justify-center"
            aria-label="Zurück zur Arena"
          >
            <ArrowLeft className="h-4 w-4 text-[#C89B3C]" />
          </button>

          {/* Boss Portrait */}
          <div className="relative h-10 w-10 shrink-0 overflow-hidden border-2 border-[#C89B3C] bg-[#14110E]">
            <img
              src={bossPortraitUrl}
              alt={activeBoss.name}
              className="h-full w-full object-cover"
              draggable={false}
            />
            {!liveRoom && (
              <span className="absolute bottom-0 right-0 bg-[#14110E]/90 px-1 font-mono text-[8px] font-black text-[#E0B95F]">
                {hud.bossIndex + 1}/3
              </span>
            )}
          </div>

          {/* Boss Name, HP Bar & Animated Intent Countdown */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="truncate font-display text-[11px] font-extrabold text-[#F3E7D0]">
                {remoteRoom
                  ? `1v1 · ${remoteRoom.guestName || remoteRoom.hostName}`
                  : activeBoss.name}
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

            <div className="mt-0.5 flex items-center justify-between gap-1 text-[9px]">
              <span className="truncate font-mono font-bold text-[#F5B5B5]">
                Absicht: {hud.intentLabel}
              </span>
              {hud.furyActive && (
                <span className="flex shrink-0 items-center gap-0.5 bg-[#9E7526] px-1 font-display text-[8px] font-black text-[#14100B] uppercase">
                  <Flame className="h-2.5 w-2.5" /> CRIT
                </span>
              )}
            </div>

            {/* Live Intent Countdown Strip */}
            {!liveRoom && (
              <div className="mt-[2px] h-1 w-full bg-[#1C1612]">
                <div
                  className="h-full bg-[#C89B3C] transition-all duration-100"
                  style={{ width: `${Math.round(hud.intentProgress * 100)}%` }}
                />
              </div>
            )}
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
        <section ref={canvasBoxRef} className="relative min-h-0 flex-1 w-full">
          <MedievalCanvas
            worldRef={worldRef}
            slowMo={relicAltarOpen || Boolean(campaignOver)}
            highlightLanes={selectedHandIdx !== null}
            dragLane={dragState?.overLane ?? null}
            onSelectLane={handleCanvasSelectLane}
            onHudSync={setHud}
            onAudioEvent={handleAudioEvent}
          />
          {selectedHandIdx !== null && !dragState && (
            <div className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap border-2 border-[#E0B95F] bg-[#14110E]/95 px-2.5 py-0.5 font-display text-[10px] font-bold text-[#F5E7C4] shadow-[2px_2px_0_#050404]">
              {MEDIEVAL_CARDS[hand[selectedHandIdx]]?.name}: Tippe auf{' '}
              <span className="text-[#E0B95F]">LINKS</span> oder{' '}
              <span className="text-[#E0B95F]">RECHTS</span>
            </div>
          )}
        </section>

        {/* ══ ZONE 3: INLINE MANA-SCHMIEDE (PERGAMENT-TAFEL) ════════════ */}
        <section className="parchment-tablet shrink-0 space-y-1.5 px-2.5 py-2">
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
          <div className="iron-panel flex items-center gap-2 px-2 py-1">
            <span className="flex shrink-0 items-center gap-1 font-mono text-[10.5px] font-extrabold text-[#F3E7D0]">
              <Heart className="h-3.5 w-3.5 fill-[#9E1B1B] text-[#E05252]" />
              {Math.ceil(hud.playerHp)}
            </span>

            <span className="flex shrink-0 items-center gap-0.5 border border-[#4D8A62] bg-[#172C1E] px-1.5 py-0.2 font-mono text-[9.5px] font-extrabold text-[#8ED6A6]">
              <Shield className="h-2.5 w-2.5" />+{hud.playerShield} S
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

          <div className="grid grid-cols-[repeat(4,minmax(0,1fr))_48px] gap-1 pt-0.5">
            {hand.map((cardId, idx) => {
              const def = MEDIEVAL_CARDS[cardId];
              return (
                <div
                  key={`${cardId}_${idx}`}
                  onPointerDown={(e) => handleCardPointerDown(idx, e)}
                  className="min-w-0 touch-none"
                >
                  <MedievalCard
                    cardId={cardId}
                    selected={selectedHandIdx === idx || dragState?.handIdx === idx}
                    affordable={hud.mana >= def.cost}
                    fanAngle={FAN_ANGLES[idx]}
                    onClick={() => handleTapCard(idx)}
                  />
                </div>
              );
            })}
            <MedievalCard cardId={queue[0] ?? 'ritter'} compactNext />
          </div>
        </footer>

        {/* ── FLOATING DRAG GHOST CARD ────────────────────────────────── */}
        {dragState && (
          <div
            style={{
              left: dragState.x - 36,
              top: dragState.y - 54,
            }}
            className="pointer-events-none fixed z-50 w-[72px] opacity-90"
          >
            <MedievalCard cardId={dragState.cardId} selected affordable />
          </div>
        )}

        {/* ══ RELIKT-ALTAR ZWISCHEN BOSS 1->2 UND BOSS 2->3 ════════════ */}
        <AnimatePresence>
          {relicAltarOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3"
            >
              <motion.div
                initial={{ scale: 0.92, y: 14 }}
                animate={{ scale: 1, y: 0 }}
                className="iron-panel-gold w-full max-w-[380px] space-y-3 p-4"
              >
                <div className="text-center">
                  <span className="font-mono text-[10px] font-bold tracking-widest text-[#C89B3C] uppercase">
                    {activeBoss.name} bezwungen · +55 HP Rast
                  </span>
                  <h3 className="mt-0.5 font-display text-lg font-black text-[#F3E7D0] uppercase">
                    Wähle 1 Relikt
                  </h3>
                </div>

                <div className="space-y-2">
                  {relicChoices.map((rid) => {
                    const relic = RELICS[rid as RelicId];
                    return (
                      <button
                        key={rid}
                        type="button"
                        onClick={() => handleChooseRelic(rid)}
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
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ══ POST-MATCH REVIEW MODAL (BILANZ + KATEX RECHENWEGE) ═══════ */}
        <AnimatePresence>
          {campaignOver && (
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
                  campaignOver === 'victory' ? 'iron-panel-gold' : 'iron-panel-blood'
                }`}
              >
                <div className="text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center border-2 border-[#C89B3C] bg-[#14110E] text-[#E0B95F]">
                    {campaignOver === 'victory' ? (
                      <Swords className="h-6 w-6" />
                    ) : (
                      <Skull className="h-6 w-6 text-[#E05252]" />
                    )}
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-black tracking-wider text-[#F3E7D0] uppercase">
                    {campaignOver === 'victory' ? 'TRIUMPH!' : 'BURG GEFALLEN'}
                  </h2>
                  <p className="text-xs italic text-[#B5A792]">
                    {campaignOver === 'victory'
                      ? liveRoom
                        ? 'Du hast das 1v1-Duell gewonnen!'
                        : 'Alle 3 Klausur-Bosse wurden bezwungen!'
                      : `Gefallen gegen ${activeBoss.name}`}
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
                          {campaignOver === 'victory'
                            ? liveRoom
                              ? '1v1'
                              : '3/3'
                            : `${bossesDefeatedCount}/3`}
                        </div>
                        <div className="font-display text-[10px] uppercase text-[#A89A86]">
                          Bosse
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
