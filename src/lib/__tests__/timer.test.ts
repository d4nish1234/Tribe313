import {
  beepBetween,
  countdownAt,
  countdownBeeps,
  formatSeconds,
  formatStopwatch,
  stopwatchSeconds,
} from '../timer';

describe('stopwatch', () => {
  it('shows minutes, seconds and tenths', () => {
    expect(formatStopwatch(0)).toBe('0:00.0');
    expect(formatStopwatch(65_340)).toBe('1:05.3');
    expect(formatStopwatch(-5)).toBe('0:00.0');
  });
  it('logs whole seconds held', () => {
    expect(stopwatchSeconds(65_900)).toBe(65);
    expect(stopwatchSeconds(999)).toBe(0);
  });
});

describe('countdown', () => {
  it('counts 3-2-1 first, then the time, then is done', () => {
    expect(countdownAt(0, 60)).toEqual({ phase: 'ready', left: 3 });
    expect(countdownAt(2_500, 60)).toEqual({ phase: 'ready', left: 1 });
    expect(countdownAt(3_000, 60)).toEqual({ phase: 'running', left: 60 });
    expect(countdownAt(3_001, 60)).toEqual({ phase: 'running', left: 60 });
    expect(countdownAt(62_500, 60)).toEqual({ phase: 'running', left: 1 });
    expect(countdownAt(63_000, 60)).toEqual({ phase: 'done' });
  });
  it('formats seconds as m:ss', () => {
    expect(formatSeconds(60)).toBe('1:00');
    expect(formatSeconds(9)).toBe('0:09');
  });
  it('beeps on the lead-in, Go, the last 3 seconds and the end', () => {
    expect(countdownBeeps(60)).toEqual([
      [0, 'short'],
      [1000, 'short'],
      [2000, 'short'],
      [3000, 'long'],
      [60000, 'short'],
      [61000, 'short'],
      [62000, 'short'],
      [63000, 'long'],
    ]);
  });
  it('finds the beep due between two ticks, once', () => {
    const s = countdownBeeps(60);
    expect(beepBetween(s, 2_950, 3_050)).toBe('long');
    expect(beepBetween(s, 3_050, 3_150)).toBeNull();
    expect(beepBetween(s, 59_990, 60_000)).toBe('short');
    // A slow tick that skips past two beeps plays the long one.
    expect(beepBetween(s, 61_500, 63_100)).toBe('long');
    // The first beep is played by Start itself, not a tick.
    expect(beepBetween(s, 0, 50)).toBeNull();
  });
});
