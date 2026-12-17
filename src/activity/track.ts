import { useCallback } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { auth } from '../firebase/config';
import { isDemoAccount } from '../lib/members';
import { dateIn } from '../lib/recurrence';
import type { Feature } from '../lib/activity';
import { recordUse } from './store';

/** `uid|date|feature` already written (or on its way) from this app run. */
const sent = new Set<string>();

/**
 * Records that the signed-in member used `feature` today (Toronto date), for
 * the coach's Activity screen (src/lib/activity.ts). At most one write per
 * feature per day per app run; repeats are dropped here, before Firestore.
 * Demo accounts aren't recorded. Never throws: analytics must not get in the
 * way, so a failed write is just forgotten (and may be tried again later).
 */
export function markSeen(feature: Feature): void {
  const user = auth.currentUser;
  if (!user || isDemoAccount({ email: user.email ?? '' })) return;
  const date = dateIn(Date.now());
  const key = `${user.uid}|${date}|${feature}`;
  if (sent.has(key)) return;
  sent.add(key);
  recordUse(user.uid, date, feature).catch(() => sent.delete(key));
}

/**
 * Marks `feature` as used whenever this screen is focused, and again when the
 * app comes back to it (so a tab left open overnight still counts the next day).
 * Pass `enabled: false` to skip, e.g. when a coach views someone else's screen.
 */
export function useMarkSeen(feature: Feature, enabled = true): void {
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      markSeen(feature);
      const sub = AppState.addEventListener('change', (s) => {
        if (s === 'active') markSeen(feature);
      });
      return () => sub.remove();
    }, [feature, enabled]),
  );
}
