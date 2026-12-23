import { addDays, nudgeFor, type NudgeChallenge } from '../challenge';

// Mon 7 Dec 2026 to Sun 13 Dec; Wednesday (9 Dec) is a rest day.
const c: NudgeChallenge = {
  name: '',
  start: '2026-12-07',
  end: '2026-12-13',
  exercises: [
    { name: 'Push-ups', targets: [20, 25, 0, 30, 30, 35, 40] },
    { name: 'Squats', targets: [10, 0, 0, 15, 15, 20, 20] },
  ],
};
const on = (...dates: string[]) => ({ '0': Object.fromEntries(dates.map((d) => [d, 5])) });

describe('nudgeFor', () => {
  it('sends nothing outside the challenge or on a rest day', () => {
    expect(nudgeFor(c, null, '2026-12-06')).toBeNull();
    expect(nudgeFor(c, null, '2026-12-14')).toBeNull();
    expect(nudgeFor(c, null, '2026-12-09')).toBeNull();
  });

  it('sends nothing once anything is logged today, on any exercise', () => {
    expect(nudgeFor(c, { '1': { '2026-12-07': 3 } }, '2026-12-07')).toBeNull();
  });

  it("gives a first-timer today's plan, leaving out exercises with nothing today", () => {
    expect(nudgeFor(c, null, '2026-12-07')).toEqual({
      title: 'Push-ups & squats is on',
      body: "Today's plan: 20 push-ups and 10 squats. A few minutes is enough to start.",
    });
    expect(nudgeFor(c, {}, '2026-12-08')?.body).toBe("Today's plan: 25 push-ups. A few minutes is enough to start.");
  });

  it('counts a streak over rest days', () => {
    expect(nudgeFor(c, on('2026-12-07', '2026-12-08'), '2026-12-10')).toEqual({
      title: 'Keep your streak going 🔥',
      body: '2 workout days in a row. Today: 30 push-ups and 15 squats.',
    });
  });

  it("says today's reps after one day logged, without calling a rest day a miss", () => {
    expect(nudgeFor(c, on('2026-12-08'), '2026-12-10')?.title).toBe("Today's reps");
  });

  it('nudges someone who missed a workout day to pick it back up', () => {
    expect(nudgeFor(c, on('2026-12-07'), '2026-12-10')?.title).toBe('Pick it back up today');
  });

  it('backs off after two missed workout days, then every third', () => {
    // Logged on day 1; missed workout days before each date: 10th 1, 11th 2, 12th 3.
    const long: NudgeChallenge = {
      ...c,
      end: '2027-01-10',
      exercises: [{ name: 'Push-ups', targets: Array.from({ length: 35 }, () => 10) }],
    };
    const sent = Array.from({ length: 12 }, (_, i) => addDays('2026-12-08', i)).filter(
      (d) => nudgeFor(long, on('2026-12-07'), d) !== null,
    );
    // missed: 8th 0, 9th 1, 10th 2, 11th 3, 14th 6, 17th 9
    expect(sent).toEqual(['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-14', '2026-12-17']);
  });

  it('always nudges on the last day, using the coach’s name', () => {
    expect(nudgeFor({ ...c, name: 'December push' }, null, '2026-12-13')).toEqual({
      title: 'Last day of December push',
      body: 'Today: 40 push-ups and 20 squats. Finish strong.',
    });
  });
});
