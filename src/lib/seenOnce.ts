import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * "Seen once" flags for things shown a single time per account on a phone:
 * the training setup sheet, the first-time guides, each "New challenge" sheet.
 * Kept in AsyncStorage, never Firestore, so a new phone or a reinstall shows
 * them again.
 *
 * Topics:
 * - `training-setup`: keeps the old onboarding key, so members who did the
 *   full-screen onboarding aren't asked again.
 * - `challenge:<challengeId>`: keeps the "New challenge" sheet's old key.
 * - anything else, e.g. `guide:carpool`.
 *
 * A flag set this session is remembered in memory too, so a screen reading
 * AsyncStorage at the same moment can't show the thing again.
 */
export function seenKey(uid: string, topic: string): string {
  if (topic === 'training-setup') return `onboarding:done:${uid}`;
  if (topic.startsWith('challenge:')) return `challenge:seen:${uid}:${topic.slice('challenge:'.length)}`;
  return `seen:${topic}:${uid}`;
}

const seenNow = new Set<string>();

export async function hasSeen(uid: string, topic: string): Promise<boolean> {
  const key = seenKey(uid, topic);
  if (seenNow.has(key)) return true;
  try {
    const v = await AsyncStorage.getItem(key);
    if (v) seenNow.add(key);
    return !!v;
  } catch {
    // Storage unreadable: treat it as seen rather than show it every time.
    return true;
  }
}

export function seenThisSession(uid: string, topic: string): boolean {
  return seenNow.has(seenKey(uid, topic));
}

export async function markSeenOnce(uid: string, topic: string): Promise<void> {
  const key = seenKey(uid, topic);
  seenNow.add(key);
  await AsyncStorage.setItem(key, new Date().toISOString()).catch(() => {});
}

/**
 * Marks it seen and returns true the first time only. For things that show
 * when a screen opens, so two quick opens can't both show it.
 */
export async function firstTime(uid: string, topic: string): Promise<boolean> {
  if (await hasSeen(uid, topic)) return false;
  // Another call may have got here first while storage was read.
  if (seenThisSession(uid, topic)) return false;
  await markSeenOnce(uid, topic);
  return true;
}
