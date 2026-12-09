import type { PickFilter, PickItem } from '@/src/lib/picker';
import { PATTERN_LABELS, REGION_LABELS, exerciseLibrary, type Exercise } from './exercises';

/** "All" and a chip per body area, for choosing from the exercise library. */
export const REGION_FILTERS: PickFilter[] = [
  { id: '', label: 'All' },
  ...(Object.entries(REGION_LABELS) as [string, string][]).map(([id, label]) => ({ id, label })),
];

/** "Push · triceps, chest", plus "Also called triceps push-ups" when it has a better-known name. */
export function exerciseSubtitle(e: Exercise): string {
  const main = `${PATTERN_LABELS[e.pattern]} · ${e.primary.join(', ')}`;
  return e.alsoCalled ? `${main}\nAlso called ${e.alsoCalled}` : main;
}

/**
 * The library as picker rows (ids are exercise ids), searchable by other names
 * and tagged with their body area. `first` puts those exercises at the top,
 * in that order, tagged 'similar' too.
 */
export function exercisePickItems(first: Exercise[] = []): PickItem[] {
  const top = new Set(first.map((e) => e.id));
  const rest = exerciseLibrary()
    .all()
    .filter((e) => !top.has(e.id));
  return [...first, ...rest].map((e) => ({
    id: e.id,
    title: e.name,
    subtitle: exerciseSubtitle(e),
    keywords: e.aliases.join(' '),
    tags: top.has(e.id) ? [e.region, 'similar'] : [e.region],
  }));
}
