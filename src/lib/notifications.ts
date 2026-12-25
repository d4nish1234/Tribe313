/**
 * Whether someone can get pushes, and if not, what the "turn on
 * notifications" note on the Challenge tab offers. Kept free of Expo so it
 * can be tested on its own; `useNotificationNotice` feeds it the phone's
 * permission.
 */

export type NotificationFix =
  /** Pushes can reach them: no note. */
  | null
  /** The phone hasn't asked yet (or may ask again): ask now. */
  | 'ask'
  /** The phone said no and won't ask again: open the app's page in the phone's Settings. */
  | 'phoneSettings'
  /** Allowed on the phone, but switched off in the app's own Settings. */
  | 'appSettings';

export function notificationFix(
  phone: { granted: boolean; canAskAgain: boolean },
  appEnabled: boolean,
): NotificationFix {
  if (!phone.granted) return phone.canAskAgain ? 'ask' : 'phoneSettings';
  return appEnabled ? null : 'appSettings';
}
