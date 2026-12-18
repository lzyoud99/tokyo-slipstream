# Handoff: the Grove expansion (from "Tokyo Slipstream vehicle models")

Moved to "Full remodel of Tokyo Slipstream" at the user's request. Repository: github.com/lzyoud99/tokyo-slipstream.

## State of the repo

- **`v110-beta` head:** `4cd14d8` (v110.114, Open Roads traffic), on top of `5a3cf08` (v110.113, Open Roads). All 32 `tools/grove/*-test.mjs` pass there.
- **`grove-expansion-wip`:** this branch, on top of `4cd14d8`.
  - It is unfinished and not tested.
  - It is not wired into the page.
  - Keep it off `v110-beta` until it passes.

## The brief, summarised

Extend the real Coconut Grove map in ordinary free roam: `grove.html`, `state.place === 'roam'`, not `?world=open`.

**The player experience:**
- Drive out of the Grove at Grand Bay garage and leave the authored map at three street connections.
- Explore a generated continuation of subtropical Miami:
  - arterials, short blocks, loops and cul-de-sacs;
  - homes and storefronts;
  - palms, shade trees and sidewalks;
  - waterfront only along a coherent shore.
- Come back by a different connection.
- Same vehicle, camera and map throughout.

**Technical requirements:**
- Streamed, and deterministic from the seed plus integer coordinates.
- One shared definition per cross-boundary road.
- Surface, terrain and collision queries keep the authored answers, and use generated data beyond the land boundary. Water and barriers keep their meaning.
- Origin shifts move the car, camera, traffic and cached contacts together.
- Flight gets coarser, wider terrain, and ground and obstacle heights that don't depend on what has been drawn.
- Traffic stays within a bounded budget.
- Dev counters: resident chunks, pending jobs, road and collider entries, frame times.
- Measurements on a repeatable route.

**First milestone:** three connections, one small neighbourhood, a storefront stretch, and one loop spanning several chunks.

**Acceptance:**
- Drive out through all three connections. Take a side street, cross chunk seams, and return through a different connection. Repeat the route in reverse.
- The seams are consistent: pavement, elevation, paint, curbs, colliders and minimap.
- Unloading and reloading give the identical layout.
- Extend `tools/grove/open-world-test.mjs` with edge agreement and load-order independence, including negative coordinates.
- A long drive with several origin shifts, with chunk counts levelling off.
- Rerun the road, driving, terrain, collision, aircraft and flight checks.
- In the browser: drive from the Grove to the airport, fly over an authored/generated boundary, and land.
- Hand back the commit, the three connections, a loop route, screenshots and long-drive measurements, on the beta branch for review.

## Done on this branch (`55efbdc`)

### 1. `dist/grove-links.mjs`

`LINK_SPEC`, `measureLinks(data, { outerWall, outline })` and `cutWall()`. The connections, measured from the authored roads (+x is west, +z is north):

| | Street | Direction | Seam | Heading | Width | Lanes each way | Class | Ground |
|---|---|---|---|---|---|---|---|---|
| A | SW 27th Avenue | north-west | (−244.1, 252.7) on the I-95 outer wall | 0.236 | 14.2 m (the divided pair at the mouth) | 2 | arterial | ~0.3 m |
| B | Grand Avenue | west | (308.8, −215.0) on the outer wall | 1.620 | 11 m | 1, plus parking | avenue | ~12.9 m |
| C | SW 18th Avenue | north | (−1617.6, 1884.0) on the district outline (no wall) | 0.031 | 6.5 m | 1 | street | ~14 m |

### 2. `dist/grove-design.mjs`

- The links are measured inside `buildDesign` (`design.links` and `i95.links`).
- The outer wall is pushed as `cutWall()` runs (50 barrier runs now). The raster and the drawn jersey walls follow `design.barriers`, so both open together.
- The I-95 `extN` / `extS` stubs are shortened from 900 m to 150 m.

### 3. `dist/grove-expansion.mjs`

A first draft of the pure generator, `makeGroveExpansion({ seed, authored: { codeAt, bounds, groundAt, outline, i95, airport, runway }, links })`:

- **Land:** raster `OUT`, or beyond the bounds.
- **Bay:** authored water, east of the raster, or east of a `COAST` polyline.
- **Exclusions:** I-95 within 36 m, the district outline within 22 m, the airport ring within 90 m, the runway extension within 140 m.
- **Ground:** `terrain.at` inside the bounds (identical answers), blending to a coast-based model within 400 m.
- **Network:** a 400 m lattice of nodes, with a warp and jitter.
  - Every 4th line is an arterial (hw 7.2, 2 lanes each way).
  - Every 2nd line is an avenue (hw 5.5).
  - The rest are collectors (hw 4.2), with a few dropped for T junctions.
- **Gate roads:** from each seam, straight for 40 m, then a curve to the best lattice node ahead.
- **Quads:** local streets on bilinear iso-lines, interior drops, a connectivity filter, cul-de-sacs, T junctions on the lattice sides, and crossings.
- **`populate()`:** lots (shop / villa / deco), trees and lamps.
- **Spatial index:** buckets.
- **Queries:**
  - `surfaceAt`, and `reliefAt` (kerb, verge and sidewalk at +0.13);
  - `nearest`, and `obstacle` (the car's rectangle against boxes and circles);
  - `topAt` (for flight), `areaIn`, `teesOn`, and `graphIn` (routing);
  - `roadsAt` (traffic, on the lattice only), `forget`, `stats`.

It has only passed `node --check`, so expect bugs. Known weak spots:

- The `Q.cross` detection expression in `quad()` is muddled.
- `forget()` does not track solids per quad.
- `obstacle()`'s height test for circles is sloppy.
- The coast polyline is guessed, not fitted.

## What is left, in order

### a) A Node test

Write `tools/grove/expansion-test.mjs`, run on the real raster, terrain and design. It should check:

- the seams match the authored roads (position, heading, width, elevation);
- nothing is `OUT` or solid along the path from each authored street end through its seam onto the gate road, and no barrier crosses it;
- all three gates are in one connected component of `graphIn`, with a loop spanning several 400 m cells;
- nothing is placed on water, I-95, the airport or the runway;
- results are the same whatever order areas are generated in (negative coordinates too), and after `forget()`;
- authored answers are unchanged inside the map.

Also extend `open-world-test.mjs` as the brief asks. Fix the generator until everything passes.

### b) A renderer: `dist/grove-expansion-render.mjs`

Model it on `dist/open-world-render.mjs`: tiles, near and far detail, budgeted jobs, eviction, floating origin. It should draw:

- asphalt, kerbs, verges and sidewalks, with markings by road class;
- junction and cul-de-sac discs, with the kerbs opening at T junctions (`teesOn`);
- buildings via `addBuilding` from `dist/grove-buildings.mjs` (villa / shop / deco). For the facade material, expose the Grove world's materials from `playcanvas-grove.mjs`;
- palms and shade trees, instanced;
- `roadLamp` from `grove-roadside.mjs`;
- water beyond the raster, where the coast says so.

### c) `playcanvas-grove-drive.mjs`

- Remove or gate the `i95Beyond` "city strip" in `playcanvas-grove.mjs`; it overlaps the expansion.
- Unified queries in `'roam'`: `surfaceAt`, `gy`, relief for the suspension, `obstacle`, grade and bank, the Roadster's `jetFloor`, and the aircraft ground.
- Stream the expansion in roam.
- Shift the origin only when far from the Grove. The Grove systems pause, and the origin returns to 0 on the way back. The car, camera, camera smoothing, traffic and effects move together.
- Minimap and big-map overlays.
- A small separate pool of traffic on the lattice, using `dist/open-traffic.mjs`. It needs `roadsAt`, and roads shaped like `open-world`'s: `key`, `a`/`b` with `i,j`, `pts`, `S`, `y`, `length`, `hw`, `lanes`, `art`.
- Dev counters in `__groveDebug` and `#stats`.

### d) Existing tests

Update `tools/grove/wall-test.mjs` and the others if they assume an unbroken outer wall; A and B are now expected openings. Then run every `tools/grove/*-test.mjs`.

### e) Browser checks

Headless Chromium with SwiftShader runs at 1–4 fps, so wait on game time, not wall time.

- An autopilot route from the garage, out at A, down a side street, across several cells and back via B. Then the same route in reverse.
- A long drive with origin shifts.
- The airport route, and a flight over the boundary.
- Screenshots, and frame-time median, p95 and worst.

### f) Release

- Bump the labels to the next version in `grove.html`, `index.html` and `playcanvas.html`; `version-test.mjs` checks that they agree.
- Add a `docs/CODEX-NEXT.md` section.
- Commit with the repo's trailer, `git pull --rebase`, then push.
- Hand back the commit, the three connections, a loop route, screenshots and measurements.

## Useful facts

- **I-95:** the inner-wall mouths are in `grove-design.mjs`; the drawn city strip is `i95Beyond()` in `playcanvas-grove.mjs`.
- **Terrain:** `grove-terrain.mjs`. It covers the whole raster rectangle and goes flat beyond.
- **Wheel relief:** `world.relief.heightAt`, passed to `rigSuspension` in the drive file.
- **Open Roads code:** `dist/open-world.mjs`, `open-world-render.mjs`, `open-traffic.mjs`, and their tests.
