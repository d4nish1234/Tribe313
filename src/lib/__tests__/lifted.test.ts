import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import {
  OBJECTS,
  TYPICAL_BODYWEIGHT_LB,
  bodyweightFrom,
  compare,
  liftedCard,
  movedLb,
  repJoke,
  repKind,
  shareOf,
} from '../lifted';

const pushUps = { exerciseId: 'push-up', name: 'Push-ups', goal: 500 };
const squats = { exerciseId: 'bodyweight-squat', name: 'Squats', goal: 800 };

describe('objects', () => {
  it('go from lightest to heaviest, with unique ids', () => {
    for (let i = 1; i < OBJECTS.length; i++) expect(OBJECTS[i].lb).toBeGreaterThan(OBJECTS[i - 1].lb);
    expect(new Set(OBJECTS.map((o) => o.id)).size).toBe(OBJECTS.length);
  });

  it('each has a picture, listed in the card component', () => {
    const dir = join(__dirname, '../../../assets/lifted');
    const component = readFileSync(join(__dirname, '../../challenge/components/Lifted.tsx'), 'utf8');
    for (const id of [...OBJECTS.map((o) => o.id), 'trophy']) {
      expect(existsSync(join(dir, `${id}.webp`))).toBe(true);
      expect(component).toContain(`assets/lifted/${id}.webp`);
    }
  });
});

describe('what counts', () => {
  it('knows library exercises and typed names', () => {
    expect(repKind(pushUps)).toBe('push-up');
    expect(repKind({ exerciseId: null, name: 'Burpees' })).toBe('burpee');
    expect(repKind({ exerciseId: null, name: 'Sit-ups' })).toBe('sit-up');
    expect(repKind({ exerciseId: null, name: 'Chin ups' })).toBe('pull-up');
    expect(repKind({ exerciseId: null, name: 'Jump squats' })).toBe('squat');
    expect(repKind({ exerciseId: null, name: 'Walking lunges' })).toBe('lunge');
  });

  it('leaves out weighted lifts and holds', () => {
    expect(repKind({ exerciseId: 'goblet-squat', name: 'Goblet squat' })).toBeNull();
    expect(repKind({ exerciseId: null, name: 'Dumbbell lunges' })).toBeNull();
    expect(repKind({ exerciseId: null, name: 'Plank' })).toBeNull();
    expect(repKind({ exerciseId: null, name: 'Wall sit' })).toBeNull();
  });

  it('gives knee and incline push-ups a smaller share', () => {
    expect(shareOf(pushUps)).toBe(0.64);
    expect(shareOf({ exerciseId: null, name: 'Knee push-ups' })).toBe(0.49);
    expect(shareOf({ exerciseId: 'incline-push-up', name: 'Incline push-ups' })).toBe(0.49);
  });

  it('adds up reps × share × bodyweight', () => {
    expect(movedLb([pushUps], [500], 180)).toBeCloseTo(57600);
    expect(movedLb([pushUps, { exerciseId: null, name: 'Plank' }], [500, 300], 180)).toBeCloseTo(57600);
  });
});

describe('compare', () => {
  it('picks the biggest object there are at least 5 of', () => {
    expect(compare(57600)?.text).toBe('about 12 pickup trucks');
    expect(compare(20000)?.text).toBe('about 7 Honda Civics');
    expect(compare(6000)?.text).toBe('about 5 moose');
  });

  it('falls back to the biggest there is 1 of, then nothing', () => {
    expect(compare(3)?.text).toBe('about 3 lattes');
    expect(compare(1)?.text).toBe('about 1 latte');
    expect(compare(0.5)).toBeNull();
    expect(compare(0)).toBeNull();
  });

  it('handles very big numbers', () => {
    expect(compare(62_000_000)?.text).toBe('about 10 rockets');
  });
});

describe('bodyweight', () => {
  it('uses the latest benchmark, else a typical one', () => {
    expect(
      bodyweightFrom([
        { date: '2026-10-01', bodyweight: 190 },
        { date: '2026-12-01', bodyweight: 185 },
        { date: '2026-12-10', bodyweight: 0 },
      ]),
    ).toEqual({ lb: 185, typical: false });
    expect(bodyweightFrom([])).toEqual({ lb: TYPICAL_BODYWEIGHT_LB, typical: true });
  });
});

describe('the card', () => {
  it('says what was finished, what it weighs and the joke', () => {
    expect(liftedCard([pushUps], [500], 180)).toEqual({
      image: 'pickup',
      title: 'You did all 500 push-ups.',
      weight: 'You lifted the weight of about 12 pickup trucks.',
      joke: 'You should have just filled up the gas and driven them.',
    });
  });

  it('adds up several exercises and never counts past the goal', () => {
    const card = liftedCard([pushUps, squats], [600, 800], 180)!;
    expect(card.title).toBe('You did all 500 push-ups and 800 squats.');
    expect(card.weight).toMatch(/^Altogether, you lifted the weight of about /);
  });

  it('stays upbeat when the challenge ended short', () => {
    expect(liftedCard([pushUps, squats], [320, 0], 180)?.title).toBe('You did 320 push-ups.');
  });

  it('uses a rep joke when nothing had a weight', () => {
    const card = liftedCard([{ exerciseId: null, name: 'Plank', goal: 600 }], [600], 180)!;
    expect(card.image).toBe('trophy');
    expect(card.weight).toBeNull();
    expect(card.joke).toBe('That’s 600 plank. Your muscles will tell you about it tomorrow.');
  });

  it('is null when nothing was logged', () => {
    expect(liftedCard([pushUps], [0], 180)).toBeNull();
  });
});

describe('rep jokes', () => {
  it('has one per kind', () => {
    expect(repJoke(pushUps, 500)).toMatch(/Earth .* 500 times.*t-shirt/);
    expect(repJoke(squats, 1200)).toBe('That’s 1,200 times sitting down with no chair. Chairs are getting nervous.');
  });
});
