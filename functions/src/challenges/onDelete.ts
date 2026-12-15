import { onDocumentDeleted } from 'firebase-functions/v2/firestore';
import { db } from '../lib/admin';

/**
 * A coach deleted a challenge (a coming one, or one started by mistake):
 * delete everyone's entries with it. Firestore doesn't delete a doc's
 * subcollections, and a coach's phone may go offline halfway, so it's done
 * here. Safe to run twice.
 */
export const onChallengeDelete = onDocumentDeleted('challenges/{id}', async (event) => {
  await db.recursiveDelete(db.collection(`challenges/${event.params.id}/entries`));
});
