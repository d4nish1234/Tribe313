import { onDocumentDeleted } from 'firebase-functions/v2/firestore';
import { db } from '../lib/admin';

/**
 * A run was deleted: delete its RSVPs and rides with it. Firestore doesn't
 * delete a doc's subcollections, and a ride's pickup can be a home address.
 * Safe to run twice.
 */
export const onEventDelete = onDocumentDeleted('events/{eventId}', async (event) => {
  await db.recursiveDelete(db.doc(`events/${event.params.eventId}`));
});
