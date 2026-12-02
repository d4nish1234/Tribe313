import { keepNewDraft } from '../drafts';

describe('keepNewDraft', () => {
  it('keeps an unsent benchmark however old it is', () => {
    expect(keepNewDraft({ unsent: true, writtenOn: '2026-11-20' }, '2026-12-02')).toBe(true);
  });

  it('drops a leftover from before Submit once the day is over', () => {
    expect(keepNewDraft({ writtenOn: '2026-11-20' }, '2026-12-02')).toBe(false);
    expect(keepNewDraft({}, '2026-12-02')).toBe(false);
  });

  it('keeps a leftover from today (the old rule)', () => {
    expect(keepNewDraft({ writtenOn: '2026-12-02' }, '2026-12-02')).toBe(true);
  });

  it('has nothing to keep without a draft', () => {
    expect(keepNewDraft(null, '2026-12-02')).toBe(false);
  });
});
