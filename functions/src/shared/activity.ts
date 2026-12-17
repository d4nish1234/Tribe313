// No imports: the app uses this too (src/lib/activity.ts).

/**
 * The features counted on the coach's Activity screen, as the field names of
 * each `activity/{date}` doc. Adding one: add it here and to the `keys()`
 * list in firestore.rules' `activity` match.
 */
export const FEATURES = ['training', 'challenge', 'benchmark', 'progress', 'carpool'] as const;
export type Feature = (typeof FEATURES)[number];

/**
 * Days each `activity/{date}` doc is kept. Firestore deletes it by itself
 * (a TTL policy on `expireAt`, in firestore.indexes.json), usually within a
 * day of that time. Changing it: change it here and in firestore.rules'
 * `activity` match too. Docs already written keep their old `expireAt`.
 */
export const KEEP_DAYS = 180;

/** When a day's doc expires, in ms: UTC midnight of `date` plus KEEP_DAYS (matches the rules' `dayStart`). */
export function expiresAt(date: string): number {
  return Date.parse(`${date}T00:00:00Z`) + KEEP_DAYS * 86_400_000;
}
