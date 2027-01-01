"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.challengeNudge = exports.challengeReminder = exports.challengeStart = void 0;
const scheduler_1 = require("firebase-functions/v2/scheduler");
const firestore_1 = require("firebase-admin/firestore");
const admin_1 = require("../lib/admin");
const push_1 = require("../push");
const recurrence_1 = require("../shared/recurrence");
const challenge_1 = require("../shared/challenge");
/** Days before a challenge ends that coaches are reminded if nothing comes next. */
const REMIND_DAYS_BEFORE_END = 10;
/** "600 push-ups and 800 squats" */
function what(exercises) {
    const list = Array.isArray(exercises) ? exercises : [];
    const parts = list.map((x) => `${Number(x?.goal).toLocaleString('en-CA')} ${String(x?.name ?? '').toLowerCase()}`);
    return parts.length <= 1 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
/**
 * 8 am every day: when a challenge starts today, "New challenge" to everyone
 * with notifications and the Challenge switch on. No challenge, no push.
 * `startPushSentAt`, claimed in a transaction, stops a second run (Cloud
 * Scheduler can deliver a job twice) from sending it again.
 */
exports.challengeStart = (0, scheduler_1.onSchedule)({ schedule: '0 8 * * *', timeZone: recurrence_1.TIME_ZONE }, async () => {
    const today = (0, recurrence_1.dateIn)(Date.now());
    const found = await admin_1.db.collection('challenges').where('start', '==', today).limit(1).get();
    if (found.empty)
        return;
    const ref = found.docs[0].ref;
    const data = await admin_1.db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists || snap.get('startPushSentAt'))
            return null;
        tx.update(ref, { startPushSentAt: firestore_1.FieldValue.serverTimestamp() });
        return snap.data();
    });
    if (!data)
        return;
    await (0, push_1.sendPushes)(await (0, push_1.targetsForChallenge)(), {
        title: data.name ? `New challenge: ${data.name}` : 'New challenge',
        body: `${what(data.exercises)}, ${(0, challenge_1.rangeLabel)(data.start, data.end)}. It starts easy and builds up.`,
        data: { type: 'challenge', id: ref.id },
    });
});
/**
 * 9 am every day: 10 days before a challenge ends, if nothing is set up to
 * start after it, remind the coaches. `endReminderSentAt` stops a repeat.
 */
exports.challengeReminder = (0, scheduler_1.onSchedule)({ schedule: '0 9 * * *', timeZone: recurrence_1.TIME_ZONE }, async () => {
    const today = (0, recurrence_1.dateIn)(Date.now());
    const ending = await admin_1.db.collection('challenges').where('end', '==', (0, challenge_1.addDays)(today, REMIND_DAYS_BEFORE_END)).limit(1).get();
    if (ending.empty)
        return;
    const current = ending.docs[0];
    const after = await admin_1.db.collection('challenges').where('start', '>', current.get('end')).limit(1).get();
    if (!after.empty)
        return;
    const claimed = await admin_1.db.runTransaction(async (tx) => {
        const snap = await tx.get(current.ref);
        if (!snap.exists || snap.get('endReminderSentAt'))
            return false;
        tx.update(current.ref, { endReminderSentAt: firestore_1.FieldValue.serverTimestamp() });
        return true;
    });
    if (!claimed)
        return;
    await (0, push_1.sendPushes)(await (0, push_1.targetsForAdmins)(), {
        title: 'No challenge set up next',
        body: `The current one ends on ${(0, challenge_1.shortDate)(current.get('end'))}. Set up the next one: ☰ › Challenges.`,
        data: { type: 'challengeSetup' },
    });
});
/**
 * 7 pm every day while a challenge is on: a nudge to each member who hasn't
 * logged anything today, with today's plan. Who gets one and what it says is
 * `nudgeFor` (shared/challenge.ts): never on rest days, and less often for
 * anyone who's gone quiet. `nudgeSentOn`, claimed in a transaction, stops a
 * second run on the same day from sending them again.
 */
exports.challengeNudge = (0, scheduler_1.onSchedule)({ schedule: '0 19 * * *', timeZone: recurrence_1.TIME_ZONE }, async () => {
    const today = (0, recurrence_1.dateIn)(Date.now());
    const found = await admin_1.db.collection('challenges').where('end', '>=', today).get();
    const current = found.docs.find((d) => d.get('start') <= today);
    if (!current)
        return;
    const data = await admin_1.db.runTransaction(async (tx) => {
        const snap = await tx.get(current.ref);
        if (!snap.exists || snap.get('nudgeSentOn') === today)
            return null;
        tx.update(current.ref, { nudgeSentOn: today });
        return snap.data();
    });
    if (!data)
        return;
    const challenge = {
        name: String(data.name ?? ''),
        start: String(data.start),
        end: String(data.end),
        exercises: (Array.isArray(data.exercises) ? data.exercises : []).map((x) => ({
            name: String(x?.name ?? ''),
            targets: Array.isArray(x?.targets) ? x.targets.map(Number) : [],
        })),
    };
    const [targets, entries] = await Promise.all([(0, push_1.targetsForChallenge)(), current.ref.collection('entries').get()]);
    const daysByUid = new Map(entries.docs.map((d) => [d.id, d.get('days')]));
    // Same words go out together, so group by message.
    const groups = new Map();
    const phones = new Set();
    for (const t of targets) {
        // One nudge per phone, even if its token is on two accounts. A phone only
        // counts once one of its accounts gets a nudge, so an account that's gone
        // quiet doesn't stop the other one's.
        if (phones.has(t.token))
            continue;
        const msg = (0, challenge_1.nudgeFor)(challenge, daysByUid.get(t.uid), today);
        if (!msg)
            continue;
        phones.add(t.token);
        const key = `${msg.title}\n${msg.body}`;
        const g = groups.get(key) ?? { ...msg, targets: [] };
        g.targets.push(t);
        groups.set(key, g);
    }
    for (const g of groups.values()) {
        await (0, push_1.sendPushes)(g.targets, { title: g.title, body: g.body, data: { type: 'challenge', id: current.id } });
    }
});
//# sourceMappingURL=schedule.js.map