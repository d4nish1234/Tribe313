/**
 * What each member can use, set by a coach per person (`access` on
 * `users/{uid}`). Coaches always have everything. A missing switch counts as
 * on, so members from before the switches existed keep what they had.
 *
 * - Benchmark: the Training and Benchmark tabs (Training is built from the
 *   member's benchmarks), and the Most improved / Top score boards.
 * - Challenge: the Challenge tab, the banner, the new-challenge sheet and
 *   push, and the Challenge board.
 *
 * Turning one off only hides it; nothing is deleted.
 */
export interface Access {
  benchmark: boolean;
  challenge: boolean;
}

export type AccessKey = keyof Access;

export const ACCESS_KEYS: readonly AccessKey[] = ['benchmark', 'challenge'];

export const ACCESS_LABELS: Record<AccessKey, { title: string; body: string }> = {
  benchmark: {
    title: 'Benchmark',
    body: 'Training and Benchmark tabs, and the Most improved and Top score boards.',
  },
  challenge: {
    title: 'Challenge',
    body: 'The Challenge tab and banner, the new-challenge push, and the Challenge board.',
  },
};

export function accessOf(user: { isAdmin?: boolean; access?: Partial<Access> | null } | null | undefined): Access {
  if (user?.isAdmin) return { benchmark: true, challenge: true };
  return {
    benchmark: user?.access?.benchmark !== false,
    challenge: user?.access?.challenge !== false,
  };
}

/** The line under a member's name on the Members tab: "Challenge only". */
export function accessLine(a: Access): string {
  if (a.benchmark && a.challenge) return 'Benchmark · Challenge';
  if (a.benchmark) return 'Benchmark only';
  if (a.challenge) return 'Challenge only';
  return 'No access yet';
}
