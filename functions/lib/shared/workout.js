"use strict";
// A run's workout: the exercise list coaches add to an event. Shared by the
// Cloud Function that reads a workout (readWorkout) and the app, which
// re-exports it from src/lib/workout.ts. No imports, so both can use it.
Object.defineProperty(exports, "__esModule", { value: true });
exports.WORKOUT_FILE_TYPES = exports.WORKOUT_LIMITS = void 0;
exports.cleanRead = cleanRead;
/** Caps on what's read and saved, so one workout can't grow without end. */
exports.WORKOUT_LIMITS = {
    sections: 12,
    items: 60,
    title: 40,
    note: 60,
    name: 80,
    dose: 80,
    /** Pasted text, in characters. */
    text: 8000,
    /** Photos or files per read. */
    files: 6,
    /** All files together, base64 characters. Callable requests stop at 10 MB. */
    base64: 8_500_000,
};
/** File types the reader takes. */
exports.WORKOUT_FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const str = (v, max) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
/**
 * Whatever the model sent, made safe to show: trimmed and capped strings, no
 * empty items or sections, at most the limits. An exerciseId not in the
 * library is dropped (the item becomes text only), and a library match takes
 * the library's name. `makeId` gives each section and item its id.
 */
function cleanRead(raw, library, makeId) {
    const byId = new Map(library.map((e) => [e.id, e]));
    const rawSections = Array.isArray(raw?.sections)
        ? raw.sections
        : [];
    const sections = [];
    let count = 0;
    for (const s of rawSections) {
        if (sections.length >= exports.WORKOUT_LIMITS.sections || count >= exports.WORKOUT_LIMITS.items)
            break;
        const items = [];
        for (const it of Array.isArray(s?.items) ? s.items : []) {
            if (count >= exports.WORKOUT_LIMITS.items)
                break;
            const lib = typeof it?.exerciseId === 'string' ? byId.get(it.exerciseId) : undefined;
            const name = lib ? lib.name : str(it?.name, exports.WORKOUT_LIMITS.name);
            if (!name)
                continue;
            const written = str(it?.written, exports.WORKOUT_LIMITS.name) || name;
            items.push({
                id: makeId(),
                name,
                dose: str(it?.dose, exports.WORKOUT_LIMITS.dose),
                exerciseId: lib ? lib.id : null,
                check: it?.sure === false ? written : null,
            });
            count++;
        }
        if (items.length === 0)
            continue;
        sections.push({
            id: makeId(),
            title: str(s?.title, exports.WORKOUT_LIMITS.title),
            note: str(s?.note, exports.WORKOUT_LIMITS.note),
            items,
        });
    }
    return { sections };
}
//# sourceMappingURL=workout.js.map