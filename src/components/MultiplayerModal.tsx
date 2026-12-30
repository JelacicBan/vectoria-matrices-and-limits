import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Copy,
  Crown,
  ExternalLink,
  Loader2,
  LogIn,
  LogOut,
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
import {
  createMultiplayerRoom,
  ensureLeaderboardProfile,
  fetchGlobalLeaderboard,
  joinMultiplayerRoom,
  subscribeMultiplayerRoom,
  type LeaderboardEntry,
  type MultiplayerRoom,
} from '../game/multiplayerService';

interface MultiplayerModalProps {
  open: boolean;
  user: User | null;
  playerLevel: number;
  onClose: () => void;
  onStartLiveRoom: (room: MultiplayerRoom) => void;
  onStartOfflineSeed: (seedCode: string) => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  open,
  user,
  playerLevel,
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
  const [showBrowserFallback, setShowBrowserFallback] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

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
      (window.location.hostname === 'localhost' || window.location.hostname.endsWith('.local')))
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
        setInfoMsg('Chrome geöffnet — nach der Anmeldung springst du automatisch zurück in die App.');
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
        setShowBrowserFallback(true);
      }
      setErrorMsg('Anmeldung fehlgeschlagen. Öffne die App ggf. direkt im Browser.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const room = await createMultiplayerRoom('pvp_1v1', 0, playerLevel);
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
      const room = await joinMultiplayerRoom(joinCode, playerLevel);
      sfx.playLevelUp();
      onStartLiveRoom(room);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Beitritt fehlgeschlagen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        className="app-surface w-full max-w-[400px] overflow-hidden rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[#E2E8F0] px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0284C7]">
              <Users className="h-4.5 w-4.5" />
            </div>
            <h2 className="font-display text-base font-extrabold text-[#0F172A]">
              Mit Freunden spielen
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setWaitingRoom(null);
              onClose();
            }}
            className="rounded-xl bg-[#F1F5F9] p-1.5 text-[#475569] hover:bg-[#E2E8F0]"
            aria-label="Schließen"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean 3-Pill Sub-Tabs */}
        <div className="grid grid-cols-3 gap-1.5 bg-[#F8FAFC] p-2">
          {([
            ['rooms', 'Live 1v1'],
            ['leaderboard', 'Rangliste'],
            ['seed', 'Offline-Seed'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setSubTab(id);
              }}
              className={`rounded-xl py-1.5 font-display text-xs font-extrabold transition ${
                subTab === id
                  ? 'bg-[#1CB0F6] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-4">
          {subTab !== 'seed' && (
            <div className="mb-3 flex items-center justify-between rounded-2xl border-2 border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
              {user ? (
                <>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 truncate font-display text-xs font-extrabold text-[#0F172A]">
                      <span className="h-2 w-2 rounded-full bg-[#58CC02]" />
                      <span>{user.displayName || 'Online-Spieler'}</span>
                    </div>
                    <div className="text-[10.5px] font-semibold text-[#64748B]">
                      Bereit für Live 1v1 & Rangliste
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => signOutGoogle()}
                    className="flex items-center gap-1 rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-bold text-[#475569]"
                  >
                    <LogOut className="h-3 w-3" /> Abmelden
                  </button>
                </>
              ) : (
                <div className="flex w-full flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#475569]">
                      Für Live-Duelle kurz anmelden:
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleGoogleLogin}
                      className="btn-3d btn-3d-blue flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 font-display text-xs font-extrabold"
                    >
                      <LogIn className="h-3.5 w-3.5" /> Google Login
                    </button>
                  </div>
                  {(isEmbedded || showBrowserFallback) && (
                    <a
                      href={standaloneUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1 rounded-xl bg-[#0F172A] py-1.5 text-xs font-bold text-white"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Im Browser öffnen
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {infoMsg && !user && (
            <div className="mb-3 rounded-xl bg-[#E0F2FE] px-3 py-2 text-center text-xs font-bold text-[#0369A1]">
              {infoMsg}
            </div>
          )}

          {errorMsg && (
            <div className="mb-3 rounded-xl bg-[#FEE2E2] px-3 py-2 text-center text-xs font-bold text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          {subTab === 'rooms' && (
            <>
              {waitingRoom ? (
                <div className="rounded-2xl border-2 border-[#BAE6FD] bg-[#F0F9FF] p-4 text-center">
                  <span className="rounded-full bg-[#1CB0F6] px-3 py-0.5 font-display text-[10px] font-extrabold uppercase text-white">
                    Live 1v1 Raum
                  </span>
                  <div className="mt-2 font-mono text-4xl font-extrabold tracking-[0.2em] text-[#0F172A]">
                    {waitingRoom.code}
                  </div>
                  <p className="mt-1 text-xs font-semibold text-[#475569]">
                    Teile diesen Code — das Match startet sofort, sobald dein Freund beitritt.
                  </p>
                  <div className="mt-3 flex items-center justify-center gap-2 text-xs font-extrabold text-[#0284C7]">
                    <Loader2 className="h-4 w-4 animate-spin" /> Warte auf Mitspieler...
                  </div>
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(waitingRoom.code).catch(() => {});
                        setCopiedCode(true);
                        window.setTimeout(() => setCopiedCode(false), 1500);
                      }}
                      className="btn-3d btn-3d-blue flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 font-display text-xs font-extrabold"
                    >
                      <Copy className="h-3.5 w-3.5" /> {copiedCode ? 'Kopiert!' : 'Code kopieren'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setWaitingRoom(null)}
                      className="btn-3d btn-3d-white rounded-xl px-3.5 py-2 font-display text-xs font-extrabold"
                    >
                      Abbrechen
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={!user || busy}
                    onClick={handleCreate}
                    className="btn-3d btn-3d-green flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 font-display text-base font-extrabold disabled:opacity-45"
                  >
                    <Swords className="h-5 w-5" />
                    <span>Neuen 1v1-Raum erstellen</span>
                  </button>

                  <div className="rounded-2xl border-2 border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <div className="text-xs font-bold text-[#475569]">
                      Raum-Code von einem Freund eingeben:
                    </div>
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        maxLength={6}
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="A7K9P2"
                        className="min-w-0 flex-1 rounded-xl border-2 border-[#CBD5E1] bg-white px-3 py-2 font-mono text-base font-extrabold uppercase tracking-widest text-[#0F172A] focus:border-[#1CB0F6] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!user || busy}
                        onClick={handleJoin}
                        className="btn-3d btn-3d-blue rounded-xl px-4 py-2 font-display text-xs font-extrabold disabled:opacity-45"
                      >
                        Beitreten
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {subTab === 'leaderboard' && (
            <div className="max-h-[240px] space-y-2 overflow-y-auto">
              {busy ? (
                <div className="flex items-center justify-center py-8 text-xs font-bold text-[#64748B]">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Lade Rangliste...
                </div>
              ) : !user ? (
                <p className="py-6 text-center text-xs font-semibold text-[#64748B]">
                  Melde dich oben mit Google an, um die globale Rangliste zu sehen.
                </p>
              ) : leaderboard.length === 0 ? (
                <p className="py-6 text-center text-xs font-semibold text-[#64748B]">
                  Noch keine Einträge — spiele dein erstes Online-Duell!
                </p>
              ) : (
                leaderboard.map((row, idx) => (
                  <div
                    key={row.uid}
                    className={`flex items-center justify-between rounded-2xl border-2 px-3 py-2 ${
                      row.uid === user.uid
                        ? 'border-[#7DD3FC] bg-[#F0F9FF]'
                        : 'border-[#E2E8F0] bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F1F5F9] font-display text-xs font-extrabold text-[#334155]">
                        {idx + 1}
                      </span>
                      <div>
                        <div className="font-display text-xs font-extrabold text-[#0F172A]">
                          {row.displayName}
                        </div>
                        <div className="font-mono text-[10px] font-semibold text-[#64748B]">
                          {row.mpMatches} Online-Matches
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-xs font-extrabold">
                      <span className="flex items-center gap-0.5 text-[#D97706]">
                        <Trophy className="h-3.5 w-3.5 text-[#F59E0B]" /> {row.mpWins}
                      </span>
                      <span className="flex items-center gap-0.5 text-[#0284C7]">
                        <Crown className="h-3.5 w-3.5" /> {row.mpMatches}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {subTab === 'seed' && (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#475569]">
                Spielt ohne Login mit demselben Seed-Code — ihr bekommt exakt dieselben 3 Orte und Mathe-Aufgaben.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={seedCode}
                  onChange={(e) => setSeedCode(e.target.value.toUpperCase().slice(0, 14))}
                  className="min-w-0 flex-1 rounded-xl border-2 border-[#CBD5E1] bg-white px-3 py-2 font-mono text-sm font-extrabold uppercase text-[#0F172A] focus:border-[#1CB0F6] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    sfx.playMatrixLock();
                    onStartOfflineSeed(seedCode.trim() || 'KLAUSUR-42');
                  }}
                  className="btn-3d btn-3d-amber rounded-xl px-4 py-2 font-display text-xs font-extrabold"
                >
                  Starten
                </button>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
