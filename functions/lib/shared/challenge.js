"use strict";
// Challenge dates and plan maths, shared by the app (src/lib/challenge.ts
// re-exports it) and the Cloud Functions. No imports, so both sides can use it
// as is. Dates are Toronto calendar dates, 'YYYY-MM-DD'.
Object.defineProperty(exports, "__esModule", { value: true });
exports.NUDGE_EVERY = exports.NUDGE_DAILY_GAP = exports.weekdayOf = exports.lengthOf = exports.daysBetween = exports.addDays = exports.isDate = exports.MAX_EXERCISES = exports.MAX_DAYS = exports.MIN_DAYS = exports.DEFAULT_REST_DAYS = exports.PART_WEIGHTS = void 0;
exports.planTargets = planTargets;
exports.namesLine = namesLine;
exports.shortDate = shortDate;
exports.rangeLabel = rangeLabel;
exports.nudgeFor = nudgeFor;
/**
 * How hard each quarter of a challenge is, relative to the others: the first
 * two start easy, the third is the big one, the last eases off. The challenge
 * is split into 4 equal parts by day, whatever its length. Changing these
 * changes challenges saved after the change; saved ones keep their `targets`.
 */
exports.PART_WEIGHTS = [0.6, 0.8, 1.5, 1.1];
/** Daily numbers are rounded to this, so they read like a coach wrote them. */
const STEP = 5;
/** Rest days when a coach sets up a new challenge: Wednesday and Saturday (0 = Sunday). */
exports.DEFAULT_REST_DAYS = [3, 6];
/** A challenge lasts 7 to 62 days, both dates included. */
exports.MIN_DAYS = 7;
exports.MAX_DAYS = 62;
/** Exercises in one challenge. */
exports.MAX_EXERCISES = 6;
const isDate = (s) => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s);
exports.isDate = isDate;
const toUtc = (date) => {
    const [y, m, d] = date.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
};
const fromUtc = (ms) => new Date(ms).toISOString().slice(0, 10);
/** '2027-01-30' + 3 → '2027-02-02'; works backwards too. */
const addDays = (date, n) => fromUtc(toUtc(date) + n * 86400000);
exports.addDays = addDays;
/** Days from `a` to `b`: '2027-01-01' → '2027-01-03' is 2. */
const daysBetween = (a, b) => Math.round((toUtc(b) - toUtc(a)) / 86400000);
exports.daysBetween = daysBetween;
/** How many days a challenge lasts, both dates included. */
const lengthOf = (start, end) => (0, exports.daysBetween)(start, end) + 1;
exports.lengthOf = lengthOf;
/** 0 = Sunday … 6 = Saturday. */
const weekdayOf = (date) => new Date(toUtc(date)).getUTCDay();
exports.weekdayOf = weekdayOf;
/**
 * The reps for each day from `start` to `end` (index 0 = the start). Rest days
 * get 0; every other day gets its share of `goal` by its part's weight,
 * rounded to 5, and the last workout days are nudged so it adds up to exactly
 * `goal`. Every day a rest day (or a goal of 0): all zeros.
 */
function planTargets(start, end, goal, restDays) {
    const n = Math.max(0, (0, exports.lengthOf)(start, end));
    const part = (i) => Math.min(3, Math.floor((i * 4) / n));
    const out = new Array(n).fill(0);
    const work = [];
    for (let i = 0; i < n; i++)
        if (!restDays.includes((0, exports.weekdayOf)((0, exports.addDays)(start, i))))
            work.push(i);
    if (!work.length || !(goal > 0))
        return out;
    const weightSum = work.reduce((a, i) => a + exports.PART_WEIGHTS[part(i)], 0);
    for (const i of work)
        out[i] = Math.round((goal * exports.PART_WEIGHTS[part(i)]) / weightSum / STEP) * STEP;
    // Rounding leaves it a little over or under: take it from (or give it to)
    // the last workout days, a step each, going backwards.
    let diff = goal - out.reduce((a, b) => a + b, 0);
    for (let k = work.length - 1, tries = 0; diff !== 0 && tries < work.length * 1000; tries++) {
        const step = Math.abs(diff) >= STEP ? STEP * Math.sign(diff) : diff;
        const i = work[k];
        if (out[i] + step >= 0) {
            out[i] += step;
            diff -= step;
        }
        k = (k - 1 + work.length) % work.length;
    }
    return out;
}
/** 'push-ups', 'squats' → "Push-ups & squats"; three or more → "Push-ups, squats & lunges". */
function namesLine(names) {
    const lower = names.map((n, i) => (i === 0 ? n : n.toLowerCase()));
    if (lower.length <= 1)
        return lower[0] ?? '';
    return `${lower.slice(0, -1).join(', ')} & ${lower[lower.length - 1]}`;
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** '2027-01-05' → '5 Jan'. */
function shortDate(date) {
    const [, m, d] = date.split('-').map(Number);
    return `${d} ${MONTHS[m - 1]}`;
}
/** '8 Dec – 4 Jan', or '1 – 30 Nov' within one month. */
function rangeLabel(start, end) {
    if (start.slice(0, 7) === end.slice(0, 7))
        return `${Number(start.slice(8))} – ${shortDate(end)}`;
    return `${shortDate(start)} – ${shortDate(end)}`;
}
/** Daily nudges stop after this many missed workout days; then one every `NUDGE_EVERY`. */
exports.NUDGE_DAILY_GAP = 2;
exports.NUDGE_EVERY = 3;
/**
 * The 7 pm "do today's reps" push for one member, or null for none. One a day
 * at most, and none on a rest day, once they've logged anything today, or
 * outside the challenge. Someone who has gone quiet hears from us less: every
 * day while they've missed up to two workout days, then every third missed
 * workout day (the last day of the challenge always gets one). `days` is the entry's reps per exercise and date.
 */
function nudgeFor(c, days, today) {
    if (today < c.start || today > c.end)
        return null;
    const idx = (0, exports.daysBetween)(c.start, today);
    const planOn = (i) => c.exercises.reduce((a, x) => a + (Number(x.targets[i]) || 0), 0);
    if (planOn(idx) <= 0)
        return null;
    const loggedOn = (date) => c.exercises.some((_, ex) => (Number(days?.[String(ex)]?.[date]) || 0) > 0);
    if (loggedOn(today))
        return null;
    // Workout days missed since they last logged anything (or since the start).
    let missed = 0;
    let started = false;
    for (let i = idx - 1; i >= 0; i--) {
        if (loggedOn((0, exports.addDays)(c.start, i))) {
            started = true;
            break;
        }
        if (planOn(i) > 0)
            missed++;
    }
    const lastDay = today === c.end;
    if (!lastDay && missed > exports.NUDGE_DAILY_GAP && missed % exports.NUDGE_EVERY !== 0)
        return null;
    // Workout days in a row up to yesterday; rest days don't break it.
    let streak = 0;
    for (let i = idx - 1; i >= 0; i--) {
        if (planOn(i) <= 0)
            continue;
        if (!loggedOn((0, exports.addDays)(c.start, i)))
            break;
        streak++;
    }
    const parts = c.exercises
        .map((x) => ({ n: Number(x.targets[idx]) || 0, name: x.name.toLowerCase() }))
        .filter((p) => p.n > 0)
        .map((p) => `${p.n.toLocaleString('en-CA')} ${p.name}`);
    const plan = parts.length <= 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
    const title = c.name.trim() || namesLine(c.exercises.map((x) => x.name)) || 'Challenge';
    if (lastDay)
        return { title: `Last day of ${title}`, body: `Today: ${plan}. Finish strong.` };
    if (streak >= 2)
        return { title: 'Keep your streak going 🔥', body: `${streak} workout days in a row. Today: ${plan}.` };
    if (!started)
        return { title: `${title} is on`, body: `Today's plan: ${plan}. A few minutes is enough to start.` };
    if (missed > 0)
        return { title: 'Pick it back up today', body: `Today's plan: ${plan}. Missed days can be caught up a bit at a time.` };
    return { title: "Today's reps", body: `${plan} on the plan today.` };
}
//# sourceMappingURL=challenge.js.map