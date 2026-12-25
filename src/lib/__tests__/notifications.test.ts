import { notificationFix } from '../notifications';

describe('notificationFix', () => {
  it('shows nothing when the phone allows it and the app switch is on', () => {
    expect(notificationFix({ granted: true, canAskAgain: true }, true)).toBeNull();
    expect(notificationFix({ granted: true, canAskAgain: false }, true)).toBeNull();
  });
  it('sends someone who said no to the phone’s Settings', () => {
    expect(notificationFix({ granted: false, canAskAgain: false }, true)).toBe('phoneSettings');
    expect(notificationFix({ granted: false, canAskAgain: false }, false)).toBe('phoneSettings');
  });
  it('asks again when the phone still can', () => {
    expect(notificationFix({ granted: false, canAskAgain: true }, true)).toBe('ask');
  });
  it('points to the app’s own Settings when only its switch is off', () => {
    expect(notificationFix({ granted: true, canAskAgain: true }, false)).toBe('appSettings');
  });
});
