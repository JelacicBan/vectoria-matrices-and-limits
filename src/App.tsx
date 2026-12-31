import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { sfx } from './audio/sfx';
import { SnapBattle, type SnapMatchResult } from './components/SnapBattle';
import { SnapHome } from './components/SnapHome';
import {
  isNativeAndroidApk,
  signInWithGoogleForApkBridge,
  signInWithGoogleTokens,
  subscribeAuth,
} from './firebase/client';
import { ensureLeaderboardProfile, type MultiplayerRoom } from './game/multiplayerService';
import {
  loadSnapProfile,
  saveSnapProfile,
  type SnapProfile,
} from './game/snapCards';

function ApkBrowserLoginBridge() {
  const [status, setStatus] = useState<'idle' | 'signing_in' | 'ready' | 'error'>('idle');
  const [deepLink, setDeepLink] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const handleBridgeSignIn = async () => {
    setStatus('signing_in');
    setErrMsg('');
    try {
      const { idToken, accessToken, displayName } = await signInWithGoogleForApkBridge();
      if (!idToken && !accessToken) {
        throw new Error('Kein Google-Token erhalten. Bitte erneut versuchen.');
      }
      const params = new URLSearchParams();
      if (idToken) params.set('id_token', idToken);
      if (accessToken) params.set('access_token', accessToken);
      const url = `vectoria://auth#${params.toString()}`;
      setPlayerName(displayName);
      setDeepLink(url);
      setStatus('ready');
      window.location.href = url;
    } catch (err) {
      setStatus('error');
      setErrMsg(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen.');
    }
  };

  return (
    <div className="app-canvas flex h-[100dvh] w-full items-center justify-center p-4">
      <div className="app-surface w-full max-w-[360px] rounded-3xl p-6 text-center">
        <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">
          VECTORIA Login
        </h1>
        <p className="mt-2 text-xs font-semibold text-[#475569]">
          Melde dich hier sicher in Chrome mit Google an — danach springst du sofort eingeloggt zurück in die Android-App.
        </p>

        {status === 'ready' && deepLink ? (
          <div className="mt-5 space-y-3">
            <div className="rounded-2xl bg-[#DCFCE7] px-3 py-2 text-xs font-extrabold text-[#15803D]">
              Hallo {playerName}! Anmeldung erfolgreich.
            </div>
            <a
              href={deepLink}
              className="btn-3d btn-3d-green block w-full rounded-2xl py-3 font-display text-sm font-extrabold"
            >
              Zurück zur VECTORIA-App
            </a>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {errMsg && (
              <div className="rounded-2xl bg-[#FEE2E2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                {errMsg}
              </div>
            )}
            <button
              type="button"
              disabled={status === 'signing_in'}
              onClick={handleBridgeSignIn}
              className="btn-3d btn-3d-blue w-full rounded-2xl py-3.5 font-display text-sm font-extrabold disabled:opacity-60"
            >
              {status === 'signing_in' ? 'Anmeldung läuft...' : 'Mit Google anmelden'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function App() {
  const isApkBridgeRoute =
    typeof window !== 'undefined' &&
    !isNativeAndroidApk() &&
    new URLSearchParams(window.location.search).get('apk_login') === '1';

  const [user, setUser] = useState<User | null>(null);
  const [authToast, setAuthToast] = useState<string | null>(null);
  const [profile, setProfile] = useState<SnapProfile>(() => loadSnapProfile());
  const [mode, setMode] = useState<'home' | 'battle'>('home');
  const [activeLiveRoom, setActiveLiveRoom] = useState<MultiplayerRoom | null>(null);
  const [activeSeed, setActiveSeed] = useState<string | null>(null);
  const [matchKey, setMatchKey] = useState(1);
  const [audioOn, setAudioOn] = useState(true);

  useEffect(() => {
    return subscribeAuth((u) => setUser(u));
  }, []);

  // Native Android APK deep-link token handoff (vectoria://auth#id_token=...)
  useEffect(() => {
    if (!isNativeAndroidApk()) return;

    const completeNativeSignIn = (idToken: string, accessToken: string) => {
      signInWithGoogleTokens(idToken, accessToken)
        .then((signedInUser) => {
          if (signedInUser) {
            sfx.playConvergenceChime();
            ensureLeaderboardProfile().catch(() => {});
            setAuthToast(`Online als ${signedInUser.displayName || 'Spieler'}`);
            window.setTimeout(() => setAuthToast(null), 3200);
          }
        })
        .catch(() => {
          setAuthToast('App-Anmeldung fehlgeschlagen. Bitte erneut versuchen.');
          window.setTimeout(() => setAuthToast(null), 4000);
        });
    };

    window.onVectoriaAuthCallback = completeNativeSignIn;

    try {
      const pendingRaw = window.VectoriaNative?.consumePendingAuth?.();
      if (pendingRaw) {
        const parsed = JSON.parse(pendingRaw) as { idToken?: string; accessToken?: string };
        if (parsed.idToken || parsed.accessToken) {
          completeNativeSignIn(parsed.idToken || '', parsed.accessToken || '');
        }
      }
    } catch {
      // Ignore malformed pending payload
    }

    return () => {
      window.onVectoriaAuthCallback = undefined;
    };
  }, []);

  useEffect(() => {
    sfx.enabled = audioOn;
  }, [audioOn]);

  const handleUpdateProfile = useCallback((updater: (prev: SnapProfile) => SnapProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      saveSnapProfile(next);
      return next;
    });
  }, []);

  const handleMatchFinish = useCallback(
    (result: SnapMatchResult) => {
      handleUpdateProfile((prev) => {
        const nextXp = prev.xp + result.xpEarned;
        const xpNeeded = prev.level * 100;
        const leveledUp = nextXp >= xpNeeded;

        const mergedTopics = { ...prev.topicStats };
        for (const item of result.topicOutcomes) {
          const cur = mergedTopics[item.topic] ?? { solved: 0, total: 0 };
          mergedTopics[item.topic] = {
            solved: cur.solved + (item.solved ? 1 : 0),
            total: cur.total + 1,
          };
        }

        const nextVaults = result.vaultReward
          ? [
              ...prev.vaults,
              { id: `v_${Date.now()}`, tier: result.vaultReward, label: 'Duell-Kapsel' },
            ].slice(0, 3)
          : prev.vaults;

        const nextQuests = prev.quests.map((q) => {
          if (q.claimed) return q;
          let inc = 0;
          if (q.kind === 'solve_math') inc = result.mathSolved;
          if (q.kind === 'win_matches' && result.won) inc = 1;
          if (q.kind === 'play_cards') inc = result.cardsPlayed;
          return { ...q, progress: Math.min(q.target, q.progress + inc) };
        });

        if (user) {
          ensureLeaderboardProfile().catch(() => {});
        }

        const mergedWeaknesses = { ...(prev.weaknessLog ?? {}) };
        for (const tag of result.missedDiagnosticTags ?? []) {
          mergedWeaknesses[tag] = (mergedWeaknesses[tag] ?? 0) + 1;
        }

        return {
          ...prev,
          gold: prev.gold + result.goldEarned,
          trophies: Math.max(0, prev.trophies + result.trophiesDelta),
          xp: leveledUp ? nextXp - xpNeeded : nextXp,
          level: leveledUp ? prev.level + 1 : prev.level,
          wins: prev.wins + (result.won ? 1 : 0),
          bestStreak: Math.max(prev.bestStreak, result.maxStreak),
          vaults: nextVaults,
          quests: nextQuests,
          topicStats: mergedTopics,
          weaknessLog: mergedWeaknesses,
        };
      });
    },
    [handleUpdateProfile, user],
  );

  if (isApkBridgeRoute) {
    return <ApkBrowserLoginBridge />;
  }

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#EEF2F6]">
      {authToast && (
        <div className="pointer-events-none fixed left-1/2 top-3 z-[60] -translate-x-1/2 rounded-full bg-[#0F172A] px-4 py-1.5 font-display text-xs font-extrabold text-white shadow-xl">
          {authToast}
        </div>
      )}
      {mode === 'home' ? (
        <SnapHome
          user={user}
          profile={profile}
          audioOn={audioOn}
          onToggleAudio={() => setAudioOn((a) => !a)}
          onStartMatch={(opts) => {
            setActiveLiveRoom(opts?.liveRoom ?? null);
            setActiveSeed(opts?.seedCode ?? null);
            setMatchKey((k) => k + 1);
            setMode('battle');
          }}
          onUpdateProfile={handleUpdateProfile}
        />
      ) : (
        <SnapBattle
          key={`snap_match_${matchKey}`}
          profile={profile}
          liveRoom={activeLiveRoom}
          seedCode={activeSeed}
          audioOn={audioOn}
          onToggleAudio={() => setAudioOn((a) => !a)}
          onFinish={handleMatchFinish}
          onExit={() => {
            setActiveLiveRoom(null);
            setActiveSeed(null);
            setMode('home');
          }}
          onPlayAgain={() => {
            setActiveLiveRoom(null);
            setActiveSeed(null);
            setMatchKey((k) => k + 1);
          }}
        />
      )}
    </div>
  );
}

export default App;
