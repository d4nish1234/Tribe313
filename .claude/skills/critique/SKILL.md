---
name: critique
description: Review my own changes in 313 Tribe before calling them done, fix what's clearly wrong, and report a short Review. Use after EVERY change, without being asked: features, small follow-ups, fixes found while testing, UI or colour tweaks, rules, Cloud Functions, config. Also use when the user asks "did you review this", "critique your work" or "check your changes".
---

# Critique my changes

The user wants every change reviewed before it's called done, including small follow-ups. Skipping it has let real problems through (a rules time-zone bug that blocked saving, text colours below contrast, a launch flicker). Don't skip it because a change looks small.

## 1. Scope

Find exactly what changed since the last review:

```bash
git status --short
git diff HEAD --stat
git diff HEAD            # read all of it, not just the stat
git ls-files --others --exclude-standard   # new files: read them whole
```

If earlier changes in this session are already committed but weren't reviewed, include them (`git log --oneline -5`, `git show <sha>`). Leave out the user's own unrelated work in the tree, but say it's there.

## 2. Read every hunk against this checklist

Write down each problem you find with its file and line. Ask "what input or moment breaks this?" for each item, not "does it look fine?".

**Correctness**
- Edge cases: empty lists, one item, the maximum (6 exercises, 62 days, 100000 reps), zero, missing fields on old docs.
- Dates: app dates are Toronto (`dateIn`). Rules only know UTC: check what happens between 7 pm and midnight Toronto, and on DST changes.
- App vs rules: anything the app allows must be allowed by `firestore.rules` too, and the other way round. If rules changed, the rules test must cover the new case.
- App vs Cloud Functions: pushes and scheduled jobs must follow the same gates (release switches, member access) as the UI.
- Stale comments and dead code left behind by the change (helpers nothing uses, comments describing the old behaviour).

**Who sees it (release gating)**
- Which users see this after an OTA: coaches, members, pending, demo accounts? Check `config/app` switches (`canSee`) and member access (`useAccess`).
- Defaults for existing users and existing docs (a missing field means what?).
- First launch, offline launch and sign-out/in: does anything flash, freeze or show the defaults first?

**Data and listeners**
- Listeners use `listenQuery` / `listenDoc`, never `onSnapshot`.
- Data can't go stale: a cached empty snapshot, a value read once and never updated, a key that doesn't change when it should.
- Dev-mode double effects and remounts: run-once work must survive mount, unmount, mount.

**Accessibility**
- VoiceOver: no buttons inside a tappable row (`CardRow` with `onPress`), labels say what's on screen, decorative parts hidden, things that move can be stopped.
- Colour contrast: text at least 4.5:1 on its background (3:1 for large or bold 18.66 px+ text and for meaningful graphics). Check every new colour pair:

  ```bash
  python3 -c "
  def L(h):
      r,g,b=[int(h.lstrip('#')[i:i+2],16)/255 for i in (0,2,4)]
      f=lambda c: c/12.92 if c<=0.03928 else ((c+0.055)/1.055)**2.4
      return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)
  import sys; a,b=sys.argv[1:3]; x,y=sorted([L(a),L(b)],reverse=True); print(round((x+0.05)/(y+0.05),2))
  " '#FFFFFF' '#4E7A5C'
  ```
- Text that may not fit: long names, 4-digit numbers, small phones. Android has no `adjustsFontSizeToFit`.

**Project rules (CLAUDE.md)**
- Shared UI (`AppButton`, `CardRow`, `pickOne`…), not Paper's `Button`/`Card`.
- New pushed screen: `Stack.Screen` line in `app/_layout.tsx` and typed routes regenerated.
- Pure logic in `src/lib/` with tests in `__tests__/`.
- Native package added → `version` bumped in `app.config.js`; otherwise it can go by OTA.
- `functions/lib` rebuilt if `functions/src` changed.
- Wording: plain words, they/them for people, "313 Tribe" in anything people see.
- CLAUDE.md updated when behaviour it describes changed.

## 3. Run the checks

```bash
npm test
npx tsc --noEmit 2>&1 | grep "error TS" | grep -v "app/event/\[id\]"   # known: 2 errors there
rm -rf .expo/cache/eslint && npx eslint <changed files>
npm --prefix functions run build          # if functions/src changed
```

If `firestore.rules` changed, run the rules tests on the emulator (CLAUDE.md, Firestore section).

## 4. Fix, then report

Fix everything that's clearly wrong and run the checks again. Don't fix by guessing at the user's intent: ask if the fix changes what the user sees in a way they haven't agreed to.

End the turn with a short **Review** section, in plain words:

- **Fixed:** each problem found and what changed.
- **Left as is:** each known trade-off and why it's acceptable.
- **Not checked:** what wasn't verified, for example "not seen on a phone", "Android not tried".
- The check results (tests, type check, lint, rules tests) as numbers.

Never say a change is done or verified when part of it wasn't checked.
