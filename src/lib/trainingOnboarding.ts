import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Whether this person has been through training onboarding (height and
 * workout days, shown the first time they open the Training tab), kept on the
 * phone (not in Firestore), one flag per account. A new phone or a reinstall
 * shows it again, pre-filled with what's already saved.
 *
 * `done` remembers flags set this session, so Training doesn't send the person
 * back while AsyncStorage is still being read after they finish.
 */
// Keeps the old "onboarding" key so members who already did it aren't asked again.
const key = (uid: string) => `onboarding:done:${uid}`;
const done = new Set<string>();

export async function hasDoneTrainingOnboarding(uid: string): Promise<boolean> {
  if (done.has(uid)) return true;
  try {
    const v = await AsyncStorage.getItem(key(uid));
    if (v) done.add(uid);
    return !!v;
  } catch {
    // Storage unreadable: let them in rather than loop on it.
    return true;
  }
}

export function trainingOnboardedThisSession(uid: string): boolean {
  return done.has(uid);
}

export async function markTrainingOnboarded(uid: string): Promise<void> {
  done.add(uid);
  await AsyncStorage.setItem(key(uid), new Date().toISOString()).catch(() => {});
}
