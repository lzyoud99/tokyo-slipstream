# Handoff: continuing this work in Claude Code

Branch: `vehicle-rebuild-2026-11` (PR #1). Test site: https://tokyoslipstream.netlify.app/ (Netlify deploys `dist/` from this branch on every push; the footer shows the build number). The owner publishes releases; don't merge to `main` or touch the live site without approval. Commits after v108 are held for v109.

## Layout
- `dist/` is the playable game (open `dist/index.html`). `dist/vehicle-models.js` is **generated**: don't hand-edit the FLEET block.
- `dev/vehicle-src/` holds the model sources:
  - `fleet-gen.js` (section/loft generator), `fleet-cars*.js` (cars, everyday traffic), `bikes.js` (Ninja H2 + rider).
  - After editing, run `python3 dev/vehicle-src/splice.py`; it rebuilds the FLEET block inside `dist/vehicle-models.js`.
  - `porsche-rebuild.js` / `mustang-rebuild.js` are reference copies; those two builders already live in `dist/vehicle-models.js` (edit them there).
- `dev/tools/` holds the test harness (Python Playwright + headless Chromium):
  - `preview.html` + `shot.py`: render any model from any angle, e.g. `python3 shot.py out.png "id=ninja&views=bfq,brq,bside&rider=1"`.
  - `*_test.py`: in-game checks (crash, wall, tunnel, lean, handling, traffic, bike, first person). Run them with the path to `dist`.
  - `cpuprof.py`: per-function frame profile.
  - `build_label.py`: run before each commit; the footer then shows the test build, e.g. `v109.41 (test)`. Run it with `--release` for plain `v109` at release.
  - `exit_test.py <dist> <out> <route>`: takes the first exit; prints how far the car sits from the lane centre and the hand-over position.
  - `sync_audio.py`: the game plays an **embedded copy** of `dist/engine-audio.js` (`ENGINE_WORKLET_SRC` in `game.js`). Run this after editing the audio file or the change won't be heard.
- `dev/refs/ninja-h2/` holds the Ninja H2 reference photos (stock side view `h2_side_left_stock.png` is the one measured; scale 2.347 mm/px, axles at px 182/802, ground at py 612).
- Car reference photos are in the owner's Google Drive "cars" folder.
- `docs/EDIT-LIST-2026-11-05.md` is the running change log.

## Current state
- Done:
  - all cars rebuilt
  - blocky textured traffic at real proportions, with turn signals and a wider colour mix
  - heading-based handling for the player and traffic
  - steering, brake and graphics settings
  - street routes: Shibuya, Brickell, South Bayshore Drive
  - in-world crash replay; bikes fall on their side
  - rear windows
  - first person yaws and rolls with the vehicle
- Ninja H2: rebuilt 3D model with rider, sharp-edged bodywork, traced first-person view.
  - Open item: the nose could still be rebuilt from discrete flat panels to match the real bike's sharpness.
- Next: Ducati Panigale V4 R, Harley Fat Boy, Vespa GTS 310 (waiting on reference photos; see the numbered photo checklist in the chat), then motorcycle customization (ask the owner what to customize beyond helmet colour).

## v109 test builds (2026-11-10, v109.44–v109.54)
- Done: freeze fixes (crash-proof loop, traffic brake-hold bug, WebGL context recovery, loop guards, physics watchdog, error log via `__slipErrors()`), softer walls and light contact, Roadster falls on crash, Q/E look, bikes hidden until v110, police respect traffic, Roadster roll direction and lift-jet occlusion, first-person right door, pure-2D Easy steering, bird's-eye heading and GPU path, boost sounds (Toretto and LS Miata profiles), detailed Toretto blower and wheelies, crash roll/flip, exotic traffic using the player models, 2022 Batmobile rear, heavy music with a Calm/Heavy choice, I-95 West Palm rework, 3D trees, cheaper tower glass.
- Bend lag: not reproducible in the sandbox (software rendering). Trees were the suspected real-GPU cost and are now cheaper; ask the owner for F-key FPS readings on a bend if it persists.
- See `docs/EDIT-LIST-2026-11-10.md` for details.

## Road plan (set 2026-11-06)
- **v108**: released by the owner.
- **v109**: big performance update (no visual quality loss), Bayshore as a one-way 4-lane street without highway signs, shorter and smoother exits that never cut through roads (some as 90° turns into the new road's right lane), realistic bend mechanics (you must steer through bends), sharper bends on Shibuya/Brickell/Bayshore, an FPS readout on the F key, plus the Mustang changes made after v108.
- **v110**: all the bikes: Ducati Panigale V4 R, Harley-Davidson Fat Boy, Vespa GTS 310, each measured from photos with a fitted rider and a first-person view; the optional Ninja H2 nose; then ask about motorcycle customization beyond helmet colour.
- **v111**: new game modes.

## Owner preferences
- Proportions first.
- Sharp, defined edges (not faceted / low-poly).
- No floating parts.
- Show screenshots of every change.
- Test at High *and* Low graphics: Auto drops to Low on slow machines, so anything gated to High may never be seen.
- Keep the Rennsport detail; base cars render grey (game has a colour picker); special editions keep their colours.
