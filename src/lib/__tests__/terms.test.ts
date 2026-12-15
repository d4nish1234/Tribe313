import { TERMS_VERSION, WAIVER, needsTerms, termsAcceptance } from '../terms';

describe('needsTerms', () => {
  it('asks members who never agreed', () => {
    expect(needsTerms({})).toBe(true);
    expect(needsTerms({ termsVersion: null })).toBe(true);
  });

  it('asks again after the version goes up', () => {
    expect(needsTerms({ termsVersion: TERMS_VERSION - 1 })).toBe(true);
  });

  it('lets through anyone on the current version or later', () => {
    expect(needsTerms({ termsVersion: TERMS_VERSION })).toBe(false);
    expect(needsTerms({ termsVersion: TERMS_VERSION + 1 })).toBe(false);
  });

  it('waits while the user doc is still loading', () => {
    expect(needsTerms(null)).toBe(false);
    expect(needsTerms(undefined)).toBe(false);
  });
});

describe('termsAcceptance', () => {
  it('saves the current version, the time and the age confirmation', () => {
    expect(termsAcceptance('now')).toEqual({ termsVersion: TERMS_VERSION, termsAcceptedAt: 'now', adultConfirmed: true });
  });

  it('is what needsTerms checks', () => {
    expect(needsTerms(termsAcceptance('now'))).toBe(false);
  });
});

describe('WAIVER', () => {
  it('has a title and body for every section', () => {
    for (const s of WAIVER.sections) {
      expect(s.title.trim()).not.toBe('');
      expect(s.body.trim()).not.toBe('');
    }
  });
});
