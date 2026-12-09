import type { Exercise, ExerciseFilter, ExerciseLibrary, LineMatch } from './types';

/**
 * Words that can sit in front of an exercise's name in a plan line without
 * being part of it: "Heavy trap bar deadlift", "Weighted pull-ups".
 */
const MODIFIERS = ['heavy', 'light', 'weighted', 'slow'];

/** Names that keep their capital letter after a modifier ("Heavy Romanian deadlift"). */
const PROPER = /^(Romanian|Bulgarian|Cossack|Spanish|Farmer|Superman)\b/;

const isWordChar = (c: string | undefined) => !!c && /[A-Za-z0-9]/.test(c);

interface Phrase {
  lower: string;
  exercise: Exercise;
}

/**
 * Builds a library from a catalogue. Version 1's rules:
 * - A plan line names an exercise only at its start, after optional modifiers
 *   ("Heavy", "Weighted", …), so "One max plank a week" isn't a plank line.
 *   The longest name or alias wins.
 * - Similar exercises share a main muscle with the original. Same pattern
 *   counts most, then shared muscles, then the same measure.
 */
export function createLibrary(version: number, catalogue: Exercise[]): ExerciseLibrary {
  const byId = new Map(catalogue.map((e) => [e.id, e]));
  const sorted = [...catalogue].sort((a, b) => a.name.localeCompare(b.name));
  const phrases: Phrase[] = catalogue
    .flatMap((e) => [e.name, ...e.aliases].map((p) => ({ lower: p.toLowerCase(), exercise: e })))
    .sort((a, b) => b.lower.length - a.lower.length);

  function find(line: string): LineMatch | null {
    const lower = line.toLowerCase();
    let i = 0;
    // Skip leading modifiers.
    for (;;) {
      const mod = MODIFIERS.find((m) => lower.startsWith(`${m} `, i));
      if (!mod) break;
      i += mod.length + 1;
    }
    for (const p of phrases) {
      if (lower.startsWith(p.lower, i) && !isWordChar(line[i + p.lower.length])) {
        return { exercise: p.exercise, start: i, end: i + p.lower.length };
      }
    }
    return null;
  }

  function score(base: Exercise, e: Exercise): number {
    const shared = (a: string[], b: string[]) => a.filter((m) => b.includes(m)).length;
    const mainShared = shared(base.primary, e.primary);
    if (mainShared === 0) return 0;
    const baseAll = [...base.primary, ...base.secondary];
    const eAll = [...e.primary, ...e.secondary];
    return (
      (e.pattern === base.pattern ? 6 : 0) +
      mainShared * 2 +
      (shared(baseAll, eAll) - mainShared) +
      (e.measure === base.measure ? 1 : 0)
    );
  }

  function similar(id: string, limit = 10): Exercise[] {
    const base = byId.get(id);
    if (!base) return [];
    return sorted
      .filter((e) => e.id !== id)
      .map((e) => ({ e, s: score(base, e) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s) // stable: ties stay A–Z
      .slice(0, limit)
      .map((x) => x.e);
  }

  function rewrite(line: string, toId: string): string {
    const m = find(line);
    const to = byId.get(toId);
    if (!m || !to || m.exercise.id === toId) return line;
    if (to.measure !== m.exercise.measure) return `${to.name} ${to.dose}`;
    const name = m.start > 0 && !PROPER.test(to.name) ? to.name[0].toLowerCase() + to.name.slice(1) : to.name;
    return line.slice(0, m.start) + name + line.slice(m.end);
  }

  return {
    version,
    all: () => sorted,
    get: (id) => byId.get(id) ?? null,
    find,
    similar,
    filter: (f: ExerciseFilter) =>
      sorted.filter((e) => (!f.region || e.region === f.region) && (!f.pattern || e.pattern === f.pattern)),
    rewrite,
  };
}
