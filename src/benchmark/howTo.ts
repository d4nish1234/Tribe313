import { exerciseAnimationFor } from './animations';
import { exerciseLibrary } from './exercises';
import { glossaryFor } from './glossary';
import { latestVersion } from './registry';
import type { ExplainContent } from './components/Explain';

const cache = new Map<string, ExplainContent | null>();

/**
 * The "how to" sheet for a library exercise (its explanation and animation),
 * as the Training tab shows it, or null when the app has nothing to explain.
 * Used outside plan text, e.g. a run's workout list. Cached: the library and
 * glossary don't change while the app runs.
 */
export function howToFor(exerciseId: string): ExplainContent | null {
  if (cache.has(exerciseId)) return cache.get(exerciseId)!;
  const found = findHowTo(exerciseId);
  cache.set(exerciseId, found);
  return found;
}

function findHowTo(exerciseId: string): ExplainContent | null {
  const lib = exerciseLibrary();
  const ex = lib.get(exerciseId);
  if (!ex) return null;
  const entry = glossaryFor(latestVersion()).find((g) => {
    const m = lib.find(g.term);
    return m?.exercise.id === ex.id && m.start === 0 && m.end === g.term.length;
  });
  const animation = exerciseAnimationFor(ex.id)?.loop ?? entry?.animation ?? null;
  if (!entry && !animation) return null;
  return {
    title: ex.name,
    text: entry?.explanation,
    photos: entry?.photos ?? null,
    animation,
  };
}

/** The still frame for an exercise's thumbnail, or null. */
export function exerciseThumb(exerciseId: string): number | null {
  return exerciseAnimationFor(exerciseId)?.still ?? null;
}
