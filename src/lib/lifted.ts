/**
 * "You've lifted about 12 pickup trucks": a light-hearted way to show how much
 * a member moved in a challenge. Rough on purpose, always said with "about".
 *
 * - Each rep counts as a share of the member's bodyweight (a push-up is about
 *   64%). Exercises without a share (weighted lifts, holds) add nothing.
 * - The object shown is the biggest one they've moved at least 5 of, so the
 *   count stays fun; below that, the biggest one they've moved at least 1 of.
 * - Members without a benchmark use a typical bodyweight.
 */

/** Used when the member has never saved a benchmark. */
export const TYPICAL_BODYWEIGHT_LB = 180;

/** Show an object once there are at least this many of it. */
const GOOD_COUNT = 5;

export interface LiftedObject {
  /** Also the picture's file name in assets/lifted. */
  id: string;
  one: string;
  many: string;
  lb: number;
  joke: string;
}

/** Lightest first. Rough weights. */
export const OBJECTS: readonly LiftedObject[] = [
  { id: 'latte', one: 'latte', many: 'lattes', lb: 1, joke: 'Maybe go get a real one now. You earned it.' },
  { id: 'bowling-ball', one: 'bowling ball', many: 'bowling balls', lb: 14, joke: 'Strike.' },
  { id: 'watermelon', one: 'watermelon', many: 'watermelons', lb: 20, joke: 'Please don’t try to carry them all home.' },
  { id: 'dog', one: 'golden retriever', many: 'golden retrievers', lb: 70, joke: 'They’d all want a walk after, too.' },
  { id: 'kangaroo', one: 'kangaroo', many: 'kangaroos', lb: 150, joke: 'And they didn’t help. Not once.' },
  { id: 'gorilla', one: 'gorilla', many: 'gorillas', lb: 350, joke: 'They’re impressed. Quietly.' },
  { id: 'bear', one: 'grizzly bear', many: 'grizzly bears', lb: 600, joke: 'The bear would like to know your routine.' },
  { id: 'horse', one: 'horse', many: 'horses', lb: 1100, joke: 'You could have just ridden one.' },
  { id: 'moose', one: 'moose', many: 'moose', lb: 1200, joke: 'Very Canadian of you.' },
  { id: 'cow', one: 'cow', many: 'cows', lb: 1400, joke: 'Chocolate milk is well deserved.' },
  { id: 'car', one: 'Honda Civic', many: 'Honda Civics', lb: 2900, joke: 'Good thing you didn’t have to parallel park them.' },
  {
    id: 'pickup',
    one: 'pickup truck',
    many: 'pickup trucks',
    lb: 5000,
    joke: 'You should have just filled up the gas and driven them.',
  },
  { id: 'elephant', one: 'elephant', many: 'elephants', lb: 13000, joke: 'They never forget. Neither will your muscles tomorrow.' },
  { id: 't-rex', one: 'T-rex', many: 'T-rexes', lb: 18000, joke: 'With those tiny arms, it could never.' },
  { id: 'bus', one: 'school bus', many: 'school buses', lb: 25000, joke: 'The whole class says thanks.' },
  { id: 'airplane', one: 'airplane', many: 'airplanes', lb: 90000, joke: 'No need to check a bag.' },
  { id: 'whale', one: 'blue whale', many: 'blue whales', lb: 300000, joke: 'The biggest animal ever. Moved.' },
  {
    id: 'statue-of-liberty',
    one: 'Statue of Liberty',
    many: 'Statues of Liberty',
    lb: 450000,
    joke: 'She’s held that torch for 140 years. You get it now.',
  },
  { id: 'rocket', one: 'rocket', many: 'rockets', lb: 6200000, joke: 'Houston, we have a very strong person.' },
];

export type RepKind = 'push-up' | 'squat' | 'lunge' | 'pull-up' | 'dip' | 'sit-up' | 'burpee' | 'bridge' | 'jump';

/** Share of bodyweight moved per rep. Rough: the push-up's is measured, the rest are estimates. */
export const SHARE: Record<RepKind, number> = {
  'push-up': 0.64,
  squat: 0.7,
  lunge: 0.7,
  'pull-up': 1,
  dip: 0.95,
  'sit-up': 0.3,
  burpee: 0.7,
  bridge: 0.5,
  jump: 0.7,
};

/** Knee and incline push-ups move less. */
const EASIER_PUSH_UP = 0.49;

/** Library exercises (src/benchmark/exercises) that are bodyweight reps. */
const BY_ID: Record<string, RepKind> = {
  'push-up': 'push-up',
  'close-grip-push-up': 'push-up',
  'pike-push-up': 'push-up',
  'incline-push-up': 'push-up',
  'bodyweight-squat': 'squat',
  'sumo-squat': 'squat',
  'single-leg-box-squat': 'squat',
  'pistol-to-box': 'squat',
  'forward-lunge': 'lunge',
  'reverse-lunge-to-squat': 'lunge',
  'split-squat': 'lunge',
  'bulgarian-split-squat': 'lunge',
  'step-up': 'lunge',
  'cossack-squat': 'lunge',
  'pull-up': 'pull-up',
  'pull-up-negative': 'pull-up',
  dips: 'dip',
  'glute-bridge': 'bridge',
  'hip-thrust': 'bridge',
  'broad-jump': 'jump',
  'box-jump': 'jump',
};

/** For names a coach typed. Order matters: "squat jumps" are squats before jumps. */
const BY_NAME: [RegExp, RepKind][] = [
  [/burpee/, 'burpee'],
  [/push[- ]?up|press[- ]?up/, 'push-up'],
  [/pull[- ]?up|chin[- ]?up/, 'pull-up'],
  [/\bdips?\b/, 'dip'],
  [/sit[- ]?up|crunch/, 'sit-up'],
  [/lunge|split squat|step[- ]?up/, 'lunge'],
  [/squat/, 'squat'],
  [/bridge|hip thrust/, 'bridge'],
  [/jump/, 'jump'],
];

/** Weighted versions move a weight we don't know, so they don't count. */
const WEIGHTED = /goblet|barbell|dumbbell|kettlebell|weighted|bench|deadlift|hold|plank|wall sit/;

interface ExerciseLike {
  exerciseId: string | null;
  name: string;
}

/** What kind of bodyweight rep an exercise is, or null if we can't tell. */
export function repKind(x: ExerciseLike): RepKind | null {
  if (x.exerciseId && BY_ID[x.exerciseId]) return BY_ID[x.exerciseId];
  const name = x.name.toLowerCase();
  if (WEIGHTED.test(name)) return null;
  return BY_NAME.find(([re]) => re.test(name))?.[1] ?? null;
}

/** Share of bodyweight per rep, or 0 when it doesn't count. */
export function shareOf(x: ExerciseLike): number {
  const kind = repKind(x);
  if (!kind) return 0;
  if (kind === 'push-up' && (x.exerciseId === 'incline-push-up' || /knee|incline/i.test(x.name))) return EASIER_PUSH_UP;
  return SHARE[kind];
}

/** Pounds moved over the whole challenge: reps × share × bodyweight, added up. */
export function movedLb(exercises: readonly ExerciseLike[], totals: readonly number[], bodyweight: number): number {
  return exercises.reduce((sum, x, i) => sum + Math.max(0, totals[i] ?? 0) * shareOf(x) * bodyweight, 0);
}

export interface Comparison {
  object: LiftedObject;
  count: number;
  /** "about 12 pickup trucks". */
  text: string;
}

/** The object to compare with, or null when there's nothing yet (under a latte). */
export function compare(lb: number): Comparison | null {
  if (!(lb >= OBJECTS[0].lb)) return null;
  const good = [...OBJECTS].reverse().find((o) => lb / o.lb >= GOOD_COUNT);
  const object = good ?? [...OBJECTS].reverse().find((o) => lb / o.lb >= 1)!;
  const count = Math.round(lb / object.lb);
  return { object, count, text: `about ${count.toLocaleString('en-CA')} ${count === 1 ? object.one : object.many}` };
}

/** The bodyweight to use: the latest benchmark's, else a typical one. */
export interface Bodyweight {
  lb: number;
  /** True when it's the typical one, not the member's. */
  typical: boolean;
}

export function bodyweightFrom(sessions: readonly { date: string; bodyweight?: number | null }[]): Bodyweight {
  const latest = [...sessions]
    .filter((s) => typeof s.bodyweight === 'number' && s.bodyweight > 0)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  return latest ? { lb: latest.bodyweight!, typical: false } : { lb: TYPICAL_BODYWEIGHT_LB, typical: true };
}

const n = (x: number) => x.toLocaleString('en-CA');

/** A joke about the reps themselves, for an exercise just finished or one without a weight. */
export function repJoke(x: ExerciseLike, reps: number): string {
  const unit = x.name.toLowerCase();
  switch (repKind(x)) {
    case 'push-up':
      return `Every push-up pushes the Earth away a tiny bit. You did it ${n(reps)} times. Tomorrow, putting on a t-shirt might be the hardest part of your day.`;
    case 'squat':
      return `That’s ${n(reps)} times sitting down with no chair. Chairs are getting nervous.`;
    case 'lunge':
      return 'Stairs tomorrow are going to be interesting.';
    case 'pull-up':
      return `That’s ${n(reps)} times you lifted your whole self. Gravity lost every time.`;
    case 'sit-up':
      return 'Getting out of bed tomorrow counts as one more.';
    case 'burpee':
      return `Nobody likes burpees. You did ${n(reps)} anyway.`;
    default:
      return `That’s ${n(reps)} ${unit}. Your muscles will tell you about it tomorrow.`;
  }
}

export interface LiftedCard {
  /** Picture in assets/lifted. */
  image: string;
  /** "You did all 500 push-ups." */
  title: string;
  /** "You lifted the weight of about 12 pickup trucks." Null when nothing counted a weight. */
  weight: string | null;
  joke: string;
}

const listOf = (parts: string[]) =>
  parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;

/**
 * The card for a challenge that's finished (every goal reached) or over.
 * Null when nothing was logged.
 */
export function liftedCard(
  exercises: readonly (ExerciseLike & { goal: number })[],
  totals: readonly number[],
  bodyweight: number,
): LiftedCard | null {
  const reps = exercises.map((x, i) => Math.min(Math.max(0, totals[i] ?? 0), x.goal));
  if (!reps.some((r) => r > 0)) return null;
  const allDone = exercises.every((x, i) => reps[i] >= x.goal);
  const done = exercises
    .map((x, i) => ({ x, r: reps[i] }))
    .filter((d) => d.r > 0)
    .map((d) => `${n(d.r)} ${d.x.name.toLowerCase()}`);
  const title = allDone ? `You did all ${listOf(done)}.` : `You did ${listOf(done)}.`;
  const c = compare(movedLb(exercises, reps, bodyweight));
  if (c) {
    const counted = exercises.filter((x, i) => reps[i] > 0 && shareOf(x) > 0).length;
    const weight = `${counted > 1 ? 'Altogether, you' : 'You'} lifted the weight of ${c.text}.`;
    return { image: c.object.id, title, weight, joke: c.object.joke };
  }
  const most = reps.indexOf(Math.max(...reps));
  return { image: 'trophy', title, weight: null, joke: repJoke(exercises[most], reps[most]) };
}
