import type { LibraryEntry } from '../shared/workout';

/** One "raw" section as the model would send it (cleanRead tidies it). */
interface RawSection {
  title: string;
  note: string;
  items: { name: string; dose: string; exerciseId: string | null; sure: boolean; written: string }[];
}

const HEADING = /^(warm[\s-]?up|main|finish(er)?|cool[\s-]?down|strength|conditioning|core)\b/i;
const ROUNDS = /^(\d+)\s*rounds?\b/i;

/**
 * A stand-in for Gemini on the local emulator: one exercise per line, a
 * heading line starts a section, and a name matches the library only when it
 * equals a name or other name. Photos get a fixed sample, so the photo flow
 * can be tried too. Never used in production.
 */
export function fakeRead(text: string, files: number, library: LibraryEntry[]): { sections: RawSection[] } {
  const find = (name: string) => {
    const n = name.toLowerCase().replace(/s$/, '');
    return (
      library.find((e) => [e.name, ...e.aliases].some((x) => x.toLowerCase().replace(/s$/, '') === n)) ?? null
    );
  };
  const lines = text ? text.split('\n') : files ? SAMPLE : [];
  const sections: RawSection[] = [];
  let cur: RawSection | null = null;
  for (const line of lines.map((l) => l.trim()).filter(Boolean)) {
    const rounds = ROUNDS.exec(line);
    if (HEADING.test(line) || rounds || line.endsWith(':')) {
      cur = {
        title: rounds ? 'Main' : line.replace(/:$/, ''),
        note: rounds ? `${rounds[1]} rounds` : '',
        items: [],
      };
      sections.push(cur);
      continue;
    }
    if (!cur) {
      cur = { title: '', note: '', items: [] };
      sections.push(cur);
    }
    // "15 air squats", "leg swings x10 each", "400m easy jog"
    const m = /^([\d.]+\s*(?:m|km|s|sec|min|x)?\b)?\s*(.*?)\s*((?:x\s*)?[\d.]+\s*(?:m|km|s|sec|min|reps?)?(?:\s+each(?:\s+side)?)?)?$/i.exec(
      line,
    );
    const name = (m?.[2] || line).replace(/^\w/, (c) => c.toUpperCase());
    const dose = [m?.[1], m?.[3]].filter(Boolean).join(' ').replace(/^x\s*/i, '');
    const lib = find(name);
    cur.items.push({ name, dose, exerciseId: lib?.id ?? null, sure: true, written: line });
  }
  return { sections };
}

const SAMPLE = ['Warm-up', '400m easy jog', 'leg swings x10 each', '3 rounds', '800m run', '15 push-ups', '30s plank'];
