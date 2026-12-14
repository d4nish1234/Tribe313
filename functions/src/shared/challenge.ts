// Challenge dates and plan maths, shared by the app (src/lib/challenge.ts
// re-exports it) and the Cloud Functions. No imports, so both sides can use it
// as is. Dates are Toronto calendar dates, 'YYYY-MM-DD'.

/**
 * How hard each quarter of a challenge is, relative to the others: the first
 * two start easy, the third is the big one, the last eases off. The challenge
 * is split into 4 equal parts by day, whatever its length. Changing these
 * changes challenges saved after the change; saved ones keep their `targets`.
 */
export const PART_WEIGHTS = [0.6, 0.8, 1.5, 1.1] as const;

/** Daily numbers are rounded to this, so they read like a coach wrote them. */
const STEP = 5;

/** Rest days when a coach sets up a new challenge: Wednesday and Saturday (0 = Sunday). */
export const DEFAULT_REST_DAYS = [3, 6];

/** A challenge lasts 7 to 62 days, both dates included. */
export const MIN_DAYS = 7;
export const MAX_DAYS = 62;
/** Exercises in one challenge. */
export const MAX_EXERCISES = 6;

export const isDate = (s: string) => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s);

const toUtc = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** '2027-01-30' + 3 → '2027-02-02'; works backwards too. */
export const addDays = (date: string, n: number) => fromUtc(toUtc(date) + n * 86400000);

/** Days from `a` to `b`: '2027-01-01' → '2027-01-03' is 2. */
export const daysBetween = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / 86400000);

/** How many days a challenge lasts, both dates included. */
export const lengthOf = (start: string, end: string) => daysBetween(start, end) + 1;

/** 0 = Sunday … 6 = Saturday. */
export const weekdayOf = (date: string) => new Date(toUtc(date)).getUTCDay();

/**
 * The reps for each day from `start` to `end` (index 0 = the start). Rest days
 * get 0; every other day gets its share of `goal` by its part's weight,
 * rounded to 5, and the last workout days are nudged so it adds up to exactly
 * `goal`. Every day a rest day (or a goal of 0): all zeros.
 */
export function planTargets(start: string, end: string, goal: number, restDays: readonly number[]): number[] {
  const n = Math.max(0, lengthOf(start, end));
  const part = (i: number) => Math.min(3, Math.floor((i * 4) / n));
  const out = new Array<number>(n).fill(0);
  const work: number[] = [];
  for (let i = 0; i < n; i++) if (!restDays.includes(weekdayOf(addDays(start, i)))) work.push(i);
  if (!work.length || !(goal > 0)) return out;

  const weightSum = work.reduce((a, i) => a + PART_WEIGHTS[part(i)], 0);
  for (const i of work) out[i] = Math.round((goal * PART_WEIGHTS[part(i)]) / weightSum / STEP) * STEP;

  // Rounding leaves it a little over or under: take it from (or give it to)
  // the last workout days, a step each, going backwards.
  let diff = goal - out.reduce((a, b) => a + b, 0);
  for (let k = work.length - 1, tries = 0; diff !== 0 && tries < work.length * 1000; tries++) {
    const step = Math.abs(diff) >= STEP ? STEP * Math.sign(diff) : diff;
    const i = work[k];
    if (out[i] + step >= 0) {
      out[i] += step;
      diff -= step;
    }
    k = (k - 1 + work.length) % work.length;
  }
  return out;
}

/** 'push-ups', 'squats' → "Push-ups & squats"; three or more → "Push-ups, squats & lunges". */
export function namesLine(names: readonly string[]): string {
  const lower = names.map((n, i) => (i === 0 ? n : n.toLowerCase()));
  if (lower.length <= 1) return lower[0] ?? '';
  return `${lower.slice(0, -1).join(', ')} & ${lower[lower.length - 1]}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2027-01-05' → '5 Jan'. */
export function shortDate(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

/** '8 Dec – 4 Jan', or '1 – 30 Nov' within one month. */
export function rangeLabel(start: string, end: string): string {
  if (start.slice(0, 7) === end.slice(0, 7)) return `${Number(start.slice(8))} – ${shortDate(end)}`;
  return `${shortDate(start)} – ${shortDate(end)}`;
}
