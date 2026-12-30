import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpCircle,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Download,
  Droplets,
  Flame,
  Layers,
  Lock,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { sfx } from '../audio/sfx';
import { BOSSES, BOSS_ORDER } from '../data/bosses';
import { HERO_CLASSES } from '../data/rpg';
import {
  ALL_CLASH_CARD_IDS,
  CLASH_CARDS,
  PRESET_DECKS,
  TOPIC_LABELS_DE,
  getAverageElixir,
  getCardEffectiveStats,
  getCardLevel,
  getCardUpgradeCost,
  type PlayerProfile,
} from '../game/clashDeck';
import type { DeckArchetype } from '../game/types';
import type { TaskTopic } from '../math/taskGenerator';

type HubTab = 'deck' | 'battle' | 'stats';

interface ClashHomeProps {
  profile: PlayerProfile;
  selectedArena: number;
  audioOn: boolean;
  onSelectArena: (idx: number) => void;
  onToggleAudio: () => void;
  onStartBattle: () => void;
  onUpdateProfile: (updater: (prev: PlayerProfile) => PlayerProfile) => void;
}

const HERO_ART: Record<DeckArchetype, string> = {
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

const APK_RELEASE_URL =
  'https://github.com/JelacicBan/vectoria-matrices-and-limits/releases/latest/download/Vectoria-Royale.apk';

export const ClashHome: React.FC<ClashHomeProps> = ({
  profile,
  selectedArena,
  audioOn,
  onSelectArena,
  onToggleAudio,
  onStartBattle,
  onUpdateProfile,
}) => {
  const [tab, setTab] = useState<HubTab>('battle');
  const [pendingSwapCard, setPendingSwapCard] = useState<string | null>(null);
  const [selectedDeckCard, setSelectedDeckCard] = useState<string | null>(null);

  const isInsideApk =
    typeof window !== 'undefined' && window.location.hostname === 'appassets.vectoria.local';

  const bossId = BOSS_ORDER[selectedArena] ?? BOSS_ORDER[0];
  const boss = BOSSES[bossId] ?? BOSSES.nullspace_golem;
  const hero = HERO_CLASSES[profile.selectedHero];
  const arenaUnlocked = selectedArena <= profile.highestArenaUnlocked;
  const avgElixir = getAverageElixir(profile.activeDeck);

  const handleApplyPreset = (preset: DeckArchetype) => {
    sfx.playCardSnap();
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
    onUpdateProfile((prev) => ({
      ...prev,
      gold: prev.gold - cost,
      cardLevels: {
        ...prev.cardLevels,
        [cardId]: lvl + 1,
      },
    }));
  };

  const collectionCards = ALL_CLASH_CARD_IDS.filter((id) => !profile.activeDeck.includes(id));

  return (
    <div className="mx-auto flex h-[100dvh] w-full max-w-[490px] flex-col overflow-hidden bg-[#2b1a0c] shadow-[0_0_60px_rgba(0,0,0,0.75)]">
      {/* ── TOP CLASH ROYALE RESOURCE BAR ───────────────────────── */}
      <header className="panel-iron flex h-12 shrink-0 items-center justify-between gap-2 px-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#fde047] bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] font-display text-sm font-extrabold text-white shadow">
            {profile.level}
          </div>
          <div className="leading-tight">
            <div className="font-display text-xs font-extrabold tracking-wide text-[#fff8dc]">
              VECTORIA
            </div>
            <div className="font-mono text-[9.5px] font-bold text-[#f2d9aa]">
              {hero.className}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="flex items-center gap-1 rounded-lg border-2 border-[#fde047] bg-[#92400e] px-2 py-0.5 font-mono text-[11px] font-extrabold text-white shadow">
            <Coins className="h-3.5 w-3.5 text-[#fef08a]" /> {profile.gold}
          </span>
          <span className="flex items-center gap-1 rounded-lg border-2 border-[#fde047] bg-[#1e40af] px-2 py-0.5 font-mono text-[11px] font-extrabold text-white shadow">
            <Crown className="h-3.5 w-3.5 text-[#fef08a]" /> {profile.crowns}
          </span>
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
          alt="Background"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover brightness-[0.82] saturate-[1.06]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#1e3a6d]/45 via-[#24150a]/35 to-[#1f1208]/85" />

        {/* ══ TAB 1: KAMPF (ZERO-SCROLL CLASH ROYALE BATTLE HUB) ══ */}
        {tab === 'battle' && (
          <div className="relative z-10 flex h-full flex-col items-center justify-between px-3.5 py-3">
            {/* Arena Title Banner */}
            <div className="text-center">
              <span className="inline-flex items-center gap-1 rounded-full border-2 border-[#fde047] bg-[#1e40af]/92 px-3 py-0.5 font-display text-[11px] font-bold text-[#fef08a] shadow">
                <Sparkles className="h-3 w-3" /> LINALG 1 & ANALYSIS 1 ROYALE
              </span>
            </div>

            {/* Central Arena Showcase Card (Tap arrows to switch Arena 1-4) */}
            <motion.div
              key={`arena_${selectedArena}`}
              initial={{ opacity: 0.5, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative flex w-full flex-col items-center rounded-3xl border-[3px] border-[#fde047] bg-gradient-to-b from-[#fffdf4]/95 to-[#f3ddb0]/95 p-3.5 text-[#2b1a0c] shadow-[0_8px_0_#78350f,0_16px_32px_rgba(0,0,0,0.45)]"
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
                  <div className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#b45309]">
                    ARENA {selectedArena + 1} VON {BOSS_ORDER.length}
                  </div>
                  <h2 className="font-display text-xl font-extrabold text-[#2b1a0c]">
                    {boss.name}
                  </h2>
                </div>
                <button
                  type="button"
                  disabled={selectedArena >= BOSS_ORDER.length - 1}
                  onClick={() => onSelectArena(Math.min(BOSS_ORDER.length - 1, selectedArena + 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-[#c49245] bg-[#fff8ea] text-[#5c3c1b] disabled:opacity-35"
                  aria-label="Nächste Arena"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              {/* Boss vs Hero Arena Medallion */}
              <div className="relative my-2 flex h-36 w-full items-center justify-center gap-6 overflow-hidden rounded-2xl border-2 border-[#d4aa63] bg-gradient-to-b from-[#60a5fa]/40 via-[#fef3c7]/75 to-[#fde68a]/70">
                <img
                  src={HERO_ART[profile.selectedHero]}
                  alt={hero.className}
                  className="h-28 w-auto object-contain drop-shadow-[0_8px_10px_rgba(0,0,0,0.35)]"
                />
                <span className="rounded-full border-2 border-[#fde047] bg-[#dc2626] px-2.5 py-1 font-display text-sm font-extrabold text-white shadow">
                  VS
                </span>
                <img
                  src={BOSS_ART[boss.sigil] ?? './art/boss_determinant.webp'}
                  alt={boss.name}
                  className={`h-32 w-auto object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.4)] ${
                    !arenaUnlocked ? 'brightness-50 grayscale' : ''
                  }`}
                />
                {!arenaUnlocked && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 text-white">
                    <Lock className="h-8 w-8 text-[#fde047]" />
                    <span className="mt-1 font-display text-xs font-bold">
                      Besiege erst Arena {selectedArena}!
                    </span>
                  </div>
                )}
              </div>

              <p className="text-center text-xs font-bold text-[#6e4b26]">
                Tippe Karten im Kampf & löse kurze Mathe-Aufgaben für{' '}
                <span className="text-[#c2410c]">SUPER-CRITS</span>!
              </p>

              {/* Compact Active 8-Card Deck Mini Preview Strip */}
              <button
                type="button"
                onClick={() => setTab('deck')}
                className="mt-2.5 flex w-full items-center justify-between rounded-xl border-2 border-[#d4aa63] bg-[#fffdf7] px-2.5 py-1.5 text-left transition hover:border-[#2563eb]"
              >
                <div className="flex items-center gap-1">
                  {profile.activeDeck.map((cid) => (
                    <span
                      key={cid}
                      className="flex h-6 w-6 items-center justify-center rounded-md border border-[#d6b276] bg-[#fef3c7] text-xs"
                      title={CLASH_CARDS[cid]?.name}
                    >
                      {CLASH_CARDS[cid]?.emoji}
                    </span>
                  ))}
                </div>
                <span className="flex items-center gap-0.5 font-mono text-[10.5px] font-extrabold text-[#9333ea]">
                  <Droplets className="h-3 w-3 fill-[#d946ef]" /> Ø{avgElixir}
                </span>
              </button>
            </motion.div>

            {/* Giant Clash Royale Primary Battle CTA + Optional Android APK Link */}
            <div className="w-full space-y-2">
              <button
                type="button"
                id="btn-start-clash"
                disabled={!arenaUnlocked}
                onClick={() => {
                  sfx.playMatrixLock();
                  onStartBattle();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-[3px] border-[#fef08a] border-b-[6px] border-b-[#9a3412] bg-gradient-to-b from-[#facc15] via-[#f59e0b] to-[#ea580c] py-3.5 font-display text-xl font-extrabold uppercase tracking-wider text-white shadow-xl transition hover:brightness-110 active:translate-y-[2px] disabled:opacity-50"
              >
                <Swords className="h-6 w-6 text-[#fff8dc]" />
                <span>KAMPF STARTEN!</span>
              </button>

              {!isInsideApk && (
                <a
                  href={APK_RELEASE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#86efac] bg-[#15803d]/90 py-1.5 font-display text-xs font-bold text-white shadow transition hover:brightness-110"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Android App (.APK) herunterladen</span>
                </a>
              )}
            </div>
          </div>
        )}

        {/* ══ TAB 2: CLASH ROYALE 8-CARD DECK BUILDER ═════════════ */}
        {tab === 'deck' && (
          <div className="relative z-10 flex h-full flex-col gap-2 overflow-y-auto px-3 py-2.5">
            {/* Hero & Preset Quick Selector */}
            <div className="panel-iron rounded-xl p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-bold text-[#fef08a]">
                  Dein Kampf-Deck (8 Karten)
                </span>
                <span className="flex items-center gap-1 rounded-full bg-[#9333ea] px-2 py-0.5 font-mono text-[10px] font-extrabold text-white">
                  <Droplets className="h-3 w-3" /> Ø {avgElixir} Elixier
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
                Tippe oben auf eine Karte im Deck, um „{CLASH_CARDS[pendingSwapCard]?.name}“ einzutauschen!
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

                return (
                  <button
                    key={`${cardId}_${idx}`}
                    type="button"
                    onClick={() => handleDeckSlotTap(idx, cardId)}
                    className={`flex flex-col justify-between rounded-xl border-2 p-1.5 text-center transition ${
                      pendingSwapCard
                        ? 'animate-pulse border-[#fde047] bg-[#fffdf4] text-[#2b1a0c]'
                        : isSelected
                          ? 'border-[#fde047] bg-[#fffdf4] text-[#2b1a0c] ring-2 ring-[#facc15]'
                          : isBlue
                            ? 'border-[#93c5fd] bg-gradient-to-b from-[#fffdf4] to-[#dbeafe] text-[#1e3a8a]'
                            : 'border-[#fcd34d] bg-gradient-to-b from-[#fffdf4] to-[#fef3c7] text-[#78350f]'
                    }`}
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

            {/* Selected Card Inspector + Gold Upgrade Button */}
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
                          Thema: {card.topicLabel} · {card.flavor}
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

            {/* Card Collection to Swap In */}
            <div className="panel-iron rounded-xl p-2">
              <div className="mb-1.5 font-display text-[11px] font-bold text-[#f2d9aa]">
                Kartensammlung (Antippen zum Einwechseln)
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {collectionCards.map((cardId) => {
                  const card = CLASH_CARDS[cardId];
                  if (!card) return null;
                  const isQueued = pendingSwapCard === cardId;
                  return (
                    <button
                      key={cardId}
                      type="button"
                      onClick={() => {
                        sfx.playCardHover();
                        setPendingSwapCard((cur) => (cur === cardId ? null : cardId));
                      }}
                      className={`flex flex-col items-center rounded-xl border-2 p-1.5 text-center transition ${
                        isQueued
                          ? 'border-[#fde047] bg-[#ea580c] text-white shadow'
                          : 'border-[#8a6035] bg-[#362213] text-[#fff8dc] hover:border-[#fde047]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#9333ea] font-mono text-[8.5px] font-extrabold text-white">
                          {card.elixir}
                        </span>
                        <span className="text-[8px] font-bold opacity-80">{card.topicLabel.slice(0, 5)}</span>
                      </div>
                      <span className="my-0.5 text-lg leading-none">{card.emoji}</span>
                      <span className="w-full truncate font-display text-[9px] font-bold">
                        {card.shortName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ══ TAB 3: FORTSCHRITT & MATHE-MEISTERSCHAFT ════════════ */}
        {tab === 'stats' && (
          <div className="relative z-10 flex h-full flex-col gap-2.5 overflow-y-auto px-3 py-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border-2 border-[#fde047] bg-[#fffdf4] p-2.5 text-center text-[#2b1a0c]">
                <Trophy className="mx-auto h-5 w-5 text-[#d97706]" />
                <div className="mt-0.5 font-display text-xl font-extrabold">{profile.wins}</div>
                <div className="text-[10px] font-bold text-[#785129]">Siege</div>
              </div>
              <div className="rounded-xl border-2 border-[#fde047] bg-[#fffdf4] p-2.5 text-center text-[#2b1a0c]">
                <Crown className="mx-auto h-5 w-5 text-[#2563eb]" />
                <div className="mt-0.5 font-display text-xl font-extrabold">{profile.crowns}</div>
                <div className="text-[10px] font-bold text-[#785129]">Kronen</div>
              </div>
              <div className="rounded-xl border-2 border-[#fde047] bg-[#fffdf4] p-2.5 text-center text-[#2b1a0c]">
                <Flame className="mx-auto h-5 w-5 text-[#ea580c]" />
                <div className="mt-0.5 font-display text-xl font-extrabold">{profile.bestStreak}×</div>
                <div className="text-[10px] font-bold text-[#785129]">Beste Serie</div>
              </div>
            </div>

            <div className="rounded-2xl border-2 border-[#fde047] bg-[#fffdf4]/95 p-3 text-[#2b1a0c] shadow-lg">
              <h3 className="font-display text-sm font-extrabold">
                📚 Dein Mathe-Training (LinAlg 1 & Analysis 1)
              </h3>
              <p className="text-[11px] font-bold text-[#785129]">
                Jede gespielte Karte trainiert genau ihr Uni-Thema!
              </p>

              <div className="mt-2.5 space-y-2">
                {(Object.keys(TOPIC_LABELS_DE) as TaskTopic[]).map((topic) => {
                  const st = profile.topicStats[topic] ?? { solved: 0, total: 0 };
                  const pct = st.total > 0 ? Math.round((st.solved / st.total) * 100) : 0;
                  return (
                    <div key={topic}>
                      <div className="flex justify-between text-xs font-bold">
                        <span>{TOPIC_LABELS_DE[topic]}</span>
                        <span className="font-mono text-[11px] text-[#785129]">
                          {st.total > 0 ? `${st.solved}/${st.total} (${pct}%)` : 'Noch offen'}
                        </span>
                      </div>
                      <div className="mt-0.5 h-2 w-full overflow-hidden rounded-full bg-[#e6d2aa]">
                        <div
                          className="h-full bg-gradient-to-r from-[#22c55e] to-[#16a34a] transition-all"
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
      </main>

      {/* ── BOTTOM CLASSIC CLASH ROYALE 3-TAB NAVIGATION BAR ────── */}
      <nav className="panel-iron grid h-16 shrink-0 grid-cols-3 gap-1.5 px-2 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1.5">
        <button
          type="button"
          id="tab-deck"
          onClick={() => setTab('deck')}
          className={`flex flex-col items-center justify-center rounded-xl border-2 font-display text-xs font-extrabold transition ${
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
          className={`flex flex-col items-center justify-center rounded-xl border-2 font-display text-xs font-extrabold transition ${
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
          id="tab-stats"
          onClick={() => setTab('stats')}
          className={`flex flex-col items-center justify-center rounded-xl border-2 font-display text-xs font-extrabold transition ${
            tab === 'stats'
              ? 'border-[#fde047] bg-gradient-to-b from-[#22c55e] to-[#15803d] text-white shadow'
              : 'border-[#6b4829] bg-[#24160c] text-[#d6b78d]'
          }`}
        >
          <Trophy className="h-4 w-4" />
          <span>Erfolge</span>
        </button>
      </nav>
    </div>
  );
};
