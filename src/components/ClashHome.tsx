import React, { useState } from 'react';
import { motion } from 'framer-motion';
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
  Gift,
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

  const isInsideApk =
    typeof window !== 'undefined' && window.location.hostname === 'appassets.vectoria.local';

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
    <div className="mx-auto flex h-[100dvh] w-full max-w-[490px] flex-col overflow-hidden bg-[#1b110a] shadow-[0_0_70px_rgba(0,0,0,0.85)]">
      {/* ── SLEEK AAA TOP RESOURCE BAR ──────────────────────────── */}
      <header className="relative z-20 flex h-13 shrink-0 items-center justify-between gap-2 border-b-2 border-[#c9953c] bg-gradient-to-b from-[#3d2614] to-[#26160b] px-3 shadow-lg">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#fde047] bg-gradient-to-b from-[#38bdf8] via-[#2563eb] to-[#1e3a8a] font-display text-base font-extrabold text-white shadow">
            {profile.level}
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1 font-display text-sm font-extrabold tracking-wide text-[#fff8dc]">
              <span>VECTORIA</span>
              {user && <span className="h-2 w-2 rounded-full bg-[#4ade80]" title="Online" />}
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#fde047]">
              <span>🏆 {profile.trophies}</span>
              <span className="opacity-50">·</span>
              <span>Elo {profile.elo}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="flex items-center gap-1 rounded-full border-2 border-[#fde047] bg-gradient-to-b from-[#b45309] to-[#78350f] px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-white shadow">
            <Coins className="h-3.5 w-3.5 text-[#fef08a]" /> {profile.gold}
          </span>
          <span className="flex items-center gap-1 rounded-full border-2 border-[#93c5fd] bg-gradient-to-b from-[#2563eb] to-[#1e3a8a] px-2 py-0.5 font-mono text-[11px] font-extrabold text-white shadow">
            <Crown className="h-3.5 w-3.5 text-[#fde047]" /> {profile.crowns}
          </span>
          <button
            type="button"
            onClick={onToggleMusic}
            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
              musicOn
                ? 'border-[#fde047] bg-[#7c3aed] text-white'
                : 'border-[#78522d] bg-[#1e120a] text-[#8a6d4b]'
            }`}
            aria-label="Musik"
          >
            <Music className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleAudio}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#78522d] bg-[#1e120a] text-[#fde047]"
            aria-label="Ton"
          >
            {audioOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-[#8a6d4b]" />}
          </button>
        </div>
      </header>

      {/* ── MAIN LOBBY VIEWPORT ─────────────────────────────────── */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        {/* Sunlit Royal Backdrop */}
        <img
          src="./art/dungeon_arena.jpg"
          alt="Royal Sky Castle"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover brightness-[0.88] saturate-[1.1]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#17305c]/45 via-transparent to-[#1a1008]/92" />

        {/* ══ TAB 1: CLEAN AAA CLASH ROYALE LOBBY ═════════════════ */}
        {tab === 'battle' && (
          <div className="relative z-10 flex h-full flex-col items-center justify-between px-4 pb-3 pt-3">
            {/* Top Arena Nameplate + Optional Fehler-Rache Pill */}
            <div className="flex w-full flex-col items-center gap-1.5">
              <div className="flex items-center gap-2 rounded-full border-2 border-[#fde047]/80 bg-[#1e120a]/80 px-4 py-1 shadow-lg backdrop-blur-md">
                <button
                  type="button"
                  disabled={selectedArena === 0}
                  onClick={() => onSelectArena(Math.max(0, selectedArena - 1))}
                  className="text-[#fde047] disabled:opacity-30"
                  aria-label="Vorherige Arena"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <div className="text-center">
                  <div className="font-display text-sm font-extrabold tracking-wide text-[#fff8dc]">
                    {arena.name}
                  </div>
                  <div className="font-mono text-[9.5px] font-bold text-[#fde047]">
                    Boss: {arena.bossName} · ab {arena.minTrophies} 🏆
                  </div>
                </div>
                <button
                  type="button"
                  disabled={selectedArena >= ARENAS.length - 1}
                  onClick={() => onSelectArena(Math.min(ARENAS.length - 1, selectedArena + 1))}
                  className="text-[#fde047] disabled:opacity-30"
                  aria-label="Nächste Arena"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              {weakestTopic && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.playMatrixLock();
                    onStartBattle({ revengeTopic: weakestTopic });
                  }}
                  className="flex items-center gap-1 rounded-full border-2 border-[#fca5a5] bg-[#dc2626]/95 px-3 py-0.5 font-display text-[11px] font-extrabold text-white shadow-md transition hover:brightness-110"
                >
                  <Flame className="h-3.5 w-3.5 fill-[#fef08a] text-[#fef08a]" />
                  <span>Fehler-Rache ({missedTopicCount}) · 2× GOLD!</span>
                </button>
              )}
            </div>

            {/* Centerpiece: Floating 2.5D Arena Island & Castle Pedestal! */}
            <motion.div
              key={`pedestal_${selectedArena}`}
              initial={{ opacity: 0.5, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative flex flex-col items-center"
            >
              {/* Soft Golden Halo */}
              <div className="pointer-events-none absolute -inset-6 rounded-full bg-[#fde047]/20 blur-2xl" />
              <div className="relative flex items-end justify-center gap-3">
                <img
                  src="./art/tower_blue.webp"
                  alt="Dein Turm"
                  className="h-24 w-auto object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.55)]"
                />
                <img
                  src={arena.bossArt}
                  alt={arena.bossName}
                  className={`animate-boss-hover h-36 w-auto object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.65)] ${
                    !arenaUnlocked ? 'brightness-50 grayscale' : ''
                  }`}
                />
                <img
                  src="./art/tower_red.webp"
                  alt="Boss Turm"
                  className="h-24 w-auto object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.55)]"
                />
              </div>
              {!arenaUnlocked && (
                <div className="mt-1 flex items-center gap-1 rounded-full border border-[#fde047] bg-black/75 px-3 py-0.5 font-display text-xs font-bold text-[#fde047]">
                  <Lock className="h-3.5 w-3.5" /> Benötigt {arena.minTrophies} 🏆
                </div>
              )}
              <p className="mt-1.5 max-w-[310px] rounded-full bg-black/45 px-3 py-0.5 text-center font-display text-[11px] font-bold text-[#fff8ea] backdrop-blur-xs">
                {arena.tagline}
              </p>
            </motion.div>

            {/* Bottom Lobby Action Dock: 4 Chest Slots + 2 Iconic Clash Buttons + APK Link */}
            <div className="w-full space-y-2.5">
              {/* 4 Classic Clash Royale Chest Slots */}
              <div className="grid grid-cols-4 gap-1.5">
                {[0, 1, 2, 3].map((slotIdx) => {
                  const chest = profile.chests[slotIdx];
                  if (!chest) {
                    return (
                      <div
                        key={slotIdx}
                        className="flex h-14 flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#78522d]/80 bg-[#1c1108]/75 text-center"
                      >
                        <span className="font-mono text-[8.5px] font-bold text-[#8a6d4b]">
                          Truhen-Slot
                        </span>
                      </div>
                    );
                  }
                  return (
                    <button
                      key={chest.id}
                      type="button"
                      onClick={() => handleOpenChest(chest)}
                      className={`flex h-14 flex-col items-center justify-center rounded-xl border-2 px-1 text-white shadow-lg transition active:scale-95 ${
                        chest.tier === 'magic'
                          ? 'animate-pulse border-[#f0abfc] bg-gradient-to-b from-[#a855f7] to-[#6b21a8]'
                          : chest.tier === 'gold'
                            ? 'animate-pulse border-[#fef08a] bg-gradient-to-b from-[#f59e0b] to-[#b45309]'
                            : 'border-[#cbd5e1] bg-gradient-to-b from-[#64748b] to-[#334155]'
                      }`}
                    >
                      <Gift className="h-5 w-5" />
                      <span className="mt-0.5 font-display text-[9.5px] font-extrabold">
                        {chest.tier === 'magic'
                          ? 'Magie!'
                          : chest.tier === 'gold'
                            ? 'Gold!'
                            : 'Silber'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Giant Iconic 2-Button Clash Action Dock: KAMPF + ZUSAMMEN */}
              <div className="grid grid-cols-[1.35fr_1fr] gap-2">
                <button
                  type="button"
                  id="btn-start-clash"
                  disabled={!arenaUnlocked}
                  onClick={() => {
                    sfx.playMatrixLock();
                    triggerHaptic('crit');
                    onStartBattle();
                  }}
                  className="flex items-center justify-center gap-2 rounded-2xl border-[3px] border-[#fef08a] border-b-[6px] border-b-[#9a3412] bg-gradient-to-b from-[#facc15] via-[#f59e0b] to-[#ea580c] py-3.5 font-display text-xl font-extrabold uppercase tracking-wide text-white shadow-xl transition hover:brightness-110 active:translate-y-[2px] disabled:opacity-50"
                >
                  <Swords className="h-6 w-6 text-[#fff8dc]" />
                  <span>KAMPF</span>
                </button>

                <button
                  type="button"
                  id="btn-open-multiplayer"
                  onClick={() => {
                    sfx.playCardSnap();
                    triggerHaptic('tap');
                    setMpOpen(true);
                  }}
                  className="flex flex-col items-center justify-center rounded-2xl border-[3px] border-[#93c5fd] border-b-[6px] border-b-[#1e3a8a] bg-gradient-to-b from-[#3b82f6] via-[#2563eb] to-[#1d4ed8] py-2 font-display text-white shadow-xl transition hover:brightness-110 active:translate-y-[2px]"
                >
                  <span className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide">
                    <Users className="h-4 w-4 text-[#fef08a]" /> Zusammen
                  </span>
                  <span className="font-mono text-[9px] font-bold text-[#dbeafe]">
                    1v1 · 2v2 Koop
                  </span>
                </button>
              </div>

              {!isInsideApk && (
                <a
                  href={APK_RELEASE_URL}
                  download="Vectoria-Royale.apk"
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#86efac]/80 bg-[#15803d]/85 py-1 font-display text-[11px] font-bold text-white shadow transition hover:brightness-110"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Android App v3.0 (.APK) herunterladen</span>
                </a>
              )}
            </div>
          </div>
        )}

        {/* ══ TAB 2: INTUITIVER DECK-BUILDER + SMART MIXER ════════ */}
        {tab === 'deck' && (
          <div className="relative z-10 flex h-full flex-col gap-2 overflow-y-auto px-3 py-2.5">
            {/* Deck Header: Smart Shuffle + Balance Bar + Average Elixir */}
            <div className="panel-iron rounded-2xl p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-display text-sm font-extrabold text-[#fef08a]">
                    Dein 8-Karten-Deck
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[9.5px] font-bold text-[#f2d9aa]">
                    <span>🛡️{balance.tank}</span>
                    <span>🗡️{balance.breaker}</span>
                    <span>🔥{balance.splash}</span>
                    <span>🔮{balance.utility}</span>
                    <span className="text-[#e879f9]">· Ø{avgElixir}💧</span>
                  </div>
                </div>

                {/* 1-TAP SMART DECK MIXER! */}
                <button
                  type="button"
                  id="btn-shuffle-deck"
                  onClick={handleSmartShuffleDeck}
                  className="flex items-center gap-1 rounded-xl border-2 border-[#fef08a] border-b-4 border-b-[#9a3412] bg-gradient-to-b from-[#facc15] to-[#ea580c] px-3 py-1.5 font-display text-xs font-extrabold text-white shadow transition active:translate-y-[2px]"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  <span>Mischen!</span>
                </button>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {(['spectral_vanguard', 'series_architect', 'mixed_exam'] as DeckArchetype[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleApplyPreset(id)}
                    className={`rounded-lg border px-2 py-1 font-display text-[10.5px] font-bold transition ${
                      profile.selectedHero === id
                        ? 'border-[#fde047] bg-[#2563eb] text-white shadow'
                        : 'border-[#78522d] bg-[#24160c] text-[#f2d9aa]'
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

            {/* Counter Triangle Mini Legend */}
            <div className="rounded-xl border border-[#fde047]/50 bg-[#1e120a]/85 px-2.5 py-1 text-center font-mono text-[9.5px] font-bold text-[#fef08a]">
              Konter-Logik (×1.5): 🗡️ Brecher &gt; 🛡️ Tank &gt; 🔥 Fläche &gt; 🗡️ Brecher
            </div>

            {swapInCardId && (
              <div className="flex items-center justify-between rounded-xl border-2 border-[#4ade80] bg-[#15803d] px-3 py-1.5 font-display text-xs font-extrabold text-white shadow">
                <span>Tippe auf eine Deck-Karte → tauscht „{CLASH_CARDS[swapInCardId]?.shortName}“ ein!</span>
                <button type="button" onClick={() => setSwapInCardId(null)} className="ml-2">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* 4×2 Illustrated Deck Grid */}
            <div className="grid grid-cols-4 gap-1.5">
              {profile.activeDeck.map((cardId, idx) => {
                const card = CLASH_CARDS[cardId];
                if (!card) return null;
                const lvl = getCardLevel(profile, cardId);
                const stats = getCardEffectiveStats(cardId, lvl);
                const isBlue = card.discipline === 'linalg';
                const cardCls =
                  card.rarity === 'legendary'
                    ? 'border-[#f0abfc] bg-gradient-to-b from-[#fef9c3] via-[#fce7f3] to-[#e9d5ff] text-[#581c87]'
                    : card.rarity === 'epic'
                      ? 'border-[#c084fc] bg-gradient-to-b from-[#fffdf4] to-[#f3e8ff] text-[#581c87]'
                      : isBlue
                        ? 'border-[#93c5fd] bg-gradient-to-b from-[#fffdf4] to-[#dbeafe] text-[#1e3a8a]'
                        : 'border-[#fcd34d] bg-gradient-to-b from-[#fffdf4] to-[#fef3c7] text-[#78350f]';

                return (
                  <button
                    key={`${cardId}_${idx}`}
                    type="button"
                    onClick={() => handleDeckSlotTap(idx, cardId)}
                    className={`flex flex-col items-center justify-between rounded-xl border-2 p-1 text-center shadow transition active:scale-95 ${
                      swapInCardId ? 'animate-pulse ring-2 ring-[#4ade80]' : ''
                    } ${cardCls}`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#9333ea] font-mono text-[9px] font-extrabold text-white">
                        {card.elixir}
                      </span>
                      <span className="text-[10px]">{COUNTER_INFO[card.counterClass].emoji}</span>
                    </div>
                    <img src={card.artPath} alt={card.shortName} className="my-0.5 h-10 w-10 object-contain" />
                    <span className="w-full truncate font-display text-[9.5px] font-extrabold">
                      {card.shortName}
                    </span>
                    <span className="mt-0.5 w-full rounded bg-black/10 font-mono text-[8px] font-bold">
                      Lv.{lvl} · {stats.damage > 0 ? `⚔${stats.damage}` : `🛡${stats.shield}`}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Collection Drawer */}
            <div className="panel-iron rounded-2xl p-2.5">
              <div className="mb-1.5 font-display text-[11px] font-bold text-[#f2d9aa]">
                Kartensammlung ({profile.unlockedCards.length}/{ALL_CLASH_CARD_IDS.length} freigeschaltet)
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
                      className={`flex flex-col items-center rounded-xl border-2 p-1 text-center transition ${
                        !unlocked
                          ? 'border-[#581c87] bg-[#1e1029]/90 text-[#c084fc] opacity-80'
                          : card.rarity === 'legendary'
                            ? 'border-[#f0abfc] bg-gradient-to-b from-[#7e22ce] to-[#4c1d95] text-white'
                            : 'border-[#8a6035] bg-[#362213] text-[#fff8dc] hover:border-[#fde047]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#9333ea] font-mono text-[8.5px] font-extrabold text-white">
                          {card.elixir}
                        </span>
                        {!unlocked ? (
                          <Lock className="h-3 w-3 text-[#f0abfc]" />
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
                        {unlocked ? card.shortName : 'Truhe!'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ══ TAB 3: QUESTS, TROPHÄEN & MATHE-MEISTERSCHAFT ═══════ */}
        {tab === 'quests' && (
          <div className="relative z-10 flex h-full flex-col gap-2.5 overflow-y-auto px-3 py-2.5">
            <div className="rounded-2xl border-2 border-[#fde047] bg-[#fffdf4]/95 p-3 text-[#2b1a0c] shadow-lg">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-extrabold">
                <Sparkles className="h-4 w-4 text-[#d97706]" /> Tägliche Quests
              </h3>
              <div className="mt-2 space-y-2">
                {profile.quests.map((q) => {
                  const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                  const ready = !q.claimed && q.progress >= q.target;
                  return (
                    <div key={q.id} className="rounded-xl border border-[#d6b276] bg-[#fff9eb] p-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-display text-xs font-extrabold">{q.title}</div>
                          <div className="font-mono text-[10px] font-bold text-[#785129]">
                            {Math.min(q.progress, q.target)}/{q.target} · +{q.rewardGold}g
                            {q.rewardChest ? ` + ${q.rewardChest === 'magic' ? 'Magietruhe' : 'Goldtruhe'}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!ready}
                          onClick={() => handleClaimQuest(q)}
                          className={`shrink-0 rounded-lg border-2 px-2.5 py-1 font-display text-[10.5px] font-extrabold ${
                            q.claimed
                              ? 'border-[#86efac] bg-[#dcfce7] text-[#15803d]'
                              : ready
                                ? 'animate-pulse border-[#fef08a] bg-[#16a34a] text-white shadow'
                                : 'border-[#d6b276] bg-[#f0dcb4] text-[#8a6539]'
                          }`}
                        >
                          {q.claimed ? '✓ Erledigt' : ready ? 'Abholen!' : `${pct}%`}
                        </button>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#e6d2aa]">
                        <div
                          className="h-full bg-gradient-to-r from-[#f59e0b] to-[#22c55e]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border-2 border-[#fde047] bg-[#fffdf4] p-2 text-center text-[#2b1a0c]">
                <Trophy className="mx-auto h-4 w-4 text-[#d97706]" />
                <div className="font-display text-lg font-extrabold">{profile.trophies}</div>
                <div className="text-[9.5px] font-bold text-[#785129]">Trophäen</div>
              </div>
              <div className="rounded-xl border-2 border-[#fde047] bg-[#fffdf4] p-2 text-center text-[#2b1a0c]">
                <Crown className="mx-auto h-4 w-4 text-[#2563eb]" />
                <div className="font-display text-lg font-extrabold">{profile.wins}</div>
                <div className="text-[9.5px] font-bold text-[#785129]">Siege</div>
              </div>
              <div className="rounded-xl border-2 border-[#fde047] bg-[#fffdf4] p-2 text-center text-[#2b1a0c]">
                <Flame className="mx-auto h-4 w-4 text-[#ea580c]" />
                <div className="font-display text-lg font-extrabold">{profile.bestStreak}×</div>
                <div className="text-[9.5px] font-bold text-[#785129]">Beste Serie</div>
              </div>
            </div>

            <div className="rounded-2xl border-2 border-[#fde047] bg-[#fffdf4]/95 p-3 text-[#2b1a0c] shadow-lg">
              <h3 className="font-display text-sm font-extrabold">
                📊 Mathe-Meisterschaft (Elo {profile.elo})
              </h3>
              <div className="mt-2 space-y-1.5">
                {(Object.keys(TOPIC_LABELS_DE) as TaskTopic[]).map((topic) => {
                  const st = profile.topicStats[topic] ?? { solved: 0, total: 0 };
                  const pct = st.total > 0 ? Math.round((st.solved / st.total) * 100) : 0;
                  return (
                    <div key={topic}>
                      <div className="flex justify-between text-[11px] font-bold">
                        <span>{TOPIC_LABELS_DE[topic]}</span>
                        <span className="font-mono text-[10px] text-[#785129]">
                          {st.total > 0 ? `${st.solved}/${st.total} (${pct}%)` : 'Noch offen'}
                        </span>
                      </div>
                      <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e6d2aa]">
                        <div
                          className="h-full bg-gradient-to-r from-[#22c55e] to-[#16a34a]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ══ TAB 4: OFFLINE-FORMELSAMMLUNG ═══════════════════════ */}
        {tab === 'formulas' && <FormulaSheetTab />}
      </main>

      {/* ── SLEEK 4-TAB CLASH ROYALE BOTTOM NAV ─────────────────── */}
      <nav className="relative z-20 grid h-16 shrink-0 grid-cols-4 gap-1 border-t-2 border-[#c9953c] bg-gradient-to-b from-[#332011] to-[#1f1208] px-2 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1.5">
        <button
          type="button"
          id="tab-deck"
          onClick={() => setTab('deck')}
          className={`flex flex-col items-center justify-center rounded-xl border-2 font-display text-[11px] font-extrabold transition ${
            tab === 'deck'
              ? 'border-[#fde047] bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] text-white shadow'
              : 'border-[#5c3d22] bg-[#24160c] text-[#d6b78d]'
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>Deck</span>
        </button>

        <button
          type="button"
          id="tab-battle"
          onClick={() => setTab('battle')}
          className={`flex flex-col items-center justify-center rounded-xl border-2 font-display text-[11px] font-extrabold transition ${
            tab === 'battle'
              ? 'border-[#fef08a] bg-gradient-to-b from-[#facc15] to-[#ea580c] text-white shadow'
              : 'border-[#5c3d22] bg-[#24160c] text-[#d6b78d]'
          }`}
        >
          <Swords className="h-4 w-4" />
          <span>Kampf</span>
        </button>

        <button
          type="button"
          id="tab-quests"
          onClick={() => setTab('quests')}
          className={`relative flex flex-col items-center justify-center rounded-xl border-2 font-display text-[11px] font-extrabold transition ${
            tab === 'quests'
              ? 'border-[#fde047] bg-gradient-to-b from-[#22c55e] to-[#15803d] text-white shadow'
              : 'border-[#5c3d22] bg-[#24160c] text-[#d6b78d]'
          }`}
        >
          {unclaimedQuests > 0 && (
            <span className="absolute right-1.5 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#ef4444] font-mono text-[9px] font-extrabold text-white">
              {unclaimedQuests}
            </span>
          )}
          <Trophy className="h-4 w-4" />
          <span>Quests</span>
        </button>

        <button
          type="button"
          id="tab-formulas"
          onClick={() => setTab('formulas')}
          className={`flex flex-col items-center justify-center rounded-xl border-2 font-display text-[11px] font-extrabold transition ${
            tab === 'formulas'
              ? 'border-[#fde047] bg-gradient-to-b from-[#a855f7] to-[#7e22ce] text-white shadow'
              : 'border-[#5c3d22] bg-[#24160c] text-[#d6b78d]'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Formeln</span>
        </button>
      </nav>

      {/* ── CLEAN CARD DETAIL ACTION MODAL (NO MORE CONFUSING SWAPS!) ── */}
      {inspectedCardId && CLASH_CARDS[inspectedCardId] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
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
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[340px] rounded-3xl border-[3px] border-[#fde047] bg-gradient-to-b from-[#fffdf4] to-[#f4dfb6] p-4 text-center text-[#2b1a0c] shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <span className={`rounded-full px-2.5 py-0.5 font-display text-[10px] font-extrabold ${cInfo.badgeCls}`}>
                    {cInfo.emoji} {cInfo.label}
                  </span>
                  <span className="flex items-center gap-1 rounded-full bg-[#9333ea] px-2.5 py-0.5 font-mono text-xs font-extrabold text-white">
                    <Droplets className="h-3 w-3" /> {card.elixir} Elixier
                  </span>
                </div>

                <img
                  src={card.artPath}
                  alt={card.name}
                  className="mx-auto my-2 h-28 w-28 object-contain drop-shadow-lg"
                />
                <h3 className="font-display text-xl font-extrabold">
                  {card.name} <span className="text-[#b45309]">Lv.{lvl}</span>
                </h3>
                <p className="mt-0.5 text-xs font-bold text-[#6e4b26]">{card.flavor}</p>

                <div className="mt-2 rounded-xl border border-[#d6b276] bg-white p-2 text-[11px] font-bold text-[#3d2814]">
                  <div>{cInfo.beatsText}</div>
                  <div className="mt-1 font-mono text-[#1e40af]">
                    {stats.damage > 0 ? `⚔️ ${stats.damage} DMG` : ''}{' '}
                    {stats.shield > 0 ? `🛡️ +${stats.shield} Schild` : ''}{' '}
                    {stats.unitHp > 0 ? `❤️ ${stats.unitHp} HP` : ''}
                  </div>
                </div>

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={!canUpgrade}
                    onClick={() => handleUpgradeCard(inspectedCardId)}
                    className={`flex flex-1 items-center justify-center gap-1 rounded-xl border-2 border-b-4 py-2 font-display text-xs font-extrabold ${
                      canUpgrade
                        ? 'border-[#86efac] border-b-[#166534] bg-[#16a34a] text-white'
                        : 'border-[#c4a678] border-b-[#8a6d43] bg-[#e5d2ad] text-[#785129]'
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
                      className="flex flex-1 items-center justify-center gap-1 rounded-xl border-2 border-[#93c5fd] border-b-4 border-b-[#1e40af] bg-[#2563eb] py-2 font-display text-xs font-extrabold text-white"
                    >
                      Ins Deck!
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Interactive Chest Opening Modal */}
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
