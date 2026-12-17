import type { Ionicons } from '@expo/vector-icons';

/**
 * The "How it works" sheets. Each opens from the (i) after its screen's title
 * (`titleWithGuide`), and by itself once per account on a phone the first
 * time its screen is opened (`useFirstTimeGuide`):
 * - training: straight after the training setup sheet, or on first open for
 *   members who set up before.
 * - benchmark, challenge: the first time the tab is opened. Closing "New
 *   challenge" counts as having seen the challenge one (same points).
 * - carpool: the first time someone opens an upcoming run.
 *
 * Keep the words short and plain: three or four points, one line each.
 */
export type GuideTopic = 'training' | 'benchmark' | 'carpool' | 'challenge';
export const GUIDE_TOPICS: readonly GuideTopic[] = ['training', 'benchmark', 'carpool', 'challenge'];

type Icon = keyof typeof Ionicons.glyphMap;
export type GuidePoint = { icon: Icon; text: string };
export type Guide = {
  icon: Icon;
  title: string;
  /** One sentence under the title. */
  lead?: string;
  points: GuidePoint[];
};

/** Shared with the "New challenge" sheet. */
export const CHALLENGE_POINTS: GuidePoint[] = [
  { icon: 'sync-outline', text: 'Turn the dial on the Challenge tab to log your reps.' },
  { icon: 'stats-chart-outline', text: 'Your progress shows at the top of every tab.' },
  { icon: 'calendar-outline', text: 'Each day has a number. Missed some? Catch up on the next days.' },
];

export const GUIDES: Record<GuideTopic, Guide> = {
  training: {
    icon: 'barbell-outline',
    title: 'How Training works',
    lead: 'Your plan is built from your benchmark, weakest test first.',
    points: [
      { icon: 'calendar-outline', text: 'Three workouts a week, on the days you picked. Tap one to see the exercises.' },
      { icon: 'swap-horizontal', text: 'Tap ⇄ next to an exercise to swap it for a similar one.' },
      { icon: 'trending-up-outline', text: 'Each test has a plan to reach its next level.' },
      { icon: 'refresh-outline', text: 'Your plan updates every time you submit a new benchmark.' },
    ],
  },
  benchmark: {
    icon: 'stopwatch-outline',
    title: 'How benchmarks work',
    lead: 'A set of tests that shows where you are, so your training fits you.',
    points: [
      { icon: 'phone-portrait-outline', text: 'Your results stay on this phone until you submit.' },
      { icon: 'image-outline', text: 'Tap a test’s picture to see how it’s done and what each level needs.' },
      { icon: 'timer-outline', text: 'Holds and the sled have a timer built in.' },
      { icon: 'checkmark-done-outline', text: 'Submit once every test is done. Next time, it starts with your last results.' },
    ],
  },
  carpool: {
    icon: 'car-outline',
    title: 'How rides work',
    points: [
      { icon: 'checkmark-circle-outline', text: 'Say if you’re going, so the coaches know who’s coming.' },
      { icon: 'car-outline', text: 'Need a ride? Tap “I need a ride” and pick where to be picked up.' },
      { icon: 'hand-left-outline', text: 'Driving? Tap “Offer ride” next to someone under “Needs a ride”. They get a notification.' },
      { icon: 'close-circle-outline', text: 'Plans changed? Use ⋮ on your ride to cancel it or stop driving.' },
    ],
  },
  challenge: {
    icon: 'trophy-outline',
    title: 'How challenges work',
    lead: 'Everyone’s in, there’s nothing to join. It starts easy and builds up, with rest days built in.',
    points: CHALLENGE_POINTS,
  },
};

export const guideId = (topic: GuideTopic) => `guide:${topic}`;
