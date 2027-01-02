import { deleteField, doc, serverTimestamp, writeBatch, type FieldValue } from 'firebase/firestore';
import { db } from './config';
import type { AppUser } from '../types';

export type PrivatePatch = {
  phone?: string | null;
  address?: string | null;
  addressGeo?: { lat: number; lng: number } | null;
  expoPushToken?: string | null;
};

/**
 * Saves private details to `userPrivate/{uid}` (only the member and coaches
 * can read it), with any changes to their `users` doc in the same write.
 *
 * It also takes those fields off `users`, where older versions of the app kept
 * them. Otherwise the server would see the old value there and move it over
 * the new one (functions/src/shared/privacy.ts). `addressGeo` is the exception:
 * it's on `users` while it's shared, so the caller says so in `pub`.
 */
export async function savePrivate(
  uid: string,
  patch: PrivatePatch,
  pub: Partial<Record<keyof AppUser, unknown>> = {},
): Promise<void> {
  const clear: Record<string, FieldValue> = {};
  for (const key of ['phone', 'address', 'expoPushToken'] as const) if (key in patch) clear[key] = deleteField();
  const batch = writeBatch(db);
  batch.set(doc(db, 'userPrivate', uid), { ...patch, updatedAt: serverTimestamp() }, { merge: true });
  batch.update(doc(db, 'users', uid), { ...clear, ...pub, updatedAt: serverTimestamp() });
  await batch.commit();
}
