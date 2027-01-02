import type { Workout } from './lib/workout';
import type { Timestamp } from 'firebase/firestore';

export type UserStatus = 'pending' | 'approved' | 'evicted' | 'dismissed';

export type AppUser = {
  uid: string;
  firstName: string;
  lastName: string;
  /**
   * Private: kept in `userPrivate/{uid}`, so these are only filled in for
   * yourself (useCurrentUser), plus the email for coaches (useMembers(true)).
   */
  email?: string;
  phone?: string | null;
  address?: string | null;
  expoPushToken?: string | null;
  /** Your own home. On anyone else, only there while they share it. */
  addressGeo?: { lat: number; lng: number } | null;
  carpoolAddress?: string;
  carpoolAddressGeo?: { lat: number; lng: number };
  shareLocation: boolean;
  emailVerified?: boolean;
  status: UserStatus;
  isAdmin: boolean;
  isSeedAdmin?: boolean;
  /** A test account, set on the server from its email (functions/src/shared/privacy.ts). */
  isDemo?: boolean;
  /** What a coach has turned on for this member (src/lib/access.ts); a missing switch counts as on. */
  access?: { benchmark?: boolean; challenge?: boolean };
  notificationsEnabled: boolean;
  badges: string[];
  attendedEventIds: string[];
  lastAttendedAt?: Timestamp | null;
  missedEventCount: number;
  /** Waiver version this person agreed to, when, and that they're 18+ (src/lib/terms.ts). */
  termsVersion?: number;
  termsAcceptedAt?: Timestamp;
  adultConfirmed?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export type EventDoc = {
  id: string;
  title: string;
  description: string;
  location: { label: string; address: string; lat: number; lng: number };
  startsAt: Timestamp;
  createdBy: string;
  createdAt: Timestamp;
  /** Set on events a recurring series made (functions/src/events/series.ts). */
  seriesId?: string;
  /** The series date this event is for, 'YYYY-MM-DD' in Toronto. */
  seriesDate?: string;
  /** e.g. "Every Saturday". */
  seriesLabel?: string;
  /** The exercise list a coach added (src/lib/workout.ts). Missing = none, and members see nothing. */
  workout?: Workout & { updatedAt?: Timestamp; updatedBy?: string };
};

/** A recurring event. The Cloud Functions keep its next 5 weeks as real events. */
export type EventSeries = {
  id: string;
  title: string;
  description: string;
  location: { label: string; address: string; lat: number; lng: number };
  repeat: 'weekly' | 'biweekly' | 'monthly';
  /** First date, 'YYYY-MM-DD' in Toronto; also fixes the weekday. */
  startDate: string;
  /** 'HH:mm', Toronto time. */
  timeOfDay: string;
  /** Monthly: 1–4, or -1 for the last weekday of the month. */
  monthlyWeek: number | null;
  endDate: string | null;
  /** Dates removed one at a time; never recreated. */
  skipDates: string[];
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

export type RsvpStatus = 'yes' | 'no' | 'maybe';

export type Rsvp = {
  uid: string;
  status: RsvpStatus;
  attended: boolean;
  updatedAt: Timestamp;
};

export type RideStatus = 'open' | 'matched' | 'cancelled';

export type Ride = {
  id: string;
  requesterUid: string;
  pickup: { label: string; address: string; lat: number; lng: number };
  status: RideStatus;
  driverUid?: string;
  createdAt: Timestamp;
  matchedAt?: Timestamp;
};
