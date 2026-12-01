/**
 * The benchmark timer's maths, kept free of React so it can be tested.
 *
 * Time is always worked out from a start timestamp, never by counting ticks,
 * so it stays right if the phone is slow or the app was briefly in the
 * background.
 */

export type TimerKind = { kind: 'stopwatch' } | { kind: 'countdown'; seconds: number };

/** "Get ready" seconds before a countdown starts, with a beep on each. */
export const LEAD_IN = 3;

export type Beep = 'short' | 'long';

/** 65_300 ms → "1:05.3" (stopwatch). */
export function formatStopwatch(ms: number): string {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const m = Math.floor(tenths / 600);
  const s = Math.floor((tenths % 600) / 10);
  return `${m}:${String(s).padStart(2, '0')}.${tenths % 10}`;
}

/** Whole seconds a stopwatch shows, for the result (a hold of 1:05.9 is 65 sec). */
export function stopwatchSeconds(ms: number): number {
  return Math.floor(Math.max(0, ms) / 1000);
}

export type CountdownState =
  | { phase: 'ready'; left: number } // the 3-2-1 lead-in
  | { phase: 'running'; left: number } // whole seconds left, rounded up
  | { phase: 'done' };

/** Where a countdown of `seconds` is, `ms` after Start was pressed. */
export function countdownAt(ms: number, seconds: number): CountdownState {
  const lead = LEAD_IN * 1000;
  if (ms < lead) return { phase: 'ready', left: Math.ceil((lead - ms) / 1000) };
  const run = ms - lead;
  if (run >= seconds * 1000) return { phase: 'done' };
  return { phase: 'running', left: Math.ceil((seconds * 1000 - run) / 1000) };
}

/** 60 → "1:00". */
export function formatSeconds(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

/**
 * The beeps of a countdown, as [ms after Start, kind]: short on 3, 2, 1 of the
 * lead-in, long on Go, short on the last 3 seconds, long at the end.
 */
export function countdownBeeps(seconds: number): [number, Beep][] {
  const lead = LEAD_IN * 1000;
  const end = lead + seconds * 1000;
  const out: [number, Beep][] = [];
  for (let i = 0; i < LEAD_IN; i++) out.push([i * 1000, 'short']);
  out.push([lead, 'long']);
  for (let i = 3; i >= 1; i--) if (seconds > i) out.push([end - i * 1000, 'short']);
  out.push([end, 'long']);
  return out;
}

/** The beep due between two ticks (after `from`, up to and including `to`), if any. */
export function beepBetween(schedule: [number, Beep][], from: number, to: number): Beep | null {
  let due: Beep | null = null;
  for (const [at, kind] of schedule) {
    if (at > from && at <= to) due = kind === 'long' || due === 'long' ? 'long' : 'short';
  }
  return due;
}
