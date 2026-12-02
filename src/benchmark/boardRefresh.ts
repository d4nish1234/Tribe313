import {
  collection,
  collectionGroup,
  deleteDoc,
  getDocFromServer,
  getDocsFromServer,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { boardFixes, boardName, type LeaderboardEntry } from '../lib/leaderboard';
import { isDemoAccount } from '../lib/members';
import type { AppUser } from '../types';
import type { Session } from './types';
import { leaderboardStats } from './engine/leaderboard';
import { clearLeaderboardStats, leaderboardCol, leaderboardRef, sessionsCol, writeLeaderboardEntry } from './data';

/**
 * Pull-to-refresh on the leaderboard. Everything is read from the server,
 * never the cache, so an offline phone can't clear real numbers.
 */

type Fix = ReturnType<typeof boardFixes>[number];

async function apply(fixes: Fix[]): Promise<void> {
  // One failed row (say, a member removed meanwhile) shouldn't stop the rest.
  await Promise.allSettled(
    fixes.map((f) =>
      f.step === 'write'
        ? writeLeaderboardEntry(f.uid, f.entry)
        : f.step === 'clear'
          ? clearLeaderboardStats(f.uid)
          : deleteDoc(leaderboardRef(f.uid)),
    ),
  );
}

/** The signed-in member's own row, worked out again from their benchmarks. */
export async function refreshMyRow(uid: string, name: string): Promise<void> {
  const [sessions, mine] = await Promise.all([getDocsFromServer(sessionsCol(uid)), getDocFromServer(leaderboardRef(uid))]);
  const stats = leaderboardStats(sessions.docs.map((d) => d.data() as Session));
  await apply(boardFixes([{ uid, name, stats }], { [uid]: mine.data() as Partial<LeaderboardEntry> | undefined }));
}

/**
 * Coaches only: every approved member's row, worked out from their saved
 * benchmarks. Fills in members whose app hasn't written one yet (an old app,
 * or not opened since the leaderboard came out), fixes rows that are out of
 * date, and takes off anyone who shouldn't be on it (demo or removed accounts).
 */
export async function refreshWholeBoard(): Promise<number> {
  const [users, sessions, board] = await Promise.all([
    getDocsFromServer(query(collection(db, 'users'), where('status', '==', 'approved'))),
    getDocsFromServer(collectionGroup(db, 'benchmarkSessions')),
    getDocsFromServer(leaderboardCol()),
  ]);
  const byUid: Record<string, Session[]> = {};
  sessions.docs.forEach((d) => {
    const uid = d.ref.parent.parent?.id;
    if (uid) (byUid[uid] ??= []).push(d.data() as Session);
  });
  const members = users.docs
    .map((d) => ({ uid: d.id, ...(d.data() as Omit<AppUser, 'uid'>) }) as AppUser)
    .filter((u) => !isDemoAccount(u))
    .map((u) => ({
      uid: u.uid,
      name: boardName(u.firstName ?? '', u.lastName ?? ''),
      stats: leaderboardStats(byUid[u.uid] ?? []),
    }));
  const docs = Object.fromEntries(board.docs.map((d) => [d.id, d.data() as Partial<LeaderboardEntry>]));
  const fixes = boardFixes(members, docs, true);
  await apply(fixes);
  return fixes.length;
}
