import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Droplets,
  Flame,
  RefreshCw,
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
  ARENAS,
  CLASH_CARDS,
  COUNTER_INFO,
  getCardEffectiveStats,
  getCardLevel,
  type ChestTier,
  type PlayerProfile,
} from '../game/clashDeck';
import {
  createLaneSimState,
  deployCardAction,
  deployUltimateStrike,
  getRecommendedCounterClass,
  pickSmartLane,
  stepLaneBattle,
  type BattleMode,
  type LaneEvent,
  type LaneSide,
  type LaneSimState,
} from '../game/laneEngine';
import {
  broadcastRoomAction,
  finalizeMultiplayerRoom,
  recordVerifiedRoomScore,
  rejectPendingRoomFinish,
  subscribeMultiplayerRoom,
  type MultiplayerRoom,
} from '../game/multiplayerService';
import {
  createSeededRng,
  generateTaskForCard,
  type MathTask,
  type MathTaskOption,
  type TaskTopic,
} from '../math/taskGenerator';
import { ArenaCanvas, type CanvasBeamFx, type CanvasBurstFx } from './ArenaCanvas';
import { KaTeXMath } from './KaTeXMath';

export interface BattleResultPayload {
  won: boolean;
  arenaIndex: number;
  crowns: number;
  trophiesDelta: number;
  goldEarned: number;
  xpEarned: number;
  solvedCount: number;
  totalCount: number;
  fastCritCount: number;
  maxStreak: number;
  chestReward?: ChestTier;
  eloDelta: number;
  topicOutcomes: { topic: TaskTopic; solved: boolean }[];
  seedCode?: string;
}

interface ClashBattleProps {
  profile: PlayerProfile;
  arenaIndex: number;
  battleMode?: BattleMode;
  liveRoom?: MultiplayerRoom | null;
  seedCode?: string | null;
  revengeTopic?: TaskTopic | null;
  audioOn: boolean;
  onToggleAudio: () => void;
  onFinish: (result: BattleResultPayload) => void;
  onExit: () => void;
  onNextArena: () => void;
}

interface ActiveQuiz {
  slotIndex: number;
  cardId: string;
  lane: LaneSide;
  task: MathTask;
  startedAt: number;
  answeredOptionId: string | null;
  outcome: 'super_crit' | 'correct' | 'wrong' | null;
  resultLabel: string;
}

interface FloatingBanner {
  id: number;
  xPct: number;
  yPct: number;
  text: string;
  tone: 'gold' | 'cyan' | 'emerald' | 'crimson';
  big?: boolean;
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export const ClashBattle: React.FC<ClashBattleProps> = ({
  profile,
  arenaIndex,
  battleMode = 'solo',
  liveRoom = null,
  seedCode,
  revengeTopic,
  audioOn,
  onToggleAudio,
  onFinish,
  onExit,
  onNextArena,
}) => {
  const arena = ARENAS[arenaIndex] ?? ARENAS[0];
  const isRevenge = Boolean(revengeTopic);
  const effectiveMode: BattleMode = liveRoom ? liveRoom.mode : battleMode;

  const taskRngRef = useRef<() => number>(
    seedCode
      ? createSeededRng(seedCode.trim().toUpperCase())
      : liveRoom
        ? createSeededRng(`ROOM_${liveRoom.code}`)
        : Math.random,
  );

  // 60 FPS Simulation lives in a Ref for zero-jitter Canvas rendering, with lightweight HUD sync!
  const simRef = useRef<LaneSimState>(createLaneSimState(arenaIndex, profile.level, effectiveMode));
  const [hudSnap, setHudSnap] = useState({
    playerCrowns: 0,
    enemyCrowns: 0,
    timeLeft: 90,
    doubleElixir: false,
    winner: null as LaneSimState['winner'],
    recommendedCounter: null as ReturnType<typeof getRecommendedCounterClass>,
  });

  const [selectedLane, setSelectedLane] = useState<LaneSide>('left');
  const selectedLaneRef = useRef<LaneSide>('left');
  const [manualLanePinned, setManualLanePinned] = useState(false);

  const [elixir, setElixir] = useState(5.5);
  const [ultCharge, setUltCharge] = useState(25);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [fastCritCount, setFastCritCount] = useState(0);
  const [bonusProGold, setBonusProGold] = useState(0);
  const [doubleBanner, setDoubleBanner] = useState(false);
  const [copiedSeed, setCopiedSeed] = useState(false);
  const [finalResult, setFinalResult] = useState<BattleResultPayload | null>(null);
  const finishedRef = useRef(false);
  const topicOutcomesRef = useRef<{ topic: TaskTopic; solved: boolean }[]>([]);

  // 4-card active hand + 4-card cycle queue
  const [deckCycle, setDeckCycle] = useState<{ slots: string[]; queue: string[] }>(() => {
    const shuffled = shuffleWithRng(profile.activeDeck, taskRngRef.current);
    return {
      slots: shuffled.slice(0, 4),
      queue: shuffled.slice(4, 8),
    };
  });
  const { slots, queue } = deckCycle;

  const [activeQuiz, setActiveQuiz] = useState<ActiveQuiz | null>(null);
  const [quizElapsed, setQuizElapsed] = useState(0);
  const [floats, setFloats] = useState<FloatingBanner[]>([]);
  const floatIdRef = useRef(1);

  const beamsRef = useRef<CanvasBeamFx[]>([]);
  const burstsRef = useRef<CanvasBurstFx[]>([]);

  const pushFloat = useCallback(
    (xPct: number, yPct: number, text: string, tone: FloatingBanner['tone'], big?: boolean) => {
      const id = floatIdRef.current++;
      setFloats((prev) => [...prev.slice(-6), { id, xPct, yPct, text, tone, big }]);
      window.setTimeout(() => {
        setFloats((prev) => prev.filter((f) => f.id !== id));
      }, big ? 1150 : 850);
    },
    [],
  );

  const handleSimEvents = useCallback(
    (events: LaneEvent[]) => {
      for (const ev of events) {
        const laneX = ev.lane === 'right' ? 75 : ev.lane === 'left' ? 25 : 50;
        if (ev.kind === 'double_elixir') {
          sfx.playLevelUp();
          triggerHaptic('crit');
          setDoubleBanner(true);
          window.setTimeout(() => setDoubleBanner(false), 2300);
        } else if (ev.kind === 'tower_destroyed') {
          sfx.playTowerCrash();
          triggerHaptic('tower');
          const yPct = ev.side === 'enemy' ? (ev.tower === 'king' ? 12 : 25) : ev.tower === 'king' ? 88 : 75;
          burstsRef.current.push({
            xPct: ev.tower === 'king' ? 50 : laneX,
            yPct,
            color: ev.side === 'enemy' ? '#facc15' : '#ef4444',
            t: 0,
            duration: 520,
          });
          pushFloat(
            ev.tower === 'king' ? 50 : laneX,
            yPct,
            ev.side === 'enemy' ? '👑 TURM ZERSTÖRT!' : '💥 TURM GEFALLEN!',
            ev.side === 'enemy' ? 'gold' : 'crimson',
            true,
          );
        } else if (ev.kind === 'counter_hit') {
          pushFloat(laneX, ev.y ?? 50, '⚡ KONTER ×1.5!', 'gold');
          burstsRef.current.push({
            xPct: laneX,
            yPct: ev.y ?? 50,
            color: '#facc15',
            t: 0,
            duration: 320,
          });
        } else if (ev.kind === 'phoenix_revive') {
          sfx.playConvergenceChime();
          pushFloat(laneX, ev.y ?? 50, '🔥 PHÖNIX WIEDERGEBOREN!', 'gold');
        } else if (ev.kind === 'lane_laser') {
          beamsRef.current.push({ lane: ev.lane ?? 'left', kind: 'laser', t: 0, duration: 420 });
          if (ev.amount) {
            pushFloat(ev.tower === 'king' ? 50 : laneX, ev.tower === 'king' ? 14 : 25, `-${ev.amount}`, 'gold', true);
          }
        } else if (ev.kind === 'spell_impact') {
          if (ev.side === 'enemy') {
            beamsRef.current.push({ lane: ev.lane ?? 'left', kind: 'bolt', t: 0, duration: 350 });
            burstsRef.current.push({
              xPct: ev.tower === 'king' ? 50 : laneX,
              yPct: ev.tower === 'king' ? 14 : 25,
              color: '#38bdf8',
              t: 0,
              duration: 380,
            });
            if (ev.amount) {
              pushFloat(
                ev.tower === 'king' ? 50 : laneX,
                ev.tower === 'king' ? 14 : 25,
                `-${ev.amount}`,
                ev.label?.includes('CRIT') ? 'gold' : 'cyan',
                Boolean(ev.label?.includes('CRIT')),
              );
            }
          } else if (ev.label) {
            pushFloat(laneX, 74, ev.label, 'emerald');
          }
        }
      }
    },
    [pushFloat],
  );

  // Realtime Firebase Room Sync (Live 1v1 PvP mirrored enemy OR 2v2 Koop Partner!)
  useEffect(() => {
    if (!liveRoom) return;
    const unsub = subscribeMultiplayerRoom(
      liveRoom.code,
      (updatedRoom) => {
        if (updatedRoom.status === 'finished') {
          recordVerifiedRoomScore(updatedRoom).catch(() => {});
        } else if (updatedRoom.status === 'pending_finish') {
          if (!finishedRef.current) {
            // Immediately reject premature finish proposals while match is still active!
            rejectPendingRoomFinish(updatedRoom.code).catch(() => {});
          } else {
            finalizeMultiplayerRoom(updatedRoom.code, simRef.current.winner === 'player')
              .then((confirmed) => {
                if (confirmed && confirmed.status === 'finished') {
                  return recordVerifiedRoomScore(confirmed);
                }
              })
              .catch(() => {});
          }
        }
      },
      (action) => {
        if (simRef.current.winner) return;
        if (liveRoom.mode === 'pvp_1v1') {
          // Mirror opponent's lane & spawn from TOP marching DOWN!
          if (action.kind === 'ult') {
            const res = deployUltimateStrike(simRef.current, action.cardLevel, 'enemy');
            simRef.current = res.state;
            handleSimEvents(res.events);
          } else {
            const res = deployCardAction(
              simRef.current,
              'enemy',
              action.cardId,
              action.cardLevel,
              action.lane,
              action.multiplier,
              action.isSuperCrit,
              false,
            );
            simRef.current = res.state;
            handleSimEvents(res.events);
          }
          pushFloat(action.lane === 'left' ? 25 : 75, 28, '⚔️ GEGNER SPIELT!', 'crimson');
        } else {
          // 2v2 Koop Partner spawns alongside you from BOTTOM marching UP!
          if (action.kind === 'ult') {
            const res = deployUltimateStrike(simRef.current, action.cardLevel, 'player');
            simRef.current = res.state;
            handleSimEvents(res.events);
          } else {
            const res = deployCardAction(
              simRef.current,
              'player',
              action.cardId,
              action.cardLevel,
              action.lane,
              action.multiplier,
              action.isSuperCrit,
              true,
            );
            simRef.current = res.state;
            handleSimEvents(res.events);
          }
          pushFloat(action.lane === 'left' ? 25 : 75, 72, '🤝 PARTNER!', 'emerald');
        }
      },
    );
    return unsub;
  }, [liveRoom, handleSimEvents, pushFloat]);

  // Android Back Button Hook
  useEffect(() => {
    window.onVectoriaBack = () => {
      if (activeQuiz && !activeQuiz.answeredOptionId) {
        setActiveQuiz(null);
        return true;
      }
      onExit();
      return true;
    };
    return () => {
      window.onVectoriaBack = undefined;
    };
  }, [activeQuiz, onExit]);

  // Silky 60 FPS Simulation Loop (pauses cleanly while thinking in Solo; runs smooth!)
  const activeQuizRef = useRef<ActiveQuiz | null>(null);
  activeQuizRef.current = activeQuiz;

  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();
    let hudAccum = 0;

    const tick = (now: number) => {
      const dtSec = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      if (!simRef.current.winner) {
        const quizOpen = Boolean(activeQuizRef.current);
        if (quizOpen) {
          if (activeQuizRef.current && !activeQuizRef.current.answeredOptionId) {
            setQuizElapsed((now - activeQuizRef.current.startedAt) / 1000);
          }
        }

        // In Solo mode, pause arena & elixir while solving Math Quiz; in Live MP keep arena flowing smoothly!
        if (!quizOpen || Boolean(liveRoom)) {
          const { state: next, events } = stepLaneBattle(simRef.current, dtSec);
          simRef.current = next;
          if (events.length > 0) handleSimEvents(events);
          const rate = next.doubleElixir ? 1.05 : 0.56;
          setElixir((e) => Math.min(10, e + dtSec * rate));
        }

        hudAccum += dtSec;
        if (hudAccum >= 0.14 || simRef.current.winner) {
          hudAccum = 0;
          const s = simRef.current;
          setHudSnap({
            playerCrowns: s.playerCrowns,
            enemyCrowns: s.enemyCrowns,
            timeLeft: s.timeLeft,
            doubleElixir: s.doubleElixir,
            winner: s.winner,
            recommendedCounter: getRecommendedCounterClass(s, selectedLaneRef.current),
          });
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [handleSimEvents, liveRoom]);

  // Match End Resolution
  useEffect(() => {
    if (!hudSnap.winner || finishedRef.current) return;
    finishedRef.current = true;
    setActiveQuiz(null);

    const won = hudSnap.winner === 'player';
    if (won) {
      sfx.playVictory();
      triggerHaptic('tower');
    } else {
      sfx.playSingularBuzz();
      triggerHaptic('error');
    }

    const crowns = won ? Math.max(1, hudSnap.playerCrowns) : hudSnap.playerCrowns;
    const baseGold = won ? arena.rewardGold + crowns * 15 : 18 + solvedCount * 3;
    const mpBonus = liveRoom ? 45 : 0;
    const goldEarned = Math.round((baseGold + bonusProGold + mpBonus) * (isRevenge ? 2 : 1));
    const trophiesDelta = won ? 28 + crowns * 4 : -Math.min(12, Math.floor(profile.trophies * 0.1));
    const chestReward: ChestTier | undefined = won
      ? liveRoom?.mode === 'coop_2v2'
        ? 'magic'
        : crowns === 3
          ? 'gold'
          : 'silver'
      : undefined;
    const acc = totalCount > 0 ? solvedCount / totalCount : 0.5;
    const eloDelta = won ? (acc >= 0.75 ? 35 : 18) : -15;

    const payload: BattleResultPayload = {
      won,
      arenaIndex,
      crowns,
      trophiesDelta,
      goldEarned,
      xpEarned: won ? 70 + arenaIndex * 20 : 25,
      solvedCount,
      totalCount,
      fastCritCount,
      maxStreak,
      chestReward,
      eloDelta,
      topicOutcomes: topicOutcomesRef.current,
      seedCode: seedCode ?? undefined,
    };
    setFinalResult(payload);
    onFinish(payload);

    if (liveRoom) {
      finalizeMultiplayerRoom(liveRoom.code, won)
        .then((res) => {
          if (res && res.status === 'finished') {
            return recordVerifiedRoomScore(res);
          }
        })
        .catch(() => {});
    }
  }, [
    hudSnap.winner,
    hudSnap.playerCrowns,
    arena.rewardGold,
    arenaIndex,
    bonusProGold,
    isRevenge,
    liveRoom,
    solvedCount,
    totalCount,
    fastCritCount,
    maxStreak,
    profile.trophies,
    seedCode,
    onFinish,
  ]);

  const handleSelectLane = useCallback((lane: LaneSide) => {
    selectedLaneRef.current = lane;
    setSelectedLane(lane);
    setManualLanePinned(true);
    triggerHaptic('tap');
  }, []);

  // Tactical Hand Reshuffle (1 Elixir) when you need a Counter right now!
  const handleShuffleHand = () => {
    if (elixir < 1 || activeQuiz || hudSnap.winner) return;
    sfx.playCardSnap();
    triggerHaptic('tap');
    setElixir((e) => Math.max(0, e - 1));
    setDeckCycle((prev) => ({
      slots: [...prev.queue],
      queue: [...prev.slots],
    }));
  };

  const handleSelectCard = (slotIndex: number) => {
    if (activeQuiz || hudSnap.winner) return;
    const cardId = slots[slotIndex];
    const card = CLASH_CARDS[cardId];
    if (!card) return;
    if (elixir < card.elixir) {
      sfx.playSingularBuzz();
      triggerHaptic('error');
      return;
    }

    sfx.playCardSnap();
    triggerHaptic('tap');

    const hardMode = arenaIndex >= 2 || profile.elo >= 1060 || streak >= 3;
    const laneToUse = manualLanePinned ? selectedLaneRef.current : pickSmartLane(simRef.current);
    selectedLaneRef.current = laneToUse;
    setSelectedLane(laneToUse);

    const task = generateTaskForCard(cardId, hardMode, taskRngRef.current, revengeTopic);
    setQuizElapsed(0);
    setActiveQuiz({
      slotIndex,
      cardId,
      lane: laneToUse,
      task,
      startedAt: performance.now(),
      answeredOptionId: null,
      outcome: null,
      resultLabel: '',
    });
  };

  const handleAnswerOption = (option: MathTaskOption) => {
    if (!activeQuiz || activeQuiz.answeredOptionId) return;
    const card = CLASH_CARDS[activeQuiz.cardId];
    const level = getCardLevel(profile, activeQuiz.cardId);

    const elapsedSec = (performance.now() - activeQuiz.startedAt) / 1000;
    const isFast = elapsedSec <= activeQuiz.task.bonusSeconds;

    let outcome: ActiveQuiz['outcome'];
    let mult = 1;
    let resultLabel = '';

    if (option.isCorrect && isFast) {
      outcome = 'super_crit';
      mult = 1.45;
      resultLabel = '💥 SUPER-CRIT! ×1.45 Power & +1 Elixier!';
      sfx.playCritImpact();
      sfx.playComboPop(streak + 2);
      triggerHaptic('crit');
      setFastCritCount((n) => n + 1);
    } else if (option.isCorrect) {
      outcome = 'correct';
      mult = 1;
      resultLabel = '✅ RICHTIG! Volle Power auf die Brücke!';
      sfx.playConvergenceChime();
      triggerHaptic('tap');
    } else {
      outcome = 'wrong';
      mult = 0.5;
      resultLabel = '💨 Geschwächter Einsatz (50%) — merk dir den Satz!';
      sfx.playSingularBuzz();
      triggerHaptic('error');
    }

    if (option.isCorrect && activeQuiz.task.isKlausurPro) {
      setBonusProGold((g) => g + 12);
    }

    topicOutcomesRef.current.push({ topic: activeQuiz.task.topic, solved: option.isCorrect });
    setTotalCount((n) => n + 1);
    if (option.isCorrect) {
      setSolvedCount((n) => n + 1);
      setStreak((s) => {
        const next = s + 1;
        setMaxStreak((m) => Math.max(m, next));
        return next;
      });
    } else {
      setStreak(0);
    }

    const cost = card?.elixir ?? 3;
    setElixir((e) => Math.min(10, Math.max(0, e - cost + (outcome === 'super_crit' ? 1 : 0))));
    if (option.isCorrect) {
      setUltCharge((u) => Math.min(100, u + (outcome === 'super_crit' ? 30 : 20)));
    }

    const playedSlot = activeQuiz.slotIndex;
    const playedCardId = activeQuiz.cardId;
    const deployLane = activeQuiz.lane;
    setDeckCycle((prev) => {
      const nextCard = prev.queue[0] ?? playedCardId;
      const nextSlots = [...prev.slots];
      nextSlots[playedSlot] = nextCard;
      return { slots: nextSlots, queue: [...prev.queue.slice(1), playedCardId] };
    });

    setActiveQuiz((prev) =>
      prev ? { ...prev, answeredOptionId: option.id, outcome, resultLabel } : null,
    );

    const delayMs = outcome === 'wrong' ? 1250 : 540;
    window.setTimeout(() => {
      setActiveQuiz(null);
      const { state: next, events } = deployCardAction(
        simRef.current,
        'player',
        playedCardId,
        level,
        deployLane,
        mult,
        outcome === 'super_crit',
        false,
      );
      simRef.current = next;
      if (events.length > 0) handleSimEvents(events);

      if (liveRoom) {
        broadcastRoomAction(liveRoom.code, {
          kind: 'card',
          cardId: playedCardId,
          cardLevel: level,
          lane: deployLane,
          multiplier: mult,
          isSuperCrit: outcome === 'super_crit',
        }).catch(() => {});
      }
    }, delayMs);
  };

  const handleFireUlt = () => {
    if (ultCharge < 100 || activeQuiz || hudSnap.winner) return;
    setUltCharge(0);
    sfx.playOverdriveUlt();
    triggerHaptic('tower');
    const { state: next, events } = deployUltimateStrike(simRef.current, profile.level, 'player');
    simRef.current = next;
    if (events.length > 0) handleSimEvents(events);

    if (liveRoom) {
      broadcastRoomAction(liveRoom.code, {
        kind: 'ult',
        cardId: 'ultimate',
        cardLevel: profile.level,
        lane: selectedLaneRef.current,
        multiplier: 1,
        isSuperCrit: true,
      }).catch(() => {});
    }
  };

  const handleCopySeedResult = () => {
    if (!finalResult || !seedCode) return;
    const acc = finalResult.totalCount > 0 ? Math.round((finalResult.solvedCount / finalResult.totalCount) * 100) : 100;
    const text = `⚔️ VECTORIA Seed-Duell [${seedCode}]: ${finalResult.won ? 'SIEG' : 'KAMPF'} · ${finalResult.crowns}👑 · ${finalResult.solvedCount}/${finalResult.totalCount} (${acc}%)`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedSeed(true);
    window.setTimeout(() => setCopiedSeed(false), 1800);
  };

  const nextCard = CLASH_CARDS[queue[0]];
  const elixirFloor = Math.floor(elixir);
  const bonusPct = activeQuiz
    ? Math.max(0, Math.min(100, (1 - quizElapsed / activeQuiz.task.bonusSeconds) * 100))
    : 100;
  const counterHint = hudSnap.recommendedCounter;

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-[490px] flex-col overflow-hidden bg-[#0b162c] shadow-[0_0_70px_rgba(0,0,0,0.9)]">
      {/* ── 1. SLEEK ROYAL NAVY TOP HUD ─────────────────────────── */}
      <header className="cr-bar-navy flex h-11 shrink-0 items-center justify-between gap-1.5 border-b-2 px-2.5">
        <button
          type="button"
          onClick={onExit}
          className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-[#93c5fd] bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] text-white shadow transition active:scale-90"
          title="Zurück"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1.5">
          <span className="cr-stroke-sm flex items-center gap-1 rounded-lg border border-[#60a5fa] bg-gradient-to-b from-[#2563eb] to-[#1e3a8a] px-2.5 py-0.5 font-display text-xs font-extrabold text-white shadow">
            <Crown className="h-3.5 w-3.5 fill-[#fde047] text-[#fde047]" /> {hudSnap.playerCrowns}
          </span>

          <span
            className={`cr-stroke-sm rounded-lg border-2 px-2.5 py-0.5 font-mono text-xs font-extrabold shadow ${
              hudSnap.doubleElixir
                ? 'animate-pulse border-[#f0abfc] bg-gradient-to-b from-[#d946ef] to-[#7e22ce] text-white'
                : 'border-[#4873c4] bg-[#091224] text-[#fef08a]'
            }`}
          >
            {hudSnap.doubleElixir ? '⚡2× ' : ''}
            {formatClock(hudSnap.timeLeft)}
          </span>

          <span className="cr-stroke-sm flex items-center gap-1 rounded-lg border border-[#f87171] bg-gradient-to-b from-[#dc2626] to-[#7f1d1d] px-2.5 py-0.5 font-display text-xs font-extrabold text-white shadow">
            {hudSnap.enemyCrowns} <Crown className="h-3.5 w-3.5 text-[#fecaca]" />
          </span>
        </div>

        <div className="flex items-center gap-1">
          {streak >= 2 && (
            <motion.span
              initial={{ scale: 0.7 }}
              animate={{ scale: 1 }}
              className="cr-stroke-sm flex items-center gap-0.5 rounded-full border border-[#fef08a] bg-gradient-to-b from-[#f97316] to-[#dc2626] px-2 py-0.5 font-display text-[10px] font-extrabold text-white shadow"
            >
              <Flame className="h-3 w-3 fill-[#fef08a]" /> {streak}
            </motion.span>
          )}
          <button
            type="button"
            onClick={onToggleAudio}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#3b63ad] bg-[#0f1d3d] text-[#fde047] transition active:scale-90"
            aria-label="Ton"
          >
            {audioOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-[#64748b]" />}
          </button>
        </div>
      </header>

      {/* ── 2. 60 FPS 2.5D TOP-DOWN CLASH ROYALE ARENA ──────────── */}
      <main className="relative min-h-0 flex-1 overflow-hidden select-none">
        <ArenaCanvas
          simRef={simRef}
          selectedLaneRef={selectedLaneRef}
          beamsRef={beamsRef}
          burstsRef={burstsRef}
          onSelectLane={handleSelectLane}
        />

        {/* Compact Uncluttered Top Mode / Visual Counter Chip */}
        <div className="pointer-events-none absolute inset-x-0 top-1.5 z-20 flex flex-col items-center gap-1">
          {liveRoom && (
            <span className="cr-stroke-sm rounded-full border border-[#fde047] bg-[#1e3a8a]/92 px-3 py-0.5 font-display text-[10px] font-extrabold text-white shadow-lg">
              {liveRoom.mode === 'pvp_1v1'
                ? `⚔️ LIVE 1v1 · ${liveRoom.code}`
                : `🤝 2v2 KOOP · ${liveRoom.code}`}
            </span>
          )}
          {!liveRoom && counterHint && !activeQuiz && (
            <motion.span
              key={counterHint.counterWith}
              initial={{ opacity: 0, y: -6, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className="cr-stroke-sm flex items-center gap-1.5 rounded-full border border-[#4ade80]/80 bg-[#0b162d]/85 px-3 py-0.5 font-display text-[10px] font-extrabold text-white shadow-lg backdrop-blur-xs"
            >
              <span>{COUNTER_INFO[counterHint.threatClass].emoji}</span>
              <span className="text-[#94a3b8]">→</span>
              <span className="text-[#4ade80]">
                {COUNTER_INFO[counterHint.counterWith].emoji}{' '}
                {COUNTER_INFO[counterHint.counterWith].label} ×1.5
              </span>
            </motion.span>
          )}
        </div>

        {/* ⚡ 2× ELIXIER Banner */}
        <AnimatePresence>
          {doubleBanner && (
            <motion.div
              initial={{ scale: 0.4, opacity: 0, rotate: -6 }}
              animate={{ scale: 1.08, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 18 }}
              className="cr-stroke pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 rounded-2xl border-[3px] border-[#fef08a] bg-gradient-to-r from-[#9333ea] via-[#d946ef] to-[#9333ea] px-6 py-2.5 text-center font-display text-2xl font-extrabold text-white shadow-[0_0_40px_rgba(217,70,239,0.8)]"
            >
              ⚡ 2× ELIXIER!
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Damage / Konter / Crown Numbers */}
        <div className="pointer-events-none absolute inset-0 z-30">
          <AnimatePresence>
            {floats.map((f) => (
              <motion.div
                key={f.id}
                initial={{ opacity: 0, y: 12, scale: 0.55 }}
                animate={{ opacity: 1, y: -26, scale: f.big ? 1.2 : 1 }}
                exit={{ opacity: 0, y: -50 }}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                style={{ left: `${f.xPct}%`, top: `${f.yPct}%`, transform: 'translate(-50%, -50%)' }}
                className="absolute whitespace-nowrap font-display font-extrabold"
              >
                <span
                  className={`cr-stroke ${f.big ? 'text-xl' : 'text-sm'} ${
                    f.tone === 'gold'
                      ? 'text-[#fef08a]'
                      : f.tone === 'emerald'
                        ? 'text-[#4ade80]'
                        : f.tone === 'crimson'
                          ? 'text-[#fb7185]'
                          : 'text-[#38bdf8]'
                  }`}
                >
                  {f.text}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* ── ACTIVE MATH QUIZ POPUP (ROYAL NAVY + HIGH-CONTRAST MATH SLATE) ── */}
        <AnimatePresence>
          {activeQuiz && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-40 flex items-center justify-center bg-[#060f24]/68 p-3 backdrop-blur-[3px]"
            >
              <motion.div
                initial={{ scale: 0.86, y: 18 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.88, y: 14 }}
                transition={{ type: 'spring', stiffness: 380, damping: 24 }}
                className="w-full max-w-[395px] overflow-hidden rounded-3xl border-[3px] border-[#60a5fa] bg-gradient-to-b from-[#172d5e] to-[#0d1c3d] p-3.5 text-white shadow-[0_20px_50px_rgba(0,0,0,0.75)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="cr-stroke-sm flex items-center gap-1.5 rounded-full border border-[#93c5fd] bg-[#2563eb] px-2.5 py-0.5 font-display text-[11px] font-extrabold text-white shadow">
                    <img
                      src={CLASH_CARDS[activeQuiz.cardId]?.artPath}
                      alt=""
                      className="h-4.5 w-4.5 object-contain"
                    />
                    <span>{CLASH_CARDS[activeQuiz.cardId]?.name}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    {activeQuiz.task.isKlausurPro && (
                      <span className="rounded-full bg-[#9333ea] px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-white">
                        +12g PRO
                      </span>
                    )}
                    <span className="rounded-full border border-[#fde047]/60 bg-[#0b162d] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#fef08a]">
                      {activeQuiz.task.topicBadge}
                    </span>
                  </div>
                </div>

                {/* Speed Bonus Meter */}
                <div className="mt-2.5">
                  <div className="flex items-center justify-between font-mono text-[9.5px] font-bold text-[#bfdbfe]">
                    <span>⚡ Schnell-Bonus (×1.45 CRIT + 1💧)</span>
                    <span className={bonusPct > 0 ? 'text-[#fde047]' : 'text-[#94a3b8]'}>
                      {bonusPct > 0 ? 'AKTIV!' : 'Normal'}
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#091224] p-0.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#f59e0b] via-[#fde047] to-[#fef08a] transition-all duration-75"
                      style={{ width: `${bonusPct}%` }}
                    />
                  </div>
                </div>

                <p className="cr-stroke-sm mt-2.5 text-center font-display text-sm font-bold leading-snug text-white">
                  {activeQuiz.task.prompt}
                </p>

                {/* Crisp White Formula Slate for 100% Reading Clarity */}
                <div className="my-2.5 flex min-h-[60px] items-center justify-center rounded-2xl border-2 border-[#93c5fd]/80 bg-white px-3 py-2 text-base text-[#0f172a] shadow-inner">
                  <KaTeXMath latex={activeQuiz.task.formulaLatex} />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {activeQuiz.task.options.map((opt) => {
                    const answered = Boolean(activeQuiz.answeredOptionId);
                    const isPicked = activeQuiz.answeredOptionId === opt.id;
                    let btnCls = activeQuiz.task.isTrueFalse
                      ? opt.id === 'tf_true'
                        ? 'cr-btn-green text-white'
                        : 'border-2 border-[#fca5a5] border-b-[5px] border-b-[#991b1b] bg-gradient-to-b from-[#f87171] to-[#dc2626] text-white'
                      : 'cr-btn-blue text-white hover:brightness-110';

                    if (answered) {
                      if (opt.isCorrect) {
                        btnCls = 'cr-btn-green text-white ring-2 ring-[#fef08a]';
                      } else if (isPicked && !opt.isCorrect) {
                        btnCls =
                          'border-2 border-[#fca5a5] border-b-[5px] border-b-[#991b1b] bg-gradient-to-b from-[#ef4444] to-[#b91c1c] text-white';
                      } else {
                        btnCls = 'border-2 border-[#334155] bg-[#1e293b] text-[#64748b] opacity-55';
                      }
                    }

                    return (
                      <motion.button
                        whileTap={{ scale: 0.95 }}
                        key={opt.id}
                        type="button"
                        disabled={answered}
                        onClick={() => handleAnswerOption(opt)}
                        className={`cr-stroke-sm flex items-center justify-center rounded-2xl px-2 py-2 font-display text-base font-extrabold shadow transition ${
                          activeQuiz.task.isTrueFalse ? 'min-h-[56px]' : 'min-h-[48px]'
                        } ${btnCls}`}
                      >
                        <KaTeXMath latex={opt.latex} />
                      </motion.button>
                    );
                  })}
                </div>

                {activeQuiz.answeredOptionId && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`mt-2.5 rounded-2xl border-2 p-2.5 text-center ${
                      activeQuiz.outcome === 'wrong'
                        ? 'border-[#f87171] bg-[#7f1d1d]/85 text-[#fecaca]'
                        : 'border-[#4ade80] bg-[#14532d]/85 text-[#dcfce7]'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1 font-display text-xs font-extrabold text-white">
                      {activeQuiz.outcome === 'wrong' ? (
                        <XCircle className="h-4 w-4 shrink-0 text-[#fca5a5]" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4ade80]" />
                      )}
                      <span>{activeQuiz.resultLabel}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-bold opacity-95">{activeQuiz.task.explanationText}</p>
                  </motion.div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── AAA ANIMATED 3-CROWN VICTORY / DEFEAT OVERLAY ─────── */}
        <AnimatePresence>
          {finalResult && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#060f24]/85 p-4 backdrop-blur-md"
            >
              {finalResult.won && (
                <div
                  className="cr-sunburst-gold pointer-events-none absolute h-[560px] w-[560px] rounded-full opacity-75"
                  style={{
                    maskImage: 'radial-gradient(circle, black 10%, transparent 65%)',
                    WebkitMaskImage: 'radial-gradient(circle, black 10%, transparent 65%)',
                  }}
                />
              )}

              <motion.div
                initial={{ scale: 0.8, y: 24 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                className="cr-panel relative z-10 w-full max-w-[365px] rounded-3xl border-[3px] border-[#fde047] p-5 text-center text-white shadow-2xl"
              >
                {/* Sequential 3-Crown Slam Animation */}
                <div className="flex justify-center gap-2.5">
                  {[1, 2, 3].map((c) => {
                    const earned = c <= finalResult.crowns;
                    return (
                      <motion.div
                        key={c}
                        initial={earned ? { scale: 2.4, y: -32, opacity: 0, rotate: -18 } : { opacity: 0.35 }}
                        animate={{ scale: 1, y: 0, opacity: earned ? 1 : 0.3, rotate: 0 }}
                        transition={{
                          delay: earned ? c * 0.18 : 0,
                          type: 'spring',
                          stiffness: 340,
                          damping: 16,
                        }}
                      >
                        <Crown
                          className={`h-11 w-11 ${
                            earned
                              ? 'fill-[#fde047] text-[#f59e0b] drop-shadow-[0_0_16px_rgba(250,204,21,0.85)]'
                              : 'text-[#475569]'
                          }`}
                        />
                      </motion.div>
                    );
                  })}
                </div>

                <h2 className="cr-stroke mt-2 font-display text-3xl font-extrabold uppercase tracking-wide text-[#fef08a]">
                  {finalResult.won ? 'SIEG!' : 'NIEDERLAGE'}
                </h2>
                <p className="text-xs font-bold text-[#bfdbfe]">
                  {finalResult.solvedCount}/{finalResult.totalCount} Aufgaben richtig
                  {finalResult.maxStreak >= 2 ? ` · 🔥 ${finalResult.maxStreak}× Serie` : ''}
                </p>

                <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-2xl border border-[#3b63ad]/70 bg-[#0b162d]/90 p-2.5">
                  <div className="flex flex-col items-center justify-center">
                    <span className="cr-stroke-sm flex items-center gap-0.5 font-display text-lg font-extrabold text-[#fde047]">
                      <Coins className="h-4 w-4 text-[#facc15]" /> +{finalResult.goldEarned}
                    </span>
                    <span className="text-[9.5px] font-bold text-[#93c5fd]">Gold</span>
                  </div>
                  <div className="flex flex-col items-center justify-center">
                    <span className="cr-stroke-sm flex items-center gap-0.5 font-display text-lg font-extrabold text-[#60a5fa]">
                      <Trophy className="h-4 w-4 text-[#facc15]" />{' '}
                      {finalResult.trophiesDelta >= 0 ? `+${finalResult.trophiesDelta}` : finalResult.trophiesDelta}
                    </span>
                    <span className="text-[9.5px] font-bold text-[#93c5fd]">Trophäen</span>
                  </div>
                  <div className="flex flex-col items-center justify-center">
                    {finalResult.chestReward ? (
                      <img
                        src={
                          finalResult.chestReward === 'magic'
                            ? './art/chest_magic.webp'
                            : finalResult.chestReward === 'gold'
                              ? './art/chest_gold.webp'
                              : './art/chest_silver.webp'
                        }
                        alt="Truhe"
                        className="animate-chest-ready h-10 w-10 object-contain drop-shadow"
                      />
                    ) : (
                      <span className="font-display text-lg font-extrabold text-[#64748b]">—</span>
                    )}
                    <span className="text-[9.5px] font-bold text-[#93c5fd]">
                      {finalResult.chestReward === 'magic'
                        ? 'Magietruhe'
                        : finalResult.chestReward === 'gold'
                          ? 'Goldtruhe'
                          : finalResult.chestReward === 'silver'
                            ? 'Silbertruhe'
                            : 'Truhe'}
                    </span>
                  </div>
                </div>

                {seedCode && (
                  <button
                    type="button"
                    onClick={handleCopySeedResult}
                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#c084fc] bg-[#7c3aed] py-1.5 font-display text-xs font-extrabold text-white shadow"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{copiedSeed ? 'Ergebnis kopiert!' : `Seed-Score teilen (${seedCode})`}</span>
                  </button>
                )}

                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={onExit}
                    className="cr-btn-blue cr-stroke-sm flex flex-1 items-center justify-center gap-1 rounded-2xl py-2.5 font-display text-xs font-extrabold text-white"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Lobby & Truhen
                  </button>
                  {!liveRoom && finalResult.won && arenaIndex < ARENAS.length - 1 ? (
                    <button
                      type="button"
                      onClick={onNextArena}
                      className="cr-btn-gold cr-stroke-sm flex flex-1 items-center justify-center gap-1 rounded-2xl py-2.5 font-display text-xs font-extrabold text-white"
                    >
                      Nächste Arena!
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onExit}
                      className="cr-btn-gold cr-stroke-sm flex flex-1 items-center justify-center gap-1 rounded-2xl py-2.5 font-display text-xs font-extrabold text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Weiter
                    </button>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ── 3. SLEEK ROYAL NAVY 4-CARD TRAY + GLOSSY ELIXIR BAR ── */}
      <footer className="cr-bar-navy shrink-0 space-y-1.5 border-t-2 px-2 pb-[max(0.45rem,env(safe-area-inset-bottom))] pt-1.5">
        <div className="flex items-center gap-1.5">
          {/* Glossy Segmented Clash Royale Elixir Bar */}
          <div className="relative flex h-7 flex-1 items-center overflow-hidden rounded-full border-2 border-[#e879f9] bg-[#1e0b2e] shadow-inner">
            <div
              className="relative h-full bg-gradient-to-r from-[#9333ea] via-[#d946ef] to-[#f472b6] transition-all duration-100"
              style={{ width: `${(elixir / 10) * 100}%` }}
            >
              <div className="absolute inset-x-0 top-0.5 h-2 rounded-full bg-white/30" />
            </div>
            <div className="pointer-events-none absolute inset-0 grid grid-cols-10">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div key={idx} className="border-r border-black/30 last:border-r-0" />
              ))}
            </div>
            <div className="cr-stroke-sm pointer-events-none absolute inset-0 flex items-center justify-between px-2.5 font-display text-xs font-extrabold text-white">
              <span className="flex items-center gap-1">
                <Droplets className="h-3.5 w-3.5 fill-[#f0abfc] text-[#f0abfc]" />
                {elixirFloor}/10 {hudSnap.doubleElixir ? '⚡2×' : ''}
              </span>
              <span className="text-[9.5px] text-[#fde047]">
                {selectedLane === 'left' ? '◀ Links' : 'Rechts ▶'}
              </span>
            </div>
          </div>

          {/* 1-Elixir Hand Reshuffle */}
          <button
            type="button"
            disabled={elixir < 1 || Boolean(activeQuiz) || Boolean(hudSnap.winner)}
            onClick={handleShuffleHand}
            title="Hand neu mischen (1 Elixier)"
            className="cr-stroke-sm flex h-7 shrink-0 items-center gap-0.5 rounded-full border-2 border-[#93c5fd] bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] px-2 font-mono text-[10px] font-extrabold text-white shadow transition active:scale-90 disabled:opacity-40"
          >
            <RefreshCw className="h-3 w-3" />
            <span>1💧</span>
          </button>

          {/* Ultimate Charge Button */}
          <button
            type="button"
            id="btn-clash-ult"
            disabled={ultCharge < 100 || Boolean(activeQuiz) || Boolean(hudSnap.winner)}
            onClick={handleFireUlt}
            className={`relative flex h-7 shrink-0 items-center gap-1 overflow-hidden rounded-full border-2 px-2.5 font-display text-[11px] font-extrabold transition active:scale-90 ${
              ultCharge >= 100
                ? 'cr-stroke-sm animate-pulse border-[#fef08a] bg-gradient-to-b from-[#facc15] to-[#ea580c] text-white shadow-[0_0_18px_rgba(250,204,21,0.85)]'
                : 'border-[#3b63ad] bg-[#0b162d] text-[#93c5fd]'
            }`}
          >
            {ultCharge < 100 && (
              <div
                className="pointer-events-none absolute inset-y-0 left-0 bg-[#f59e0b]/45 transition-all"
                style={{ width: `${ultCharge}%` }}
              />
            )}
            <Zap className="relative z-10 h-3.5 w-3.5 text-[#fde047]" />
            <span className="relative z-10">{ultCharge >= 100 ? 'ULT!' : `${ultCharge}%`}</span>
          </button>
        </div>

        {/* 4 GLOSSY COLLECTIBLE CLASH ROYALE HAND CARDS + NÄCHSTE PREVIEW */}
        <div className="grid grid-cols-[1fr_1fr_1fr_1fr_50px] items-stretch gap-1.5">
          {slots.map((cardId, idx) => {
            const card = CLASH_CARDS[cardId];
            if (!card) return null;
            const lvl = getCardLevel(profile, cardId);
            const stats = getCardEffectiveStats(cardId, lvl);
            const affordable = elixir >= card.elixir;
            const chargeRatio = Math.min(1, elixir / card.elixir);
            const isBlue = card.discipline === 'linalg';
            const isLiveCounter =
              affordable && counterHint && card.counterClass === counterHint.counterWith;

            const cardTheme = !affordable
              ? 'border-[#334155] bg-gradient-to-b from-[#1e293b] to-[#0f172a] text-[#94a3b8] opacity-80'
              : isLiveCounter
                ? 'border-[#4ade80] bg-gradient-to-b from-[#166534] via-[#14532d] to-[#052e16] text-white ring-2 ring-[#4ade80] shadow-[0_4px_0_#14532d,0_0_14px_rgba(74,222,128,0.5)]'
                : card.rarity === 'legendary'
                  ? 'border-[#f0abfc] bg-gradient-to-b from-[#701a75] via-[#4c1d95] to-[#1e1b4b] text-white shadow-[0_4px_0_#3b0764]'
                  : card.rarity === 'epic'
                    ? 'border-[#c084fc] bg-gradient-to-b from-[#581c87] via-[#3b0764] to-[#172554] text-white shadow-[0_4px_0_#2e1065]'
                    : isBlue
                      ? 'border-[#60a5fa] bg-gradient-to-b from-[#1d4ed8] via-[#1e3a8a] to-[#0f1d3d] text-white shadow-[0_4px_0_#0b162d]'
                      : 'border-[#fbbf24] bg-gradient-to-b from-[#d97706] via-[#92400e] to-[#451a03] text-white shadow-[0_4px_0_#290f02]';

            return (
              <motion.button
                key={`${cardId}_${idx}`}
                whileTap={affordable ? { scale: 0.92, y: -4 } : undefined}
                animate={{ y: affordable ? -2 : 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                type="button"
                disabled={Boolean(activeQuiz) || Boolean(hudSnap.winner)}
                onClick={() => handleSelectCard(idx)}
                className={`relative flex h-[112px] flex-col justify-between overflow-hidden rounded-2xl border-[2.5px] p-1 text-center ${cardTheme}`}
              >
                {!affordable && (
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 z-20 bg-[#050b18]/65 transition-all duration-100"
                    style={{ height: `${(1 - chargeRatio) * 100}%` }}
                  />
                )}

                <div className="relative z-10 flex items-center justify-between">
                  <span className="cr-stroke-sm flex h-5 w-5 items-center justify-center rounded-full border border-[#f5d0fe] bg-gradient-to-b from-[#d946ef] to-[#7e22ce] font-display text-[10.5px] font-extrabold text-white shadow">
                    {card.elixir}
                  </span>
                  {isLiveCounter ? (
                    <span className="rounded-md bg-[#22c55e] px-1 font-mono text-[7.5px] font-extrabold text-white shadow">
                      KONTER
                    </span>
                  ) : (
                    <span className="text-[10px]" title={COUNTER_INFO[card.counterClass].label}>
                      {COUNTER_INFO[card.counterClass].emoji}
                    </span>
                  )}
                </div>

                {/* REAL 2.5D ILLUSTRATED TROOP / SPELL PORTRAIT */}
                <div className="relative z-10 flex flex-col items-center leading-tight">
                  <img
                    src={card.artPath}
                    alt={card.shortName}
                    className="h-12 w-12 object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.65)]"
                  />
                  <span className="cr-stroke-sm mt-0.5 w-full truncate font-display text-[10px] font-extrabold text-white">
                    {card.shortName}
                  </span>
                </div>

                <div
                  className={`relative z-10 rounded-lg px-1 py-0.2 font-mono text-[9px] font-extrabold text-white shadow-inner ${
                    stats.shield > 0 && stats.damage === 0
                      ? 'bg-[#16a34a]'
                      : 'bg-black/40 text-[#fde047]'
                  }`}
                >
                  {stats.shield > 0 && stats.damage === 0
                    ? `🛡️+${stats.shield}`
                    : `⚔️${stats.damage}`}
                </div>
              </motion.button>
            );
          })}

          <div className="flex flex-col items-center justify-between rounded-2xl border-2 border-[#335394] bg-[#0b162d] p-1 text-center shadow-inner">
            <span className="font-mono text-[7px] font-extrabold uppercase text-[#93c5fd]">Nächste</span>
            {nextCard && (
              <>
                <img src={nextCard.artPath} alt={nextCard.shortName} className="h-8 w-8 object-contain" />
                <span className="w-full truncate font-display text-[8px] font-bold text-white">
                  {nextCard.shortName}
                </span>
                <span className="rounded-full bg-[#9333ea] px-1.5 font-mono text-[8px] font-extrabold text-white">
                  {nextCard.elixir}
                </span>
              </>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};
