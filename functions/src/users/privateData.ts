import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../lib/admin';
import { TIME_ZONE } from '../shared/recurrence';
import { splitProfile } from '../shared/privacy';

/** Moves anything private off `users/{uid}` (see shared/privacy.ts). Does nothing when there's nothing to move. */
async function movePrivate(uid: string): Promise<boolean> {
  const pubRef = db.doc(`users/${uid}`);
  const privRef = db.doc(`userPrivate/${uid}`);
  // Both docs as they are now, not the copy a trigger carries: triggers can run late or twice.
  return db.runTransaction(async (tx) => {
    const [pub, priv] = await tx.getAll(pubRef, privRef);
    if (!pub.exists) return false; // the account was deleted
    const { drop, set, move } = splitProfile(pub.data()!, priv.data() ?? {});
    if (Object.keys(move).length) tx.set(privRef, move, { merge: true });
    if (!drop.length && !Object.keys(set).length) return false;
    tx.update(pubRef, { ...set, ...Object.fromEntries(drop.map((f) => [f, FieldValue.delete()])) });
    return true;
  });
}

export const onUserWrite = onDocumentWritten('users/{uid}', async (event) => {
  if (event.data?.after.exists) await movePrivate(event.params.uid);
});

/**
 * Every night, tidy what the triggers can't have seen: profiles from before
 * private details were split off, and the RSVPs and rides (with pickup
 * addresses) of events deleted before onEventDelete existed. Once those are
 * done the profile query finds nothing, and the events list is a read each.
 */
export const tidyPrivateData = onSchedule({ schedule: 'every day 03:30', timeZone: TIME_ZONE }, async () => {
  // Every old profile has an email; ordering by it skips docs without one.
  const old = await db.collection('users').orderBy('email').select().get();
  let moved = 0;
  for (const d of old.docs) if (await movePrivate(d.id)) moved++;

  // listDocuments also lists deleted events that still have something under them.
  const refs = await db.collection('events').listDocuments();
  const events = refs.length ? await db.getAll(...refs, { fieldMask: [] }) : [];
  const gone = events.filter((e) => !e.exists);
  for (const e of gone) await db.recursiveDelete(e.ref);
  console.log(`tidyPrivateData: ${moved} profiles, ${gone.length} deleted events`);
});
