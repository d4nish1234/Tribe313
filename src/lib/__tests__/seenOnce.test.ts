import AsyncStorage from '@react-native-async-storage/async-storage';
import { firstTime, hasSeen, markSeenOnce, seenKey, seenThisSession } from '../seenOnce';

// Hoisted above the imports by jest.
jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('seen once flags', () => {
  it('keeps the old keys for training setup and New challenge', () => {
    expect(seenKey('u', 'training-setup')).toBe('onboarding:done:u');
    expect(seenKey('u', 'challenge:abc')).toBe('challenge:seen:u:abc');
    expect(seenKey('u', 'guide:carpool')).toBe('seen:guide:carpool:u');
  });

  it('is per account and topic, and remembered once set', async () => {
    expect(await hasSeen('a', 'guide:carpool')).toBe(false);
    await markSeenOnce('a', 'guide:carpool');
    expect(seenThisSession('a', 'guide:carpool')).toBe(true);
    expect(await hasSeen('a', 'guide:carpool')).toBe(true);
    expect(await hasSeen('b', 'guide:carpool')).toBe(false);
    expect(await hasSeen('a', 'guide:benchmark')).toBe(false);
  });

  it('reads a flag saved by the old full-screen onboarding', async () => {
    await AsyncStorage.setItem('onboarding:done:c', '2026-11-21');
    expect(seenThisSession('c', 'training-setup')).toBe(false);
    expect(await hasSeen('c', 'training-setup')).toBe(true);
  });

  it('counts as seen when storage can’t be read', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('nope'));
    expect(await hasSeen('d', 'guide:carpool')).toBe(true);
  });

  it('says first time once, even for two calls at the same moment', async () => {
    const [one, two] = await Promise.all([firstTime('e', 'guide:benchmark'), firstTime('e', 'guide:benchmark')]);
    expect([one, two].sort()).toEqual([false, true]);
    expect(await firstTime('e', 'guide:benchmark')).toBe(false);
  });
});
