import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { sheetQueue } from '../lib/sheetQueue';

/**
 * A sheet that waits its turn (src/lib/sheetQueue.ts), so it never stacks on
 * another one. `want`: the screen would like it shown now. Pass `visible` and
 * `onClosed` to the BottomSheet; `onClosed` hands the turn on once the sheet
 * has slid away. A sheet that's no longer wanted before its turn just leaves
 * the line.
 */
export function useQueuedSheet(id: string | null, want: boolean): { visible: boolean; onClosed: () => void } {
  const current = useSyncExternalStore(sheetQueue.subscribe, sheetQueue.current, sheetQueue.current);
  const visible = !!id && want && current === id;
  const shown = useRef(false);
  useEffect(() => {
    if (visible) shown.current = true;
  }, [visible]);
  useEffect(() => {
    if (!id) return;
    if (want) sheetQueue.request(id);
    // Shown: it's sliding away now and onClosed releases it.
    else if (!shown.current) sheetQueue.release(id);
  }, [id, want]);
  useEffect(
    () => () => {
      if (id) sheetQueue.release(id);
    },
    [id],
  );
  const onClosed = useCallback(() => {
    shown.current = false;
    if (id) sheetQueue.release(id);
  }, [id]);
  return { visible, onClosed };
}
