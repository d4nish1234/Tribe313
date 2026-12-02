// Looping animations shown in a test's (i) sheet instead of its start/finish photos.
// Made with the desk-break mannequin (MIT); see scripts/benchmark/animations/README.md.
const ANIMATIONS: Record<string, number> = {
  hrp: require('../../assets/benchmark/anim/hand-release-push-up.webp'),
};

/** The animation for a test, by its key, or null when it has none yet. */
export function animationFor(testKey: string): number | null {
  return ANIMATIONS[testKey] ?? null;
}
