/**
 * One bottom sheet at a time. Sheets that open by themselves (training setup,
 * "New challenge", the first-time guides) ask for a turn here; the first in
 * line is shown, and the next only gets its turn once the one before has been
 * released, which the sheet does after it has finished sliding away. So two
 * sheets never stack, and one never comes up while another is still closing
 * (two native Modals at once on iOS can leave a layer that blocks taps).
 *
 * Ids are free-form strings, one per sheet ("training-setup", "guide:carpool").
 */
export type SheetQueue = {
  /** Joins the line (no-op if already in it). `next`: straight after the one showing. */
  request(id: string, opts?: { next?: boolean }): void;
  /** Leaves the line, showing or not. */
  release(id: string): void;
  /** The sheet whose turn it is, or null. */
  current(): string | null;
  subscribe(listener: () => void): () => void;
};

export function createSheetQueue(): SheetQueue {
  let line: string[] = [];
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  return {
    request(id, opts) {
      if (line.includes(id)) return;
      line = opts?.next && line.length ? [line[0], id, ...line.slice(1)] : [...line, id];
      emit();
    },
    release(id) {
      if (!line.includes(id)) return;
      line = line.filter((x) => x !== id);
      emit();
    },
    current: () => line[0] ?? null,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const sheetQueue = createSheetQueue();
