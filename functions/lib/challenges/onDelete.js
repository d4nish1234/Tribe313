"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.onChallengeDelete = void 0;
const firestore_1 = require("firebase-functions/v2/firestore");
const admin_1 = require("../lib/admin");
/**
 * A coach deleted a challenge (a coming one, or one started by mistake):
 * delete everyone's entries with it. Firestore doesn't delete a doc's
 * subcollections, and a coach's phone may go offline halfway, so it's done
 * here. Safe to run twice.
 */
exports.onChallengeDelete = (0, firestore_1.onDocumentDeleted)('challenges/{id}', async (event) => {
    await admin_1.db.recursiveDelete(admin_1.db.collection(`challenges/${event.params.id}/entries`));
});
//# sourceMappingURL=onDelete.js.map