import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  Flame,
  GraduationCap,
  Lightbulb,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import { triggerHaptic } from '../audio/haptics';
import { sfx } from '../audio/sfx';
import {
  broadcastRoomAction,
  finalizeMultiplayerRoom,
  recordVerifiedRoomScore,
  rejectPendingRoomFinish,
  subscribeMultiplayerRoom,
  type MultiplayerRoom,
} from '../game/multiplayerService';
import {
  SNAP_CARDS,
  getCardLevel,
  type SnapProfile,
  type VaultTier,
} from '../game/snapCards';
import {
  applyOverdriveToLane,
  applyRemoteEnemyAction,
  canPlayCardOnLane,
  createLaneMatch,
  playPlayerCardOnLane,
  resolveCombatRound,
  resolveMathChallenge,
  selectMathTier,
  type LaneCombatEvent,
  type LaneIndex,
  type LaneMatchState,
} from '../game/snapEngine';
import {
  createSeededRng,
  generateTieredExamTask,
  type MathTask,
  type MathTaskOption,
  type TaskTier,
  type TaskTopic,
} from '../math/taskGenerator';
import { RewardCapsuleSvg } from './icons/GameIcons';
import { KaTeXMath } from './KaTeXMath';
import { SnapCard } from './SnapCard';

export interface SnapMatchResult {
  won: boolean;
  draw: boolean;
  locationsWon: number;
  goldEarned: number;
  trophiesDelta: number;
  xpEarned: number;
  mathSolved: number;
  mathTotal: number;
  cardsPlayed: number;
  maxStreak: number;
  vaultReward?: VaultTier;
  topicOutcomes: { topic: TaskTopic; solved: boolean }[];
  missedDiagnosticTags: string[];
}

interface SnapBattleProps {
  profile: SnapProfile;
  liveRoom?: MultiplayerRoom | null;
  seedCode?: string | null;
  audioOn: boolean;
  onToggleAudio: () => void;
  onFinish: (result: SnapMatchResult) => void;
  onExit: () => void;
  onPlayAgain: () => void;
}

const LANE_INDICES: LaneIndex[] = [0, 1, 2];

export const SnapBattle: React.FC<SnapBattleProps> = ({
  profile,
  liveRoom = null,
  seedCode = null,
  audioOn,
  onToggleAudio,
  onFinish,
  onExit,
  onPlayAgain,
}) => {
  const rngRef = useRef<() => number>(
    seedCode
      ? createSeededRng(seedCode.trim().toUpperCase())
      : liveRoom
        ? createSeededRng(`LANES_${liveRoom.code}`)
        : Math.random,
  );

  const [match, setMatch] = useState<LaneMatchState>(() =>
    createLaneMatch(profile.activeDeck, rngRef.current),
  );
  const [selectedHandIdx, setSelectedHandIdx] = useState<number | null>(null);
  const [overdriveMode, setOverdriveMode] = useState(false);

  // Math challenge UI state
  const [currentTask, setCurrentTask] = useState<MathTask | null>(null);
  const [taskFeedback, setTaskFeedback] = useState<{
    correct: boolean;
    chosenId: string;
    energyGained: number;
    overdriveGained: number;
    diagnosticTag: string;
  } | null>(null);

  // Combat animation state (Left -> Center -> Right)
  const [resolvingLane, setResolvingLane] = useState<LaneIndex | null>(null);
  const [laneCallouts, setLaneCallouts] = useState<Partial<Record<LaneIndex, string>>>({});
  const [towerHitSide, setTowerHitSide] = useState<'player' | 'enemy' | null>(null);

  // Post-match Klausur-Debrief state
  const [endTab, setEndTab] = useState<'summary' | 'debrief'>('summary');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [finalResult, setFinalResult] = useState<SnapMatchResult | null>(null);
  const finishReportedRef = useRef(false);

  // Live 1v1 Multiplayer room sync
  const [remoteRoom, setRemoteRoom] = useState<MultiplayerRoom | null>(liveRoom);
  const appliedRemoteActionsRef = useRef<Set<string>>(new Set());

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
        if (action.id && appliedRemoteActionsRef.current.has(action.id)) return;
        if (action.id) appliedRemoteActionsRef.current.add(action.id);

        // Parse lane-encoded action: "l{0|1|2}:{cardId}:{0|1}"
        const parts = action.cardId.split(':');
        if (parts.length >= 2 && parts[0].startsWith('l')) {
          const parsedLane = Number(parts[0].slice(1));
          const cardId = parts[1];
          const odFlag = parts[2] === '1';
          if (parsedLane === 0 || parsedLane === 1 || parsedLane === 2) {
            setMatch((prev) =>
              applyRemoteEnemyAction(prev, cardId, parsedLane, action.cardLevel || 1, odFlag),
            );
          }
        }
      },
    );
    return unsub;
  }, [liveRoom]);

  // Report match finish once
  useEffect(() => {
    if (match.phase !== 'finished' || finishReportedRef.current) return;
    finishReportedRef.current = true;

    const won = match.winner === 'player';
    const draw = match.winner === null;
    const goldEarned = won ? 55 + match.mathSolvedTotal * 6 : 20 + match.mathSolvedTotal * 4;
    const trophiesDelta = won ? 28 : -10;
    const xpEarned = won ? 65 : 30;
    const vaultReward: VaultTier | undefined = won
      ? match.mathSolvedTotal >= 4
        ? 'gold'
        : 'silver'
      : undefined;

    const topicOutcomes = match.mathLog.map((m) => ({
      topic: m.topic,
      solved: m.solved,
    }));
    const missedDiagnosticTags = match.mathLog
      .filter((m) => !m.solved)
      .map((m) => m.diagnosticTag);

    const result: SnapMatchResult = {
      won,
      draw,
      locationsWon: won ? 3 : 0,
      goldEarned,
      trophiesDelta,
      xpEarned,
      mathSolved: match.mathSolvedTotal,
      mathTotal: match.mathAttemptedTotal,
      cardsPlayed: match.cardsPlayedCount,
      maxStreak: match.maxStreak,
      vaultReward,
      topicOutcomes,
      missedDiagnosticTags,
    };

    setFinalResult(result);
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

    onFinish(result);
  }, [match, onFinish, remoteRoom]);

  // ── PHASE 1: SELECT MATH TIER ──────────────────────────────────────────
  const handleSelectTier = useCallback((tier: TaskTier) => {
    sfx.playCardSnap();
    triggerHaptic('tap');
    // Pick a preferred weakness tag occasionally on exam tasks for real learning value
    const weaknessKeys = Object.keys(profile.weaknessLog || {});
    const preferredTag =
      tier === 'exam' && weaknessKeys.length > 0 && rngRef.current() < 0.45
        ? weaknessKeys[Math.floor(rngRef.current() * weaknessKeys.length)]
        : undefined;
    const task = generateTieredExamTask(tier, preferredTag, rngRef.current);
    setCurrentTask(task);
    setTaskFeedback(null);
    setMatch((prev) => selectMathTier(prev, tier));
  }, [profile.weaknessLog]);

  // ── PHASE 2: ANSWER MATH TASK (NO TIMER STRESS!) ───────────────────────
  const handleAnswerOption = useCallback(
    (opt: MathTaskOption) => {
      if (!currentTask || taskFeedback) return;
      const correct = opt.isCorrect;
      const tier = match.selectedTier ?? currentTask.tier ?? 'concept';
      const energyGained = correct ? (tier === 'exam' ? 4 : 2) : 1;
      const overdriveGained = correct && tier === 'exam' ? 1 : 0;

      if (correct) {
        sfx.playConvergenceChime();
        triggerHaptic('crit');
      } else {
        sfx.playSingularBuzz();
        triggerHaptic('error');
      }

      setTaskFeedback({
        correct,
        chosenId: opt.id,
        energyGained,
        overdriveGained,
        diagnosticTag: currentTask.diagnosticTag ?? currentTask.topicBadge,
      });

      // Auto-advance smoothly if correct; if wrong, let player read the explanation and tap "Weiter"
      if (correct) {
        window.setTimeout(() => {
          setMatch((prev) => resolveMathChallenge(prev, currentTask, true));
          setCurrentTask(null);
          setTaskFeedback(null);
        }, 850);
      }
    },
    [currentTask, match.selectedTier, taskFeedback],
  );

  const handleContinueAfterWrongMath = useCallback(() => {
    if (!currentTask) return;
    sfx.playCardSnap();
    setMatch((prev) => resolveMathChallenge(prev, currentTask, false));
    setCurrentTask(null);
    setTaskFeedback(null);
  }, [currentTask]);

  // ── PHASE 3: PLAY CARDS & OVERDRIVE ONTO 3 LANES ───────────────────────
  const handleSelectHandCard = useCallback(
    (idx: number) => {
      if (match.phase !== 'play' || resolvingLane !== null) return;
      const cardId = match.playerHand[idx];
      const def = SNAP_CARDS[cardId];
      if (!def || def.cost > match.energy) {
        sfx.playSingularBuzz();
        return;
      }
      sfx.playCardSnap();
      triggerHaptic('tap');
      setOverdriveMode(false);
      setSelectedHandIdx((prev) => (prev === idx ? null : idx));
    },
    [match.energy, match.phase, match.playerHand, resolvingLane],
  );

  const handleToggleOverdriveMode = useCallback(() => {
    if (match.phase !== 'play' || match.overdriveTokens <= 0 || resolvingLane !== null) return;
    sfx.playCardSnap();
    triggerHaptic('tap');
    setSelectedHandIdx(null);
    setOverdriveMode((prev) => !prev);
  }, [match.overdriveTokens, match.phase, resolvingLane]);

  const handleTapLane = useCallback(
    (laneIdx: LaneIndex) => {
      if (match.phase !== 'play' || resolvingLane !== null) return;

      // Mode A: Overdrive buff on friendly unit
      if (overdriveMode) {
        const unit = match.lanes[laneIdx].playerUnit;
        if (!unit || unit.overdriven) return;
        sfx.playMatrixLock();
        triggerHaptic('crit');
        setMatch((prev) => applyOverdriveToLane(prev, laneIdx));
        setOverdriveMode(false);

        if (remoteRoom) {
          broadcastRoomAction(remoteRoom.code, {
            kind: 'card',
            cardId: `l${laneIdx}:${unit.cardId}:1`,
            cardLevel: unit.level,
            lane: laneIdx === 0 ? 'left' : 'right',
            multiplier: 1,
            isSuperCrit: true,
          }).catch(() => {});
        }
        return;
      }

      // Mode B: Play selected card onto lane
      if (selectedHandIdx === null) return;
      const cardId = match.playerHand[selectedHandIdx];
      if (!cardId || !canPlayCardOnLane(match, cardId, laneIdx)) {
        sfx.playSingularBuzz();
        return;
      }

      const level = getCardLevel(profile, cardId);
      sfx.playMatrixLock();
      triggerHaptic('tap');

      setMatch((prev) => playPlayerCardOnLane(prev, selectedHandIdx, laneIdx, level));
      setSelectedHandIdx(null);

      if (remoteRoom) {
        broadcastRoomAction(remoteRoom.code, {
          kind: 'card',
          cardId: `l${laneIdx}:${cardId}:0`,
          cardLevel: level,
          lane: laneIdx === 0 ? 'left' : 'right',
          multiplier: 1,
          isSuperCrit: false,
        }).catch(() => {});
      }
    },
    [match, overdriveMode, profile, remoteRoom, resolvingLane, selectedHandIdx],
  );

  // ── PHASE 4: SEQUENTIAL LANE COMBAT RESOLUTION (LINKS -> MITTE -> RECHTS) ─
  const handleStartCombat = useCallback(() => {
    if (match.phase !== 'play' || resolvingLane !== null) return;
    setSelectedHandIdx(null);
    setOverdriveMode(false);

    const nextState = resolveCombatRound(match, {
      isLivePvp: Boolean(remoteRoom),
      aiLevel: Math.max(1, Math.min(3, Math.floor(profile.level / 2) + 1)),
      rng: rngRef.current,
    });
    const events = nextState.lastCombatEvents;

    if (events.length === 0) {
      sfx.playCardSnap();
      setMatch(nextState);
      return;
    }

    // Group events by lane in strict Links (0) -> Mitte (1) -> Rechts (2) order
    const activeLanes = LANE_INDICES.filter((l) =>
      events.some((ev) => ev.lane === l),
    );

    const stepDelayMs = 460;
    activeLanes.forEach((laneIdx, stepIdx) => {
      window.setTimeout(() => {
        setResolvingLane(laneIdx);
        const laneEvs = events.filter((ev) => ev.lane === laneIdx);
        const primary = laneEvs[laneEvs.length - 1] ?? laneEvs[0];
        const summary = laneEvs
          .map((e: LaneCombatEvent) => {
            if (e.kind === 'tower_hit') return `-${e.amount} Turm`;
            if (e.kind === 'breakthrough') return `Durchbruch -${e.amount}`;
            if (e.kind === 'shield_break') return 'Schild blockt!';
            if (e.kind === 'unit_destroyed') return 'K.O.!';
            return `-${e.amount} DMG`;
          })
          .slice(0, 2)
          .join(' · ');

        setLaneCallouts((prev) => ({ ...prev, [laneIdx]: summary }));

        if (laneEvs.some((e) => e.kind === 'tower_hit' || e.kind === 'breakthrough')) {
          sfx.playCritImpact();
          triggerHaptic('tower');
          setTowerHitSide(primary.actor === 'player' ? 'enemy' : 'player');
          window.setTimeout(() => setTowerHitSide(null), 320);
        } else if (laneEvs.some((e) => e.kind === 'shield_break')) {
          sfx.playMatrixLock();
          triggerHaptic('tap');
        } else {
          sfx.playCritImpact();
          triggerHaptic('crit');
        }
      }, stepIdx * stepDelayMs);
    });

    window.setTimeout(() => {
      setResolvingLane(null);
      setLaneCallouts({});
      setMatch(nextState);
    }, activeLanes.length * stepDelayMs + 340);
  }, [match, remoteRoom, resolvingLane]);

  const selectedCardDef = useMemo(() => {
    if (selectedHandIdx === null) return null;
    const id = match.playerHand[selectedHandIdx];
    return id ? SNAP_CARDS[id] : null;
  }, [match.playerHand, selectedHandIdx]);

  const enemyHpPct = Math.max(0, Math.round((match.enemyTowerHp / match.maxTowerHp) * 100));
  const playerHpPct = Math.max(0, Math.round((match.playerTowerHp / match.maxTowerHp) * 100));

  return (
    <div className="app-canvas flex h-[100dvh] w-full justify-center overflow-hidden">
      <div className="relative flex h-full w-full max-w-[440px] flex-col justify-between px-2.5 pb-2 pt-2">
        {/* ── TOP HUD + ENEMY BASE TOWER (20 HP) ───────────────────────── */}
        <header className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onExit}
              className="btn-3d btn-3d-white flex h-9 w-9 items-center justify-center rounded-xl"
              aria-label="Zurück zum Menü"
            >
              <ArrowLeft className="h-4 w-4 text-[#334155]" />
            </button>

            <div className="flex items-center gap-1.5">
              <span className="rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1 font-display text-xs font-extrabold text-[#0F172A] shadow-xs">
                Runde {match.round}
              </span>
              {remoteRoom && (
                <span className="rounded-xl bg-[#DCFCE7] px-2 py-1 font-mono text-[10px] font-extrabold text-[#15803D]">
                  LIVE · {remoteRoom.code}
                </span>
              )}
              {match.mathStreak >= 2 && (
                <span className="flex items-center gap-0.5 rounded-xl bg-[#FEF3C7] px-2 py-1 font-display text-[11px] font-extrabold text-[#B45309]">
                  <Flame className="h-3.5 w-3.5 fill-current" />
                  {match.mathStreak}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleAudio}
              className="btn-3d btn-3d-white flex h-9 w-9 items-center justify-center rounded-xl"
              aria-label="Ton umschalten"
            >
              {audioOn ? (
                <Volume2 className="h-4 w-4 text-[#1CB0F6]" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#94A3B8]" />
              )}
            </button>
          </div>

          {/* Enemy Base Tower HP Bar */}
          <motion.div
            animate={towerHitSide === 'enemy' ? { x: [-5, 5, -3, 3, 0] } : { x: 0 }}
            transition={{ duration: 0.28 }}
            className="app-surface flex items-center gap-2.5 rounded-2xl border-2 border-[#FECACA] bg-gradient-to-r from-[#FFF1F2] to-white px-3 py-1.5"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#EF4444] text-white shadow-xs">
              <Shield className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between text-[11px] font-extrabold">
                <span className="font-display text-[#991B1B]">
                  {remoteRoom ? remoteRoom.guestName || remoteRoom.hostName || 'Gegner-Turm' : 'Gegner-Turm'}
                </span>
                <span className="font-mono text-[#DC2626]">
                  {match.enemyTowerHp} / {match.maxTowerHp} HP
                </span>
              </div>
              <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-[#FEE2E2]">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[#EF4444] to-[#F97316]"
                  animate={{ width: `${enemyHpPct}%` }}
                  transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                />
              </div>
            </div>
          </motion.div>
        </header>

        {/* ── CENTER: 3-LANE CLASH BATTLEFIELD (LINKS | MITTE | RECHTS) ── */}
        <main className="my-1.5 grid flex-1 grid-cols-3 gap-1.5">
          {match.lanes.map((lane) => {
            const laneIdx = lane.index;
            const isResolving = resolvingLane === laneIdx;
            const selectedCardId = selectedHandIdx !== null ? match.playerHand[selectedHandIdx] : null;
            const canDropCard =
              match.phase === 'play' &&
              selectedCardId !== null &&
              canPlayCardOnLane(match, selectedCardId, laneIdx);
            const canOverdrive =
              match.phase === 'play' &&
              overdriveMode &&
              lane.playerUnit !== null &&
              !lane.playerUnit.overdriven;
            const callout = laneCallouts[laneIdx];

            return (
              <div
                key={laneIdx}
                onClick={() => handleTapLane(laneIdx)}
                className={`relative flex flex-col justify-between rounded-2xl border-2 px-1.5 py-2 transition-all ${
                  isResolving
                    ? 'border-[#F59E0B] bg-[#FFFBEB] shadow-md ring-2 ring-[#FCD34D]'
                    : canDropCard
                      ? 'cursor-pointer border-[#1CB0F6] bg-[#F0F9FF] ring-2 ring-[#7DD3FC]'
                      : canOverdrive
                        ? 'cursor-pointer border-[#A855F7] bg-[#FAF5FF] ring-2 ring-[#D8B4FE]'
                        : 'border-[#DCE5F2] bg-white/85'
                }`}
              >
                {/* Lane Label */}
                <div className="text-center">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase tracking-wider ${
                      isResolving
                        ? 'bg-[#F59E0B] text-white'
                        : 'bg-[#F1F5F9] text-[#64748B]'
                    }`}
                  >
                    {lane.name}
                  </span>
                </div>

                {/* Enemy Unit Slot */}
                <div className="mt-1 flex min-h-[80px] items-center justify-center">
                  <AnimatePresence mode="popLayout">
                    {lane.enemyUnit ? (
                      <SnapCard
                        key={lane.enemyUnit.instanceId}
                        cardId={lane.enemyUnit.cardId}
                        unit={lane.enemyUnit}
                        size="lane"
                        owner="enemy"
                        isAttacking={isResolving}
                      />
                    ) : (
                      <div className="flex h-[74px] w-full items-center justify-center rounded-2xl border-2 border-dashed border-[#F1D5D5] bg-[#FFF7F7]/60 font-mono text-[9px] font-bold text-[#CBD5E1]">
                        FREI
                      </div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Center Clash Line / Callout */}
                <div className="relative my-1 flex h-6 items-center justify-center">
                  <div className="h-[1.5px] w-full bg-[#E2E8F0]" />
                  <AnimatePresence mode="wait">
                    {callout ? (
                      <motion.span
                        key={callout}
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.7, opacity: 0 }}
                        className="absolute rounded-full bg-[#0F172A] px-2 py-0.5 font-display text-[9px] font-extrabold text-white shadow"
                      >
                        {callout}
                      </motion.span>
                    ) : (
                      <span className="absolute flex h-5 w-5 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#94A3B8]">
                        <Swords className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </AnimatePresence>
                </div>

                {/* Player Unit Slot */}
                <div className="flex min-h-[80px] items-center justify-center">
                  <AnimatePresence mode="popLayout">
                    {lane.playerUnit ? (
                      <SnapCard
                        key={lane.playerUnit.instanceId}
                        cardId={lane.playerUnit.cardId}
                        unit={lane.playerUnit}
                        size="lane"
                        owner="player"
                        highlightOverdrive={canOverdrive}
                        isAttacking={isResolving}
                      />
                    ) : (
                      <div
                        className={`flex h-[74px] w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed font-display text-[10px] font-extrabold transition ${
                          canDropCard
                            ? 'border-[#1CB0F6] bg-[#E0F2FE]/80 text-[#0284C7]'
                            : 'border-[#DCE5F2] bg-[#F8FAFC] text-[#CBD5E1]'
                        }`}
                      >
                        {canDropCard ? 'HIER SPIELEN' : 'DEIN SLOT'}
                      </div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </main>

        {/* ── PLAYER BASE TOWER (20 HP) ────────────────────────────────── */}
        <motion.div
          animate={towerHitSide === 'player' ? { x: [-5, 5, -3, 3, 0] } : { x: 0 }}
          transition={{ duration: 0.28 }}
          className="app-surface mb-1.5 flex items-center gap-2.5 rounded-2xl border-2 border-[#BAE6FD] bg-gradient-to-r from-[#F0F9FF] to-white px-3 py-1.5"
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#1CB0F6] text-white shadow-xs">
            <Shield className="h-4 w-4" />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between text-[11px] font-extrabold">
              <span className="font-display text-[#0369A1]">Dein Basis-Turm</span>
              <span className="font-mono text-[#0284C7]">
                {match.playerTowerHp} / {match.maxTowerHp} HP
              </span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-[#E0F2FE]">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-[#1CB0F6] to-[#58CC02]"
                animate={{ width: `${playerHpPct}%` }}
                transition={{ type: 'spring', stiffness: 280, damping: 24 }}
              />
            </div>
          </div>
        </motion.div>

        {/* ── BOTTOM TACTICAL DOCK (CHOOSE TIER / MATH / PLAY HAND) ────── */}
        <section className="app-surface rounded-3xl p-2.5">
          {/* PHASE 1: CHOOSE MATH TIER */}
          {match.phase === 'choose_tier' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="font-display text-xs font-extrabold text-[#0F172A]">
                  Runde {match.round} · Mathe-Aufladung (ohne Zeitdruck)
                </span>
                <span className="font-mono text-[10px] font-bold text-[#64748B]">
                  Energie: {match.energy}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectTier('concept')}
                  className="btn-3d btn-3d-blue flex flex-col items-start rounded-2xl p-3 text-left"
                >
                  <div className="flex w-full items-center justify-between">
                    <Lightbulb className="h-4 w-4 text-white" />
                    <span className="rounded-full bg-white/25 px-2 py-0.5 font-mono text-[10px] font-extrabold text-white">
                      +2 Energie
                    </span>
                  </div>
                  <div className="mt-1.5 font-display text-sm font-extrabold text-white">
                    Konzept-Check
                  </div>
                  <div className="text-[10.5px] font-semibold text-white/90">
                    Intuition & Voraussetzungen
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectTier('exam')}
                  className="btn-3d btn-3d-violet flex flex-col items-start rounded-2xl p-3 text-left"
                >
                  <div className="flex w-full items-center justify-between">
                    <GraduationCap className="h-4 w-4 text-white" />
                    <span className="rounded-full bg-white/25 px-2 py-0.5 font-mono text-[10px] font-extrabold text-white">
                      +4 E · +1 OD
                    </span>
                  </div>
                  <div className="mt-1.5 font-display text-sm font-extrabold text-white">
                    Klausur-Aufgabe
                  </div>
                  <div className="text-[10.5px] font-semibold text-white/90">
                    Rechnen + Overdrive-Token
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* PHASE 2: CALM KATEX MATH CHALLENGE */}
          {match.phase === 'math' && currentTask && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-extrabold uppercase text-white ${
                    currentTask.tier === 'exam' ? 'bg-[#9333EA]' : 'bg-[#1CB0F6]'
                  }`}
                >
                  {currentTask.tier === 'exam' ? 'Klausur · +4E +1OD' : 'Konzept · +2E'}
                </span>
                <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-[#475569]">
                  {currentTask.diagnosticTag ?? currentTask.topicBadge}
                </span>
              </div>

              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-center">
                <p className="font-display text-xs font-extrabold text-[#0F172A]">
                  {currentTask.prompt}
                </p>
                <div className="mt-1 overflow-x-auto text-sm text-[#0F172A]">
                  <KaTeXMath latex={currentTask.formulaLatex} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {currentTask.options.map((opt) => {
                  const isChosen = taskFeedback?.chosenId === opt.id;
                  let btnCls = 'btn-3d-white text-[#0F172A]';
                  if (taskFeedback) {
                    if (opt.isCorrect) btnCls = 'btn-3d-green text-white';
                    else if (isChosen) btnCls = 'btn-3d-red text-white';
                  }
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(taskFeedback)}
                      onClick={() => handleAnswerOption(opt)}
                      className={`btn-3d ${btnCls} flex min-h-[44px] items-center justify-center rounded-xl px-2 py-1.5 text-xs font-extrabold`}
                    >
                      <KaTeXMath latex={opt.latex} />
                    </button>
                  );
                })}
              </div>

              {taskFeedback && (
                <div
                  className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2 text-xs font-bold ${
                    taskFeedback.correct
                      ? 'bg-[#DCFCE7] text-[#15803D]'
                      : 'bg-[#FEE2E2] text-[#B91C1C]'
                  }`}
                >
                  <div className="flex-1">
                    {taskFeedback.correct ? (
                      <span>
                        Richtig! +{taskFeedback.energyGained} Energie
                        {taskFeedback.overdriveGained > 0 ? ' + 1 Overdrive!' : ''}
                      </span>
                    ) : (
                      <span>
                        +1 Basis-Energie · {currentTask.explanationText}
                      </span>
                    )}
                  </div>
                  {!taskFeedback.correct && (
                    <button
                      type="button"
                      onClick={handleContinueAfterWrongMath}
                      className="btn-3d btn-3d-blue shrink-0 rounded-xl px-3 py-1.5 font-display text-[11px] font-extrabold"
                    >
                      Weiter
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* PHASE 3: TACTICAL CARD PHASE (ENERGY, OVERDRIVE, 4-CARD HAND, FIGHT!) */}
          {match.phase === 'play' && (
            <div className="space-y-2">
              {/* Control Bar */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="flex items-center gap-1 rounded-xl bg-[#FAF5FF] border border-[#E9D5FF] px-2.5 py-1 font-display text-xs font-extrabold text-[#7E22CE]">
                    <Zap className="h-3.5 w-3.5 fill-current" />
                    {match.energy}
                  </span>

                  <button
                    type="button"
                    disabled={match.overdriveTokens <= 0 || resolvingLane !== null}
                    onClick={handleToggleOverdriveMode}
                    className={`flex items-center gap-1 rounded-xl border-2 px-2.5 py-1 font-display text-[11px] font-extrabold transition ${
                      overdriveMode
                        ? 'border-[#9333EA] bg-[#9333EA] text-white shadow-sm'
                        : match.overdriveTokens > 0
                          ? 'border-[#D8B4FE] bg-[#FAF5FF] text-[#7E22CE]'
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#94A3B8] opacity-60'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Overdrive ×{match.overdriveTokens}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={resolvingLane !== null}
                  onClick={handleStartCombat}
                  className="btn-3d btn-3d-green flex items-center gap-1.5 rounded-xl px-4 py-1.5 font-display text-xs font-extrabold disabled:opacity-60"
                >
                  <Swords className="h-3.5 w-3.5" />
                  {resolvingLane !== null ? 'Kampf läuft...' : 'Kämpfen!'}
                </button>
              </div>

              {/* Contextual Tactical Hint */}
              {(selectedCardDef || overdriveMode) && (
                <div className="rounded-xl bg-[#F0F9FF] border border-[#BAE6FD] px-2.5 py-1 text-[10.5px] font-semibold text-[#0369A1]">
                  {overdriveMode ? (
                    <span>
                      <strong>Overdrive aktiv:</strong> Tippe auf eine eigene Einheit (+2 ATK, Schild & Durchbruch).
                    </span>
                  ) : selectedCardDef ? (
                    <span>
                      <strong>{selectedCardDef.name}:</strong> {selectedCardDef.abilityText}
                    </span>
                  ) : null}
                </div>
              )}

              {/* 4-Card Hand */}
              <div className="grid grid-cols-4 gap-1.5">
                {match.playerHand.map((cardId, idx) => {
                  const def = SNAP_CARDS[cardId];
                  const affordable = def ? def.cost <= match.energy : false;
                  return (
                    <SnapCard
                      key={`${cardId}_${idx}`}
                      cardId={cardId}
                      level={getCardLevel(profile, cardId)}
                      size="hand"
                      selected={selectedHandIdx === idx}
                      disabled={!affordable || resolvingLane !== null}
                      onClick={() => handleSelectHandCard(idx)}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* ── POST-MATCH MODAL WITH KLAUSUR-DEBRIEF (RECHENWEGE) ───────── */}
        <AnimatePresence>
          {match.phase === 'finished' && finalResult && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-3 backdrop-blur-xs"
            >
              <motion.div
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                className="app-surface flex max-h-[88dvh] w-full max-w-[390px] flex-col overflow-hidden rounded-3xl p-4"
              >
                {/* Header */}
                <div className="text-center">
                  <div
                    className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow ${
                      finalResult.won ? 'bg-[#58CC02]' : 'bg-[#EF4444]'
                    }`}
                  >
                    <Trophy className="h-6 w-6" />
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-extrabold text-[#0F172A]">
                    {finalResult.won ? 'SIEG!' : 'NIEDERLAGE'}
                  </h2>
                  <p className="text-xs font-semibold text-[#64748B]">
                    Turm-HP: Du {match.playerTowerHp} vs. Gegner {match.enemyTowerHp}
                  </p>
                </div>

                {/* Modal Tab Switch: Ergebnis | Rechenwege */}
                <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F1F5F9] p-1">
                  <button
                    type="button"
                    onClick={() => setEndTab('summary')}
                    className={`rounded-xl py-1.5 font-display text-xs font-extrabold transition ${
                      endTab === 'summary'
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#64748B]'
                    }`}
                  >
                    Ergebnis
                  </button>
                  <button
                    type="button"
                    onClick={() => setEndTab('debrief')}
                    className={`flex items-center justify-center gap-1 rounded-xl py-1.5 font-display text-xs font-extrabold transition ${
                      endTab === 'debrief'
                        ? 'bg-white text-[#7E22CE] shadow-xs'
                        : 'text-[#64748B]'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Rechenwege ({match.mathLog.length})
                  </button>
                </div>

                {/* Tab Content */}
                <div className="mt-3 flex-1 overflow-y-auto pr-0.5">
                  {endTab === 'summary' ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFBEB] p-2.5">
                          <Coins className="mx-auto h-4 w-4 text-[#D97706]" />
                          <div className="mt-1 font-display text-sm font-extrabold text-[#0F172A]">
                            +{finalResult.goldEarned}
                          </div>
                          <div className="text-[10px] font-bold text-[#64748B]">Gold</div>
                        </div>
                        <div className="rounded-2xl border border-[#E2E8F0] bg-[#F0F9FF] p-2.5">
                          <Trophy className="mx-auto h-4 w-4 text-[#0284C7]" />
                          <div className="mt-1 font-display text-sm font-extrabold text-[#0F172A]">
                            {finalResult.trophiesDelta > 0
                              ? `+${finalResult.trophiesDelta}`
                              : finalResult.trophiesDelta}
                          </div>
                          <div className="text-[10px] font-bold text-[#64748B]">Trophäen</div>
                        </div>
                        <div className="rounded-2xl border border-[#E2E8F0] bg-[#F0FDF4] p-2.5">
                          <CheckCircle2 className="mx-auto h-4 w-4 text-[#16A34A]" />
                          <div className="mt-1 font-display text-sm font-extrabold text-[#0F172A]">
                            {finalResult.mathSolved}/{finalResult.mathTotal}
                          </div>
                          <div className="text-[10px] font-bold text-[#64748B]">Mathe</div>
                        </div>
                      </div>

                      {finalResult.vaultReward && (
                        <div className="flex items-center justify-center gap-3 rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-2.5">
                          <RewardCapsuleSvg tier={finalResult.vaultReward} className="h-10 w-10" />
                          <div className="text-left">
                            <div className="font-display text-xs font-extrabold text-[#92400E]">
                              Neue Duell-Kapsel erhalten!
                            </div>
                            <div className="text-[10.5px] font-semibold text-[#B45309]">
                              Öffne sie im Hauptmenü für Gold & Karten.
                            </div>
                          </div>
                        </div>
                      )}

                      {finalResult.missedDiagnosticTags.length > 0 && (
                        <div className="rounded-2xl border border-[#FECACA] bg-[#FFF1F2] p-2.5 text-left">
                          <div className="font-display text-xs font-extrabold text-[#991B1B]">
                            Schwachstellen erkannt
                          </div>
                          <p className="mt-0.5 text-[11px] font-semibold text-[#B91C1C]">
                            Gespeichert für den Drill im „Lernen“-Tab:{' '}
                            {Array.from(new Set(finalResult.missedDiagnosticTags)).join(', ')}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {match.mathLog.length === 0 ? (
                        <p className="py-4 text-center text-xs font-semibold text-[#64748B]">
                          Keine Aufgaben in diesem Match protokolliert.
                        </p>
                      ) : (
                        match.mathLog.map((entry) => {
                          const isOpen = expandedLogId === entry.id;
                          return (
                            <div
                              key={entry.id}
                              className={`rounded-2xl border p-2.5 ${
                                entry.solved
                                  ? 'border-[#BBF7D0] bg-[#F0FDF4]'
                                  : 'border-[#FECACA] bg-[#FFF1F2]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedLogId((prev) => (prev === entry.id ? null : entry.id))
                                }
                                className="flex w-full items-center justify-between gap-2 text-left"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {entry.solved ? (
                                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
                                  ) : (
                                    <XCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                                  )}
                                  <div className="truncate">
                                    <div className="truncate font-display text-xs font-extrabold text-[#0F172A]">
                                      R{entry.round} · {entry.diagnosticTag}
                                    </div>
                                    <div className="truncate text-[10.5px] font-semibold text-[#475569]">
                                      {entry.prompt}
                                    </div>
                                  </div>
                                </div>
                                {isOpen ? (
                                  <ChevronUp className="h-4 w-4 shrink-0 text-[#64748B]" />
                                ) : (
                                  <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B]" />
                                )}
                              </button>

                              {isOpen && (
                                <div className="mt-2 space-y-1.5 border-t border-black/10 pt-2">
                                  <div className="overflow-x-auto rounded-xl bg-white px-2.5 py-1.5 text-center text-xs">
                                    <KaTeXMath latex={entry.formulaLatex} />
                                  </div>
                                  <div className="space-y-1">
                                    {entry.solutionSteps.map((step, i) => (
                                      <div
                                        key={i}
                                        className="overflow-x-auto rounded-lg bg-white/80 px-2 py-1 text-[11px] text-[#0F172A]"
                                      >
                                        <span className="mr-1.5 font-mono text-[10px] font-extrabold text-[#7E22CE]">
                                          {i + 1}.
                                        </span>
                                        <KaTeXMath latex={step} />
                                      </div>
                                    ))}
                                  </div>
                                  <p className="text-[10.5px] font-semibold text-[#475569]">
                                    {entry.explanationText}
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onExit}
                    className="btn-3d btn-3d-white rounded-2xl py-2.5 font-display text-xs font-extrabold text-[#334155]"
                  >
                    Menü
                  </button>
                  <button
                    type="button"
                    onClick={onPlayAgain}
                    className="btn-3d btn-3d-green flex items-center justify-center gap-1.5 rounded-2xl py-2.5 font-display text-xs font-extrabold"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Nochmal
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
