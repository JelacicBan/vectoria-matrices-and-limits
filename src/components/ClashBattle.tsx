import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  CheckCircle2,
  Coins,
  Crown,
  Droplets,
  Flame,
  Heart,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import { sfx } from '../audio/sfx';
import { BOSSES, BOSS_ORDER } from '../data/bosses';
import { HERO_CLASSES } from '../data/rpg';
import {
  CLASH_CARDS,
  getCardEffectiveStats,
  getCardLevel,
  type PlayerProfile,
} from '../game/clashDeck';
import { generateTaskForCard, type MathTask, type MathTaskOption, type TaskTopic } from '../math/taskGenerator';
import { KaTeXMath } from './KaTeXMath';

export interface BattleResultPayload {
  won: boolean;
  arenaIndex: number;
  crowns: number;
  goldEarned: number;
  xpEarned: number;
  solvedCount: number;
  totalCount: number;
  maxStreak: number;
  topicDeltas: Partial<Record<TaskTopic, { solved: number; total: number }>>;
}

interface ClashBattleProps {
  profile: PlayerProfile;
  arenaIndex: number;
  audioOn: boolean;
  onToggleAudio: () => void;
  onFinish: (result: BattleResultPayload) => void;
  onExit: () => void;
  onNextArena: () => void;
}

interface ActiveQuiz {
  slotIndex: number;
  cardId: string;
  task: MathTask;
  startedAt: number;
  answeredOptionId: string | null;
  outcome: 'super_crit' | 'correct' | 'wrong' | null;
  resultLabel: string;
}

interface FloatingNum {
  id: number;
  target: 'boss' | 'hero';
  text: string;
  sub?: string;
  tone: 'gold' | 'cyan' | 'emerald' | 'crimson';
  big?: boolean;
}

interface VerticalProj {
  kind: 'hero_bolt' | 'hero_crit' | 'hero_shield' | 'hero_ult' | 'boss_blast';
  t: number;
  duration: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const HERO_ART: Record<PlayerProfile['selectedHero'], string> = {
  spectral_vanguard: './art/hero_knight.webp',
  series_architect: './art/hero_mage.webp',
  mixed_exam: './art/hero_scholar.webp',
};

const BOSS_ART: Record<string, string> = {
  golem: './art/boss_determinant.webp',
  determinant: './art/boss_determinant.webp',
  series: './art/boss_series.webp',
  warden: './art/boss_warden.webp',
};

function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const ClashBattle: React.FC<ClashBattleProps> = ({
  profile,
  arenaIndex,
  audioOn,
  onToggleAudio,
  onFinish,
  onExit,
  onNextArena,
}) => {
  const bossId = BOSS_ORDER[arenaIndex] ?? BOSS_ORDER[0];
  const boss = BOSSES[bossId] ?? BOSSES.nullspace_golem;
  const hero = HERO_CLASSES[profile.selectedHero];

  const heroMaxHp = hero.baseHp + (profile.level - 1) * 8;
  const bossMaxHp = Math.round(boss.baseHp * 1.15);

  // Core battle state
  const [heroHp, setHeroHp] = useState(heroMaxHp);
  const [heroShield, setHeroShield] = useState(8);
  const [bossHp, setBossHp] = useState(bossMaxHp);
  const [bossShield, setBossShield] = useState(0);
  const [elixir, setElixir] = useState(5.5); // 0..10 live Clash Royale Elixir!
  const [ultCharge, setUltCharge] = useState(20); // 0..100
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [solvedCount, setSolvedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [bossCharge, setBossCharge] = useState(0); // 0..100 -> Boss attacks at 100!
  const [intentIdx, setIntentIdx] = useState(0);
  const [battleOver, setBattleOver] = useState<'victory' | 'defeat' | null>(null);
  const [finalResult, setFinalResult] = useState<BattleResultPayload | null>(null);

  // Clash Royale 4-card active hand + 4-card cycle queue (Next = queue[0]), guaranteed 8 unique cards!
  const [deckCycle, setDeckCycle] = useState<{ slots: string[]; queue: string[] }>(() => {
    const shuffled = shuffleArray(profile.activeDeck);
    return {
      slots: shuffled.slice(0, 4),
      queue: shuffled.slice(4, 8),
    };
  });
  const { slots, queue } = deckCycle;

  // Active Math Quiz overlay when player taps a card
  const [activeQuiz, setActiveQuiz] = useState<ActiveQuiz | null>(null);
  const [quizElapsed, setQuizElapsed] = useState(0);

  // Speech bubbles & visual juice
  const [bossSpeech, setBossSpeech] = useState<string | null>('Löse Aufgaben, wenn du mich besiegen willst!');
  const [heroSpeech, setHeroSpeech] = useState<string | null>(null);
  const [bossHitShake, setBossHitShake] = useState(0);
  const [heroHitShake, setHeroHitShake] = useState(0);
  const [floats, setFloats] = useState<FloatingNum[]>([]);
  const floatIdRef = useRef(1);
  const topicDeltasRef = useRef<Partial<Record<TaskTopic, { solved: number; total: number }>>>({});
  const finishedRef = useRef(false);

  // Delayed HP hit trail bars
  const bossHpPct = Math.max(0, Math.min(100, (bossHp / Math.max(1, bossMaxHp)) * 100));
  const heroHpPct = Math.max(0, Math.min(100, (heroHp / Math.max(1, heroMaxHp)) * 100));
  const [bossTrailPct, setBossTrailPct] = useState(100);
  const [heroTrailPct, setHeroTrailPct] = useState(100);

  useEffect(() => {
    const t = window.setTimeout(() => setBossTrailPct(bossHpPct), 320);
    return () => window.clearTimeout(t);
  }, [bossHpPct]);

  useEffect(() => {
    const t = window.setTimeout(() => setHeroTrailPct(heroHpPct), 320);
    return () => window.clearTimeout(t);
  }, [heroHpPct]);

  // Canvas vertical projectile VFX
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const projsRef = useRef<VerticalProj[]>([]);
  const particlesRef = useRef<Particle[]>([]);

  const fireVerticalProj = useCallback((kind: VerticalProj['kind']) => {
    projsRef.current.push({
      kind,
      t: 0,
      duration: kind === 'hero_ult' ? 540 : 360,
    });
  }, []);

  const pushFloat = useCallback(
    (target: 'boss' | 'hero', text: string, tone: FloatingNum['tone'], sub?: string, big?: boolean) => {
      const id = floatIdRef.current++;
      setFloats((prev) => [...prev, { id, target, text, tone, sub, big }]);
      window.setTimeout(() => {
        setFloats((prev) => prev.filter((f) => f.id !== id));
      }, big ? 1150 : 880);
    },
    [],
  );

  // Live Clash Royale Elixir & Boss Attack Charge Loop (PAUSES cleanly while solving a Math Quiz!)
  const activeQuizRef = useRef<ActiveQuiz | null>(null);
  activeQuizRef.current = activeQuiz;
  const battleOverRef = useRef<'victory' | 'defeat' | null>(null);
  battleOverRef.current = battleOver;

  const bossAttackSpeed = 12 + arenaIndex * 2.2; // ~8s at Arena 1, faster at higher arenas

  const triggerBossAttack = useCallback(() => {
    const intent = boss.intents[intentIdx % boss.intents.length];
    const dmg = Math.max(8, intent.damage + arenaIndex * 2);
    fireVerticalProj('boss_blast');
    sfx.playCritImpact();
    setHeroHitShake((n) => n + 1);
    setBossSpeech(`${intent.name}! Nimm ${dmg} Schaden!`);

    setHeroShield((prevShield) => {
      const absorbed = Math.min(prevShield, dmg);
      const remaining = dmg - absorbed;
      if (remaining > 0) {
        setHeroHp((hp) => Math.max(0, hp - remaining));
        pushFloat('hero', `-${remaining}`, 'crimson', absorbed > 0 ? `${absorbed} geblockt` : intent.name);
      } else {
        pushFloat('hero', 'GEBLOCKT!', 'emerald', `Schild fing ${absorbed} ab!`);
        setHeroSpeech('Alles am Schild abgeprallt!');
      }
      return Math.max(0, prevShield - absorbed);
    });

    if (intent.shieldGain && intent.shieldGain > 0) {
      setBossShield((s) => s + intent.shieldGain!);
    }
    setIntentIdx((i) => i + 1);
  }, [boss.intents, intentIdx, arenaIndex, fireVerticalProj, pushFloat]);

  const triggerBossAttackRef = useRef(triggerBossAttack);
  triggerBossAttackRef.current = triggerBossAttack;

  useEffect(() => {
    let last = performance.now();
    const interval = window.setInterval(() => {
      const now = performance.now();
      const dtSec = Math.min(0.15, (now - last) / 1000);
      last = now;

      if (battleOverRef.current) return;

      if (activeQuizRef.current) {
        if (!activeQuizRef.current.answeredOptionId) {
          setQuizElapsed((now - activeQuizRef.current.startedAt) / 1000);
        }
        return; // Pause Elixir & Boss attack timer while thinking on the math task!
      }

      // Smooth Clash Royale Elixir regeneration (+0.52 / sec => ~1 Elixir every 1.9s)
      setElixir((e) => Math.min(10, e + dtSec * 0.52));

      // Boss attack charge bar
      setBossCharge((c) => {
        const next = c + dtSec * bossAttackSpeed;
        if (next >= 100) {
          window.setTimeout(() => triggerBossAttackRef.current(), 0);
          return 0;
        }
        return next;
      });
    }, 60);

    return () => window.clearInterval(interval);
  }, [bossAttackSpeed]);

  // Check Victory / Defeat
  useEffect(() => {
    if (finishedRef.current) return;
    if (bossHp <= 0) {
      finishedRef.current = true;
      setActiveQuiz(null);
      setBattleOver('victory');
      sfx.playVictory();
      const accuracy = totalCount > 0 ? solvedCount / totalCount : 1;
      const crowns = heroHp >= heroMaxHp * 0.65 && accuracy >= 0.75 ? 3 : heroHp >= heroMaxHp * 0.3 ? 2 : 1;
      const payload: BattleResultPayload = {
        won: true,
        arenaIndex,
        crowns,
        goldEarned: 45 + arenaIndex * 20 + crowns * 15,
        xpEarned: 60 + arenaIndex * 25,
        solvedCount,
        totalCount,
        maxStreak,
        topicDeltas: topicDeltasRef.current,
      };
      setFinalResult(payload);
      onFinish(payload);
    } else if (heroHp <= 0) {
      finishedRef.current = true;
      setActiveQuiz(null);
      setBattleOver('defeat');
      sfx.playSingularBuzz();
      const payload: BattleResultPayload = {
        won: false,
        arenaIndex,
        crowns: 0,
        goldEarned: 15 + solvedCount * 3,
        xpEarned: 20,
        solvedCount,
        totalCount,
        maxStreak,
        topicDeltas: topicDeltasRef.current,
      };
      setFinalResult(payload);
      onFinish(payload);
    }
  }, [bossHp, heroHp, heroMaxHp, arenaIndex, solvedCount, totalCount, maxStreak, onFinish]);

  // Vertical Canvas Spell VFX Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let last = performance.now();

    const burst = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 5.2;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          maxLife: 280 + Math.random() * 320,
          size: 2.2 + Math.random() * 3.4,
          color,
        });
      }
    };

    const render = (now: number) => {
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

        const cx = w * 0.5;
        const heroY = h * 0.78;
        const bossY = h * 0.23;

        const nextProjs: VerticalProj[] = [];
        for (const p of projsRef.current) {
          const prevT = p.t;
          p.t += dt / p.duration;
          const t = Math.min(1, p.t);

          if (p.kind === 'hero_bolt' || p.kind === 'hero_crit' || p.kind === 'hero_ult') {
            const isBig = p.kind === 'hero_crit' || p.kind === 'hero_ult';
            const py = heroY + (bossY - heroY) * Math.min(1, t * 1.35);
            ctx.save();
            ctx.strokeStyle =
              p.kind === 'hero_ult'
                ? `rgba(250, 204, 21, ${1 - t * 0.7})`
                : p.kind === 'hero_crit'
                  ? `rgba(251, 191, 36, ${1 - t * 0.75})`
                  : `rgba(56, 189, 248, ${1 - t * 0.8})`;
            ctx.shadowColor = isBig ? '#f59e0b' : '#2563eb';
            ctx.shadowBlur = isBig ? 28 : 16;
            ctx.lineWidth = p.kind === 'hero_ult' ? 22 : isBig ? 14 : 8;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx, heroY);
            ctx.lineTo(cx, py);
            ctx.stroke();

            ctx.strokeStyle = `rgba(255,255,255,${1 - t * 0.6})`;
            ctx.lineWidth = isBig ? 6 : 3;
            ctx.beginPath();
            ctx.moveTo(cx, heroY);
            ctx.lineTo(cx, py);
            ctx.stroke();
            ctx.restore();

            if (prevT < 0.65 && t >= 0.65) {
              burst(cx, bossY, isBig ? '#fde047' : '#38bdf8', p.kind === 'hero_ult' ? 36 : isBig ? 24 : 16);
            }
          } else if (p.kind === 'hero_shield') {
            ctx.save();
            ctx.strokeStyle = `rgba(74, 222, 128, ${1 - t})`;
            ctx.shadowColor = '#22c55e';
            ctx.shadowBlur = 20;
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(cx, heroY, 24 + t * 56, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            if (prevT < 0.15 && t >= 0.15) burst(cx, heroY, '#4ade80', 18);
          } else if (p.kind === 'boss_blast') {
            const py = bossY + (heroY - bossY) * Math.min(1, t * 1.35);
            ctx.save();
            ctx.strokeStyle = `rgba(239, 68, 68, ${1 - t * 0.7})`;
            ctx.shadowColor = '#dc2626';
            ctx.shadowBlur = 22;
            ctx.lineWidth = 11;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(cx, bossY);
            ctx.lineTo(cx, py);
            ctx.stroke();
            ctx.restore();
            if (prevT < 0.65 && t >= 0.65) burst(cx, heroY, '#f87171', 20);
          }

          if (p.t < 1) nextProjs.push(p);
        }
        projsRef.current = nextProjs;

        const nextParts: Particle[] = [];
        for (const pt of particlesRef.current) {
          pt.life += dt;
          if (pt.life >= pt.maxLife) continue;
          pt.x += pt.vx;
          pt.y += pt.vy;
          ctx.save();
          ctx.globalAlpha = 1 - pt.life / pt.maxLife;
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          nextParts.push(pt);
        }
        particlesRef.current = nextParts;

        ctx.restore();
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Tap a card from the 4-slot Clash Royale tray -> Opens its live Math Challenge!
  const handleSelectCard = (slotIndex: number) => {
    if (activeQuiz || battleOver) return;
    const cardId = slots[slotIndex];
    const card = CLASH_CARDS[cardId];
    if (!card) return;
    if (elixir < card.elixir) {
      sfx.playSingularBuzz();
      return;
    }

    sfx.playCardSnap();
    const task = generateTaskForCard(cardId, arenaIndex >= 2);
    setQuizElapsed(0);
    setActiveQuiz({
      slotIndex,
      cardId,
      task,
      startedAt: performance.now(),
      answeredOptionId: null,
      outcome: null,
      resultLabel: '',
    });
  };

  // Answer the active Math Challenge -> Fires the spell with real rewards!
  const handleAnswerOption = (option: MathTaskOption) => {
    if (!activeQuiz || activeQuiz.answeredOptionId) return;

    const card = CLASH_CARDS[activeQuiz.cardId];
    const level = getCardLevel(profile, activeQuiz.cardId);
    const { damage: baseDmg, shield: baseShd } = getCardEffectiveStats(activeQuiz.cardId, level);

    const elapsedSec = (performance.now() - activeQuiz.startedAt) / 1000;
    const isFast = elapsedSec <= activeQuiz.task.bonusSeconds;

    let outcome: ActiveQuiz['outcome'];
    let mult = 1;
    let resultLabel = '';

    if (option.isCorrect && isFast) {
      outcome = 'super_crit';
      mult = 1.5;
      resultLabel = '💥 SUPER-CRIT! ×1.5 Power & +1 Elixier!';
      sfx.playCritImpact();
      sfx.playComboPop(streak + 2);
    } else if (option.isCorrect) {
      outcome = 'correct';
      mult = 1;
      resultLabel = '✅ RICHTIG! Volle Zauber-Power!';
      sfx.playConvergenceChime();
    } else {
      outcome = 'wrong';
      mult = 0.45;
      resultLabel = '💨 Knapper Streifschuss (45%) — merk dir den Trick!';
      sfx.playSingularBuzz();
    }

    // Track per-topic mastery stats
    const topic = activeQuiz.task.topic;
    const cur = topicDeltasRef.current[topic] ?? { solved: 0, total: 0 };
    topicDeltasRef.current[topic] = {
      solved: cur.solved + (option.isCorrect ? 1 : 0),
      total: cur.total + 1,
    };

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

    // Deduct Elixir (refund +1 on Super-Crit!)
    const cost = card?.elixir ?? 3;
    setElixir((e) => Math.min(10, Math.max(0, e - cost + (outcome === 'super_crit' ? 1 : 0))));

    // Charge Ultimate
    if (option.isCorrect) {
      setUltCharge((u) => Math.min(100, u + (outcome === 'super_crit' ? 30 : 20)));
    }

    // Cycle the card Clash-Royale-style (slot gets queue[0], played card goes to back of queue!)
    const playedSlot = activeQuiz.slotIndex;
    const playedCardId = activeQuiz.cardId;
    setDeckCycle((prev) => {
      const nextCard = prev.queue[0] ?? playedCardId;
      const nextSlots = [...prev.slots];
      nextSlots[playedSlot] = nextCard;
      const nextQueue = [...prev.queue.slice(1), playedCardId];
      return { slots: nextSlots, queue: nextQueue };
    });

    // Show immediate explanation feedback, then launch the spell!
    setActiveQuiz((prev) =>
      prev
        ? {
            ...prev,
            answeredOptionId: option.id,
            outcome,
            resultLabel,
          }
        : null,
    );

    const finalDmg = Math.round(baseDmg * mult + (option.isCorrect ? Math.min(8, streak * 2) : 0));
    const finalShd = Math.round(baseShd * mult);

    const delayMs = outcome === 'wrong' ? 1450 : 760;
    window.setTimeout(() => {
      setActiveQuiz(null);
      if (finalDmg > 0) {
        fireVerticalProj(outcome === 'super_crit' ? 'hero_crit' : 'hero_bolt');
        setBossHitShake((n) => n + 1);
        setBossShield((prevBossShd) => {
          const absorbed = Math.min(prevBossShd, finalDmg);
          const hpDmg = finalDmg - absorbed;
          if (hpDmg > 0) {
            setBossHp((hp) => Math.max(0, hp - hpDmg));
          }
          pushFloat(
            'boss',
            `-${finalDmg}`,
            outcome === 'super_crit' ? 'gold' : outcome === 'wrong' ? 'cyan' : 'cyan',
            outcome === 'super_crit' ? 'SUPER-CRIT!' : card?.name,
            outcome === 'super_crit',
          );
          return Math.max(0, prevBossShd - absorbed);
        });
        if (outcome === 'super_crit') {
          setHeroSpeech('SUPER-CRIT! Perfekt gelöst!');
          setBossSpeech('AUTSCH! Genau getroffen!');
        } else if (outcome === 'wrong') {
          setBossSpeech('Haha, daneben! Beim nächsten Mal!');
        } else {
          setHeroSpeech('Treffer sitzt!');
        }
      }

      if (finalShd > 0) {
        fireVerticalProj('hero_shield');
        sfx.playShieldUp();
        setHeroShield((s) => s + finalShd);
        pushFloat('hero', `+${finalShd} 🛡️`, 'emerald', outcome === 'super_crit' ? 'MEGA-SCHILD!' : card?.name);
        if (finalDmg === 0) {
          setHeroSpeech('Mein Turm ist sicher!');
        }
      }
    }, delayMs);
  };

  // Fire Ultimate Crown Ability (0 Elixir!)
  const handleFireUlt = () => {
    if (ultCharge < 100 || activeQuiz || battleOver) return;
    setUltCharge(0);
    sfx.playOverdriveUlt();
    fireVerticalProj('hero_ult');
    setBossHitShake((n) => n + 1);
    const ultDmg = 42 + (profile.level - 1) * 5;
    setBossHp((hp) => Math.max(0, hp - ultDmg));
    setHeroShield((s) => s + 16);
    pushFloat('boss', `-${ultDmg}`, 'gold', hero.ultimateName, true);
    pushFloat('hero', '+16 🛡️', 'emerald', 'ULTIMATE!');
    setHeroSpeech(`${hero.ultimateName}!!`);
    setBossSpeech('NEIN!! Was für eine Macht!!');
  };

  const currentIntent = boss.intents[intentIdx % boss.intents.length];
  const nextCard = CLASH_CARDS[queue[0]];
  const elixirFloor = Math.floor(elixir);
  const bonusPct = activeQuiz
    ? Math.max(0, Math.min(100, (1 - quizElapsed / activeQuiz.task.bonusSeconds) * 100))
    : 100;

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-[490px] flex-col overflow-hidden bg-[#2b1a0c] shadow-[0_0_60px_rgba(0,0,0,0.75)]">
      {/* ── 1. SLIM CLASH ROYALE TOP BAR (42px) ─────────────────── */}
      <header className="panel-iron flex h-11 shrink-0 items-center justify-between gap-2 px-2.5">
        <button
          type="button"
          onClick={onExit}
          className="flex h-7 w-7 items-center justify-center rounded-lg border-2 border-[#fde047] bg-[#2563eb] text-white shadow transition hover:brightness-110"
          title="Zurück zur Arena-Auswahl"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="flex min-w-0 items-center gap-1.5">
          <span className="rounded-md border border-[#fde047] bg-[#b45309] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white">
            ARENA {arenaIndex + 1}
          </span>
          <span className="truncate font-display text-xs font-bold text-[#fff8dc]">
            {boss.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {streak >= 2 && (
            <span className="flex items-center gap-0.5 rounded-full border border-[#fef08a] bg-[#ea580c] px-2 py-0.5 font-display text-[10px] font-extrabold text-white">
              <Flame className="h-3 w-3 fill-[#fef08a]" /> {streak}×
            </span>
          )}
          <button
            type="button"
            onClick={onToggleAudio}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#8a6035] bg-[#291a0e] text-[#fde047]"
            aria-label="Ton umschalten"
          >
            {audioOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-[#8a6d4b]" />}
          </button>
        </div>
      </header>

      {/* ── 2. VERTICAL CLASH ROYALE ARENA (FLEX-1, ZERO SCROLL!) ── */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        {/* Sunlit Royal Courtyard Backdrop */}
        <img
          src="./art/dungeon_arena.jpg"
          alt="Clash Arena"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover brightness-[1.02] saturate-[1.06]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/35" />

        {/* Subtle Central Arena Bridge / Lane Line */}
        <div className="pointer-events-none absolute inset-y-[18%] left-1/2 w-24 -translate-x-1/2 rounded-full border-x-2 border-[#fde047]/35 bg-gradient-to-b from-[#dc2626]/12 via-[#fef08a]/12 to-[#2563eb]/15" />

        {/* TOP: ENEMY BOSS TOWER */}
        <div className="relative z-10 flex flex-col items-center pt-2">
          {/* Boss Tower HP Bar & Attack Charge */}
          <div className="w-[86%] max-w-[330px] rounded-xl border-2 border-[#fde047] bg-[#6e1c1c]/92 px-2.5 py-1.5 shadow-lg backdrop-blur-sm">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="flex items-center gap-1 font-display font-bold text-white">
                <Crown className="h-3.5 w-3.5 text-[#fde047]" /> {boss.name}
              </span>
              <div className="flex items-center gap-1.5">
                {bossShield > 0 && (
                  <span className="rounded bg-[#2563eb] px-1.5 py-0.2 font-mono text-[9.5px] font-extrabold text-white">
                    🛡️ {bossShield}
                  </span>
                )}
                <span className="font-mono text-[10px] font-extrabold text-[#fef08a]">
                  {bossHp}/{bossMaxHp}
                </span>
              </div>
            </div>

            <div className="relative mt-1 h-3.5 w-full overflow-hidden rounded-full border border-[#fca5a5]/70 bg-[#360d0d]">
              <div
                className="absolute inset-y-0 left-0 bg-[#fff8dc] transition-all duration-300"
                style={{ width: `${bossTrailPct}%` }}
              />
              <div
                className="relative h-full bg-gradient-to-r from-[#dc2626] via-[#ef4444] to-[#f97316] transition-all duration-200"
                style={{ width: `${bossHpPct}%` }}
              />
            </div>

            {/* Boss Live Attack Telegraph Bar */}
            <div className="mt-1 flex items-center gap-2">
              <span className="flex shrink-0 items-center gap-0.5 font-mono text-[9px] font-extrabold text-[#fef08a]">
                <Swords className="h-2.5 w-2.5" /> {currentIntent.name} ({currentIntent.damage + arenaIndex * 2})
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/45">
                <div
                  className="h-full bg-gradient-to-r from-[#f59e0b] to-[#ef4444] transition-all duration-75"
                  style={{ width: `${bossCharge}%` }}
                />
              </div>
            </div>
          </div>

          {/* Boss Sprite on Stone Pedestal */}
          <motion.div
            key={`boss_hit_${bossHitShake}`}
            animate={bossHitShake > 0 ? { x: [0, -10, 10, -5, 0], scale: [1, 0.94, 1.03, 1] } : undefined}
            transition={{ duration: 0.28 }}
            className="relative mt-1 flex flex-col items-center"
          >
            <AnimatePresence>
              {bossSpeech && !activeQuiz && (
                <motion.div
                  key={bossSpeech}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute -right-28 top-1 z-20 max-w-[140px] rounded-2xl rounded-tl-sm border-2 border-[#dc2626] bg-[#fffdf7] px-2 py-1 text-center font-display text-[10px] font-bold leading-tight text-[#7f1d1d] shadow-md"
                >
                  {bossSpeech}
                </motion.div>
              )}
            </AnimatePresence>
            <img
              src={BOSS_ART[boss.sigil] ?? './art/boss_determinant.webp'}
              alt={boss.name}
              className="animate-boss-hover relative z-10 h-[108px] w-auto object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.75)] sm:h-[126px]"
            />
            <div className="-mt-2.5 h-3.5 w-24 rounded-full bg-black/50 blur-sm" />
          </motion.div>
        </div>

        {/* BOTTOM: YOUR HERO TOWER */}
        <div className="absolute inset-x-0 bottom-2 z-10 flex flex-col items-center">
          {/* Hero Sprite */}
          <motion.div
            key={`hero_hit_${heroHitShake}`}
            animate={heroHitShake > 0 ? { x: [0, -10, 10, -4, 0] } : undefined}
            transition={{ duration: 0.26 }}
            className="relative flex flex-col items-center"
          >
            <AnimatePresence>
              {heroSpeech && !activeQuiz && (
                <motion.div
                  key={heroSpeech}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute -left-28 top-1 z-20 max-w-[140px] rounded-2xl rounded-br-sm border-2 border-[#2563eb] bg-[#fffdf7] px-2 py-1 text-center font-display text-[10px] font-bold leading-tight text-[#1e3a8a] shadow-md"
                >
                  {heroSpeech}
                </motion.div>
              )}
            </AnimatePresence>
            {heroShield > 0 && (
              <div className="absolute inset-0 rounded-full border-2 border-[#4ade80]/70 bg-[#4ade80]/15 shadow-[0_0_20px_rgba(74,222,128,0.4)]" />
            )}
            <img
              src={HERO_ART[profile.selectedHero]}
              alt={hero.className}
              className="animate-hero-breathe relative z-10 h-[100px] w-auto object-contain drop-shadow-[0_10px_12px_rgba(0,0,0,0.7)] sm:h-[118px]"
            />
          </motion.div>

          {/* Hero Tower HP Bar */}
          <div className="-mt-1 w-[86%] max-w-[330px] rounded-xl border-2 border-[#fde047] bg-[#1e3a6d]/92 px-2.5 py-1.5 shadow-lg backdrop-blur-sm">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-display font-bold text-white">
                LV.{profile.level} {hero.className}
              </span>
              <div className="flex items-center gap-1.5">
                {heroShield > 0 && (
                  <span className="flex items-center gap-0.5 rounded bg-[#15803d] px-1.5 py-0.2 font-mono text-[9.5px] font-extrabold text-white">
                    <Shield className="h-2.5 w-2.5" /> {heroShield}
                  </span>
                )}
                <span className="flex items-center gap-0.5 font-mono text-[10px] font-extrabold text-[#bbf7d0]">
                  <Heart className="h-2.5 w-2.5 fill-current" /> {heroHp}/{heroMaxHp}
                </span>
              </div>
            </div>
            <div className="relative mt-1 h-3.5 w-full overflow-hidden rounded-full border border-[#93c5fd]/70 bg-[#0f1e3a]">
              <div
                className="absolute inset-y-0 left-0 bg-[#fef08a] transition-all duration-300"
                style={{ width: `${heroTrailPct}%` }}
              />
              <div
                className="relative h-full bg-gradient-to-r from-[#16a34a] via-[#22c55e] to-[#4ade80] transition-all duration-200"
                style={{ width: `${heroHpPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* VERTICAL SPELL CANVAS */}
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-20 h-full w-full" />

        {/* FLOATING COMIC DAMAGE NUMBERS */}
        <div className="pointer-events-none absolute inset-0 z-30">
          <AnimatePresence>
            {floats.map((f) => (
              <motion.div
                key={f.id}
                initial={{ opacity: 0, y: 12, scale: 0.6 }}
                animate={{ opacity: 1, y: -26, scale: f.big ? 1.2 : 1 }}
                exit={{ opacity: 0, y: -52 }}
                className={`absolute left-1/2 -translate-x-1/2 text-center ${
                  f.target === 'boss' ? 'top-[26%]' : 'bottom-[26%]'
                }`}
              >
                <div
                  className={`font-display font-extrabold ${
                    f.big ? 'text-4xl' : 'text-2xl'
                  } ${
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
                      '0 3px 0 #1f1208, 0 -2px 0 #1f1208, 2px 0 0 #1f1208, -2px 0 0 #1f1208',
                  }}
                >
                  {f.text}
                </div>
                {f.sub && (
                  <span className="inline-block rounded-full border border-[#fde047] bg-[#2a170a]/95 px-2 py-0.5 font-display text-[10px] font-bold text-[#fff8dc]">
                    {f.sub}
                  </span>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* ── ACTIVE MATH TASK OVERLAY (Pops cleanly over center arena!) ── */}
        <AnimatePresence>
          {activeQuiz && (
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px]"
            >
              <div className="w-full max-w-[390px] overflow-hidden rounded-2xl border-[3px] border-[#fde047] bg-gradient-to-b from-[#fffdf4] to-[#f4dfb6] p-3 text-[#2b1a0c] shadow-2xl">
                {/* Quiz Top Header + Golden Speed-Crit Bonus Bar */}
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 rounded-full bg-[#2563eb] px-2.5 py-0.5 font-display text-[11px] font-bold text-white">
                    <span>{CLASH_CARDS[activeQuiz.cardId]?.emoji}</span>
                    <span>{CLASH_CARDS[activeQuiz.cardId]?.name}</span>
                  </span>
                  <span className="rounded-full bg-[#b45309] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#fef08a]">
                    {activeQuiz.task.topicBadge}
                  </span>
                </div>

                {/* Speed Bonus Progress Bar */}
                <div className="mt-2">
                  <div className="flex items-center justify-between font-mono text-[9.5px] font-bold text-[#785129]">
                    <span>⚡ Schnell-Bonus (×1.5 CRIT + 1 Elixier)</span>
                    <span>{bonusPct > 0 ? 'AKTIV!' : 'Normal'}</span>
                  </div>
                  <div className="mt-0.5 h-2 w-full overflow-hidden rounded-full bg-[#d6b78d]">
                    <div
                      className="h-full bg-gradient-to-r from-[#f59e0b] to-[#facc15] transition-all duration-75"
                      style={{ width: `${bonusPct}%` }}
                    />
                  </div>
                </div>

                {/* Prompt & Crisp KaTeX Formula Box */}
                <p className="mt-2.5 text-center font-display text-sm font-bold text-[#2b1a0c]">
                  {activeQuiz.task.prompt}
                </p>
                <div className="my-2 flex min-h-[64px] items-center justify-center rounded-xl border-2 border-[#d4aa63] bg-white px-3 py-2 text-lg text-[#1f1208] shadow-inner">
                  <KaTeXMath latex={activeQuiz.task.formulaLatex} displayMode={false} />
                </div>

                {/* 2×2 Chunky Clash-Royale Answer Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  {activeQuiz.task.options.map((opt) => {
                    const answered = Boolean(activeQuiz.answeredOptionId);
                    const isPicked = activeQuiz.answeredOptionId === opt.id;
                    let btnCls =
                      'border-[#93c5fd] border-b-[#1e40af] bg-gradient-to-b from-[#3b82f6] to-[#2563eb] text-white hover:brightness-110';
                    if (answered) {
                      if (opt.isCorrect) {
                        btnCls =
                          'border-[#86efac] border-b-[#166534] bg-gradient-to-b from-[#22c55e] to-[#16a34a] text-white ring-2 ring-[#fef08a]';
                      } else if (isPicked && !opt.isCorrect) {
                        btnCls =
                          'border-[#fca5a5] border-b-[#991b1b] bg-gradient-to-b from-[#ef4444] to-[#dc2626] text-white';
                      } else {
                        btnCls = 'border-[#c4a678] border-b-[#8a6d43] bg-[#e5d2ad] text-[#6b4c28] opacity-65';
                      }
                    }

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={answered}
                        onClick={() => handleAnswerOption(opt)}
                        className={`flex min-h-[48px] items-center justify-center rounded-xl border-2 border-b-4 px-2 py-1.5 font-display text-base font-extrabold shadow transition active:translate-y-[2px] ${btnCls}`}
                      >
                        <KaTeXMath latex={opt.latex} />
                      </button>
                    );
                  })}
                </div>

                {/* Instant Learning Feedback Strip */}
                {activeQuiz.answeredOptionId && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`mt-2.5 rounded-xl border-2 p-2 text-center ${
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

        {/* ── VICTORY / DEFEAT CLASH CHEST OVERLAY ────────────────── */}
        <AnimatePresence>
          {battleOver && finalResult && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.85, y: 18 }}
                animate={{ scale: 1, y: 0 }}
                className="w-full max-w-[360px] rounded-2xl border-[3px] border-[#fde047] bg-gradient-to-b from-[#fffdf4] to-[#f4dfb6] p-4 text-center text-[#2b1a0c] shadow-2xl"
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
                <h2 className="mt-1 font-display text-2xl font-extrabold text-[#2b1a0c]">
                  {finalResult.won ? 'SIEG!' : 'NIEDERLAGE'}
                </h2>
                <p className="text-xs font-bold text-[#785129]">
                  {finalResult.solvedCount}/{finalResult.totalCount} Aufgaben richtig gelöst
                  {finalResult.maxStreak >= 2 ? ` · 🔥 ${finalResult.maxStreak}× Serie` : ''}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-[#d4aa63] bg-white p-2.5">
                  <div className="flex flex-col items-center">
                    <span className="flex items-center gap-1 font-display text-lg font-extrabold text-[#b45309]">
                      <Coins className="h-4 w-4 text-[#f59e0b]" /> +{finalResult.goldEarned}g
                    </span>
                    <span className="text-[10px] font-bold text-[#785129]">Gold-Beute</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="flex items-center gap-1 font-display text-lg font-extrabold text-[#2563eb]">
                      <Sparkles className="h-4 w-4 text-[#3b82f6]" /> +{finalResult.xpEarned} XP
                    </span>
                    <span className="text-[10px] font-bold text-[#785129]">Erfahrung</span>
                  </div>
                </div>

                <div className="mt-3.5 flex gap-2">
                  <button
                    type="button"
                    onClick={onExit}
                    className="flex flex-1 items-center justify-center gap-1 rounded-xl border-2 border-[#93c5fd] border-b-4 border-b-[#1e40af] bg-[#2563eb] py-2 font-display text-xs font-extrabold text-white"
                  >
                    Zum Deck
                  </button>
                  {finalResult.won && arenaIndex < BOSS_ORDER.length - 1 ? (
                    <button
                      type="button"
                      onClick={onNextArena}
                      className="flex flex-1 items-center justify-center gap-1 rounded-xl border-2 border-[#fef08a] border-b-4 border-b-[#9a3412] bg-gradient-to-b from-[#facc15] to-[#ea580c] py-2 font-display text-xs font-extrabold text-white"
                    >
                      Nächste Arena!
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => window.location.reload()}
                      className="flex flex-1 items-center justify-center gap-1 rounded-xl border-2 border-[#fef08a] border-b-4 border-b-[#9a3412] bg-gradient-to-b from-[#facc15] to-[#ea580c] py-2 font-display text-xs font-extrabold text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Nochmal
                    </button>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ── 3. BOTTOM FIXED CLASH ROYALE 4-CARD TRAY & ELIXIR BAR ── */}
      <footer className="panel-iron shrink-0 space-y-2 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
        {/* Elixir Liquid Bar + Ultimate Crown Button */}
        <div className="flex items-center gap-2">
          <div className="relative flex h-7 flex-1 items-center overflow-hidden rounded-full border-2 border-[#e879f9] bg-[#2a1233] shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-[#a855f7] via-[#d946ef] to-[#ec4899] transition-all duration-100"
              style={{ width: `${(elixir / 10) * 100}%` }}
            />
            {/* 10 Clash Royale Elixir Tick Dividers */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-10">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div key={idx} className="border-r border-black/25 last:border-r-0" />
              ))}
            </div>
            <div className="pointer-events-none absolute inset-0 flex items-center justify-between px-2.5 font-display text-xs font-extrabold text-white drop-shadow">
              <span className="flex items-center gap-1">
                <Droplets className="h-3.5 w-3.5 fill-[#f0abfc] text-[#f0abfc]" />
                {elixirFloor}/10 Elixier
              </span>
              <span className="text-[10px] opacity-90">Tippe eine Karte!</span>
            </div>
          </div>

          <button
            type="button"
            id="btn-clash-ult"
            disabled={ultCharge < 100 || Boolean(activeQuiz) || Boolean(battleOver)}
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

        {/* EXACT 4-CARD CLASH ROYALE GRID + TINY "NÄCHSTE" PREVIEW — ZERO SCROLL! */}
        <div className="grid grid-cols-[1fr_1fr_1fr_1fr_52px] items-stretch gap-1.5">
          {slots.map((cardId, idx) => {
            const card = CLASH_CARDS[cardId];
            if (!card) return null;
            const lvl = getCardLevel(profile, cardId);
            const stats = getCardEffectiveStats(cardId, lvl);
            const affordable = elixir >= card.elixir;
            const chargeRatio = Math.min(1, elixir / card.elixir);
            const isBlue = card.discipline === 'linalg';

            return (
              <button
                key={`${cardId}_${idx}`}
                type="button"
                disabled={Boolean(activeQuiz) || Boolean(battleOver)}
                onClick={() => handleSelectCard(idx)}
                className={`relative flex h-[112px] flex-col justify-between overflow-hidden rounded-xl border-[2.5px] p-1.5 text-center transition active:scale-95 ${
                  affordable
                    ? isBlue
                      ? 'border-[#fde047] bg-gradient-to-b from-[#fffdf4] to-[#dbeafe] text-[#1e3a8a] shadow-[0_4px_0_#1e40af] hover:-translate-y-0.5'
                      : 'border-[#fde047] bg-gradient-to-b from-[#fffdf4] to-[#fef3c7] text-[#78350f] shadow-[0_4px_0_#b45309] hover:-translate-y-0.5'
                    : 'border-[#7a5a38] bg-[#443120] text-[#cbb692] opacity-85'
                }`}
              >
                {/* Clash Royale Unaffordable Elixir Fill Curtain */}
                {!affordable && (
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 bg-black/55 transition-all duration-100"
                    style={{ height: `${(1 - chargeRatio) * 100}%` }}
                  />
                )}

                {/* Top-left Purple Elixir Drop + Level */}
                <div className="relative z-10 flex items-center justify-between">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#f5d0fe] bg-gradient-to-b from-[#d946ef] to-[#9333ea] font-display text-[11px] font-extrabold text-white shadow">
                    {card.elixir}
                  </span>
                  <span className="font-mono text-[8.5px] font-extrabold opacity-80">Lv.{lvl}</span>
                </div>

                {/* Big Center Icon + Short Name */}
                <div className="relative z-10 flex flex-col items-center leading-tight">
                  <span className="text-2xl leading-none drop-shadow-sm">{card.emoji}</span>
                  <span className="mt-0.5 w-full truncate font-display text-[10.5px] font-extrabold">
                    {card.shortName}
                  </span>
                </div>

                {/* Bottom Power Pill */}
                <div
                  className={`relative z-10 rounded-md px-1 py-0.5 font-mono text-[9.5px] font-extrabold text-white ${
                    stats.damage > 0 && stats.shield > 0
                      ? 'bg-[#7c3aed]'
                      : stats.shield > 0
                        ? 'bg-[#16a34a]'
                        : isBlue
                          ? 'bg-[#2563eb]'
                          : 'bg-[#d97706]'
                  }`}
                >
                  {stats.damage > 0 && stats.shield > 0
                    ? `⚔${stats.damage} 🛡${stats.shield}`
                    : stats.shield > 0
                      ? `🛡️ +${stats.shield}`
                      : `⚔️ ${stats.damage}`}
                </div>
              </button>
            );
          })}

          {/* Classic Tiny "Nächste" Next-Card Preview Slot */}
          <div className="flex flex-col items-center justify-between rounded-xl border-2 border-[#78522d] bg-[#24160c] p-1 text-center">
            <span className="font-mono text-[7.5px] font-extrabold uppercase tracking-tight text-[#d6b78d]">
              Nächste
            </span>
            {nextCard && (
              <>
                <span className="text-lg leading-none">{nextCard.emoji}</span>
                <span className="w-full truncate font-display text-[8.5px] font-bold text-[#fef08a]">
                  {nextCard.shortName}
                </span>
                <span className="rounded-full bg-[#9333ea] px-1.5 font-mono text-[8.5px] font-extrabold text-white">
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
