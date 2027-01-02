"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.onUserCreate = void 0;
const v1_1 = require("firebase-functions/v1");
const firestore_1 = require("firebase-admin/firestore");
const admin_1 = require("../lib/admin");
const privacy_1 = require("../shared/privacy");
const seedAdmin_1 = require("./seedAdmin");
exports.onUserCreate = v1_1.auth.user().onCreate(async (user) => {
    const email = (user.email ?? '').toLowerCase();
    const ref = admin_1.db.doc(`users/${user.uid}`);
    const existing = await ref.get();
    const display = user.displayName ?? '';
    const [firstGuess, ...rest] = display.split(' ');
    const seed = {
        firstName: existing.data()?.firstName ?? firstGuess ?? '',
        lastName: existing.data()?.lastName ?? rest.join(' ') ?? '',
        status: 'pending',
        isAdmin: false,
        isSeedAdmin: false,
        ...((0, privacy_1.isDemoEmail)(email) ? { isDemo: true } : {}),
        shareLocation: false,
        notificationsEnabled: true,
        badges: [],
        attendedEventIds: [],
        missedEventCount: 0,
        createdAt: firestore_1.FieldValue.serverTimestamp(),
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    };
    const batch = admin_1.db.batch();
    batch.set(ref, seed, { merge: true });
    batch.set(admin_1.db.doc(`userPrivate/${user.uid}`), { email }, { merge: true });
    await batch.commit();
    // Email sign-ups aren't verified yet: onUserStatusChange does this once they are.
    await (0, seedAdmin_1.grantIfAllowlisted)(user);
});
//# sourceMappingURL=onUserCreate.js.map