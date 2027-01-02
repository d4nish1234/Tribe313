import { format, parseISO } from 'date-fns';

/**
 * The one way dates are written in the app: day first, short month. Takes a
 * 'YYYY-MM-DD' date, or a Date (read on the phone's clock).
 */
type When = string | Date;
// parseISO reads a date-only string as local midnight, so the day never shifts.
const toDate = (d: When) => (typeof d === 'string' ? parseISO(d) : d);

/** "Tue, 5 Jan 2027". */
export const fullDate = (d: When) => format(toDate(d), 'EEE, d MMM yyyy');

/** "Tue, 5 Jan": for dates close to now. */
export const dayDate = (d: When) => format(toDate(d), 'EEE, d MMM');

/** "5 Jan", or "5 Jan 2027" with the year. Same as the pushes' `shortDate` in functions/src/shared/challenge.ts. */
export const shortDate = (d: When, withYear = false) => format(toDate(d), withYear ? 'd MMM yyyy' : 'd MMM');

/** "8:00 AM". */
export const timeOfDay = (d: Date) => format(d, 'h:mm a');

/** "Tue, 5 Jan · 8:00 AM". */
export const dateAndTime = (d: Date) => `${dayDate(d)} · ${timeOfDay(d)}`;
