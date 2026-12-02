import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  collectionGroup,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { db } from '../firebase/config';
import { resilient } from '../lib/live';
import { assignmentsCol, leaderboardCol, leaderboardRef, profileRef, sessionsCol } from './data';
import { toIsoDate } from './engine/format';
import { keepNewDraft } from '../lib/drafts';
import type { Assignment, BenchmarkProfile, Session } from './types';
import type { LeaderboardEntry } from '../lib/leaderboard';

export function useBenchmarkProfile(uid: string | undefined) {
  const [profile, setProfile] = useState<BenchmarkProfile | null | undefined>(undefined);
  useEffect(() => {
    if (!uid) return;
    return resilient(
      (ok, fail) =>
        onSnapshot(
          profileRef(uid),
          (snap) => {
            ok();
            setProfile(snap.exists() ? (snap.data() as BenchmarkProfile) : null);
          },
          fail,
        ),
      () => setProfile((p) => (p === undefined ? null : p)),
    );
  }, [uid]);
  return { loading: profile === undefined, profile: profile ?? null };
}

export function useBenchmarkSessions(uid: string | undefined) {
  const [sessions, setSessions] = useState<Session[] | null>(null);
  useEffect(() => {
    if (!uid) return;
    return resilient(
      (ok, fail) =>
        onSnapshot(
          query(sessionsCol(uid), orderBy('date', 'desc')),
          (snap) => {
            ok();
            setSessions(snap.docs.map((d) => d.data() as Session));
          },
          fail,
        ),
      () => setSessions((p) => p ?? []),
    );
  }, [uid]);
  return { loading: sessions === null, sessions: sessions ?? [] };
}

export function useAssignments(uid: string | undefined) {
  const [items, setItems] = useState<Assignment[] | null>(null);
  useEffect(() => {
    if (!uid) return;
    return resilient(
      (ok, fail) =>
        onSnapshot(
          query(assignmentsCol(uid), orderBy('createdAt', 'desc')),
          (snap) => {
            ok();
            setItems(
              snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<Assignment, 'id'>),
              })),
            );
          },
          fail,
        ),
      () => setItems((p) => p ?? []),
    );
  }, [uid]);
  return { loading: items === null, assignments: items ?? [] };
}

/** Admin only: every member's benchmarks, keyed by uid. */
export function useAllBenchmarkSessions(enabled: boolean) {
  const [byUid, setByUid] = useState<Record<string, Session[]> | null>(null);
  useEffect(() => {
    if (!enabled) return;
    return resilient(
      (ok, fail) =>
        onSnapshot(
          collectionGroup(db, 'benchmarkSessions'),
          (snap) => {
            ok();
            const out: Record<string, Session[]> = {};
            snap.docs.forEach((d) => {
              const uid = d.ref.parent.parent?.id;
              if (!uid) return;
              (out[uid] ??= []).push(d.data() as Session);
            });
            setByUid(out);
          },
          fail,
        ),
      () => setByUid((p) => p ?? {}),
    );
  }, [enabled]);
  return { loading: byUid === null, byUid: byUid ?? {} };
}

/** Admin only: count of assigned exercises per member. */
export function useAssignmentCounts(enabled: boolean) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!enabled) return;
    return resilient(
      (ok, fail) =>
        onSnapshot(
          collectionGroup(db, 'benchmarkAssignments'),
          (snap) => {
            ok();
            const out: Record<string, number> = {};
            snap.docs.forEach((d) => {
              const uid = d.ref.parent.parent?.id;
              if (uid) out[uid] = (out[uid] ?? 0) + 1;
            });
            setCounts(out);
          },
          fail,
        ),
      () => {},
    );
  }, [enabled]);
  return counts;
}

/** Admin only: every benchmark profile (for heights in exports). */
export function useAllBenchmarkProfiles(enabled: boolean) {
  const [profiles, setProfiles] = useState<Record<string, BenchmarkProfile>>({});
  useEffect(() => {
    if (!enabled) return;
    return resilient(
      (ok, fail) =>
        onSnapshot(
          collection(db, 'benchmarkProfiles'),
          (snap) => {
            ok();
            const out: Record<string, BenchmarkProfile> = {};
            snap.docs.forEach((d) => (out[d.id] = d.data() as BenchmarkProfile));
            setProfiles(out);
          },
          fail,
        ),
      () => {},
    );
  }, [enabled]);
  return profiles;
}

export interface EntryDraft {
  /** The date the member picked, if they changed it before saving. */
  date?: string;
  bodyweight: number | null;
  heightIn: number | null;
  results: Record<string, number | null>;
  wallSquatFaults: string[];
  /**
   * New benchmarks: tests still showing last time's result, by key, with the
   * date it came from. A test leaves this once it's changed or confirmed.
   */
  carried?: Record<string, string>;
  /** Day the draft was last written (YYYY-MM-DD). Set by `write`. */
  writtenOn?: string;
  /** A new benchmark waiting to be submitted (see src/lib/drafts.ts). Set by `write`. */
  unsent?: boolean;
}

const draftKey = (uid: string, key: string) => `benchmark:draft:${uid}:${key}`;

/**
 * The phone copy of a benchmark. `key` is the saved benchmark's date, or
 * "new". A new benchmark lives only here until it's submitted, so its draft
 * is kept across days and restored with its own date; it's cleared after
 * submit or Discard. For a saved benchmark it's the offline fallback until
 * the server has the change. `loaded` is only true once the draft for the
 * *current* key has been read.
 */
export function useEntryDraft(uid: string | undefined, key: string) {
  const [state, setState] = useState<{
    key: string;
    draft: EntryDraft | null;
  } | null>(null);
  const keyRef = useRef(key);
  keyRef.current = key;

  useEffect(() => {
    if (!uid) return;
    let alive = true;
    AsyncStorage.getItem(draftKey(uid, key))
      .then((raw) => {
        let d = raw ? (JSON.parse(raw) as EntryDraft) : null;
        if (key === 'new' && d && !keepNewDraft(d, toIsoDate(new Date()))) {
          AsyncStorage.removeItem(draftKey(uid, key)).catch(() => {});
          d = null;
        }
        if (alive) setState({ key, draft: d });
      })
      .catch(() => alive && setState({ key, draft: null }));
    return () => {
      alive = false;
    };
  }, [uid, key]);

  const loaded = state?.key === key;
  const draft = loaded ? state!.draft : null;

  const write = useCallback(
    (d: EntryDraft) => {
      if (!uid) return;
      const stamped: EntryDraft = {
        ...d,
        writtenOn: toIsoDate(new Date()),
        ...(keyRef.current === 'new' ? { unsent: true } : {}),
      };
      AsyncStorage.setItem(draftKey(uid, keyRef.current), JSON.stringify(stamped)).catch(() => {});
    },
    [uid],
  );

  const clear = useCallback(
    (k?: string) => {
      if (!uid) return;
      AsyncStorage.removeItem(draftKey(uid, k ?? keyRef.current)).catch(() => {});
    },
    [uid],
  );

  return { loaded, draft, write, clear };
}

/**
 * Whether a new benchmark is waiting on this phone to be finished and
 * submitted. Re-read whenever the screen comes back into view.
 */
export function useHasNewDraft(uid: string | undefined): boolean {
  const [has, setHas] = useState(false);
  useFocusEffect(
    useCallback(() => {
      if (!uid) return;
      let alive = true;
      AsyncStorage.getItem(draftKey(uid, 'new'))
        .then((raw) => alive && setHas(keepNewDraft(raw ? JSON.parse(raw) : null, toIsoDate(new Date()))))
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, [uid]),
  );
  return has;
}

/** Every member's leaderboard summary (approved members can read them all). */
export function useLeaderboard(enabled = true) {
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    return resilient(
      (ok, fail) =>
        onSnapshot(
          leaderboardCol(),
          (snap) => {
            ok();
            setEntries(snap.docs.map((d) => ({ ...(d.data() as Omit<LeaderboardEntry, 'uid'>), uid: d.id })));
          },
          fail,
        ),
      () => setEntries((p) => p ?? []),
    );
  }, [enabled]);
  return { loading: entries === null, entries: entries ?? [] };
}

/**
 * The member's own leaderboard doc: whether they've hidden themself
 * (Settings), and whether it still holds numbers (so a stale summary can be
 * cleared after their last benchmark is deleted).
 */
export function useLeaderboardHidden(uid: string | undefined) {
  const [state, setState] = useState<{ hidden: boolean; hasStats: boolean } | undefined>(undefined);
  useEffect(() => {
    if (!uid) return;
    return resilient(
      (ok, fail) =>
        onSnapshot(
          leaderboardRef(uid),
          (snap) => {
            ok();
            const data = snap.data();
            setState({ hidden: data?.hidden === true, hasStats: typeof data?.score === 'number' });
          },
          fail,
        ),
      () => setState((p) => p ?? { hidden: false, hasStats: false }),
    );
  }, [uid]);
  return { loading: state === undefined, hidden: state?.hidden ?? false, hasStats: state?.hasStats ?? false };
}
