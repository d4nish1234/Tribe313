"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendPushes = sendPushes;
exports.targetsForAllApproved = targetsForAllApproved;
exports.targetsForChallenge = targetsForChallenge;
exports.targetsForAdmins = targetsForAdmins;
exports.targetForUser = targetForUser;
const expo_server_sdk_1 = require("expo-server-sdk");
const admin_1 = require("./lib/admin");
const expo = new expo_server_sdk_1.Expo();
async function sendPushes(targets, payload) {
    // One push per phone, even if its token is on two accounts. `targets` is
    // replaced so its order matches the tickets for the cleanup below.
    const seen = new Set();
    targets = targets.filter((t) => {
        if (!expo_server_sdk_1.Expo.isExpoPushToken(t.token) || seen.has(t.token))
            return false;
        seen.add(t.token);
        return true;
    });
    const messages = targets.map((t) => ({
        to: t.token,
        sound: 'default',
        title: payload.title,
        body: payload.body,
        data: payload.data ?? {},
    }));
    const chunks = expo.chunkPushNotifications(messages);
    const tickets = [];
    for (const chunk of chunks) {
        try {
            const t = await expo.sendPushNotificationsAsync(chunk);
            tickets.push(...t);
        }
        catch (e) {
            console.error('expo push error', e);
        }
    }
    // best-effort cleanup of DeviceNotRegistered tokens
    await Promise.all(tickets.map(async (ticket, i) => {
        if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
            const uid = targets[i]?.uid;
            if (uid) {
                await admin_1.db.doc(`users/${uid}`).update({ expoPushToken: null }).catch(() => undefined);
            }
        }
    }));
}
async function targetsForAllApproved(excludeUid) {
    const snap = await admin_1.db
        .collection('users')
        .where('status', '==', 'approved')
        .where('notificationsEnabled', '==', true)
        .get();
    const out = [];
    for (const d of snap.docs) {
        const data = d.data();
        if (d.id === excludeUid)
            continue;
        if (data.expoPushToken)
            out.push({ token: data.expoPushToken, uid: d.id });
    }
    return out;
}
/** Approved members with notifications on and the Challenge switch on (coaches always). */
async function targetsForChallenge() {
    // Until `CHALLENGES` in config/app is "everyone" (src/lib/appConfig.ts),
    // challenges are coaches-only, so only coaches get the push.
    const config = await admin_1.db.doc('config/app').get();
    const released = config.get('CHALLENGES') === 'everyone';
    const snap = await admin_1.db
        .collection('users')
        .where('status', '==', 'approved')
        .where('notificationsEnabled', '==', true)
        .get();
    const out = [];
    for (const d of snap.docs) {
        const data = d.data();
        if (!data.isAdmin && (!released || data.access?.challenge === false))
            continue;
        if (data.expoPushToken)
            out.push({ token: data.expoPushToken, uid: d.id });
    }
    return out;
}
async function targetsForAdmins(excludeUid) {
    const snap = await admin_1.db.collection('users').where('isAdmin', '==', true).get();
    const out = [];
    for (const d of snap.docs) {
        if (d.id === excludeUid)
            continue;
        const data = d.data();
        if (data.notificationsEnabled === false)
            continue;
        if (data.expoPushToken)
            out.push({ token: data.expoPushToken, uid: d.id });
    }
    return out;
}
async function targetForUser(uid) {
    const d = await admin_1.db.doc(`users/${uid}`).get();
    const data = d.data();
    if (!data?.expoPushToken)
        return [];
    if (data.notificationsEnabled === false)
        return [];
    return [{ token: data.expoPushToken, uid }];
}
//# sourceMappingURL=push.js.map