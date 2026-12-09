import { exerciseAnimationFor } from './animations';
import { exerciseLibrary } from './exercises';
import type { BenchmarkVersion, GlossaryEntry } from './types';

const cache = new WeakMap<BenchmarkVersion, GlossaryEntry[]>();

/**
 * The glossary for plan text: the version's own, with each exercise's
 * animation added where the library has one, plus the library's exercises
 * the version doesn't explain (the ones added for swapping), so a swapped-in
 * exercise can be tapped too. The same array for the same version, so
 * `tokenize` can cache its matchers.
 */
export function glossaryFor(v: BenchmarkVersion): GlossaryEntry[] {
  let g = cache.get(v);
  if (g) return g;
  const lib = exerciseLibrary();
  const explained = new Set<string>();
  const own = v.glossary.map((entry) => {
    const ex = lib.find(entry.term);
    // Only a whole-term match is that exercise ("Weighted" isn't).
    if (!ex || ex.end !== entry.term.length) return entry;
    explained.add(ex.exercise.id);
    const anim = exerciseAnimationFor(ex.exercise.id);
    return anim ? { ...entry, animation: anim.loop } : entry;
  });
  const extra = lib
    .all()
    .filter((e) => e.explanation && !explained.has(e.id))
    .map((e) => ({
      term: e.name,
      matches: [e.name],
      explanation: e.explanation!,
      photos: null,
      animation: exerciseAnimationFor(e.id)?.loop ?? null,
    }));
  g = [...own, ...extra];
  cache.set(v, g);
  return g;
}
