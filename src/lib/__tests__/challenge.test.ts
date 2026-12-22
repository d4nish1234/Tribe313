import {
  addDays,
  angleAt,
  angleDelta,
  bannerMode,
  canDeleteChallenge,
  canEditChallenge,
  challengeTitle,
  currentChallenge,
  dayLimit,
  daysBetween,
  daysLeft,
  dialValue,
  doneToday,
  endLimits,
  firstFreeDay,
  firstToDo,
  goalLine,
  isOnTrack,
  lengthOf,
  namesLine,
  notStarted,
  overlapping,
  percent,
  partOf,
  planCalendar,
  weekLabel,
  planTargets,
  plannedBy,
  progressOf,
  repsLines,
  rangeLabel,
  rankChallenge,
  togetherTotals,
  totalsOf,
  weekdayOf,
  whenIs,
  type Challenge,
  type ChallengeEntry,
} from '../challenge';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const WED_SAT = [3, 6];

function challenge(over: Partial<Challenge> = {}): Challenge {
  const start = over.start ?? '2027-01-04';
  const end = over.end ?? '2027-01-31';
  const rest = over.restDays ?? WED_SAT;
  return {
    id: 'c1',
    name: '',
    start,
    end,
    restDays: rest,
    exercises: [
      { exerciseId: 'push-up', name: 'Push-ups', goal: 600, targets: planTargets(start, end, 600, rest) },
      { exerciseId: 'bodyweight-squat', name: 'Squats', goal: 800, targets: planTargets(start, end, 800, rest) },
    ],
    ...over,
  };
}

const entry = (name: string, days: ChallengeEntry['days'], reachedAt: number | null = null): ChallengeEntry => ({
  uid: name,
  name,
  days,
  reachedAt,
});

describe('dates', () => {
  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('counts days, both ends included for a length', () => {
    expect(daysBetween('2027-01-01', '2027-01-03')).toBe(2);
    expect(lengthOf('2026-12-08', '2027-01-04')).toBe(28);
  });

  it('knows the weekday', () => {
    expect(weekdayOf('2027-01-04')).toBe(1); // Monday
    expect(weekdayOf('2027-01-03')).toBe(0); // Sunday
  });

  it('labels ranges', () => {
    expect(rangeLabel('2026-12-08', '2027-01-04')).toBe('8 Dec – 4 Jan');
    expect(rangeLabel('2026-11-01', '2026-11-30')).toBe('1 – 30 Nov');
  });
});

describe('planTargets', () => {
  it('always adds up to the goal, for any length and rest days', () => {
    for (const len of [7, 10, 14, 28, 31, 45, 62]) {
      for (const goal of [100, 600, 800, 1234, 3000]) {
        for (const rest of [[], WED_SAT, [0, 2, 4, 6]]) {
          const t = planTargets('2027-01-04', addDays('2027-01-04', len - 1), goal, rest);
          expect(t).toHaveLength(len);
          expect(sum(t)).toBe(goal);
        }
      }
    }
  });

  it('gives rest days nothing', () => {
    const t = planTargets('2027-01-04', '2027-01-31', 800, WED_SAT);
    t.forEach((n, i) => {
      if (WED_SAT.includes(weekdayOf(addDays('2027-01-04', i)))) expect(n).toBe(0);
    });
  });

  it('builds up: easy, a bit more, the big part, then easing off', () => {
    const t = planTargets('2027-01-04', '2027-01-31', 800, []);
    const best = [0, 0, 0, 0];
    t.forEach((n, i) => (best[partOf(i, t.length)] = Math.max(best[partOf(i, t.length)], n)));
    const [a, b, c, d] = best;
    expect(a).toBeLessThan(b);
    expect(b).toBeLessThan(c);
    expect(d).toBeLessThan(c);
    expect(d).toBeGreaterThan(b);
  });

  it('stretches the four parts to fit a short challenge', () => {
    const t = planTargets('2027-01-04', '2027-01-17', 280, []);
    expect(t).toHaveLength(14);
    expect(t[0]).toBeLessThan(t[8]);
  });

  it('is all zeros with every day off or no goal', () => {
    expect(sum(planTargets('2027-01-04', '2027-01-10', 500, [0, 1, 2, 3, 4, 5, 6]))).toBe(0);
    expect(sum(planTargets('2027-01-04', '2027-01-10', 0, []))).toBe(0);
  });
});

describe('the daily limit', () => {
  const c = challenge();
  const t = c.exercises[0].targets;

  it('is the plan up to today, minus what was logged before today', () => {
    // Day 1 (Mon 4 Jan) and day 2.
    expect(dayLimit(c, t, {}, '2027-01-04')).toBe(t[0]);
    expect(dayLimit(c, t, {}, '2027-01-05')).toBe(t[0] + t[1]);
    expect(dayLimit(c, t, { '2027-01-04': t[0] }, '2027-01-05')).toBe(t[1]);
  });

  it("doesn't count today's own reps against today", () => {
    expect(dayLimit(c, t, { '2027-01-04': 5 }, '2027-01-04')).toBe(t[0]);
  });

  it('is 0 outside the challenge, and never negative', () => {
    expect(dayLimit(c, t, {}, '2027-01-03')).toBe(0);
    expect(dayLimit(c, t, {}, '2027-02-01')).toBe(0);
    expect(dayLimit(c, t, { '2027-01-04': 999 }, '2027-01-05')).toBe(0);
  });

  it('adds up the plan by day', () => {
    expect(plannedBy([5, 0, 10], 0)).toBe(0);
    expect(plannedBy([5, 0, 10], 2)).toBe(5);
    expect(plannedBy([5, 0, 10], 9)).toBe(15);
  });
});

describe('which challenge', () => {
  const list = [
    { id: 'a', start: '2026-12-08', end: '2027-01-04' },
    { id: 'b', start: '2027-02-08', end: '2027-03-07' },
  ];

  it('finds the one on today', () => {
    expect(currentChallenge(list, '2027-01-04')?.id).toBe('a');
    expect(currentChallenge(list, '2027-01-05')).toBeNull();
    expect(currentChallenge(list, '2027-02-08')?.id).toBe('b');
  });

  it('spots overlaps, ignoring the one being edited', () => {
    expect(overlapping(list, '2027-01-04', '2027-01-20')?.id).toBe('a');
    expect(overlapping(list, '2027-01-05', '2027-02-07')).toBeNull();
    expect(overlapping(list, '2027-02-01', '2027-02-08')?.id).toBe('b');
    expect(overlapping(list, '2027-02-08', '2027-03-01', 'b')).toBeNull();
  });

  it('limits the end date to 7–62 days and to before the next challenge', () => {
    expect(endLimits(list, '2027-01-05')).toEqual({ min: '2027-01-11', max: '2027-02-07' });
    expect(endLimits(list, '2027-03-08')).toEqual({ min: '2027-03-14', max: '2027-05-08' });
    // Editing b itself doesn't block b.
    expect(endLimits(list, '2027-01-05', 'b').max).toBe('2027-03-07');
  });

  it('finds the first free day', () => {
    expect(firstFreeDay(list, '2026-12-12')).toBe('2027-01-05');
    expect(firstFreeDay(list, '2027-01-20')).toBe('2027-01-20');
  });

  it('knows past, current and future', () => {
    const c = list[0];
    expect(whenIs(c, '2026-12-07')).toBe('future');
    expect(whenIs(c, '2026-12-08')).toBe('current');
    expect(whenIs(c, '2027-01-05')).toBe('past');
    expect(canEditChallenge(c, '2026-12-07')).toBe(true);
    expect(canEditChallenge(c, '2026-12-08')).toBe(false);
  });

  it('can be deleted until it ends, not after', () => {
    const c = list[0];
    expect(canDeleteChallenge(c, '2026-12-07')).toBe(true);
    expect(canDeleteChallenge(c, '2026-12-08')).toBe(true);
    expect(canDeleteChallenge(c, c.end)).toBe(true);
    expect(canDeleteChallenge(c, '2027-01-05')).toBe(false);
  });

  it('counts days left, today included', () => {
    const c = list[0];
    expect(daysLeft(c, '2027-01-04')).toBe(1);
    expect(daysLeft(c, '2026-12-08')).toBe(28);
    expect(daysLeft(c, '2026-12-01')).toBe(28);
    expect(daysLeft(c, '2027-01-09')).toBe(0);
  });
});

describe('progress and the board', () => {
  const c = challenge();

  it('averages each exercise’s share of its goal, capped at its goal', () => {
    expect(progressOf(c, [300, 400])).toBe(0.5);
    expect(progressOf(c, [600, 0])).toBe(0.5);
    expect(progressOf(c, [900, 0])).toBe(0.5);
  });

  it('never shows 100% until it really is', () => {
    expect(percent(0.996)).toBe(99);
    expect(percent(1)).toBe(100);
    expect(percent(0.4375)).toBe(44);
  });

  it('lists each exercise’s reps against its goal for coaches', () => {
    expect(repsLines(c, [450, 1200])).toEqual(['Push-ups: 450 of 600', 'Squats: 1,200 of 800']);
    expect(repsLines(c, [])).toEqual(['Push-ups: 0 of 600', 'Squats: 0 of 800']);
  });

  it('reads totals per exercise', () => {
    const e = entry('A', { '0': { '2027-01-04': 10, '2027-01-05': 5 }, '1': { '2027-01-04': 20 } });
    expect(totalsOf(c, e)).toEqual([15, 20]);
    expect(totalsOf(c, null)).toEqual([0, 0]);
  });

  it('is on track only with every exercise caught up', () => {
    const day1 = [c.exercises[0].targets[0], c.exercises[1].targets[0]];
    expect(isOnTrack(c, day1, '2027-01-04')).toBe(true);
    expect(isOnTrack(c, [day1[0], 0], '2027-01-04')).toBe(false);
  });

  it('ranks by per cent; ties share a place, first there listed first', () => {
    const rows = rankChallenge(
      c,
      [
        entry('Yusuf', { '0': { d: 300 }, '1': { d: 400 } }, 2000),
        entry('Hamza', { '0': { d: 300 }, '1': { d: 400 } }, 1000),
        entry('Ali', { '0': { d: 600 } }, 500),
        entry('Omar', { '0': { d: 60 } }, 100),
        entry('Zaid', { '0': { d: 300 }, '1': { d: 400 } }, null),
      ],
      '2027-01-31',
    );
    expect(rows.map((r) => [r.place, r.entry.name, r.percent])).toEqual([
      [1, 'Ali', 50],
      [1, 'Hamza', 50],
      [1, 'Yusuf', 50],
      [1, 'Zaid', 50],
      [5, 'Omar', 5],
    ]);
  });

  it('lists who has no reps yet by name, without places', () => {
    const people = [
      { uid: 'Zaid', name: 'Zaid' },
      { uid: 'Ali', name: 'Ali' },
      { uid: 'Hamza', name: 'Hamza' },
      { uid: 'Bilal', name: 'Bilal' },
    ];
    const entries = [entry('Hamza', { '0': { d: 5 } }), entry('Bilal', { '0': { d: 0 } })];
    expect(notStarted(c, entries, people, '2027-01-10').map((p) => p.name)).toEqual(['Ali', 'Bilal', 'Zaid']);
  });

  it('lists nobody before the start, and not people who joined after the end', () => {
    const people = [
      { uid: 'A', name: 'A', joined: '2027-01-20' },
      { uid: 'B', name: 'B', joined: '2027-02-02' },
      { uid: 'C', name: 'C', joined: null },
    ];
    expect(notStarted(c, [], people, '2027-01-01')).toEqual([]);
    expect(notStarted(c, [], people, '2027-02-10').map((p) => p.uid)).toEqual(['A', 'C']);
  });

  it('adds everyone up per exercise', () => {
    expect(togetherTotals(c, [entry('A', { '0': { d: 5 } }), entry('B', { '0': { d: 7 }, '1': { d: 3 } })])).toEqual([12, 3]);
  });
});

describe('today', () => {
  const c = challenge();
  const t0 = c.exercises[0].targets[0];
  const t1 = c.exercises[1].targets[0];

  it('knows which exercise is still to do', () => {
    expect(firstToDo(c, null, '2027-01-04')).toBe(0);
    const pushDone = entry('A', { '0': { '2027-01-04': t0 } });
    expect(doneToday(c, pushDone, 0, '2027-01-04')).toBe(true);
    expect(firstToDo(c, pushDone, '2027-01-04')).toBe(1);
    const both = entry('A', { '0': { '2027-01-04': t0 }, '1': { '2027-01-04': t1 } });
    expect(firstToDo(c, both, '2027-01-04')).toBe(0);
  });

  it('counts a rest day with nothing owed as done', () => {
    // Wed 6 Jan is a rest day; caught up the days before.
    const e = entry('A', {
      '0': { '2027-01-04': c.exercises[0].targets[0], '2027-01-05': c.exercises[0].targets[1] },
    });
    expect(doneToday(c, e, 0, '2027-01-06')).toBe(true);
  });
});

describe('the dial', () => {
  it('turns 20 reps a turn, between 0 and the limit', () => {
    expect(dialValue(0, 360, 45)).toBe(20);
    expect(dialValue(0, 17, 45)).toBe(0);
    expect(dialValue(40, 720, 45)).toBe(45);
    expect(dialValue(5, -720, 45)).toBe(0);
  });

  it('takes the short way round', () => {
    expect(angleDelta(170, -170)).toBe(20);
    expect(angleDelta(-170, 170)).toBe(-20);
  });

  it('measures angles clockwise from the top', () => {
    expect(angleAt(0, -1)).toBeCloseTo(0);
    expect(angleAt(1, 0)).toBeCloseTo(90);
    expect(angleAt(0, 1)).toBeCloseTo(180);
  });
});

describe('wording', () => {
  it('names a challenge from its exercises when the coach left it blank', () => {
    expect(challengeTitle(challenge())).toBe('Push-ups & squats');
    expect(challengeTitle(challenge({ name: 'Holiday challenge' }))).toBe('Holiday challenge');
    expect(namesLine(['Push-ups', 'Squats', 'Lunges'])).toBe('Push-ups, squats & lunges');
  });

  it('says the goal', () => {
    expect(goalLine(challenge())).toBe('600 push-ups and 800 squats, 4 – 31 Jan');
  });

  it('shows the banner states', () => {
    expect(bannerMode(false, null, '2027-01-10')).toBe('progress');
    expect(bannerMode(true, '2027-01-10', '2027-01-10')).toBe('justDone');
    expect(bannerMode(true, '2027-01-09', '2027-01-10')).toBe('done');
  });
});

describe('planCalendar', () => {
  // Mon 14 Dec – Mon 21 Dec 2026, 500 push-ups, Fri and Sun off.
  const t = planTargets('2026-12-14', '2026-12-21', 500, [5, 0]);

  it('lines days up under their weekday, Monday first', () => {
    const weeks = planCalendar('2026-12-14', t);
    expect(weeks).toHaveLength(2);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks[0][0]?.date).toBe('2026-12-14');
    expect(weeks[1][0]?.date).toBe('2026-12-21');
    expect(weeks[1].slice(1).every((d) => d === null)).toBe(true);
  });

  it('pads before a start that is not a Monday', () => {
    const weeks = planCalendar('2026-12-17', planTargets('2026-12-17', '2026-12-23', 100, [])); // Thursday
    expect(weeks[0].slice(0, 3)).toEqual([null, null, null]);
    expect(weeks[0][3]?.date).toBe('2026-12-17');
  });

  it('labels the first day and the 1st of a month with the month', () => {
    const weeks = planCalendar('2026-12-28', planTargets('2026-12-28', '2027-01-05', 100, []));
    const days = weeks.flat().filter(Boolean);
    expect(days[0]?.label).toBe('28 Dec');
    expect(days[1]?.label).toBe('29');
    expect(days.find((d) => d?.date === '2027-01-01')?.label).toBe('1 Jan');
  });

  it('marks rest days and the four parts', () => {
    const days = planCalendar('2026-12-14', t).flat().filter(Boolean);
    expect(days.map((d) => d?.reps)).toEqual([55, 55, 75, 75, 0, 140, 0, 100]);
    expect(days.map((d) => d?.part)).toEqual([0, 0, 1, 1, null, 2, null, 3]);
  });

  it('reads a week to VoiceOver', () => {
    const [first] = planCalendar('2026-12-14', t);
    expect(weekLabel(first)).toBe(
      'Week of 14 Dec: Monday 55, Tuesday 55, Wednesday 75, Thursday 75, Friday rest, Saturday 140, Sunday rest',
    );
  });
});
