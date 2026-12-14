/**
 * App-wide switches that can change without a new build or OTA update.
 *
 * The defaults here are what the app uses until (or unless) it reads the
 * Firestore doc `config/app`. To change a value for everyone, edit that doc in
 * the Firebase console: a field with the same name and an allowed value
 * overrides the default; anything missing, misspelt or not allowed is ignored.
 *
 * Firebase Remote Config isn't used because its JS SDK needs IndexedDB, which
 * React Native doesn't have, and the native SDK would need a store build.
 */

/** Who sees a feature. Coaches (admins) always do. */
export type Audience = 'coaches' | 'everyone';
const AUDIENCES: readonly Audience[] = ['coaches', 'everyone'];

export type AppConfig = {
  /** Who sees the Sunday Runs tab. */
  SUNDAY_RUNS: Audience;
  /** Who sees the Members tab. */
  MEMBERS: Audience;
  /** Who gets challenges at all (tab, banner, push, Challenge board). Each
   *  member's own Challenge switch still applies once this is "everyone". */
  CHALLENGES: Audience;
};

export const DEFAULT_CONFIG: AppConfig = {
  SUNDAY_RUNS: 'coaches',
  MEMBERS: 'coaches',
  CHALLENGES: 'coaches',
};

/** The values each field may take. */
const ALLOWED: { [K in keyof AppConfig]: readonly AppConfig[K][] } = {
  SUNDAY_RUNS: AUDIENCES,
  MEMBERS: AUDIENCES,
  CHALLENGES: AUDIENCES,
};

export const CONFIG_DOC = ['config', 'app'] as const;

/** Defaults, overridden by each remote value that's allowed for its field. */
export function parseConfig(data: unknown): AppConfig {
  const out: AppConfig = { ...DEFAULT_CONFIG };
  if (!data || typeof data !== 'object') return out;
  const remote = data as Record<string, unknown>;
  for (const key of Object.keys(ALLOWED) as (keyof AppConfig)[]) {
    const v = remote[key];
    if ((ALLOWED[key] as readonly unknown[]).includes(v)) (out as Record<string, unknown>)[key] = v;
  }
  return out;
}

/** Whether this user sees a feature with the given audience. */
export function canSee(audience: Audience, isAdmin: boolean): boolean {
  return isAdmin || audience === 'everyone';
}
