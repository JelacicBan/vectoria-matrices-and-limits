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
  Gift,
  RotateCcw,
  Shield,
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
  getCardEffectiveStats,
  getCardLevel,
  type ChestTier,
  type PlayerProfile,
} from '../game/clashDeck';
import {
  createLaneSimState,
  deployPlayerCard,
  deployUltimateStrike,
  pickSmartLane,
  stepLaneBattle,
  type LaneEvent,
  type LaneSide,
  type LaneSimState,
  type TowerState,
} from '../game/laneEngine';
import {
  createSeededRng,
  generateTaskForCard,
  type MathTask,
  type MathTaskOption,
  type TaskTopic,
} from '../math/taskGenerator';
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

interface BeamEffect {
  lane: LaneSide;
  kind: 'laser' | 'bolt' | 'ult';
  t: number;
  duration: number;
}

const HERO_ART: Record<PlayerProfile['selectedHero'], string> = {
  spectral_vanguard: './art/hero_knight.webp',
  series_architect: './art/hero_mage.webp',
  mixed_exam: './art/hero_scholar.webp',
};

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

  // Deterministic RNG if playing a Freunde-Seed-Challenge!
  const taskRngRef = useRef<() => number>(
    seedCode ? createSeededRng(seedCode.trim().toUpperCase()) : Math.random,
  );

  const [sim, setSim] = useState<LaneSimState>(() => createLaneSimState(arenaIndex, profile.level));
  const [selectedLane, setSelectedLane] = useState<LaneSide>('left');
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

  // Clash Royale 4-card active hand + 4-card cycle queue (guaranteed 8 unique cards)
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

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const beamsRef = useRef<BeamEffect[]>([]);

  const pushFloat = useCallback(
    (xPct: number, yPct: number, text: string, tone: FloatingBanner['tone'], big?: boolean) => {
      const id = floatIdRef.current++;
      setFloats((prev) => [...prev.slice(-6), { id, xPct, yPct, text, tone, big }]);
      window.setTimeout(() => {
        setFloats((prev) => prev.filter((f) => f.id !== id));
      }, big ? 1150 : 820);
    },
    [],
  );

  const handleSimEvents = useCallback(
    (events: LaneEvent[]) => {
      for (const ev of events) {
        const laneX = ev.lane === 'right' ? 76 : ev.lane === 'left' ? 24 : 50;
        if (ev.kind === 'double_elixir') {
          sfx.playLevelUp();
          triggerHaptic('crit');
          setDoubleBanner(true);
          window.setTimeout(() => setDoubleBanner(false), 2400);
        } else if (ev.kind === 'tower_destroyed') {
          sfx.playTowerCrash();
          triggerHaptic('tower');
          const yPct = ev.side === 'enemy' ? (ev.tower === 'king' ? 12 : 25) : ev.tower === 'king' ? 88 : 75;
          pushFloat(
            ev.tower === 'king' ? 50 : laneX,
            yPct,
            ev.side === 'enemy' ? '👑 TURM ZERSTÖRT!' : '💥 TURM GEFALLEN!',
            ev.side === 'enemy' ? 'gold' : 'crimson',
            true,
          );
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
            beamsRef.current.push({ lane: ev.lane ?? 'left', kind: 'bolt', t: 0, duration: 360 });
            if (ev.amount) {
              pushFloat(
                ev.tower === 'king' ? 50 : laneX,
                ev.tower === 'king' ? 14 : 26,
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

  // Android Hardware Back Button support (exits Battle cleanly to Home Hub)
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

  // Main 2-Lane Simulation + Live Elixir Loop (Pauses cleanly during Math Quiz!)
  const activeQuizRef = useRef<ActiveQuiz | null>(null);
  activeQuizRef.current = activeQuiz;
  const winnerRef = useRef<LaneSimState['winner']>(null);
  winnerRef.current = sim.winner;

  useEffect(() => {
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dtSec = Math.min(0.12, (now - last) / 1000);
      last = now;

      if (winnerRef.current) return;

      if (activeQuizRef.current) {
        if (!activeQuizRef.current.answeredOptionId) {
          setQuizElapsed((now - activeQuizRef.current.startedAt) / 1000);
        }
        return; // Pause Arena & Elixir while thinking!
      }

      setSim((prev) => {
        const { state: next, events } = stepLaneBattle(prev, dtSec);
        if (events.length > 0) {
          window.setTimeout(() => handleSimEvents(events), 0);
        }
        // Elixir regens 2× faster in final 30 seconds!
        const elixirRate = next.doubleElixir ? 1.05 : 0.56;
        setElixir((e) => Math.min(10, e + dtSec * elixirRate));
        return next;
      });
    }, 65);

    return () => window.clearInterval(timer);
  }, [handleSimEvents]);

  // Handle Battle End -> Calculate Crowns, Trophies, Chest & Elo!
  useEffect(() => {
    if (!sim.winner || finishedRef.current) return;
    finishedRef.current = true;
    setActiveQuiz(null);

    const won = sim.winner === 'player';
    if (won) {
      sfx.playVictory();
      triggerHaptic('tower');
    } else {
      sfx.playSingularBuzz();
      triggerHaptic('error');
    }

    const crowns = won ? Math.max(1, sim.playerCrowns) : sim.playerCrowns;
    const baseGold = won ? arena.rewardGold + crowns * 15 : 18 + solvedCount * 3;
    const goldEarned = Math.round((baseGold + bonusProGold) * (isRevenge ? 2 : 1));
    const trophiesDelta = won ? 26 + crowns * 4 : -Math.min(12, Math.floor(profile.trophies * 0.1));
    const chestReward: ChestTier | undefined = won
      ? crowns === 3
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
      xpEarned: won ? 65 + arenaIndex * 20 : 25,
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
  }, [
    sim.winner,
    sim.playerCrowns,
    arena.rewardGold,
    arenaIndex,
    bonusProGold,
    isRevenge,
    solvedCount,
    totalCount,
    fastCritCount,
    maxStreak,
    profile.trophies,
    seedCode,
    onFinish,
  ]);

  // Canvas Beam & Laser VFX Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
          canvas.width = Math.round(rect.width * dpr);
          canvas.height = Math.round(rect.height * dpr);
        }
        ctx.save();
        ctx.scale(dpr, dpr);
        const w = rect.width;
        const h = rect.height;
        ctx.clearRect(0, 0, w, h);

        const nextBeams: BeamEffect[] = [];
        for (const b of beamsRef.current) {
          b.t += dt / b.duration;
          const t = Math.min(1, b.t);
          const x = b.lane === 'left' ? w * 0.24 : w * 0.76;
          const alpha = 1 - t * 0.85;

          ctx.save();
          ctx.strokeStyle =
            b.kind === 'laser'
              ? `rgba(250, 204, 21, ${alpha})`
              : `rgba(56, 189, 248, ${alpha})`;
          ctx.shadowColor = b.kind === 'laser' ? '#f59e0b' : '#2563eb';
          ctx.shadowBlur = b.kind === 'laser' ? 28 : 18;
          ctx.lineWidth = (b.kind === 'laser' ? 18 : 11) * alpha;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x, h * 0.76);
          ctx.lineTo(x, h * 0.24);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
          ctx.lineWidth = 4 * alpha;
          ctx.beginPath();
          ctx.moveTo(x, h * 0.76);
          ctx.lineTo(x, h * 0.24);
          ctx.stroke();
          ctx.restore();

          if (b.t < 1) nextBeams.push(b);
        }
        beamsRef.current = nextBeams;
        ctx.restore();
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Tap a card from the 4-card Clash Royale tray -> Opens its Math Task!
  const handleSelectCard = (slotIndex: number) => {
    if (activeQuiz || sim.winner) return;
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

    // Adaptive Klausur-Profi difficulty when Elo >= 1060, streak >= 3, or Arena >= 3!
    const hardMode = arenaIndex >= 2 || profile.elo >= 1060 || streak >= 3;
    const laneToUse = manualLanePinned ? selectedLane : pickSmartLane(sim);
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

  // Answer the active Math Task -> Deploys Unit/Spell onto the chosen bridge!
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

    // Deduct Elixir (+1 refund on fast Super-Crit!)
    const cost = card?.elixir ?? 3;
    setElixir((e) => Math.min(10, Math.max(0, e - cost + (outcome === 'super_crit' ? 1 : 0))));
    if (option.isCorrect) {
      setUltCharge((u) => Math.min(100, u + (outcome === 'super_crit' ? 30 : 20)));
    }

    // Cycle card atomically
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
      prev
        ? { ...prev, answeredOptionId: option.id, outcome, resultLabel }
        : null,
    );

    const delayMs = outcome === 'wrong' ? 1350 : 620;
    window.setTimeout(() => {
      setActiveQuiz(null);
      setSim((prev) => {
        const { state: next, events } = deployPlayerCard(
          prev,
          playedCardId,
          level,
          deployLane,
          mult,
          outcome === 'super_crit',
        );
        if (events.length > 0) handleSimEvents(events);
        return next;
      });
    }, delayMs);
  };

  const handleFireUlt = () => {
    if (ultCharge < 100 || activeQuiz || sim.winner) return;
    setUltCharge(0);
    sfx.playOverdriveUlt();
    triggerHaptic('tower');
    setSim((prev) => {
      const { state: next, events } = deployUltimateStrike(prev, profile.level);
      if (events.length > 0) handleSimEvents(events);
      return next;
    });
  };

  const handleCopySeedResult = () => {
    if (!finalResult || !seedCode) return;
    const acc = finalResult.totalCount > 0 ? Math.round((finalResult.solvedCount / finalResult.totalCount) * 100) : 100;
    const text = `⚔️ VECTORIA Seed-Duell [${seedCode}]: ${finalResult.won ? 'SIEG' : 'KAMPF'} · ${finalResult.crowns}👑 · ${finalResult.solvedCount}/${finalResult.totalCount} (${acc}%) · Schlag mich!`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedSeed(true);
    window.setTimeout(() => setCopiedSeed(false), 1800);
  };

  const nextCard = CLASH_CARDS[queue[0]];
  const elixirFloor = Math.floor(elixir);
  const bonusPct = activeQuiz
    ? Math.max(0, Math.min(100, (1 - quizElapsed / activeQuiz.task.bonusSeconds) * 100))
    : 100;

  const renderTower = (t: TowerState, side: 'enemy' | 'player') => {
    const destroyed = t.hp <= 0;
    const pct = Math.max(0, Math.min(100, (t.hp / Math.max(1, t.maxHp)) * 100));
    const isKing = t.slot === 'king';
    return (
      <div className="flex flex-col items-center">
        <div
          className={`relative flex items-center justify-center rounded-xl border-2 shadow-lg transition ${
            destroyed
              ? 'h-9 w-9 border-[#57534e] bg-[#292524]/80 opacity-65'
              : side === 'enemy'
                ? isKing
                  ? 'h-12 w-12 border-[#fde047] bg-gradient-to-b from-[#dc2626] to-[#7f1d1d]'
                  : 'h-10 w-10 border-[#fca5a5] bg-gradient-to-b from-[#ef4444] to-[#991b1b]'
                : isKing
                  ? 'h-12 w-12 border-[#fde047] bg-gradient-to-b from-[#2563eb] to-[#1e3a8a]'
                  : 'h-10 w-10 border-[#93c5fd] bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8]'
          }`}
        >
          {destroyed ? (
            <span className="text-base">💨</span>
          ) : isKing ? (
            <img
              src={side === 'enemy' ? arena.bossArt : HERO_ART[profile.selectedHero]}
              alt={side}
              className="h-11 w-11 object-contain drop-shadow"
            />
          ) : (
            <span className="text-lg">{side === 'enemy' ? '🏯' : '🏰'}</span>
          )}
          {!destroyed && t.shield > 0 && (
            <span className="absolute -right-2 -top-2 flex items-center gap-0.5 rounded-full border border-[#86efac] bg-[#15803d] px-1 font-mono text-[8.5px] font-extrabold text-white shadow">
              <Shield className="h-2.5 w-2.5" />
              {t.shield}
            </span>
          )}
        </div>

        {!destroyed && (
          <div className="mt-0.5 w-14 overflow-hidden rounded-full border border-black/70 bg-[#1a1008] shadow">
            <div
              className={`h-2 transition-all duration-200 ${
                side === 'enemy'
                  ? 'bg-gradient-to-r from-[#dc2626] to-[#f97316]'
                  : 'bg-gradient-to-r from-[#16a34a] to-[#4ade80]'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
        {!destroyed && (
          <span className="mt-0.2 font-mono text-[8.5px] font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            {t.hp}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-[490px] flex-col overflow-hidden bg-[#2b1a0c] shadow-[0_0_60px_rgba(0,0,0,0.75)]">
      {/* ── 1. SLIM CLASH ROYALE TOP HUD (42px) ─────────────────── */}
      <header className="panel-iron flex h-11 shrink-0 items-center justify-between gap-1.5 px-2">
        <button
          type="button"
          onClick={onExit}
          className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-[#fde047] bg-[#2563eb] text-white shadow"
          title="Zurück"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        {/* Live Crown Score + Match Clock */}
        <div className="flex items-center gap-1.5">
          <span className="flex items-center gap-0.5 rounded-lg border border-[#93c5fd] bg-[#1e40af] px-2 py-0.5 font-display text-xs font-extrabold text-white">
            <Crown className="h-3.5 w-3.5 fill-[#fde047] text-[#fde047]" /> {sim.playerCrowns}
          </span>

          <span
            className={`rounded-lg border-2 px-2 py-0.5 font-mono text-xs font-extrabold ${
              sim.doubleElixir
                ? 'animate-pulse border-[#f0abfc] bg-[#9333ea] text-white'
                : 'border-[#b88940] bg-[#291a0e] text-[#fef08a]'
            }`}
          >
            {sim.doubleElixir ? '⚡2× ' : ''}
            {formatClock(sim.timeLeft)}
          </span>

          <span className="flex items-center gap-0.5 rounded-lg border border-[#fca5a5] bg-[#991b1b] px-2 py-0.5 font-display text-xs font-extrabold text-white">
            {sim.enemyCrowns} <Crown className="h-3.5 w-3.5 text-[#fca5a5]" />
          </span>
        </div>

        <div className="flex items-center gap-1">
          {streak >= 2 && (
            <span className="flex items-center gap-0.5 rounded-full border border-[#fef08a] bg-[#ea580c] px-1.5 py-0.5 font-display text-[10px] font-extrabold text-white">
              <Flame className="h-3 w-3 fill-[#fef08a]" /> {streak}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleAudio}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#8a6035] bg-[#291a0e] text-[#fde047]"
            aria-label="Ton"
          >
            {audioOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-[#8a6d4b]" />}
          </button>
        </div>
      </header>

      {/* ── 2. VERTICAL 2-LANE, 3-TOWER CLASH ARENA (ZERO SCROLL!) ── */}
      <main
        className="relative min-h-0 flex-1 overflow-hidden select-none"
        onClick={(e) => {
          if (activeQuiz || sim.winner) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = (e.clientX - rect.left) / rect.width;
          const side: LaneSide = relX < 0.5 ? 'left' : 'right';
          setSelectedLane(side);
          setManualLanePinned(true);
          triggerHaptic('tap');
        }}
      >
        {/* Sunlit Royal Arena Backdrop */}
        <img
          src="./art/dungeon_arena.jpg"
          alt="Clash Royale Arena"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover brightness-[0.98] saturate-[1.06]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#3b0f0f]/30 via-transparent to-[#0f254a]/35" />

        {/* Central River (y=50%) + 2 Wooden/Stone Clash Royale Bridges */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-5 -translate-y-1/2 border-y-2 border-[#7dd3fc]/65 bg-gradient-to-r from-[#0284c7]/75 via-[#38bdf8]/80 to-[#0284c7]/75 shadow-inner" />

        {/* Left & Right Highlightable Lane Strips + Bridges */}
        {(['left', 'right'] as LaneSide[]).map((lane) => {
          const isPicked = selectedLane === lane;
          return (
            <div
              key={lane}
              className={`pointer-events-none absolute inset-y-[18%] w-[34%] -translate-x-1/2 rounded-2xl border-2 transition ${
                lane === 'left' ? 'left-[24%]' : 'left-[76%]'
              } ${
                isPicked
                  ? 'border-[#fde047]/70 bg-[#fde047]/10 shadow-[inset_0_0_18px_rgba(253,224,71,0.22)]'
                  : 'border-white/10 bg-black/5'
              }`}
            >
              {/* Bridge Plank */}
              <div className="absolute left-1/2 top-1/2 h-8 w-14 -translate-x-1/2 -translate-y-1/2 rounded-md border-2 border-[#78350f] bg-gradient-to-b from-[#d97706] to-[#92400e] shadow-md" />
              {isPicked && (
                <span className="absolute left-1/2 top-[60%] -translate-x-1/2 rounded-full bg-[#2a170a]/85 px-2 py-0.2 font-mono text-[8px] font-extrabold text-[#fef08a]">
                  {lane === 'left' ? '◀ SPUR' : 'SPUR ▶'}
                </span>
              )}
            </div>
          );
        })}

        {/* Mode Pill (Seed or Fehler-Rache) */}
        {(seedCode || isRevenge) && (
          <div className="pointer-events-none absolute left-1/2 top-1 z-20 -translate-x-1/2">
            <span className="rounded-full border border-[#fde047] bg-[#7c3aed]/90 px-2.5 py-0.5 font-mono text-[9px] font-extrabold text-white shadow">
              {seedCode ? `🎯 SEED: ${seedCode}` : '🔥 FEHLER-RACHE (2× GOLD!)'}
            </span>
          </div>
        )}

        {/* ── 3 ENEMY TOWERS (TOP) ── */}
        <div className="pointer-events-none absolute left-1/2 top-[3%] z-10 -translate-x-1/2">
          {renderTower(sim.enemyTowers.king, 'enemy')}
        </div>
        <div className="pointer-events-none absolute left-[24%] top-[19%] z-10 -translate-x-1/2">
          {renderTower(sim.enemyTowers.left, 'enemy')}
        </div>
        <div className="pointer-events-none absolute left-[76%] top-[19%] z-10 -translate-x-1/2">
          {renderTower(sim.enemyTowers.right, 'enemy')}
        </div>

        {/* ── 3 PLAYER TOWERS (BOTTOM) ── */}
        <div className="pointer-events-none absolute bottom-[19%] left-[24%] z-10 -translate-x-1/2">
          {renderTower(sim.playerTowers.left, 'player')}
        </div>
        <div className="pointer-events-none absolute bottom-[19%] left-[76%] z-10 -translate-x-1/2">
          {renderTower(sim.playerTowers.right, 'player')}
        </div>
        <div className="pointer-events-none absolute bottom-[3%] left-1/2 z-10 -translate-x-1/2">
          {renderTower(sim.playerTowers.king, 'player')}
        </div>

        {/* ── LIVE MARCHING UNITS ON BOTH LANES! ── */}
        <div className="pointer-events-none absolute inset-0 z-20">
          {sim.units.map((u) => {
            const xPct = u.lane === 'left' ? 24 : 76;
            const hpPct = Math.max(0, Math.min(100, (u.hp / Math.max(1, u.maxHp)) * 100));
            return (
              <div
                key={u.id}
                style={{
                  left: `${xPct}%`,
                  top: `${u.y}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute flex flex-col items-center transition-[top] duration-75"
              >
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-lg shadow-lg ${
                    u.side === 'player'
                      ? u.isSuper
                        ? 'border-[#fef08a] bg-gradient-to-b from-[#facc15] to-[#ea580c] shadow-[0_0_16px_rgba(250,204,21,0.9)]'
                        : 'border-[#93c5fd] bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8]'
                      : 'border-[#fca5a5] bg-gradient-to-b from-[#ef4444] to-[#991b1b]'
                  }`}
                >
                  {u.emoji}
                </div>
                <div className="-mt-1 h-1.5 w-9 overflow-hidden rounded-full border border-black/70 bg-black">
                  <div
                    className={u.side === 'player' ? 'h-full bg-[#4ade80]' : 'h-full bg-[#f87171]'}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Spell Beam & Laser Canvas */}
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-25 h-full w-full" />

        {/* ⚡ 2× ELIXIER Banner */}
        <AnimatePresence>
          {doubleBanner && (
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1.05, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              className="pointer-events-none absolute left-1/2 top-1/2 z-35 -translate-x-1/2 -translate-y-1/2 rounded-2xl border-4 border-[#fef08a] bg-gradient-to-r from-[#9333ea] via-[#d946ef] to-[#9333ea] px-5 py-2 text-center font-display text-2xl font-extrabold text-white shadow-2xl"
            >
              ⚡ 2× ELIXIER!
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Damage / Crown Numbers */}
        <div className="pointer-events-none absolute inset-0 z-30">
          <AnimatePresence>
            {floats.map((f) => (
              <motion.div
                key={f.id}
                initial={{ opacity: 0, y: 10, scale: 0.6 }}
                animate={{ opacity: 1, y: -22, scale: f.big ? 1.15 : 1 }}
                exit={{ opacity: 0, y: -44 }}
                style={{ left: `${f.xPct}%`, top: `${f.yPct}%`, transform: 'translate(-50%, -50%)' }}
                className="absolute whitespace-nowrap font-display font-extrabold"
              >
                <span
                  className={`${f.big ? 'text-xl' : 'text-lg'} ${
                    f.tone === 'gold'
                      ? 'text-[#fef08a]'
                      : f.tone === 'emerald'
                        ? 'text-[#4ade80]'
                        : f.tone === 'crimson'
                          ? 'text-[#fb7185]'
                          : 'text-[#38bdf8]'
                  }`}
                  style={{
                    textShadow:
                      '0 2px 0 #1f1208, 0 -2px 0 #1f1208, 2px 0 0 #1f1208, -2px 0 0 #1f1208',
                  }}
                >
                  {f.text}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* ── ACTIVE MATH QUIZ POPUP (2-Button Blitz OR 4-Button Standard) ── */}
        <AnimatePresence>
          {activeQuiz && (
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-0 z-40 flex items-center justify-center bg-black/58 p-3 backdrop-blur-[2px]"
            >
              <div className="w-full max-w-[395px] overflow-hidden rounded-2xl border-[3px] border-[#fde047] bg-gradient-to-b from-[#fffdf4] to-[#f4dfb6] p-3 text-[#2b1a0c] shadow-2xl">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 rounded-full bg-[#2563eb] px-2.5 py-0.5 font-display text-[11px] font-bold text-white">
                    <span>{CLASH_CARDS[activeQuiz.cardId]?.emoji}</span>
                    <span>{CLASH_CARDS[activeQuiz.cardId]?.name}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    {activeQuiz.task.isKlausurPro && (
                      <span className="rounded-full bg-[#9333ea] px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-white">
                        +12g PRO
                      </span>
                    )}
                    <span className="rounded-full bg-[#b45309] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#fef08a]">
                      {activeQuiz.task.topicBadge}
                    </span>
                  </div>
                </div>

                {/* Speed Bonus Bar */}
                <div className="mt-2">
                  <div className="flex items-center justify-between font-mono text-[9.5px] font-bold text-[#785129]">
                    <span>⚡ Schnell-Bonus (×1.45 CRIT + 1 Elixier)</span>
                    <span>{bonusPct > 0 ? 'AKTIV!' : 'Normal'}</span>
                  </div>
                  <div className="mt-0.5 h-2 w-full overflow-hidden rounded-full bg-[#d6b78d]">
                    <div
                      className="h-full bg-gradient-to-r from-[#f59e0b] to-[#facc15] transition-all duration-75"
                      style={{ width: `${bonusPct}%` }}
                    />
                  </div>
                </div>

                <p className="mt-2 text-center font-display text-sm font-bold leading-snug text-[#2b1a0c]">
                  {activeQuiz.task.prompt}
                </p>

                <div className="my-2 flex min-h-[60px] items-center justify-center rounded-xl border-2 border-[#d4aa63] bg-white px-2.5 py-2 text-base text-[#1f1208] shadow-inner">
                  <KaTeXMath latex={activeQuiz.task.formulaLatex} />
                </div>

                {/* 2 Giant Buttons for Wahr/Falsch OR 2×2 Grid */}
                <div className="grid grid-cols-2 gap-2">
                  {activeQuiz.task.options.map((opt) => {
                    const answered = Boolean(activeQuiz.answeredOptionId);
                    const isPicked = activeQuiz.answeredOptionId === opt.id;
                    let btnCls = activeQuiz.task.isTrueFalse
                      ? opt.id === 'tf_true'
                        ? 'border-[#86efac] border-b-[#166534] bg-gradient-to-b from-[#22c55e] to-[#16a34a] text-white'
                        : 'border-[#fca5a5] border-b-[#991b1b] bg-gradient-to-b from-[#ef4444] to-[#dc2626] text-white'
                      : 'border-[#93c5fd] border-b-[#1e40af] bg-gradient-to-b from-[#3b82f6] to-[#2563eb] text-white hover:brightness-110';

                    if (answered) {
                      if (opt.isCorrect) {
                        btnCls =
                          'border-[#86efac] border-b-[#166534] bg-gradient-to-b from-[#22c55e] to-[#16a34a] text-white ring-2 ring-[#fef08a]';
                      } else if (isPicked && !opt.isCorrect) {
                        btnCls =
                          'border-[#fca5a5] border-b-[#991b1b] bg-gradient-to-b from-[#ef4444] to-[#dc2626] text-white';
                      } else {
                        btnCls = 'border-[#c4a678] border-b-[#8a6d43] bg-[#e5d2ad] text-[#6b4c28] opacity-60';
                      }
                    }

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={answered}
                        onClick={() => handleAnswerOption(opt)}
                        className={`flex items-center justify-center rounded-xl border-2 border-b-4 px-2 py-2 font-display text-base font-extrabold shadow transition active:translate-y-[2px] ${
                          activeQuiz.task.isTrueFalse ? 'min-h-[58px]' : 'min-h-[48px]'
                        } ${btnCls}`}
                      >
                        <KaTeXMath latex={opt.latex} />
                      </button>
                    );
                  })}
                </div>

                {activeQuiz.answeredOptionId && (
                  <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`mt-2 rounded-xl border-2 p-2 text-center ${
                      activeQuiz.outcome === 'wrong'
                        ? 'border-[#ef4444] bg-[#fee2e2] text-[#7f1d1d]'
                        : 'border-[#22c55e] bg-[#dcfce7] text-[#14532d]'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1 font-display text-xs font-extrabold">
                      {activeQuiz.outcome === 'wrong' ? (
                        <XCircle className="h-4 w-4 shrink-0" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                      )}
                      <span>{activeQuiz.resultLabel}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-bold">{activeQuiz.task.explanationText}</p>
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── VICTORY / DEFEAT CLASH CHEST SCREEN ── */}
        <AnimatePresence>
          {finalResult && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-0 z-50 flex items-center justify-center bg-black/72 p-4 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.85, y: 18 }}
                animate={{ scale: 1, y: 0 }}
                className="w-full max-w-[365px] rounded-2xl border-[3px] border-[#fde047] bg-gradient-to-b from-[#fffdf4] to-[#f4dfb6] p-4 text-center text-[#2b1a0c] shadow-2xl"
              >
                <div className="flex justify-center gap-2">
                  {[1, 2, 3].map((c) => (
                    <Crown
                      key={c}
                      className={`h-9 w-9 ${
                        c <= finalResult.crowns
                          ? 'fill-[#facc15] text-[#b45309] drop-shadow'
                          : 'text-[#d4bc94]'
                      }`}
                    />
                  ))}
                </div>
                <h2 className="mt-1 font-display text-2xl font-extrabold">
                  {finalResult.won ? 'ARENA-SIEG!' : 'NIEDERLAGE'}
                </h2>
                <p className="text-xs font-bold text-[#785129]">
                  {finalResult.solvedCount}/{finalResult.totalCount} Aufgaben richtig
                  {finalResult.maxStreak >= 2 ? ` · 🔥 ${finalResult.maxStreak}× Serie` : ''}
                </p>

                <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl border border-[#d4aa63] bg-white p-2">
                  <div className="flex flex-col items-center">
                    <span className="flex items-center gap-0.5 font-display text-base font-extrabold text-[#b45309]">
                      <Coins className="h-3.5 w-3.5 text-[#f59e0b]" /> +{finalResult.goldEarned}
                    </span>
                    <span className="text-[9.5px] font-bold text-[#785129]">Gold</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="flex items-center gap-0.5 font-display text-base font-extrabold text-[#2563eb]">
                      <Trophy className="h-3.5 w-3.5 text-[#f59e0b]" />{' '}
                      {finalResult.trophiesDelta >= 0 ? `+${finalResult.trophiesDelta}` : finalResult.trophiesDelta}
                    </span>
                    <span className="text-[9.5px] font-bold text-[#785129]">Trophäen</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="flex items-center gap-0.5 font-display text-base font-extrabold text-[#7c3aed]">
                      <Gift className="h-3.5 w-3.5" />{' '}
                      {finalResult.chestReward === 'gold'
                        ? 'Gold'
                        : finalResult.chestReward === 'silver'
                          ? 'Silber'
                          : '—'}
                    </span>
                    <span className="text-[9.5px] font-bold text-[#785129]">Truhe</span>
                  </div>
                </div>

                {seedCode && (
                  <button
                    type="button"
                    onClick={handleCopySeedResult}
                    className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#c084fc] bg-[#7c3aed] py-1.5 font-display text-xs font-extrabold text-white"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{copiedSeed ? 'Ergebnis kopiert!' : `Freunde-Score teilen (${seedCode})`}</span>
                  </button>
                )}

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={onExit}
                    className="flex flex-1 items-center justify-center gap-1 rounded-xl border-2 border-[#93c5fd] border-b-4 border-b-[#1e40af] bg-[#2563eb] py-2 font-display text-xs font-extrabold text-white"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Truhen & Deck
                  </button>
                  {finalResult.won && arenaIndex < ARENAS.length - 1 ? (
                    <button
                      type="button"
                      onClick={onNextArena}
                      className="flex flex-1 items-center justify-center gap-1 rounded-xl border-2 border-[#fef08a] border-b-4 border-b-[#9a3412] bg-gradient-to-b from-[#facc15] to-[#ea580c] py-2 font-display text-xs font-extrabold text-white"
                    >
                      Weiter kämpfen!
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onExit}
                      className="flex flex-1 items-center justify-center gap-1 rounded-xl border-2 border-[#fef08a] border-b-4 border-b-[#9a3412] bg-gradient-to-b from-[#facc15] to-[#ea580c] py-2 font-display text-xs font-extrabold text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Zurück
                    </button>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ── 3. BOTTOM FIXED CLASH ROYALE 4-CARD TRAY & ELIXIR BAR ── */}
      <footer className="panel-iron shrink-0 space-y-1.5 px-2 pb-[max(0.45rem,env(safe-area-inset-bottom))] pt-1.5">
        <div className="flex items-center gap-2">
          <div className="relative flex h-7 flex-1 items-center overflow-hidden rounded-full border-2 border-[#e879f9] bg-[#2a1233] shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-[#a855f7] via-[#d946ef] to-[#ec4899] transition-all duration-100"
              style={{ width: `${(elixir / 10) * 100}%` }}
            />
            <div className="pointer-events-none absolute inset-0 grid grid-cols-10">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div key={idx} className="border-r border-black/25 last:border-r-0" />
              ))}
            </div>
            <div className="pointer-events-none absolute inset-0 flex items-center justify-between px-2.5 font-display text-xs font-extrabold text-white drop-shadow">
              <span className="flex items-center gap-1">
                <Droplets className="h-3.5 w-3.5 fill-[#f0abfc] text-[#f0abfc]" />
                {elixirFloor}/10 {sim.doubleElixir ? '⚡2×' : 'Elixier'}
              </span>
              <span className="text-[9.5px] opacity-95">
                Spur: {selectedLane === 'left' ? '◀ Links' : 'Rechts ▶'}
              </span>
            </div>
          </div>

          <button
            type="button"
            id="btn-clash-ult"
            disabled={ultCharge < 100 || Boolean(activeQuiz) || Boolean(sim.winner)}
            onClick={handleFireUlt}
            className={`relative flex h-7 shrink-0 items-center gap-1 overflow-hidden rounded-full border-2 px-3 font-display text-[11px] font-extrabold transition ${
              ultCharge >= 100
                ? 'animate-pulse border-[#fef08a] bg-gradient-to-b from-[#facc15] to-[#ea580c] text-[#3b1c04] shadow-[0_0_16px_rgba(250,204,21,0.85)]'
                : 'border-[#7a562d] bg-[#26180d] text-[#f2d9aa]'
            }`}
          >
            {ultCharge < 100 && (
              <div
                className="pointer-events-none absolute inset-y-0 left-0 bg-[#f59e0b]/45"
                style={{ width: `${ultCharge}%` }}
              />
            )}
            <Zap className="relative z-10 h-3.5 w-3.5" />
            <span className="relative z-10">{ultCharge >= 100 ? 'ULT!' : `${ultCharge}%`}</span>
          </button>
        </div>

        {/* EXACT 4-CARD CLASH ROYALE GRID + "NÄCHSTE" SLOT — ZERO SCROLL! */}
        <div className="grid grid-cols-[1fr_1fr_1fr_1fr_50px] items-stretch gap-1.5">
          {slots.map((cardId, idx) => {
            const card = CLASH_CARDS[cardId];
            if (!card) return null;
            const lvl = getCardLevel(profile, cardId);
            const stats = getCardEffectiveStats(cardId, lvl);
            const affordable = elixir >= card.elixir;
            const chargeRatio = Math.min(1, elixir / card.elixir);
            const isBlue = card.discipline === 'linalg';

            const rarityBorder = !affordable
              ? 'border-[#7a5a38] bg-[#443120] text-[#cbb692] opacity-85'
              : card.rarity === 'legendary'
                ? 'border-[#f0abfc] bg-gradient-to-b from-[#fef9c3] via-[#fce7f3] to-[#e9d5ff] text-[#581c87] shadow-[0_4px_0_#7e22ce]'
                : card.rarity === 'epic'
                  ? 'border-[#c084fc] bg-gradient-to-b from-[#fffdf4] to-[#f3e8ff] text-[#581c87] shadow-[0_4px_0_#6b21a8]'
                  : isBlue
                    ? 'border-[#fde047] bg-gradient-to-b from-[#fffdf4] to-[#dbeafe] text-[#1e3a8a] shadow-[0_4px_0_#1e40af]'
                    : 'border-[#fde047] bg-gradient-to-b from-[#fffdf4] to-[#fef3c7] text-[#78350f] shadow-[0_4px_0_#b45309]';

            return (
              <button
                key={`${cardId}_${idx}`}
                type="button"
                disabled={Boolean(activeQuiz) || Boolean(sim.winner)}
                onClick={() => handleSelectCard(idx)}
                className={`relative flex h-[108px] flex-col justify-between overflow-hidden rounded-xl border-[2.5px] p-1.5 text-center transition active:scale-95 ${rarityBorder}`}
              >
                {!affordable && (
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 bg-black/55 transition-all duration-100"
                    style={{ height: `${(1 - chargeRatio) * 100}%` }}
                  />
                )}

                <div className="relative z-10 flex items-center justify-between">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#f5d0fe] bg-gradient-to-b from-[#d946ef] to-[#9333ea] font-display text-[11px] font-extrabold text-white shadow">
                    {card.elixir}
                  </span>
                  <span className="font-mono text-[8.5px] font-extrabold opacity-80">Lv.{lvl}</span>
                </div>

                <div className="relative z-10 flex flex-col items-center leading-tight">
                  <span className="text-2xl leading-none drop-shadow-sm">{card.emoji}</span>
                  <span className="mt-0.5 w-full truncate font-display text-[10px] font-extrabold">
                    {card.shortName}
                  </span>
                </div>

                <div
                  className={`relative z-10 rounded-md px-1 py-0.5 font-mono text-[9px] font-extrabold text-white ${
                    card.rarity === 'legendary'
                      ? 'bg-gradient-to-r from-[#d946ef] to-[#7c3aed]'
                      : stats.shield > 0 && stats.damage === 0
                        ? 'bg-[#16a34a]'
                        : isBlue
                          ? 'bg-[#2563eb]'
                          : 'bg-[#d97706]'
                  }`}
                >
                  {stats.shield > 0 && stats.damage === 0
                    ? `🛡️ +${stats.shield}`
                    : `⚔️ ${stats.damage}`}
                </div>
              </button>
            );
          })}

          <div className="flex flex-col items-center justify-between rounded-xl border-2 border-[#78522d] bg-[#24160c] p-1 text-center">
            <span className="font-mono text-[7px] font-extrabold uppercase text-[#d6b78d]">Nächste</span>
            {nextCard && (
              <>
                <span className="text-lg leading-none">{nextCard.emoji}</span>
                <span className="w-full truncate font-display text-[8px] font-bold text-[#fef08a]">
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
