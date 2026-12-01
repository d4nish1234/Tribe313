import { leaderboardStats } from '../engine/leaderboard';
import type { Session } from '../types';

const at = (date: string, results: Session['results']): Session => ({
  date,
  version: 1,
  bodyweight: 200,
  heightIn: 70,
  results,
  wallSquatFaults: [],
});

describe('leaderboardStats', () => {
  it('is null with no benchmarks', () => {
    expect(leaderboardStats([])).toBeNull();
  });

  it('adds up levels gained since each test’s last result', () => {
    const stats = leaderboardStats([
      // Pull-ups 9 → 15 reps (internal 0 → 2), plank 150 → 120 sec (2 → 1).
      at('2026-11-29', { pull: 15, plank: 120, hang: 60 }),
      at('2026-10-01', { pull: 9, plank: 150 }),
      // Dead hang last done here: 50 sec (0) → 60 sec (1).
      at('2026-09-01', { hang: 50 }),
    ]);
    expect(stats).toEqual({ score: 2 + 1 + 1, maxScore: 42, gained: 2 - 1 + 1, testsDone: 3, latestDate: '2026-11-29' });
  });

  it('doesn’t count tests done for the first time, or skipped this time', () => {
    const stats = leaderboardStats([at('2026-11-29', { pull: 15 }), at('2026-10-01', { pull: 15, plank: 180 })]);
    expect(stats?.gained).toBe(0);
    expect(leaderboardStats([at('2026-11-29', { pull: 20 })])?.gained).toBe(0);
  });
});
