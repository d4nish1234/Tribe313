// A run's workout: the exercise list coaches add to an event. Shared by the
// Cloud Function that reads a workout (readWorkout) and the app, which
// re-exports it from src/lib/workout.ts. No imports, so both can use it.

/** Caps on what's read and saved, so one workout can't grow without end. */
export const WORKOUT_LIMITS = {
  sections: 12,
  items: 60,
  title: 40,
  note: 60,
  name: 80,
  dose: 80,
  /** Pasted text, in characters. */
  text: 8000,
  /** Photos or files per read. */
  files: 6,
  /** All files together, base64 characters. Callable requests stop at 10 MB. */
  base64: 8_500_000,
} as const;

/** File types the reader takes. */
export const WORKOUT_FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;

/** One exercise in a saved workout. `exerciseId` set = from the library (has a how-to); null = text only. */
export interface WorkoutItem {
  id: string;
  name: string;
  /** "10 reps", "400 m", "3×30 sec"; may be empty. */
  dose: string;
  exerciseId: string | null;
}

/** "Warm-up", "Main · 3 rounds". A workout without sections has one with an empty title. */
export interface WorkoutSection {
  id: string;
  title: string;
  /** "3 rounds", "AMRAP 20 min"; may be empty. */
  note: string;
  items: WorkoutItem[];
}

/** What's saved on `events/{id}.workout` (plus updatedAt / updatedBy). */
export interface Workout {
  sections: WorkoutSection[];
}

/** An item the reader isn't sure about carries `check`: the line as it was written. */
export interface ReadItem extends WorkoutItem {
  check: string | null;
}

export interface ReadSection extends Omit<WorkoutSection, 'items'> {
  items: ReadItem[];
}

/** What readWorkout returns, and what the review screen edits. */
export interface ReadWorkout {
  sections: ReadSection[];
}

/** The exercise library as the app sends it to the reader. */
export interface LibraryEntry {
  id: string;
  name: string;
  aliases: string[];
}

const str = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';

/**
 * Whatever the model sent, made safe to show: trimmed and capped strings, no
 * empty items or sections, at most the limits. An exerciseId not in the
 * library is dropped (the item becomes text only), and a library match takes
 * the library's name. `makeId` gives each section and item its id.
 */
export function cleanRead(raw: unknown, library: LibraryEntry[], makeId: () => string): ReadWorkout {
  const byId = new Map(library.map((e) => [e.id, e]));
  const rawSections = Array.isArray((raw as { sections?: unknown })?.sections)
    ? ((raw as { sections: unknown[] }).sections as Record<string, unknown>[])
    : [];
  const sections: ReadSection[] = [];
  let count = 0;
  for (const s of rawSections) {
    if (sections.length >= WORKOUT_LIMITS.sections || count >= WORKOUT_LIMITS.items) break;
    const items: ReadItem[] = [];
    for (const it of Array.isArray(s?.items) ? (s.items as Record<string, unknown>[]) : []) {
      if (count >= WORKOUT_LIMITS.items) break;
      const lib = typeof it?.exerciseId === 'string' ? byId.get(it.exerciseId) : undefined;
      const name = lib ? lib.name : str(it?.name, WORKOUT_LIMITS.name);
      if (!name) continue;
      const written = str(it?.written, WORKOUT_LIMITS.name) || name;
      items.push({
        id: makeId(),
        name,
        dose: str(it?.dose, WORKOUT_LIMITS.dose),
        exerciseId: lib ? lib.id : null,
        check: it?.sure === false ? written : null,
      });
      count++;
    }
    if (items.length === 0) continue;
    sections.push({
      id: makeId(),
      title: str(s?.title, WORKOUT_LIMITS.title),
      note: str(s?.note, WORKOUT_LIMITS.note),
      items,
    });
  }
  return { sections };
}
