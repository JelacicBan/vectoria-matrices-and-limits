import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { sfx } from './audio/sfx';
import { BossBattle, type BossRunSummary } from './components/BossBattle';
import { SnapHome } from './components/SnapHome';
import {
  isNativeAndroidApk,
  signInWithGoogleForApkBridge,
  signInWithGoogleTokens,
  subscribeAuth,
} from './firebase/client';
import {
  loadBossProfile,
  saveBossProfile,
  type BossProfile,
} from './game/bossEngine';
import { ensureLeaderboardProfile } from './game/multiplayerService';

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
    <div className="iron-canvas flex h-[100dvh] w-full items-center justify-center p-4">
      <div className="iron-panel-gold w-full max-w-[360px] p-6 text-center">
        <h1 className="font-display text-2xl font-black tracking-widest text-[#E0B95F]">
          VECTORIA LOGIN
        </h1>
        <p className="mt-2 text-xs italic text-[#C7B9A3]">
          Melde dich hier sicher in Chrome mit Google an — danach kehrst du eingeloggt in die Android-App zurück.
        </p>

        {status === 'ready' && deepLink ? (
          <div className="mt-5 space-y-3">
            <div className="border border-[#4D8A62] bg-[#172C1E] px-3 py-2 text-xs font-bold text-[#8ED6A6]">
              Willkommen, {playerName}! Anmeldung erfolgreich.
            </div>
            <a
              href={deepLink}
              className="btn-forged btn-bronze block w-full py-3 font-display text-xs font-extrabold tracking-wider uppercase"
            >
              Zurück zur VECTORIA-App
            </a>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {errMsg && (
              <div className="border border-[#9E1B1B] bg-[#241111] px-3 py-2 text-xs font-bold text-[#F5B0B0]">
                {errMsg}
              </div>
            )}
            <button
              type="button"
              disabled={status === 'signing_in'}
              onClick={handleBridgeSignIn}
              className="btn-forged btn-bronze w-full py-3.5 font-display text-xs font-extrabold tracking-wider uppercase disabled:opacity-60"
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
  const [profile, setProfile] = useState<BossProfile>(() => loadBossProfile());
  const [mode, setMode] = useState<'home' | 'battle'>('home');
  const [activeDiscipline, setActiveDiscipline] = useState<'mixed' | 'linalg' | 'analysis'>('mixed');
  const [activeLiveRoom, setActiveLiveRoom] = useState<import('./game/multiplayerService').MultiplayerRoom | null>(null);
  const [runKey, setRunKey] = useState(1);
  const [audioOn, setAudioOn] = useState(true);

  useEffect(() => {
    return subscribeAuth((u) => setUser(u));
  }, []);

  // Native Android APK back button support
  useEffect(() => {
    window.onVectoriaBack = () => {
      if (mode === 'battle') {
        setMode('home');
        return true;
      }
      return false;
    };
    return () => {
      window.onVectoriaBack = undefined;
    };
  }, [mode]);

  // Native Android APK deep-link token handoff (vectoria://auth#id_token=...)
  useEffect(() => {
    if (!isNativeAndroidApk()) return;

    const completeNativeSignIn = (idToken: string, accessToken: string) => {
      signInWithGoogleTokens(idToken, accessToken)
        .then((signedInUser) => {
          if (signedInUser) {
            sfx.playConvergenceChime();
            ensureLeaderboardProfile().catch(() => {});
            setAuthToast(`Online als ${signedInUser.displayName || 'Krieger'}`);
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

  const updateProfile = useCallback((updater: (prev: BossProfile) => BossProfile) => {
    setProfile((prev) => {
      const next = updater(prev);
      saveBossProfile(next);
      return next;
    });
  }, []);

  const handleFinishRun = useCallback(
    (summary: BossRunSummary) => {
      updateProfile((prev) => {
        const nextWeak = { ...prev.weaknessLog };
        for (const tag of summary.missedDiagnosticTags) {
          nextWeak[tag] = (nextWeak[tag] ?? 0) + 1;
        }
        return {
          ...prev,
          bestScore: Math.max(prev.bestScore, summary.score),
          bossesSlain: prev.bossesSlain + summary.bossesSlain,
          runsWon: prev.runsWon + (summary.won ? 1 : 0),
          runsPlayed: prev.runsPlayed + 1,
          totalSolved: prev.totalSolved + summary.solvedCount,
          totalAttempted: prev.totalAttempted + summary.attemptedCount,
          weaknessLog: nextWeak,
        };
      });
      if (user) {
        ensureLeaderboardProfile().catch(() => {});
      }
    },
    [updateProfile, user],
  );

  const handleCrackWeakness = useCallback(
    (tag: string) => {
      updateProfile((prev) => {
        const nextWeak = { ...prev.weaknessLog };
        if (nextWeak[tag] && nextWeak[tag] > 1) {
          nextWeak[tag] -= 1;
        } else {
          delete nextWeak[tag];
        }
        return {
          ...prev,
          drillsCracked: prev.drillsCracked + 1,
          weaknessLog: nextWeak,
        };
      });
    },
    [updateProfile],
  );

  if (isApkBridgeRoute) {
    return <ApkBrowserLoginBridge />;
  }

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#0E0D0C]">
      {authToast && (
        <div className="pointer-events-none fixed left-1/2 top-3 z-[60] -translate-x-1/2 border-2 border-[#C89B3C] bg-[#141210] px-4 py-1.5 font-display text-xs font-bold text-[#E0B95F] shadow-[3px_3px_0_#050404]">
          {authToast}
        </div>
      )}
      {mode === 'home' ? (
        <SnapHome
          user={user}
          profile={profile}
          audioOn={audioOn}
          onToggleAudio={() => setAudioOn((a) => !a)}
          onStartRun={(opts) => {
            setActiveDiscipline(opts.discipline);
            setActiveLiveRoom(opts.liveRoom ?? null);
            setRunKey((k) => k + 1);
            setMode('battle');
          }}
          onCrackWeakness={handleCrackWeakness}
        />
      ) : (
        <BossBattle
          key={`boss_run_${runKey}`}
          disciplineFilter={activeDiscipline}
          liveRoom={activeLiveRoom}
          audioOn={audioOn}
          onToggleAudio={() => setAudioOn((a) => !a)}
          onFinishRun={handleFinishRun}
          onExit={() => {
            setActiveLiveRoom(null);
            setMode('home');
          }}
          onRestart={() => {
            setActiveLiveRoom(null);
            setRunKey((k) => k + 1);
          }}
        />
      )}
    </div>
  );
}

export default App;
