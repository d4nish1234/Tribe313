import { collection, deleteDoc, doc, serverTimestamp, setDoc, type Timestamp } from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  MAX_EXERCISES,
  isDate,
  planTargets,
  totalOf,
  type Challenge,
  type ChallengeEntry,
  type ChallengeExercise,
} from '../lib/challenge';

/**
 * Challenges: `challenges/{id}`, set up by coaches, and one `entries/{uid}`
 * per member under it, written by that member's app.
 */
export const challengesCol = () => collection(db, 'challenges');
export const challengeRef = (id: string) => doc(db, 'challenges', id);
export const entriesCol = (id: string) => collection(db, 'challenges', id, 'entries');
export const entryRef = (id: string, uid: string) => doc(db, 'challenges', id, 'entries', uid);

const isCount = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;

function toExercise(x: any): ChallengeExercise | null {
  if (!x || typeof x.name !== 'string' || !isCount(x.goal)) return null;
  const targets: number[] = Array.isArray(x.targets) && x.targets.every(isCount) ? x.targets : [];
  if (!targets.length) return null;
  return { exerciseId: typeof x.exerciseId === 'string' ? x.exerciseId : null, name: x.name, goal: x.goal, targets };
}

/** A challenge doc as the app uses it, or null when it isn't one we can show. */
export function toChallenge(id: string, data: Record<string, any> | undefined): Challenge | null {
  if (!data || !isDate(data.start) || !isDate(data.end) || !Array.isArray(data.exercises)) return null;
  const exercises = data.exercises.slice(0, MAX_EXERCISES).map(toExercise);
  // One bad exercise would shift the others' indexes (entries key reps by index): skip the whole challenge.
  if (!exercises.length || exercises.some((x: ChallengeExercise | null) => !x)) return null;
  return {
    id,
    name: typeof data.name === 'string' ? data.name : '',
    start: data.start,
    end: data.end,
    restDays: Array.isArray(data.restDays) ? data.restDays.filter((d: unknown) => isCount(d) && d <= 6) : [],
    exercises: exercises as ChallengeExercise[],
  };
}

export function toEntry(uid: string, data: Record<string, any> | undefined): ChallengeEntry {
  const days: ChallengeEntry['days'] = {};
  if (data?.days && typeof data.days === 'object') {
    for (const [ex, byDay] of Object.entries(data.days)) {
      if (!byDay || typeof byDay !== 'object') continue;
      const clean: Record<string, number> = {};
      for (const [d, n] of Object.entries(byDay as Record<string, unknown>)) if (isDate(d) && isCount(n)) clean[d] = n;
      days[ex] = clean;
    }
  }
  const reached = data?.reachedAt as Timestamp | null | undefined;
  return {
    uid,
    name: typeof data?.name === 'string' ? data.name : 'Member',
    days,
    reachedAt: reached && typeof reached.toMillis === 'function' ? reached.toMillis() : null,
  };
}

export interface ChallengeInput {
  /** Missing for a new challenge. */
  id?: string;
  name: string;
  start: string;
  end: string;
  restDays: number[];
  exercises: Pick<ChallengeExercise, 'exerciseId' | 'name' | 'goal'>[];
}

/**
 * Saves a coach's challenge and returns its id. Each exercise's plan is worked
 * out here, once, and saved with it, so members all get the same numbers and
 * a later change to the formula never moves a saved challenge. Overlaps are
 * checked by the screen before this (the rules can't).
 */
export async function saveChallenge(input: ChallengeInput, coachUid: string): Promise<string> {
  const ref = input.id ? challengeRef(input.id) : doc(challengesCol());
  const restDays = [...new Set(input.restDays)].sort();
  await setDoc(ref, {
    name: input.name.trim(),
    start: input.start,
    end: input.end,
    restDays,
    exercises: input.exercises.map((x) => ({
      exerciseId: x.exerciseId,
      name: x.name.trim(),
      goal: x.goal,
      targets: planTargets(input.start, input.end, x.goal, restDays),
    })),
    createdBy: coachUid,
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function deleteChallenge(id: string): Promise<void> {
  await deleteDoc(challengeRef(id));
}

/**
 * Saves the member's count for one exercise on one day. Each exercise's
 * `totals` goes with it, so the rules can check it against the goal, and
 * `reachedAt` so ties go to whoever got there first. Merging keeps the other
 * days and exercises as they are.
 */
export async function logDay(
  challengeId: string,
  uid: string,
  name: string,
  ex: number,
  days: Record<string, number>,
  date: string,
  count: number,
): Promise<void> {
  const key = String(ex);
  await setDoc(
    entryRef(challengeId, uid),
    {
      uid,
      name,
      totals: { [key]: totalOf({ ...days, [date]: count }) },
      days: { [key]: { [date]: count } },
      reachedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}
