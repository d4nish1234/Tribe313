"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tidyPrivateData = exports.onUserWrite = void 0;
const firestore_1 = require("firebase-functions/v2/firestore");
const scheduler_1 = require("firebase-functions/v2/scheduler");
const firestore_2 = require("firebase-admin/firestore");
const admin_1 = require("../lib/admin");
const recurrence_1 = require("../shared/recurrence");
const privacy_1 = require("../shared/privacy");
/** Moves anything private off `users/{uid}` (see shared/privacy.ts). Does nothing when there's nothing to move. */
async function movePrivate(uid) {
    const pubRef = admin_1.db.doc(`users/${uid}`);
    const privRef = admin_1.db.doc(`userPrivate/${uid}`);
    // Both docs as they are now, not the copy a trigger carries: triggers can run late or twice.
    return admin_1.db.runTransaction(async (tx) => {
        const [pub, priv] = await tx.getAll(pubRef, privRef);
        if (!pub.exists)
            return false; // the account was deleted
        const { drop, set, move } = (0, privacy_1.splitProfile)(pub.data(), priv.data() ?? {});
        if (Object.keys(move).length)
            tx.set(privRef, move, { merge: true });
        if (!drop.length && !Object.keys(set).length)
            return false;
        tx.update(pubRef, { ...set, ...Object.fromEntries(drop.map((f) => [f, firestore_2.FieldValue.delete()])) });
        return true;
    });
}
exports.onUserWrite = (0, firestore_1.onDocumentWritten)('users/{uid}', async (event) => {
    if (event.data?.after.exists)
        await movePrivate(event.params.uid);
});
/**
 * Every night, tidy what the triggers can't have seen: profiles from before
 * private details were split off, and the RSVPs and rides (with pickup
 * addresses) of events deleted before onEventDelete existed. Once those are
 * done the profile query finds nothing, and the events list is a read each.
 */
exports.tidyPrivateData = (0, scheduler_1.onSchedule)({ schedule: 'every day 03:30', timeZone: recurrence_1.TIME_ZONE }, async () => {
    // Every old profile has an email; ordering by it skips docs without one.
    const old = await admin_1.db.collection('users').orderBy('email').select().get();
    let moved = 0;
    for (const d of old.docs)
        if (await movePrivate(d.id))
            moved++;
    // listDocuments also lists deleted events that still have something under them.
    const refs = await admin_1.db.collection('events').listDocuments();
    const events = refs.length ? await admin_1.db.getAll(...refs, { fieldMask: [] }) : [];
    const gone = events.filter((e) => !e.exists);
    for (const e of gone)
        await admin_1.db.recursiveDelete(e.ref);
    console.log(`tidyPrivateData: ${moved} profiles, ${gone.length} deleted events`);
});
//# sourceMappingURL=privateData.js.map