import { useCallback, useEffect, useState } from 'react';
import { sfx } from './audio/sfx';
import { ClashBattle, type BattleResultPayload } from './components/ClashBattle';
import { ClashHome } from './components/ClashHome';
import {
  ARENAS,
  loadPlayerProfile,
  savePlayerProfile,
  type PlayerProfile,
} from './game/clashDeck';
import {
  loadMissedTopics,
  pickWeakestTopic,
  recordTopicOutcome,
  saveMissedTopics,
  type MissedTopicRecord,
} from './game/spacedRepetition';
import type { TaskTopic } from './math/taskGenerator';

export function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadPlayerProfile());
  const [missedTopics, setMissedTopics] = useState<MissedTopicRecord[]>(() => loadMissedTopics());
  const [mode, setMode] = useState<'home' | 'battle'>('home');
  const [selectedArena, setSelectedArena] = useState(0);
  const [activeSeed, setActiveSeed] = useState<string | null>(null);
  const [activeRevengeTopic, setActiveRevengeTopic] = useState<TaskTopic | null>(null);
  const [battleKey, setBattleKey] = useState(1);
  const [audioOn, setAudioOn] = useState(true);
  const [musicOn, setMusicOn] = useState(() => profile.musicOn);

  useEffect(() => {
    sfx.enabled = audioOn;
  }, [audioOn]);

  useEffect(() => {
    if (musicOn && audioOn) {
      sfx.startMusic();
    } else {
      sfx.stopMusic();
    }
    return () => sfx.stopMusic();
  }, [musicOn, audioOn]);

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
      // Update Spaced-Repetition Fehler-Rache store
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

        return {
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
      });
    },
    [handleUpdateProfile],
  );

  const weakestTopic = pickWeakestTopic(missedTopics);

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-[#1a1008]">
      {mode === 'home' ? (
        <ClashHome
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
            setBattleKey((k) => k + 1);
            setMode('battle');
          }}
          onUpdateProfile={handleUpdateProfile}
        />
      ) : (
        <ClashBattle
          key={`battle_${selectedArena}_${battleKey}`}
          profile={profile}
          arenaIndex={selectedArena}
          seedCode={activeSeed}
          revengeTopic={activeRevengeTopic}
          audioOn={audioOn}
          onToggleAudio={() => setAudioOn((a) => !a)}
          onFinish={handleBattleFinish}
          onExit={() => {
            setActiveSeed(null);
            setActiveRevengeTopic(null);
            setMode('home');
          }}
          onNextArena={() => {
            setActiveSeed(null);
            setActiveRevengeTopic(null);
            setSelectedArena((a) => Math.min(ARENAS.length - 1, a + 1));
            setBattleKey((k) => k + 1);
          }}
        />
      )}
    </div>
  );
}

export default App;
