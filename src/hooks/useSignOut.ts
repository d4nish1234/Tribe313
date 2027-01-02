import { signOut } from 'firebase/auth';
import { useAuth } from '../contexts/AuthContext';
import { auth } from '../firebase/config';
import { forgetPushToken } from './usePushRegistration';

/** Signs out, and stops this account's pushes to this phone first. Use it for every Sign out button. */
export function useSignOut(): () => Promise<void> {
  const { firebaseUser, appUser } = useAuth();
  return async () => {
    if (firebaseUser) await forgetPushToken(firebaseUser.uid, appUser?.expoPushToken);
    await signOut(auth);
  };
}
