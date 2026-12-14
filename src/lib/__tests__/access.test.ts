import { accessLine, accessOf } from '../access';

describe('accessOf', () => {
  it('gives members from before the switches both', () => {
    expect(accessOf({})).toEqual({ benchmark: true, challenge: true });
    expect(accessOf({ access: null })).toEqual({ benchmark: true, challenge: true });
  });

  it('reads each switch', () => {
    expect(accessOf({ access: { benchmark: false } })).toEqual({ benchmark: false, challenge: true });
    expect(accessOf({ access: { benchmark: true, challenge: false } })).toEqual({ benchmark: true, challenge: false });
  });

  it('always gives coaches everything', () => {
    expect(accessOf({ isAdmin: true, access: { benchmark: false, challenge: false } })).toEqual({
      benchmark: true,
      challenge: true,
    });
  });
});

it('describes access in one line', () => {
  expect(accessLine({ benchmark: true, challenge: true })).toBe('Benchmark · Challenge');
  expect(accessLine({ benchmark: false, challenge: true })).toBe('Challenge only');
  expect(accessLine({ benchmark: true, challenge: false })).toBe('Benchmark only');
  expect(accessLine({ benchmark: false, challenge: false })).toBe('No access yet');
});
