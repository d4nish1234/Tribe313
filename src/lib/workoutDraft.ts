import { useSyncExternalStore } from 'react';
import type { ReadWorkout } from './workout';

/**
 * The workout a coach is checking, before Continue saves it. It lives in
 * memory, one per event, so the add screen (which reads photos or text) and
 * the review screen (which edits the list) share it: a second read adds to the
 * list the review screen shows. Nothing here reaches Firestore; closing the
 * app throws an unsaved list away.
 */
const drafts = new Map<string, ReadWorkout>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function getWorkoutDraft(eventId: string): ReadWorkout | null {
  return drafts.get(eventId) ?? null;
}

export function setWorkoutDraft(eventId: string, d: ReadWorkout | null) {
  if (d) drafts.set(eventId, d);
  else drafts.delete(eventId);
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** The event's draft, kept up to date. */
export function useWorkoutDraft(eventId: string): ReadWorkout | null {
  return useSyncExternalStore(subscribe, () => getWorkoutDraft(eventId));
}
