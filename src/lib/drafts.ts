/**
 * Which "New benchmark" draft on the phone is still worth restoring. Kept free
 * of React and storage so it can be tested on its own.
 *
 * Since Submit, a new benchmark lives only in its draft until it's sent, so
 * those drafts (marked `unsent`) are kept however old they are. Drafts from
 * before Submit (no mark) were only a backup of a benchmark that auto-saved,
 * and could be left behind after it saved; one from an earlier day is stale.
 */
export function keepNewDraft(d: { unsent?: boolean; writtenOn?: string } | null, today: string): boolean {
  if (!d) return false;
  return d.unsent === true || d.writtenOn === today;
}
