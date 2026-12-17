import { Timestamp, collection, doc, documentId, getDocs, query, setDoc, where } from 'firebase/firestore';
import { db } from '../firebase/config';
import { expiresAt, toActivityDay, type ActivityDay, type Feature } from '../lib/activity';

/*
 * Where activity is kept: the only file that knows it's Firestore
 * (`activity/{date}`, see src/lib/activity.ts). Moving to another analytics
 * service means replacing these two functions; screens only use
 * `markSeen`/`useMarkSeen` (track.ts) and `loadActivity`.
 */

/** Adds `uid` to `feature` on `date`. Merges, so other members' marks stay. */
export async function recordUse(uid: string, date: string, feature: Feature): Promise<void> {
  await setDoc(
    doc(db, 'activity', date),
    { [feature]: { [uid]: true }, expireAt: Timestamp.fromMillis(expiresAt(date)) },
    { merge: true },
  );
}

/** Every day from `from` to `to` (Toronto dates, both included) that has activity. Coaches only. */
export async function loadActivity(from: string, to: string): Promise<ActivityDay[]> {
  const snap = await getDocs(
    query(collection(db, 'activity'), where(documentId(), '>=', from), where(documentId(), '<=', to)),
  );
  return snap.docs.map((d) => toActivityDay(d.id, d.data()));
}
