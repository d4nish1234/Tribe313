import { DEFAULT_CONFIG, canSee, parseConfig } from '../appConfig';

describe('parseConfig', () => {
  it('uses the defaults when there is no doc', () => {
    expect(parseConfig(undefined)).toEqual(DEFAULT_CONFIG);
    expect(parseConfig(null)).toEqual(DEFAULT_CONFIG);
    expect(parseConfig('nope')).toEqual(DEFAULT_CONFIG);
  });

  it('defaults every feature to coaches only', () => {
    expect(DEFAULT_CONFIG).toEqual({ SUNDAY_RUNS: 'coaches', MEMBERS: 'coaches', CHALLENGES: 'coaches' });
  });

  it('takes allowed remote values, field by field', () => {
    expect(parseConfig({ SUNDAY_RUNS: 'everyone' })).toEqual({ ...DEFAULT_CONFIG, SUNDAY_RUNS: 'everyone' });
    expect(parseConfig({ MEMBERS: 'everyone' })).toEqual({ ...DEFAULT_CONFIG, MEMBERS: 'everyone' });
  });

  it('reads the challenges switch', () => {
    expect(parseConfig({ CHALLENGES: 'everyone' }).CHALLENGES).toBe('everyone');
    expect(parseConfig({ CHALLENGES: 'all' }).CHALLENGES).toBe('coaches');
  });

  it('ignores values that are not allowed and unknown or wrongly cased fields', () => {
    const c = parseConfig({ SUNDAY_RUNS: true, MEMBERS: 'Everyone', sundayRuns: 'everyone', somethingElse: 1 });
    expect(c).toEqual(DEFAULT_CONFIG);
    expect('somethingElse' in c).toBe(false);
  });

  it('does not change the defaults', () => {
    parseConfig({ SUNDAY_RUNS: 'everyone' });
    expect(DEFAULT_CONFIG.SUNDAY_RUNS).toBe('coaches');
  });
});

describe('canSee', () => {
  it('always shows coaches', () => {
    expect(canSee('coaches', true)).toBe(true);
    expect(canSee('everyone', true)).toBe(true);
  });

  it('shows members only when the audience is everyone', () => {
    expect(canSee('coaches', false)).toBe(false);
    expect(canSee('everyone', false)).toBe(true);
  });
});
