import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Crown,
  Download,
  LogIn,
  LogOut,
  Skull,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { triggerHaptic } from '../audio/haptics';
import { sfx } from '../audio/sfx';
import {
  isNativeAndroidApk,
  signInWithGoogle,
  signOutGoogle,
} from '../firebase/client';
import type { BossProfile } from '../game/bossEngine';
import { CAMPAIGN_BOSSES } from '../game/medievalArena';
import {
  ensureLeaderboardProfile,
  fetchGlobalLeaderboard,
  type LeaderboardEntry,
  type MultiplayerRoom,
} from '../game/multiplayerService';
import { CARD_IMAGE_URLS } from '../game/spriteLoader';
import type { ExamDiscipline } from '../math/examGenerator';
import { FormulaSheetTab } from './FormulaSheetTab';
import { MultiplayerModal } from './MultiplayerModal';

const APK_URL = 'https://jelacicban.github.io/vectoria-matrices-and-limits/Vectoria-Royale.apk';

interface SnapHomeProps {
  user: User | null;
  profile: BossProfile;
  audioOn: boolean;
  onToggleAudio: () => void;
  onStartRun: (opts: { discipline: ExamDiscipline; liveRoom?: MultiplayerRoom | null }) => void;
  onCrackWeakness: (tag: string) => void;
}

export const SnapHome: React.FC<SnapHomeProps> = ({
  user,
  profile,
  audioOn,
  onToggleAudio,
  onStartRun,
  onCrackWeakness,
}) => {
  const [tab, setTab] = useState<'arena' | 'grimoire'>('arena');
  const [discipline, setDiscipline] = useState<ExamDiscipline>('mixed');
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [mpOpen, setMpOpen] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const isInsideApk = isNativeAndroidApk();
  const accuracy =
    profile.totalAttempted > 0
      ? Math.round((profile.totalSolved / profile.totalAttempted) * 100)
      : 0;
  const openWeaknesses = Object.values(profile.weaknessLog).filter((c) => c > 0).length;

  useEffect(() => {
    if (!leaderboardOpen) return;
    setLbLoading(true);
    fetchGlobalLeaderboard()
      .then((rows) => setLeaderboard(rows))
      .catch(() => setLeaderboard([]))
      .finally(() => setLbLoading(false));
  }, [leaderboardOpen]);

  const handleAuthToggle = async () => {
    if (authBusy) return;
    setAuthBusy(true);
    try {
      if (user) {
        await signOutGoogle();
      } else {
        const signed = await signInWithGoogle();
        if (signed) {
          ensureLeaderboardProfile().catch(() => {});
        }
      }
    } catch {
      // Handled gracefully
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="iron-canvas flex h-[100dvh] w-full justify-center overflow-hidden">
      <div className="relative flex h-full w-full max-w-[440px] flex-col justify-between">
        {/* ── TOP ENGRAVED HEADER ──────────────────────────────────────── */}
        <header className="flex items-center justify-between border-b-2 border-[#4A3F32] bg-[#141210] px-3.5 py-2.5">
          <div>
            <h1 className="font-display text-lg font-black tracking-[0.14em] text-[#E0B95F]">
              VECTORIA
            </h1>
            <p className="font-mono text-[9.5px] font-bold tracking-widest text-[#8F8271] uppercase">
              Klausur-Boss-Rush · LinAlg & Analysis
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={authBusy}
              onClick={handleAuthToggle}
              className="btn-forged btn-iron flex h-9 items-center gap-1.5 px-2.5 font-display text-[10px] font-bold uppercase"
              title={user ? `Angemeldet als ${user.displayName}` : 'Mit Google anmelden'}
            >
              {user ? (
                <>
                  <LogOut className="h-3.5 w-3.5 text-[#E05252]" />
                  <span className="max-w-[68px] truncate text-[#E8DFCE]">
                    {user.displayName?.split(' ')[0] || 'Konto'}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="h-3.5 w-3.5 text-[#C89B3C]" />
                  <span>Login</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleAudio}
              className="btn-forged btn-iron flex h-9 w-9 items-center justify-center"
              aria-label="Ton umschalten"
            >
              {audioOn ? (
                <Volume2 className="h-4 w-4 text-[#C89B3C]" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#73685B]" />
              )}
            </button>
          </div>
        </header>

        {/* ── MAIN TAB CONTENT (2 TABS: ARENA & GRIMOIRE) ──────────────── */}
        <div className="min-h-0 flex-1 overflow-hidden">
          {tab === 'arena' ? (
            <div className="flex h-full flex-col justify-between overflow-y-auto px-3.5 py-2.5">
              {/* Highscore & Run Bilanz */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="iron-panel p-2">
                  <div className="font-mono text-base font-extrabold text-[#E0B95F]">
                    {profile.bestScore}
                  </div>
                  <div className="font-display text-[9px] font-bold tracking-wider text-[#9E9282] uppercase">
                    Highscore
                  </div>
                </div>
                <div className="iron-panel p-2">
                  <div className="font-mono text-base font-extrabold text-[#E8DFCE]">
                    {profile.bossesSlain}
                  </div>
                  <div className="font-display text-[9px] font-bold tracking-wider text-[#9E9282] uppercase">
                    Bosse besiegt
                  </div>
                </div>
                <div className="iron-panel p-2">
                  <div className="font-mono text-base font-extrabold text-[#8ED6A6]">
                    {accuracy}%
                  </div>
                  <div className="font-display text-[9px] font-bold tracking-wider text-[#9E9282] uppercase">
                    Klausur-Quote
                  </div>
                </div>
              </div>

              {/* 3-Boss Gauntlet Roster with Real Painted Portraits */}
              <div className="my-2 space-y-1.5">
                <div className="flex items-center justify-between px-0.5">
                  <span className="font-display text-[10.5px] font-bold tracking-widest text-[#C89B3C] uppercase">
                    3-Boss-Kampagne + Relikte
                  </span>
                  <span className="font-mono text-[9.5px] text-[#8F8271]">
                    {profile.runsWon} Runs bezwungen
                  </span>
                </div>

                {CAMPAIGN_BOSSES.map((boss, idx) => (
                  <div
                    key={boss.id}
                    className={`flex items-center gap-2.5 p-2 ${
                      idx === 2 ? 'iron-panel-blood' : 'iron-panel'
                    }`}
                  >
                    <div className="h-11 w-11 shrink-0 overflow-hidden border-2 border-[#C89B3C] bg-[#14110E]">
                      <img
                        src={CARD_IMAGE_URLS[boss.portraitKey]}
                        alt={boss.name}
                        className="h-full w-full object-cover"
                        draggable={false}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate font-display text-xs font-extrabold text-[#F3E7D0]">
                          {idx + 1}. {boss.name}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] font-bold text-[#E0B95F]">
                          {boss.maxHp} HP
                        </span>
                      </div>
                      <span className="mt-0.5 inline-block border border-[#5A4D3E] bg-[#100E0D] px-1.5 py-0.2 font-mono text-[9px] font-bold text-[#C89B3C] uppercase">
                        {boss.title}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Prüfungs-Fach-Filter + Start Run + 1v1 Freunde + Rangliste */}
              <div className="space-y-2">
                {/* Discipline Filter */}
                <div className="grid grid-cols-3 gap-1 border border-[#4A3F32] bg-[#12100E] p-1">
                  {([
                    ['mixed', 'Alle Fächer'],
                    ['linalg', 'Nur LinAlg 1'],
                    ['analysis', 'Nur Analysis 1'],
                  ] as const).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        sfx.playCardSnap();
                        setDiscipline(val);
                      }}
                      className={`py-1 font-display text-[10px] font-extrabold uppercase transition ${
                        discipline === val
                          ? 'bg-[#C89B3C] text-[#14100B]'
                          : 'text-[#A89A86] hover:text-[#E8DFCE]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  id="btn-start-run"
                  onClick={() => {
                    sfx.playCritImpact();
                    triggerHaptic('crit');
                    onStartRun({ discipline });
                  }}
                  className="btn-forged btn-blood flex w-full items-center justify-center gap-2 py-3 font-display text-sm font-black tracking-widest uppercase"
                >
                  <Swords className="h-5 w-5 text-[#E0B95F]" />
                  <span>Klausur-Run starten</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    id="btn-open-1v1"
                    onClick={() => {
                      sfx.playCardSnap();
                      setMpOpen(true);
                    }}
                    className="btn-forged btn-bronze flex items-center justify-center gap-1.5 py-2 font-display text-xs font-extrabold tracking-wider uppercase"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>1v1 Freunde</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sfx.playCardSnap();
                      setLeaderboardOpen(true);
                    }}
                    className="btn-forged btn-iron flex items-center justify-center gap-1.5 py-2 font-display text-xs font-bold tracking-wider uppercase"
                  >
                    <Trophy className="h-3.5 w-3.5 text-[#C89B3C]" />
                    <span>Rangliste</span>
                  </button>
                </div>

                {!isInsideApk && (
                  <a
                    href={APK_URL}
                    download="Vectoria-Royale.apk"
                    className="flex w-full items-center justify-center gap-1.5 border border-[#4A3F32] bg-[#141210] py-1.5 font-mono text-[10px] font-bold text-[#A89A86] transition hover:border-[#C89B3C] hover:text-[#E0B95F]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Android App v11.0 (.APK) herunterladen</span>
                  </a>
                )}
              </div>
            </div>
          ) : (
            <FormulaSheetTab
              weaknessLog={profile.weaknessLog}
              onCrackWeakness={onCrackWeakness}
            />
          )}
        </div>

        {/* ── BOTTOM NAVIGATION (EXACTLY 2 TABS: ARENA & GRIMOIRE) ─────── */}
        <nav className="grid grid-cols-2 border-t-2 border-[#4A3F32] bg-[#141210]">
          <button
            type="button"
            onClick={() => {
              sfx.playCardSnap();
              setTab('arena');
            }}
            className={`flex items-center justify-center gap-2 py-2.5 font-display text-xs font-extrabold tracking-widest uppercase transition ${
              tab === 'arena'
                ? 'border-t-2 border-[#C89B3C] bg-[#1F1A15] text-[#E0B95F]'
                : 'text-[#8F8271]'
            }`}
          >
            <Skull className="h-4 w-4" />
            <span>Arena</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.playCardSnap();
              setTab('grimoire');
            }}
            className={`relative flex items-center justify-center gap-2 border-l-2 border-[#302820] py-2.5 font-display text-xs font-extrabold tracking-widest uppercase transition ${
              tab === 'grimoire'
                ? 'border-t-2 border-[#C89B3C] bg-[#1F1A15] text-[#E0B95F]'
                : 'text-[#8F8271]'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>Grimoire</span>
            {openWeaknesses > 0 && (
              <span className="border border-[#E05252] bg-[#7D1515] px-1.5 py-0.2 font-mono text-[9.5px] font-bold text-white">
                {openWeaknesses}
              </span>
            )}
          </button>
        </nav>

        {/* ── LIVE 1v1 FREUNDE MODAL ───────────────────────────────────── */}
        <MultiplayerModal
          open={mpOpen}
          user={user}
          playerLevel={Math.max(1, profile.bossesSlain + 1)}
          onClose={() => setMpOpen(false)}
          onStartLiveRoom={(room) => {
            setMpOpen(false);
            onStartRun({ discipline, liveRoom: room });
          }}
          onStartOfflineSeed={() => {
            setMpOpen(false);
            onStartRun({ discipline });
          }}
        />

        {/* ── RANGLISTE MODAL ──────────────────────────────────────────── */}
        <AnimatePresence>
          {leaderboardOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3"
            >
              <motion.div
                initial={{ scale: 0.94 }}
                animate={{ scale: 1 }}
                className="iron-panel-gold flex max-h-[80dvh] w-full max-w-[380px] flex-col p-4"
              >
                <div className="flex items-center justify-between border-b border-[#4A3F32] pb-2">
                  <span className="flex items-center gap-1.5 font-display text-sm font-extrabold tracking-wider text-[#E0B95F] uppercase">
                    <Crown className="h-4 w-4" /> Ehrenhalle
                  </span>
                  <button
                    type="button"
                    onClick={() => setLeaderboardOpen(false)}
                    className="btn-forged btn-iron flex h-7 w-7 items-center justify-center"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto">
                  {lbLoading ? (
                    <p className="py-6 text-center font-mono text-xs text-[#A89A86]">
                      Lade Rangliste...
                    </p>
                  ) : leaderboard.length === 0 ? (
                    <p className="py-6 text-center text-xs italic text-[#A89A86]">
                      Noch keine Online-Einträge. Melde dich oben mit Google an!
                    </p>
                  ) : (
                    leaderboard.map((row, idx) => (
                      <div
                        key={row.uid}
                        className="iron-panel flex items-center justify-between px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-extrabold text-[#C89B3C]">
                            #{idx + 1}
                          </span>
                          <span className="font-display font-bold text-[#F3E7D0]">
                            {row.displayName}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] font-bold text-[#8ED6A6]">
                          {row.mpWins} Siege
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
