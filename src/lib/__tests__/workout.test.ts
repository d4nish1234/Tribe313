import {
  appendRead,
  cleanRead,
  draftFromSaved,
  putItem,
  removeItem,
  sameWorkout,
  sectionLabel,
  toSaved,
  workoutCounts,
  WORKOUT_LIMITS,
  type ReadItem,
  type ReadWorkout,
} from '../workout';
import { fakeRead } from '../../../functions/src/workouts/fake';
import { exerciseLibrary } from '@/src/benchmark/exercises';
import { howToFor } from '@/src/benchmark/howTo';

const library = [
  { id: 'push-up', name: 'Push-ups', aliases: ['pushups'] },
  { id: 'plank', name: 'Plank', aliases: [] },
  { id: 'bw-squat', name: 'Bodyweight squats', aliases: ['air squats'] },
];

let n = 0;
const makeId = () => `id${n++}`;

const item = (over: Partial<ReadItem> = {}): ReadItem => ({
  id: makeId(),
  name: 'Push-ups',
  dose: '10 reps',
  exerciseId: 'push-up',
  check: null,
  ...over,
});

describe('cleanRead', () => {
  it('keeps library matches, using the library name', () => {
    const r = cleanRead(
      {
        sections: [
          {
            title: ' Main ',
            note: '3 rounds',
            items: [{ name: 'pushups', dose: '10', exerciseId: 'push-up', sure: true, written: '10 pushups' }],
          },
        ],
      },
      library,
      makeId,
    );
    expect(r.sections).toHaveLength(1);
    expect(r.sections[0]).toMatchObject({ title: 'Main', note: '3 rounds' });
    expect(r.sections[0].items[0]).toMatchObject({ name: 'Push-ups', exerciseId: 'push-up', check: null });
  });

  it('drops unknown exercise ids, so the item is text only', () => {
    const r = cleanRead(
      { sections: [{ title: '', note: '', items: [{ name: 'Leg swings', dose: '10 each', exerciseId: 'made-up', sure: true }] }] },
      library,
      makeId,
    );
    expect(r.sections[0].items[0]).toMatchObject({ name: 'Leg swings', exerciseId: null });
  });

  it('flags unsure items with what was written', () => {
    const r = cleanRead(
      { sections: [{ title: '', note: '', items: [{ name: 'Plank', dose: '30s', exerciseId: 'plank', sure: false, written: 'plnk 30s' }] }] },
      library,
      makeId,
    );
    expect(r.sections[0].items[0].check).toBe('plnk 30s');
  });

  it('drops empty items and sections, and survives junk', () => {
    expect(cleanRead(null, library, makeId)).toEqual({ sections: [] });
    expect(cleanRead({ sections: 'nope' }, library, makeId)).toEqual({ sections: [] });
    const r = cleanRead(
      { sections: [{ title: 'A', items: [{ name: '  ', exerciseId: null }] }, { title: 'B', items: [{ name: 'Run' }] }] },
      library,
      makeId,
    );
    expect(r.sections.map((s) => s.title)).toEqual(['B']);
    expect(r.sections[0].items[0]).toMatchObject({ name: 'Run', dose: '', exerciseId: null, check: null });
  });

  it('caps the number of items and the length of text', () => {
    const many = Array.from({ length: 100 }, () => ({ name: 'x'.repeat(500), dose: '1' }));
    const r = cleanRead({ sections: [{ title: 'Main', items: many }] }, library, makeId);
    const items = r.sections.flatMap((s) => s.items);
    expect(items).toHaveLength(WORKOUT_LIMITS.items);
    expect(items[0].name).toHaveLength(WORKOUT_LIMITS.name);
  });
});

describe('saving', () => {
  it('toSaved strips check flags and empty sections, and is null when empty', () => {
    const d: ReadWorkout = {
      sections: [
        { id: 'a', title: 'Warm-up', note: '', items: [item({ check: 'pushups 10' })] },
        { id: 'b', title: 'Empty', note: '', items: [] },
      ],
    };
    const saved = toSaved(d)!;
    expect(saved.sections).toHaveLength(1);
    expect(saved.sections[0].items[0]).not.toHaveProperty('check');
    expect(toSaved({ sections: [{ id: 'c', title: '', note: '', items: [] }] })).toBeNull();
  });

  it('round-trips through draftFromSaved and compares equal', () => {
    const d: ReadWorkout = { sections: [{ id: 'a', title: 'Main', note: '3 rounds', items: [item()] }] };
    const back = draftFromSaved(toSaved(d));
    expect(sameWorkout(back, d)).toBe(true);
    expect(sameWorkout(back, removeItem(d, d.sections[0].items[0].id))).toBe(false);
    expect(draftFromSaved(undefined)).toEqual({ sections: [] });
  });
});

describe('editing the draft', () => {
  const base = (): ReadWorkout => ({
    sections: [
      { id: 'w', title: 'Warm-up', note: '', items: [item({ id: 'i1', name: 'Jog', exerciseId: null })] },
      { id: 'm', title: 'Main', note: '', items: [item({ id: 'i2' }), item({ id: 'i3', name: 'Plank' })] },
    ],
  });

  it('appendRead joins sections with the same title and adds the rest', () => {
    const more: ReadWorkout = {
      sections: [
        { id: 'x', title: 'main', note: '3 rounds', items: [item({ id: 'i4' })] },
        { id: 'y', title: 'Finisher', note: '', items: [item({ id: 'i5' })] },
      ],
    };
    const r = appendRead(base(), more);
    expect(r.sections.map((s) => s.title)).toEqual(['Warm-up', 'Main', 'Finisher']);
    expect(r.sections[1].items.map((i) => i.id)).toEqual(['i2', 'i3', 'i4']);
    expect(r.sections[1].note).toBe('3 rounds');
  });

  it('removeItem drops a section it empties, but keeps the last one', () => {
    const r = removeItem(base(), 'i1');
    expect(r.sections.map((s) => s.id)).toEqual(['m']);
    const last = removeItem(removeItem(r, 'i2'), 'i3');
    expect(last.sections).toHaveLength(1);
    expect(last.sections[0].items).toHaveLength(0);
  });

  it('putItem replaces in place and clears check', () => {
    const d = base();
    d.sections[1].items[0].check = 'pushups?';
    const r = putItem(d, 'm', { ...d.sections[1].items[0], dose: '12 reps' });
    expect(r.sections[1].items[0]).toMatchObject({ id: 'i2', dose: '12 reps', check: null });
    expect(r.sections[1].items.map((i) => i.id)).toEqual(['i2', 'i3']);
  });

  it('putItem moves an item to another section, dropping the emptied one', () => {
    const r = putItem(base(), 'm', base().sections[0].items[0]);
    expect(r.sections.map((s) => s.id)).toEqual(['m']);
    expect(r.sections[0].items.map((i) => i.id)).toEqual(['i2', 'i3', 'i1']);
  });

  it('putItem adds new items, making a section when there is none', () => {
    const r = putItem({ sections: [] }, null, item({ id: 'new' }));
    expect(r.sections).toHaveLength(1);
    expect(r.sections[0]).toMatchObject({ title: '', items: [{ id: 'new' }] });
    const r2 = putItem(base(), 'w', item({ id: 'new2' }));
    expect(r2.sections[0].items.map((i) => i.id)).toEqual(['i1', 'new2']);
  });

  it('counts items to check and text-only items', () => {
    const d = base();
    d.sections[1].items[1].check = 'plnk';
    expect(workoutCounts(d)).toEqual({ total: 3, toCheck: 1, textOnly: 1 });
  });

  it('labels sections', () => {
    expect(sectionLabel({ title: 'Main', note: '3 rounds' })).toBe('Main · 3 rounds');
    expect(sectionLabel({ title: '', note: '3 rounds' })).toBe('3 rounds');
    expect(sectionLabel({ title: '', note: '' })).toBe('');
  });
});

describe('fakeRead (local emulator stand-in)', () => {
  it('reads headings, doses and library names line by line', () => {
    const text = 'Warm up\n400m easy jog\nleg swings x10 each\n\n3 ROUNDS\n15 air squats\n10 pushups\nPlank 30s';
    const r = cleanRead(fakeRead(text, 0, library), library, makeId);
    expect(r.sections.map(sectionLabel)).toEqual(['Warm up', 'Main · 3 rounds']);
    expect(r.sections[0].items.map((i) => [i.name, i.dose])).toEqual([
      ['Easy jog', '400m'],
      ['Leg swings', '10 each'],
    ]);
    expect(r.sections[1].items.map((i) => i.exerciseId)).toEqual(['bw-squat', 'push-up', 'plank']);
  });

  it('gives photos a sample list', () => {
    expect(fakeRead('', 2, library).sections.length).toBeGreaterThan(0);
  });
});

describe('howToFor', () => {
  it('explains library exercises and nothing else', () => {
    const lib = exerciseLibrary();
    const plank = lib.all().find((e) => e.name === 'Plank')!;
    expect(howToFor(plank.id)).toMatchObject({ title: 'Plank' });
    expect(howToFor('not-an-exercise')).toBeNull();
    // Every library exercise either has something to show or returns null, never throws.
    for (const e of lib.all()) expect(() => howToFor(e.id)).not.toThrow();
  });
});
