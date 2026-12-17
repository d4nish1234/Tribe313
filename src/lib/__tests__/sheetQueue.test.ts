import { createSheetQueue } from '../sheetQueue';

describe('sheet queue', () => {
  it('shows one at a time, in the order asked', () => {
    const q = createSheetQueue();
    q.request('a');
    q.request('b');
    expect(q.current()).toBe('a');
    q.release('a');
    expect(q.current()).toBe('b');
    q.release('b');
    expect(q.current()).toBeNull();
  });

  it('ignores a second ask and a release of something not waiting', () => {
    const q = createSheetQueue();
    const seen: (string | null)[] = [];
    q.subscribe(() => seen.push(q.current()));
    q.request('a');
    q.request('a');
    q.release('x');
    expect(seen).toEqual(['a']);
  });

  it('puts `next` straight after the one showing', () => {
    const q = createSheetQueue();
    q.request('setup');
    q.request('challenge');
    q.request('guide', { next: true });
    q.release('setup');
    expect(q.current()).toBe('guide');
    q.release('guide');
    expect(q.current()).toBe('challenge');
  });

  it('shows `next` at once when nothing is showing', () => {
    const q = createSheetQueue();
    q.request('guide', { next: true });
    expect(q.current()).toBe('guide');
  });

  it('lets a waiting sheet leave the line without showing', () => {
    const q = createSheetQueue();
    q.request('a');
    q.request('b');
    q.release('b');
    q.release('a');
    expect(q.current()).toBeNull();
  });
});
