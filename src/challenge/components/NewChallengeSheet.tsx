import { useEffect, useState } from 'react';
import { useAuth } from '@/src/contexts/AuthContext';
import { hasSeen, markSeenOnce } from '@/src/lib/seenOnce';
import { useQueuedSheet } from '@/src/hooks/useQueuedSheet';
import { GuideSheet } from '@/src/guides/GuideSheet';
import { onGuideClosed } from '@/src/guides/GuideHost';
import { CHALLENGE_POINTS, guideId } from '@/src/guides/guides';
import { useAccess } from '@/src/hooks/useAccess';
import { challengeTitle, goalLine } from '@/src/lib/challenge';
import { useChallengeNow } from '../context';

/** Accounts setting up Training this session (the JS lifetime): no New challenge sheet until the next launch. */
const settingUp = new Set<string>();

/**
 * "New challenge" the first time a member opens the app while a challenge
 * is on, once per account, challenge and phone (src/lib/seenOnce.ts). Just an
 * FYI: everyone is already in, so there's nothing to join. It waits its turn
 * (useQueuedSheet), so it never stacks on another sheet. Not shown in the
 * session someone sets up Training (they get setup and How Training works);
 * it comes the next time the app opens. Closing "How challenges work" (on
 * the Challenge tab or from its (i)) counts as seeing this one too: same points.
 */
export function NewChallengeSheet() {
  const { firebaseUser } = useAuth();
  const now = useChallengeNow();
  const uid = firebaseUser?.uid;
  const c = now?.challenge;
  const id = c?.id;
  // The challenge it's about, kept after closing so the sheet slides away with
  // its words still on it (also if the challenge ends while it's open).
  const [item, setItem] = useState<NonNullable<typeof c> | null>(null);
  const [open, setOpen] = useState(false);

  const access = useAccess();
  useEffect(() => {
    if (!uid || !c) return;
    let alive = true;
    (async () => {
      // Someone setting up Training on this phone right now already gets two
      // sheets; this one waits for the next time the app opens.
      if (access.benchmark && !(await hasSeen(uid, 'training-setup'))) settingUp.add(uid);
      if (settingUp.has(uid) || (await hasSeen(uid, `challenge:${c.id}`))) return;
      if (!alive) return;
      setItem(c);
      setOpen(true);
    })();
    return () => {
      alive = false;
    };
    // Once per challenge, not on every live update of it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, id, access.benchmark]);

  // "How challenges work" was just closed: this challenge's sheet has nothing
  // new to say, so mark it seen and leave the queue if it was waiting.
  useEffect(() => {
    if (!uid || !id) return;
    return onGuideClosed((t) => {
      if (t !== 'challenge') return;
      markSeenOnce(uid, `challenge:${id}`);
      setOpen(false);
    });
  }, [uid, id]);

  const topic = item ? `challenge:${item.id}` : null;
  const sheet = useQueuedSheet(topic, open && !!item && item.id === id);
  if (!uid || !item || !topic) return null;
  const close = () => {
    setOpen(false);
    markSeenOnce(uid, topic);
    // Same points as "How challenges work", so the Challenge tab doesn't repeat them.
    markSeenOnce(uid, guideId('challenge'));
  };

  return (
    <GuideSheet
      visible={sheet.visible}
      onClose={close}
      onClosed={sheet.onClosed}
      icon="trophy-outline"
      kicker="New challenge"
      title={challengeTitle(item)}
      subtitle={goalLine(item)}
      lead="It starts easy and builds up, with rest days built in. Do them however you like."
      points={CHALLENGE_POINTS}
      button="Let’s go"
    />
  );
}
