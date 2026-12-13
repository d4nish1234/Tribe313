import { onSchedule } from 'firebase-functions/v2/scheduler';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../lib/admin';
import { sendPushes, targetsForAdmins, targetsForChallenge } from '../push';
import { TIME_ZONE, dateIn } from '../shared/recurrence';
import { addDays, rangeLabel, shortDate } from '../shared/challenge';

/** Days before a challenge ends that coaches are reminded if nothing comes next. */
const REMIND_DAYS_BEFORE_END = 10;

/** "600 push-ups and 800 squats" */
function what(exercises: unknown): string {
  const list = Array.isArray(exercises) ? exercises : [];
  const parts = list.map((x: any) => `${Number(x?.goal).toLocaleString('en-CA')} ${String(x?.name ?? '').toLowerCase()}`);
  return parts.length <= 1 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/**
 * 8 am every day: when a challenge starts today, "New challenge" to everyone
 * with notifications and the Challenge switch on. No challenge, no push.
 * `startPushSentAt`, claimed in a transaction, stops a second run (Cloud
 * Scheduler can deliver a job twice) from sending it again.
 */
export const challengeStart = onSchedule({ schedule: '0 8 * * *', timeZone: TIME_ZONE }, async () => {
  const today = dateIn(Date.now());
  const found = await db.collection('challenges').where('start', '==', today).limit(1).get();
  if (found.empty) return;
  const ref = found.docs[0].ref;
  const data = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.get('startPushSentAt')) return null;
    tx.update(ref, { startPushSentAt: FieldValue.serverTimestamp() });
    return snap.data()!;
  });
  if (!data) return;
  await sendPushes(await targetsForChallenge(), {
    title: data.name ? `New challenge: ${data.name}` : 'New challenge',
    body: `${what(data.exercises)}, ${rangeLabel(data.start, data.end)}. It starts easy and builds up.`,
    data: { type: 'challenge', id: ref.id },
  });
});

/**
 * 9 am every day: 10 days before a challenge ends, if nothing is set up to
 * start after it, remind the coaches. `endReminderSentAt` stops a repeat.
 */
export const challengeReminder = onSchedule({ schedule: '0 9 * * *', timeZone: TIME_ZONE }, async () => {
  const today = dateIn(Date.now());
  const ending = await db.collection('challenges').where('end', '==', addDays(today, REMIND_DAYS_BEFORE_END)).limit(1).get();
  if (ending.empty) return;
  const current = ending.docs[0];
  const after = await db.collection('challenges').where('start', '>', current.get('end')).limit(1).get();
  if (!after.empty) return;
  const claimed = await db.runTransaction(async (tx) => {
    const snap = await tx.get(current.ref);
    if (!snap.exists || snap.get('endReminderSentAt')) return false;
    tx.update(current.ref, { endReminderSentAt: FieldValue.serverTimestamp() });
    return true;
  });
  if (!claimed) return;
  await sendPushes(await targetsForAdmins(), {
    title: 'No challenge set up next',
    body: `The current one ends on ${shortDate(current.get('end'))}. Set up the next one: ☰ › Challenges.`,
    data: { type: 'challengeSetup' },
  });
});
