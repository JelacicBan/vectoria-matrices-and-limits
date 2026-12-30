import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  Coins,
  Flame,
  RotateCcw,
  Sparkles,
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
  applyEnemyCardToLocation,
  createSnapMatch,
  endSnapTurn,
  evaluateLocationScores,
  playPlayerCardToLocation,
  resolveMathTurn,
  toggleDoubleStakes,
  type SnapMatchState,
} from '../game/snapEngine';
import {
  createSeededRng,
  generateTaskForCard,
  type MathTask,
  type MathTaskOption,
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

const LOCATION_ACCENT: Record<string, { border: string; pill: string; bg: string }> = {
  blue: { border: 'border-[#7DD3FC]', pill: 'bg-[#E0F2FE] text-[#0369A1]', bg: 'bg-[#F0F9FF]' },
  amber: { border: 'border-[#FCD34D]', pill: 'bg-[#FEF3C7] text-[#B45309]', bg: 'bg-[#FFFBEB]' },
  violet: { border: 'border-[#D8B4FE]', pill: 'bg-[#F3E8FF] text-[#7E22CE]', bg: 'bg-[#FAF5FF]' },
  emerald: { border: 'border-[#86EFAC]', pill: 'bg-[#DCFCE7] text-[#15803D]', bg: 'bg-[#F0FDF4]' },
};

const TOPIC_CARD_MAP: Record<TaskTopic, string> = {
  determinanten: 'det_strike',
  matrizen: 'matrix_knight',
  vektorraeume: 'gram_guard',
  eigenwerte: 'eigen_dragon',
  ableitungen: 'tangent_mage',
  extrema: 'lhopital_bolt',
  folgen: 'limit_archer',
  reihen: 'geo_barrage',
  stetigkeit: 'eps_barrier',
};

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
        ? createSeededRng(`SNAP_${liveRoom.code}`)
        : Math.random,
  );

  const [match, setMatch] = useState<SnapMatchState>(() =>
    createSnapMatch(profile.activeDeck, rngRef.current),
  );
  const [selectedHandIdx, setSelectedHandIdx] = useState<number | null>(null);
  const [currentTask, setCurrentTask] = useState<MathTask | null>(null);
  const [answeredOptId, setAnsweredOptId] = useState<string | null>(null);
  const [lastSolved, setLastSolved] = useState<boolean | null>(null);
  const [finalResult, setFinalResult] = useState<SnapMatchResult | null>(null);
  const finishedRef = useRef(false);
  const topicOutcomesRef = useRef<{ topic: TaskTopic; solved: boolean }[]>([]);

  // Generate a crisp LinAlg 1 or Analysis 1 task at the start of every round's math phase
  useEffect(() => {
    if (match.phase !== 'math') return;
    const handCardId = match.playerHand[match.round % Math.max(1, match.playerHand.length)];
    const def = SNAP_CARDS[handCardId];
    const legacyId = def ? TOPIC_CARD_MAP[def.taskTopic] : 'det_strike';
    const hardMode = match.round >= 4 || profile.trophies >= 200;
    const task = generateTaskForCard(legacyId, hardMode, rngRef.current, def?.taskTopic ?? null);
    setCurrentTask(task);
    setAnsweredOptId(null);
    setLastSolved(null);
    setSelectedHandIdx(null);
  }, [match.phase, match.round, match.playerHand, profile.trophies]);

  // Android Hardware Back Button support
  useEffect(() => {
    window.onVectoriaBack = () => {
      onExit();
      return true;
    };
    return () => {
      window.onVectoriaBack = undefined;
    };
  }, [onExit]);

  // Live 1v1 Multiplayer Firebase sync (reuses 5/5-audited rooms/{code}/actions schema!)
  useEffect(() => {
    if (!liveRoom) return;
    const unsub = subscribeMultiplayerRoom(
      liveRoom.code,
      (updatedRoom) => {
        if (updatedRoom.status === 'finished') {
          recordVerifiedRoomScore(updatedRoom).catch(() => {});
        } else if (updatedRoom.status === 'pending_finish') {
          if (!finishedRef.current) {
            rejectPendingRoomFinish(updatedRoom.code).catch(() => {});
          } else {
            finalizeMultiplayerRoom(updatedRoom.code, match.winner === 'player')
              .then((c) => (c?.status === 'finished' ? recordVerifiedRoomScore(c) : undefined))
              .catch(() => {});
          }
        }
      },
      (action) => {
        // Decode "loc0:matrix_blade" -> locationIndex 0, cardId 'matrix_blade'
        const m = /^loc([012]):([a-z0-9_]+)$/.exec(action.cardId);
        if (!m) return;
        const locIdx = Number(m[1]) as 0 | 1 | 2;
        const cId = m[2];
        setMatch((prev) =>
          applyEnemyCardToLocation(prev, cId, locIdx, action.cardLevel, action.isSuperCrit),
        );
      },
    );
    return unsub;
  }, [liveRoom, match.winner]);

  const scores = useMemo(() => evaluateLocationScores(match), [match]);

  // Resolve final match rewards cleanly once Round 5 ends
  useEffect(() => {
    if (match.phase !== 'finished' || finishedRef.current) return;
    finishedRef.current = true;

    const locationsWon = scores.filter((s) => s.leader === 'player').length;
    const won = match.winner === 'player';
    const draw = match.winner === 'draw';
    const stakeMult = match.doubled ? 2 : 1;

    if (won) {
      sfx.playVictory();
      triggerHaptic('tower');
    } else {
      sfx.playSingularBuzz();
      triggerHaptic('error');
    }

    const goldEarned = (won ? 45 + locationsWon * 10 : draw ? 25 : 15) * stakeMult;
    const trophiesDelta = won ? 24 * stakeMult : draw ? 4 : -Math.min(12, Math.floor(profile.trophies * 0.1));
    const vaultReward: VaultTier | undefined = won
      ? locationsWon === 3
        ? 'magic'
        : match.doubled
          ? 'gold'
          : 'silver'
      : undefined;

    const result: SnapMatchResult = {
      won,
      draw,
      locationsWon,
      goldEarned,
      trophiesDelta,
      xpEarned: won ? 60 : 25,
      mathSolved: match.mathSolvedTotal,
      mathTotal: match.mathAttemptedTotal,
      cardsPlayed: match.cardsPlayedCount,
      maxStreak: match.maxStreak,
      vaultReward,
      topicOutcomes: topicOutcomesRef.current,
    };
    setFinalResult(result);
    onFinish(result);

    if (liveRoom) {
      finalizeMultiplayerRoom(liveRoom.code, won)
        .then((c) => (c?.status === 'finished' ? recordVerifiedRoomScore(c) : undefined))
        .catch(() => {});
    }
  }, [match, scores, profile.trophies, liveRoom, onFinish]);

  const handleAnswerMath = (opt: MathTaskOption) => {
    if (!currentTask || answeredOptId) return;
    setAnsweredOptId(opt.id);
    setLastSolved(opt.isCorrect);
    topicOutcomesRef.current.push({ topic: currentTask.topic, solved: opt.isCorrect });

    if (opt.isCorrect) {
      sfx.playConvergenceChime();
      triggerHaptic('crit');
    } else {
      sfx.playSingularBuzz();
      triggerHaptic('error');
    }

    const waitMs = opt.isCorrect ? 650 : 1450;
    window.setTimeout(() => {
      setMatch((prev) => resolveMathTurn(prev, opt.isCorrect));
    }, waitMs);
  };

  const handleTapLocation = useCallback(
    (locIdx: 0 | 1 | 2) => {
      if (match.phase !== 'play' || selectedHandIdx === null) return;
      const cardId = match.playerHand[selectedHandIdx];
      const def = SNAP_CARDS[cardId];
      if (!def || match.energy < def.cost) return;
      if (match.locations[locIdx].playerCards.length >= 4) return;

      const lvl = getCardLevel(profile, cardId);
      sfx.playMatrixLock();
      triggerHaptic('tap');

      setMatch((prev) => playPlayerCardToLocation(prev, selectedHandIdx, locIdx, lvl));
      setSelectedHandIdx(null);

      if (liveRoom) {
        broadcastRoomAction(liveRoom.code, {
          kind: 'card',
          cardId: `loc${locIdx}:${cardId}`,
          cardLevel: lvl,
          lane: locIdx === 2 ? 'right' : 'left',
          multiplier: 1,
          isSuperCrit: match.roundMathSolved,
        }).catch(() => {});
      }
    },
    [match, selectedHandIdx, profile, liveRoom],
  );

  const handleEndTurn = () => {
    if (match.phase !== 'play') return;
    sfx.playCardSnap();
    triggerHaptic('crit');
    setSelectedHandIdx(null);
    setMatch((prev) =>
      endSnapTurn(prev, {
        isLivePvp: Boolean(liveRoom),
        aiLevel: Math.max(1, Math.min(3, Math.floor(profile.level / 2) + 1)),
        rng: rngRef.current,
      }),
    );
  };

  const handleDoubleStakes = () => {
    if (match.doubled || match.phase === 'finished') return;
    sfx.playLevelUp();
    triggerHaptic('tower');
    setMatch((prev) => toggleDoubleStakes(prev));
  };

  const selectedCardId = selectedHandIdx !== null ? match.playerHand[selectedHandIdx] : null;
  const selectedCardDef = selectedCardId ? SNAP_CARDS[selectedCardId] : null;

  return (
    <div className="app-canvas mx-auto flex h-[100dvh] w-full max-w-[460px] flex-col overflow-hidden shadow-2xl">
      {/* ── 1. ULTRA-CLEAN TOP BAR ──────────────────────────────── */}
      <header className="flex h-13 shrink-0 items-center justify-between border-b-2 border-[#E2E8F0] bg-white px-3">
        <button
          type="button"
          onClick={onExit}
          className="btn-3d btn-3d-white flex h-9 w-9 items-center justify-center rounded-xl text-[#475569]"
          aria-label="Zurück"
        >
          <ArrowLeft className="h-4.5 w-4.5" />
        </button>

        <div className="flex items-center gap-2">
          <span className="rounded-xl border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 font-display text-xs font-extrabold text-[#0F172A]">
            Runde {match.round} / {match.maxRounds}
          </span>

          {/* MARVEL SNAP STYLE "DOPPELT!" STAKES CUBE */}
          <button
            type="button"
            disabled={match.doubled || match.phase === 'finished'}
            onClick={handleDoubleStakes}
            className={`btn-3d rounded-xl px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wide ${
              match.doubled ? 'btn-3d-violet' : 'btn-3d-amber'
            }`}
          >
            {match.doubled ? '×2 Aktiv' : 'Doppelt!'}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {match.mathStreak >= 2 && (
            <span className="flex items-center gap-0.5 rounded-xl bg-[#FEF3C7] px-2 py-1 font-display text-xs font-extrabold text-[#D97706]">
              <Flame className="h-3.5 w-3.5 fill-[#FF9600] text-[#FF9600]" />
              {match.mathStreak}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleAudio}
            className="btn-3d btn-3d-white flex h-9 w-9 items-center justify-center rounded-xl text-[#475569]"
            aria-label="Ton"
          >
            {audioOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-[#94A3B8]" />}
          </button>
        </div>
      </header>

      {/* ── 2. CENTER: 3 MARVEL-SNAP ARENA LOCATIONS ───────────── */}
      <main className="relative flex min-h-0 flex-1 flex-col justify-center gap-2 px-2.5 py-2.5">
        {liveRoom && (
          <div className="mx-auto rounded-full bg-[#E0F2FE] px-3 py-0.5 font-display text-[11px] font-extrabold text-[#0369A1]">
            Live 1v1 · Raum {liveRoom.code}
          </div>
        )}

        <div className="grid min-h-0 flex-1 grid-cols-3 gap-2">
          {match.locations.map((loc, idx) => {
            const locIdx = idx as 0 | 1 | 2;
            const sc = scores[locIdx];
            const accent = LOCATION_ACCENT[loc.def.accent] ?? LOCATION_ACCENT.blue;
            const canDropHere =
              match.phase === 'play' &&
              selectedHandIdx !== null &&
              loc.playerCards.length < 4;

            return (
              <motion.div
                key={loc.def.id}
                onClick={() => canDropHere && handleTapLocation(locIdx)}
                animate={{
                  scale: canDropHere ? 1.02 : 1,
                }}
                className={`flex min-h-0 flex-col justify-between rounded-2xl border-2 bg-white p-1.5 transition-all ${
                  canDropHere
                    ? 'cursor-pointer border-[#58CC02] ring-3 ring-[#58CC02]/30 shadow-lg'
                    : sc.leader === 'player'
                      ? 'border-[#1CB0F6] shadow-[0_4px_0_#BAE6FD]'
                      : sc.leader === 'enemy'
                        ? 'border-[#FCA5A5] shadow-[0_4px_0_#FECACA]'
                        : 'border-[#E2E8F0] shadow-[0_4px_0_#CBD5E1]'
                }`}
              >
                {/* TOP: Enemy Cards Grid (2×2) */}
                <div className="grid min-h-[112px] grid-cols-2 content-start gap-1">
                  {loc.enemyCards.map((placed) => {
                    const ev = sc.enemyCardEvals.find((e) => e.instanceId === placed.instanceId);
                    return (
                      <SnapCard
                        key={placed.instanceId}
                        cardId={placed.cardId}
                        level={placed.level}
                        effectivePower={ev?.effectivePower}
                        size="mini"
                        owner="enemy"
                      />
                    );
                  })}
                </div>

                {/* MIDDLE: Location Title, Rule & Tug-of-War Power Pill */}
                <div className={`my-1 rounded-xl border px-1.5 py-1.5 text-center ${accent.border} ${accent.bg}`}>
                  {/* Enemy Power */}
                  <div className="flex items-center justify-between px-1">
                    <span
                      className={`rounded-md px-1.5 py-0.2 font-display text-xs font-extrabold ${
                        sc.leader === 'enemy'
                          ? 'bg-[#FF4B4B] text-white'
                          : 'bg-white text-[#64748B]'
                      }`}
                    >
                      {sc.enemyPower}
                    </span>
                    <span className="font-mono text-[9px] font-extrabold text-[#94A3B8]">VS</span>
                    <span
                      className={`rounded-md px-1.5 py-0.2 font-display text-xs font-extrabold ${
                        sc.leader === 'player'
                          ? 'bg-[#58CC02] text-white'
                          : 'bg-white text-[#0F172A]'
                      }`}
                    >
                      {sc.playerPower}
                    </span>
                  </div>

                  <div className="mt-1 truncate font-display text-[11px] font-extrabold text-[#0F172A]">
                    {loc.def.name}
                  </div>
                  <div className={`mt-0.5 truncate rounded-md px-1 py-0.2 font-mono text-[9px] font-extrabold ${accent.pill}`}>
                    {loc.def.shortRule}
                  </div>
                </div>

                {/* BOTTOM: Player Cards Grid (2×2) or Drop Cue */}
                <div className="relative grid min-h-[112px] grid-cols-2 content-end gap-1">
                  {loc.playerCards.map((placed) => {
                    const ev = sc.playerCardEvals.find((e) => e.instanceId === placed.instanceId);
                    return (
                      <SnapCard
                        key={placed.instanceId}
                        cardId={placed.cardId}
                        level={placed.level}
                        effectivePower={ev?.effectivePower}
                        size="mini"
                        owner="player"
                      />
                    );
                  })}
                  {canDropHere && (
                    <div className="col-span-2 flex items-center justify-center rounded-xl border-2 border-dashed border-[#58CC02] bg-[#F0FDF4] py-1 font-display text-[10px] font-extrabold text-[#15803D]">
                      Hier legen
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </main>

      {/* ── 3. SEAMLESS TACTILE BOTTOM DOCK (PHASE 1: MATH | PHASE 2: PLAY) ── */}
      <footer className="shrink-0 border-t-2 border-[#E2E8F0] bg-white px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-8px_24px_rgba(15,23,42,0.06)]">
        <AnimatePresence mode="wait">
          {/* PHASE 1: DUOLINGO / BRILLIANT INLINE MATH ENERGY TURN */}
          {match.phase === 'math' && currentTask && (
            <motion.div
              key={`math_r${match.round}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.18 }}
              className="space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-display text-xs font-extrabold text-[#0F172A]">
                  <Zap className="h-4 w-4 fill-[#9333EA] text-[#9333EA]" />
                  <span>Energie-Aufgabe · Runde {match.round}</span>
                </span>
                <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#475569]">
                  {currentTask.topicBadge}
                </span>
              </div>

              <p className="font-display text-sm font-bold leading-snug text-[#1E293B]">
                {currentTask.prompt}
              </p>

              <div className="flex min-h-[52px] items-center justify-center rounded-2xl border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-base text-[#0F172A]">
                <KaTeXMath latex={currentTask.formulaLatex} />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {currentTask.options.map((opt) => {
                  const answered = Boolean(answeredOptId);
                  const picked = answeredOptId === opt.id;
                  let cls = 'btn-3d-blue';
                  if (answered) {
                    if (opt.isCorrect) cls = 'btn-3d-green';
                    else if (picked) cls = 'btn-3d-red';
                    else cls = 'btn-3d-white opacity-45';
                  }
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={answered}
                      onClick={() => handleAnswerMath(opt)}
                      className={`btn-3d flex min-h-[46px] items-center justify-center rounded-2xl px-2 py-1.5 font-display text-sm font-extrabold ${cls}`}
                    >
                      <KaTeXMath latex={opt.latex} />
                    </button>
                  );
                })}
              </div>

              {answeredOptId && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-bold ${
                    lastSolved
                      ? 'bg-[#DCFCE7] text-[#15803D]'
                      : 'bg-[#FEE2E2] text-[#B91C1C]'
                  }`}
                >
                  {lastSolved ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span className="truncate">
                    {lastSolved
                      ? 'Volle Energie + Boost aktiv!'
                      : currentTask.explanationText}
                  </span>
                </motion.div>
              )}
            </motion.div>
          )}

          {/* PHASE 2: MARVEL SNAP CARD PLACEMENT TURN */}
          {match.phase === 'play' && (
            <motion.div
              key={`play_r${match.round}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.18 }}
              className="space-y-2"
            >
              {/* Energy Orbs + End Turn Button */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 rounded-2xl border-2 border-[#E9D5FF] bg-[#FAF5FF] px-3 py-1.5">
                  <Zap className="h-4 w-4 fill-[#9333EA] text-[#9333EA]" />
                  <span className="font-display text-sm font-extrabold text-[#6B21A8]">
                    {match.energy} / {match.maxEnergy}
                  </span>
                  <div className="ml-1 flex gap-1">
                    {Array.from({ length: match.maxEnergy }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-2.5 w-2.5 rounded-full transition-colors ${
                          i < match.energy ? 'bg-[#9333EA]' : 'bg-[#E9D5FF]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  id="btn-end-snap-turn"
                  onClick={handleEndTurn}
                  className="btn-3d btn-3d-green rounded-2xl px-5 py-2 font-display text-sm font-extrabold uppercase tracking-wide"
                >
                  {match.round >= match.maxRounds ? 'Showdown!' : 'Zug fertig'}
                </button>
              </div>

              {/* Concise Helper / Selected Card Ability Strip */}
              <div className="rounded-xl bg-[#F8FAFC] px-3 py-1 text-center text-[11px] font-bold text-[#475569]">
                {selectedCardDef ? (
                  <span>
                    <strong className="text-[#0F172A]">{selectedCardDef.name}:</strong>{' '}
                    {selectedCardDef.abilityText} — tippe oben auf einen Ort!
                  </span>
                ) : (
                  <span>Tippe auf eine Karte und lege sie auf einen der 3 Orte.</span>
                )}
              </div>

              {/* 4 Tactile Hand Cards */}
              <div className="grid grid-cols-4 gap-2">
                {match.playerHand.map((cardId, idx) => {
                  const def = SNAP_CARDS[cardId];
                  const affordable = def ? match.energy >= def.cost : false;
                  return (
                    <SnapCard
                      key={`${cardId}_${idx}`}
                      cardId={cardId}
                      level={getCardLevel(profile, cardId)}
                      size="hand"
                      selected={selectedHandIdx === idx}
                      disabled={!affordable}
                      onClick={() => {
                        sfx.playCardHover();
                        setSelectedHandIdx((cur) => (cur === idx ? null : idx));
                      }}
                    />
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </footer>

      {/* ── 4. CLEAN END-OF-MATCH CELEBRATION OVERLAY ──────────── */}
      <AnimatePresence>
        {finalResult && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.85, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className="app-surface relative w-full max-w-[360px] overflow-hidden rounded-3xl p-5 text-center"
            >
              <div
                className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
                  finalResult.won
                    ? 'bg-[#DCFCE7] text-[#16A34A]'
                    : finalResult.draw
                      ? 'bg-[#FEF3C7] text-[#D97706]'
                      : 'bg-[#FEE2E2] text-[#DC2626]'
                }`}
              >
                <Trophy className="h-9 w-9" />
              </div>

              <h2 className="mt-3 font-display text-3xl font-extrabold text-[#0F172A]">
                {finalResult.won ? 'Sieg!' : finalResult.draw ? 'Unentschieden' : 'Knapp verloren'}
              </h2>
              <p className="mt-0.5 text-xs font-bold text-[#64748B]">
                {finalResult.locationsWon} von 3 Orten gewonnen · {finalResult.mathSolved}/{finalResult.mathTotal} Mathe richtig
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border-2 border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div className="flex flex-col items-center justify-center">
                  <span className="flex items-center gap-1 font-display text-lg font-extrabold text-[#D97706]">
                    <Coins className="h-4 w-4" /> +{finalResult.goldEarned}
                  </span>
                  <span className="text-[10px] font-bold text-[#64748B]">Gold</span>
                </div>

                <div className="flex flex-col items-center justify-center">
                  <span className="flex items-center gap-1 font-display text-lg font-extrabold text-[#0284C7]">
                    <Trophy className="h-4 w-4" />{' '}
                    {finalResult.trophiesDelta >= 0 ? `+${finalResult.trophiesDelta}` : finalResult.trophiesDelta}
                  </span>
                  <span className="text-[10px] font-bold text-[#64748B]">Trophäen</span>
                </div>

                <div className="flex flex-col items-center justify-center">
                  {finalResult.vaultReward ? (
                    <RewardCapsuleSvg tier={finalResult.vaultReward} className="h-10 w-10" />
                  ) : (
                    <span className="font-display text-lg font-extrabold text-[#94A3B8]">—</span>
                  )}
                  <span className="text-[10px] font-bold text-[#64748B]">Kapsel</span>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onExit}
                  className="btn-3d btn-3d-white flex items-center justify-center gap-1.5 rounded-2xl py-3 font-display text-sm font-extrabold text-[#334155]"
                >
                  <Sparkles className="h-4 w-4 text-[#1CB0F6]" /> Lobby
                </button>
                <button
                  type="button"
                  onClick={onPlayAgain}
                  className="btn-3d btn-3d-green flex items-center justify-center gap-1.5 rounded-2xl py-3 font-display text-sm font-extrabold"
                >
                  <RotateCcw className="h-4 w-4" /> Nochmal
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
