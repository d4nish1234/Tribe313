import { useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useBenchmarkSessions, useLeaderboardHidden } from '../benchmark/hooks';
import { leaderboardStats } from '../benchmark/engine/leaderboard';
import { clearLeaderboardStats, sessionsFromServer, writeLeaderboardEntry } from '../benchmark/data';
import { boardName, syncStep } from '../lib/leaderboard';
import { isDemoAccount } from '../lib/members';

/**
 * Keeps the signed-in member's leaderboard summary in step with their own
 * benchmarks: on every app start (which fills in members who benchmarked
 * before the leaderboard existed, and clears a summary whose benchmarks were
 * all deleted) and after every save or delete. Writes only when the summary
 * changed. Demo accounts and members who aren't approved stay off.
 */
export function useLeaderboardSync() {
  const { firebaseUser, appUser, isApproved } = useAuth();
  const on = isApproved && !!appUser && !isDemoAccount(appUser);
  const uid = on ? firebaseUser?.uid : undefined;
  const { loading, sessions } = useBenchmarkSessions(uid);
  // Hidden members' numbers aren't written at all (Settings clears them).
  const board = useLeaderboardHidden(uid);
  const last = useRef<string | null>(null);

  const name = appUser ? boardName(appUser.firstName ?? '', appUser.lastName ?? '') : '';

  useEffect(() => {
    if (!uid || loading || board.loading) return;
    if (board.hidden) {
      last.current = 'hidden';
      return;
    }
    const stats = leaderboardStats(sessions);
    const next = stats ? JSON.stringify({ name, ...stats }) : 'none';
    const step = syncStep(next, last.current, board.hasStats);
    last.current = next;
    if (step === 'none') return;
    const write =
      step === 'write'
        ? writeLeaderboardEntry(uid, { name, ...stats! })
        : // Check the server first, so an empty offline cache never clears real numbers.
          sessionsFromServer(uid).then((fresh) => (leaderboardStats(fresh) ? undefined : clearLeaderboardStats(uid)));
    // Try again on the next change if it failed.
    write.catch(() => {
      last.current = null;
    });
  }, [uid, loading, sessions, name, board.loading, board.hidden, board.hasStats]);
}
