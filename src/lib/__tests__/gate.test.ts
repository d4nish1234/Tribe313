import { gateScreen } from '../gate';
import { TERMS_VERSION } from '../terms';
import type { UserStatus } from '../../types';

const at = (status: string, termsVersion: number | undefined = TERMS_VERSION) =>
  gateScreen({ signedIn: true, emailVerified: true, appUser: { status: status as UserStatus, termsVersion } });

describe('gateScreen', () => {
  it('signs in, then verifies, then waits for the profile', () => {
    expect(gateScreen({ signedIn: false, emailVerified: false, appUser: null })).toBe('/login');
    expect(gateScreen({ signedIn: true, emailVerified: false, appUser: null })).toBe('/verify');
    expect(gateScreen({ signedIn: true, emailVerified: true, appUser: null })).toBeNull();
  });

  it('only lets approved members in', () => {
    expect(at('approved')).toBe('/training');
    expect(at('pending')).toBe('/pending');
    expect(at('dismissed')).toBe('/dismissed');
    expect(at('evicted')).toBe('/evicted');
    expect(at('something-new')).toBe('/pending');
  });

  it('asks for the waiver, but not from someone who was turned away', () => {
    expect(at('approved', 0)).toBe('/terms');
    expect(at('pending', 0)).toBe('/terms');
    expect(at('dismissed', 0)).toBe('/dismissed');
    expect(at('evicted', 0)).toBe('/evicted');
  });
});
