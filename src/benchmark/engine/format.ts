import type { TestDef } from '../types';

export function formatTime(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = Math.round(totalSec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** 70 → 5′ 10″ */
export function formatFtIn(inches: number): string {
  const ft = Math.floor(inches / 12);
  const inch = Math.round(inches % 12);
  return `${ft}′ ${inch}″`;
}

/** Plain-English duration: 90 → "1 min 30 sec", 45 → "45 sec". */
export function formatDuration(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = Math.round(totalSec % 60);
  if (m === 0) return `${s} sec`;
  if (s === 0) return `${m} min`;
  return `${m} min ${s} sec`;
}

/** Feet to whole metres: 200 → 61. */
export function ftToM(ft: number): number {
  return Math.round(ft * 0.3048);
}

/** A distance in feet always shows metres too: 200 → "200 ft (61 m)". */
export function formatFeet(ft: number): string {
  return `${ft} ft (${ftToM(ft)} m)`;
}

/**
 * A result box's two lines: "200 ft (61 m)" → ["200 ft", "61 m"], so the
 * metres sit under the feet in a narrow box. Anything else stays on one line.
 */
export function boxLines(text: string): [string, string | null] {
  const m = /^(.+) \((\d+ m)\)$/.exec(text);
  return m ? [m[1], m[2]] : [text, null];
}

export function formatValue(input: TestDef['input'], value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  switch (input) {
    case 'time':
      return formatTime(value);
    case 'reps':
      return `${value} rep${value === 1 ? '' : 's'}`;
    case 'loops':
      return `${value} loop${value === 1 ? '' : 's'}`;
    case 'loops100':
      return formatFeet(Math.round(value * 100));
    case 'lb':
      return `${value} lb`;
    case 'ft':
      return formatFeet(value);
    case 'in':
      return `${value} in`;
    case 'ftin':
      return formatFtIn(value);
    default:
      return String(value);
  }
}

/** "2026-11-04" → "Wed, Nov 4, 2026" without timezone drift. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** Local date → "YYYY-MM-DD". */
export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * What members see for each scored level. Internally a level is 0–3 (and
 * scores 0–3 points); on screen it's Level 1–4, so Level 1 means "did the
 * test" and nobody starts at a level called Foundation.
 */
export const LEVEL_SHORT = ['L1', 'L2', 'L3', 'L4'] as const;
export const LEVEL_LONG = ['Level 1', 'Level 2', 'Level 3', 'Level 4'] as const;
