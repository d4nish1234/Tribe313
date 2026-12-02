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
