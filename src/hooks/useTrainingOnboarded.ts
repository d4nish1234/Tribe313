import { useEffect, useState } from 'react';
import { hasDoneTrainingOnboarding, trainingOnboardedThisSession } from '../lib/trainingOnboarding';

/** undefined while reading; then whether this account has finished training onboarding on this phone. */
export function useTrainingOnboarded(uid: string | undefined): boolean | undefined {
  const [state, setState] = useState<{ uid: string; done: boolean } | null>(null);
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    hasDoneTrainingOnboarding(uid).then((d) => alive && setState({ uid, done: d }));
    return () => {
      alive = false;
    };
  }, [uid]);
  if (!uid) return undefined;
  if (trainingOnboardedThisSession(uid)) return true;
  return state?.uid === uid ? state.done : undefined;
}
