import { PlainError, errorMessage } from '../errors';

const fb = (code: string, message: string) => Object.assign(new Error(message), { code });

describe('errorMessage', () => {
  beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it('never shows Firebase’s own text', () => {
    expect(errorMessage(fb('permission-denied', 'Missing or insufficient permissions.'), 'Couldn’t save.')).toBe(
      'You don’t have permission to do that.',
    );
    expect(errorMessage(fb('functions/internal', 'INTERNAL'), 'Couldn’t save.')).toBe('Couldn’t save.');
    expect(errorMessage(new TypeError('undefined is not a function'), 'Couldn’t save.')).toBe('Couldn’t save.');
    expect(errorMessage(null, 'Couldn’t save.')).toBe('Couldn’t save.');
  });

  it('explains sign-in and connection problems', () => {
    expect(errorMessage(fb('auth/too-many-requests', 'Firebase: Error'), 'x')).toMatch(/Too many attempts/);
    expect(errorMessage(fb('unavailable', 'client is offline'), 'x')).toMatch(/No connection/);
  });

  it('shows messages we wrote ourselves', () => {
    expect(errorMessage(new PlainError('Camera access is off.'), 'x')).toBe('Camera access is off.');
  });
});
