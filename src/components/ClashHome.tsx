import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Download,
  Droplets,
  Flame,
  Layers,
  Lock,
  Music,
  Shuffle,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { triggerHaptic } from '../audio/haptics';
import { sfx } from '../audio/sfx';
import { isNativeAndroidApk } from '../firebase/client';
import {
  ALL_CLASH_CARD_IDS,
  ARENAS,
  CLASH_CARDS,
  COUNTER_INFO,
  PRESET_DECKS,
  TOPIC_LABELS_DE,
  buildBalancedRandomDeck,
  getAverageElixir,
  getCardEffectiveStats,
  getCardLevel,
  getCardUpgradeCost,
  getDeckBalance,
  rollChestLoot,
  type ChestTier,
  type DailyQuest,
  type PendingChest,
  type PlayerProfile,
} from '../game/clashDeck';
import type { MultiplayerRoom } from '../game/multiplayerService';
import type { DeckArchetype } from '../game/types';
import type { TaskTopic } from '../math/taskGenerator';
import { ChestModal, type ChestLootResult } from './ChestModal';
import { FormulaSheetTab } from './FormulaSheetTab';
import { MultiplayerModal } from './MultiplayerModal';

type HubTab = 'deck' | 'battle' | 'quests' | 'formulas';

interface ClashHomeProps {
  user: User | null;
  profile: PlayerProfile;
  selectedArena: number;
  weakestTopic: TaskTopic | null;
  missedTopicCount: number;
  audioOn: boolean;
  musicOn: boolean;
  onSelectArena: (idx: number) => void;
  onToggleAudio: () => void;
  onToggleMusic: () => void;
  onStartBattle: (opts?: {
    seedCode?: string | null;
    revengeTopic?: TaskTopic | null;
    liveRoom?: MultiplayerRoom | null;
  }) => void;
  onUpdateProfile: (updater: (prev: PlayerProfile) => PlayerProfile) => void;
}

const APK_RELEASE_URL = './Vectoria-Royale.apk';

const CHEST_ART: Record<ChestTier, { img: string; label: string; glow: string; border: string }> = {
  silver: {
    img: './art/chest_silver.webp',
    label: 'Silber',
    glow: 'from-[#38bdf8]/25 to-[#1e3a8a]/65',
    border: 'border-[#93c5fd]',
  },
  gold: {
    img: './art/chest_gold.webp',
    label: 'Gold',
    glow: 'from-[#facc15]/35 to-[#92400e]/70',
    border: 'border-[#fde047]',
  },
  magic: {
    img: './art/chest_magic.webp',
    label: 'Magie',
    glow: 'from-[#e879f9]/40 to-[#581c87]/75',
    border: 'border-[#f0abfc]',
  },
};

export const ClashHome: React.FC<ClashHomeProps> = ({
  user,
  profile,
  selectedArena,
  weakestTopic,
  missedTopicCount,
  audioOn,
  musicOn,
  onSelectArena,
  onToggleAudio,
  onToggleMusic,
  onStartBattle,
  onUpdateProfile,
}) => {
  const [tab, setTab] = useState<HubTab>('battle');
  const [inspectedCardId, setInspectedCardId] = useState<string | null>(null);
  const [swapInCardId, setSwapInCardId] = useState<string | null>(null);
  const [activeChestLoot, setActiveChestLoot] = useState<ChestLootResult | null>(null);
  const [mpOpen, setMpOpen] = useState(false);

  const isInsideApk = isNativeAndroidApk();
  const arena = ARENAS[selectedArena] ?? ARENAS[0];
  const arenaUnlocked = profile.trophies >= arena.minTrophies || selectedArena === 0;
  const avgElixir = getAverageElixir(profile.activeDeck);
  const balance = getDeckBalance(profile.activeDeck);
  const unclaimedQuests = profile.quests.filter((q) => !q.claimed && q.progress >= q.target).length;

  const handleSmartShuffleDeck = () => {
    sfx.playLevelUp();
    triggerHaptic('crit');
    const mixed = buildBalancedRandomDeck(profile.unlockedCards);
    onUpdateProfile((prev) => ({ ...prev, activeDeck: mixed }));
    setInspectedCardId(null);
    setSwapInCardId(null);
  };

  const handleApplyPreset = (preset: DeckArchetype) => {
    sfx.playCardSnap();
    triggerHaptic('tap');
    onUpdateProfile((prev) => ({
      ...prev,
      selectedHero: preset,
      activeDeck: [...PRESET_DECKS[preset]],
    }));
    setInspectedCardId(null);
    setSwapInCardId(null);
  };

  const handleDeckSlotTap = (slotIdx: number, currentCardId: string) => {
    if (swapInCardId) {
      if (profile.activeDeck.includes(swapInCardId)) {
        setSwapInCardId(null);
        return;
      }
      sfx.playMatrixLock();
      triggerHaptic('tap');
      onUpdateProfile((prev) => {
        const nextDeck = [...prev.activeDeck];
        nextDeck[slotIdx] = swapInCardId;
        return { ...prev, activeDeck: nextDeck };
      });
      setSwapInCardId(null);
      setInspectedCardId(null);
      return;
    }
    sfx.playCardHover();
    setInspectedCardId(currentCardId);
  };

  const handleUpgradeCard = (cardId: string) => {
    const lvl = getCardLevel(profile, cardId);
    const cost = getCardUpgradeCost(lvl);
    if (profile.gold < cost || lvl >= 5) return;
    sfx.playLevelUp();
    triggerHaptic('crit');
    onUpdateProfile((prev) => ({
      ...prev,
      gold: prev.gold - cost,
      cardLevels: { ...prev.cardLevels, [cardId]: lvl + 1 },
    }));
  };

  const handleOpenChest = (chest: PendingChest) => {
    const rolled = rollChestLoot(chest.tier, profile);
    setActiveChestLoot({ tier: chest.tier, ...rolled });
    triggerHaptic('crit');
    onUpdateProfile((prev) => {
      const nextUnlocked = new Set(prev.unlockedCards);
      const nextCopies = { ...prev.cardCopies };
      for (const drop of rolled.cards) {
        nextUnlocked.add(drop.cardId);
        nextCopies[drop.cardId] = (nextCopies[drop.cardId] ?? 0) + drop.count;
      }
      return {
        ...prev,
        gold: prev.gold + rolled.gold,
        unlockedCards: Array.from(nextUnlocked),
        cardCopies: nextCopies,
        chests: prev.chests.filter((c) => c.id !== chest.id),
      };
    });
  };

  const handleClaimQuest = (quest: DailyQuest) => {
    if (quest.claimed || quest.progress < quest.target) return;
    sfx.playLevelUp();
    triggerHaptic('crit');
    onUpdateProfile((prev) => ({
      ...prev,
      gold: prev.gold + quest.rewardGold,
      chests: quest.rewardChest
        ? [
            ...prev.chests,
            { id: `qchest_${Date.now()}`, tier: quest.rewardChest, sourceLabel: quest.title },
          ].slice(0, 4)
        : prev.chests,
      quests: prev.quests.map((q) => (q.id === quest.id ? { ...q, claimed: true } : q)),
    }));
  };

  const collectionCards = ALL_CLASH_CARD_IDS.filter((id) => !profile.activeDeck.includes(id));

  return (
    <div className="cr-royal-bg mx-auto flex h-[100dvh] w-full max-w-[490px] flex-col overflow-hidden shadow-[0_0_80px_rgba(0,0,0,0.9)]">
      {/* ── SLEEK ROYAL NAVY TOP RESOURCE BAR ──────────────────── */}
      <header className="cr-bar-navy relative z-20 flex h-13 shrink-0 items-center justify-between gap-2 border-b-2 px-3">
        <div className="flex items-center gap-2">
          {/* 3D Blue Royal Level Shield */}
          <div className="cr-stroke-sm flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#93c5fd] bg-gradient-to-b from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] font-display text-base font-extrabold text-white shadow-md">
            {profile.level}
          </div>
          <div className="leading-tight">
            <div className="cr-stroke-sm flex items-center gap-1.5 font-display text-sm font-extrabold tracking-wide text-white">
              <span>VECTORIA</span>
              {user && (
                <span
                  className="h-2 w-2 rounded-full bg-[#4ade80] shadow-[0_0_8px_#4ade80]"
                  title="Online"
                />
              )}
            </div>
            <div className="flex items-center gap-1 font-mono text-[10.5px] font-extrabold text-[#fde047]">
              <Trophy className="h-3 w-3 text-[#facc15]" />
              <span>{profile.trophies}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="cr-stroke-sm flex items-center gap-1 rounded-full border-2 border-[#fde047]/80 bg-[#0b162d]/85 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#fef08a] shadow-inner">
            <Coins className="h-3.5 w-3.5 text-[#facc15]" /> {profile.gold}
          </span>
          <span className="cr-stroke-sm flex items-center gap-1 rounded-full border-2 border-[#60a5fa]/75 bg-[#0b162d]/85 px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#bfdbfe] shadow-inner">
            <Crown className="h-3.5 w-3.5 text-[#fde047]" /> {profile.crowns}
          </span>
          <button
            type="button"
            onClick={onToggleMusic}
            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition active:scale-90 ${
              musicOn
                ? 'border-[#c084fc] bg-[#7c3aed] text-white shadow'
                : 'border-[#334155] bg-[#0f172a] text-[#64748b]'
            }`}
            aria-label="Musik"
          >
            <Music className="h-3.5 w-3.5" />
          </button>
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

      {/* ── MAIN VIEWPORT ──────────────────────────────────────── */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        {/* Subtle Sunburst Glow in Center */}
        <div
          className="cr-sunburst-gold pointer-events-none absolute left-1/2 top-[34%] h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-45"
          style={{
            maskImage: 'radial-gradient(circle, black 8%, transparent 65%)',
            WebkitMaskImage: 'radial-gradient(circle, black 8%, transparent 65%)',
          }}
        />

        {/* ══ TAB 1: CLEAN SUPERCELL LOBBY ════════════════════════ */}
        {tab === 'battle' && (
          <motion.div
            key="tab_battle"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 flex h-full flex-col items-center justify-between px-4 pb-3 pt-3"
          >
            {/* Top Arena Switcher Pill */}
            <div className="flex w-full flex-col items-center gap-1.5">
              <div className="cr-panel flex items-center gap-3 rounded-2xl px-3.5 py-1.5">
                <button
                  type="button"
                  disabled={selectedArena === 0}
                  onClick={() => {
                    sfx.playCardHover();
                    onSelectArena(Math.max(0, selectedArena - 1));
                  }}
                  className="rounded-lg bg-white/10 p-1 text-[#fde047] transition hover:bg-white/20 disabled:opacity-25"
                  aria-label="Vorherige Arena"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div className="min-w-[175px] text-center">
                  <div className="cr-stroke-sm font-display text-sm font-extrabold tracking-wide text-white">
                    {arena.name}
                  </div>
                  <div className="font-mono text-[9.5px] font-bold text-[#93c5fd]">
                    Arena {selectedArena + 1} · {arena.bossName}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={selectedArena >= ARENAS.length - 1}
                  onClick={() => {
                    sfx.playCardHover();
                    onSelectArena(Math.min(ARENAS.length - 1, selectedArena + 1));
                  }}
                  className="rounded-lg bg-white/10 p-1 text-[#fde047] transition hover:bg-white/20 disabled:opacity-25"
                  aria-label="Nächste Arena"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {weakestTopic && (
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={() => {
                    sfx.playMatrixLock();
                    onStartBattle({ revengeTopic: weakestTopic });
                  }}
                  className="cr-stroke-sm flex items-center gap-1 rounded-full border-2 border-[#fca5a5] bg-gradient-to-r from-[#dc2626] to-[#ea580c] px-3 py-0.5 font-display text-[10.5px] font-extrabold text-white shadow-lg"
                >
                  <Flame className="h-3.5 w-3.5 fill-[#fef08a] text-[#fef08a]" />
                  <span>Fehler-Rache ({missedTopicCount}) · 2× Gold</span>
                </motion.button>
              )}
            </div>

            {/* Centerpiece: Framed 3D Sunlit Arena Pedestal Diorama! */}
            <motion.div
              key={`pedestal_${selectedArena}`}
              initial={{ opacity: 0, scale: 0.92, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="relative flex w-full max-w-[330px] flex-col items-center"
            >
              {/* Floating Grass & Stone Island Stage */}
              <div className="relative flex h-[176px] w-full items-end justify-center">
                {/* Elliptical Sunlit Stone/Grass Pedestal Platform */}
                <div className="pointer-events-none absolute bottom-1 h-[74px] w-[285px] overflow-hidden rounded-[50%] border-[3px] border-[#fde047]/80 shadow-[0_14px_0_#0b162c,0_20px_35px_rgba(0,0,0,0.65)]">
                  <img
                    src="./art/arena_topdown.jpg"
                    alt=""
                    className="h-full w-full scale-125 object-cover brightness-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b162c]/45 via-transparent to-white/15" />
                </div>

                {/* Blue Tower + Floating Boss + Red Tower standing ON the island */}
                <div className="relative z-10 mb-5 flex items-end justify-center gap-2">
                  <motion.img
                    initial={{ y: 12, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.05 }}
                    src="./art/tower_blue.webp"
                    alt="Dein Turm"
                    className="h-24 w-auto object-contain drop-shadow-[0_10px_12px_rgba(0,0,0,0.6)]"
                  />
                  <img
                    src={arena.bossArt}
                    alt={arena.bossName}
                    className={`animate-boss-hover h-36 w-auto object-contain drop-shadow-[0_16px_20px_rgba(0,0,0,0.72)] ${
                      !arenaUnlocked ? 'brightness-40 grayscale' : ''
                    }`}
                  />
                  <motion.img
                    initial={{ y: 12, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.1 }}
                    src="./art/tower_red.webp"
                    alt="Boss Turm"
                    className="h-24 w-auto object-contain drop-shadow-[0_10px_12px_rgba(0,0,0,0.6)]"
                  />
                </div>
              </div>

              {!arenaUnlocked && (
                <div className="mt-1 flex items-center gap-1 rounded-full border border-[#fde047] bg-[#091224]/90 px-3 py-0.5 font-display text-xs font-extrabold text-[#fde047] shadow">
                  <Lock className="h-3.5 w-3.5" /> Ab {arena.minTrophies} 🏆 freigeschaltet
                </div>
              )}
            </motion.div>

            {/* Bottom Action Dock: 4 Real 2.5D Chest Slots + Giant 3D Clash Buttons */}
            <div className="w-full space-y-2.5">
              {/* 4 Illustrated 2.5D Clash Royale Chest Pedestals */}
              <div className="grid grid-cols-4 gap-2">
                {[0, 1, 2, 3].map((slotIdx) => {
                  const chest = profile.chests[slotIdx];
                  if (!chest) {
                    return (
                      <div
                        key={slotIdx}
                        className="flex h-[74px] flex-col items-center justify-center rounded-2xl border-2 border-[#254482]/70 bg-[#0c1a38]/80 text-center shadow-inner"
                      >
                        <div className="h-7 w-7 rounded-full border border-[#3b63ad]/40 bg-[#132652]/60" />
                        <span className="mt-1 font-display text-[9px] font-bold text-[#6482b8]">
                          Truhen-Platz
                        </span>
                      </div>
                    );
                  }
                  const meta = CHEST_ART[chest.tier];
                  return (
                    <motion.button
                      key={chest.id}
                      whileTap={{ scale: 0.92 }}
                      type="button"
                      onClick={() => handleOpenChest(chest)}
                      className={`relative flex h-[74px] flex-col items-center justify-between overflow-hidden rounded-2xl border-2 bg-gradient-to-b ${meta.glow} ${meta.border} px-1 pb-1 pt-1 shadow-[0_5px_0_#091329,0_8px_16px_rgba(0,0,0,0.45)]`}
                    >
                      <img
                        src={meta.img}
                        alt={meta.label}
                        className="animate-chest-ready h-11 w-11 object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.55)]"
                      />
                      <span className="cr-stroke-sm w-full rounded-lg bg-[#16a34a] py-0.2 font-display text-[8.5px] font-extrabold uppercase tracking-wide text-white shadow">
                        Öffnen!
                      </span>
                    </motion.button>
                  );
                })}
              </div>

              {/* Giant Iconic 3D Supercell Buttons: KAMPF + ZUSAMMEN */}
              <div className="grid grid-cols-[1.35fr_1fr] gap-2.5">
                <motion.button
                  whileTap={{ scale: 0.96, y: 2 }}
                  type="button"
                  id="btn-start-clash"
                  disabled={!arenaUnlocked}
                  onClick={() => {
                    sfx.playMatrixLock();
                    triggerHaptic('crit');
                    onStartBattle();
                  }}
                  className="cr-btn-gold cr-stroke flex items-center justify-center gap-2 rounded-2xl py-3.5 font-display text-2xl font-extrabold uppercase tracking-wide text-white disabled:opacity-45"
                >
                  <Swords className="h-6 w-6 text-white drop-shadow" />
                  <span>KAMPF</span>
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.96, y: 2 }}
                  type="button"
                  id="btn-open-multiplayer"
                  onClick={() => {
                    sfx.playCardSnap();
                    triggerHaptic('tap');
                    setMpOpen(true);
                  }}
                  className="cr-btn-blue flex flex-col items-center justify-center rounded-2xl py-2 font-display text-white"
                >
                  <span className="cr-stroke-sm flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide">
                    <Users className="h-4 w-4 text-[#fef08a]" /> Zusammen
                  </span>
                  <span className="font-mono text-[9px] font-bold text-[#dbeafe]">
                    1v1 · 2v2 · Rang
                  </span>
                </motion.button>
              </div>

              {!isInsideApk && (
                <a
                  href={APK_RELEASE_URL}
                  download="Vectoria-Royale.apk"
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#4ade80]/55 bg-[#14532d]/80 py-1 font-display text-[11px] font-bold text-[#bbf7d0] shadow transition hover:brightness-110"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Android App v4.0 (.APK) herunterladen</span>
                </a>
              )}
            </div>
          </motion.div>
        )}

        {/* ══ TAB 2: CLEAN ROYAL-NAVY DECK BUILDER + MIXER ════════ */}
        {tab === 'deck' && (
          <motion.div
            key="tab_deck"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 flex h-full flex-col gap-2.5 overflow-y-auto px-3 py-2.5"
          >
            {/* Clean Deck Header + Smart Mixer */}
            <div className="cr-panel rounded-2xl p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="cr-stroke-sm font-display text-sm font-extrabold text-white">
                    Kampf-Deck <span className="text-[#e879f9]">· Ø {avgElixir}💧</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] font-bold text-[#bfdbfe]">
                    <span>🛡️{balance.tank}</span>
                    <span>🗡️{balance.breaker}</span>
                    <span>🔥{balance.splash}</span>
                    <span>🔮{balance.utility}</span>
                  </div>
                </div>

                <motion.button
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  id="btn-shuffle-deck"
                  onClick={handleSmartShuffleDeck}
                  className="cr-btn-gold cr-stroke-sm flex items-center gap-1 rounded-xl px-3 py-1.5 font-display text-xs font-extrabold text-white"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>Mischen!</span>
                </motion.button>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {(['spectral_vanguard', 'series_architect', 'mixed_exam'] as DeckArchetype[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleApplyPreset(id)}
                    className={`rounded-xl border px-2 py-1 font-display text-[10.5px] font-extrabold transition ${
                      profile.selectedHero === id
                        ? 'border-[#fde047] bg-[#2563eb] text-white shadow'
                        : 'border-[#335394] bg-[#0d1c3d] text-[#93c5fd]'
                    }`}
                  >
                    {id === 'spectral_vanguard'
                      ? '⚔️ LinAlg'
                      : id === 'series_architect'
                        ? '🔥 Analysis'
                        : '✨ Mix'}
                  </button>
                ))}
              </div>
            </div>

            {swapInCardId && (
              <div className="flex items-center justify-between rounded-xl border-2 border-[#4ade80] bg-[#15803d] px-3 py-1.5 font-display text-xs font-extrabold text-white shadow-lg">
                <span>Tippe eine Deck-Karte an → tauscht „{CLASH_CARDS[swapInCardId]?.shortName}“ ein!</span>
                <button type="button" onClick={() => setSwapInCardId(null)} className="ml-2">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* 4×2 Glossy Collectible Deck Cards */}
            <div className="grid grid-cols-4 gap-2">
              {profile.activeDeck.map((cardId, idx) => {
                const card = CLASH_CARDS[cardId];
                if (!card) return null;
                const lvl = getCardLevel(profile, cardId);
                const stats = getCardEffectiveStats(cardId, lvl);
                const isBlue = card.discipline === 'linalg';
                const cardCls =
                  card.rarity === 'legendary'
                    ? 'border-[#f0abfc] bg-gradient-to-b from-[#6b21a8] via-[#4c1d95] to-[#1e1b4b]'
                    : card.rarity === 'epic'
                      ? 'border-[#c084fc] bg-gradient-to-b from-[#4c1d95] to-[#172554]'
                      : isBlue
                        ? 'border-[#60a5fa] bg-gradient-to-b from-[#1e40af] to-[#0f1d3d]'
                        : 'border-[#fbbf24] bg-gradient-to-b from-[#b45309] to-[#451a03]';

                return (
                  <motion.button
                    key={`${cardId}_${idx}`}
                    whileTap={{ scale: 0.93 }}
                    type="button"
                    onClick={() => handleDeckSlotTap(idx, cardId)}
                    className={`relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border-2 p-1.5 text-center text-white shadow-[0_4px_0_#071024] ${
                      swapInCardId ? 'animate-pulse ring-2 ring-[#4ade80]' : ''
                    } ${cardCls}`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full border border-[#f5d0fe] bg-gradient-to-b from-[#d946ef] to-[#7e22ce] font-display text-[9.5px] font-extrabold text-white shadow">
                        {card.elixir}
                      </span>
                      <span className="text-[10px]">{COUNTER_INFO[card.counterClass].emoji}</span>
                    </div>
                    <img
                      src={card.artPath}
                      alt={card.shortName}
                      className="my-1 h-11 w-11 object-contain drop-shadow-[0_6px_6px_rgba(0,0,0,0.55)]"
                    />
                    <span className="cr-stroke-sm w-full truncate font-display text-[9.5px] font-extrabold">
                      {card.shortName}
                    </span>
                    <span className="mt-0.5 w-full rounded-md bg-black/35 py-0.2 font-mono text-[8px] font-bold text-[#fde047]">
                      Lv.{lvl} · {stats.damage > 0 ? `⚔${stats.damage}` : `🛡${stats.shield}`}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            {/* Compact Counter Triangle Strip */}
            <div className="rounded-xl border border-[#60a5fa]/35 bg-[#0c1a38]/85 px-2.5 py-1 text-center font-mono text-[9.5px] font-bold text-[#fde047]">
              Konter ×1.5: 🗡️ Brecher &gt; 🛡️ Tank &gt; 🔥 Fläche &gt; 🗡️ Brecher
            </div>

            {/* Collection Drawer */}
            <div className="cr-panel rounded-2xl p-2.5">
              <div className="mb-2 font-display text-xs font-extrabold text-[#bfdbfe]">
                Sammlung ({profile.unlockedCards.length}/{ALL_CLASH_CARD_IDS.length})
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {collectionCards.map((cardId) => {
                  const card = CLASH_CARDS[cardId];
                  if (!card) return null;
                  const unlocked = profile.unlockedCards.includes(cardId);
                  return (
                    <button
                      key={cardId}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        sfx.playCardHover();
                        setInspectedCardId(cardId);
                      }}
                      className={`flex flex-col items-center rounded-xl border-2 p-1 text-center transition active:scale-95 ${
                        !unlocked
                          ? 'border-[#334155] bg-[#0b1326]/90 text-[#64748b] opacity-75'
                          : card.rarity === 'legendary'
                            ? 'border-[#f0abfc] bg-gradient-to-b from-[#6b21a8] to-[#2e1065] text-white'
                            : 'border-[#3b63ad] bg-[#132652] text-white hover:border-[#fde047]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#9333ea] font-mono text-[8.5px] font-extrabold text-white">
                          {card.elixir}
                        </span>
                        {!unlocked ? (
                          <Lock className="h-3 w-3 text-[#c084fc]" />
                        ) : (
                          <span className="text-[9.5px]">{COUNTER_INFO[card.counterClass].emoji}</span>
                        )}
                      </div>
                      <img
                        src={card.artPath}
                        alt={card.shortName}
                        className={`my-0.5 h-9 w-9 object-contain ${!unlocked ? 'grayscale' : ''}`}
                      />
                      <span className="w-full truncate font-display text-[9px] font-bold">
                        {unlocked ? card.shortName : 'Truhe'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {/* ══ TAB 3: QUESTS & MATHE-MEISTERSCHAFT ═════════════════ */}
        {tab === 'quests' && (
          <motion.div
            key="tab_quests"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 flex h-full flex-col gap-2.5 overflow-y-auto px-3 py-2.5"
          >
            <div className="cr-panel rounded-2xl p-3">
              <h3 className="cr-stroke-sm flex items-center gap-1.5 font-display text-sm font-extrabold text-[#fde047]">
                <Sparkles className="h-4 w-4" /> Tägliche Quests
              </h3>
              <div className="mt-2 space-y-2">
                {profile.quests.map((q) => {
                  const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                  const ready = !q.claimed && q.progress >= q.target;
                  return (
                    <div key={q.id} className="rounded-xl border border-[#3b63ad]/60 bg-[#0d1c3d]/90 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-display text-xs font-extrabold text-white">{q.title}</div>
                          <div className="font-mono text-[10px] font-bold text-[#93c5fd]">
                            {Math.min(q.progress, q.target)}/{q.target} · +{q.rewardGold}g
                            {q.rewardChest ? ` + ${q.rewardChest === 'magic' ? 'Magietruhe' : 'Goldtruhe'}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!ready}
                          onClick={() => handleClaimQuest(q)}
                          className={`shrink-0 rounded-xl px-2.5 py-1 font-display text-[10.5px] font-extrabold ${
                            q.claimed
                              ? 'border border-[#4ade80]/50 bg-[#14532d]/60 text-[#86efac]'
                              : ready
                                ? 'cr-btn-green animate-pulse text-white'
                                : 'border border-[#334155] bg-[#1e293b] text-[#94a3b8]'
                          }`}
                        >
                          {q.claimed ? '✓ Fertig' : ready ? 'Abholen!' : `${pct}%`}
                        </button>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#091224]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] via-[#4ade80] to-[#facc15] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="cr-panel rounded-2xl p-2.5 text-center">
                <Trophy className="mx-auto h-4 w-4 text-[#facc15]" />
                <div className="cr-stroke-sm font-display text-lg font-extrabold text-white">{profile.trophies}</div>
                <div className="text-[9.5px] font-bold text-[#93c5fd]">Trophäen</div>
              </div>
              <div className="cr-panel rounded-2xl p-2.5 text-center">
                <Crown className="mx-auto h-4 w-4 text-[#60a5fa]" />
                <div className="cr-stroke-sm font-display text-lg font-extrabold text-white">{profile.wins}</div>
                <div className="text-[9.5px] font-bold text-[#93c5fd]">Siege</div>
              </div>
              <div className="cr-panel rounded-2xl p-2.5 text-center">
                <Flame className="mx-auto h-4 w-4 text-[#fb923c]" />
                <div className="cr-stroke-sm font-display text-lg font-extrabold text-white">{profile.bestStreak}×</div>
                <div className="text-[9.5px] font-bold text-[#93c5fd]">Beste Serie</div>
              </div>
            </div>

            <div className="cr-panel rounded-2xl p-3">
              <h3 className="cr-stroke-sm font-display text-sm font-extrabold text-white">
                Mathe-Meisterschaft <span className="text-[#fde047]">(Elo {profile.elo})</span>
              </h3>
              <div className="mt-2 space-y-2">
                {(Object.keys(TOPIC_LABELS_DE) as TaskTopic[]).map((topic) => {
                  const st = profile.topicStats[topic] ?? { solved: 0, total: 0 };
                  const pct = st.total > 0 ? Math.round((st.solved / st.total) * 100) : 0;
                  return (
                    <div key={topic}>
                      <div className="flex justify-between text-[11px] font-bold text-[#e2e8f0]">
                        <span>{TOPIC_LABELS_DE[topic]}</span>
                        <span className="font-mono text-[10px] text-[#93c5fd]">
                          {st.total > 0 ? `${st.solved}/${st.total} (${pct}%)` : 'Noch offen'}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#091224]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#22c55e] to-[#4ade80]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {/* ══ TAB 4: OFFLINE-FORMELSAMMLUNG ═══════════════════════ */}
        {tab === 'formulas' && <FormulaSheetTab />}
      </main>

      {/* ── SLEEK 4-TAB SUPERCELL ROYAL NAVY BOTTOM NAV ────────── */}
      <nav className="cr-bar-navy relative z-20 grid h-16 shrink-0 grid-cols-4 gap-1.5 border-t-2 px-2 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1.5">
        {([
          { id: 'deck', label: 'Deck', Icon: Layers, activeCls: 'from-[#3b82f6] to-[#1d4ed8] border-[#93c5fd]' },
          { id: 'battle', label: 'Kampf', Icon: Swords, activeCls: 'from-[#facc15] to-[#ea580c] border-[#fef08a]' },
          { id: 'quests', label: 'Quests', Icon: Trophy, activeCls: 'from-[#22c55e] to-[#15803d] border-[#86efac]' },
          { id: 'formulas', label: 'Formeln', Icon: BookOpen, activeCls: 'from-[#a855f7] to-[#7e22ce] border-[#e9d5ff]' },
        ] as const).map(({ id, label, Icon, activeCls }) => {
          const active = tab === id;
          return (
            <motion.button
              key={id}
              whileTap={{ scale: 0.92 }}
              type="button"
              id={`tab-${id}`}
              onClick={() => {
                sfx.playCardHover();
                setTab(id);
              }}
              className={`relative flex flex-col items-center justify-center rounded-xl border-2 font-display text-[11px] font-extrabold transition ${
                active
                  ? `cr-stroke-sm -translate-y-0.5 bg-gradient-to-b text-white shadow-lg ${activeCls}`
                  : 'border-[#254482]/60 bg-[#0c1a38]/85 text-[#93c5fd]'
              }`}
            >
              {id === 'quests' && unclaimedQuests > 0 && (
                <span className="absolute right-1.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-[#ef4444] font-mono text-[9px] font-extrabold text-white shadow">
                  {unclaimedQuests}
                </span>
              )}
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </motion.button>
          );
        })}
      </nav>

      {/* ── CLEAN ROYAL-NAVY CARD DETAIL MODAL ─────────────────── */}
      <AnimatePresence>
        {inspectedCardId && CLASH_CARDS[inspectedCardId] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#060f24]/80 p-4 backdrop-blur-sm"
            onClick={() => setInspectedCardId(null)}
          >
            {(() => {
              const card = CLASH_CARDS[inspectedCardId];
              const lvl = getCardLevel(profile, inspectedCardId);
              const cost = getCardUpgradeCost(lvl);
              const stats = getCardEffectiveStats(inspectedCardId, lvl);
              const inDeck = profile.activeDeck.includes(inspectedCardId);
              const canUpgrade = profile.gold >= cost && lvl < 5;
              const cInfo = COUNTER_INFO[card.counterClass];
              return (
                <motion.div
                  initial={{ scale: 0.85, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.85, y: 20 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                  onClick={(e) => e.stopPropagation()}
                  className="cr-panel w-full max-w-[340px] rounded-3xl border-[3px] border-[#60a5fa] p-4 text-center text-white shadow-2xl"
                >
                  <div className="flex items-center justify-between">
                    <span className={`rounded-full px-2.5 py-0.5 font-display text-[10px] font-extrabold ${cInfo.badgeCls}`}>
                      {cInfo.emoji} {cInfo.label}
                    </span>
                    <span className="cr-stroke-sm flex items-center gap-1 rounded-full border border-[#f5d0fe] bg-gradient-to-b from-[#d946ef] to-[#7e22ce] px-2.5 py-0.5 font-mono text-xs font-extrabold text-white shadow">
                      <Droplets className="h-3 w-3" /> {card.elixir} Elixier
                    </span>
                  </div>

                  <div className="mx-auto my-2 flex h-32 w-32 items-center justify-center rounded-full bg-radial from-[#60a5fa]/35 via-transparent to-transparent">
                    <img
                      src={card.artPath}
                      alt={card.name}
                      className="h-28 w-28 object-contain drop-shadow-[0_12px_16px_rgba(0,0,0,0.65)]"
                    />
                  </div>
                  <h3 className="cr-stroke font-display text-xl font-extrabold text-white">
                    {card.name} <span className="text-[#fde047]">Lv.{lvl}</span>
                  </h3>
                  <p className="mt-0.5 text-xs font-bold text-[#bfdbfe]">{card.flavor}</p>

                  <div className="mt-2.5 rounded-2xl border border-[#3b63ad]/70 bg-[#0b162d]/85 p-2.5 text-[11px] font-bold">
                    <div className="text-[#fde047]">{cInfo.beatsText}</div>
                    <div className="mt-1 font-mono text-[#93c5fd]">
                      {stats.damage > 0 ? `⚔️ ${stats.damage} DMG` : ''}{' '}
                      {stats.shield > 0 ? `🛡️ +${stats.shield} Schild` : ''}{' '}
                      {stats.unitHp > 0 ? `❤️ ${stats.unitHp} HP` : ''}
                    </div>
                  </div>

                  <div className="mt-3.5 flex gap-2">
                    <button
                      type="button"
                      disabled={!canUpgrade}
                      onClick={() => handleUpgradeCard(inspectedCardId)}
                      className={`cr-stroke-sm flex flex-1 items-center justify-center gap-1 rounded-2xl py-2.5 font-display text-xs font-extrabold text-white ${
                        canUpgrade
                          ? 'cr-btn-green'
                          : 'border-2 border-[#334155] bg-[#1e293b] text-[#94a3b8]'
                      }`}
                    >
                      <ArrowUpCircle className="h-4 w-4" />
                      <span>{lvl >= 5 ? 'MAX' : `Upgrade (${cost}g)`}</span>
                    </button>

                    {!inDeck && (
                      <button
                        type="button"
                        onClick={() => {
                          setSwapInCardId(inspectedCardId);
                          setInspectedCardId(null);
                        }}
                        className="cr-btn-blue cr-stroke-sm flex flex-1 items-center justify-center gap-1 rounded-2xl py-2.5 font-display text-xs font-extrabold text-white"
                      >
                        Ins Deck!
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })()}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive AAA Chest Opening Modal */}
      <ChestModal loot={activeChestLoot} onClose={() => setActiveChestLoot(null)} />

      {/* Live 1v1, 2v2 Koop & Global Leaderboard Modal */}
      <MultiplayerModal
        open={mpOpen}
        user={user}
        profile={profile}
        selectedArena={selectedArena}
        onClose={() => setMpOpen(false)}
        onStartLiveRoom={(room) => {
          setMpOpen(false);
          onStartBattle({ liveRoom: room });
        }}
        onStartOfflineSeed={(code) => {
          setMpOpen(false);
          onStartBattle({ seedCode: code });
        }}
      />
    </div>
  );
};
