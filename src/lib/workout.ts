// A run's workout in the app: the shared types (one copy, with the Cloud
// Function that reads workouts) plus the edits the review screen makes.
import type { ReadItem, ReadSection, ReadWorkout, Workout } from '../../functions/src/shared/workout';

export * from '../../functions/src/shared/workout';

let n = 0;
/** An id for a section or item made on this phone. Unique enough within one workout. */
export const newWorkoutId = () => `w${Date.now().toString(36)}${(n++).toString(36)}`;

/** The saved workout, as something to edit (nothing to check). */
export function draftFromSaved(w: Workout | null | undefined): ReadWorkout {
  return {
    sections: (w?.sections ?? []).map((s) => ({ ...s, items: s.items.map((i) => ({ ...i, check: null })) })),
  };
}

/** What gets saved: no `check` flags, no empty sections. Null when nothing's left. */
export function toSaved(d: ReadWorkout): Workout | null {
  const sections = d.sections
    .filter((s) => s.items.length > 0)
    .map((s) => ({
      id: s.id,
      title: s.title.trim(),
      note: s.note.trim(),
      items: s.items.map(({ id, name, dose, exerciseId }) => ({ id, name: name.trim(), dose: dose.trim(), exerciseId })),
    }));
  return sections.length ? { sections } : null;
}

/** Same workout once saved? For "unsaved changes" and to skip a no-op save. */
export function sameWorkout(a: ReadWorkout, b: ReadWorkout): boolean {
  return JSON.stringify(toSaved(a)) === JSON.stringify(toSaved(b));
}

const key = (title: string) => title.trim().toLowerCase();

/**
 * Add a second read ("Read more photos or text") to the list: sections with the
 * same title are joined, the rest go at the end.
 */
export function appendRead(d: ReadWorkout, more: ReadWorkout): ReadWorkout {
  const sections = d.sections.map((s) => ({ ...s, items: [...s.items] }));
  for (const m of more.sections) {
    const same = sections.find((s) => key(s.title) === key(m.title));
    if (same) {
      same.items.push(...m.items);
      if (!same.note && m.note) same.note = m.note;
    } else sections.push({ ...m, items: [...m.items] });
  }
  return { sections };
}

export function removeItem(d: ReadWorkout, itemId: string): ReadWorkout {
  return {
    sections: d.sections
      .map((s) => ({ ...s, items: s.items.filter((i) => i.id !== itemId) }))
      // A section emptied by a delete goes too, unless it's the only one.
      .filter((s, _, all) => s.items.length > 0 || all.length === 1),
  };
}

/**
 * Put an item in a section: replaces it where it was (moving it to the end of
 * `sectionId` if that changed), or adds it at the end. With no sections yet,
 * one without a title is made. Saving an item clears its "check this".
 */
export function putItem(d: ReadWorkout, sectionId: string | null, item: ReadItem): ReadWorkout {
  const saved = { ...item, check: null };
  let sections: ReadSection[] = d.sections.map((s) => ({ ...s, items: [...s.items] }));
  if (sections.length === 0) sections = [{ id: newWorkoutId(), title: '', note: '', items: [] }];
  const target = sections.find((s) => s.id === sectionId) ?? sections[sections.length - 1];
  const from = sections.find((s) => s.items.some((i) => i.id === item.id));
  if (from === target) {
    target.items = target.items.map((i) => (i.id === item.id ? saved : i));
  } else {
    if (from) from.items = from.items.filter((i) => i.id !== item.id);
    target.items.push(saved);
  }
  return { sections: sections.filter((s) => s.items.length > 0 || s === target) };
}

/** Counts for the summary line on the review screen. */
export function workoutCounts(d: ReadWorkout) {
  const items = d.sections.flatMap((s) => s.items);
  return {
    total: items.length,
    toCheck: items.filter((i) => i.check).length,
    textOnly: items.filter((i) => !i.exerciseId).length,
  };
}

/** "Main · 3 rounds", "Warm-up", "3 rounds", or "" for a section with neither. */
export function sectionLabel(s: { title: string; note: string }): string {
  return [s.title.trim(), s.note.trim()].filter(Boolean).join(' · ');
}
