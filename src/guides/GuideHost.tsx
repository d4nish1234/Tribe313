import { useState, useSyncExternalStore } from 'react';
import { sheetQueue } from '@/src/lib/sheetQueue';
import { GUIDES, GUIDE_TOPICS, guideId, type GuideTopic } from './guides';
import { GuideSheet } from './GuideSheet';

/**
 * Opens a "how it works" sheet. It waits its turn behind any sheet already
 * showing; `next` puts it straight after that one (the training guide after
 * the setup sheet).
 */
export function showGuide(topic: GuideTopic, opts?: { next?: boolean }) {
  sheetQueue.request(guideId(topic), opts);
}

const closeListeners = new Set<(topic: GuideTopic) => void>();

/**
 * Runs `fn` each time someone closes a guide (auto-opened or from the (i)).
 * Returns the unsubscribe, for a useEffect cleanup.
 */
export function onGuideClosed(fn: (topic: GuideTopic) => void): () => void {
  closeListeners.add(fn);
  return () => {
    closeListeners.delete(fn);
  };
}

/**
 * Every guide's sheet, mounted once in the root layout so a guide can open
 * from any screen, tabs or pushed. Each stays closed until its turn comes.
 */
export function GuideHost() {
  return (
    <>
      {GUIDE_TOPICS.map((t) => (
        <GuideSlot key={t} topic={t} />
      ))}
    </>
  );
}

function GuideSlot({ topic }: { topic: GuideTopic }) {
  const id = guideId(topic);
  const turn = useSyncExternalStore(sheetQueue.subscribe, sheetQueue.current, sheetQueue.current) === id;
  // Closed by the person; the turn is handed on once it has slid away.
  const [closing, setClosing] = useState(false);
  const g = GUIDES[topic];
  return (
    <GuideSheet
      visible={turn && !closing}
      onClose={() => {
        setClosing(true);
        closeListeners.forEach((fn) => fn(topic));
      }}
      onClosed={() => {
        setClosing(false);
        sheetQueue.release(id);
      }}
      icon={g.icon}
      title={g.title}
      lead={g.lead}
      points={g.points}
      button="Got it"
    />
  );
}
