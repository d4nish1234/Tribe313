import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocsFromServer,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import type { Session } from './types';

export const profileRef = (uid: string) => doc(db, 'benchmarkProfiles', uid);
export const sessionsCol = (uid: string) => collection(db, 'benchmarkProfiles', uid, 'benchmarkSessions');
export const sessionRef = (uid: string, date: string) =>
  doc(db, 'benchmarkProfiles', uid, 'benchmarkSessions', date);
export const assignmentsCol = (uid: string) =>
  collection(db, 'benchmarkProfiles', uid, 'benchmarkAssignments');

type SessionInput = Omit<Session, 'createdAt' | 'updatedAt'>;

/**
 * The friendly leaderboard: one summary per member (`leaderboard/{uid}`),
 * written by that member's app from their own benchmarks (useLeaderboardSync).
 * Members can't read each other's benchmarks, only these summaries.
 */
export const leaderboardCol = () => collection(db, 'leaderboard');
export const leaderboardRef = (uid: string) => doc(db, 'leaderboard', uid);

export async function writeLeaderboardEntry(
  uid: string,
  entry: { name: string; score: number; maxScore: number; gained: number; testsDone: number; latestDate: string },
): Promise<void> {
  // Merge, so the member's "hidden" choice is kept.
  await setDoc(leaderboardRef(uid), { ...entry, updatedAt: serverTimestamp() }, { merge: true });
}

/** When the member has no benchmarks left: off the board, but "hidden" is kept. */
export async function clearLeaderboardStats(uid: string): Promise<void> {
  const cleared = Object.fromEntries(STAT_FIELDS.map((f) => [f, deleteField()]));
  await setDoc(leaderboardRef(uid), { ...cleared, updatedAt: serverTimestamp() }, { merge: true });
}

/**
 * The member's benchmarks straight from the server, never the cache. Used
 * before taking a member off the board, so an empty offline cache can't
 * clear real numbers.
 */
export async function sessionsFromServer(uid: string): Promise<Session[]> {
  const snap = await getDocsFromServer(sessionsCol(uid));
  return snap.docs.map((d) => d.data() as Session);
}

const STAT_FIELDS = ['name', 'score', 'maxScore', 'gained', 'testsDone', 'latestDate'] as const;

/**
 * Settings: show or hide the member on the leaderboard. Hiding also removes
 * their name and numbers, so other members can't read them at all; showing
 * again lets useLeaderboardSync write them back.
 */
export async function setLeaderboardHidden(uid: string, hidden: boolean): Promise<void> {
  const cleared = hidden ? Object.fromEntries(STAT_FIELDS.map((f) => [f, deleteField()])) : {};
  await setDoc(leaderboardRef(uid), { ...cleared, hidden, updatedAt: serverTimestamp() }, { merge: true });
}

function sessionPayload(s: SessionInput) {
  // Firestore rejects `undefined`; normalise every result to number | null.
  const results: Record<string, number | null> = {};
  for (const [k, v] of Object.entries(s.results)) results[k] = typeof v === 'number' ? v : null;
  return {
    date: s.date,
    version: s.version,
    bodyweight: s.bodyweight,
    heightIn: s.heightIn ?? null,
    results,
    wallSquatFaults: s.wallSquatFaults ?? [],
  };
}

export async function sessionExists(uid: string, date: string): Promise<boolean> {
  return (await getDoc(sessionRef(uid, date))).exists();
}

/**
 * Save a benchmark. If `previousDate` differs from `s.date`, the benchmark is
 * moved: written under the new date and removed from the old one atomically.
 * The profile name is updated in the same batch; the profile height only when
 * `profileHeightIn` is given (so editing an old benchmark can't roll it back).
 */
export async function saveSession(opts: {
  uid: string;
  name: string;
  session: SessionInput;
  previousDate: string | null;
  isNew: boolean;
  profileHeightIn?: number;
}): Promise<void> {
  const { uid, name, session, previousDate, isNew, profileHeightIn } = opts;
  const batch = writeBatch(db);
  batch.set(
    profileRef(uid),
    {
      name,
      ...(profileHeightIn != null ? { heightIn: profileHeightIn } : {}),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
  const moving = !!previousDate && previousDate !== session.date;
  batch.set(
    sessionRef(uid, session.date),
    {
      ...sessionPayload(session),
      updatedAt: serverTimestamp(),
      ...(isNew || moving ? { createdAt: serverTimestamp() } : {}),
    },
    { merge: true },
  );
  if (moving) batch.delete(sessionRef(uid, previousDate!));
  await batch.commit();
}

export async function deleteSession(uid: string, date: string): Promise<void> {
  await deleteDoc(sessionRef(uid, date));
}

export async function saveHeight(uid: string, name: string, heightIn: number): Promise<void> {
  await setDoc(profileRef(uid), { name, heightIn, updatedAt: serverTimestamp() }, { merge: true });
}

/** The weekdays the member trains on (see src/lib/schedule.ts). */
export async function saveWorkoutDays(uid: string, name: string, workoutDays: number[]): Promise<void> {
  await setDoc(profileRef(uid), { name, workoutDays, updatedAt: serverTimestamp() }, { merge: true });
}

/**
 * The member's exercise swaps (see engine/swaps.ts). `mergeFields` replaces the
 * whole map, so a removed swap is really removed (a plain merge would keep it).
 */
export async function saveSwaps(uid: string, name: string, swaps: Record<string, string>): Promise<void> {
  await setDoc(
    profileRef(uid),
    { name, swaps, updatedAt: serverTimestamp() },
    { mergeFields: ['name', 'swaps', 'updatedAt'] },
  );
}

export async function addAssignment(opts: {
  memberUid: string;
  text: string;
  note: string | null;
  coachUid: string;
  coachName: string;
}): Promise<void> {
  await addDoc(assignmentsCol(opts.memberUid), {
    text: opts.text.trim(),
    note: opts.note?.trim() || null,
    addedBy: opts.coachUid,
    addedByName: opts.coachName,
    createdAt: serverTimestamp(),
  });
}

export async function removeAssignment(memberUid: string, id: string): Promise<void> {
  await deleteDoc(doc(db, 'benchmarkProfiles', memberUid, 'benchmarkAssignments', id));
}

/**
 * Wait for a write, but give up waiting after `ms`. Offline, Firestore keeps
 * the write queued and sends it on reconnect, but its promise only settles
 * then, which would leave a Save button spinning. Rejections (e.g. the rules
 * refusing it) still come through if they arrive in time.
 */
export function settleWithin(write: Promise<void>, ms = 6000): Promise<void> {
  return Promise.race([write, new Promise<void>((resolve) => setTimeout(resolve, ms))]);
}

/** Training onboarding: saves only what the member set. Does nothing when nothing was set. */
export async function saveTrainingOnboarding(
  uid: string,
  name: string,
  set: { heightIn?: number | null; workoutDays?: number[] | null },
): Promise<void> {
  const fields: Record<string, unknown> = {};
  if (set.heightIn != null) fields.heightIn = set.heightIn;
  if (set.workoutDays?.length) fields.workoutDays = set.workoutDays;
  if (!Object.keys(fields).length) return;
  await setDoc(profileRef(uid), { name, ...fields, updatedAt: serverTimestamp() }, { merge: true });
}
