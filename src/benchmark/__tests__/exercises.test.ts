import { exerciseLibrary } from '../exercises';
import { CATALOGUE } from '../exercises/v1/catalogue';
import { createLibrary } from '../exercises/library';
import { exerciseAnimationFor } from '../animations';
import { glossaryFor } from '../glossary';
import { buildWorkouts } from '../engine/workouts';
import {
  MAX_SWAPS,
  clearSwap,
  cleanSwaps,
  otherTestsUsing,
  planLine,
  setSwap,
  swapFor,
  swapSummary,
} from '../engine/swaps';
import { tokenize } from '../engine/explain';
import { filterPickItems } from '@/src/lib/picker';
import { v1 } from '../versions/v1';

const lib = exerciseLibrary();

/** Plan lines that are a method or test practice, not one exercise. They get no swap button. */
const NOT_EXERCISES = new Set([
  'Heavy doubles, once a week',
  'Rest-pause sets at bodyweight, 3 sets',
  'Add 5 total reps at bodyweight each week',
  'Half your max, 5 times a day',
  'Ladders 1 to 5, 3 rounds',
  'Max reps in 10 min',
  'Every minute for 10 min: 8–10 reps',
  'Pyramid 2-4-6-8-10-8-6-4-2',
  '100 reps for time, once a week',
  '2 max sets at the end of training',
  'One max hang a week',
  'One max plank a week',
  'Run 1 min, walk 1 min, 8 rounds',
  'Zone 2 walk or ruck 30 min, twice a week',
  'Run 200 m at goal pace 6 times, 90 sec rest',
  'Run 400 m 4 times, just faster than goal pace',
  'Zone 2 cardio, twice a week',
  'Run 600 m at goal pace 3 times, 3 min rest',
  'Run 200 m faster than goal pace 8 times',
  'Keep your Zone 2 cardio',
  '20 sec hard, 40 sec easy, 8 rounds',
  'Zone 2 bike 20–30 min',
  'Bike 10 cal 5 times, 1 min rest between',
  'Bike 15 cal 3 times at goal pace, 2 min rest',
  'Bike 25 cal 4 times, 3 min rest between',
  '15 sec all-out, 45 sec easy, 8 rounds',
]);

function planLines(): { testKey: string; line: string }[] {
  return v1.scoredKeys.flatMap((k) =>
    Object.entries(v1.tests[k].plans ?? {})
      .filter(([plan]) => plan !== 'Hold Level 3')
      .flatMap(([, lines]) => lines.map((line) => ({ testKey: k, line }))),
  );
}

describe('exercise catalogue', () => {
  it('has unique ids, and no name or other name used by two exercises', () => {
    expect(new Set(CATALOGUE.map((e) => e.id)).size).toBe(CATALOGUE.length);
    const owner = new Map<string, string>();
    for (const e of CATALOGUE) {
      for (const p of [e.name, ...e.aliases]) {
        const k = p.toLowerCase();
        expect([k, owner.get(k) ?? e.id]).toEqual([k, e.id]);
        owner.set(k, e.id);
      }
    }
  });

  it('every exercise has a main muscle and a dose in plan style', () => {
    for (const e of CATALOGUE) {
      expect(e.primary.length).toBeGreaterThan(0);
      expect(e.dose).toMatch(/^\d+×\d+/);
    }
  });

  it('every plan line names an exercise, except the agreed methods', () => {
    for (const { line } of planLines()) {
      const m = lib.find(line);
      if (NOT_EXERCISES.has(line)) expect([line, m]).toEqual([line, null]);
      else expect([line, m?.exercise.id ?? null]).not.toEqual([line, null]);
    }
  });

  it('finds exercises after modifiers, and the longest name wins', () => {
    expect(lib.find('Heavy trap bar deadlift 5×3')?.exercise.id).toBe('trap-bar-deadlift');
    expect(lib.find('Weighted pull-ups 5×3')?.exercise.id).toBe('pull-up');
    expect(lib.find('Goblet squat hold 3×30 sec')?.exercise.id).toBe('goblet-squat-hold');
    expect(lib.find('Bulgarian split squat 3×8 each leg')?.exercise.id).toBe('bulgarian-split-squat');
    expect(lib.find('Bench at 85–90% of bodyweight 5×6')?.exercise.id).toBe('bench-press');
    // Only at the start: a method line that mentions a plank isn't a plank.
    expect(lib.find('One max plank a week')).toBeNull();
    // Whole words only.
    expect(lib.find('Planks 3×30 sec')).toBeNull();
  });

  it('other names find the same exercise (sumo = wide squats)', () => {
    expect(lib.find('Wide squats 3×15')?.exercise.id).toBe('sumo-squat');
    expect(lib.find('Triceps push-ups 3×10')?.exercise.id).toBe('close-grip-push-up');
    expect(lib.find('Up and down plank 3×10')?.exercise.id).toBe('plank-up-down');
  });

  it('the name shown under an exercise is one of its other names', () => {
    expect(lib.get('close-grip-push-up')!.alsoCalled).toBe('triceps push-ups');
    for (const e of CATALOGUE) {
      if (e.alsoCalled) expect([e.id, e.aliases.map((a) => a.toLowerCase())]).toEqual([e.id, expect.arrayContaining([e.alsoCalled.toLowerCase()])]);
    }
  });

  it('similar: shares a main muscle, same pattern first, never itself', () => {
    const s = lib.similar('trap-bar-deadlift');
    expect(s.map((e) => e.id)).not.toContain('trap-bar-deadlift');
    expect(s.length).toBeGreaterThan(2);
    // The first few are hinges.
    expect(s.slice(0, 3).every((e) => e.pattern === 'hinge')).toBe(true);
    const base = lib.get('trap-bar-deadlift')!;
    for (const e of s) expect(e.primary.some((m) => base.primary.includes(m))).toBe(true);
    // No sled? There are still leg exercises to do instead.
    expect(lib.similar('sled-push').some((e) => e.pattern === 'squat' || e.pattern === 'lunge')).toBe(true);
    expect(lib.similar('nope')).toEqual([]);
  });

  it('rewrite keeps the amount when the measure matches, else uses the new dose', () => {
    expect(lib.rewrite('Trap bar deadlift 4×5 at 85%', 'kettlebell-deadlift')).toBe('Kettlebell deadlift 4×5 at 85%');
    expect(lib.rewrite('Heavy trap bar deadlift 5×3', 'kettlebell-deadlift')).toBe('Heavy kettlebell deadlift 5×3');
    expect(lib.rewrite('Heavy trap bar deadlift 5×3', 'romanian-deadlift')).toBe('Heavy Romanian deadlift 5×3');
    expect(lib.rewrite('Light sled push 6×50 ft', 'bulgarian-split-squat')).toBe('Bulgarian split squat 3×8 each leg');
    expect(lib.rewrite('Ladders 1 to 5, 3 rounds', 'push-up')).toBe('Ladders 1 to 5, 3 rounds');
    expect(lib.rewrite('Dips 3×8', 'nope')).toBe('Dips 3×8');
  });

  it('filters by body area', () => {
    const core = lib.filter({ region: 'core' });
    expect(core.length).toBeGreaterThan(5);
    expect(core.every((e) => e.region === 'core')).toBe(true);
  });

  it('a library is built from any catalogue (versions can differ)', () => {
    const tiny = createLibrary(2, [CATALOGUE[0]]);
    expect(tiny.version).toBe(2);
    expect(tiny.all()).toHaveLength(1);
  });
});

describe('swaps', () => {
  it('everywhere and test-only swaps, test-only wins', () => {
    let s = setSwap({}, 'all', 'dl', 'trap-bar-deadlift', 'kettlebell-deadlift');
    expect(swapFor(s, 'bj', 'trap-bar-deadlift')).toEqual({ toId: 'kettlebell-deadlift', scope: 'all' });
    s = setSwap(s, 'test', 'bj', 'trap-bar-deadlift', 'romanian-deadlift');
    expect(swapFor(s, 'bj', 'trap-bar-deadlift')).toEqual({ toId: 'romanian-deadlift', scope: 'test' });
    expect(swapFor(s, 'dl', 'trap-bar-deadlift')?.toId).toBe('kettlebell-deadlift');
    // Everywhere again clears the test-only one.
    s = setSwap(s, 'all', 'dl', 'trap-bar-deadlift', 'block-pull');
    expect(s).toEqual({ 'trap-bar-deadlift': 'block-pull' });
  });

  it('keeping the original in one test while swapped everywhere', () => {
    let s = setSwap({}, 'all', 'dl', 'trap-bar-deadlift', 'kettlebell-deadlift');
    s = setSwap(s, 'test', 'bj', 'trap-bar-deadlift', 'trap-bar-deadlift');
    expect(swapFor(s, 'bj', 'trap-bar-deadlift')).toBeNull();
    expect(swapFor(s, 'dl', 'trap-bar-deadlift')).not.toBeNull();
    // Without an everywhere swap, going back to the original just removes it.
    expect(setSwap({ 'bj:glute-bridge': 'hip-thrust' }, 'test', 'bj', 'glute-bridge', 'glute-bridge')).toEqual({});
  });

  it('undo removes the swap the line shows', () => {
    const s = { 'trap-bar-deadlift': 'kettlebell-deadlift', 'bj:trap-bar-deadlift': 'romanian-deadlift' };
    expect(clearSwap(s, 'bj', 'trap-bar-deadlift')).toEqual({ 'trap-bar-deadlift': 'kettlebell-deadlift' });
    expect(clearSwap(s, 'dl', 'trap-bar-deadlift')).toEqual({ 'bj:trap-bar-deadlift': 'romanian-deadlift' });
  });

  it('plan lines show the swap and what it replaced', () => {
    const s = { 'trap-bar-deadlift': 'kettlebell-deadlift' };
    const l = planLine(lib, 'Trap bar deadlift 4×5 at 85%', 'dl', s);
    expect(l.text).toBe('Kettlebell deadlift 4×5 at 85%');
    expect(l.planText).toBe('Trap bar deadlift 4×5 at 85%');
    expect(l.baseId).toBe('trap-bar-deadlift');
    expect(l.exerciseId).toBe('kettlebell-deadlift');
    expect(l.swapped?.from.id).toBe('trap-bar-deadlift');
    expect(planLine(lib, 'Max reps in 10 min', 'pull', s)).toMatchObject({ baseId: null, swapped: null });
  });

  it('workouts use swaps, skip duplicates they make, and never swap "Keep L4" lines', () => {
    const w = buildWorkouts(v1, null, { 'goblet-squat': 'bodyweight-squat' });
    const leg = w.find((x) => x.name === 'Leg Day')!;
    const texts = leg.blocks.flatMap((b) => b.lines.map((l) => l.text));
    expect(texts).not.toContain('Goblet squat 3×8');
    expect(texts.filter((t) => t === 'Bodyweight squats 3×8')).toHaveLength(1);
    expect(new Set(texts.map((t) => t.toLowerCase())).size).toBe(texts.length);
  });

  it('finds the other tests that use an exercise', () => {
    expect(otherTestsUsing(lib, v1, 'dl', 'trap-bar-deadlift')).toEqual(['bj']);
    expect(otherTestsUsing(lib, v1, 'sled', 'goblet-squat').sort()).toEqual(['bj']);
    expect(otherTestsUsing(lib, v1, 'plank', 'hollow-hold')).toEqual([]);
  });

  it('cleans saved swaps from an unknown or newer app', () => {
    expect(cleanSwaps(lib, null)).toEqual({});
    expect(
      cleanSwaps(lib, {
        'trap-bar-deadlift': 'kettlebell-deadlift',
        'dl:gone': 'kettlebell-deadlift',
        dips: 'gone',
        plank: 4,
      }),
    ).toEqual({ 'trap-bar-deadlift': 'kettlebell-deadlift' });
  });

  it('summarises swaps for the coach, everywhere first', () => {
    const out = swapSummary(lib, v1, {
      'sled:sled-push': 'bulgarian-split-squat',
      'trap-bar-deadlift': 'kettlebell-deadlift',
      'bj:glute-bridge': 'glute-bridge',
    });
    expect(out.map((x) => [x.from.id, x.to.id, x.testName])).toEqual([
      ['trap-bar-deadlift', 'kettlebell-deadlift', null],
      ['sled-push', 'bulgarian-split-squat', v1.tests.sled.name],
    ]);
  });

  it('the rules allow as many swaps as the app writes', () => {
    expect(MAX_SWAPS).toBe(60);
  });
});

describe('exercise glossary and animations', () => {
  it('a swapped-in exercise is tappable, with its explanation', () => {
    const g = glossaryFor(v1);
    expect(glossaryFor(v1)).toBe(g); // cached, so tokenize can cache too
    const spans = tokenize('Pike push-ups 3×8', g);
    expect(spans[0]).toMatchObject({ kind: 'term', text: 'Pike push-ups' });
  });

  it('the coach’s bodyweight list all have animations', () => {
    const list = [
      'bodyweight-squat', 'forward-lunge', 'sumo-squat', 'reverse-lunge-to-squat', 'push-up', 'pike-push-up',
      'downward-dog', 'plank-shoulder-tap', 'close-grip-push-up', 'reverse-snow-angel', 'superman',
      'superman-pull-back', 'glute-bridge', 'dead-bug', 'bicycle-crunch', 'flutter-kick', 'plank-up-down', 'plank',
    ];
    for (const id of list) {
      expect(lib.get(id)).not.toBeNull();
      expect([id, exerciseAnimationFor(id) !== null]).toEqual([id, true]);
    }
  });

  it('a glossary exercise with an animation shows it instead of photos', () => {
    const push = glossaryFor(v1).find((g) => g.term === 'Push-ups')!;
    expect(push.animation).toBeTruthy();
  });

  it('exercises that look like a test reuse its animation', () => {
    expect(exerciseAnimationFor('trap-bar-deadlift')).not.toBeNull();
    expect(exerciseAnimationFor('plank')).not.toBeNull();
  });

  it('every exercise added for swapping has an explanation', () => {
    const explainedByVersion = new Set(
      glossaryFor(v1)
        .filter((g) => g.explanation)
        .map((g) => g.term.toLowerCase()),
    );
    for (const e of CATALOGUE.filter((x) => !planLines().some((p) => lib.find(p.line)?.exercise.id === x.id))) {
      if (['bench-press', 'pull-up'].includes(e.id)) continue; // tests, explained by their own (i) sheet
      expect([e.id, explainedByVersion.has(e.name.toLowerCase())]).toEqual([e.id, true]);
    }
  });
});

describe('picker filters', () => {
  const items = [
    { id: 'a', title: 'Sumo squats', keywords: 'wide squats', tags: ['lower', 'similar'] },
    { id: 'b', title: 'Push-ups', tags: ['upper'] },
  ];
  it('shows only the chosen chip, and searches other names', () => {
    expect(filterPickItems(items, '', false, 'similar').items.map((i) => i.id)).toEqual(['a']);
    expect(filterPickItems(items, '', false, '').items).toHaveLength(2);
    expect(filterPickItems(items, 'wide', false, '').items.map((i) => i.id)).toEqual(['a']);
    expect(filterPickItems(items, 'push', false, 'lower').items).toEqual([]);
  });
});
