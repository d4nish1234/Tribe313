import { useEffect, useMemo, useState } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { listenQuery } from '../lib/live';
import { db } from '../firebase/config';
import { withoutDemo } from '../lib/members';
import type { AppUser } from '../types';

/**
 * Approved members, live. `everyone` is for coaches only: every status, with
 * emails (which only coaches may read).
 */
export function useMembers(everyone = false) {
  const [members, setMembers] = useState<AppUser[] | null>(null);
  const [emails, setEmails] = useState<Record<string, string>>({});

  useEffect(() => {
    const q = everyone
      ? query(collection(db, 'users'))
      : query(collection(db, 'users'), where('status', '==', 'approved'));
    return listenQuery(
      q,
      (snap) => setMembers(snap.docs.map((d) => ({ uid: d.id, ...(d.data() as any) }) as AppUser)),
      () => setMembers((m) => m ?? []),
    );
  }, [everyone]);

  useEffect(() => {
    if (!everyone) return;
    return listenQuery(collection(db, 'userPrivate'), (snap) =>
      setEmails(Object.fromEntries(snap.docs.filter((d) => d.get('email')).map((d) => [d.id, d.get('email')]))),
    );
  }, [everyone]);

  const list = useMemo(
    () => (members ?? []).map((m) => (emails[m.uid] ? { ...m, email: emails[m.uid] } : m)),
    [members, emails],
  );
  return { loading: members === null, members: list };
}

/** Approved members without the demo accounts: who boards and lists should show. */
export function useRealMembers() {
  const { loading, members } = useMembers();
  const real = useMemo(() => withoutDemo(members), [members]);
  return { loading, members: real };
}
