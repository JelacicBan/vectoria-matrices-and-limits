import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Copy,
  Crown,
  ExternalLink,
  Loader2,
  LogIn,
  LogOut,
  Shield,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { sfx } from '../audio/sfx';
import {
  PUBLIC_WEB_URL,
  isNativeAndroidApk,
  launchApkBrowserLogin,
  signInWithGoogle,
  signOutGoogle,
} from '../firebase/client';
import type { PlayerProfile } from '../game/clashDeck';
import {
  createMultiplayerRoom,
  ensureLeaderboardProfile,
  fetchGlobalLeaderboard,
  joinMultiplayerRoom,
  subscribeMultiplayerRoom,
  type LeaderboardEntry,
  type MultiplayerMode,
  type MultiplayerRoom,
} from '../game/multiplayerService';

interface MultiplayerModalProps {
  open: boolean;
  user: User | null;
  profile: PlayerProfile;
  selectedArena: number;
  onClose: () => void;
  onStartLiveRoom: (room: MultiplayerRoom) => void;
  onStartOfflineSeed: (seedCode: string) => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  open,
  user,
  profile,
  selectedArena,
  onClose,
  onStartLiveRoom,
  onStartOfflineSeed,
}) => {
  const [subTab, setSubTab] = useState<'rooms' | 'leaderboard' | 'seed'>('rooms');
  const [joinCode, setJoinCode] = useState('');
  const [seedCode, setSeedCode] = useState('KLAUSUR-42');
  const [waitingRoom, setWaitingRoom] = useState<MultiplayerRoom | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showBrowserSignInFallback, setShowBrowserSignInFallback] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Watch waiting room until a friend joins!
  useEffect(() => {
    if (!waitingRoom) return;
    const unsub = subscribeMultiplayerRoom(
      waitingRoom.code,
      (updated) => {
        setWaitingRoom(updated);
        if (updated.status === 'playing' && updated.guestUid) {
          sfx.playLevelUp();
          onStartLiveRoom(updated);
        }
      },
      () => {},
    );
    return unsub;
  }, [waitingRoom, onStartLiveRoom]);

  // Sync & load global leaderboard when opening Leaderboard tab while signed in
  useEffect(() => {
    if (!open || subTab !== 'leaderboard' || !user) return;
    let active = true;
    setBusy(true);
    ensureLeaderboardProfile()
      .then(() => fetchGlobalLeaderboard())
      .then((rows) => {
        if (active) setLeaderboard(rows);
      })
      .catch((err) => {
        if (active) setErrorMsg(err instanceof Error ? err.message : 'Rangliste konnte nicht geladen werden.');
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [open, subTab, user]);

  if (!open) return null;

  const isNativeApk = isNativeAndroidApk();
  const isEmbedded = typeof window !== 'undefined' && window.self !== window.top;
  const standaloneUrl =
    isNativeApk ||
    (typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' ||
        window.location.hostname.endsWith('.local')))
      ? PUBLIC_WEB_URL
      : typeof window !== 'undefined'
        ? window.location.href
        : PUBLIC_WEB_URL;

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      if (isNativeApk) {
        launchApkBrowserLogin();
        setInfoMsg(
          'Browser geöffnet! Melde dich dort mit Google an — danach springst du automatisch angemeldet zurück in die App.',
        );
        return;
      }
      await signInWithGoogle();
      sfx.playConvergenceChime();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (
        msg.includes('popup-blocked') ||
        msg.includes('popup-closed-by-user') ||
        msg.includes('cancelled-popup-request') ||
        msg.includes('unauthorized-domain')
      ) {
        setShowBrowserSignInFallback(true);
      }
      setErrorMsg('Anmeldung fehlgeschlagen. Öffne die App ggf. direkt im Browser.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (mode: MultiplayerMode) => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const room = await createMultiplayerRoom(mode, selectedArena, profile.level);
      sfx.playMatrixLock();
      setWaitingRoom(room);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Raum konnte nicht erstellt werden.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    if (joinCode.trim().length < 6) {
      setErrorMsg('Bitte einen 6-stelligen Raum-Code eingeben.');
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      const room = await joinMultiplayerRoom(joinCode, profile.level);
      sfx.playLevelUp();
      onStartLiveRoom(room);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Beitritt fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060f24]/82 p-3 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        className="w-full max-w-[410px] overflow-hidden rounded-3xl border-[3px] border-[#60a5fa] bg-gradient-to-b from-[#172d5e] to-[#0c1a38] text-white shadow-2xl"
      >
        {/* Modal Header */}
        <div className="cr-bar-navy flex items-center justify-between border-b-2 px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#fde047]" />
            <h2 className="cr-stroke-sm font-display text-base font-extrabold tracking-wide">
              ZUSAMMEN SPIELEN
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setWaitingRoom(null);
              onClose();
            }}
            className="rounded-xl bg-white/10 p-1.5 text-white hover:bg-white/20"
            aria-label="Schließen"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="grid grid-cols-3 gap-1.5 bg-[#091329] p-1.5">
          {([
            ['rooms', '⚔️ Live-Raum'],
            ['leaderboard', '🏆 Rangliste'],
            ['seed', '🎯 Offline-Seed'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setSubTab(id);
              }}
              className={`rounded-xl py-1.5 font-display text-[11px] font-extrabold transition ${
                subTab === id
                  ? 'cr-stroke-sm bg-gradient-to-b from-[#facc15] to-[#ea580c] text-white shadow'
                  : 'text-[#93c5fd] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-3.5 text-[#1e293b]">
          {/* Account Strip for Online Tabs */}
          {subTab !== 'seed' && (
            <div className="mb-3 flex items-center justify-between rounded-xl border border-[#d6b276] bg-[#fff9eb] px-3 py-2">
              {user ? (
                <>
                  <div className="min-w-0">
                    <div className="truncate font-display text-xs font-extrabold text-[#1e3a8a]">
                      🟢 {user.displayName || 'Online-Spieler'}
                    </div>
                    <div className="text-[10px] font-bold text-[#785129]">
                      Bereit für Live 1v1, 2v2 Koop & Rangliste
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => signOutGoogle()}
                    className="flex items-center gap-1 rounded-lg border border-[#d6b276] bg-white px-2 py-1 text-[10px] font-bold text-[#785129]"
                  >
                    <LogOut className="h-3 w-3" /> Abmelden
                  </button>
                </>
              ) : (
                <div className="flex w-full flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#5c3c1b]">
                      Für Live-Räume & Rangliste kurz anmelden:
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleGoogleLogin}
                      className="flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-[#93c5fd] border-b-4 border-b-[#1e40af] bg-[#2563eb] px-3 py-1.5 font-display text-xs font-extrabold text-white shadow"
                    >
                      <LogIn className="h-3.5 w-3.5" /> Google Login
                    </button>
                  </div>
                  {(isEmbedded || showBrowserSignInFallback) && (
                    <a
                      href={standaloneUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1 rounded-lg bg-[#1e40af] py-1 text-[11px] font-bold text-white"
                    >
                      <ExternalLink className="h-3 w-3" /> Im Browser öffnen zum Anmelden
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {infoMsg && !user && (
            <div className="mb-2.5 rounded-xl border border-[#93c5fd] bg-[#dbeafe] px-3 py-2 text-center text-xs font-bold text-[#1e3a8a]">
              {infoMsg}
            </div>
          )}

          {errorMsg && (
            <div className="mb-2.5 rounded-xl border border-[#ef4444] bg-[#fee2e2] px-3 py-1.5 text-center text-xs font-bold text-[#991b1b]">
              {errorMsg}
            </div>
          )}

          {/* ── TAB A: LIVE 1v1 & 2v2 KOOP-RAID ROOMS ── */}
          {subTab === 'rooms' && (
            <>
              {waitingRoom ? (
                <div className="rounded-2xl border-2 border-[#fde047] bg-white p-4 text-center shadow-inner">
                  <span className="rounded-full bg-[#7c3aed] px-3 py-0.5 font-display text-[10px] font-extrabold text-white">
                    {waitingRoom.mode === 'pvp_1v1' ? '⚔️ LIVE 1v1 DUELL' : '🤝 2v2 KOOP-RAID'}
                  </span>
                  <div className="mt-2 font-mono text-4xl font-extrabold tracking-[0.22em] text-[#1e3a8a]">
                    {waitingRoom.code}
                  </div>
                  <p className="mt-1 text-xs font-bold text-[#785129]">
                    Gib diesen Code deinem Freund — der Kampf startet automatisch, sobald er beitritt!
                  </p>
                  <div className="mt-3 flex items-center justify-center gap-2 text-xs font-extrabold text-[#2563eb]">
                    <Loader2 className="h-4 w-4 animate-spin" /> Warte auf Mitspieler...
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(waitingRoom.code).catch(() => {});
                        setCopiedCode(true);
                        window.setTimeout(() => setCopiedCode(false), 1500);
                      }}
                      className="flex flex-1 items-center justify-center gap-1 rounded-xl border-2 border-[#93c5fd] bg-[#2563eb] py-1.5 font-display text-xs font-extrabold text-white"
                    >
                      <Copy className="h-3.5 w-3.5" /> {copiedCode ? 'Kopiert!' : 'Code kopieren'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setWaitingRoom(null)}
                      className="rounded-xl border-2 border-[#d6b276] bg-[#fff8ea] px-3 py-1.5 font-display text-xs font-extrabold text-[#785129]"
                    >
                      Abbrechen
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!user || busy}
                      onClick={() => handleCreate('pvp_1v1')}
                      className="flex flex-col items-center rounded-2xl border-2 border-[#fef08a] border-b-4 border-b-[#9a3412] bg-gradient-to-b from-[#f59e0b] to-[#ea580c] p-3 text-white shadow disabled:opacity-45"
                    >
                      <Swords className="h-6 w-6" />
                      <span className="mt-1 font-display text-sm font-extrabold">1v1 Raum</span>
                      <span className="text-[10px] font-bold opacity-90">Gegeneinander live!</span>
                    </button>

                    <button
                      type="button"
                      disabled={!user || busy}
                      onClick={() => handleCreate('coop_2v2')}
                      className="flex flex-col items-center rounded-2xl border-2 border-[#86efac] border-b-4 border-b-[#166534] bg-gradient-to-b from-[#22c55e] to-[#16a34a] p-3 text-white shadow disabled:opacity-45"
                    >
                      <Shield className="h-6 w-6" />
                      <span className="mt-1 font-display text-sm font-extrabold">2v2 Koop-Raid</span>
                      <span className="text-[10px] font-bold opacity-90">Gemeinsam vs Boss!</span>
                    </button>
                  </div>

                  {/* Join Existing Room by 4-Digit Code */}
                  <div className="rounded-2xl border-2 border-[#d6b276] bg-white p-2.5">
                    <div className="text-[11px] font-extrabold text-[#5c3c1b]">
                      Freund hat schon einen Raum? Code eingeben:
                    </div>
                    <div className="mt-1.5 flex gap-2">
                      <input
                        type="text"
                        maxLength={6}
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="z.B. A7K9P2"
                        className="min-w-0 flex-1 rounded-xl border-2 border-[#c49245] bg-[#fffdf7] px-3 py-1.5 font-mono text-base font-extrabold uppercase tracking-widest text-[#1e3a8a] focus:border-[#2563eb] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!user || busy}
                        onClick={handleJoin}
                        className="rounded-xl border-2 border-[#93c5fd] border-b-4 border-b-[#1e40af] bg-[#2563eb] px-4 py-1.5 font-display text-xs font-extrabold text-white disabled:opacity-45"
                      >
                        Beitreten
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ── TAB B: GLOBAL LIVE LEADERBOARD ── */}
          {subTab === 'leaderboard' && (
            <div className="max-h-[250px] space-y-1.5 overflow-y-auto">
              {busy ? (
                <div className="flex items-center justify-center py-8 text-xs font-bold text-[#785129]">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Lade Globale Rangliste...
                </div>
              ) : !user ? (
                <p className="py-6 text-center text-xs font-bold text-[#bfdbfe]">
                  Melde dich oben mit Google an, um die globale Rangliste zu sehen!
                </p>
              ) : leaderboard.length === 0 ? (
                <p className="py-6 text-center text-xs font-bold text-[#bfdbfe]">
                  Noch keine Einträge — starte einen Online-Kampf und sichere dir Platz 1!
                </p>
              ) : (
                leaderboard.map((row, idx) => {
                  const winRate = row.mpMatches > 0 ? Math.round((row.mpWins / row.mpMatches) * 100) : 0;
                  return (
                    <div
                      key={row.uid}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 ${
                        row.uid === user.uid
                          ? 'border-[#60a5fa] bg-[#1e3a8a] text-white'
                          : 'border-[#335394] bg-[#0f1d3d] text-white'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full font-display text-xs font-extrabold ${
                            idx === 0
                              ? 'bg-[#facc15] text-[#78350f]'
                              : idx === 1
                                ? 'bg-[#cbd5e1] text-[#334155]'
                                : idx === 2
                                  ? 'bg-[#fdba74] text-[#7c2d12]'
                                  : 'bg-[#1e3a8a] text-[#bfdbfe]'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div>
                          <div className="font-display text-xs font-extrabold">{row.displayName}</div>
                          <div className="font-mono text-[9.5px] font-bold text-[#93c5fd]">
                            {row.mpMatches} Online-Matches · {winRate}% Siegquote
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-xs font-extrabold">
                        <span className="flex items-center gap-0.5 text-[#fde047]">
                          <Trophy className="h-3.5 w-3.5 text-[#facc15]" /> {row.mpWins}
                        </span>
                        <span className="flex items-center gap-0.5 text-[#93c5fd]">
                          <Crown className="h-3.5 w-3.5" /> {row.mpMatches}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ── TAB C: OFFLINE FREUNDE-SEED CHALLENGE (NO INTERNET NEEDED!) ── */}
          {subTab === 'seed' && (
            <div className="space-y-2.5">
              <p className="text-xs font-bold text-[#dbeafe]">
                Kein Internet oder ohne Login? Gebt denselben Seed-Code ein — ihr bekommt{' '}
                <span className="text-[#fde047]">exakt dieselben Mathe-Aufgaben</span> und vergleicht Kronen & Trefferquote!
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={seedCode}
                  onChange={(e) => setSeedCode(e.target.value.toUpperCase().slice(0, 14))}
                  className="min-w-0 flex-1 rounded-xl border-2 border-[#60a5fa] bg-[#0b162d] px-3 py-2 font-mono text-sm font-extrabold uppercase text-white focus:border-[#fde047] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    sfx.playMatrixLock();
                    onStartOfflineSeed(seedCode.trim() || 'KLAUSUR-42');
                  }}
                  className="cr-btn-gold cr-stroke-sm rounded-xl px-4 py-2 font-display text-xs font-extrabold text-white"
                >
                  Starten!
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
