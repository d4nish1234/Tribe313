import { useEffect } from 'react';
import { router, useSegments } from 'expo-router';
import { useAuth } from '../contexts/AuthContext';
import { gateScreen, type GateScreen } from '../lib/gate';

// Several layouts mount this hook, and during a transition two of them can
// run before `segments` updates. Skip a repeat of the same redirect so the
// screen doesn't slide in twice.
let last: { to: GateScreen; at: number } | null = null;
function go(to: GateScreen, fromApp = false) {
  const now = Date.now();
  if (last && last.to === to && now - last.at < 1000) return;
  last = { to, at: now };
  // Leaving the signed-in app (sign out, account deleted, evicted) from a
  // pushed screen like Settings or an event: pop back to the tabs first, so
  // the replace swaps out the tabs. Otherwise only the top screen is replaced
  // and the tabs stay mounted underneath: back would return to them signed
  // out, and their listeners keep retrying against denied reads.
  if (fromApp && router.canDismiss()) router.dismissAll();
  router.replace(to);
}

export function useAuthGate() {
  const { loading, firebaseUser, appUser, emailVerified } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;

    const group = segments[0];
    // The full waiver is opened from sign-up (signed out) and from the
    // one-time screen: let people read it, whatever their state.
    if (group === 'waiver') return;
    const inApp = group !== '(auth)' && group !== '(gate)';

    const to = gateScreen({ signedIn: !!firebaseUser, emailVerified, appUser });
    if (!to) return;
    if (to === '/training') {
      // Straight to Training: '/' is app/index.tsx, which would redirect a
      // second time and slide the tabs in twice.
      if (!inApp) go(to);
    } else if (to === '/login') {
      // Sign up and reset are fine too, signed out.
      if (group !== '(auth)') go(to, inApp);
    } else if (segments.join('/') !== `${to === '/verify' ? '(auth)' : '(gate)'}${to}`) {
      go(to, inApp);
    }
  }, [loading, firebaseUser?.uid, emailVerified, appUser?.status, appUser?.termsVersion, segments]);
}
