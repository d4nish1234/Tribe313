import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { db } from '../lib/admin';

/**
 * A phone's push token belongs to the account that last saved it. Signing in
 * with another account on the same phone saves the same token there
 * (usePushRegistration), so it's cleared from every other account; otherwise
 * that phone gets each push once per account, with different words.
 */
export const claimPushToken = onDocumentWritten('userPrivate/{uid}', async (event) => {
  const before = event.data?.before.get('expoPushToken');
  const token = event.data?.after.get('expoPushToken');
  if (typeof token !== 'string' || !token || token === before) return;
  const others = await db.collection('userPrivate').where('expoPushToken', '==', token).get();
  await Promise.all(
    others.docs.filter((d) => d.id !== event.params.uid).map((d) => d.ref.update({ expoPushToken: null })),
  );
});
