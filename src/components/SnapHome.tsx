import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpCircle,
  BookOpen,
  Coins,
  Download,
  Flame,
  Layers,
  Lock,
  Play,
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
import type { MultiplayerRoom } from '../game/multiplayerService';
import {
  ALL_SNAP_CARD_IDS,
  SNAP_CARDS,
  SNAP_TOPIC_LABELS_DE,
  buildSmartRandomDeck,
  getCardLevel,
  getDeckAvgCost,
  getLeagueInfo,
  getUpgradeCost,
  rollVaultReward,
  type SnapProfile,
  type SnapQuest,
  type SnapVault,
} from '../game/snapCards';
import type { TaskTopic } from '../math/taskGenerator';
import { FormulaSheetTab } from './FormulaSheetTab';
import { RewardCapsuleSvg } from './icons/GameIcons';
import { MultiplayerModal } from './MultiplayerModal';
import { RewardVaultModal, type VaultLootResult } from './RewardVaultModal';
import { SnapCard } from './SnapCard';

type HomeTab = 'deck' | 'play' | 'learn';

interface SnapHomeProps {
  user: User | null;
  profile: SnapProfile;
  audioOn: boolean;
  onToggleAudio: () => void;
  onStartMatch: (opts?: { liveRoom?: MultiplayerRoom | null; seedCode?: string | null }) => void;
  onUpdateProfile: (updater: (prev: SnapProfile) => SnapProfile) => void;
}

const APK_URL = './Vectoria-Royale.apk';

export const SnapHome: React.FC<SnapHomeProps> = ({
  user,
  profile,
  audioOn,
  onToggleAudio,
  onStartMatch,
  onUpdateProfile,
}) => {
  const [tab, setTab] = useState<HomeTab>('play');
  const [learnTab, setLearnTab] = useState<'quests' | 'formulas'>('quests');
  const [inspectedCardId, setInspectedCardId] = useState<string | null>(null);
  const [swapInCardId, setSwapInCardId] = useState<string | null>(null);
  const [activeVaultLoot, setActiveVaultLoot] = useState<VaultLootResult | null>(null);
  const [mpOpen, setMpOpen] = useState(false);

  const isInsideApk = isNativeAndroidApk();
  const league = getLeagueInfo(profile.trophies);
  const leaguePct = Math.min(100, Math.round((profile.trophies / league.nextAt) * 100));
  const avgCost = getDeckAvgCost(profile.activeDeck);
  const unclaimedQuests = profile.quests.filter((q) => !q.claimed && q.progress >= q.target).length;

  const handleOpenVault = (vault: SnapVault) => {
    const rolled = rollVaultReward(vault.tier, profile);
    setActiveVaultLoot({ tier: vault.tier, ...rolled });
    triggerHaptic('crit');
    onUpdateProfile((prev) => {
      const nextUnlocked = new Set(prev.unlockedCards);
      for (const drop of rolled.cards) nextUnlocked.add(drop.cardId);
      return {
        ...prev,
        gold: prev.gold + rolled.gold,
        unlockedCards: Array.from(nextUnlocked),
        vaults: prev.vaults.filter((v) => v.id !== vault.id),
      };
    });
  };

  const handleShuffleDeck = () => {
    sfx.playLevelUp();
    triggerHaptic('crit');
    const mixed = buildSmartRandomDeck(profile.unlockedCards);
    onUpdateProfile((prev) => ({ ...prev, activeDeck: mixed }));
    setSwapInCardId(null);
  };

  const handleDeckSlotTap = (slotIdx: number, cardId: string) => {
    if (swapInCardId) {
      if (profile.activeDeck.includes(swapInCardId)) {
        setSwapInCardId(null);
        return;
      }
      sfx.playMatrixLock();
      triggerHaptic('tap');
      onUpdateProfile((prev) => {
        const next = [...prev.activeDeck];
        next[slotIdx] = swapInCardId;
        return { ...prev, activeDeck: next };
      });
      setSwapInCardId(null);
      return;
    }
    sfx.playCardHover();
    setInspectedCardId(cardId);
  };

  const handleUpgradeCard = (cardId: string) => {
    const lvl = getCardLevel(profile, cardId);
    const cost = getUpgradeCost(lvl);
    if (profile.gold < cost || lvl >= 5) return;
    sfx.playLevelUp();
    triggerHaptic('crit');
    onUpdateProfile((prev) => ({
      ...prev,
      gold: prev.gold - cost,
      cardLevels: { ...prev.cardLevels, [cardId]: lvl + 1 },
    }));
  };

  const handleClaimQuest = (quest: SnapQuest) => {
    if (quest.claimed || quest.progress < quest.target) return;
    sfx.playLevelUp();
    triggerHaptic('crit');
    onUpdateProfile((prev) => ({
      ...prev,
      gold: prev.gold + quest.rewardGold,
      vaults: quest.rewardVault
        ? [...prev.vaults, { id: `qv_${Date.now()}`, tier: quest.rewardVault, label: quest.title }].slice(0, 3)
        : prev.vaults,
      quests: prev.quests.map((q) => (q.id === quest.id ? { ...q, claimed: true } : q)),
    }));
  };

  const collectionIds = ALL_SNAP_CARD_IDS.filter((id) => !profile.activeDeck.includes(id));

  return (
    <div className="app-canvas mx-auto flex h-[100dvh] w-full max-w-[460px] flex-col overflow-hidden shadow-2xl">
      {/* ── CLEAN TOP STATUS HEADER ────────────────────────────── */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b-2 border-[#E2E8F0] bg-white px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1CB0F6] font-display text-base font-extrabold text-white shadow-[0_3px_0_#1899D6]">
            {profile.level}
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5 font-display text-base font-extrabold tracking-tight text-[#0F172A]">
              <span>VECTORIA</span>
              {user && (
                <span className="h-2 w-2 rounded-full bg-[#58CC02]" title="Online angemeldet" />
              )}
            </div>
            <div className="text-[11px] font-bold text-[#64748B]">{league.name}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 rounded-xl border-2 border-[#FEF08A] bg-[#FFFBEB] px-2.5 py-1 font-mono text-xs font-extrabold text-[#B45309]">
            <Coins className="h-3.5 w-3.5 text-[#F59E0B]" /> {profile.gold}
          </span>
          <span className="flex items-center gap-1 rounded-xl border-2 border-[#BAE6FD] bg-[#F0F9FF] px-2.5 py-1 font-mono text-xs font-extrabold text-[#0369A1]">
            <Trophy className="h-3.5 w-3.5 text-[#1CB0F6]" /> {profile.trophies}
          </span>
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

      {/* ── MAIN TAB BODY ──────────────────────────────────────── */}
      <main className="min-h-0 flex-1 overflow-hidden">
        {/* ══ TAB 1: SPIELEN (ULTRA-CLEAN DUOLINGO/SNAP HOME) ═════ */}
        {tab === 'play' && (
          <motion.div
            key="home_play"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="flex h-full flex-col justify-between px-4 py-4"
          >
            {/* League Progress Card */}
            <div className="app-surface rounded-3xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#64748B]">
                    Aktuelle Liga
                  </span>
                  <h2 className="font-display text-xl font-extrabold text-[#0F172A]">
                    {league.name}
                  </h2>
                </div>
                <div className="flex items-center gap-1 rounded-2xl bg-[#FEF3C7] px-3 py-1.5 font-display text-sm font-extrabold text-[#B45309]">
                  <Flame className="h-4 w-4 fill-[#FF9600] text-[#FF9600]" />
                  <span>{profile.bestStreak} Serie</span>
                </div>
              </div>

              <div className="mt-3">
                <div className="flex justify-between font-mono text-[11px] font-bold text-[#64748B]">
                  <span>{profile.trophies} Trophäen</span>
                  <span>Ziel: {league.nextAt}</span>
                </div>
                <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#1CB0F6] to-[#58CC02] transition-all duration-500"
                    style={{ width: `${Math.max(8, leaguePct)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Clean Featured Deck Trio Preview (Physical Cards Fan!) */}
            <div className="relative flex flex-col items-center py-2">
              <div className="flex items-center justify-center">
                <div className="-mr-5 -rotate-10 scale-90">
                  <SnapCard cardId={profile.activeDeck[0]} level={getCardLevel(profile, profile.activeDeck[0])} size="hand" />
                </div>
                <div className="z-10 -translate-y-2 scale-105">
                  <SnapCard cardId={profile.activeDeck[7] ?? profile.activeDeck[1]} level={getCardLevel(profile, profile.activeDeck[7] ?? profile.activeDeck[1])} size="hand" />
                </div>
                <div className="-ml-5 rotate-10 scale-90">
                  <SnapCard cardId={profile.activeDeck[4] ?? profile.activeDeck[2]} level={getCardLevel(profile, profile.activeDeck[4] ?? profile.activeDeck[2])} size="hand" />
                </div>
              </div>
              <p className="mt-3 text-center font-display text-xs font-bold text-[#64748B]">
                3 Lanes · 20 HP · LinAlg 1 & Analysis 1
              </p>
            </div>

            {/* Bottom Actions: Reward Capsules + Giant SPIELEN + 1v1 Freunde */}
            <div className="space-y-3">
              {/* 3 Clean Tactile Reward Capsule Slots */}
              <div className="grid grid-cols-3 gap-2.5">
                {[0, 1, 2].map((idx) => {
                  const vault = profile.vaults[idx];
                  if (!vault) {
                    return (
                      <div
                        key={idx}
                        className="flex h-[74px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-white/60"
                      >
                        <RewardCapsuleSvg tier="silver" className="h-9 w-9 opacity-20 grayscale" />
                      </div>
                    );
                  }
                  return (
                    <motion.button
                      key={vault.id}
                      whileTap={{ scale: 0.94 }}
                      type="button"
                      onClick={() => handleOpenVault(vault)}
                      className="btn-3d btn-3d-white flex h-[74px] flex-col items-center justify-between rounded-2xl border-[#FCD34D] bg-[#FFFBEB] px-2 py-1.5"
                    >
                      <RewardCapsuleSvg tier={vault.tier} className="h-10 w-10" />
                      <span className="rounded-md bg-[#58CC02] px-2 py-0.2 font-display text-[9px] font-extrabold uppercase tracking-wide text-white">
                        Öffnen
                      </span>
                    </motion.button>
                  );
                })}
              </div>

              {/* Giant Tactile Emerald Play CTA + Blue 1v1 Button */}
              <div className="grid grid-cols-[1.45fr_1fr] gap-2.5">
                <button
                  type="button"
                  id="btn-start-match"
                  onClick={() => {
                    sfx.playMatrixLock();
                    triggerHaptic('crit');
                    onStartMatch();
                  }}
                  className="btn-3d btn-3d-green flex items-center justify-center gap-2 rounded-2xl py-4 font-display text-xl font-extrabold uppercase tracking-wide"
                >
                  <Play className="h-6 w-6 fill-white" />
                  <span>Spielen</span>
                </button>

                <button
                  type="button"
                  id="btn-open-multiplayer"
                  onClick={() => {
                    sfx.playCardSnap();
                    triggerHaptic('tap');
                    setMpOpen(true);
                  }}
                  className="btn-3d btn-3d-blue flex flex-col items-center justify-center rounded-2xl py-2.5 font-display"
                >
                  <span className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide">
                    <Users className="h-4 w-4" /> Freunde
                  </span>
                  <span className="font-mono text-[9.5px] font-bold opacity-90">
                    Live 1v1 · Rang
                  </span>
                </button>
              </div>

              {!isInsideApk && (
                <a
                  href={APK_URL}
                  download="Vectoria-Royale.apk"
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#E2E8F0] bg-white py-1.5 font-display text-xs font-bold text-[#475569] transition hover:border-[#1CB0F6] hover:text-[#0284C7]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Android App v7.0 (.APK) herunterladen</span>
                </a>
              )}
            </div>
          </motion.div>
        )}

        {/* ══ TAB 2: DECK (CLEAN COLLECTIBLE DECK BUILDER) ════════ */}
        {tab === 'deck' && (
          <motion.div
            key="home_deck"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="flex h-full flex-col gap-3 overflow-y-auto px-4 py-3.5"
          >
            <div className="app-surface flex items-center justify-between rounded-2xl px-3.5 py-2.5">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#0F172A]">
                  Dein 8-Karten-Deck
                </h2>
                <p className="font-mono text-[11px] font-bold text-[#64748B]">
                  Ø {avgCost} Energie · Tippe zum Aufleveln
                </p>
              </div>
              <button
                type="button"
                id="btn-shuffle-deck"
                onClick={handleShuffleDeck}
                className="btn-3d btn-3d-amber flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-display text-xs font-extrabold"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Mischen</span>
              </button>
            </div>

            {swapInCardId && (
              <div className="flex items-center justify-between rounded-2xl border-2 border-[#58CC02] bg-[#F0FDF4] px-3.5 py-2 font-display text-xs font-extrabold text-[#15803D]">
                <span>Tippe eine Deck-Karte an für „{SNAP_CARDS[swapInCardId]?.name}“</span>
                <button type="button" onClick={() => setSwapInCardId(null)}>
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="grid grid-cols-4 gap-2">
              {profile.activeDeck.map((cardId, idx) => (
                <SnapCard
                  key={`${cardId}_${idx}`}
                  cardId={cardId}
                  level={getCardLevel(profile, cardId)}
                  size="deck"
                  selected={Boolean(swapInCardId)}
                  onClick={() => handleDeckSlotTap(idx, cardId)}
                />
              ))}
            </div>

            {/* Collection Section */}
            <div className="app-surface rounded-3xl p-3">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="font-display text-sm font-extrabold text-[#0F172A]">
                  Sammlung ({profile.unlockedCards.length}/{ALL_SNAP_CARD_IDS.length})
                </h3>
                <span className="font-mono text-[10px] font-bold text-[#64748B]">
                  Tippen zum Einwechseln
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {collectionIds.map((cardId) => {
                  const unlocked = profile.unlockedCards.includes(cardId);
                  if (!unlocked) {
                    return (
                      <div
                        key={cardId}
                        className="flex h-[118px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-2 text-center text-[#94A3B8]"
                      >
                        <Lock className="h-5 w-5" />
                        <span className="mt-1 font-display text-[10px] font-bold">In Kapsel</span>
                      </div>
                    );
                  }
                  return (
                    <SnapCard
                      key={cardId}
                      cardId={cardId}
                      level={getCardLevel(profile, cardId)}
                      size="deck"
                      onClick={() => {
                        sfx.playCardHover();
                        setInspectedCardId(cardId);
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {/* ══ TAB 3: LERNEN (ZIELE + FORMELSAMMLUNG) ══════════════ */}
        {tab === 'learn' && (
          <motion.div
            key="home_learn"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="flex h-full flex-col overflow-hidden"
          >
            <div className="grid shrink-0 grid-cols-2 gap-2 px-4 pt-3.5">
              <button
                type="button"
                onClick={() => setLearnTab('quests')}
                className={`btn-3d rounded-2xl py-2 font-display text-xs font-extrabold ${
                  learnTab === 'quests' ? 'btn-3d-blue' : 'btn-3d-white'
                }`}
              >
                Ziele & Fortschritt
              </button>
              <button
                type="button"
                onClick={() => setLearnTab('formulas')}
                className={`btn-3d rounded-2xl py-2 font-display text-xs font-extrabold ${
                  learnTab === 'formulas' ? 'btn-3d-violet' : 'btn-3d-white'
                }`}
              >
                Formelsammlung
              </button>
            </div>

            {learnTab === 'formulas' ? (
              <div className="min-h-0 flex-1">
                <FormulaSheetTab
                  weaknessLog={profile.weaknessLog}
                  onCrackWeakness={(tag, goldReward) => {
                    onUpdateProfile((prev) => {
                      const nextWeak = { ...(prev.weaknessLog ?? {}) };
                      if (nextWeak[tag] && nextWeak[tag] > 1) {
                        nextWeak[tag] -= 1;
                      } else {
                        delete nextWeak[tag];
                      }
                      return {
                        ...prev,
                        gold: prev.gold + goldReward,
                        weaknessLog: nextWeak,
                      };
                    });
                  }}
                />
              </div>
            ) : (
              <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3.5">
                {/* Daily Quests */}
                <div className="app-surface rounded-3xl p-3.5">
                  <h3 className="flex items-center gap-1.5 font-display text-sm font-extrabold text-[#0F172A]">
                    <Sparkles className="h-4 w-4 text-[#FF9600]" /> Tägliche Ziele
                  </h3>
                  <div className="mt-2.5 space-y-2.5">
                    {profile.quests.map((q) => {
                      const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                      const ready = !q.claimed && q.progress >= q.target;
                      return (
                        <div key={q.id} className="rounded-2xl border-2 border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="font-display text-xs font-extrabold text-[#0F172A]">
                                {q.title}
                              </div>
                              <div className="font-mono text-[10px] font-bold text-[#64748B]">
                                {Math.min(q.progress, q.target)}/{q.target} · +{q.rewardGold} Gold
                                {q.rewardVault ? ' + Kapsel' : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!ready}
                              onClick={() => handleClaimQuest(q)}
                              className={`btn-3d shrink-0 rounded-xl px-3 py-1.5 font-display text-[11px] font-extrabold ${
                                q.claimed
                                  ? 'bg-[#DCFCE7] text-[#15803D]'
                                  : ready
                                    ? 'btn-3d-green'
                                    : 'btn-3d-white opacity-60'
                              }`}
                            >
                              {q.claimed ? 'Erledigt' : ready ? 'Abholen' : `${pct}%`}
                            </button>
                          </div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                            <div
                              className="h-full rounded-full bg-[#58CC02] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Klausur Mastery Progress */}
                <div className="app-surface rounded-3xl p-3.5">
                  <h3 className="font-display text-sm font-extrabold text-[#0F172A]">
                    Klausur-Fortschritt (LinAlg 1 & Analysis 1)
                  </h3>
                  <div className="mt-2.5 space-y-2">
                    {(Object.keys(SNAP_TOPIC_LABELS_DE) as TaskTopic[]).map((topic) => {
                      const st = profile.topicStats[topic] ?? { solved: 0, total: 0 };
                      const pct = st.total > 0 ? Math.round((st.solved / st.total) * 100) : 0;
                      return (
                        <div key={topic}>
                          <div className="flex justify-between text-xs font-bold text-[#334155]">
                            <span>{SNAP_TOPIC_LABELS_DE[topic]}</span>
                            <span className="font-mono text-[10.5px] text-[#64748B]">
                              {st.total > 0 ? `${st.solved}/${st.total} (${pct}%)` : 'Neu'}
                            </span>
                          </div>
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                            <div
                              className="h-full rounded-full bg-[#1CB0F6]"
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
          </motion.div>
        )}
      </main>

      {/* ── CLEAN 3-TAB APP-STORE BOTTOM NAV ───────────────────── */}
      <nav className="grid h-17 shrink-0 grid-cols-3 gap-2 border-t-2 border-[#E2E8F0] bg-white px-4 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-2">
        {([
          { id: 'deck', label: 'Deck', Icon: Layers, activeColor: 'text-[#1CB0F6] bg-[#F0F9FF] border-[#7DD3FC]' },
          { id: 'play', label: 'Spielen', Icon: Swords, activeColor: 'text-[#46A302] bg-[#F0FDF4] border-[#86EFAC]' },
          { id: 'learn', label: 'Lernen', Icon: BookOpen, activeColor: 'text-[#9333EA] bg-[#FAF5FF] border-[#D8B4FE]' },
        ] as const).map(({ id, label, Icon, activeColor }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              id={`tab-${id}`}
              onClick={() => {
                sfx.playCardHover();
                setTab(id);
              }}
              className={`relative flex flex-col items-center justify-center rounded-2xl border-2 font-display text-xs font-extrabold transition ${
                active ? activeColor : 'border-transparent text-[#94A3B8] hover:text-[#475569]'
              }`}
            >
              {id === 'learn' && unclaimedQuests > 0 && (
                <span className="absolute right-4 top-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#FF4B4B] font-mono text-[9.5px] font-extrabold text-white">
                  {unclaimedQuests}
                </span>
              )}
              <Icon className="h-5 w-5" />
              <span className="mt-0.5">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* ── CLEAN CARD DETAIL & UPGRADE SHEET ──────────────────── */}
      <AnimatePresence>
        {inspectedCardId && SNAP_CARDS[inspectedCardId] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setInspectedCardId(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-sm"
          >
            {(() => {
              const lvl = getCardLevel(profile, inspectedCardId);
              const cost = getUpgradeCost(lvl);
              const canUpgrade = profile.gold >= cost && lvl < 5;
              const inDeck = profile.activeDeck.includes(inspectedCardId);
              return (
                <motion.div
                  initial={{ scale: 0.85, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.85, y: 20 }}
                  onClick={(e) => e.stopPropagation()}
                  className="flex flex-col items-center gap-3"
                >
                  <SnapCard cardId={inspectedCardId} level={lvl} size="showcase" />

                  <div className="flex w-[230px] gap-2">
                    <button
                      type="button"
                      disabled={!canUpgrade}
                      onClick={() => handleUpgradeCard(inspectedCardId)}
                      className={`btn-3d flex flex-1 items-center justify-center gap-1 rounded-2xl py-2.5 font-display text-xs font-extrabold ${
                        canUpgrade ? 'btn-3d-green' : 'btn-3d-white opacity-60'
                      }`}
                    >
                      <ArrowUpCircle className="h-4 w-4" />
                      <span>{lvl >= 5 ? 'MAX' : `${cost} Gold`}</span>
                    </button>

                    {!inDeck && (
                      <button
                        type="button"
                        onClick={() => {
                          setSwapInCardId(inspectedCardId);
                          setInspectedCardId(null);
                        }}
                        className="btn-3d btn-3d-blue flex-1 rounded-2xl py-2.5 font-display text-xs font-extrabold"
                      >
                        Ins Deck
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })()}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tactile Reward Capsule Modal */}
      <RewardVaultModal loot={activeVaultLoot} onClose={() => setActiveVaultLoot(null)} />

      {/* Live 1v1 Multiplayer & Leaderboard Modal */}
      <MultiplayerModal
        open={mpOpen}
        user={user}
        playerLevel={profile.level}
        onClose={() => setMpOpen(false)}
        onStartLiveRoom={(room) => {
          setMpOpen(false);
          onStartMatch({ liveRoom: room });
        }}
        onStartOfflineSeed={(code) => {
          setMpOpen(false);
          onStartMatch({ seedCode: code });
        }}
      />
    </div>
  );
};
