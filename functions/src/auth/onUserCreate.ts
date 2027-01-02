import { auth as authTrigger } from 'firebase-functions/v1';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../lib/admin';
import { isDemoEmail } from '../shared/privacy';
import { grantIfAllowlisted } from './seedAdmin';

export const onUserCreate = authTrigger.user().onCreate(async (user) => {
  const email = (user.email ?? '').toLowerCase();
  const ref = db.doc(`users/${user.uid}`);
  const existing = await ref.get();
  const display = user.displayName ?? '';
  const [firstGuess, ...rest] = display.split(' ');

  const seed = {
    firstName: existing.data()?.firstName ?? firstGuess ?? '',
    lastName: existing.data()?.lastName ?? rest.join(' ') ?? '',
    status: 'pending',
    isAdmin: false,
    isSeedAdmin: false,
    ...(isDemoEmail(email) ? { isDemo: true } : {}),
    shareLocation: false,
    notificationsEnabled: true,
    badges: [],
    attendedEventIds: [],
    missedEventCount: 0,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };

  const batch = db.batch();
  batch.set(ref, seed, { merge: true });
  batch.set(db.doc(`userPrivate/${user.uid}`), { email }, { merge: true });
  await batch.commit();
  // Email sign-ups aren't verified yet: onUserStatusChange does this once they are.
  await grantIfAllowlisted(user);
});
