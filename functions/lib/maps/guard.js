"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkMapsUse = checkMapsUse;
const https_1 = require("firebase-functions/v2/https");
const admin_1 = require("../lib/admin");
const recurrence_1 = require("../shared/recurrence");
/** Far more than anyone needs in a day; it's there to cap the Google Maps bill. */
const DAILY_LIMIT = 200;
/** Google Maps lookups cost money: approved members only, and up to DAILY_LIMIT a day each. */
async function checkMapsUse(uid) {
    if (!uid)
        throw new https_1.HttpsError('unauthenticated', 'Login required');
    const useRef = admin_1.db.doc(`mapsUse/${uid}`);
    await admin_1.db.runTransaction(async (tx) => {
        const [user, use] = await tx.getAll(admin_1.db.doc(`users/${uid}`), useRef);
        if (user.get('status') !== 'approved')
            throw new https_1.HttpsError('permission-denied', 'Approved members only');
        const day = (0, recurrence_1.dateIn)(Date.now());
        const count = use.get('day') === day ? use.get('count') : 0;
        if (count >= DAILY_LIMIT)
            throw new https_1.HttpsError('resource-exhausted', 'Too many map lookups today');
        tx.set(useRef, { day, count: count + 1 });
    });
}
//# sourceMappingURL=guard.js.map