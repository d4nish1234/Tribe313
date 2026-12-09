/**
 * The exercise library: every exercise the app knows, tagged so the app can
 * find replacements and filter lists. The rest of the app only talks to it
 * through `ExerciseLibrary` (get one from `exerciseLibrary()` in ./index.ts),
 * so a later version can add tags (equipment, …) or change how matching works
 * without the screens changing.
 *
 * Ids are forever: swaps saved on a member's profile store them, so an id is
 * never renamed or reused for a different exercise.
 */

/** Body area, for the filter chips. */
export type Region = 'upper' | 'lower' | 'core' | 'full' | 'cardio';

/** The kind of movement. A replacement with the same pattern ranks highest. */
export type Pattern =
  | 'squat'
  | 'hinge'
  | 'lunge'
  | 'push'
  | 'pull'
  | 'carry'
  | 'jump'
  | 'core'
  | 'cardio'
  | 'mobility';

export type Muscle =
  | 'chest'
  | 'shoulders'
  | 'triceps'
  | 'biceps'
  | 'lats'
  | 'upper back'
  | 'lower back'
  | 'grip'
  | 'abs'
  | 'obliques'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'adductors'
  | 'calves'
  | 'hips'
  | 'ankles'
  | 'heart and lungs';

/** What a set counts: reps ("3×8"), time ("3×30 sec") or distance ("4×50 ft"). */
export type Measure = 'reps' | 'time' | 'distance';

export interface Exercise {
  id: string;
  /** As written in the plans: "Goblet squat". */
  name: string;
  /**
   * Other names people know it by ("wide squats" for sumo squats). Search
   * matches them, and so does reading plan lines, so they must not be a
   * different exercise's name.
   */
  aliases: string[];
  /**
   * The other name shown under it in lists ("Also called triceps push-ups"),
   * for exercises people know better by another name. One of `aliases`.
   */
  alsoCalled?: string;
  region: Region;
  pattern: Pattern;
  /** The muscles it mainly works. Replacements must share one of these. */
  primary: Muscle[];
  secondary: Muscle[];
  measure: Measure;
  /** Sets and reps to use when it replaces an exercise measured differently: "3×10". */
  dose: string;
  /**
   * A plain-English explanation, for exercises the benchmark glossary doesn't
   * explain yet (the ones added for swapping).
   */
  explanation?: string;
}

/** Where a plan line names an exercise. */
export interface LineMatch {
  exercise: Exercise;
  /** The matched text's position in the line. */
  start: number;
  end: number;
}

export interface ExerciseFilter {
  region?: Region;
  pattern?: Pattern;
}

export interface ExerciseLibrary {
  version: number;
  /** Every exercise, A–Z. */
  all(): Exercise[];
  get(id: string): Exercise | null;
  /** The exercise a plan line names ("Heavy trap bar deadlift 5×3"), or null for a line that isn't one ("Ladders 1 to 5"). */
  find(line: string): LineMatch | null;
  /** Good replacements for an exercise, best first. Never includes the exercise itself. */
  similar(id: string, limit?: number): Exercise[];
  filter(f: ExerciseFilter): Exercise[];
  /**
   * The line with its exercise replaced. Same measure: only the name changes
   * ("Kettlebell deadlift 4×5 at 85%"). Different measure: the replacement's own
   * dose ("Bulgarian split squat 3×8 each leg"). Unchanged when the line has no exercise.
   */
  rewrite(line: string, toId: string): string;
}
