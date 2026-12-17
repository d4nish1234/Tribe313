import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useAuth } from '@/src/contexts/AuthContext';
import { firstTime } from '@/src/lib/seenOnce';
import { guideId, type GuideTopic } from './guides';
import { showGuide } from './GuideHost';

/**
 * Opens a screen's guide the first time that screen is opened, once per
 * account on this phone (src/lib/seenOnce.ts); after that only the (i) opens
 * it. `enabled` false holds it back (e.g. a run that has passed).
 */
export function useFirstTimeGuide(topic: GuideTopic, enabled = true): void {
  const uid = useAuth().firebaseUser?.uid;
  useFocusEffect(
    useCallback(() => {
      if (!uid || !enabled) return;
      firstTime(uid, guideId(topic)).then((first) => first && showGuide(topic));
    }, [uid, topic, enabled]),
  );
}
