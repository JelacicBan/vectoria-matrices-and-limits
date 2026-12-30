import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { sfx } from './audio/sfx';
import { ClashBattle, type BattleResultPayload } from './components/ClashBattle';
import { ClashHome } from './components/ClashHome';
import {
  isNativeAndroidApk,
  signInWithGoogleForApkBridge,
  signInWithGoogleTokens,
  subscribeAuth,
} from './firebase/client';
import {
  ARENAS,
  loadPlayerProfile,
  savePlayerProfile,
  type PlayerProfile,
} from './game/clashDeck';
import { ensureLeaderboardProfile, type MultiplayerRoom } from './game/multiplayerService';
import {
  loadMissedTopics,
  pickWeakestTopic,
  recordTopicOutcome,
  saveMissedTopics,
  type MissedTopicRecord,
} from './game/spacedRepetition';
import type { TaskTopic } from './math/taskGenerator';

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
    <div className="flex h-[100dvh] w-full items-center justify-center bg-gradient-to-b from-[#1e3a8a] via-[#172554] to-[#1a1008] p-4 text-[#2b1a0c]">
      <div className="w-full max-w-[380px] rounded-3xl border-[3px] border-[#fde047] bg-gradient-to-b from-[#fffdf4] to-[#f2dcb0] p-6 text-center shadow-2xl">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#fde047] bg-[#2563eb] text-3xl text-white shadow-lg">
          ⚔️
        </div>
        <h1 className="font-display text-xl font-extrabold text-[#1e3a8a]">
          VECTORIA App-Login
        </h1>
        <p className="mt-1.5 text-xs font-bold text-[#5c3c1b]">
          Melde dich hier sicher in Chrome mit Google an — danach springst du sofort angemeldet zurück in die VECTORIA Android-App!
        </p>

        {status === 'ready' && deepLink ? (
          <div className="mt-5 space-y-3">
            <div className="rounded-xl border border-[#86efac] bg-[#dcfce7] px-3 py-2 text-xs font-extrabold text-[#166534]">
              🟢 Hallo {playerName}! Anmeldung erfolgreich.
            </div>
            <a
              href={deepLink}
              className="block w-full rounded-2xl border-2 border-[#86efac] border-b-4 border-b-[#166534] bg-gradient-to-b from-[#22c55e] to-[#16a34a] py-3 font-display text-sm font-extrabold text-white shadow-lg"
            >
              🚀 Zurück zur VECTORIA-App
            </a>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {errMsg && (
              <div className="rounded-xl border border-[#ef4444] bg-[#fee2e2] px-3 py-2 text-xs font-bold text-[#991b1b]">
                {errMsg}
              </div>
            )}
            <button
              type="button"
              disabled={status === 'signing_in'}
              onClick={handleBridgeSignIn}
              className="w-full rounded-2xl border-2 border-[#93c5fd] border-b-4 border-b-[#1e40af] bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] py-3.5 font-display text-sm font-extrabold text-white shadow-lg disabled:opacity-60"
            >
              {status === 'signing_in' ? 'Anmeldung läuft...' : '🔐 Mit Google anmelden'}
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
  const [profile, setProfile] = useState<PlayerProfile>(() => loadPlayerProfile());
  const [missedTopics, setMissedTopics] = useState<MissedTopicRecord[]>(() => loadMissedTopics());
  const [mode, setMode] = useState<'home' | 'battle'>('home');
  const [selectedArena, setSelectedArena] = useState(0);
  const [activeSeed, setActiveSeed] = useState<string | null>(null);
  const [activeRevengeTopic, setActiveRevengeTopic] = useState<TaskTopic | null>(null);
  const [activeLiveRoom, setActiveLiveRoom] = useState<MultiplayerRoom | null>(null);
  const [battleKey, setBattleKey] = useState(1);
  const [audioOn, setAudioOn] = useState(true);
  const [musicOn, setMusicOn] = useState(() => profile.musicOn);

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
            setAuthToast(`🟢 Online als ${signedInUser.displayName || 'Held'}!`);
            window.setTimeout(() => setAuthToast(null), 3200);
          }
        })
        .catch(() => {
          setAuthToast('⚠️ App-Anmeldung konnte nicht abgeschlossen werden. Bitte erneut versuchen.');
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

  useEffect(() => {
    if (isApkBridgeRoute) return;
    if (musicOn && audioOn) {
      sfx.startMusic();
    } else {
      sfx.stopMusic();
    }
    return () => sfx.stopMusic();
  }, [musicOn, audioOn, isApkBridgeRoute]);

  const handleUpdateProfile = useCallback(
    (updater: (prev: PlayerProfile) => PlayerProfile) => {
      setProfile((prev) => {
        const next = updater(prev);
        savePlayerProfile(next);
        return next;
      });
    },
    [],
  );

  const handleToggleMusic = useCallback(() => {
    setMusicOn((m) => {
      const next = !m;
      handleUpdateProfile((prev) => ({ ...prev, musicOn: next }));
      return next;
    });
  }, [handleUpdateProfile]);

  const handleBattleFinish = useCallback(
    (result: BattleResultPayload) => {
      setMissedTopics((prev) => {
        let next = prev;
        for (const item of result.topicOutcomes) {
          next = recordTopicOutcome(next, item.topic, item.solved);
        }
        saveMissedTopics(next);
        return next;
      });

      handleUpdateProfile((prev) => {
        const nextXp = prev.xp + result.xpEarned;
        const xpThreshold = prev.level * 100;
        const leveledUp = nextXp >= xpThreshold;

        const mergedTopics = { ...prev.topicStats };
        for (const item of result.topicOutcomes) {
          const cur = mergedTopics[item.topic] ?? { solved: 0, total: 0 };
          mergedTopics[item.topic] = {
            solved: cur.solved + (item.solved ? 1 : 0),
            total: cur.total + 1,
          };
        }

        const nextChests = result.chestReward
          ? [
              ...prev.chests,
              {
                id: `bchest_${Date.now()}`,
                tier: result.chestReward,
                sourceLabel: `Sieg in Arena ${result.arenaIndex + 1}`,
              },
            ].slice(0, 4)
          : prev.chests;

        const nextQuests = prev.quests.map((q) => {
          if (q.claimed) return q;
          let inc = 0;
          if (q.kind === 'solve_tasks') inc = result.solvedCount;
          if (q.kind === 'fast_crits') inc = result.fastCritCount;
          if (q.kind === 'win_battles' && result.won) inc = 1;
          return { ...q, progress: Math.min(q.target, q.progress + inc) };
        });

        const updated: PlayerProfile = {
          ...prev,
          gold: prev.gold + result.goldEarned,
          crowns: prev.crowns + result.crowns,
          trophies: Math.max(0, prev.trophies + result.trophiesDelta),
          elo: Math.max(850, Math.min(1800, prev.elo + result.eloDelta)),
          xp: leveledUp ? nextXp - xpThreshold : nextXp,
          level: leveledUp ? prev.level + 1 : prev.level,
          wins: prev.wins + (result.won ? 1 : 0),
          bestStreak: Math.max(prev.bestStreak, result.maxStreak),
          chests: nextChests,
          quests: nextQuests,
          topicStats: mergedTopics,
        };

        // Ensure baseline online leaderboard entry if signed in (scores update via verified MP rooms)
        if (user) {
          ensureLeaderboardProfile().catch(() => {});
        }
        return updated;
      });
    },
    [handleUpdateProfile, user],
  );

  if (isApkBridgeRoute) {
    return <ApkBrowserLoginBridge />;
  }

  const weakestTopic = pickWeakestTopic(missedTopics);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#1a1008]">
      {authToast && (
        <div className="pointer-events-none fixed left-1/2 top-3 z-[60] -translate-x-1/2 rounded-full border-2 border-[#fde047] bg-[#1e3a8a]/95 px-4 py-1.5 font-display text-xs font-extrabold text-white shadow-xl">
          {authToast}
        </div>
      )}
      {mode === 'home' ? (
        <ClashHome
          user={user}
          profile={profile}
          selectedArena={selectedArena}
          weakestTopic={weakestTopic}
          missedTopicCount={missedTopics.length}
          audioOn={audioOn}
          musicOn={musicOn}
          onSelectArena={setSelectedArena}
          onToggleAudio={() => setAudioOn((a) => !a)}
          onToggleMusic={handleToggleMusic}
          onStartBattle={(opts) => {
            setActiveSeed(opts?.seedCode ?? null);
            setActiveRevengeTopic(opts?.revengeTopic ?? null);
            setActiveLiveRoom(opts?.liveRoom ?? null);
            setBattleKey((k) => k + 1);
            setMode('battle');
          }}
          onUpdateProfile={handleUpdateProfile}
        />
      ) : (
        <ClashBattle
          key={`battle_${selectedArena}_${battleKey}`}
          profile={profile}
          arenaIndex={activeLiveRoom ? activeLiveRoom.arenaIndex : selectedArena}
          battleMode={activeLiveRoom ? activeLiveRoom.mode : 'solo'}
          liveRoom={activeLiveRoom}
          seedCode={activeSeed}
          revengeTopic={activeRevengeTopic}
          audioOn={audioOn}
          onToggleAudio={() => setAudioOn((a) => !a)}
          onFinish={handleBattleFinish}
          onExit={() => {
            setActiveSeed(null);
            setActiveRevengeTopic(null);
            setActiveLiveRoom(null);
            setMode('home');
          }}
          onNextArena={() => {
            setActiveSeed(null);
            setActiveRevengeTopic(null);
            setActiveLiveRoom(null);
            setSelectedArena((a) => Math.min(ARENAS.length - 1, a + 1));
            setBattleKey((k) => k + 1);
          }}
        />
      )}
    </div>
  );
}

export default App;
