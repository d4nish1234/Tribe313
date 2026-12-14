import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useAccess } from '../hooks/useAccess';
import { currentChallenge, type Challenge, type ChallengeEntry } from '../lib/challenge';
import { useMyEntry, useOpenChallenges, useToday } from './hooks';

export interface ChallengeNow {
  /** Toronto date, 'YYYY-MM-DD'. */
  today: string;
  /** The challenge on today: undefined while loading, null when there isn't one. */
  challenge: Challenge | null | undefined;
  /** The next one to start after today, if it's set up. */
  next: Challenge | null;
  /** The member's own entry; undefined while loading. */
  entry: ChallengeEntry | undefined;
}

const Ctx = createContext<ChallengeNow | null>(null);

/**
 * Today's challenge and the member's progress, listened to once for all the
 * tabs (the banner sits on every one). Only approved members with the
 * Challenge switch on listen.
 */
export function ChallengeProvider({ children }: { children: ReactNode }) {
  const { firebaseUser, isApproved } = useAuth();
  const access = useAccess();
  const on = isApproved && access.challenge;
  const today = useToday();
  const open = useOpenChallenges(today, on);
  const challenge = open === undefined ? undefined : currentChallenge(open, today);
  const next = open?.find((c) => c.start > today) ?? null;
  const entry = useMyEntry(challenge?.id, on ? firebaseUser?.uid : undefined);
  // The clock ticks every minute; only a new day, challenge or entry changes this.
  const value = useMemo(() => ({ today, challenge, next, entry }), [today, challenge, next, entry]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useChallengeNow(): ChallengeNow | null {
  return useContext(Ctx);
}
