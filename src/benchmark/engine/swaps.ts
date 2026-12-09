import type { Exercise, ExerciseLibrary } from '../exercises';
import type { BenchmarkVersion } from '../types';

/**
 * A member's exercise swaps, saved as `swaps` on benchmarkProfiles/{uid}.
 * Keys: an exercise id (swapped everywhere) or "<testKey>:<id>" (swapped only
 * in that test's plans). Values: the exercise to do instead. A test-only swap
 * wins over an everywhere swap; a test-only swap back to the same id keeps the
 * original in that test while it's swapped everywhere else.
 *
 * Swaps change the Training tab's workouts only, never the benchmark tests.
 */
export type Swaps = Record<string, string>;

export type SwapScope = 'all' | 'test';

/** At most this many keys; the Firestore rules allow the same. */
export const MAX_SWAPS = 60;

const testKeyed = (testKey: string, id: string) => `${testKey}:${id}`;

/** One line of a plan as the member sees it. */
export interface PlanLine {
  text: string;
  /** The line as the plan writes it, before any swap. */
  planText: string;
  /** The exercise the plan names, before any swap; null for lines that aren't an exercise ("Ladders 1 to 5"). */
  baseId: string | null;
  /** The exercise shown, after any swap. */
  exerciseId: string | null;
  /** Set when the line was swapped: what it replaced, and how far the swap reaches. */
  swapped: { from: Exercise; scope: SwapScope } | null;
}

/** The swap in effect for an exercise in a test's plan, or null. */
export function swapFor(swaps: Swaps, testKey: string, fromId: string): { toId: string; scope: SwapScope } | null {
  const own = swaps[testKeyed(testKey, fromId)];
  if (own) return own === fromId ? null : { toId: own, scope: 'test' };
  const all = swaps[fromId];
  return all && all !== fromId ? { toId: all, scope: 'all' } : null;
}

export function planLine(lib: ExerciseLibrary, line: string, testKey: string, swaps: Swaps): PlanLine {
  const m = lib.find(line);
  if (!m) return { text: line, planText: line, baseId: null, exerciseId: null, swapped: null };
  const s = swapFor(swaps, testKey, m.exercise.id);
  if (!s || !lib.get(s.toId)) {
    return { text: line, planText: line, baseId: m.exercise.id, exerciseId: m.exercise.id, swapped: null };
  }
  return {
    text: lib.rewrite(line, s.toId),
    planText: line,
    baseId: m.exercise.id,
    exerciseId: s.toId,
    swapped: { from: m.exercise, scope: s.scope },
  };
}

/**
 * Swap `fromId` for `toId`. Everywhere replaces any test-only swaps of the
 * same exercise, so it really applies everywhere. Choosing the original again
 * removes the swap.
 */
export function setSwap(swaps: Swaps, scope: SwapScope, testKey: string, fromId: string, toId: string): Swaps {
  const next = { ...swaps };
  if (scope === 'all') {
    for (const k of Object.keys(next)) if (k.endsWith(`:${fromId}`)) delete next[k];
    if (toId === fromId) delete next[fromId];
    else next[fromId] = toId;
    return next;
  }
  const key = testKeyed(testKey, fromId);
  // Back to the original here: only needs saying while it's swapped everywhere.
  if (toId === fromId && !next[fromId]) delete next[key];
  else next[key] = toId;
  return next;
}

/** Undo the swap a line shows: its test-only swap if it has one, otherwise the everywhere swap. */
export function clearSwap(swaps: Swaps, testKey: string, fromId: string): Swaps {
  const next = { ...swaps };
  const key = testKeyed(testKey, fromId);
  if (key in next) delete next[key];
  else delete next[fromId];
  return next;
}

/** The other tests whose plans (not "Keep L4") use this exercise, so the member can be asked about swapping them too. */
export function otherTestsUsing(
  lib: ExerciseLibrary,
  v: BenchmarkVersion,
  testKey: string,
  exerciseId: string,
): string[] {
  return v.scoredKeys.filter((k) => {
    if (k === testKey) return false;
    const plans = v.tests[k]?.plans;
    if (!plans) return false;
    return Object.entries(plans).some(
      ([plan, lines]) => plan !== 'Hold Level 3' && lines.some((l) => lib.find(l)?.exercise.id === exerciseId),
    );
  });
}

/** Saved swaps with unknown exercises or bad values dropped (for data written by another app version). */
export function cleanSwaps(lib: ExerciseLibrary, raw: unknown): Swaps {
  if (!raw || typeof raw !== 'object') return {};
  const out: Swaps = {};
  for (const [k, val] of Object.entries(raw as Record<string, unknown>)) {
    const from = k.includes(':') ? k.slice(k.indexOf(':') + 1) : k;
    if (typeof val === 'string' && lib.get(from) && lib.get(val)) out[k] = val;
  }
  return out;
}

export interface SwapSummary {
  from: Exercise;
  to: Exercise;
  /** The test's name for a test-only swap; null for everywhere. */
  testName: string | null;
}

/** A member's swaps for the coach screen, everywhere swaps first, A–Z. Swaps back to the original are left out. */
export function swapSummary(lib: ExerciseLibrary, v: BenchmarkVersion, swaps: Swaps): SwapSummary[] {
  const out: SwapSummary[] = [];
  for (const [k, toId] of Object.entries(swaps)) {
    const colon = k.indexOf(':');
    const testKey = colon >= 0 ? k.slice(0, colon) : null;
    const from = lib.get(colon >= 0 ? k.slice(colon + 1) : k);
    const to = lib.get(toId);
    if (!from || !to || from.id === to.id) continue;
    out.push({ from, to, testName: testKey ? (v.tests[testKey]?.name ?? testKey) : null });
  }
  return out.sort(
    (a, b) => Number(a.testName !== null) - Number(b.testName !== null) || a.from.name.localeCompare(b.from.name),
  );
}
