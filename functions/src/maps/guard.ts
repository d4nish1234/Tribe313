import { HttpsError } from 'firebase-functions/v2/https';
import { db } from '../lib/admin';
import { dateIn } from '../shared/recurrence';

/** Far more than anyone needs in a day; it's there to cap the Google Maps bill. */
const DAILY_LIMIT = 200;

/** Google Maps lookups cost money: approved members only, and up to DAILY_LIMIT a day each. */
export async function checkMapsUse(uid: string | undefined): Promise<void> {
  if (!uid) throw new HttpsError('unauthenticated', 'Login required');
  const useRef = db.doc(`mapsUse/${uid}`);
  await db.runTransaction(async (tx) => {
    const [user, use] = await tx.getAll(db.doc(`users/${uid}`), useRef);
    if (user.get('status') !== 'approved') throw new HttpsError('permission-denied', 'Approved members only');
    const day = dateIn(Date.now());
    const count = use.get('day') === day ? (use.get('count') as number) : 0;
    if (count >= DAILY_LIMIT) throw new HttpsError('resource-exhausted', 'Too many map lookups today');
    tx.set(useRef, { day, count: count + 1 });
  });
}
