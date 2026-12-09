// Each benchmark test's animation: a looping clip for its (i) sheet and one still frame for its thumbnail.
// Made with the desk-break mannequin (MIT); see scripts/benchmark/animations/README.md to rebuild them.
export interface TestAnimation {
  loop: number;
  still: number;
}

const clip = (loop: number, still: number): TestAnimation => ({ loop, still });

const WALL_SIT_ONE_LEG = clip(
  require('../../assets/benchmark/anim/wall-sit-one-leg.webp'),
  require('../../assets/benchmark/anim/wall-sit-one-leg-thumb.webp'),
);

/** By test key. The one-leg wall sit and its two logged legs share one clip. */
const ANIMATIONS: Record<string, TestAnimation> = {
  splat: clip(require('../../assets/benchmark/anim/wall-squat.webp'), require('../../assets/benchmark/anim/wall-squat-thumb.webp')),
  farmer: clip(
    require('../../assets/benchmark/anim/farmers-carry.webp'),
    require('../../assets/benchmark/anim/farmers-carry-thumb.webp'),
  ),
  sled: clip(require('../../assets/benchmark/anim/sled-push.webp'), require('../../assets/benchmark/anim/sled-push-thumb.webp')),
  bj: clip(require('../../assets/benchmark/anim/broad-jump.webp'), require('../../assets/benchmark/anim/broad-jump-thumb.webp')),
  dl: clip(
    require('../../assets/benchmark/anim/trap-bar-deadlift.webp'),
    require('../../assets/benchmark/anim/trap-bar-deadlift-thumb.webp'),
  ),
  ws2: clip(require('../../assets/benchmark/anim/wall-sit.webp'), require('../../assets/benchmark/anim/wall-sit-thumb.webp')),
  ws1: WALL_SIT_ONE_LEG,
  ws1l: WALL_SIT_ONE_LEG,
  ws1r: WALL_SIT_ONE_LEG,
  bench: clip(require('../../assets/benchmark/anim/bench-press.webp'), require('../../assets/benchmark/anim/bench-press-thumb.webp')),
  pull: clip(require('../../assets/benchmark/anim/pull-up.webp'), require('../../assets/benchmark/anim/pull-up-thumb.webp')),
  hrp: clip(
    require('../../assets/benchmark/anim/hand-release-push-up.webp'),
    require('../../assets/benchmark/anim/hand-release-push-up-thumb.webp'),
  ),
  hang: clip(require('../../assets/benchmark/anim/dead-hang.webp'), require('../../assets/benchmark/anim/dead-hang-thumb.webp')),
  plank: clip(
    require('../../assets/benchmark/anim/forearm-plank.webp'),
    require('../../assets/benchmark/anim/forearm-plank-thumb.webp'),
  ),
  run: clip(require('../../assets/benchmark/anim/run.webp'), require('../../assets/benchmark/anim/run-thumb.webp')),
  bike: clip(require('../../assets/benchmark/anim/assault-bike.webp'), require('../../assets/benchmark/anim/assault-bike-thumb.webp')),
};

/** The animation for a test, by its key, or null when it has none. */
export function animationFor(testKey: string): TestAnimation | null {
  return ANIMATIONS[testKey] ?? null;
}

/** Exercises that look the same as a test reuse the test's clip. */
const SAME_AS_TEST: Record<string, string> = {
  'trap-bar-deadlift': 'dl',
  'farmers-carry': 'farmer',
  'sled-push': 'sled',
  'broad-jump': 'bj',
  'wall-sit': 'ws2',
  'single-leg-wall-sit': 'ws1',
  'bench-press': 'bench',
  'pull-up': 'pull',
  'dead-hang': 'hang',
  plank: 'plank',
};

/** By exercise id (src/benchmark/exercises): the bodyweight exercises members can swap in. */
const EXERCISE_ANIMATIONS: Record<string, TestAnimation> = {
  'bodyweight-squat': clip(
    require('../../assets/benchmark/anim/bodyweight-squat.webp'),
    require('../../assets/benchmark/anim/bodyweight-squat-thumb.webp'),
  ),
  'sumo-squat': clip(
    require('../../assets/benchmark/anim/sumo-squat.webp'),
    require('../../assets/benchmark/anim/sumo-squat-thumb.webp'),
  ),
  'forward-lunge': clip(
    require('../../assets/benchmark/anim/forward-lunge.webp'),
    require('../../assets/benchmark/anim/forward-lunge-thumb.webp'),
  ),
  'reverse-lunge-to-squat': clip(
    require('../../assets/benchmark/anim/reverse-lunge-to-squat.webp'),
    require('../../assets/benchmark/anim/reverse-lunge-to-squat-thumb.webp'),
  ),
  'push-up': clip(
    require('../../assets/benchmark/anim/push-up.webp'),
    require('../../assets/benchmark/anim/push-up-thumb.webp'),
  ),
  'close-grip-push-up': clip(
    require('../../assets/benchmark/anim/close-grip-push-up.webp'),
    require('../../assets/benchmark/anim/close-grip-push-up-thumb.webp'),
  ),
  'pike-push-up': clip(
    require('../../assets/benchmark/anim/pike-push-up.webp'),
    require('../../assets/benchmark/anim/pike-push-up-thumb.webp'),
  ),
  'downward-dog': clip(
    require('../../assets/benchmark/anim/downward-dog.webp'),
    require('../../assets/benchmark/anim/downward-dog-thumb.webp'),
  ),
  'plank-shoulder-tap': clip(
    require('../../assets/benchmark/anim/plank-shoulder-tap.webp'),
    require('../../assets/benchmark/anim/plank-shoulder-tap-thumb.webp'),
  ),
  'plank-up-down': clip(
    require('../../assets/benchmark/anim/plank-up-down.webp'),
    require('../../assets/benchmark/anim/plank-up-down-thumb.webp'),
  ),
  'reverse-snow-angel': clip(
    require('../../assets/benchmark/anim/reverse-snow-angel.webp'),
    require('../../assets/benchmark/anim/reverse-snow-angel-thumb.webp'),
  ),
  'superman': clip(
    require('../../assets/benchmark/anim/superman.webp'),
    require('../../assets/benchmark/anim/superman-thumb.webp'),
  ),
  'superman-pull-back': clip(
    require('../../assets/benchmark/anim/superman-pull-back.webp'),
    require('../../assets/benchmark/anim/superman-pull-back-thumb.webp'),
  ),
  'glute-bridge': clip(
    require('../../assets/benchmark/anim/glute-bridge.webp'),
    require('../../assets/benchmark/anim/glute-bridge-thumb.webp'),
  ),
  'dead-bug': clip(
    require('../../assets/benchmark/anim/dead-bug.webp'),
    require('../../assets/benchmark/anim/dead-bug-thumb.webp'),
  ),
  'bicycle-crunch': clip(
    require('../../assets/benchmark/anim/bicycle-crunch.webp'),
    require('../../assets/benchmark/anim/bicycle-crunch-thumb.webp'),
  ),
  'flutter-kick': clip(
    require('../../assets/benchmark/anim/flutter-kick.webp'),
    require('../../assets/benchmark/anim/flutter-kick-thumb.webp'),
  ),
};

/** The animation for an exercise in the library, by its id, or null when it has none (it may have photos). */
export function exerciseAnimationFor(exerciseId: string): TestAnimation | null {
  const test = SAME_AS_TEST[exerciseId];
  return EXERCISE_ANIMATIONS[exerciseId] ?? (test ? animationFor(test) : null);
}
