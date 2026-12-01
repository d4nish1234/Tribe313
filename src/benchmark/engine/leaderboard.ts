import { getVersion } from '../registry';
import type { Session } from '../types';
import { knownSessions, scoreSession } from './score';

/** What one member puts on the leaderboard, worked out from their own benchmarks. */
export interface LeaderboardStats {
  /** Score of the latest benchmark (0–42 in v1). */
  score: number;
  maxScore: number;
  /**
   * Levels gained since the member's last benchmark: for each test done in
   * the latest one, its level minus that test's level the time before.
   * Tests done for the first time, or skipped, don't count, so a half-done
   * benchmark never looks like a drop.
   */
  gained: number;
  testsDone: number;
  /** Date of the latest benchmark (YYYY-MM-DD). */
  latestDate: string;
}

export function leaderboardStats(sessions: Session[]): LeaderboardStats | null {
  const known = knownSessions(sessions);
  const latest = known[0];
  const sc = latest ? scoreSession(latest) : null;
  if (!latest || !sc) return null;
  let gained = 0;
  for (const key of sc.version.scoredKeys) {
    const now = sc.levels[key];
    if (now == null) continue;
    for (const earlier of known.slice(1)) {
      const before = getVersion(earlier.version)!.levelFor(key, earlier);
      if (before == null) continue;
      gained += now - before;
      break;
    }
  }
  return { score: sc.score, maxScore: sc.maxScore, gained, testsDone: sc.tested, latestDate: latest.date };
}
