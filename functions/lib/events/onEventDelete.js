"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.onEventDelete = void 0;
const firestore_1 = require("firebase-functions/v2/firestore");
const admin_1 = require("../lib/admin");
/**
 * A run was deleted: delete its RSVPs and rides with it. Firestore doesn't
 * delete a doc's subcollections, and a ride's pickup can be a home address.
 * Safe to run twice.
 */
exports.onEventDelete = (0, firestore_1.onDocumentDeleted)('events/{eventId}', async (event) => {
    await admin_1.db.recursiveDelete(admin_1.db.doc(`events/${event.params.eventId}`));
});
//# sourceMappingURL=onEventDelete.js.map