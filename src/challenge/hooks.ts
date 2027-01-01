import { useEffect, useState } from 'react';
import { limit, orderBy, query, where } from 'firebase/firestore';
import { listenDoc, listenQuery } from '../lib/live';
import { dateIn } from '../lib/recurrence';
import { useNow } from '../hooks/useEvents';
import type { Challenge, ChallengeEntry } from '../lib/challenge';
import { challengeRef, challengesCol, entriesCol, entryRef, toChallenge, toEntry } from './data';

/** Today's Toronto date ('YYYY-MM-DD'), moving on at midnight and when the app comes back. */
export function useToday(): string {
  return dateIn(useNow(60_000));
}

const toList = (docs: { id: string; data: () => Record<string, any> }[]) =>
  docs.map((d) => toChallenge(d.id, d.data())).filter((c): c is Challenge => !!c);

/**
 * Challenges that haven't ended by `from` (the one on now and the coming
 * ones), soonest first: undefined while loading. A small query, so every
 * member can listen to it.
 */
export function useOpenChallenges(from: string, enabled = true): Challenge[] | undefined {
  const [state, setState] = useState<{ from: string; list: Challenge[] } | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    return listenQuery(
      query(challengesCol(), where('end', '>=', from), orderBy('end')),
      (snap) => {
        // Offline, an empty answer is just an empty cache, not the server's.
        if (snap.metadata.fromCache && snap.empty) return;
        setState({ from, list: toList(snap.docs) });
      },
      () => setState((p) => p ?? { from, list: [] }),
    );
  }, [from, enabled]);
  if (!enabled) return [];
  return state && state.from === from ? state.list : undefined;
}

/**
 * The last challenge to end before `today` (for its "you lifted" card once it's
 * over): undefined while loading, null when there's none.
 */
export function useLastChallenge(today: string, enabled = true): Challenge | null | undefined {
  const [state, setState] = useState<{ today: string; c: Challenge | null } | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    return listenQuery(
      query(challengesCol(), where('end', '<', today), orderBy('end', 'desc'), limit(1)),
      (snap) => {
        if (snap.metadata.fromCache && snap.empty) return;
        setState({ today, c: toList(snap.docs)[0] ?? null });
      },
      () => setState((p) => p ?? { today, c: null }),
    );
  }, [today, enabled]);
  if (!enabled) return null;
  return state && state.today === today ? state.c : undefined;
}

/** Every challenge, oldest first, for the coach's list. */
export function useChallenges() {
  const [list, setList] = useState<Challenge[] | null>(null);
  useEffect(
    () =>
      listenQuery(
        query(challengesCol(), orderBy('start')),
        (snap) => setList(toList(snap.docs)),
        () => setList((p) => p ?? []),
      ),
    [],
  );
  return { loading: list === null, challenges: list ?? [] };
}

/** One challenge by id: undefined while loading, null when it's gone. */
export function useChallengeDoc(id: string | undefined): Challenge | null | undefined {
  const [state, setState] = useState<{ id: string; c: Challenge | null } | undefined>(undefined);
  useEffect(() => {
    if (!id) return;
    return listenDoc(
      challengeRef(id),
      (snap) => {
        if (snap.metadata.fromCache && !snap.exists()) return;
        setState({ id, c: toChallenge(snap.id, snap.data()) });
      },
      () => setState((p) => p ?? { id, c: null }),
    );
  }, [id]);
  if (!id) return null;
  return state && state.id === id ? state.c : undefined;
}

/** The member's own entry: undefined while loading. */
export function useMyEntry(id: string | undefined, uid: string | undefined): ChallengeEntry | undefined {
  const [state, setState] = useState<{ key: string; e: ChallengeEntry } | undefined>(undefined);
  const key = `${id}/${uid}`;
  useEffect(() => {
    if (!id || !uid) return;
    return listenDoc(
      entryRef(id, uid),
      (snap) => setState({ key: `${id}/${uid}`, e: toEntry(uid, snap.data()) }),
      () => setState((p) => p ?? { key: `${id}/${uid}`, e: toEntry(uid, undefined) }),
    );
  }, [id, uid]);
  return state && state.key === key ? state.e : undefined;
}

/** Everyone's entries, for the board. */
export function useEntries(id: string | undefined, enabled = true) {
  const [state, setState] = useState<{ id: string; list: ChallengeEntry[] } | null>(null);
  useEffect(() => {
    if (!id || !enabled) return;
    return listenQuery(
      entriesCol(id),
      (snap) => setState({ id, list: snap.docs.map((d) => toEntry(d.id, d.data())) }),
      () => setState((p) => p ?? { id, list: [] }),
    );
  }, [id, enabled]);
  const ready = !!state && state.id === id;
  return { loading: !ready, entries: ready ? state!.list : [] };
}
