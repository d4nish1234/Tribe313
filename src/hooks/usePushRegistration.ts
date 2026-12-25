import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { doc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../firebase/config';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Saves this phone's push token on the account, if the phone allows
 * notifications. `ask` shows the phone's permission prompt first when it still
 * can. Returns whether notifications are allowed. Never throws.
 */
export async function savePushToken(uid: string, stored: string | undefined, ask: boolean): Promise<boolean> {
  if (!Device.isDevice) return false;
  try {
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted' && ask) status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return false;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        // It is exported (index re-exports NotificationChannelManager.types); the
        // import plugin can't follow the compiled enum in expo-notifications 58.
        // eslint-disable-next-line import/namespace
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? (Constants.easConfig as any)?.projectId;
    const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
    if (token && token !== stored) await updateDoc(doc(db, 'users', uid), { expoPushToken: token });
    return true;
  } catch {
    /* non-fatal */
    return false;
  }
}

/**
 * Asks for notifications the first time someone reaches the tabs, and saves
 * the token. Also saves it when the app comes back to the front, without
 * asking, so turning notifications on in the phone's Settings takes effect
 * straight away.
 */
export function usePushRegistration() {
  const { firebaseUser, appUser } = useAuth();
  const uid = firebaseUser?.uid;
  const enabled = !!appUser?.notificationsEnabled;
  const stored = appUser?.expoPushToken;

  useEffect(() => {
    if (!uid || !enabled) return;
    void savePushToken(uid, stored, true);
    // The stored token changing (our own save) shouldn't ask again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, enabled]);

  useEffect(() => {
    if (!uid || !enabled) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void savePushToken(uid, stored, false);
    });
    return () => sub.remove();
  }, [uid, enabled, stored]);
}
