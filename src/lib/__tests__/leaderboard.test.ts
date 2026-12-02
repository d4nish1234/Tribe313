import {
  boardFixes,
  boardName,
  currentRound,
  mostImproved,
  syncStep,
  topScore,
  withMe,
  type LeaderboardEntry,
} from '../leaderboard';

const e = (uid: string, over: Partial<LeaderboardEntry> = {}): LeaderboardEntry => ({
  uid,
  name: uid,
  score: 10,
  maxScore: 42,
  gained: 0,
  testsDone: 14,
  latestDate: '2026-11-29',
  ...over,
});

describe('boardName', () => {
  it('shows a first name and last initial', () => {
    expect(boardName('Hamza', 'ahmed')).toBe('Hamza A.');
    expect(boardName(' Idris ', '')).toBe('Idris');
    // A profile without a name never shows as a blank row.
    expect(boardName('', '')).toBe('Member');
  });
});

describe('currentRound', () => {
  it('keeps benchmarks near the newest one, and drops hidden members', () => {
    const list = [
      e('a', { latestDate: '2026-11-29' }),
      e('b', { latestDate: '2026-10-20' }), // 40 days before: still in
      e('c', { latestDate: '2026-09-01' }), // long ago: out
      e('d', { hidden: true }),
    ];
    expect(currentRound(list).map((x) => x.uid)).toEqual(['a', 'b']);
    expect(currentRound([])).toEqual([]);
  });
});

describe('mostImproved', () => {
  it('ranks gains, ties share a place, and nobody is ranked for 0 or less', () => {
    const { ranked, keepGoing } = mostImproved([
      e('Ali', { gained: 3 }),
      e('Bilal', { gained: 5 }),
      e('Hamza', { gained: 3 }),
      e('Zaki', { gained: 0 }),
      e('Yusuf', { gained: -2 }),
      e('Omar', { gained: 1 }),
    ]);
    expect(ranked.map((r) => [r.rank, r.entry.uid])).toEqual([
      [1, 'Bilal'],
      [2, 'Ali'],
      [2, 'Hamza'],
      [4, 'Omar'],
    ]);
    expect(keepGoing.map((x) => x.uid)).toEqual(['Yusuf', 'Zaki']);
  });
});

describe('topScore', () => {
  it('ranks the latest score', () => {
    const ranked = topScore([e('a', { score: 20 }), e('b', { score: 31 }), e('c', { score: 20 })]);
    expect(ranked.map((r) => [r.rank, r.entry.uid])).toEqual([
      [1, 'b'],
      [2, 'a'],
      [2, 'c'],
    ]);
  });
});

describe('withMe', () => {
  const ranked = topScore(Array.from({ length: 12 }, (_, i) => e(`m${i}`, { score: 40 - i })));
  it('pins my row when I’m below the top places', () => {
    const { rows, me } = withMe(ranked, 'm11');
    expect(rows).toHaveLength(10);
    expect(me?.rank).toBe(12);
  });
  it('doesn’t repeat my row when I’m in the top places', () => {
    expect(withMe(ranked, 'm0').me).toBeNull();
    expect(withMe(ranked, undefined).me).toBeNull();
  });
});

describe('syncStep', () => {
  it('writes a new or changed summary, and nothing when it is unchanged', () => {
    expect(syncStep('{"score":5}', null, false)).toBe('write');
    expect(syncStep('{"score":6}', '{"score":5}', true)).toBe('write');
    expect(syncStep('{"score":5}', '{"score":5}', true)).toBe('none');
  });

  it('clears a leftover summary at app start when no benchmarks are left', () => {
    expect(syncStep('none', null, true)).toBe('clear');
  });

  it('clears after the last benchmark is deleted while the app is open', () => {
    expect(syncStep('none', '{"score":5}', true)).toBe('clear');
  });

  it('does nothing with no benchmarks and nothing on the board, or a clear already sent', () => {
    expect(syncStep('none', null, false)).toBe('none');
    expect(syncStep('none', 'none', true)).toBe('none');
  });
});

describe('boardFixes', () => {
  const stats = { score: 20, maxScore: 42, gained: 2, testsDone: 15, latestDate: '2026-11-30' };
  const row = { name: 'Hamza A.', ...stats };

  it('writes a member who has no row yet (backfill)', () => {
    expect(boardFixes([{ uid: 'a', name: 'Hamza A.', stats }], {})).toEqual([
      { uid: 'a', step: 'write', entry: row },
    ]);
  });

  it('leaves a row that already matches', () => {
    expect(boardFixes([{ uid: 'a', name: 'Hamza A.', stats }], { a: { ...row, hidden: false } })).toEqual([]);
  });

  it('rewrites a row whose numbers or name are out of date', () => {
    expect(boardFixes([{ uid: 'a', name: 'Hamza A.', stats }], { a: { ...row, score: 18 } })).toHaveLength(1);
    expect(boardFixes([{ uid: 'a', name: 'Hamza A.', stats }], { a: { ...row, name: 'Hamza' } })).toHaveLength(1);
  });

  it('clears a member whose benchmarks were all deleted', () => {
    expect(boardFixes([{ uid: 'a', name: 'Hamza A.', stats: null }], { a: row })).toEqual([{ uid: 'a', step: 'clear' }]);
  });

  it('does nothing for a member with no benchmarks and no numbers on the board', () => {
    expect(boardFixes([{ uid: 'a', name: 'Hamza A.', stats: null }], { a: { hidden: false } })).toEqual([]);
    expect(boardFixes([{ uid: 'a', name: 'Hamza A.', stats: null }], {})).toEqual([]);
  });

  it('removes rows for people off the board (demo, removed) only when refreshing everyone', () => {
    const docs = { a: row, gone: row, quiet: { hidden: true } };
    const members = [{ uid: 'a', name: 'Hamza A.', stats }];
    expect(boardFixes(members, docs)).toEqual([]);
    expect(boardFixes(members, docs, true)).toEqual([{ uid: 'gone', step: 'remove' }]);
  });

  it('never writes a hidden member', () => {
    expect(boardFixes([{ uid: 'a', name: 'Hamza A.', stats }], { a: { hidden: true } })).toEqual([]);
  });
});
