#!/usr/bin/env node
/**
 * Fills the local Auth and Firestore emulators with test accounts and
 * benchmarks, so the app can be tried end to end without touching live data.
 *
 *   npm run emulators       (in one terminal)
 *   npm run emulators:seed  (in another, once they're up)
 *
 * Safe to run again: it overwrites the same documents. Everything goes to the
 * `demo-tribe313` project, which Firebase never connects to real resources.
 *
 * Accounts (password for all: demo1234):
 *   coach@example.com    approved admin (coach), with two benchmarks
 *   member@example.com   approved member, with two benchmarks and a coach extra
 *   pending@example.com  waiting for approval
 *
 * Also a push-ups and squats challenge that started 10 days ago (member a
 * little behind, so the dial shows catch-up), a lunges one set up after it,
 * and two past ones for the final boards: a three-exercise one the coach
 * finished and the member half did, and an older one only the coach logged.
 */

import challengeMaths from '../../functions/lib/shared/challenge.js';
import recurrence from '../../functions/lib/shared/recurrence.js';

const PROJECT = 'demo-tribe313';
const HOST = process.env.EMULATOR_HOST || '127.0.0.1';
const AUTH = `http://${HOST}:${process.env.AUTH_EMULATOR_PORT || 9099}`;
const FIRESTORE = `http://${HOST}:${process.env.FIRESTORE_EMULATOR_PORT || 8181}`;
const FUNCTIONS = `http://${HOST}:${process.env.FUNCTIONS_EMULATOR_PORT || 5001}`;
const PASSWORD = 'demo1234';
// The emulators accept "owner" as an admin token: it skips security rules.
const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };

async function call(url, body, headers = { 'Content-Type': 'application/json' }, method = 'POST') {
  const res = await fetch(url, { method, headers, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(`${res.status} ${url}: ${JSON.stringify(json)}`), { json });
  return json;
}

/** Create the account, or find it if it already exists. Returns its uid. */
async function account(email, { admin }) {
  const idt = `${AUTH}/identitytoolkit.googleapis.com/v1`;
  let uid;
  try {
    uid = (await call(`${idt}/accounts:signUp?key=demo`, { email, password: PASSWORD, returnSecureToken: true })).localId;
  } catch (e) {
    if (!JSON.stringify(e.json ?? '').includes('EMAIL_EXISTS')) throw e;
    uid = (await call(`${idt}/accounts:signInWithPassword?key=demo`, { email, password: PASSWORD, returnSecureToken: true }))
      .localId;
  }
  await call(
    `${idt}/projects/${PROJECT}/accounts:update`,
    { localId: uid, emailVerified: true, customAttributes: JSON.stringify(admin ? { admin: true } : {}) },
    OWNER,
  );
  return uid;
}

/** JS value → Firestore REST value. */
function value(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(value) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, value(x)])) } };
}

async function exists(path) {
  const url = `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`;
  return (await fetch(url, { headers: OWNER })).ok;
}

/**
 * With the Functions emulator running, creating an account fires onUserCreate,
 * which writes users/{uid} as "pending". Wait for it to finish so it doesn't
 * overwrite the seeded user docs afterwards.
 */
async function waitForUserTrigger(uids) {
  const running = await fetch(`${FUNCTIONS}/`).then(() => true, () => false);
  if (!running) return;
  const until = Date.now() + 20000;
  for (const uid of uids) {
    while (!(await exists(`users/${uid}`))) {
      if (Date.now() > until) return console.warn('onUserCreate didn’t run in time; seeding anyway.');
      await new Promise((r) => setTimeout(r, 300));
    }
  }
}

async function put(path, data) {
  const url = `${FIRESTORE}/v1/projects/${PROJECT}/databases/(default)/documents/${path}`;
  await call(url, { fields: value(data).mapValue.fields }, OWNER, 'PATCH');
}

// `agreed`: has accepted the waiver (src/lib/terms.ts). Accounts without it
// see the one-time "Before you continue" screen first.
async function user(uid, email, firstName, lastName, { status, isAdmin, agreed = false }) {
  await put(`userPrivate/${uid}`, { email });
  await put(`users/${uid}`, {
    uid,
    firstName,
    lastName,
    shareLocation: false,
    emailVerified: true,
    status,
    isAdmin,
    notificationsEnabled: false,
    badges: [],
    attendedEventIds: [],
    missedEventCount: 0,
    ...(agreed ? { termsVersion: 1, termsAcceptedAt: new Date(), adultConfirmed: true } : {}),
    // Joined months ago, so the past challenges' boards count them (nobody who
    // joined after a challenge ended is listed under "Didn't log any reps").
    createdAt: new Date(Date.now() - 150 * 86_400_000),
    updatedAt: new Date(),
  });
}

/** One benchmark with every v1 test logged. */
function session(uid, date, bodyweight, results, wallSquatFaults = []) {
  return put(`benchmarkProfiles/${uid}/benchmarkSessions/${date}`, {
    date,
    version: 1,
    bodyweight,
    heightIn: 70,
    results,
    wallSquatFaults,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
}

async function main() {
  try {
    await fetch(`${AUTH}/`);
    await fetch(`${FIRESTORE}/`);
  } catch {
    console.error(`Can't reach the emulators at ${HOST}. Start them first: npm run emulators`);
    process.exit(1);
  }

  const coach = await account('coach@example.com', { admin: true });
  const member = await account('member@example.com', { admin: false });
  const pending = await account('pending@example.com', { admin: false });
  await waitForUserTrigger([coach, member, pending]);

  await user(coach, 'coach@example.com', 'Coach', 'Test', { status: 'approved', isAdmin: true, agreed: true });
  await user(member, 'member@example.com', 'Member', 'Test', { status: 'approved', isAdmin: false });
  await user(pending, 'pending@example.com', 'Pending', 'Test', { status: 'pending', isAdmin: false });

  for (const [uid, name] of [
    [coach, 'Coach Test'],
    [member, 'Member Test'],
  ]) {
    await put(`benchmarkProfiles/${uid}`, { name, heightIn: 70, updatedAt: new Date() });
  }

  // A mixed member: Foundation on pull-ups and the one-leg wall sit, Level 3 on the sled.
  await session(
    member,
    '2026-10-02',
    188,
    {
      splat: 10, bj: 74, farmer: 130, sled: 2, sledlb: 190, dl: 285, bench: 4, pull: 3, hrp: 18,
      hang: 50, plank: 110, ws2: 55, ws1l: 40, ws1r: 35, run: 205, bike: 80,
    },
    ['ankle'],
  );
  // October has no second numbers (saved before they were asked). November's
  // bench used a bar under bodyweight, so it shows why it doesn't count yet.
  await session(member, '2026-11-06', 185, {
    splat: 8, bj: 76, farmer: 150, farmerft: 200, sled: 5, sledlb: 185, dl: 300, dlreps: 6,
    bench: 6, benchlb: 155, pull: 5, hrp: 22,
    hang: 65, plank: 125, ws2: 70, ws1l: 55, ws1r: 48, run: 195, bike: 74,
  });
  await put(`benchmarkProfiles/${member}/benchmarkAssignments/seed-towel-hang`, {
    text: 'Towel hang 3×20 sec',
    note: 'After every workout',
    addedBy: coach,
    addedByName: 'Coach',
    createdAt: new Date(),
  });

  await session(coach, '2026-10-02', 200, {
    splat: 4, bj: 86, farmer: 210, sled: 4, sledlb: 200, dl: 420, bench: 12, pull: 16, hrp: 34,
    hang: 100, plank: 160, ws2: 100, ws1l: 95, ws1r: 92, run: 178, bike: 58,
  });
  await session(coach, '2026-11-06', 198, {
    splat: 2, bj: 90, farmer: 300, farmerft: 250, sled: 5, sledlb: 200, dl: 500, dlreps: 5,
    bench: 15, benchlb: 195, pull: 20, hrp: 40,
    hang: 120, plank: 180, ws2: 120, ws1l: 120, ws1r: 125, run: 165, bike: 50,
  });

  // A challenge on now (started 10 days ago, 28 days) and one coming after it.
  const { addDays, planTargets } = challengeMaths;
  const today = recurrence.dateIn(Date.now());
  const exercise = (start, end, exerciseId, name, goal) => ({
    exerciseId,
    name,
    goal,
    targets: planTargets(start, end, goal, [3, 6]),
  });
  const challenge = (name, start, end, exercises) => ({
    name,
    start,
    end,
    restDays: [3, 6],
    exercises: exercises.map(([id, n, goal]) => exercise(start, end, id, n, goal)),
    createdBy: coach,
    updatedAt: new Date(),
  });
  const start = addDays(today, -10);
  const end = addDays(start, 27);
  const now = challenge('Holiday challenge', start, end, [
    ['push-up', 'Push-ups', 600],
    ['bodyweight-squat', 'Bodyweight squats', 800],
  ]);
  await put('challenges/seed-now', now);
  const nextStart = addDays(end, 8);
  await put('challenges/seed-next', challenge('', nextStart, addDays(nextStart, 20), [[null, 'Lunges', 500]]));
  // Logs each workout day's plan from the start up to (not including) `until`,
  // skipping every `skipEvery`th workout (0: none).
  const entry = async (id, c, uid, name, skipEvery, until) => {
    const days = {};
    const totals = {};
    c.exercises.forEach((x, ex) => {
      const byDay = {};
      let n = 0;
      for (let i = 0; addDays(c.start, i) < until && addDays(c.start, i) <= c.end; i++) {
        const t = x.targets[i];
        if (t > 0 && !(skipEvery && ++n % skipEvery === 0)) byDay[addDays(c.start, i)] = t;
      }
      days[String(ex)] = byDay;
      totals[String(ex)] = Object.values(byDay).reduce((a, b) => a + b, 0);
    });
    await put(`challenges/${id}/entries/${uid}`, { uid, name, totals, days, reachedAt: new Date(), updatedAt: new Date() });
  };
  // The coach kept up every day before today; the member skipped every third workout.
  await entry('seed-now', now, coach, 'Coach T.', 0, today);
  await entry('seed-now', now, member, 'Member T.', 3, today);

  // Two past ones, before the current challenge, for the coach's final boards.
  const lastStart = addDays(start, -40);
  const last = challenge('Fall challenge', lastStart, addDays(lastStart, 27), [
    ['push-up', 'Push-ups', 500],
    ['forward-lunge', 'Lunges', 400],
    ['bicycle-crunch', 'Bicycle crunches', 600],
  ]);
  await put('challenges/seed-past', last);
  await entry('seed-past', last, coach, 'Coach T.', 0, addDays(last.end, 1));
  await entry('seed-past', last, member, 'Member T.', 2, addDays(last.end, 1));

  const olderStart = addDays(lastStart, -35);
  const older = challenge('', olderStart, addDays(olderStart, 20), [['wall-sit', 'Wall sit (seconds)', 1200]]);
  await put('challenges/seed-older', older);
  // The coach stopped two weeks in; the member never logged (under "Didn't log any reps").
  await entry('seed-older', older, coach, 'Coach T.', 0, addDays(olderStart, 14));

  console.log(`Seeded ${PROJECT}. Sign in with coach@example.com, member@example.com or pending@example.com, password ${PASSWORD}.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
