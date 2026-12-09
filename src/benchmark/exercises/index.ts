import { createLibrary } from './library';
import { CATALOGUE as V1 } from './v1/catalogue';
import type { ExerciseLibrary } from './types';

export type { Exercise, ExerciseFilter, ExerciseLibrary, LineMatch, Measure, Muscle, Pattern, Region } from './types';

/**
 * Every exercise library version. A new version (new tags, equipment, other
 * matching rules) goes in `v2/` and becomes LATEST; the screens only use the
 * `ExerciseLibrary` interface, so they don't change. Ids carry over between
 * versions, so saved swaps keep working.
 */
const LIBRARIES: Record<number, ExerciseLibrary> = {
  1: createLibrary(1, V1),
};

const LATEST = 1;

/** The library the app uses. */
export function exerciseLibrary(): ExerciseLibrary {
  return LIBRARIES[LATEST];
}

/** Words for the filter chips and the muscle list under each exercise. */
export const REGION_LABELS = {
  upper: 'Upper body',
  lower: 'Lower body',
  core: 'Core',
  full: 'Full body',
  cardio: 'Cardio',
} as const;

export const PATTERN_LABELS = {
  squat: 'Squat',
  hinge: 'Hinge',
  lunge: 'Lunge',
  push: 'Push',
  pull: 'Pull',
  carry: 'Carry',
  jump: 'Jump',
  core: 'Core',
  cardio: 'Cardio',
  mobility: 'Mobility',
} as const;

