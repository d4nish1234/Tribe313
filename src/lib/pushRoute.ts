/**
 * Where tapping a push opens the app, from the push's `data` (set by the Cloud
 * Functions in `functions/src`). null means just open the app where it was.
 *
 * Only challenge pushes open a screen so far; others can be added here.
 */
export type PushHref = '/challenge' | '/admin/challenges';

export function routeForPush(
  data: unknown,
  who: { isAdmin: boolean; challenge: boolean },
): PushHref | null {
  const type = data && typeof data === 'object' ? (data as { type?: unknown }).type : undefined;
  switch (type) {
    case 'challenge':
      // "New challenge" on its start date: the Challenge tab, if they have it.
      return who.challenge ? '/challenge' : null;
    case 'challengeSetup':
      // Coaches' "No challenge set up next" reminder: the Challenges list.
      return who.isAdmin ? '/admin/challenges' : null;
    default:
      return null;
  }
}
