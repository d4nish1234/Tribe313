import { exerciseLibrary } from '../exercises';
import { PLAN_KEYS, type BenchmarkVersion, type Level, type PlanKey, type Session } from '../types';
import { weakestFirst } from './score';
import { planLine, type PlanLine, type Swaps } from './swaps';

export interface WorkoutBlock {
  testKey: string;
  testName: string;
  level: Level | null;
  plan: PlanKey;
  /** The exercises, with the member's swaps applied. */
  lines: PlanLine[];
}

export interface Workout {
  name: string;
  blocks: WorkoutBlock[];
}

export function planForLevel(level: Level | null): PlanKey {
  return PLAN_KEYS[level ?? 0];
}

/** Hold-plan lines are generic ("Keep its main exercise…"), so they only make sense under their own test. */
export const HOLD: PlanKey = 'Hold Level 3';

/**
 * Build the three weekly workouts from the member's latest benchmark.
 * Weakest test first; it gets 3 exercises, the others 2. An exercise already
 * listed earlier in the same workout is skipped (after swaps, so two lines
 * swapped to the same thing don't both show).
 * With no benchmark yet, every test uses the "Reach L1" plan in listed order.
 * Hold-plan lines are never swapped.
 */
export function buildWorkouts(v: BenchmarkVersion, latest: Session | null, swaps: Swaps = {}): Workout[] {
  const lib = exerciseLibrary();
  return v.workouts.map((w) => {
    const ordered = latest && latest.version === v.version ? weakestFirst(latest, w.tests) : w.tests;
    const seen = new Set<string>();
    const blocks: WorkoutBlock[] = [];
    ordered.forEach((key, i) => {
      const t = v.tests[key];
      if (!t?.plans) return;
      const level = latest && latest.version === v.version ? v.levelFor(key, latest) : null;
      const plan = planForLevel(level);
      const want = i === 0 ? 3 : 2;
      const lines: PlanLine[] = [];
      for (const ex of t.plans[plan]) {
        if (lines.length >= want) break;
        const line: PlanLine =
          plan === HOLD
            ? { text: ex, planText: ex, baseId: null, exerciseId: null, swapped: null }
            : planLine(lib, ex, key, swaps);
        const dedupeKey = plan === HOLD ? `${key}:${ex}` : line.text.toLowerCase();
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);
        lines.push(line);
      }
      if (lines.length) blocks.push({ testKey: key, testName: t.name, level, plan, lines });
    });
    return { name: w.name, blocks };
  });
}

/** Which workout a test belongs to, for the "Part of your Leg Day workout" footer. */
export function workoutFor(v: BenchmarkVersion, key: string): string | null {
  return v.workouts.find((w) => w.tests.includes(key))?.name ?? null;
}
