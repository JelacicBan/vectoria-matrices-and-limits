import { useCallback, useEffect, useState } from 'react';
import { sfx } from './audio/sfx';
import { BOSS_ORDER } from './data/bosses';
import { ClashBattle, type BattleResultPayload } from './components/ClashBattle';
import { ClashHome } from './components/ClashHome';
import {
  loadPlayerProfile,
  savePlayerProfile,
  type PlayerProfile,
} from './game/clashDeck';
import type { TaskTopic } from './math/taskGenerator';

export function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadPlayerProfile());
  const [mode, setMode] = useState<'home' | 'battle'>('home');
  const [selectedArena, setSelectedArena] = useState(0);
  const [battleKey, setBattleKey] = useState(1);
  const [audioOn, setAudioOn] = useState(true);

  useEffect(() => {
    sfx.enabled = audioOn;
  }, [audioOn]);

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

  const handleBattleFinish = useCallback(
    (result: BattleResultPayload) => {
      handleUpdateProfile((prev) => {
        const nextXp = prev.xp + result.xpEarned;
        const xpThreshold = prev.level * 100;
        const leveledUp = nextXp >= xpThreshold;

        const mergedTopics = { ...prev.topicStats };
        for (const [k, delta] of Object.entries(result.topicDeltas)) {
          if (!delta) continue;
          const topic = k as TaskTopic;
          const cur = mergedTopics[topic] ?? { solved: 0, total: 0 };
          mergedTopics[topic] = {
            solved: cur.solved + delta.solved,
            total: cur.total + delta.total,
          };
        }

        return {
          ...prev,
          gold: prev.gold + result.goldEarned,
          crowns: prev.crowns + result.crowns,
          xp: leveledUp ? nextXp - xpThreshold : nextXp,
          level: leveledUp ? prev.level + 1 : prev.level,
          wins: prev.wins + (result.won ? 1 : 0),
          bestStreak: Math.max(prev.bestStreak, result.maxStreak),
          highestArenaUnlocked: result.won
            ? Math.min(BOSS_ORDER.length - 1, Math.max(prev.highestArenaUnlocked, result.arenaIndex + 1))
            : prev.highestArenaUnlocked,
          topicStats: mergedTopics,
        };
      });
    },
    [handleUpdateProfile],
  );

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-[#1a1008]">
      {mode === 'home' ? (
        <ClashHome
          profile={profile}
          selectedArena={selectedArena}
          audioOn={audioOn}
          onSelectArena={setSelectedArena}
          onToggleAudio={() => setAudioOn((a) => !a)}
          onStartBattle={() => {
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
          audioOn={audioOn}
          onToggleAudio={() => setAudioOn((a) => !a)}
          onFinish={handleBattleFinish}
          onExit={() => setMode('home')}
          onNextArena={() => {
            setSelectedArena((a) => Math.min(BOSS_ORDER.length - 1, a + 1));
            setBattleKey((k) => k + 1);
          }}
        />
      )}
    </div>
  );
}

export default App;
