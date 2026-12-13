import { useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { accessOf, type Access } from '../lib/access';
import { canSee } from '../lib/appConfig';
import { useAppConfig } from './useAppConfig';

/**
 * What the signed-in member can use (coaches: everything). See src/lib/access.ts.
 * Challenges also need the app-wide `CHALLENGES` switch in `config/app`: until
 * it's "everyone", only coaches have them, whatever the member's own switch.
 */
export function useAccess(): Access {
  const { appUser } = useAuth();
  const config = useAppConfig();
  const isAdmin = !!appUser?.isAdmin;
  const released = canSee(config.CHALLENGES, isAdmin);
  const benchmark = appUser?.access?.benchmark;
  const challenge = appUser?.access?.challenge;
  return useMemo(() => {
    const a = accessOf({ isAdmin, access: { benchmark, challenge } });
    return { ...a, challenge: a.challenge && released };
  }, [isAdmin, benchmark, challenge, released]);
}
