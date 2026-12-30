import type { TaskTopic } from '../math/taskGenerator';

export interface MissedTopicRecord {
  topic: TaskTopic;
  misses: number;
  lastMissedAt: number;
}

const SR_STORAGE_KEY = 'vectoria_fehler_rache_v2';

export function loadMissedTopics(): MissedTopicRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SR_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MissedTopicRecord[];
    return Array.isArray(parsed) ? parsed.filter((r) => r.misses > 0) : [];
  } catch {
    return [];
  }
}

export function saveMissedTopics(records: MissedTopicRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SR_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // ignore quota errors
  }
}

export function recordTopicOutcome(
  current: MissedTopicRecord[],
  topic: TaskTopic,
  solved: boolean,
): MissedTopicRecord[] {
  const existing = current.find((r) => r.topic === topic);
  if (solved) {
    if (!existing) return current;
    const nextMisses = existing.misses - 1;
    if (nextMisses <= 0) {
      return current.filter((r) => r.topic !== topic);
    }
    return current.map((r) => (r.topic === topic ? { ...r, misses: nextMisses } : r));
  }

  if (existing) {
    return current.map((r) =>
      r.topic === topic ? { ...r, misses: Math.min(5, r.misses + 1), lastMissedAt: Date.now() } : r,
    );
  }
  return [...current, { topic, misses: 1, lastMissedAt: Date.now() }];
}

export function pickWeakestTopic(records: MissedTopicRecord[]): TaskTopic | null {
  if (records.length === 0) return null;
  const sorted = [...records].sort((a, b) => b.misses - a.misses || b.lastMissedAt - a.lastMissedAt);
  return sorted[0]?.topic ?? null;
}
