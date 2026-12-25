import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import * as Notifications from 'expo-notifications';
import { router, useFocusEffect } from 'expo-router';
import { useAuth } from '@/src/contexts/AuthContext';
import { savePushToken } from '@/src/hooks/usePushRegistration';
import { notificationFix, type NotificationFix } from '@/src/lib/notifications';
import { palette } from '@/src/theme';

/**
 * What's stopping pushes on this phone, checked when the screen is focused
 * and when the app comes back from the phone's Settings. null until known, or
 * when nothing is.
 */
function useNotificationFix(): [NotificationFix, () => void] {
  const { appUser } = useAuth();
  const appEnabled = appUser?.notificationsEnabled ?? true;
  const [fix, setFix] = useState<NotificationFix>(null);

  const check = useCallback(() => {
    Notifications.getPermissionsAsync()
      .then((p) => setFix(notificationFix({ granted: p.status === 'granted', canAskAgain: p.canAskAgain }, appEnabled)))
      .catch(() => setFix(null));
  }, [appEnabled]);

  useFocusEffect(check);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, [check]);
  return [fix, check];
}

const LINK: Record<Exclude<NotificationFix, null>, string> = {
  ask: 'Turn on notifications',
  phoneSettings: 'Open Settings',
  appSettings: 'Open Settings',
};
const HINT: Record<Exclude<NotificationFix, null>, string> = {
  ask: 'Asks to allow notifications',
  phoneSettings: 'Opens your phone’s Settings for 313 Tribe',
  appSettings: 'Opens Settings in the app',
};

/**
 * "You won't get challenge reminders" with a link to fix it, for anyone whose
 * phone or app Settings blocks pushes. Nothing once they're allowed.
 */
export function NotificationsNotice() {
  const { firebaseUser, appUser } = useAuth();
  const [fix, check] = useNotificationFix();
  if (!fix || !firebaseUser) return null;

  const onPress = async () => {
    if (fix === 'appSettings') router.push('/settings');
    else if (fix === 'phoneSettings') void Linking.openSettings();
    else {
      // The phone's own prompt. A "no" leaves the note, now linking to Settings.
      await savePushToken(firebaseUser.uid, appUser?.expoPushToken, true);
      check();
    }
  };

  return (
    <View style={styles.box}>
      <Text style={styles.text}>
        {fix === 'appSettings'
          ? 'Notifications are off in 313 Tribe’s Settings, so you won’t get challenge reminders.'
          : 'Notifications are off for 313 Tribe, so you won’t get challenge reminders.'}
      </Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityHint={HINT[fix]}
        hitSlop={8}
        style={({ pressed }) => [styles.linkWrap, pressed && { opacity: 0.6 }]}
      >
        <Text style={styles.link}>{LINK[fix]}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: palette.secondarySoft,
    gap: 4,
  },
  text: { fontSize: 14, lineHeight: 19, color: palette.text },
  linkWrap: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  link: { fontSize: 14, fontWeight: '700', color: palette.primary, textDecorationLine: 'underline' },
});
