/**
 * Who uses what, for coaches (☰ › Admin › Activity).
 *
 * Kept lean for Firebase's free tier: one doc per Toronto day,
 * `activity/{YYYY-MM-DD}`, holding a map per feature of the uids that used it
 * that day, e.g. `{ challenge: { uid1: true, uid2: true }, training: { uid1: true } }`.
 * Each phone writes at most once per feature per day (src/activity/track.ts),
 * and the coach screen reads one doc per day it shows. Only "used it that
 * day" is kept: no times, counts or taps. Each doc is deleted KEEP_DAYS
 * (180) after its date.
 *
 * This file is pure logic. Reading and writing are in src/activity/.
 * The feature list and how long docs are kept live with the Cloud Functions
 * (account deletion clears activity too); adding a feature is explained there.
 */
import { FEATURES, KEEP_DAYS, expiresAt, type Feature } from '../../functions/src/shared/activity';
import { addDays } from './recurrence';

export { FEATURES, KEEP_DAYS, expiresAt, type Feature };

/** What counts as using each feature, as coaches read it. */
export const FEATURE_LABELS: Record<Feature, { title: string; detail: string }> = {
  training: { title: 'Training', detail: 'Opened a workout or a test plan' },
  challenge: { title: 'Challenge', detail: 'Opened the Challenge tab' },
  benchmark: { title: 'Benchmark', detail: 'Opened the Benchmark tab' },
  progress: { title: 'Progress', detail: 'Opened their Progress' },
  carpool: { title: 'Sunday Runs', detail: 'Opened a run (carpool)' },
};

/** Days the coach screen covers, today included. */
export const ACTIVITY_DAYS = 28;

export type ActivityDay = { date: string; used: Partial<Record<Feature, string[]>> };

/** One `activity/{date}` doc, keeping only known features and uids set to true. */
export function toActivityDay(date: string, data: unknown): ActivityDay {
  const used: ActivityDay['used'] = {};
  if (data && typeof data === 'object') {
    for (const f of FEATURES) {
      const m = (data as Record<string, unknown>)[f];
      if (!m || typeof m !== 'object') continue;
      const uids = Object.keys(m).filter((uid) => (m as Record<string, unknown>)[uid] === true);
      if (uids.length) used[f] = uids;
    }
  }
  return { date, used };
}

/** The first date of the window that ends today and is `days` long. */
export const windowStart = (today: string, days: number) => addDays(today, 1 - days);

export type FeatureStats = {
  /** Different members who used it in the last 7 days. */
  people7: number;
  /** Member-days in the last 7 days (one member on 3 days = 3). */
  visits7: number;
  /** Different members who used it in the whole window. */
  people28: number;
};

export type MemberActivity = {
  uid: string;
  /** Their latest day in the window, or null if none. */
  lastSeen: string | null;
  /** Days in the window they used anything. */
  days: number;
  /** Features they used in the window, in FEATURES order. */
  features: Feature[];
};

export type ActivitySummary = {
  activeToday: number;
  active7: number;
  active28: number;
  /** Different members active in each 7-day block, oldest first; the last block ends today. */
  weeks: number[];
  features: Record<Feature, FeatureStats>;
  /** One row per member in `uids`: longest-away first (never seen at the top), then by name order given. */
  members: MemberActivity[];
};

/**
 * Sums up the window's days for the members in `uids` (in display order).
 * Anyone else in the docs (demo accounts, deleted or deactivated members) is
 * left out. Days outside the window are ignored.
 */
export function summarize(
  docs: readonly ActivityDay[],
  uids: readonly string[],
  today: string,
  days = ACTIVITY_DAYS,
): ActivitySummary {
  const from = windowStart(today, days);
  const weekFrom = windowStart(today, 7);
  const wanted = new Set(uids);
  const inWindow = docs.filter((d) => d.date >= from && d.date <= today);

  const sets = { today: new Set<string>(), d7: new Set<string>(), d28: new Set<string>() };
  const weekCount = Math.ceil(days / 7);
  const weekSets = Array.from({ length: weekCount }, () => new Set<string>());
  const features = Object.fromEntries(
    FEATURES.map((f) => [f, { people: new Set<string>(), people7: new Set<string>(), visits7: 0 }]),
  ) as Record<Feature, { people: Set<string>; people7: Set<string>; visits7: number }>;
  const perMember = new Map<string, { lastSeen: string | null; days: Set<string>; features: Set<Feature> }>(
    uids.map((uid) => [uid, { lastSeen: null, days: new Set(), features: new Set() }]),
  );

  for (const d of inWindow) {
    // Block 0 is the oldest; the last block ends today.
    const back = Math.floor(daysBefore(d.date, today) / 7);
    const block = weekCount - 1 - back;
    for (const f of FEATURES) {
      for (const uid of d.used[f] ?? []) {
        if (!wanted.has(uid)) continue;
        const m = perMember.get(uid)!;
        m.days.add(d.date);
        m.features.add(f);
        if (!m.lastSeen || d.date > m.lastSeen) m.lastSeen = d.date;
        sets.d28.add(uid);
        if (block >= 0) weekSets[block].add(uid);
        features[f].people.add(uid);
        if (d.date === today) sets.today.add(uid);
        if (d.date >= weekFrom) {
          sets.d7.add(uid);
          features[f].people7.add(uid);
          features[f].visits7 += 1;
        }
      }
    }
  }

  const order = new Map(uids.map((uid, i) => [uid, i]));
  const members = [...perMember.entries()]
    .map(([uid, m]) => ({
      uid,
      lastSeen: m.lastSeen,
      days: m.days.size,
      features: FEATURES.filter((f) => m.features.has(f)),
    }))
    .sort((a, b) => {
      if (a.lastSeen !== b.lastSeen) {
        if (a.lastSeen === null) return -1;
        if (b.lastSeen === null) return 1;
        return a.lastSeen < b.lastSeen ? -1 : 1;
      }
      return order.get(a.uid)! - order.get(b.uid)!;
    });

  return {
    activeToday: sets.today.size,
    active7: sets.d7.size,
    active28: sets.d28.size,
    weeks: weekSets.map((s) => s.size),
    features: Object.fromEntries(
      FEATURES.map((f) => [
        f,
        { people7: features[f].people7.size, visits7: features[f].visits7, people28: features[f].people.size },
      ]),
    ) as Record<Feature, FeatureStats>,
    members,
  };
}

/** Whole days from `date` back to `today` (0 for today). */
function daysBefore(date: string, today: string): number {
  return Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000);
}

/** "Today", "Yesterday", "5 days ago", or "Not in 28 days". */
export function lastSeenLabel(lastSeen: string | null, today: string, days = ACTIVITY_DAYS): string {
  if (!lastSeen) return `Not in ${days} days`;
  const n = daysBefore(lastSeen, today);
  if (n <= 0) return 'Today';
  if (n === 1) return 'Yesterday';
  return `${n} days ago`;
}
