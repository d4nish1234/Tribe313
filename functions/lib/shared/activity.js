"use strict";
// No imports: the app uses this too (src/lib/activity.ts).
Object.defineProperty(exports, "__esModule", { value: true });
exports.KEEP_DAYS = exports.FEATURES = void 0;
exports.expiresAt = expiresAt;
/**
 * The features counted on the coach's Activity screen, as the field names of
 * each `activity/{date}` doc. Adding one: add it here and to the `keys()`
 * list in firestore.rules' `activity` match.
 */
exports.FEATURES = ['training', 'challenge', 'benchmark', 'progress', 'carpool'];
/**
 * Days each `activity/{date}` doc is kept. Firestore deletes it by itself
 * (a TTL policy on `expireAt`, in firestore.indexes.json), usually within a
 * day of that time. Changing it: change it here and in firestore.rules'
 * `activity` match too. Docs already written keep their old `expireAt`.
 */
exports.KEEP_DAYS = 180;
/** When a day's doc expires, in ms: UTC midnight of `date` plus KEEP_DAYS (matches the rules' `dayStart`). */
function expiresAt(date) {
    return Date.parse(`${date}T00:00:00Z`) + exports.KEEP_DAYS * 86_400_000;
}
//# sourceMappingURL=activity.js.map