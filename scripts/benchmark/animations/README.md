# Test animations

One looping animation per benchmark test, made with the wooden mannequin from
[desk-break](https://github.com/shlomorsh/desk-break) (MIT, see `LICENSE-desk-break.txt`;
built against commit `8d475aa`). The rig, the pose format and the builder are theirs; the poses,
props and cameras in `tribe313.json` and `render.py` are ours.

Each test gets two files in `assets/benchmark/anim/`: `<id>.webp` (the loop for the (i) sheet,
360×270, 15 fps) and `<id>-thumb.webp` (one square still for the list thumbnail). The app maps
test keys to them in `src/benchmark/animations.ts`.

| Test | id |
|---|---|
| Wall squat mobility | `wall-squat` |
| Farmer's carry | `farmers-carry` |
| Sled push & pull | `sled-push` |
| Broad jump | `broad-jump` |
| Trap bar deadlift | `trap-bar-deadlift` |
| Wall sit, both legs | `wall-sit` |
| Wall sit, one leg (and each leg) | `wall-sit-one-leg` |
| Bench press | `bench-press` |
| Pull-ups | `pull-up` |
| Hand-release push-ups | `hand-release-push-up` |
| Dead hang | `dead-hang` |
| Plank | `forearm-plank` |
| 800m run | `run` |
| Assault bike | `assault-bike` |

Exercises members can swap in (`src/benchmark/exercises`) have clips too, named by exercise id and
mapped in `EXERCISE_ANIMATIONS` in the same file: `bodyweight-squat`, `sumo-squat`, `forward-lunge`,
`reverse-lunge-to-squat`, `push-up`, `close-grip-push-up`, `pike-push-up`, `downward-dog`,
`plank-shoulder-tap`, `plank-up-down`, `reverse-snow-angel`, `superman`, `superman-pull-back`,
`glute-bridge`, `dead-bug`, `bicycle-crunch`, `flutter-kick`. Exercises that look the same as a test
(plank, trap bar deadlift, …) reuse the test's clip (`SAME_AS_TEST`). The glute bridge, dead bug and
superman poses start from desk-break's own `floor-lying.json`.

## Rebuild

Needs Blender (`brew install --cask blender`) and `img2webp`/`cwebp` (Homebrew `webp`).

```bash
git clone --depth 1 https://github.com/shlomorsh/desk-break.git /tmp/desk-break
S=scripts/benchmark/animations
blender -b -P /tmp/desk-break/library/build_library.py -- $S/tribe313.json /tmp/anim/out
ID=wall-squat
blender -b -P $S/render.py -- /tmp/anim/out/exercises.glb $S/tribe313.json $ID /tmp/anim/$ID all
blender -b -P $S/render.py -- /tmp/anim/out/exercises.glb $S/tribe313.json $ID /tmp/anim/$ID poster
img2webp -loop 0 -lossy -q 70 -m 6 -d 67 /tmp/anim/$ID/all-*.png -o assets/benchmark/anim/$ID.webp
cwebp -q 80 /tmp/anim/$ID/poster-000.png -o assets/benchmark/anim/$ID-thumb.webp
```

## Writing or fixing one

The pose format is in desk-break's `library/AUTHORING.md`. Our extra fields per exercise
(the builder ignores them; `render.py` reads them):

- `camera`: `{"az", "el"}` degrees. `az` turns from the figure's left side towards its front
  (its head when lying face down); `el` raises the camera.
- `poster`: seconds into the loop for the thumbnail.
- `props`: equipment, drawn with simple shapes. Fixed: `wall` (`side` front/back, `gap`),
  `line`, `pullbar`, `bench`, `bike`. Following the hands: `dumbbells`, `barbell`, `trapbar`, `sled`.

Check poses before a full render: `keys` mode renders one frame per time you pass
(`… $ID /tmp/k keys 0.25,1.9`), and `probe` mode prints hand, foot and pelvis positions, for
example to keep the hands on the pull-up bar while `lift` raises the body. Key times are in the
builder's `out/exercises.json`; each is the end of that key's hold.

Notes: the GLB also carries desk-break's computer mouse, collapsed onto the origin; `render.py`
ignores it. Keep each loop small (lossy WebP, 15 fps): 15–60 KB each.
