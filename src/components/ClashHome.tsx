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
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { triggerHaptic } from '../audio/haptics';
import { sfx } from '../audio/sfx';
import { HERO_CLASSES } from '../data/rpg';
import {
  ALL_CLASH_CARD_IDS,
  ARENAS,
  CLASH_CARDS,
  PRESET_DECKS,
  TOPIC_LABELS_DE,
  getAverageElixir,
  getCardEffectiveStats,
  getCardLevel,
  getCardUpgradeCost,
  rollChestLoot,
  type DailyQuest,
  type PendingChest,
  type PlayerProfile,
} from '../game/clashDeck';
import type { DeckArchetype } from '../game/types';
import type { TaskTopic } from '../math/taskGenerator';
import { ChestModal, type ChestLootResult } from './ChestModal';
import { FormulaSheetTab } from './FormulaSheetTab';

type HubTab = 'deck' | 'battle' | 'quests' | 'formulas';

interface ClashHomeProps {
  profile: PlayerProfile;
  selectedArena: number;
  weakestTopic: TaskTopic | null;
  missedTopicCount: number;
  audioOn: boolean;
  musicOn: boolean;
  onSelectArena: (idx: number) => void;
  onToggleAudio: () => void;
  onToggleMusic: () => void;
  onStartBattle: (opts?: { seedCode?: string | null; revengeTopic?: TaskTopic | null }) => void;
  onUpdateProfile: (updater: (prev: PlayerProfile) => PlayerProfile) => void;
}

const HERO_ART: Record<DeckArchetype, string> = {
  spectral_vanguard: './art/hero_knight.webp',
  series_architect: './art/hero_mage.webp',
  mixed_exam: './art/hero_scholar.webp',
};

const APK_RELEASE_URL = './Vectoria-Royale.apk';

export const ClashHome: React.FC<ClashHomeProps> = ({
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
  const [pendingSwapCard, setPendingSwapCard] = useState<string | null>(null);
  const [selectedDeckCard, setSelectedDeckCard] = useState<string | null>(null);
  const [activeChestLoot, setActiveChestLoot] = useState<ChestLootResult | null>(null);
  const [seedOpen, setSeedOpen] = useState(false);
  const [seedInput, setSeedInput] = useState('KLAUSUR-42');

  const isInsideApk =
    typeof window !== 'undefined' && window.location.hostname === 'appassets.vectoria.local';

  const arena = ARENAS[selectedArena] ?? ARENAS[0];
  const hero = HERO_CLASSES[profile.selectedHero];
  const arenaUnlocked = profile.trophies >= arena.minTrophies || selectedArena === 0;
  const avgElixir = getAverageElixir(profile.activeDeck);
  const unclaimedQuests = profile.quests.filter((q) => !q.claimed && q.progress >= q.target).length;

  const handleApplyPreset = (preset: DeckArchetype) => {
    sfx.playCardSnap();
    triggerHaptic('tap');
    onUpdateProfile((prev) => ({
      ...prev,
      selectedHero: preset,
      activeDeck: [...PRESET_DECKS[preset]],
    }));
    setPendingSwapCard(null);
    setSelectedDeckCard(null);
  };

  const handleDeckSlotTap = (slotIdx: number, currentCardId: string) => {
    if (pendingSwapCard) {
      if (profile.activeDeck.includes(pendingSwapCard)) {
        setPendingSwapCard(null);
        return;
      }
      sfx.playMatrixLock();
      triggerHaptic('tap');
      onUpdateProfile((prev) => {
        const nextDeck = [...prev.activeDeck];
        nextDeck[slotIdx] = pendingSwapCard;
        return { ...prev, activeDeck: nextDeck };
      });
      setPendingSwapCard(null);
      setSelectedDeckCard(null);
      return;
    }
    sfx.playCardHover();
    setSelectedDeckCard((cur) => (cur === currentCardId ? null : currentCardId));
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
      cardLevels: {
        ...prev.cardLevels,
        [cardId]: lvl + 1,
      },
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
            {
              id: `qchest_${Date.now()}`,
              tier: quest.rewardChest,
              sourceLabel: quest.title,
            },
          ].slice(0, 4)
        : prev.chests,
      quests: prev.quests.map((q) => (q.id === quest.id ? { ...q, claimed: true } : q)),
    }));
  };

  const collectionCards = ALL_CLASH_CARD_IDS.filter((id) => !profile.activeDeck.includes(id));

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-[490px] flex-col overflow-hidden bg-[#2b1a0c] shadow-[0_0_60px_rgba(0,0,0,0.75)]">
      {/* ── TOP CLASH ROYALE RESOURCE BAR ───────────────────────── */}
      <header className="panel-iron flex h-12 shrink-0 items-center justify-between gap-1.5 px-2.5">
        <div className="flex items-center gap-1.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#fde047] bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] font-display text-sm font-extrabold text-white shadow">
            {profile.level}
          </div>
          <div className="leading-tight">
            <div className="font-display text-xs font-extrabold tracking-wide text-[#fff8dc]">
              VECTORIA
            </div>
            <div className="font-mono text-[9px] font-bold text-[#fde047]">
              🏆 {profile.trophies} · Elo {profile.elo}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <span className="flex items-center gap-1 rounded-lg border-2 border-[#fde047] bg-[#92400e] px-2 py-0.5 font-mono text-[10.5px] font-extrabold text-white shadow">
            <Coins className="h-3 w-3 text-[#fef08a]" /> {profile.gold}
          </span>
          <span className="flex items-center gap-1 rounded-lg border-2 border-[#fde047] bg-[#1e40af] px-2 py-0.5 font-mono text-[10.5px] font-extrabold text-white shadow">
            <Crown className="h-3 w-3 text-[#fef08a]" /> {profile.crowns}
          </span>
          <button
            type="button"
            onClick={onToggleMusic}
            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
              musicOn
                ? 'border-[#fde047] bg-[#7c3aed] text-white'
                : 'border-[#8a6035] bg-[#291a0e] text-[#8a6d4b]'
            }`}
            title="Fantasy-Musik an/aus"
            aria-label="Musik"
          >
            <Music className="h-3.5 w-3.5" />
          </button>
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

      {/* ── MAIN TAB CONTENT ────────────────────────────────────── */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        <img
          src="./art/dungeon_arena.jpg"
          alt="Arena Backdrop"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover brightness-[0.82] saturate-[1.06]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#1e3a6d]/45 via-[#24150a]/35 to-[#1f1208]/85" />

        {/* ══ TAB 1: KAMPF (ZERO-SCROLL CLASH ROYALE BATTLE HUB) ══ */}
        {tab === 'battle' && (
          <div className="relative z-10 flex h-full flex-col items-center justify-between px-3 py-2.5">
            {/* Arena Showcase Card */}
            <motion.div
              key={`arena_${selectedArena}`}
              initial={{ opacity: 0.55, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative flex w-full flex-col items-center rounded-3xl border-[3px] border-[#fde047] bg-gradient-to-b from-[#fffdf4]/95 to-[#f3ddb0]/95 p-3 text-[#2b1a0c] shadow-[0_7px_0_#78350f,0_16px_32px_rgba(0,0,0,0.45)]"
            >
              <div className="flex w-full items-center justify-between">
                <button
                  type="button"
                  disabled={selectedArena === 0}
                  onClick={() => onSelectArena(Math.max(0, selectedArena - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#c49245] bg-[#fff8ea] text-[#5c3c1b] disabled:opacity-35"
                  aria-label="Vorherige Arena"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <div className="text-center">
                  <div className="font-mono text-[9.5px] font-extrabold uppercase tracking-wider text-[#b45309]">
                    {arena.name} · ab {arena.minTrophies} 🏆
                  </div>
                  <h2 className="font-display text-lg font-extrabold text-[#2b1a0c]">
                    {arena.bossName}
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={selectedArena >= ARENAS.length - 1}
                  onClick={() => onSelectArena(Math.min(ARENAS.length - 1, selectedArena + 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#c49245] bg-[#fff8ea] text-[#5c3c1b] disabled:opacity-35"
                  aria-label="Nächste Arena"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              {/* Hero vs Boss Medallion */}
              <div className="relative my-1.5 flex h-28 w-full items-center justify-center gap-6 overflow-hidden rounded-2xl border-2 border-[#d4aa63] bg-gradient-to-b from-[#60a5fa]/40 via-[#fef3c7]/75 to-[#fde68a]/70">
                <img
                  src={HERO_ART[profile.selectedHero]}
                  alt={hero.className}
                  className="h-24 w-auto object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.35)]"
                />
                <span className="rounded-full border-2 border-[#fde047] bg-[#dc2626] px-2.5 py-0.5 font-display text-xs font-extrabold text-white shadow">
                  2 SPUREN
                </span>
                <img
                  src={arena.bossArt}
                  alt={arena.bossName}
                  className={`h-26 w-auto object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.4)] ${
                    !arenaUnlocked ? 'brightness-50 grayscale' : ''
                  }`}
                />
                {!arenaUnlocked && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 text-white">
                    <Lock className="h-7 w-7 text-[#fde047]" />
                    <span className="mt-0.5 font-display text-xs font-bold">
                      Benötigt {arena.minTrophies} Trophäen 🏆
                    </span>
                  </div>
                )}
              </div>

              <p className="text-center text-[11px] font-bold text-[#6e4b26]">{arena.tagline}</p>

              {/* Compact 8-Card Deck Preview Strip */}
              <button
                type="button"
                onClick={() => setTab('deck')}
                className="mt-2 flex w-full items-center justify-between rounded-xl border-2 border-[#d4aa63] bg-[#fffdf7] px-2 py-1 text-left transition hover:border-[#2563eb]"
              >
                <div className="flex items-center gap-1">
                  {profile.activeDeck.map((cid) => (
                    <span
                      key={cid}
                      className={`flex h-6 w-6 items-center justify-center rounded-md border text-xs ${
                        CLASH_CARDS[cid]?.rarity === 'legendary'
                          ? 'border-[#e879f9] bg-[#fae8ff]'
                          : 'border-[#d6b276] bg-[#fef3c7]'
                      }`}
                    >
                      {CLASH_CARDS[cid]?.emoji}
                    </span>
                  ))}
                </div>
                <span className="flex items-center gap-0.5 font-mono text-[10px] font-extrabold text-[#9333ea]">
                  <Droplets className="h-3 w-3 fill-[#d946ef]" /> Ø{avgElixir}
                </span>
              </button>
            </motion.div>

            {/* Interactive Chest Row + Quick Action Pills (Fehler-Rache & Freunde-Seed!) */}
            <div className="w-full space-y-1.5">
              {profile.chests.length > 0 && (
                <div className="flex gap-1.5">
                  {profile.chests.slice(0, 3).map((chest) => (
                    <button
                      key={chest.id}
                      type="button"
                      onClick={() => handleOpenChest(chest)}
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 px-2 py-1.5 font-display text-[11px] font-extrabold text-white shadow-md transition active:scale-95 ${
                        chest.tier === 'magic'
                          ? 'animate-pulse border-[#f0abfc] bg-gradient-to-b from-[#a855f7] to-[#6b21a8]'
                          : chest.tier === 'gold'
                            ? 'animate-pulse border-[#fef08a] bg-gradient-to-b from-[#f59e0b] to-[#b45309]'
                            : 'border-[#cbd5e1] bg-gradient-to-b from-[#64748b] to-[#334155]'
                      }`}
                    >
                      <Gift className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {chest.tier === 'magic'
                          ? 'Magietruhe!'
                          : chest.tier === 'gold'
                            ? 'Goldtruhe!'
                            : 'Silbertruhe'}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Quick Modes Row: Fehler-Rache (2x Gold) + Freunde-Seed */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={!weakestTopic}
                  onClick={() => {
                    if (!weakestTopic) return;
                    sfx.playMatrixLock();
                    onStartBattle({ revengeTopic: weakestTopic });
                  }}
                  className={`flex items-center justify-center gap-1 rounded-xl border-2 px-2 py-1.5 font-display text-[11px] font-extrabold transition ${
                    weakestTopic
                      ? 'border-[#fca5a5] bg-[#dc2626] text-white shadow hover:brightness-110'
                      : 'border-[#634326] bg-[#291a0e]/85 text-[#9c8263]'
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>
                    {weakestTopic ? `Fehler-Rache (${missedTopicCount}) 2×` : 'Keine Fehler offen'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSeedOpen((o) => !o)}
                  className="flex items-center justify-center gap-1 rounded-xl border-2 border-[#c084fc] bg-[#6d28d9] px-2 py-1.5 font-display text-[11px] font-extrabold text-white shadow transition hover:brightness-110"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Freunde-Seed-Duell</span>
                </button>
              </div>

              {seedOpen && (
                <div className="panel-iron flex items-center gap-1.5 rounded-xl p-1.5">
                  <input
                    type="text"
                    value={seedInput}
                    onChange={(e) => setSeedInput(e.target.value.toUpperCase().slice(0, 14))}
                    placeholder="CODE z.B. KLAUSUR-42"
                    className="min-w-0 flex-1 rounded-lg border border-[#b88940] bg-[#1e120a] px-2 py-1 font-mono text-xs font-extrabold uppercase text-[#fef08a] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const code = seedInput.trim() || 'KLAUSUR-42';
                      sfx.playMatrixLock();
                      onStartBattle({ seedCode: code });
                    }}
                    className="shrink-0 rounded-lg border border-[#fef08a] bg-[#ea580c] px-3 py-1 font-display text-xs font-extrabold text-white"
                  >
                    Start!
                  </button>
                </div>
              )}

              {/* Primary Giant Battle CTA */}
              <button
                type="button"
                id="btn-start-clash"
                disabled={!arenaUnlocked}
                onClick={() => {
                  sfx.playMatrixLock();
                  triggerHaptic('crit');
                  onStartBattle();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-[3px] border-[#fef08a] border-b-[5px] border-b-[#9a3412] bg-gradient-to-b from-[#facc15] via-[#f59e0b] to-[#ea580c] py-3 font-display text-xl font-extrabold uppercase tracking-wider text-white shadow-xl transition hover:brightness-110 active:translate-y-[2px] disabled:opacity-50"
              >
                <Swords className="h-5 w-5 text-[#fff8dc]" />
                <span>KAMPF STARTEN!</span>
              </button>

              {!isInsideApk && (
                <a
                  href={APK_RELEASE_URL}
                  download="Vectoria-Royale.apk"
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#86efac] bg-[#15803d]/90 py-1 font-display text-[11px] font-bold text-white shadow transition hover:brightness-110"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Android App v2.0 (.APK) herunterladen</span>
                </a>
              )}
            </div>
          </div>
        )}

        {/* ══ TAB 2: CLASH ROYALE 8-CARD DECK BUILDER ═════════════ */}
        {tab === 'deck' && (
          <div className="relative z-10 flex h-full flex-col gap-2 overflow-y-auto px-3 py-2.5">
            <div className="panel-iron rounded-xl p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-bold text-[#fef08a]">
                  Kampf-Deck (8 Karten · {profile.unlockedCards.length}/{ALL_CLASH_CARD_IDS.length} frei)
                </span>
                <span className="flex items-center gap-1 rounded-full bg-[#9333ea] px-2 py-0.5 font-mono text-[10px] font-extrabold text-white">
                  <Droplets className="h-3 w-3" /> Ø {avgElixir}
                </span>
              </div>

              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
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

            {pendingSwapCard && (
              <div className="animate-pulse rounded-xl border-2 border-[#fde047] bg-[#ea580c] px-3 py-1.5 text-center font-display text-xs font-extrabold text-white shadow">
                Tippe oben auf eine Deck-Karte, um „{CLASH_CARDS[pendingSwapCard]?.name}“ einzuwechseln!
              </div>
            )}

            {/* 4×2 Active Deck Grid */}
            <div className="grid grid-cols-4 gap-1.5">
              {profile.activeDeck.map((cardId, idx) => {
                const card = CLASH_CARDS[cardId];
                if (!card) return null;
                const lvl = getCardLevel(profile, cardId);
                const stats = getCardEffectiveStats(cardId, lvl);
                const isSelected = selectedDeckCard === cardId;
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
                    className={`flex flex-col justify-between rounded-xl border-2 p-1.5 text-center transition ${
                      pendingSwapCard ? 'animate-pulse border-[#fde047]' : ''
                    } ${isSelected ? 'ring-2 ring-[#facc15]' : ''} ${cardCls}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#9333ea] font-mono text-[9px] font-extrabold text-white">
                        {card.elixir}
                      </span>
                      <span className="font-mono text-[8.5px] font-extrabold">Lv.{lvl}</span>
                    </div>
                    <span className="my-0.5 text-xl leading-none">{card.emoji}</span>
                    <span className="w-full truncate font-display text-[9.5px] font-extrabold">
                      {card.shortName}
                    </span>
                    <span className="mt-0.5 rounded bg-black/10 px-1 font-mono text-[8.5px] font-bold">
                      {stats.damage > 0 ? `⚔${stats.damage}` : `🛡${stats.shield}`}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedDeckCard && CLASH_CARDS[selectedDeckCard] && (
              <div className="rounded-xl border-2 border-[#fde047] bg-[#fffdf4] p-2.5 text-[#2b1a0c] shadow-lg">
                {(() => {
                  const card = CLASH_CARDS[selectedDeckCard];
                  const lvl = getCardLevel(profile, selectedDeckCard);
                  const cost = getCardUpgradeCost(lvl);
                  const canUpgrade = profile.gold >= cost && lvl < 5;
                  return (
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-display text-sm font-extrabold">
                          {card.emoji} {card.name} (Lv.{lvl})
                        </div>
                        <div className="text-[11px] font-bold text-[#785129]">
                          {card.topicLabel} · {card.flavor}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canUpgrade}
                        onClick={() => handleUpgradeCard(selectedDeckCard)}
                        className={`flex shrink-0 items-center gap-1 rounded-xl border-2 px-2.5 py-1.5 font-display text-xs font-extrabold transition ${
                          canUpgrade
                            ? 'border-[#86efac] border-b-4 border-b-[#166534] bg-[#16a34a] text-white'
                            : 'border-[#c4a678] bg-[#e5d2ad] text-[#785129]'
                        }`}
                      >
                        <ArrowUpCircle className="h-3.5 w-3.5" />
                        <span>{lvl >= 5 ? 'MAX' : `${cost}g`}</span>
                      </button>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Collection (Unlocked + Locked Legendaries!) */}
            <div className="panel-iron rounded-xl p-2">
              <div className="mb-1.5 font-display text-[11px] font-bold text-[#f2d9aa]">
                Kartensammlung (Antippen zum Einwechseln)
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {collectionCards.map((cardId) => {
                  const card = CLASH_CARDS[cardId];
                  if (!card) return null;
                  const unlocked = profile.unlockedCards.includes(cardId);
                  const isQueued = pendingSwapCard === cardId;
                  return (
                    <button
                      key={cardId}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        sfx.playCardHover();
                        setPendingSwapCard((cur) => (cur === cardId ? null : cardId));
                      }}
                      className={`relative flex flex-col items-center rounded-xl border-2 p-1.5 text-center transition ${
                        !unlocked
                          ? 'border-[#581c87] bg-[#1e1029]/90 text-[#c084fc] opacity-80'
                          : isQueued
                            ? 'border-[#fde047] bg-[#ea580c] text-white shadow'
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
                          <span className="text-[8px] font-bold opacity-80">{card.rarity === 'legendary' ? '★LEG' : card.rarity === 'epic' ? 'EPI' : ''}</span>
                        )}
                      </div>
                      <span className={`my-0.5 text-lg leading-none ${!unlocked ? 'grayscale' : ''}`}>
                        {card.emoji}
                      </span>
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
            {/* Daily Quests Card */}
            <div className="rounded-2xl border-2 border-[#fde047] bg-[#fffdf4]/95 p-3 text-[#2b1a0c] shadow-lg">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-extrabold">
                <Sparkles className="h-4 w-4 text-[#d97706]" /> Tägliche Quests
              </h3>
              <div className="mt-2 space-y-2">
                {profile.quests.map((q) => {
                  const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                  const ready = !q.claimed && q.progress >= q.target;
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-[#d6b276] bg-[#fff9eb] p-2"
                    >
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

            {/* Stats Summary */}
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

            {/* Per-Topic Mastery */}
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

        {/* ══ TAB 4: OFFLINE-FORMELSAMMLUNG (SPICKZETTEL) ═════════ */}
        {tab === 'formulas' && <FormulaSheetTab />}
      </main>

      {/* ── BOTTOM 4-TAB CLASH ROYALE NAVIGATION BAR ────────────── */}
      <nav className="panel-iron grid h-16 shrink-0 grid-cols-4 gap-1 px-2 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1.5">
        <button
          type="button"
          id="tab-deck"
          onClick={() => setTab('deck')}
          className={`flex flex-col items-center justify-center rounded-xl border-2 font-display text-[11px] font-extrabold transition ${
            tab === 'deck'
              ? 'border-[#fde047] bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] text-white shadow'
              : 'border-[#6b4829] bg-[#24160c] text-[#d6b78d]'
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
              : 'border-[#6b4829] bg-[#24160c] text-[#d6b78d]'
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
              : 'border-[#6b4829] bg-[#24160c] text-[#d6b78d]'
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
              : 'border-[#6b4829] bg-[#24160c] text-[#d6b78d]'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          <span>Formeln</span>
        </button>
      </nav>

      {/* Tap-to-Open Chest Overlay */}
      <ChestModal loot={activeChestLoot} onClose={() => setActiveChestLoot(null)} />
    </div>
  );
};
