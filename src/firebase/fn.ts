import { httpsCallable } from 'firebase/functions';
import { functions } from './config';
import type { LibraryEntry, ReadWorkout } from '../lib/workout';

export const call = <Req = unknown, Res = unknown>(name: string, timeoutMs?: number) =>
  httpsCallable<Req, Res>(functions, name, timeoutMs ? { timeout: timeoutMs } : undefined);

export const approveUser = call<{ uid: string }, { ok: true }>('approveUser');
export const promoteAdmin = call<{ uid: string }, { ok: true }>('promoteAdmin');
export const demoteAdmin = call<{ uid: string }, { ok: true }>('demoteAdmin');
export const deactivateUser = call<{ uid: string }, { ok: true }>('deactivateUser');
export const reinstateUser = call<{ uid: string }, { ok: true }>('reinstateUser');
export const selfDeleteAccount = call<void, { ok: true }>('selfDeleteAccount');
export const geocodeAddress = call<
  { address: string },
  { lat: number; lng: number; formattedAddress: string }
>('geocodeAddress');
export const getDirections = call<
  {
    origin: { lat: number; lng: number };
    destination: { lat: number; lng: number };
    waypoints?: { lat: number; lng: number }[];
    optimize?: boolean;
  },
  { polyline: string; durationSec: number; distanceMeters: number; order?: number[] }
>('getDirections');
export const readWorkout = call<
  { text?: string; files?: { mimeType: string; data: string }[]; library: LibraryEntry[] },
  ReadWorkout
>('readWorkout', 120_000); // Reading photos can take a while; the function allows 120 s.
