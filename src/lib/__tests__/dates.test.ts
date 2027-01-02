import { shortDate as pushDate } from '../../../functions/src/shared/challenge';
import { dateAndTime, dayDate, fullDate, shortDate } from '../dates';

describe('dates', () => {
  it('reads a saved date as that day, whatever the phone’s timezone', () => {
    expect(fullDate('2027-01-05')).toBe('Tue, 5 Jan 2027');
    expect(dayDate('2027-01-05')).toBe('Tue, 5 Jan');
    expect(shortDate('2027-01-05')).toBe('5 Jan');
    expect(shortDate('2027-01-05', true)).toBe('5 Jan 2027');
  });

  it('writes a moment on the phone’s clock', () => {
    const at = new Date(2027, 0, 5, 8, 0);
    expect(dateAndTime(at)).toBe('Tue, 5 Jan · 8:00 AM');
    expect(shortDate(at)).toBe('5 Jan');
  });

  it('matches the dates in pushes', () => {
    for (const d of ['2026-12-31', '2027-02-09']) expect(shortDate(d)).toBe(pushDate(d));
  });
});
