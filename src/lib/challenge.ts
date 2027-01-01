/**
 * Challenges (e.g. 600 push-ups and 800 squats, 8 Dec to 4 Jan), kept free of
 * Firebase and React so they can be tested on their own. The date and plan
 * maths are shared with the Cloud Functions (functions/src/shared/challenge.ts).
 *
 * - A coach sets the dates (7 to 62 days, never overlapping another
 *   challenge), 1 to 6 exercises with their reps, and the rest days. Each
 *   exercise's plan (`targets`, one number per day) is worked out once, on
 *   save, so a later change to the formula never moves a saved challenge.
 * - Everyone with the Challenge switch on is in; nobody joins.
 * - Nobody gets ahead of the plan: today's limit for an exercise is today's
 *   number plus whatever they're behind.
 * - The board ranks how much of the whole challenge is done (each exercise's
 *   share of its goal, averaged). Ties share a place; whoever got there first
 *   is listed first.
 */
import {
  MAX_DAYS,
  MIN_DAYS,
  addDays,
  daysBetween,
  lengthOf,
  namesLine,
  rangeLabel,
  shortDate,
  weekdayOf,
} from '../../functions/src/shared/challenge';

export * from '../../functions/src/shared/challenge';

export interface ChallengeExercise {
  /** From the exercise library; null for a name the coach typed. */
  exerciseId: string | null;
  /** As shown: "Push-ups". */
  name: string;
  /** Reps for the whole challenge. */
  goal: number;
  /** Reps for each day, index 0 = the start. Adds up to `goal`. */
  targets: number[];
}

/** `challenges/{id}`. */
export interface Challenge {
  id: string;
  /** The coach's name for it; empty = made from the exercises ("Push-ups & squats"). */
  name: string;
  /** First and last day, 'YYYY-MM-DD', both included. */
  start: string;
  end: string;
  /** Weekdays with no reps (0 = Sunday), the same for every exercise. */
  restDays: number[];
  exercises: ChallengeExercise[];
}

/** `challenges/{id}/entries/{uid}`: one member's challenge. */
export interface ChallengeEntry {
  uid: string;
  /** Board name, "Hamza A.". */
  name: string;
  /** Reps per exercise (its index, "0") and day: { "0": { "2027-01-05": 20 } }. */
  days: Record<string, Record<string, number>>;
  /** When the reps last changed (ms), for "first to get there". Null until the server sets it. */
  reachedAt: number | null;
}

/** One turn of the dial is this many reps, whatever today's limit. */
export const REPS_PER_TURN = 10;
/** Degrees per rep on the dial. */
export const DEGREES_PER_REP = 360 / REPS_PER_TURN;
/** VoiceOver's swipe up/down on the dial. */
export const VOICEOVER_STEP = 5;

/** The coach's name, or one made from the exercises: "Push-ups & squats". */
export function challengeTitle(c: Pick<Challenge, 'name' | 'exercises'>): string {
  return c.name.trim() || namesLine(c.exercises.map((x) => x.name)) || 'Challenge';
}

/** "600 push-ups and 800 squats, 8 Dec – 4 Jan". */
export function goalLine(c: Pick<Challenge, 'start' | 'end' | 'exercises'>): string {
  const parts = c.exercises.map((x) => `${x.goal.toLocaleString('en-CA')} ${x.name.toLowerCase()}`);
  const what = parts.length <= 1 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
  return `${what}, ${rangeLabel(c.start, c.end)}`;
}

const finite = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? n : 0);

/** One exercise's reps per day, from an entry. */
export const daysFor = (entry: Pick<ChallengeEntry, 'days'> | null | undefined, ex: number) =>
  entry?.days?.[String(ex)] ?? {};

export function totalOf(days: Record<string, number>): number {
  return Object.values(days).reduce((a, n) => a + finite(n), 0);
}

/** Each exercise's total, in the challenge's order. */
export function totalsOf(c: Pick<Challenge, 'exercises'>, entry: Pick<ChallengeEntry, 'days'> | null | undefined): number[] {
  return c.exercises.map((_, i) => totalOf(daysFor(entry, i)));
}

/** Day number in the challenge: the start is 1. Before it 0 or less, after it more than the length. */
export const dayNumber = (c: Pick<Challenge, 'start'>, date: string) => daysBetween(c.start, date) + 1;

/** The plan up to the end of `day` (1 = the start): the most anyone can have done by then. */
export function plannedBy(targets: readonly number[], day: number): number {
  let sum = 0;
  for (let i = 0; i < Math.min(day, targets.length); i++) sum += targets[i];
  return sum;
}

/**
 * The most a member can log for `date` on one exercise: that day's number plus
 * anything they missed before it. Never below 0; 0 outside the challenge.
 */
export function dayLimit(
  c: Pick<Challenge, 'start' | 'end'>,
  targets: readonly number[],
  days: Record<string, number>,
  date: string,
): number {
  if (date < c.start || date > c.end) return 0;
  let before = 0;
  for (const [d, n] of Object.entries(days)) if (d < date) before += finite(n);
  return Math.max(0, plannedBy(targets, dayNumber(c, date)) - before);
}

/** Days left, today included. */
export function daysLeft(c: Pick<Challenge, 'start' | 'end'>, today: string): number {
  if (today < c.start) return lengthOf(c.start, c.end);
  return Math.max(0, daysBetween(today, c.end) + 1);
}

/** Today's total after the dial moved: whole reps, between 0 and the limit. */
export function dialValue(start: number, degrees: number, limit: number): number {
  const value = start + Math.trunc(degrees / DEGREES_PER_REP);
  return Math.max(0, Math.min(limit, value));
}

/** The change in angle between two readings, the short way round (-180…180). */
export function angleDelta(from: number, to: number): number {
  let d = to - from;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

/** The angle (0 = top, clockwise, degrees) of a touch at dx, dy from the dial's centre. */
export function angleAt(dx: number, dy: number): number {
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
}

export type When = 'past' | 'current' | 'future';

export function whenIs(c: Pick<Challenge, 'start' | 'end'>, today: string): When {
  return today > c.end ? 'past' : today < c.start ? 'future' : 'current';
}

/** Coaches can change or delete a challenge only before it starts. */
export const canEditChallenge = (c: Pick<Challenge, 'start' | 'end'>, today: string) => whenIs(c, today) === 'future';

/** Coaches can delete a coming challenge or the one on now (started by mistake), never a finished one. */
export const canDeleteChallenge = (c: Pick<Challenge, 'start' | 'end'>, today: string) => whenIs(c, today) !== 'past';

/** The challenge on today, if any. */
export function currentChallenge<T extends Pick<Challenge, 'start' | 'end'>>(list: readonly T[], today: string): T | null {
  return list.find((c) => c.start <= today && today <= c.end) ?? null;
}

/** The other challenge these dates overlap, if any. */
export function overlapping<T extends Pick<Challenge, 'id' | 'start' | 'end'>>(
  list: readonly T[],
  start: string,
  end: string,
  exceptId?: string,
): T | null {
  return list.find((c) => c.id !== exceptId && start <= c.end && end >= c.start) ?? null;
}

/**
 * The end dates a coach can pick: 7 to 62 days long, and never into the next
 * challenge (the calendar greys out the rest).
 */
export function endLimits(
  list: readonly Pick<Challenge, 'id' | 'start' | 'end'>[],
  start: string,
  exceptId?: string,
): { min: string; max: string } {
  const min = addDays(start, MIN_DAYS - 1);
  let max = addDays(start, MAX_DAYS - 1);
  for (const c of list) if (c.id !== exceptId && c.start > start && c.start <= max) max = addDays(c.start, -1);
  return { min, max: max < min ? min : max };
}

/** The first free day from `from` on, for a new challenge's default start. */
export function firstFreeDay(list: readonly Pick<Challenge, 'id' | 'start' | 'end'>[], from: string): string {
  let d = from;
  for (let guard = 0; guard < 400; guard++) {
    const hit = overlapping(list, d, d);
    if (!hit) return d;
    d = addDays(hit.end, 1);
  }
  return d;
}

/**
 * How much of the whole challenge is done, 0 to 1: each exercise's share of
 * its goal (capped at 1), averaged.
 */
export function progressOf(c: Pick<Challenge, 'exercises'>, totals: readonly number[]): number {
  if (!c.exercises.length) return 0;
  const sum = c.exercises.reduce((a, x, i) => a + (x.goal > 0 ? Math.min(1, (totals[i] ?? 0) / x.goal) : 1), 0);
  return sum / c.exercises.length;
}

/**
 * Each exercise's reps against its goal, one line each, for the coach's board:
 * "Push-ups: 1,200 of 1,500".
 */
export function repsLines(c: Pick<Challenge, 'exercises'>, totals: readonly number[]): string[] {
  return c.exercises.map((x, i) => `${x.name}: ${(totals[i] ?? 0).toLocaleString('en-CA')} of ${x.goal.toLocaleString('en-CA')}`);
}

/** 0.4375 → 44: whole per cent, and never 100 until it really is. */
export function percent(fraction: number): number {
  const p = Math.round(fraction * 100);
  return p === 100 && fraction < 1 ? 99 : p;
}

/** Done the whole plan up to today on every exercise. */
export function isOnTrack(c: Pick<Challenge, 'start' | 'exercises'>, totals: readonly number[], today: string): boolean {
  const day = dayNumber(c, today);
  return c.exercises.every((x, i) => (totals[i] ?? 0) >= plannedBy(x.targets, day));
}

export interface RankedEntry {
  /** 1, 1, 3: ties share a place. */
  place: number;
  entry: ChallengeEntry;
  /** Whole per cent of the challenge done. */
  percent: number;
  onTrack: boolean;
}

/**
 * The challenge board: most done first. The same per cent shares a place, and
 * within it whoever got there first is listed first (no time yet: last), then
 * by name so the order never jumps about. After the end, "on track" means the
 * whole plan.
 */
export function rankChallenge(c: Challenge, entries: readonly ChallengeEntry[], today: string): RankedEntry[] {
  const rows = entries.map((entry) => {
    const totals = totalsOf(c, entry);
    return { entry, percent: percent(progressOf(c, totals)), onTrack: isOnTrack(c, totals, today) };
  });
  rows.sort(
    (a, b) =>
      b.percent - a.percent ||
      (a.entry.reachedAt ?? Infinity) - (b.entry.reachedAt ?? Infinity) ||
      a.entry.name.localeCompare(b.entry.name),
  );
  return rows.map((row, i) => {
    let first = i;
    while (first > 0 && rows[first - 1].percent === row.percent) first--;
    return { place: first + 1, ...row };
  });
}

/** Someone who could be on a challenge board: board name and, if known, the Toronto date they joined. */
export interface BoardPerson {
  uid: string;
  name: string;
  joined?: string | null;
}

/**
 * Who hasn't logged a rep yet, by name, so everyone is on the board without
 * a place (otherwise all of them tie at 0% and share the gold). Nobody before
 * the challenge starts, and nobody who joined after it ended.
 */
export function notStarted(
  c: Challenge,
  entries: readonly ChallengeEntry[],
  people: readonly BoardPerson[],
  today: string,
): BoardPerson[] {
  if (whenIs(c, today) === 'future') return [];
  const logged = new Set(entries.filter((e) => totalsOf(c, e).some((n) => n > 0)).map((e) => e.uid));
  return people
    .filter((p) => !logged.has(p.uid) && !(p.joined && p.joined > c.end))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Everyone's reps together, per exercise. */
export function togetherTotals(c: Challenge, entries: readonly ChallengeEntry[]): number[] {
  return c.exercises.map((_, i) => entries.reduce((a, e) => a + totalOf(daysFor(e, i)), 0));
}

/** Nothing left to log today on this exercise. */
export function doneToday(c: Challenge, entry: ChallengeEntry | null | undefined, ex: number, today: string): boolean {
  const x = c.exercises[ex];
  if (!x) return true;
  const days = daysFor(entry, ex);
  const limit = dayLimit(c, x.targets, days, today);
  return limit === 0 || finite(days[today]) >= limit;
}

/** The exercise the banner opens on: the first not done today, else the first. */
export function firstToDo(c: Challenge, entry: ChallengeEntry | null | undefined, today: string): number {
  const i = c.exercises.findIndex((_, ex) => !doneToday(c, entry, ex, today));
  return i < 0 ? 0 : i;
}

/**
 * What the banner shows: progress; "done" on the day the member finished
 * everything; a small "done" pill after that.
 */
export function bannerMode(allDone: boolean, finishedOn: string | null, today: string): 'progress' | 'justDone' | 'done' {
  if (!allDone) return 'progress';
  return finishedOn === today ? 'justDone' : 'done';
}

/** Which quarter of the challenge day index `i` (0-based) is in. */
export const partOf = (i: number, length: number) => Math.min(3, Math.floor((i * 4) / length));


/** One day in the plan calendar. */
export interface PlanDay {
  date: string;
  /** "14 Dec" on the first day and on the 1st of a month, else "15". */
  label: string;
  reps: number;
  /** 0 easy, 1 a bit more, 2 the big part, 3 easing off; null on a rest day. */
  part: 0 | 1 | 2 | 3 | null;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * The plan as a calendar: weeks of 7 cells, Monday first, with null before the
 * start and after the end so every week lines up under its weekday.
 */
export function planCalendar(start: string, targets: readonly number[]): (PlanDay | null)[][] {
  const lead = (weekdayOf(start) + 6) % 7;
  const cells: (PlanDay | null)[] = new Array(lead).fill(null);
  targets.forEach((reps, i) => {
    const date = addDays(start, i);
    const label = i === 0 || date.endsWith('-01') ? shortDate(date) : String(Number(date.slice(8)));
    cells.push({ date, label, reps, part: reps > 0 ? (partOf(i, targets.length) as 0 | 1 | 2 | 3) : null });
  });
  while (cells.length % 7) cells.push(null);
  const weeks: (PlanDay | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** What VoiceOver reads for one week: "Week of 14 Dec: Monday 55, …, Friday rest". */
export function weekLabel(week: readonly (PlanDay | null)[]): string {
  const days = week.filter((d): d is PlanDay => !!d);
  if (!days.length) return '';
  const parts = days.map((d) => `${WEEKDAYS[weekdayOf(d.date)]} ${d.reps || 'rest'}`);
  return `Week of ${shortDate(days[0].date)}: ${parts.join(', ')}`;
}
