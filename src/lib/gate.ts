import type { AppUser } from '../types';
import { needsTerms } from './terms';

export type GateScreen = '/login' | '/verify' | '/evicted' | '/dismissed' | '/terms' | '/pending' | '/training';

/**
 * Where someone belongs, used at launch (app/index.tsx) and by the auth gate
 * (useAuthGate). Only approved members get '/training', the app itself: any
 * status this version doesn't know waits like a pending one. null while their
 * profile is still loading.
 */
export function gateScreen(s: {
  signedIn: boolean;
  emailVerified: boolean;
  appUser: Pick<AppUser, 'status' | 'termsVersion'> | null;
}): GateScreen | null {
  if (!s.signedIn) return '/login';
  if (!s.emailVerified) return '/verify';
  if (!s.appUser) return null;
  if (s.appUser.status === 'evicted') return '/evicted';
  if (s.appUser.status === 'dismissed') return '/dismissed';
  // Before pending, so new and waiting members agree too.
  if (needsTerms(s.appUser)) return '/terms';
  return s.appUser.status === 'approved' ? '/training' : '/pending';
}
