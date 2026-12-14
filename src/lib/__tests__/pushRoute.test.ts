import { routeForPush } from '../pushRoute';

const member = { isAdmin: false, challenge: true };
const coach = { isAdmin: true, challenge: true };

describe('routeForPush', () => {
  it('opens the Challenge tab from a new-challenge push', () => {
    expect(routeForPush({ type: 'challenge', id: 'c1' }, member)).toBe('/challenge');
  });

  it('stays put when the member does not have challenges', () => {
    expect(routeForPush({ type: 'challenge' }, { isAdmin: false, challenge: false })).toBeNull();
  });

  it('opens the Challenges list for a coach reminder, coaches only', () => {
    expect(routeForPush({ type: 'challengeSetup' }, coach)).toBe('/admin/challenges');
    expect(routeForPush({ type: 'challengeSetup' }, member)).toBeNull();
  });

  it('ignores other pushes and missing or odd data', () => {
    expect(routeForPush({ type: 'event', eventId: 'e1' }, coach)).toBeNull();
    expect(routeForPush(undefined, coach)).toBeNull();
    expect(routeForPush(null, coach)).toBeNull();
    expect(routeForPush('challenge', coach)).toBeNull();
  });
});
