"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.grantIfAllowlisted = grantIfAllowlisted;
const firestore_1 = require("firebase-admin/firestore");
const admin_1 = require("../lib/admin");
const config_1 = require("../lib/config");
/**
 * Makes someone on ADMIN_ALLOWLIST a coach, once they've proved the email is
 * theirs. Until then anyone could sign up with it. Returns whether it did.
 */
async function grantIfAllowlisted(user) {
    if (!user.emailVerified || !user.email || !(0, config_1.adminEmails)().includes(user.email.toLowerCase()))
        return false;
    await admin_1.authAdmin.setCustomUserClaims(user.uid, { admin: true });
    await admin_1.db.doc(`users/${user.uid}`).update({
        status: 'approved',
        isAdmin: true,
        isSeedAdmin: true,
        updatedAt: firestore_1.FieldValue.serverTimestamp(),
    });
    return true;
}
//# sourceMappingURL=seedAdmin.js.map