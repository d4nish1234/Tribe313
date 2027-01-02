import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../lib/admin';

export const deactivateUser = onCall<{ uid: string }>(async (req) => {
  if (!req.auth?.token.admin) {
    throw new HttpsError('permission-denied', 'Admins only');
  }
  const targetUid = req.data?.uid;
  if (!targetUid) throw new HttpsError('invalid-argument', 'uid required');

  await db.doc(`users/${targetUid}`).update({
    status: 'evicted',
    updatedAt: FieldValue.serverTimestamp(),
  });
  await db.doc(`userPrivate/${targetUid}`).set({ expoPushToken: null }, { merge: true });
  // Off the leaderboard; their app puts them back if they're reinstated.
  await db.doc(`leaderboard/${targetUid}`).delete();

  return { ok: true as const };
});
