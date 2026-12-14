import { useEffect } from 'react';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useAuth } from '../contexts/AuthContext';
import { useAccess } from '../hooks/useAccess';
import { routeForPush } from '../lib/pushRoute';

/** Pushes already acted on this launch, so a remount doesn't open them again. */
const handled = new Set<string>();

/**
 * Opens the right screen when a push is tapped (`routeForPush`), including the
 * tap that launched the app. Rendered inside the tabs, so it only acts once
 * the member is signed in and their access is known.
 */
export function PushTaps() {
  const response = Notifications.useLastNotificationResponse();
  const { isAdmin } = useAuth();
  const { challenge } = useAccess();

  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const { identifier, content } = response.notification.request;
    if (handled.has(identifier)) return;
    handled.add(identifier);
    // Done with it: don't hand it back after the next launch or sign-in.
    Notifications.clearLastNotificationResponse();
    const href = routeForPush(content.data, { isAdmin, challenge });
    if (href) router.navigate(href);
  }, [response, isAdmin, challenge]);

  return null;
}
