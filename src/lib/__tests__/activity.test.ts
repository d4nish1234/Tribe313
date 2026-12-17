import { expiresAt, lastSeenLabel, summarize, toActivityDay, windowStart } from '../activity';

const today = '2026-12-16';

describe('toActivityDay', () => {
  it('keeps known features and uids set to true', () => {
    expect(
      toActivityDay(today, {
        challenge: { a: true, b: false, c: 'yes' },
        training: {},
        other: { a: true },
        progress: 'nope',
      }),
    ).toEqual({ date: today, used: { challenge: ['a'] } });
  });

  it('copes with a missing doc', () => {
    expect(toActivityDay(today, undefined)).toEqual({ date: today, used: {} });
  });
});

describe('windowStart', () => {
  it('covers today and the days before it', () => {
    expect(windowStart(today, 7)).toBe('2026-12-10');
    expect(windowStart(today, 1)).toBe(today);
  });
});

describe('summarize', () => {
  const docs = [
    { date: '2026-12-16', used: { challenge: ['a', 'b'], training: ['a'] } },
    { date: '2026-12-15', used: { challenge: ['a'] } },
    { date: '2026-12-09', used: { benchmark: ['c'] } }, // 7 days back: last week's block
    { date: '2026-11-18', used: { progress: ['c'] } }, // 28 days back: outside the window
    { date: '2026-12-16', used: { carpool: ['demo'] } }, // not a listed member
  ];
  const s = summarize(docs, ['a', 'b', 'c', 'd'], today);

  it('counts different members, not visits', () => {
    expect(s.activeToday).toBe(2);
    expect(s.active7).toBe(2);
    expect(s.active28).toBe(3);
  });

  it('splits the window into weeks ending today', () => {
    expect(s.weeks).toEqual([0, 0, 1, 2]);
  });

  it('counts people and member-days per feature', () => {
    expect(s.features.challenge).toEqual({ people7: 2, visits7: 3, people28: 2 });
    expect(s.features.benchmark).toEqual({ people7: 0, visits7: 0, people28: 1 });
    expect(s.features.progress).toEqual({ people7: 0, visits7: 0, people28: 0 });
    expect(s.features.carpool.people28).toBe(0);
  });

  it('lists members longest-away first, never-seen at the top', () => {
    expect(s.members.map((m) => [m.uid, m.lastSeen, m.days])).toEqual([
      ['d', null, 0],
      ['c', '2026-12-09', 1],
      ['a', '2026-12-16', 2],
      ['b', '2026-12-16', 1],
    ]);
    expect(s.members.find((m) => m.uid === 'a')!.features).toEqual(['training', 'challenge']);
  });
});

describe('lastSeenLabel', () => {
  it('reads like people talk', () => {
    expect(lastSeenLabel(today, today)).toBe('Today');
    expect(lastSeenLabel('2026-12-15', today)).toBe('Yesterday');
    expect(lastSeenLabel('2026-12-01', today)).toBe('15 days ago');
    expect(lastSeenLabel(null, today)).toBe('Not in 28 days');
  });
});

describe('expiresAt', () => {
  it('is UTC midnight of the date plus 180 days', () => {
    expect(new Date(expiresAt('2026-12-16')).toISOString()).toBe('2027-06-14T00:00:00.000Z');
  });
});
