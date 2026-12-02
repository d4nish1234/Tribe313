# Test animations (trial)

Looping animations for the (i) sheet, made with the wooden mannequin from
[desk-break](https://github.com/shlomorsh/desk-break) (MIT, see `LICENSE-desk-break.txt`;
built against commit `8d475aa`). The rig, the pose format and the builder are theirs; the poses
in `tribe313.json` and the camera in `render.py` are ours.

So far: `hand-release-push-up` (test `hrp`).

## Rebuild

Needs Blender (`brew install --cask blender`) and `img2webp` (Homebrew `webp`).

```bash
git clone --depth 1 https://github.com/shlomorsh/desk-break.git /tmp/desk-break
mkdir -p /tmp/anim/out /tmp/anim/frames
blender -b -P /tmp/desk-break/library/build_library.py -- scripts/benchmark/animations/tribe313.json /tmp/anim/out
AZ=45 EL=26 STEP=2 blender -b -P scripts/benchmark/animations/render.py -- \
  /tmp/anim/out/exercises.glb hand-release-push-up /tmp/anim/frames all "" 360
img2webp -loop 0 -lossy -q 70 -m 6 -d 67 /tmp/anim/frames/all-*.png -o assets/benchmark/anim/hand-release-push-up.webp
```

`AZ` turns the camera around the figure from its side towards its head, `EL` raises it; `STEP=2`
renders every other frame (15 fps). To check poses before a full render, use `keys` mode with the
key times from `out/exercises.json`. The pose format is in desk-break's `library/AUTHORING.md`.
