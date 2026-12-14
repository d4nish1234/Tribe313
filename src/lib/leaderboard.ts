/**
 * Ranking for the friendly leaderboard. Kept free of Firebase and React so it
 * can be tested on its own.
 *
 * - The board covers the current round: benchmarks within ROUND_DAYS of the
 *   newest benchmark on it, so members who stopped benchmarking drop off.
 * - "Most improved" ranks levels gained since each member's last benchmark.
 *   Only gains are ranked; 0 or less sits unranked under "Keep going", so
 *   nobody is shown in last place.
 * - "Top score" ranks the latest score.
 * - Ties share a place (1, 1, 3).
 */

export interface LeaderboardEntry {
  uid: string;
  /** "Hamza A." */
  name: string;
  score: number;
  maxScore: number;
  gained: number;
  testsDone: number;
  latestDate: string;
  /** Left off the boards (set by a Settings switch that's since been removed). */
  hidden?: boolean;
}

export interface Ranked {
  rank: number;
  entry: LeaderboardEntry;
}

export const ROUND_DAYS = 45;

/** How many places are shown before the member's own row is pinned. */
export const TOP = 10;

const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;

/** "Hamza Ahmed" → "Hamza A."; first name alone if there's no last name; "Member" with neither. */
export function boardName(first: string, last: string): string {
  const f = first.trim();
  const l = last.trim();
  if (!f) return l ? `${l[0].toUpperCase()}.` : 'Member';
  return l ? `${f} ${l[0].toUpperCase()}.` : f;
}

/** Entries on the board now: shown, and benchmarked in the current round. */
export function currentRound(entries: LeaderboardEntry[], days = ROUND_DAYS): LeaderboardEntry[] {
  const shown = entries.filter((e) => !e.hidden && /^\d{4}-\d{2}-\d{2}$/.test(e.latestDate));
  if (!shown.length) return [];
  const newest = Math.max(...shown.map((e) => dayNumber(e.latestDate)));
  return shown.filter((e) => newest - dayNumber(e.latestDate) <= days);
}

/** Competition ranking (1, 1, 3) by `value`, highest first, then by name. */
function rankBy(entries: LeaderboardEntry[], value: (e: LeaderboardEntry) => number): Ranked[] {
  const sorted = [...entries].sort((a, b) => value(b) - value(a) || a.name.localeCompare(b.name));
  return sorted.map((entry, i) => {
    let first = i;
    while (first > 0 && value(sorted[first - 1]) === value(entry)) first--;
    return { rank: first + 1, entry };
  });
}

export function mostImproved(entries: LeaderboardEntry[]): { ranked: Ranked[]; keepGoing: LeaderboardEntry[] } {
  const round = currentRound(entries);
  return {
    ranked: rankBy(
      round.filter((e) => e.gained > 0),
      (e) => e.gained,
    ),
    keepGoing: round.filter((e) => e.gained <= 0).sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export function topScore(entries: LeaderboardEntry[]): Ranked[] {
  return rankBy(currentRound(entries), (e) => e.score);
}

/** The first `top` places, plus the member's own row when it's further down. */
export function withMe(ranked: Ranked[], uid: string | undefined, top = TOP): { rows: Ranked[]; me: Ranked | null } {
  const rows = ranked.slice(0, top);
  const mine = ranked.find((r) => r.entry.uid === uid) ?? null;
  return { rows, me: mine && !rows.includes(mine) ? mine : null };
}

/**
 * What the member's app should do to their own leaderboard doc.
 * `next` is the summary it would write (JSON), or 'none' when the member has
 * no scorable benchmarks; `last` is what it last wrote this run (null at
 * start or after a failed write); `docHasStats` is whether the doc still
 * holds numbers. With no benchmarks, the doc is cleared whenever it still
 * holds numbers, even at app start, so a benchmark deleted on another
 * phone, or while the app was closed, doesn't stay on the board.
 */
export function syncStep(next: string, last: string | null, docHasStats: boolean): 'write' | 'clear' | 'none' {
  if (next === 'none') return docHasStats && last !== 'none' ? 'clear' : 'none';
  return next === last ? 'none' : 'write';
}

/** The numbers a member's row shows (everything but who they are). */
export type BoardStats = Pick<LeaderboardEntry, 'score' | 'maxScore' | 'gained' | 'testsDone' | 'latestDate'>;

const STAT_KEYS = ['name', 'score', 'maxScore', 'gained', 'testsDone', 'latestDate'] as const;

/**
 * A coach's refresh of the whole board (and a member's of their own row):
 * given each member's name and stats worked out from their benchmarks on the
 * server, and the leaderboard docs as they are, what to write. Hidden members
 * are left alone; a member with no benchmarks left is cleared; a row that
 * already matches isn't written again. With `everyone`, `members` is the whole
 * board (approved, not demo), and a row with numbers for anyone else is removed.
 */
export function boardFixes(
  members: { uid: string; name: string; stats: BoardStats | null }[],
  docs: Record<string, Partial<LeaderboardEntry> | undefined>,
  everyone = false,
): (
  | { uid: string; step: 'write'; entry: BoardStats & { name: string } }
  | { uid: string; step: 'clear' | 'remove' }
)[] {
  const out: ReturnType<typeof boardFixes> = [];
  if (everyone) {
    const on = new Set(members.map((m) => m.uid));
    for (const [uid, doc] of Object.entries(docs)) {
      if (!on.has(uid) && typeof doc?.score === 'number') out.push({ uid, step: 'remove' });
    }
  }
  for (const m of members) {
    const doc = docs[m.uid];
    if (doc?.hidden) continue;
    if (m.stats) {
      const entry = { name: m.name, ...m.stats };
      if (!doc || STAT_KEYS.some((k) => doc[k] !== entry[k])) out.push({ uid: m.uid, step: 'write', entry });
    } else if (typeof doc?.score === 'number') {
      out.push({ uid: m.uid, step: 'clear' });
    }
  }
  return out;
}
