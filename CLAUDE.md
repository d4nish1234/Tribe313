# 313 Tribe

The app is called **313 Tribe** (renamed from Tribe313 in 1.2.4). Use "313 Tribe" in anything people see: app text, notifications, store listings, the website. The old name stays in technical IDs that can't change without breaking the live app, so leave these as they are:
- Bundle ID and package `com.tribe313.app` (`.dev` for the dev build). The stores tie the existing app and its users to them.
- `slug: "tribe313"` (links the EAS project and OTA updates) and `scheme: "tribe313"` (deep links).
- Firebase project `tribe-313`, emulator project `demo-tribe313`, the `tribe313` / `tribe313-functions` package names, the repo folder and the `builds/tribe313-*` file names.
- Support page: `https://youngmomins.com/313Tribe/` (`/Tribe313` redirects there). The privacy policy keeps its URL, `/Tribe313-privacy-policy-and-account-deletion/`. The site is in `../TwoStrategy/young-momins-www`.

Expo SDK 54 · expo-router 6 (typed routes) · React Native 0.81 · react-native-paper (MD3, light only) · Firebase JS SDK v12 (Auth, Firestore) · Cloud Functions v2 in `functions/`.

## Checks before calling something done
- After every feature, review your own diff before calling it done, and report what you found. Look for bugs and edge cases, VoiceOver access (no buttons inside a tappable row), stale or frozen data, dev-mode double effects, dead code and missing tests. Fix what's clearly wrong and list what's left as a known trade-off.
- Pure logic goes in `src/lib/` or `src/benchmark/engine/` with tests in `__tests__/`, so it can be tested without rendering screens.
- `npm test`: jest-expo unit tests (`src/**/__tests__/*.test.ts`).
- `npm run tsc` and `npx expo lint`. Two tsc errors and two lint errors in `app/event/[id].tsx` already exist and aren't caused by your change. Anything else is yours to fix.
- `expo lint` caches results in `.expo/cache/eslint` and can report stale errors, or hide real ones, after files change. Run `rm -rf .expo/cache/eslint` first when the result looks wrong.
- A new pushed screen needs its own `<Stack.Screen name="…" options={{ headerShown: true, title: '…', headerBackTitle: 'Back' }} />` line in `app/_layout.tsx`. The root Stack hides headers by default, so without it the screen has no title or Back button.
- Typed routes are stale after adding a screen: run `CI=1 npx expo start --offline` until `.expo/types/router.d.ts` lists the new route, then stop it (macOS has no `timeout` command).
- There's no Prettier config. Don't run `prettier` with its defaults, because it switches the code to double quotes and 80 columns. If you must format, use `npx prettier --single-quote --print-width 110 --trailing-comma all`.

## Native modules, versions and shipping
- `runtimeVersion` uses the `appVersion` policy (`app.config.js`). **Adding or upgrading a package with native code means bumping `version` in `app.config.js`.** Without the bump, `eas update` sends the new JS to old binaries and the app crashes with "Cannot find native module …".
  - JS-only changes can ship by OTA: `eas update --channel production --environment production --message "…"`. **Always pass `--environment production`.** The Firebase keys (`FIREBASE_*`) are EAS environment variables, and without the flag the update's `extra.firebase` is empty. The app then throws on launch in `src/firebase/config.ts`, and expo-updates silently rolls back to the built-in JS, so the update looks like it never arrived.
  - An OTA reaches only store builds whose `version` matches its runtime. Check the store version before blaming the update.
  - To verify a published update, fetch its manifest and check that `extra.expoClient.extra.firebase` has all six keys: `curl -s https://u.expo.dev/<projectId> -H "expo-runtime-version: <version>" -H "expo-platform: ios" -H "expo-channel-name: production" -H "expo-protocol-version: 1" -H "accept: multipart/mixed"`.
  - Native changes need a new store build. The user uploads builds by hand (Transporter for iOS, Play Console for Android), not with `eas submit`.
  - Once a version is released on the App Store, the next store build needs a new `version`.
- After installing a native package, rebuild the local dev client:
  - `cd ios && pod install && cd .. && npx expo run:ios`
  - `npx pod-install` has silently left `ios/Podfile.lock` unchanged before. Check that the new pod is listed in it.
  - `ios/` is gitignored.
- Load optional native modules lazily (`await import('expo-print')` inside the action) so a binary mismatch breaks only that action, not every screen that imports the file.

## Firestore
- After changing `firestore.rules`, test them on the emulator, then deploy with `firebase deploy --only firestore:rules`. The `firebase` CLI is global, not in node_modules, so `npx firebase` fails.
  - Port 8080 is often taken; for one-off rules tests run the emulator on other ports via a throwaway config (`firebase --config <file> …`).
  - The emulator writes `firestore-debug.log` to the working directory. It's gitignored; never commit it.
  - Tests use `@firebase/rules-unit-testing` with `firebase emulators:exec --only firestore --project demo-tribe313 "node test.mjs firestore.rules"`.
- Admins:
  - The UI reads `appUser.isAdmin` from the user doc.
  - Rules read the `admin` token claim. `promoteAdmin` sets both.
  - `AuthContext` force-refreshes the ID token when the two disagree.
- Live listeners: Firestore closes an `onSnapshot` listener for good after an error. Never call `onSnapshot` directly. Use `listenQuery` or `listenDoc` (or `resilient()` for custom cases) from `src/lib/live.ts`, which re-subscribe with backoff so a screen can't freeze until the app restarts.
- Recurring events: admins save an `eventSeries` doc; `functions/src/events/series.ts` keeps its next 5 weeks as ordinary `events` (ids `<seriesId>_<YYYY-MM-DD>`, plus `seriesId`/`seriesDate`/`seriesLabel`). Dates and times are Toronto wall-clock. The date logic lives once in `functions/src/shared/recurrence.ts` (no imports) and the app re-exports it from `src/lib/recurrence.ts`; tests are in `src/lib/__tests__/recurrence.test.ts`. Deleting one date of a series adds it to `skipDates` so it isn't recreated. Series events don't send "New event" pushes or award early-bird; `remindTomorrow` (18:00 Toronto) reminds for every event.
- Local emulators, for trying the app without touching live data:
  - `npm run emulators` starts Auth, Firestore and Functions from `firebase.emulators.json` (Firestore on 8181, Functions on 5001, UI on 4010) with the `demo-tribe313` project. Rules reload on change; Functions run `functions/lib`, so rebuild after editing `functions/src`. Geocode and directions fail locally (no Maps key).
  - `npm run emulators:seed` waits for `onUserCreate` (which writes new users as pending) before writing its own user docs, then adds coach@example.com (admin), member@example.com and pending@example.com, password `demo1234`, with sample benchmarks.
  - Start the app with `npm run start:local` (`EXPO_PUBLIC_USE_EMULATORS=1 expo start --clear`). On a real phone, also set `EXPO_PUBLIC_EMULATOR_HOST` to the Mac's IP. Sign out of any real account first; the emulator doesn't know it.
- Compiled Cloud Functions in `functions/lib` are committed. Rebuild them with `npm --prefix functions run build`, and don't hand-edit them.

## Shared UI (use these, don't restyle per screen)
- Buttons: `AppButton` (`variant` primary/secondary/text, `tone` danger/onDark) and `AppFab`, in `src/components/AppButton.tsx`. Don't use Paper's `Button` or `FAB` directly.
- Lists: `SectionHeader`, `CardBox`, `CardRow` and `ExpandableCard` in `src/components/Cards.tsx`, plus `cardStyles.content` for screen padding. Don't use Paper's `Card` or `List.Item` for lists.
  - A `CardRow` with `onPress` is a single VoiceOver element, so don't put other buttons inside it. Leave `onPress` off when the row has its own buttons.
- Header menu: `HeaderMenu` (`src/components/HeaderMenu.tsx`) is the ☰ on every tab's header. A full-width panel that drops from under the header: Settings for everyone; Admin (carpool locations + approvals, `app/admin/index.tsx`, with a pending-count bubble) and Coach for admins only. New app-wide or admin screens go there, not as per-tab buttons or header icons.
- Search: `matchesWords` in `src/lib/search.ts` is the one search rule: every word must match, in any order, ignoring case and accents.
- Choosing from a list: `await pickOne({...})` or `await pickMany({...})` from `src/lib/picker.ts`. It opens `app/pick.tsx`, a search field over card rows, and returns the chosen ids, or null on Back. Use it instead of building a new picker screen. Its options (`allowCustom`, `selected`, `keywords`, `note`, `filters` chips with item `tags`, …) are documented at the top of the file.

## Unreleased features
- Who sees the Sunday Runs and Members tabs is set in the Firestore doc `config/app`: string fields `SUNDAY_RUNS` and `MEMBERS` (field names are upper snake case), each `"coaches"` (the default) or `"everyone"`. Admins always see both. Edit it in the Firebase console; no build or OTA needed. Defaults and parsing are in `src/lib/appConfig.ts` (`canSee`), read live by `useAppConfig` (cached on the phone for offline). New app-wide switches go there too. Pushes about events aren't gated; keep prod free of events until release.
- There's no Home tab. Training is the first screen (`unstable_settings.initialRouteName`), and sign-in, onboarding and `app/index.tsx` all land on `/training`.

## Leaderboard (`app/(tabs)/leaderboard.tsx`)
- Admin-only tab until release (`href: isAdmin ? undefined : null`), like Sunday Runs; the Settings switch is admin-only too.
- Members can't read each other's benchmarks, so each member's app writes a summary to `leaderboard/{uid}` (`useLeaderboardSync`, mounted in the tabs layout for everyone, so the board is full on release): board name ("Hamza A."), latest score, levels gained, tests done, latest date. Written only when it changed; never for demo accounts or members who aren't approved. Approved members read all summaries. Rules check shape and range only, not the numbers (agreed: it's a friendly board).
- "Most improved" (default) = levels gained since the member's last benchmark, over tests done both times (`engine/leaderboard.ts`). Only gains are ranked; 0 or less sits under "Keep going". "Top score" ranks the latest score. Ties share a place. The board covers benchmarks within 45 days of the newest one (`ROUND_DAYS`). Ranking logic and tests: `src/lib/leaderboard.ts`.
- Pull to refresh works the rows out again from the saved benchmarks on the server (`src/benchmark/boardRefresh.ts`, diff logic `boardFixes`): a member's pull fixes their own row; a coach's fixes everyone's (and runs once when the tab opens), which backfills members whose app never wrote one and removes rows for demo or removed accounts. The rules let an admin write an approved member's row but never change `hidden`, and no row may hold numbers while hidden.
- Coaches are on the board. "Show me on the leaderboard" in Settings sets `hidden` and removes the member's name and numbers from the doc. Deleting or deactivating an account deletes the doc (`purgeUserData`, `deactivateUser`).

## Onboarding (`app/onboarding.tsx`)
- Shown once per account per phone, before the tabs. The "done" flag is in AsyncStorage (`src/lib/onboarding.ts`), never in Firestore, so a new phone shows it again, pre-filled from the profile.
- Every step is optional; "Skip for now" saves nothing. Later steps (equipment, choosing a coach) are in `docs/backlog.md`.

## Workout days
- Members pick 3 weekdays, saved as `workoutDays` on `benchmarkProfiles/{uid}` (`Date.getDay()` numbers). They're set in onboarding or in `WorkoutDaysSheet` (`src/benchmark/components/WorkoutDays.tsx`), opened from Training. The workouts land on them in Monday-first week order, and each workout card shows its day. The date logic is in `src/lib/schedule.ts` with tests.

## Benchmark feature (`src/benchmark/`, `app/benchmark/`, `app/(tabs)/benchmark.tsx`, `app/(tabs)/training.tsx`)
- Screens:
  - The Benchmark tab is for logging only: the summary, New benchmark and Progress. Keep it that way.
  - The Training tab holds the workouts, coach extras, test plans and tips.
  - `ProgressView` (charts, past benchmarks, PDF) is shared by `app/benchmark/progress.tsx` and the coach screen's Progress segment.
- A new benchmark is pre-filled with each test's last result, marked "Same as <date>" until it's changed or confirmed. Saving needs at least one result entered that day. The pre-fill logic is in `engine/progress.ts`.
- A new benchmark stays on the phone (AsyncStorage draft, `useEntryDraft` key "new", kept across days and restored with its own date; leftovers from before Submit, without `unsent`, are dropped after their day, see `src/lib/drafts.ts`) until it's submitted, so coaches and the leaderboard only see finished ones. The bottom bar shows "7 of 15 tests done" (entered or confirmed today) with a progress bar, and Submit stays disabled until every test is done. "New benchmark" reopens an unfinished draft first (the Benchmark tab then says "Finish your benchmark"); "Discard this benchmark" throws it away. A date that clashes with another benchmark needs "Replace" first.
- Once submitted, editing a benchmark auto-saves a moment after each change (no Save button). The device draft is the offline fallback.
- Levels on screen are **Level 1–4**: Level 1 = did the test (any result). Internally a level is still 0–3 and scores 0–3 points (max 42), so saved scores never changed. Use `LEVEL_LONG`/`LEVEL_SHORT` (`engine/format.ts`) and never show the data's "Foundation"; plan keys keep their old names, `PLAN_LABELS` shows the new ones.
- Past benchmarks: `app/benchmark/history.tsx`, opened from the "See past benchmarks" link on the Benchmark tab.
- **Lane:** the sled and farmer's carry go up and down one lane whose length (ft) is set once per benchmark (`lane` in `results`, 50 ft when missing). Their pickers count lengths of it and store distance: the sled as loops of 100 ft (`loops100`, a decimal, shown in feet), the carry as `farmerft`. Level 2 and 3 of the carry need 100 ft, Level 4 needs 200 ft. The carry distance has no default (the member picks it; last time's is pre-filled): a carry saved with a `lane` but no `farmerft` stays Level 1, while one saved before lanes existed counts as the old 200 ft test. Both pickers start at 0 lengths.
- **Timer:** `v.timer(key)` gives holds (hang, plank, wall sits) a stopwatch and the sled a 1:00 countdown with a 3-2-1 lead-in (`TimerSheet`, maths in `src/lib/timer.ts`). Beeps (`assets/sounds/`, via `expo-audio`) and keep-awake load lazily on Start. The `expo-audio` plugin is configured with no microphone and no background audio.
- Every saved benchmark stores `version` and is always scored and rendered with that version (`registry.ts`).
- Until the app launches, nobody has saved real benchmarks, so v1 (`versions/v1/data.json` and `index.ts`) can still be edited. Once members save real ones, v1 is frozen: changing the tests, scoring or test order means adding `versions/v2/` and bumping `LATEST_VERSION`.
- Tests whose meaning changes get a new key rather than reusing an old one (`farmer`, `sled`, `ws1l`/`ws1r`), so old saved numbers are never read with new rules.
- A logged test with `partOf` is one part of a scored test: the one-leg wall sit logs `ws1l` and `ws1r` and is scored on the weaker leg as `ws1`.
- **Rule: each level is a fixed target of a weight and a number of reps (or a distance or time). A member reaches a level when they hit both.** Falling short on either means the level below. No formulas (estimated maxes, trading weight for reps).
- **Rule: a distance in feet always shows metres too.** In text, `formatFeet` (`engine/format.ts`) gives "200 ft (61 m)". In a picker, give the column `alt` (the version's `metres`), so each wheel row shows "61 m" on the left and "200 ft" on the right and both move together. In a result box, `boxLines` puts the metres on a small second line.
- Four tests log a second number, a `companion` in the version: bench `benchlb` (weight on the bar), deadlift `dlreps`, farmer's carry `farmerft` (distance), sled `sledlb`. A level only counts when the second number meets the test's condition: bodyweight or more, 5 reps or more, or the carry's distance per level. Weights may be up to 5 lb under a target (`ALLOWANCE`). A benchmark saved without the second number counts as done the standard way, so old benchmarks keep their scores without a v2. Reps and distance are pre-filled with their test; the weights start at today's bodyweight (`carries: false`) so a "Same as" result isn't failed by an old bar. They're shown next to it ("8 reps · 185 lb"), but never charted. On the New benchmark screen the second number gets a grey hint only while a weight is still the bodyweight default; there's no warning when it misses its rule (a member may really be at Level 1). The rules are in the test's (i) sheet. They live in `results`, so the Firestore rules don't change.
- Weights from bodyweight: `engine/weights.ts` adds the pounds after "% of bodyweight" in plans and how-to steps (`ExplainText` with `bodyweight`), and `standardsFor`/`entryNote` in the version give targets in pounds. A `WeightNote` under each list says which bodyweight is used. Don't write example people ("a 200 lb man") into the data.
- Every test has an animation of the wooden desk-break mannequin (MIT): a loop in its (i) sheet and one still frame as its thumbnail (`animationFor` in `src/benchmark/animations.ts`, files in `assets/benchmark/anim/`). Poses, props and cameras are in `scripts/benchmark/animations/tribe313.json`; its README has the Blender rebuild steps. Keep each loop small (360×270, 15 fps, lossy WebP: 15–60 KB). A new test needs an animation (a test checks it).
- Ideas agreed for later (levels 4–6, equipment) are in `docs/benchmark-roadmap.md`.
- Rewrite outdated wording in the help text at display time, in the version's `index.ts`, not in the data.
- In the UI a logged session is a "benchmark", never "entry", "session" or "log test".
- **Exercise library** (`src/benchmark/exercises/`): every exercise the app knows, tagged with `region` (the filter chips), `pattern`, `primary`/`secondary` muscles and `measure` (reps, time, distance), plus `aliases` (other names, e.g. "wide squats"; search and plan-line matching both use them). Screens only use the `ExerciseLibrary` interface from `exerciseLibrary()`, so a later version (`v2/`, e.g. equipment) can change tags or matching without screen changes. Ids are forever: saved swaps store them. A test checks that every plan line finds its exercise (or is on the agreed "not an exercise" list) and that no name or alias belongs to two exercises.
- **Swaps:** the ⇄ button on each workout exercise opens `pickOne` on the "Similar" chip (shares a main muscle; same pattern first). If other tests' plans use the same exercise, a sheet asks "Swap everywhere" or "Just for <test>". Saved as `swaps` on `benchmarkProfiles/{uid}` (keys: exercise id, or `<testKey>:<id>`; written with `mergeFields` so removals stick; rules cap it at 60 keys). Same measure keeps the line's sets and reps; a different measure uses the new exercise's `dose`. "Keep L4" lines and methods ("Ladders 1 to 5") aren't swapped. Swaps change the Training tab only, never the benchmark tests; coaches see them read-only on the member's coach screen. Logic and tests: `engine/swaps.ts`, `__tests__/exercises.test.ts`.
- Coaches assign exercises from the same library (`exercisePickItems` and `REGION_FILTERS` in `src/benchmark/exercisePicker.ts`, also used by swaps). Choosing one fills an editable "Sets and reps" field with its `dose`; anything not in the library can still be typed.
- Plan text uses `glossaryFor(v)` (`src/benchmark/glossary.ts`), not `v.glossary`: it adds each exercise's animation and explains the swap-in exercises.
- Exercise photos (training-plan exercises in the glossary only; tests use animations): `node scripts/benchmark/fetch-photos.mjs` downloads them, resizes them with macOS `sips`, and regenerates `src/benchmark/photos.ts`. It doesn't delete photos nothing uses any more.
