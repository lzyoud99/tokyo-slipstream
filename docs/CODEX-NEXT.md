## v110.115 — The Grove expansion: generated Miami past the map's edges

- **What it is.** Free roam in the Grove (`grove.html`, the normal roam, not `?world=open`) now continues past the map. Three real street connections lead out into generated subtropical Miami, and the same streets lead back: drive out one connection and come home by another. Nothing inside the authored map changed (the test checks every raster point).
- **The three connections** (world metres, +x west, +z north):

  | | Street | Seam | Heading | Out there it is |
  |---|---|---|---|---|
  | A | SW 27th Avenue, over I-95 | (−244.1, 252.7) | 0.236 | a 2-lane arterial |
  | B | Grand Avenue, west across I-95 | (308.8, −215.0) | 1.620 | an avenue with parking |
  | C | SW 18th Avenue, off the north edge | (−1617.6, 1884.0) | 0.031 | a street |

- **A loop** (out at A, home at B by different streets, 2.93 km over 9 cells; the test finds it): seam A (−244, 253) → (−52, 463) → (−42, 638) → (89, 639) → (237, 638) → (360, 638) → (365, 460) → (365, 305) → (496, 298) → (494, 172) → (493, 32) → (619, 34) → (757, 36) → (846, 33) → (848, −87) → (850, −235) → (760, −231) → (761, −362) → seam B (309, −215).
- **Driven in the browser** (shortest routes, from street end to street end, on autopilot at up to 62 km/h): A→B 2.48 km, B→C 6.1 km and C→A 4.3 km. The car went out through every connection and came back through a different one. It never stopped on an obstacle. Its only stop was the route's end point, inside the authored roundabout island at C.
- **Code:**
  - `dist/grove-expansion.mjs`: the generator (pure). It uses a lattice of 400 m cells with arterials, avenues, collectors and local streets, gate roads from the three seams, and lots, trees, palms and streetlights. Its queries answer the physics.
  - `dist/grove-expansion-render.mjs`: streams it in 200 m tiles out to 760 m and drops them at 980 m. One generated quad is one job (15–40 ms). A tile or road waits until every quad it asks about is made, so nothing is generated in the middle of a frame. In flight it also adds coarse ground out to 2.6 km.
  - `dist/playcanvas-grove-drive.mjs`: the roam's queries are unified. The expansion answers where it owns the ground, and the map answers everywhere else. This covers ground, slope, relief, surface, obstacles, heights for the camera and aircraft, and water.
  - Minimap: the expansion's streets are drawn over the Grove's picture, and alone far out.
  - Traffic: the last 8 of the 40 traffic cars drive the lattice (`open-traffic.mjs`). The district keeps the first 32.
- **Far out.**
  - Past 6 km from the Grove, the roam origin moves with the car in 1 km steps (`originStep`), and every top-level entity moves with it. It returns to 0 within 4.5 km.
  - The Grove's own systems pause (`homeRoam()`) whenever the origin has moved or the car is more than 400 m outside the map's painted rectangle. These are its traffic, walkers, signals, triggers, parking and activities.
  - District cars are not respawned while you stand on expansion land. This was a 43 → 118 fps fix beside the map.
- **Removed:** the drawn "city strip" past the outer I-95 wall (`i95Beyond` in `playcanvas-grove.mjs`). The real expansion is there now.
- **Tests:**
  - `node tools/grove/expansion-test.mjs` checks the seams, an open road through each, one network, the loop, roads crossing only at junctions, nothing on water, I-95, airport, runway or roads (now streetlights too), the same answers in any loading order and after `forget()`, the authored map unchanged, and speed.
  - `open-world-test.mjs` gained tile-edge and loading-order checks.
  - All 33 `tools/grove/*-test.mjs` pass.
- **Measured** in headless Chrome on this PC's GPU, sound muted.
  - Long drive: 15.6 km out of C to (−5600, 6400) and back, 108 km/h, two origin shifts.
    - Over 82,932 frames: median 8 ms, p95 12 ms, p99 16 ms, worst 164 ms. Only 22 frames were over 50 ms.
    - Tiles held at 46–69. Generated quads levelled at about 95–113 and solids at 34–48 thousand (`forget()` drops the far ones). The root entity count stayed at 208–212.
  - Flight: a Cessna out over the north boundary ran at 121 fps median, with coarse ground streaming.
  - Landing: the flight test's approach controller landed and stopped on expansion ground, as it does on the runway.
  - Dev counters: `__groveDebug.expStats()` (tiles, roads, discs, pending, quads, solids, origin shifts, stream ms, cars). There is no on-screen panel, because v110.83 bans one.
- **Known limits / next:**
  - From the air, roads and buildings stop at 760 m and only the ground goes further; a far LOD is needed.
  - The worst frames (60–160 ms) are rare stalls not yet traced; quad generation is now ≤ 40 ms.
  - Expansion cars do not avoid a player who stops in their lane, so the autopilot rear-ended them a few times.
  - Visuals are first-pass: some avenues show their edge paint on one side only, and the gate roads meet the authored streets with a plain asphalt join.
  - Screenshots: `docs/shots/grove-expansion-*.jpg`.

## v110.114 — Open Roads: traffic

- **What it is.** The page's traffic pool (the Traffic setting: Off / Light 14 / Normal 26 / Heavy 40) now drives on the generated roads. The driver is `dist/open-traffic.mjs` (pure); tests: `node tools/grove/open-traffic-test.mjs` (11 checks: 26 cars for 120 s round a player driving 3 km).
- **How the cars drive:**
  - **Lanes:** right-hand traffic, one lane each way on country roads and two on arterials.
  - **Speeds:** cruising about 60–75 km/h (country) and 85–105 (arterials), slowing through bends at a comfortable 3.2 m/s² sideways.
  - **Following:** they follow the car ahead, and you, with a real stopping distance (4.5 m/s²).
  - **Junctions:**
    - a car picks its next road 70 m out (never straight back), and on an arterial changes into a lane that fits it, only into a gap;
    - it slows for the junction, waits at its edge while another car is turning through it (giving up after 5 s, so nothing deadlocks), then follows a curve from its lane to the new road's lane.
  - **Pool:** cars left behind are put back on a road 400 m or more ahead of you, out of sight.
  - **Wrecks:** a car the physics knocks loose slides to a stop and stays a wreck while you are near.
- **Generator** (`open-world.mjs`): new `roadsAt(node)`. The surface is now measured to the nearest asphalt edge, and junction discs count as asphalt, so a four-lane road's outer lane at a junction with a country road reads asphalt. That was a grip bug for the player too.
- **Page:**
  - the cars are part of the player's collisions;
  - they are drawn at the road's own height and slope (no ground lookups), and so are you on the hills (pitch and bank);
  - wrecks move with the origin shift, and the cars show on the minimap;
  - the Traffic setting applies at once.

## v110.113 — Open Roads: an endless generated world

- **What it is.** `grove.html?world=open` (nav: OPEN ROADS on every page). You start in the garage as usual. Driving up the ramp puts you on the drive of a garage beside the first road, in a world generated as you drive: roads in every direction, forever, like Slow Roads but a network.
- **Generator** (`dist/open-world.mjs`, pure; tests: `node tools/grove/open-world-test.mjs`, 17 checks):
  - **Network:** one jittered junction per 560 m cell, joined to its 4 neighbours by curving roads. Every 4th row and column is a 4-lane arterial. Some country roads are dropped (never 2 at one junction), giving T junctions and detours. No dead ends, no crossings except at junctions, at least 50° between roads.
  - **Roads:** follow the land (smoothed), at most 7% grade, level for 10 m into every junction.
  - **Land:** hills and ridges, levelled to the road (flat 6 m shoulders, then a cutting or embankment of about 1 in 2.2).
  - **Scenery:** forests and field trees, farmhouses and barns, the garage.
  - **Deterministic:** the seed and the coordinates decide everything. Far roads are forgotten and regenerated identically.
- **Renderer** (`dist/open-world-render.mjs`):
  - **Terrain:** 200 m tiles, coarse (20 m) to 980 m, fine (5 m) within 360 m, with skirts at the seams.
  - **Roads:** one mesh per road (gravel shoulders, asphalt, white edges, yellow centre: dashed on country roads, double on arterials, with white lane lines) and junction discs.
  - **Trees and colliders:** instanced trees within 700 m; trunk, house and garage colliders per tile.
  - **Floating origin:** past 1.6 km the origin moves, and `update()` returns the shift. The car was teleported 30 km out and the local coordinates stayed within a few metres.
- **Drive file** (`playcanvas-grove-drive.mjs`): a new place `'open'`, with:
  - `enterOpen` / `openStep`;
  - its own height (`gy`), grade, surface and obstacle functions;
  - the Roadster's flight floor, reset onto the nearest road lane, the minimap, and the garage door trigger (drive in slowly, facing it);
  - `driveOut` goes there when `?world=open`, and the page starts in the garage;
  - `__groveDebug.open` exposes it.
- **Not yet out there:** traffic, getting out on foot (E is ignored there), police, activities. The Grove map still loads in the background (about 12 s) even in open mode.

## v110.112 — Penelope's Bronco rebuilt from the photos

- Replaces the v110.110-111 body. Lengths read off the side photo against the 2.95 m wheelbase, heights against the tyre (by eye, with perspective: expect a few cm of error). Lifted on 37s, black soft top with a rear window, full-width nose panel with BRONCO between the lamp bars, script on the fenders, steel body-colour bumpers, side steps, spare with a beadlock wheel, plate PENELOPE (the real plate is deliberately not copied).
- `vehicle-models.js`: `box()` takes the BOTTOM of the box as y; the game mirrors x, so lettering runs toward -x on the nose and +x on the tail. New helpers beside the car: `letters`, `extrude`.
- Interior: `BESPOKE.bronco` (dark dash, cognac seats) and `broncoScreens` (speedometer, digital panel, centre map; the map is decorative, not the real streets) in `playcanvas-cabin.mjs`; `CARS.bronco` for its gearbox. The cabin shape is still the shared one.
- Checked in the running game on the runway: 100 km/h in about 3.6 s (Raptor 5.7), 204 km/h after 12 s (Raptor 162). Four 40 m/s crashes: no damage (the Raptor lost its engine and front bumper). Plowing through traffic uses the RaptorTrax code and was not watched in the game.

## v110.111 — Penelope's Bronco finished

- Black soft top (a slab on the roof, now visible), roof rails, hood vent, mirrors, door handles and seams, grille slats, skid plate, tow hooks, fog lamps, amber turn signals and side markers, fender vents, rear step pads, hitch, third brake light, reverse lamps, plate, tailgate hinges. 17-inch black wheels (6 spokes) on 35-inch tyres.
- Still approximate: the body shape is hand-fitted to the photos by eye, there is no BRONCO lettering (the model files keep to no lettering), and the cabin is the shared SUV interior (its dash and seats are brown rather than the photos' black and tan).

## v110.110 — Penelope's Bronco

- New car `bronco` ("Penelope's Bronco", the owner's real four-door Bronco Wildtrak in Area 51 blue-grey; photos were in `Penelope's Bronco.zip`, interiors not modelled): `car('bronco')` in `dist/vehicle-models.js` beside the Jeep, plus its rows in `playcanvas-vehicles.mjs` (GARAGE, CATEGORY suvs, WHEEL_STYLE, drivetrain awd, off-road tyres), engine sound (borrowed from the Raptor), internals and suspension.
- Abilities: it plows through traffic like the RaptorTrax (`plow`), cannot be damaged (`indestructible`; the crash loops in `playcanvas-grove-drive.mjs` and `playcanvas-drive.mjs` skip its impacts), is faster (640 kW, 215 km/h; flat-road test: 0-100 in 3.2 s vs the Raptor's 5.3 s) and turns tighter (`lockMax` .72 vs .52).
- Not done: the black soft top (a roof decal exists but the roof still draws in body colour), the BRONCO lettering, hood scoop, mirrors; the shape is a boxy approximation, not matched to the photos by measurement. The Raptor's tracks are not copied (the "ability" is the plow).
- `__groveDebug.pickCar(id)` is a new debug hook.

## v110.109 — the 727 redone where it is really built

- Correction to v110.108: the 727 is built in `buildShaped` (`case 'b727'` in `dist/grove-aircraft-models.mjs`), not in `buildAircraft`, so the v110.108 fuselage edit in `grove-aircraft.mjs` only touches an unused fallback. It is harmless; leave it or revert it.
- 727: a pointier nose with the windscreen glass placed on the skin, a wider cheatline, flap and aileron panel decals on the wings, and the fin painted in the stripe colour. Wing and tail geometry is unchanged, so the `C727` control-surface cuts still match. Thickness `t` in `surface()` is a ratio of chord.
- Still open: it is a 727-100 shape, not checked against a three-view; no cabin door outlines, engine intake lips or tail-cone detail.

## v110.108 — a smoother 727 (small step)

- The 727's fuselage has 28 sides instead of 12 and a longer, rounder tail taper and nose. That is all: still a plain white tube with thin wings, a single dark window strip and slab wings. The user said the 727 looks bad; a real fix is a remodel (windows and doors, a livery, wing thickness and flaps, engine nacelles with intake lips) or an imported model.
- T-Jet: the user wants the Teen Titans Go! T-Plane (one-man cockpit, two jet turbines, a drop hatch in the floor). No picture could be read (the wiki's images are blocked here), so the shaped T-Jet is unchanged. Needs a reference image from the user.

## v110.107 — B-2 in the hangar, texture flip fixed, shaped aircraft get cut-out control surfaces

- Texture fix (all Atoll Aces models): the user saw misaligned textures. Cause: `createImageBitmap(..., {imageOrientation:'none'})` plus `flipY: true`, but WebGL ignores UNPACK_FLIP_Y for an ImageBitmap, so v was upside down. Now the bitmap is flipped at creation (`imageOrientation:'flipY'`) and the texture's `flipY` is false. The F-35 in particular looked like a texture atlas before and is a plain jet now.
- B-2 Spirit is its own aircraft (`AIRCRAFT.b2`, `DATA.b2` in flight-model: 150 t, 52 m span, fly-by-wire, 300 kN, no afterburner; hangar group Military), full size, pack `b2`, belly lifted 1.2 m with wheels from `EXT_OPT.b2.gear`, one elevon cut per side. The user said the B-2 is not the Batwing: the Batwing stays the shaped model (v110.106's B-2-as-Batwing is reverted). Flight numbers are a first guess; fly it.
- The 727 (and the Epstein 727), the Cessna and the T-Jet have their ailerons, elevators and rudder cut out of their own paint in `planeEntity` (`SHAPED_CUTS`, same `carve` and `hingeSurface` as the packs; here the carve works on vertex colours). Found from top and side views, checked with `?surfdebug`. The A6M Zero is another session's and has none yet.
- `EXT_OPT` keeps `sc` (squeeze) and `lift`, `gear` options for packs without gear.
- Open, from the user: the T-Jet is meant to be the Teen Titans' jet (the shaped one is a plain rectangular wing; needs a reference: comics, 2003 series or Teen Titans Go!); the 727 "looks bad" (a plain tube with swept wings: no windows, livery, proper engines or tail) and needs a remodel.

## v110.106 — Batwing and Starscream use packs; control surfaces cut out of the five jets

- Batwing = the B-2 pack squeezed to the game's span 16 / length 11 (`EXT_OPT.sc`, normals follow the inverse scale), lifted off the ground (`lift`) and given wheels from `EXT_OPT.gear`. Starscream = the F-15 pack with a tint. Both go through the same loader.
- `carve(part, box, hinge)` in `grove-aircraft-ext.mjs` cuts a surface out of the body mesh: triangles are clipped exactly at the hinge plane and the box (position, normal, uv interpolated), the piece aft of the hinge becomes its own part. `EXT_OPT[id].cuts` lists them per aircraft (stabilators, ailerons, rudders; A-10 elevators; Batwing elevons), found from top views. `?surfdebug` in the page URL paints them red.
- Gains: each surface has `g = {de, da, dr}` (radians per unit); stabilators take pitch and a roll difference. `posePlane` sums them from `p.surf`.
- Checked in headless flight: F-22 and Batwing surfaces follow the keys (roll moves left and right opposite, pull moves both). Hand-flying not done.
- Not cut: flaps, the F-35 and F/A-18 stab roots are approximate; no hinge gaps are modelled (a deflected surface can show a thin gap).

## v110.105 — moving control surfaces, gear doors, burner flames, gear retraction checked

- The F-16's aileron, elevator and rudder parts (the only pack with them separate) are hinged at the pack's pivots and driven by the flight model's `p.surf` (pull = elevator up ±25°, roll right = right aileron up and left down ±20°, rudder to the pilot's right ±29°). `decodeAam` returns `surfaces` (pivot, axis, signed gain); `aircraft-ext-test.mjs` checks the hinge sits on the part and the direction of each.
- The A-10's and F-35's `gearUp` mesh is a child shown only while the gear is up (< 50% down). The F-35's is small (284 vertices): its belly bays still look open with the gear up, as they do with it down.
- Burner flames: an additive cone at each pack nozzle (not the A-10), length follows the throttle above 75%.
- The pilot's view hides all of these with the body (`cockpit.enabled`).
- Checked in headless flight (F-16, F-35, A-10): gear up and down through `p.gearDown`, wheels fold into the belly or nacelles, surfaces move with the keys. NOT checked by hand; the K key itself and the free camera do not mix in the harness (the free camera stops the keys and the stepping).
- Not done: the other five packs have no separate control surfaces; pylons and the gun muzzle are unused (the game has no weapons or stores); the F-35 bays stay open with the gear up.

## v110.104 — the F/A-18, F-15, F-22, F-35 and A-10 use the Atoll Aces models too (personal use only)

Same loader as v110.103 (`EXT_PACKS` in `grove-aircraft-ext.mjs` maps game id to pack: fa18→f18n, f15→f15n, f22, f35, a10). These packs are colour + normal + orm textures (roughness in g, metalness in b, metalness scaled down for painted aircraft) and carry their own landing gear mesh, which hangs from the belly like the shaped gear. About 14 MB in `dist/models/`. `tools/grove/aircraft-ext-test.mjs` checks every pack (length matches the game's `L`, nose at +z, indices in range, winding). Rights stay with the models' authors: `docs/CREDITS-MODELS.md`.
- Left shaped: Starscream, Batwing, T-Jet, the airliners, the Cessna, the Zero (all originals or characters).
- Not done: control surfaces, the packs' `gearUp` door meshes, exhaust flames and pylons are not used; gear retraction in the air was not checked with the new wheels; headless runway fps 47-50 for the F-22/A-10 (the shaped models were 43-52).

## v110.103 — the F-16 is the Atoll Aces model (personal use only)

The F-16's shaped body is replaced by the model pack from the Atoll Aces artifact (a third-party model, rights with its authors; see `docs/CREDITS-MODELS.md`; remove before any public release). Files: `dist/models/f16.aam` + four textures (about 0.7 MB). `dist/grove-aircraft-ext.mjs` decodes the pack (`decodeAam`, pure, tested by `tools/grove/aircraft-ext-test.mjs`) into the game's frame (a half turn about y: +z nose, metres, ground at y = 0) and builds PlayCanvas meshes with paint, normal and roughness maps; the pack has no landing gear, so legs and wheels are made from its measurements.
- Hook: `applyExt` in `playcanvas-grove-drive.mjs` swaps the body, glass and wheels of the existing aircraft entity once the pack loads; the nav lamps, cockpit and flight model are unchanged. If the files are missing the shaped F-16 stays (checked).
- Not done: control surfaces (ailerons, elevators, rudder) are in the pack as separate parts but do not move; no gear-retraction check in the air (the K key did nothing at 266 kn in the headless run, as with the shaped model); the other imported jets in the artifact are not ported (F-22, MiG-29, F-15E, F/A-18, F-35A).

## v110.102 — the Cessna flies with the mouse (one plane, controls only)

**Scope.** Only the Cessna 172S changes. Every other aircraft keeps its v110.101 keys; the model, the cars and the rest are untouched.

**Cessna controls** (`flightInput` / `cessnaAim` in `playcanvas-grove-drive.mjs`):
- **Mouse** moves an aim point (click the game to capture the pointer); a ring marks it. The aircraft banks and pulls toward it, then holds the bank and the climb or descent it ends up at. Right-drag still looks around. Needs the level assist (L): with it off the mouse does nothing and the plane flies on direct stick.
- **S** pulls the nose up, **W** pushes it down (about 60% as firmly). **A / D** bank (0.65 of full roll, with a little rudder) and the bank is held when released; under the assist a held key stops at about 57 degrees. **Shift / Ctrl** raise and lower the throttle, which stays where it is left. On the ground A / D still steer, B brakes, and Ctrl at idle brakes.
- Ctrl+W closes a browser tab and a page cannot stop that (W is nose down, so cutting the throttle in a dive is Ctrl+W: use Shift/Ctrl in a window you can afford to lose, or check the browser's keyboard lock in full screen). The game already blocks Ctrl+A, S and D.
- Banner, key strip and touch labels show the Cessna's own keys. Touch and gamepad are unchanged.

**Flight model** (`flight-model.mjs`): two optional inputs, `hold` (a bank to keep, radians) and `gamma` (a flight-path angle to fly instead of level). Left out, every aircraft flies exactly as before. `flight-test.mjs` checks both.

**Reference.** The feel was matched by reading the Atoll Aces artifact's source (mouse aim that the aircraft steers toward, W/S pitch, A/D roll at 0.65 with a yaw blend, throttle lever at 0.6 per second that stays put). It was not played, and the artifact is a rate model while this is a rigid body, so the numbers are matched in spirit, not copied. Differences by request: A / D hold the bank on release (the artifact rolls back to level).

**Not done / known.** Mouse sensitivity follows the existing look-sensitivity setting (about 25 degrees per 260 px at the default). Touch has no mouse equivalent. Released W / S still return to a level flight path under the assist, as in v110.101.

---

## v110.101 — circuits set aside; the planes made to fly like aircraft

**Circuits.** The F1 circuits are out of the game for now (`CIRCUITS = false` in `playcanvas-grove-drive.mjs`). Their code and tests stay; the F1 car is still in the garage.

**Runway.** Miami International's 09/27 runway is now 2.6 km, extended east past the old map edge (`grove-runway.mjs`). The owner chose this over flying light on 573 m.

**Flight model** (`flight-model.mjs`): a six-degree-of-freedom rigid body for every aircraft except the flying suit: lift with a stall, drag, thrust with spool-up, flaps, gear, three sprung wheels, tail strikes. The F-16, F/A-18, F-15, F-22, F-35, Starscream and Batwing are fly-by-wire. The assist (L) is an autopilot that moves the controls. Sources are listed in the file; maximum lift, drag, stability derivatives, the 727's wing area and the F-22's dry thrust are estimates.

**Controls.** Space / Down pull, Shift / Up push, A/D roll, Z/X rudder and nosewheel, W/S throttle, B brakes, V flaps, K gear (automatic until used), comma / full stop trim, L assist, C view. Touch: pull the stick down for nose up; Flaps, Brakes, Assist buttons. A gamepad also works (untested).

**Instruments.** Knots, feet, feet per minute, heading, pitch and bank, flaps, gear, trim, angle of attack, g, stall warning and horn.

**Looks.** Paint, glass, metal and rubber use the cars' materials; navigation and landing lights; a cockpit in the pilot view.

**Assist protection.** With the assist on, a held full pull is kept short of a tail strike and of the stall.

**Not done.** Ailerons, elevators, rudders and flaps do not move. No gear-strut compression or spinning wheels. No pilot figure. The Batwing, T-Jet and flying suit keep their older models.

---

## v110.100 — aircraft, F1 and boating as finished modes; nine older cars redrawn

From the QA pass on v110.90 (5904fb7), reproduced on v110.99 (a7492ed).

**Mode switching.** Cessna → Modes → Miami and Laser → Modes → Spa left the aircraft or boat active. Every change of place now goes through one exit (`endCraft` in `place()`): the boat, aircraft, tow, robot, ride and dinosaur run are put away, their sounds stop, held keys and the touch stick clear, the flight HUD hides, and the road car comes back. Checked from an aircraft and from a boat into the garage (button and G), I-95, the park and each circuit.

**F1.**
- Laps are validated (`f1-lap.mjs`). A lap counts only when it starts across the line, every sector is driven in order and forward, nothing jumps more than 30 m, and the car stays within the kerbs. Resets void the lap. The old timer's records (as low as 0.6 s) are dropped on load.
- Practice shows sector splits, a delta to your best, a best-lap ghost, braking boards (three, two and one bars) and a circuit map. On the circuits the overboost meter becomes a lap meter, and overboost is off.
- Races are three laps against five AI F1 cars (`f1-race.mjs`), with a countdown and positions. The AI cars are solid.
- Spa has its hills: Eau Rouge, Raidillon, Les Combes, the drop to Stavelot and the climb back through Blanchimont, plus a conifer forest.
- Monaco has a tunnel, a harbour with moored yachts and the Casino.
- Miami has the stadium bowl and canopy, the marina, the overpass and palms.

**Aircraft.**
- New shaped models (`grove-aircraft-models.mjs`) for the Cessna, F/A-18, F-16, F-15, F-22, F-35, A-10 and 727: lofted fuselages, airfoil wings and tails from their real planforms, bubble canopies, ducted intakes and flush windows.
- The Cessna is the **172S Skyhawk** (8.28 m long, 11.0 m span); its propeller spins.
- Each class handles differently (light, airliner, jet). A levelling assist (L, or Level on touch) brings the nose and wings back when you let go.
- Roofs and buildings are crashes, not landings, and taxiing stops at buildings.
- The camera scales with the aircraft, and C switches between chase and a pilot view. The road-car cockpit is never used.
- The takeoff-and-landing challenge (in the hangar list) gives runway guidance and grades the touchdown on alignment, speed and sink.

**Boats.**
- Sailboats sail by the wind: W/S sheet in and out, there is a no-go zone (in irons), you tack, and the HUD shows wind, point of sail and trim. The sail swings to leeward, and the hull heels.
- The buoy course is in the marina list.
- Motorboats have a wake and bow spray.
- The Regulator 41 is rebuilt (console, glass, leaning post, T-top with radar, cushions, bow rail, outboard cowls); you see over the console from the helm.
- The HUD and touch labels are the boat's, and there is a touch Fish button.

**Cars.** The Mustang GT500, AMG GT 63, GT-R Nismo, Supra, Civic Type R, RS Q8, Jesko Absolut, Zonda F and Challenger Hellcat are redrawn on the smooth body builder, to published sizes. Their editions keep their own models.

**Checks.**
- Played in the real game (headless Chrome on the GPU, driven by script):
  - a full timed lap on each circuit; a 400 m shortcut and a reset (neither saved)
  - old records dropped on reload; Spa lap with the hills
  - the Cessna challenge (takeoff, a 46° pull and release, a circuit and a landing: graded 100); every aircraft airborne in the pilot and chase views
  - both boats under way; fishing by touch in portrait and landscape; the aircraft's touch throttle and Level
  - 60 fps while the camera turns in roam, Spa and Monaco; the garage panel; bike cockpits the same as v110.99
- Automated: 29 Node tests, including the new f1-lap-test and f1-race-test.
- Not played by hand.

**Still open.**
- The 727 and a jet have not flown the full landing challenge in the game; only the Cessna has, and the jets are covered by the flight tests.
- Only the Regulator 41 and the Laser got the detailed rebuild; the other 12 boats have the new wake and controls only.
- AI cars do not react to being hit.

---

# For Codex: v110.99 (branch `v110-beta`)

v110.99 redraws the C8 Corvette and the Revuelto and fixes Bayshore's car list. Not deployed by Claude. Confirm **V110.99 BETA** / **v110.99** (five labels).

- **C8 and Revuelto (`vehicle-models.js`, "C8 Corvette and Revuelto, redrawn"):** both on the smooth body builder the newer cars use (one lofted shell; lamps, vents and intakes lie on it), from published sizes, replacing the older builders that left surfaces floating (the new ones are kept aside and applied at END FLEET, because the older definitions come later in the file). The C8: cab-forward profile, the big intake ahead of each rear wheel, sharp lamps, engine glass behind the cabin, quad exhausts, a lip wing. The Revuelto: lower angular wedge, flank crease, deep side intakes, Y lamps front and back, hexagonal exhausts set high, louvred engine cover, small wing. The C8.R edition builds on the new C8. Photo-checked overhang fits (`vehicle-fit.mjs`) still apply; both are still scaled to the real cars (`vehicle-real.mjs`).
- **Cabins:** both seats 5 cm lower (`SEAT_UP`), as for the Divo.
- **Bayshore (`playcanvas-drive.mjs`):** the car list no longer shows the Rennsport (or the OneWheel, pizza Vespa, weighted kart, hamster wheel) as separate cars: each is its base vehicle's edition tick, as in the Grove.
- **Tests:** 27, all pass. Checked in the inspector and from the C8's driver's seat; not driven by hand.
- **Not done:** the other older cars (Mustang, AMG, GT-R, Supra, Civic, RS Q8, Jesko, Zonda, Hellcat) have not been redrawn this way.

---

# For Codex: v110.98 (branch `v110-beta`)

v110.98 adds the Bumblebee transformation. Not deployed by Claude. Confirm **V110.98 BETA** / **v110.98** (five labels).

- **`grove-robot.mjs` (new):** 22 blocks in the edition's yellow with black and grey, each with a packed place inside the car's outline and a standing place in a 4 m robot (chest with grille and windows, head with blue eyes, door wings and back panels, arms, legs, the four wheels at shoulders and knees). `transformAt` eases and spins them between the two; walking swings legs and arms.
- **In the game:** in the Camaro's or the Beetle's Bumblebee edition, in free roam and stopped, T transforms (1.4 s, the car holds still); the robot walks with the car's controls up to about 25 km/h, with footstep thumps; T again folds it back. The camera rises behind it (or sits in its head in the cockpit view). A one-time hint says "Press T to transform". R, changing car or leaving free roam folds it at once.
- **Tests:** 27, all pass; `park-test.mjs` checks the robot packs inside the car, stands about 4 m and strides.
- **Not done:** the robot uses the car's collision box (it is not taller for collisions); not played by hand.

---

# For Codex: v110.97 (branch `v110-beta`)

v110.97 adds the park: the rollercoaster, the minecart and the dinosaur run. Not deployed by Claude. Confirm **V110.97 BETA** / **v110.97** (five labels).

- **`grove-park.mjs` (new):** a place of its own like the F1 circuits (Modes menu: "The park"). A rollercoaster (536 m: station, chain lift to 31 m, drop, vertical loop, banked turn, camelback hills; up to about 83 km/h), a minecart on timber trestles through timbered tunnels with chain pulls (433 m, about two minutes), and a jungle dirt loop where a T. rex (striding legs, footstep thumps) runs you down: it starts 50 m behind at 9 m/s and reaches 24 m/s; stay ahead for 75 s. Track maths: closed Catmull-Rom rail with parallel-transported up vectors and a little banking; gravity, rolling drag, chain lifts, anti-rollback, station brakes.
- **In the game (`playcanvas-grove-drive.mjs`):** riding hides your car and puts the camera on the train (first person, or C for the view from behind); one lap, then you are back in your car by the station; E by a station rides again, E at the jungle gate runs again, R ends either. HUD for speed and height, and for time left and the T. rex's distance. The Leave button returns to free roam.
- **Fixes found on the way:** district traffic no longer shows or collides on the F1 circuits or in the park.
- **Tests:** 27, all pass; `park-test.mjs` (added): both rides lap station to station without rolling back, the coaster inverts and stays above ground, the T. rex catches a parked car and cannot catch 100 km/h.
- **Not done:** not played by hand (screens checked: the coaster climbing into the loop, the minecart on its trestle, the T. rex on the jungle road); the T. rex does not avoid trees.

---

# For Codex: v110.96 (branch `v110-beta`)

v110.96 opens the sailing club and yacht club, adds dolphins and car-towed wakeboarding. Not deployed by Claude. Confirm **V110.96 BETA** / **v110.96** (five labels).

- **Launch points (`playcanvas-grove-drive.mjs` `ports`):** Dinner Key Marina and Coral Reef Yacht Club offer every boat; the US Sailing Center offers the sailboats and the coach boat. E at any of them opens its list; the boat goes in near that one. Marker texts updated (`grove-design.mjs`).
- **Dolphins (`grove-water-fun.mjs`, new):** a pod of three rides beside a moving boat for about 15 s every half minute or so (the first sooner), leaping in turn.
- **Wakeboarding:** beside open water in a car (not on a bike), slow, E hooks a wakeboarder on an 18 m rope, towed behind and out over the water; the rope is drawn. Running the rider onto land wipes out. E again lets go: you ride on as the rider (A / D carve, Space hops) until the board sinks or reaches the shore, then you are back at the car where you let go. R ends it.
- **Tests:** all 26 pass; `boats-test` covers the dolphins' leaps and the wakeboard (towed to the side, glides, carves, sinks, stops at a shore).
- **Checked in the page:** the Sailing Center's list, the tow and rope, riding on after letting go. **Not seen:** dolphins in the page (the hidden browser pane runs the game too slowly to reach the timer); not played by hand.

---

# For Codex: v110.95 (branch `v110-beta`)

v110.95 finishes the airport's roster, folds the landing gear and gives aircraft and boats their own sound. Not deployed by Claude. Confirm **V110.95 BETA** / **v110.95** (five labels).

- **Aircraft (`grove-aircraft.mjs`):** the 727 in the requested Epstein livery (`b727e`, white with a dark blue cheatline; no registration or lettering drawn), and a Fantasy group: Batwing (one scalloped bat wing, twin engines and fins), Starscream (the F-15 shape in grey with red intakes and wing bands, blue fins), Iron Man flight (a flying suit: a figure along the line of flight; takes off at 6 m/s, never stalls) and the T-Jet (a wide T bar with five canopies, the stem and engines behind). Look-alikes for a private game.
- **Landing gear:** its own geometry (`gear`, hung from `gearH`); `planeDrive` folds it up above 25 m (or when fast) and lowers it low and slow; the HUD says gear up / down. The Cessna's gear is fixed; the suit has none.
- **Sound (`grove-craft-audio.mjs`, new):** jet roar and turbine whine, a propeller engine's buzz, the flying suit's softer roar, and an outboard's burble with hull hiss for boats; the car engine is quiet meanwhile. Follows the mute.
- **Tests:** all 26 pass; `aircraft-test` checks the new aircraft and the separate gear.
- **Not done:** the sounds were not listened to (the browser pane was hidden); not flown by hand.

---

# For Codex: v110.94 (branch `v110-beta`)

v110.94 adds the fantasy vehicles. Not deployed by Claude. Confirm **V110.94 BETA** / **v110.94** (five labels).

- **New (`vehicle-models.js`, "Fantasy vehicles (v110.94)", and `ghostrider` after the Fat Boy):** an Optimus Prime-style long-nose tractor (red with flames over blue, chrome grille, stacks and tanks; 2.72 m so it clears the garage ceiling), Lightning McQueen (eyes for a windscreen, bolt, 95 in seven-segment decals), Peter Parkedcar (red over blue, web and spider on the hood, mask eyes), the Mystery Machine (flower van with roof rack and nose spare), the T-Car (white and blue wedge with a T on the hood and twin fins), and a Ghost Rider bike (black Fat Boy, glowing flames round both wheels and the exhaust, skull lamp). The Batmobile moves to the Fantasy tab.
- **Eyes on the windscreen:** McQueen and Parkedcar drop their front glass (`noScreen`) so the eyes painted on the body show; their first-person view is from the nose (`m.eye`, the open-seat cockpit view).
- **Rights:** look-alikes made by hand for a private game; names and looks belong to others and need renaming or permission before any public or paid release.
- **Tests:** all 26 pass. Not driven by hand.

---

# For Codex: v110.93 (branch `v110-beta`)

v110.93 makes the cage ball a glass ball (the owner: "make the baller a full glass sphere"). Not deployed by Claude. Confirm **V110.93 BETA** / **v110.93** (five labels).

- **`baller` (`vehicle-models.js`):** a clear 2 m sphere with a painted band round its middle, a seated driver and helmet inside, on four smaller inner wheels. Garage name "Glass ball".
- **New surface `clear` (`playcanvas-vehicles.mjs`):** see-through glass (opacity 0.2, both sides, no depth write, sky reflection). Ordinary windows stay the shiny black `glass`.
- **Tests:** all 26 pass. Not driven by hand.

---

# For Codex: v110.92 (branch `v110-beta`)

v110.92 adds the small vehicles. It has not been deployed by Claude. Confirm **V110.92 BETA** / **v110.92** (five labels).

- **New (`vehicle-models.js`, "Small vehicles (v110.92)"):** electric kick scooter (edition: OneWheel board), the Vespa's pizza-delivery edition (`vespa_pizza`), go-kart with a driver (edition: weighted kart with lead ballast), a 2 m roll-cage ball (edition: a hamster wheel you run inside). New rider poses `stand`, `board`, `run`.
- **Editions as their own entries:** a GARAGE entry with `editionOf` is the base vehicle's special-edition tick, as the Rennsport already was (`variantOf` in `playcanvas-vehicles.mjs`; the garage's tick picks the variant or the base). OneWheel, pizza Vespa, weighted kart and hamster wheel use it.
- **One-wheeled rides:** the bike rig stands on two tyres in the same place (one hidden in the other); `GARAGE[id].wheelbase` gives the handling a sensible wheelbase. The bike tyre filter now takes 10 in tyres.
- **Open seats:** a model with `eye` (go-kart, cage ball) takes the F1 cockpit view from that eye (`f1-cockpit.mjs`, both drive pages).
- **Tests:** all 26 pass; `damage-test` skips `noPanels` entries (go-kart, cage ball).
- **Not done:** not ridden by hand; the hamster wheel's side spokes stay still while the rungs and tread turn.

---

# For Codex: v110.91 (branch `v110-beta`)

v110.91 adds eleven utility vehicles. It has not been deployed by Claude. Confirm **V110.91 BETA** / **v110.91** (five labels).

- **New vehicles (`vehicle-models.js`, "Utility vehicles (v110.91)"):** F-150 with spiked lug nuts (the Raptor's body; the spikes are on the 3D wheels, `wheelGeometry` `spec.spikes`), tow truck with a stowed motorcycle ramp and a rear boom, short school bus (edition: an armoured battle bus of this game's own design: plated windows, ram, roof rack), Jeep (edition: Jurassic Park livery), Hummer EV (edition: Cybertruck, its own model `cybertruck` through `editions.hummerev.model`), presidential limousine with flags, paddy wagon, coach's SUV towing a dinghy trailer (trailer faces carry `fixed: 'trailer'`, so they never become a loose panel), lowrider on wire wheels, golf cart and a tank (hidden corner wheels inside the tracks carry it). Built to size; none is in `vehicle-real.mjs`.
- **Garage:** new tabs Utility, Small and Fantasy (`CATEGORIES`); GARAGE stats, wheel styles, borrowed engine sounds (`playcanvas-audio.mjs`), suspension classes, engine layouts and panel layouts for each.
- **Tests:** all 26 pass; `damage-test` skips `fixed` faces like the game does.
- **Not done:** not driven by hand; the tank's turret does not turn; the battle bus edition's balloon-free look is deliberate (no game's bus is copied). This is a private game: names would need renaming or permission before any public or paid release.

---

# For Codex: v110.90 (branch `v110-beta`)

v110.90 opens Miami International for flying. It has not been deployed by Claude. Confirm **V110.90 BETA** / **v110.90** (five labels).

- **`grove-aircraft.mjs`:** F/A-18 Hornet, F-16, F-15, F-22, F-35, A-10 Warthog, a Boeing 727 in a plain private livery, and a Cessna stand-in (the exact model is still to be picked). Hand-drawn 3D models at the published sizes (fuselage, canopy or windows, swept wings, single or twin tails, intakes, engines, the A-10's pods and gun, the 727's T-tail and three rear engines, the Cessna's high wing and propeller, landing gear). No markings, roundels or lettering.
- **Flight (`planeStep`):** arcade. W / S throttle, A / D roll (nose-wheel steering on the ground), Space pulls up, Shift pushes down; a bank turns it (quick at speed). Lift-off past each aircraft's rotate speed, a stall drops the nose, a landing harder than 5 m/s or a wing on the ground, flying into the ground, a roof or the water puts it back on the runway (R does the same). Ground and roofs come from the terrain and the building height map.
- **In the game:** near the airport a banner says "Press E to pick an aircraft"; E opens the list; the aircraft waits at the start of the longest runway (09/27, 573 m). The run HUD shows altitude, speed and throttle (and STALL). E on the ground and stopped takes you back to your car; G as well. The chase camera follows the altitude (`state.jet.alt`, with `state.jet.plane`).
- **Tests:** `aircraft-test.mjs` (added): models build; each aircraft lifts off inside the runway, climbs and turns; a dive crashes; a gentle approach lands; a stall drops the nose.
- **Not done:** the requested "Epstein" 727 variant was not made (it would name a real person; it needs the owner's decision); the fantasy aircraft (Batwing, Starscream, Iron Man flight, T-Jet) are characters owned by others and were not made; gear does not retract; aircraft use the car's engine sound; not flown by hand.

---

# For Codex: v110.89 (branch `v110-beta`)

v110.89 opens Dinner Key Marina: drive there, press E, pick a boat, and fish from it. It has not been deployed by Claude. Confirm **V110.89 BETA** / **v110.89** (five labels).

- **`grove-boats.mjs`:** 14 boats from the owner's list: Regulator 41, 37, 28; Valhalla V-46, V-33; Bay Boat 29; HCB 65 Estrella; a Viking sportfish and an Everglades as stand-ins (the exact models are still to be picked); an offshore speedboat; the Zodiac Open 24 coach boat; C420, Laser and Melges 24 sailboats. Hand-drawn 3D models at the published sizes (deep-V hull, deck, console and T-top or hardtop, outboards; flybridge and tuna tower; RIB tubes; mast and sails). No badges or lettering.
- **Handling (`boatStep`):** thrust and hull drag up to each boat's top speed, planing (the bow lifts, then levels), slip in a turn, coasting; land and docks are solid (the hull's corners must stay on water cells). Boats bob and lean in the water at y -0.32.
- **In the game:** near the marina a banner says "Press E to pick a boat"; E opens the pause menu with the marina list; the boat starts on open water near the marina, the car stays where you left it. E (or G) takes you back to your car. R stops the boat. The marina marker now shows on the minimap.
- **Fishing:** stopped (under about 2 kn), Space casts; after 2-8 s a fish bites; Space within 1.6 s lands it (species and weight), too early reels in empty, too late it gets away.
- **Dev:** the local test server is now `serve.py` (threaded, long queue): the stock one dropped module requests and the page never finished loading.
- **Tests:** `boats-test.mjs` (added): models build, speed, planing, turning, coasting, the shore stops the bow, fishing.
- **Not done:** boats use the car's engine sound; no wake or spray; dolphins, wakeboarding and the sailing and yacht club launch points are next; not played by hand.

---

# For Codex: v110.88 (branch `v110-beta`)

v110.88 adds three F1 circuits (Miami, Monaco, Spa) as places of their own, like the endless I-95, with timed laps. It has not been deployed by Claude. Confirm **V110.88 BETA** / **v110.88** (five labels).

- **`f1-tracks.mjs`:** each circuit is a closed curve through hand-drawn points, scaled to the real lap length (5.412, 3.337 and 7.004 km). The layouts are drawn from the circuits' well-known shapes, not traced from a map, and they are flat (Spa's hills are not modelled). Width 14 / 10 / 14 m; run-off paved (Miami), street walls close in (Monaco, Armco 1.6 m beyond the kerb), grass and tyre walls far out (Spa). Kerbs on the corners, edge lines, a start line, ten grid boxes, a light gantry, grandstands and a pit building; buildings along Monaco's walls, a stadium in Miami's infield, a forest at Spa.
- **Surface:** `trackSurface` gives road, kerb, run-off, or solid exactly beyond the drawn walls (by distance from the middle line). Walls are not drawn where an inside offset would fold back over the track.
- **In the game:** Esc / MODES has an F1 circuits card with Miami, Monaco and Spa. `startTrack(id)` starts on the grid in the car you have; R resets to the middle line; Leave or Free roam goes back to free roam; G to the garage. The lap starts when you cross the line; the best lap per circuit is kept in `slipstream-f1-laps`.
- **Tests:** `tracks-test.mjs` (added to the run list): lap length, no part of a circuit near another, every corner at least 6.5 m radius, road / kerb / wall where drawn, grid slots on the road, lap progress.
- **Not done:** no other cars on the circuits; no elevation; lap timing was checked by reading the code, not in a played lap (the test browser was in the background); layouts are approximate.

---

# For Codex: v110.87 (branch `v110-beta`)

v110.87 adds a Formula One car (no team) to the garage, with a one-seat cockpit view. It has not been deployed by Claude. Confirm **V110.87 BETA** / **v110.87** (five labels).

- **Model (`FLEET.f1` in `vehicle-models.js`):** 5.6 m long, 2.0 m wide, 3.6 m wheelbase, 18 in wheels on slicks (305 mm front, 405 mm rear). Nose and survival cell, cockpit rim, airbox, engine cover with a fin, halo, sidepods with inlets and mirrors, floor with edge fins, diffuser and plank, a four-element front wing and a rear wing with flap and beam wing, push/pull-rod suspension, a driver with a helmet. An original livery in the chosen paint with carbon: no team, sponsor, number or lettering. No painted `body` part, so `dressBody` leaves it alone.
- **Garage:** `GARAGE.f1` (Cars tab): 798 kg, about 740 kW, grip 17.5, brakes 16, 345 km/h. Gameplay estimates, not tuned by hand.
- **Cockpit (`f1-cockpit.mjs`):** the camera sits just ahead of the driver's visor, so the car's own 3D model is the view (wheel, halo pillar, nose, front tyres and wing). No road-car cabin is built for it (Grove and Bayshore).
- **Sound and damage:** an F1 engine profile (1.6 V6 turbo, 13,000 rpm) and gearbox in `playcanvas-engine109.mjs`; a mid-mounted V6 under its cover (`vehicle-panels.mjs`, `vehicle-internals.mjs`). `damage-test.mjs` skips the road-car ten-panel check for it (no doors or lids).
- **Not done:** the F1 tracks (Miami, Monaco, Spa) are next; the car has not been driven by hand.

---

# For Codex: v110.86 (branch `v110-beta`)

v110.86 rebuilds the normal Bugatti Chiron and smooths the shading of the older cars' painted bodies. It has not been deployed by Claude. Confirm **V110.86 BETA** / **v110.86** (five labels).

- **Chiron:** the owner found the Divo excellent and the normal Chiron bad (a crumpled nose, a hole at the C-line, a lumpy body). `FLEET.chiron` now builds on the Divo's body (`FLEET.divo` with `plain: true`): its own paint, a carbon lower body and C-line, dark accents instead of red, and a flush rear spoiler instead of the Divo's fixed wing. `FIT.chiron` still fits the roof line to the Chiron's photo trace. The Divo edition is unchanged.
- **Smoother shading:** `partNormals` smooths a painted closed body that sets no crease of its own across folds up to about 72 degrees (0.3; it was 57 degrees, 0.55). The "angular" bodies (C8, Revuelto, DeLorean and others) smooth up to about 37 degrees (0.8; they were 0.94, about 20 degrees), so their panels read as curved paint instead of flat facets while sharp creases stay sharp.
- **Not done:** the owner asked for every older car to be redesigned to the GT40's standard. Only the Chiron is rebuilt; the C8, Revuelto and the rest keep their bodies (shading only). Their floating details (side blades and intakes) are not fixed yet.

---

# For Codex: v110.85 (branch `v110-beta`)

v110.85 is car and bike work from the owner's list: engines under panels, cabin view, turbo sound, Rennsport hood and lettering, the Miata's LS engine, RaptorTrax and G-Class sizes, a 3D bike first-person view, and three bikes back in the garage. It has not been deployed by Claude. Confirm **V110.85 BETA** / **v110.85** (five labels).

- **Engines under panels:** front and mid engines already showed when a lid came off. A rear engine (911, Rennsport) sat mostly under the rear window; it now sits under the opening its lid leaves (`underStructure`, `rearLid`). A stripe across a lid and the roof now goes with the lid when half its corners are on it (`panelKey` in `buildCar`).
- **Cabin view:** the Divo's seat was 11 cm higher than the rest (its roof filled the view); `SEAT_UP.divo` -0.05 and an `EYE` tweak.
- **Turbo sound (`playcanvas-engine109.mjs`):** a narrow, nearly tonal whistle that climbs with shaft speed, a whoosh while it spools, and a blow-off on lift that opens high and falls over about half a second, with a short low chuff. Flutter fades with it.
- **Rennsport:** the hood now falls from the windscreen to the nose in one convex curve (it dipped). All maker and model lettering is gone from the car (side, windscreen, rear, wing, end plates); the race number stays. Ford, Raptor and GT500 lettering are gone from those cars too.
- **Miata Twin-Turbo LS:** the stacked blocks are replaced by an LS V8 standing up through the cut hood: valve covers and coil packs, intake with runners and throttle body, headers to a turbo each side with filters, charge pipes to the intercooler, wastegates with dump pipes.
- **RaptorTrax:** sized for its tracks (Raptor + 0.30 m tall, + 0.15 m wide) instead of squashed to the Raptor's height (`realScale`). **G-Class:** the longer overhang is now at the back (`FIT.g63.front` 0.40), as on the real car with its spare.
- **Bike first person:** from the rider's own helmet in 3D (`eyeAt`); the bike and the rider's own body and gloves are drawn, the head is hidden. The v109 2D overlay and the floating cockpit hands are not used.
- **Bikes:** Ducati Panigale V4 R, Harley-Davidson Fat Boy and Vespa GTS 310 are back (Bikes tab), built in 3D in `vehicle-models.js` with their own riding positions (`superbike`, `cruiser`, `scooter`). Their stats are gameplay estimates. No badges or lettering.
- **Dev:** `playcanvas-inspect.html?car=<id>&garage=1[&special=1]` shows the garage version of a car or bike.
- **Not done:** playing by hand; the three bikes' handling was not tuned by hand; other cars' cabin views were not checked one by one; the old cars' smooth redesign has not started.

---

# For Codex: v110.84 (branch `v110-beta`)

v110.84 joins up The Grove's streets, opens I-95 to every street that reaches it, adds car parks with marked stalls, and changes the mode menu, the boost key, bike wheelies, the chase camera and the garage list. It has not been deployed by Claude. Confirm **V110.84 BETA** / **v110.84** in the page footers and Legacy's labels (five labels).

- **Streets (`tools/grove/connect-roads.mjs`, run by `build-grove.mjs`):** it changes `grove-world.json` and keeps the map package's own streets and car parks in `roadsOSM` / `parkingOSM`, so it can run again. It widens 50 narrow two-way roads (4.6 m service roads over 60 m to 6–6.5 m, 4 m streets to 6 m) where they clear buildings and water. It joins 29 dead ends to the nearest street in a clear straight line, stops 5 service roads short of the buildings they ran into, ends 18 service roads in a car park (`gen: 'end'`), and turns 15 groups of parallel parking aisles (Dinner Key and others) into car parks (`gen: 'aisles'`). 71 street ends are left (113 before): residential ones keep their turning circle; service ones had no room.
- **I-95 wall (`grove-mouths.mjs`):** every street that crosses the wall opens (49 openings, `deadEnds` is empty). Ordinary traffic still turns back at the wall line.
- **Stalls (`grove-lots.mjs`):** `lotStalls` puts 2.6 × 5.2 m nose-in stalls on both sides of each aisle in every car park (1307), drawn as white lines and used for parked cars (`parkingSlots(..., stalls)`). Aisles inside a car park have no road lines.
- **Workshop:** the street sign on posts (it stood in the road) is gone; the sign over the door stays.
- **Modes:** the row of mode buttons is gone. Esc or MODES (top right) opens the pause menu, which lists Free roam, Time trial, Drift, Highway run and Garage as cards. The Legacy link left the pause menu (it is still in the top bar). The logo and the borrowed "know-how" heading are gone.
- **Boost:** Ctrl (left or right) on The Grove and Bayshore; B no longer boosts. Ctrl+W could close the tab, so in full screen the page locks the keys (`navigator.keyboard.lock`), and leaving the page while driving asks first. Legacy is unchanged (Shift).
- **Bikes:** the front only lifts under boost.
- **Chase camera:** turns round one fixed point in the middle of the car (`PIVOT_Y`), not a point ahead of it.
- **Garage:** tabs for Cars, Trucks, SUVs and Bikes (`CATEGORY` in `playcanvas-vehicles.mjs`). The Rennsport is no longer its own list entry: it is the 911's special edition tick. The Camaro and the Beetle are plain cars, with a Bumblebee edition (yellow, two black stripes).
- **Tests:** `roads-test.mjs` checks the open wall, joined streets, stalls and widths; `handling-test.mjs` checks no wheelie without boost; `onfoot-test.mjs` checks the new ids and that Legacy is not in the pause menu.
- **Not done:** playing by hand, phones and other browsers, and the real frame rate. Bayshore's own car list still shows the Rennsport as a separate car.

---

# For Codex: v110.83 (branch `v110-beta`)

v110.83 gives The Grove's small roads the main roads' detail, and replaces the resource monitor with an optional FPS counter. It has not been deployed by Claude. Confirm **V110.83 BETA** / **v110.83** in the page footers and Legacy's labels (the two labels in the monitor went with it, so there are five).

- **Small roads:** residential and unclassified streets have raised sidewalks, gutters, drains, covers, repair patches, centre lines (two-way) or arrows (one-way), and edge lines. Service roads have the same surface and lines, and a narrow raised curb (`run.walk` 0.4 m) beside grass only, so car parks stay open. All 16 turning circles have a raised sidewalk. `run.walk` replaces `RELIEF.walk` wherever a run's width is needed.
- **Parking bays:** `parkingBays` in `grove-traffic.mjs` makes one fixed list of 260 marked, flush bays. The curb stops for each one, its lines are drawn from it, and cars beside small streets park only there.
- **Curb heights:** the lookup could miss a grid square that a curb only just touched, so a wheel would drop. It now covers every square.
- **Turning circle on I-95:** SW 25th Terrace had one on the motorway. It is gone.
- **Streetlights:** small streets and service roads are lit. Seven main-street lights stood in a driveway or on a road; none do now. The light counter now counts.
- **FPS counter:** `fps-counter.mjs`, with a switch under AUDIO / VIDEO on all three pages. Off by default; the choice is saved in `slipstream-show-fps`. The resource monitor and its styles are gone from all three pages. Legacy's game rules are unchanged.
- **Tests:** `roads-test.mjs` checks small-road curbs, circles, bays and the FPS setting. `relief-test.mjs` and `onfoot-test.mjs` use each run's own width.
- **Not done:** the game's real frame rate was not measured. The map has about 7% more triangles than v110.82, and working out the curbs takes about 2.4 s at load in Node (about 0.75 s before).

---

# For Codex: v110.82 (branch `v110-beta`)

v110.82 fixes The Grove's roads, I-95 entrances and exits, curbs and road lines. The user asked for updates to go to `v110-beta` unless they say otherwise. It has not been deployed by Claude. Confirm **V110.82 BETA** / **v110.82**.

- **I-95 entrances:** `grove-mouths.mjs` makes one list of openings. The drawn wall, the solid wall, the paving and the lines all use it, so there are no leftover solid pieces beside an opening. South Dixie Highway (both sides), SW 22nd Avenue, Aviation Avenue, Tigertail Avenue and Mary Street now open onto I-95. The ramps' openings match their paving (SW 27th and Grand had about 92 m of missing wall). 32 other streets stay closed, each with a barricade on top of the wall. `design.i95.connections` is gone: use `design.i95.mouths`.
- **Traffic:** ordinary traffic still does not join I-95 (`raster.trafficAt`).
- **Endless I-95 exits:** `highway-exit.mjs` holds the shape for both drawing and collision. Before, the shoulder after an exit was solid for about 190 m with nothing drawn, the taper did not match its wall, and the end wall and closed exits were solid beyond what was drawn.
- **Roads:** 505 of the 506 mapped streets are drawn as road surfaces (115 before; the other one has nothing to draw). Residential streets get centre lines and flush concrete edges. Streets get give-way or stop lines where they meet a higher-ranked street. Lines are all at one height (`MARK`), stop at the right places, and run through the joins between pieces of one street (`grove-streets.mjs`). Nothing of a street is drawn on I-95.
- **Curbs:** raised sidewalks turn bends as one joined piece (`runSpan`, `j0`, `j1`, `m0`, `m1`). None overlap (149 pairs did) and none stand on a road.
- **Signals:** crosswalks and new stop lines use the place worked out in `grove-traffic.mjs` (`approach.cross`), and traffic stops before them. Streets too short for a crosswalk have none (17 of 118 approaches).
- **Traffic overlap fixed:** two cars moving into each other in the same step were both let through. Both now go back. All 200 fixed sequences pass (5 failed before).
- **Removed:** the last Chop Shop map pins, signs, parking spots, routes and data, the police siren sound and an unused theft check. Bayshore Precision's course, medals and times are unchanged. Legacy still has its own Police Chase mode.
- **Tests:** new `roads-test.mjs`. `wall-test.mjs`, `activities-test.mjs` and `onfoot-test.mjs` were updated for the changes above.
- **Not done:** frame rate was not measured. Asphalt and I-95 closure signs were not remodelled. The rest of the new vehicle, track, boat and aircraft list is still to do.

---

# For Codex: v110.81 (branch `grove-slice-activities`)

v110.81 adds the first five new vehicles from the user's list, and pink paint. It has not been deployed. Confirm **V110.81 BETA** / **v110.81**.

- **New cars:** the cammed Corvette C6 Z06 (`c6z06`), Infiniti G35 Coupe, DeLorean DMC-12, Volkswagen Beetle and a Chevrolet Camaro with Bumblebee stripes. The garage has 26 vehicles, all free.
- **Source:** `dev/vehicle-src/roster81.js`. The same block is in `dist/vehicle-models.js`, before the GT40. Never run `splice.py`; it drops newer edits.
- **Designs:** drawn for this game with the same body builder as the Supra and R34. No badges, film markings or characters. The Camaro's stripes go over any paint.
- **Estimates:** sizes are from memory and have not been checked against a source or photo. Power, weight, grip, brakes and top speed are gameplay estimates. Engine sounds are borrowed from other cars.
- **Default colours:** a garage entry can set `paint`, used until the player chooses one. The Beetle's flat-four engine is a new layout in `vehicle-internals.mjs`.
- **Test:** `onfoot-test.mjs` checks every garage car's model, paint and engine, and each new car's size, wheels, body details and hidden structure.
- **Rights:** real car names and designs are not cleared for a public or paid release.
- **Not done yet:** the F1 car, and all the utility, small and fantasy vehicles, F1 tracks, stunt modes, boats and aircraft.

---

# For Codex: v110.80 (branch `grove-slice-activities`)

v110.80 makes The Grove free roam with every car, following the user's new direction. It has not been deployed. Confirm **V110.80 BETA** / **v110.80**.

- **Start:** players start driving in free roam. G or the Garage button opens the garage from anywhere. Every car (including the Batmobile, with no code), its edition if it has one, and every part is free from the first launch. The `secret` flag, prices, purchases and goals are gone.
- **Removed:** NPC car theft, hotwiring, the Chop Shop, the bank job, wanted levels, police, fighting, money, the borrowed Civic and paid runs. Deleted: `grove-police.mjs`, `grove-takeover.mjs`, `grove-career.mjs` and `grove-activity-records.mjs`, with the career and paid-activity tests. Your developer options for cars, police and money are gone because nothing uses them now. The other developer options stay.
- **Saves:** paint, wheels, trim and parts are still saved for each car under the same key, and old setups load. The old money save is never read or changed.
- **Free play:** Bayshore Precision (cars only), the dirt loop and Endless I-95 start straight from on-screen buttons in the player's own car. Leave returns to free roam. Best times are kept.
- **Traffic damage:** its rules moved to `grove-contact.mjs`.
- **Buildings:** the old Chop Shop building is now an open workshop (`grove-workshop.mjs`) with the same solid walls. Bayline Bank can still be visited.
- **Legacy:** the original game (`index.html`) is linked from the menus of The Grove and Bayshore, and from The Grove's pause screen.
- **Memory and switching:** the garage kept every car, edition and paint it built (2.6 GB after about ten cars). It now keeps the newest four and the Ninja, and frees the rest (`trimCars`, `cabin.destroy`, `VehicleModels.forget`; shared wheels hold their own reference). After all 21 cars and 15 editions, it peaked at 1.84 GB. Each face's glass and panel are now worked out once (`perFace`). Seven builds had identical shapes before and after. The first build of a detailed car still takes several seconds (Mustang 10.5 s, down from about 30 s), so switching to a new car is not yet immediate. Recent cars come back in about 2 ms.
- **Not removed yet:** `grove-activities.mjs` and its JSON still hold the old Chop Shop routes. The game does not use them.
- **Known:** the random traffic overlap in `test-grove.mjs` (see v110.74) is not fixed. The new vehicles, F1 tracks, boats and aircraft have not been started.

---

# For Codex: v110.79 (branch `grove-slice-activities`)

v110.79 remodels cabin seats, vents and dash parts, the Rennsport's gauges, the Ninja rider's view, the Roadster's thrusters and the weather. It builds on your v110.78 and has not been deployed. Confirm **V110.79 BETA** / **v110.79**.

- **New `cabin-details.mjs`** (pure): `seat`, `ventRect`, `dashDetails` and `nozzle`. Seats stay behind the driver's eye, and dash parts stay below the dash top and clear of the screens. Steering wheels, hands, mirrors and screen positions are unchanged.
- **Gauges:** the Rennsport's gauges gain a red zone, a value arc and a lit needle. Other cars keep their restored v109 screens, which are unchanged.
- **Ninja rider's view:** the v109 layout is kept, so it covers the same part of the road. It gains shading, a numbered tach, cables, bolts and glove details. Its mirrors are still painted, not live, but now use the current weather's colours.
- **Thrusters:** always-visible metal nozzles, and bright knots along each plume. Positions, sizes and flight are unchanged. The two tail plumes used to fire forward, inside the car. They now fire out of the tail.
- **Weather:** rain in three depths with splashes, soft snowflakes, and forked lightning. Lightning used to flash at 75% and flicker. It now rises to 30% and fades once, and is off when the system asks for reduced motion.
- **Test:** `onfoot-test.mjs` checks the new solid parts. The weather and the rider's view are 2D drawings and have no automatic test.
- **Next:** the user has set a new direction for v110: free roam, every car free from the first launch, no missions, theft or police, and a clear Legacy option. Your temporary developer unlock is still in place for now.
- **Known:** the random traffic overlap in `test-grove.mjs` (see v110.74) is not fixed.

---

# For Codex: v110.76 (branch `grove-slice-activities`)

v110.76 remodels the activity props, the dirt loop, the endless I-95 mode, the scenery beyond I-95 and more of the waterfront. It has not been deployed. Confirm **V110.76 BETA** / **v110.76**.

- **New `grove-roadside.mjs`** (pure): course pylons, cones, tyres, light palms, road lamps, trusses, distant buildings, thatch, the yacht club's lantern, the trailer dinghy and the service lift's parts.
- **Solid parts are unchanged:** pylons (.14 m), tyre stacks (.4 m), gantry legs, sign posts, bollards and the boats' boxes. Pylons used to be drawn slightly wider than their solid part at the top; now they are not.
- **Activity signs** gain frames, and the wider ones gain lamps. `signFrame` takes `ground`, so its height rules work on hills. Painted markings, lettering, boards and the P signs' panels are unchanged.
- **Endless I-95:** the random numbers are used in the same order, so palms and buildings stay where they were. Its tile is drawn four times, and the test limits the new palms, lamps and buildings to 80,000 triangles in all. The road, markings, barriers and exit signs' panels are unchanged.
- **Beyond I-95:** palms, street lamps and cones are new. Barricades, utility poles, wires and shrubs are unchanged. The city buildings there were not checked.
- **Waterfront:** Monty's palapas have layered thatch over their old roof. The yacht club has a lantern, only where its footprint's centre is inside its walls; its walls, arches and flagpole are unchanged. The sailing centre's boats have real hulls and trailers.
- **Still using v110.57 drawing code:** Roadster thrusters, 2D weather, the Ninja rider's view, and cockpit dashes and gauges.
- **Test:** `onfoot-test.mjs` checks sizes, clearance, triangle counts and the I-95 limit.
- **Known:** the random traffic overlap in `test-grove.mjs` (see v110.74) is not fixed.

---

# For Codex: v110.75 (branch `grove-slice-activities`)

v110.75 remodels The Grove's traffic signals, airliners, control tower, sign frames and garage entrance. It has not been deployed. Confirm **V110.75 BETA** / **v110.75**.

- **New `grove-fixtures.mjs`** (pure): `signalStand`, `signalLamp`, `airliner`, `controlTower`, `signFrame` and `garageTrim`.
- **Signals:** tapered poles, backplates, hooded round lamps and a pedestrian signal that is drawn only and does not light up. Positions, phases and the solid pole are unchanged.
- **Jets:** same length, span and places. The engines stay where `grove-raster.mjs` makes them solid (7 m out), and the main wheels are inside the solid body.
- **Control tower:** it was never solid, so cars drove through it. It is now solid (2.2 m radius, 34 m high). It stands on grass, 18.5 m from the nearest runway, taxiway or road centre line.
- **Signs made by `sign()`** gain frames and lamps. The two I-95 closure signs drawn separately, runway markings and sign lettering are unchanged. The garage entrance gains edge stripes, lamps and a canopy strip, and its door gains windows. Runways, taxiways, aprons and terminal shapes are unchanged.
- **Correction:** the remodel was not finished at v110.74. Still using v110.57 drawing code: activity props, the dirt loop, the endless I-95 mode and the scenery beyond I-95, the yacht club and Monty's palapas, Roadster thrusters, 2D weather, the Ninja rider's view, and cockpit dashes and gauges.
- **Test:** `onfoot-test.mjs` checks signal and sign clearance, the jets against the real solid map (to within one 1 m cell), the tower's collider and the garage opening.
- **Known:** the random traffic overlap in `test-grove.mjs` (see v110.74) is not fixed.

---

# For Codex: v110.74 (branch `grove-slice-activities`)

v110.74 adds the Ford GT40 Mk II. It has not been deployed. Confirm **V110.74 BETA** / **v110.74**.

- **RIGHTS, before any public or paid release:** nobody has permission to use Ford's name, trademarks or the car's design, and there has been no legal review. Get permission or use an unbranded original design. The car has no race numbers, roundels, Ford lettering or 1966 race livery. No photo is shipped or used as a texture. See `docs/VEHICLE-SHAPE-CHECK.md`.
- **Body** (`FLEET.gt40` in `vehicle-models.js`, the same text in `dev/vehicle-src/gt40.js`): made from a copy of the user's film project; the film files are unchanged. The left half is stored as packed whole numbers and mirrored. There is a normal body and a lighter one for detail 0 and 1. Adds about 180 kB to `vehicle-models.js`.
- **Do not run `splice.py`.** It does not know about this block and would drop newer live edits.
- **Set up as a garage car:** mid engine, rear drive, `track` suspension, V8 parts under the panels, multi-spoke wheels, all ten damage panels. It is built to size, so `keep: true` in `vehicle-real.mjs` stops it being scaled.
- **Gameplay estimates:** 1,210 kg, 362 kW, grip, brakes and 330 km/h. The often-quoted 485 hp was not confirmed. The price comes from the normal formula.
- **Shared, not its own:** the cabin (a modern dash and screen, with the wheel on the left) and the Corvette's V8 sound.
- **Cockpit windows:** the game opens windows only above 0.8 m, but this windscreen starts at 0.68 m. A model can now set `glassFloor` (only the GT40 does), and its paint is cut along the window outlines. Before, a jagged edge hid the road. The GT40's driver's eye is also 6 cm lower and 10 cm further forward.
- **Looked at:** the outside from several angles and the cockpit, by eye. In Bayshore at sunset it was driven for 5 s with key presses and no steering: 132 km/h after 4 s, then it left the road and hit something. Crash damage and repair were checked with simulated hits. In The Grove it was bought with test money ($6,000) using the real buttons, and drove out of the garage with key presses. Not checked: its handling in corners, its sound, other times of day, small screens and other browsers.
- `fixed: true` sheets (lamps, openings) are marked closed so that the game does not lift their faces one by one, which opened cracks between them.
- **Test:** `real-test.mjs` checks its size, wheels, panels, symmetry, centre seam, detail levels and shared body details.
- **23 of 24 test files passed, in both full runs.** `test-grove.mjs` failed its "district traffic" check: moving traffic cars overlapped. The GT40 did not cause it, and it is not fixed.
  - Every file that test loads is the same as in v110.73. It passed 12 times out of 12 on its own on each of v110.57, v110.73 and v110.74.
  - Its traffic uses `Math.random`, and the test's own seeded numbers are never used. With 200 fixed sequences, v110.57, v110.73 and v110.74 all fail the same 5 (7, 65, 84, 130 and 188), with the same numbers: about 2.5%.
  - The sequence for seed `s` starts at `x = s * 48271 % 2147483647`. Each number is `x = x * 16807 % 2147483647`, divided by 2147483647. Pass it to `makeTraffic(graph, rnd)`.
  - In sequence 7, a car turning at about (231, -213) swings its front corner into one waiting at a red light. It has priority, so it ignores the other car and creeps forward while they overlap for about 2 s. Simply stopping it could block both cars. The other four were not traced.

---

# For Codex: v110.73 (branch `grove-slice-activities`)

v110.73 lets players drive off in a running car without a fight, and stops light contact from adding wanted stars. It has not been deployed. Confirm **V110.73 BETA** / **v110.73**.

- **Running traffic cars** (`grove-takeover.mjs`, `pullDriver`): the driver comes out, and the seat is clear 0.7 s later. Press E to drive off; pressing it early is remembered. There is no fight and no ignition challenge. The driver gets up, then runs away.
  - If the player walks away, the activity fails and the driver goes back to the car. Until he is in it, the player can come back, press E and start again. After 9 s the car drives on even if he cannot reach it.
- **Parked cars** (engine off) keep the owner's fight and the ignition challenge.
- **Wanted level** (`grove-police.mjs`): `CONTACT` holds collision limits measured in the game's physics, with the Civic against a stopped car.
  - Below 4,000 N s (about 17 km/h into the back), a contact does no wreck damage, however often it happens.
  - Wrecking a car adds a star only if the player also hit it at 8,000 or more (about 35 km/h into the back, 55 into a side).
  - Ramming police needs 6,000 or more.
  - The physics now records who was driving into whom (`push`, `pull`). Being hit never counts against the player.
  - The same offence against the same target counts once: 12 s, or 60 s for a theft. `crime(kind, who)` takes the target. The list is emptied when the stars clear, and `forget(who)` drops a traffic car when it is reused.
- **Display:** the banner and the stars show the reason, and the stars show whether police can see you or how long until a star goes.
- **Not changed:** how police drive, find routes and catch the player, and the star for each offence. Hitting a person at 9 km/h or more still adds a star.
- **Tests:** `onfoot-test.mjs` runs real physics contacts for the new limits, and the steps for taking a car. A police car hitting a stopped player at 11,356 N s adds no star.

---

# For Codex: v110.72 (branch `grove-slice-activities`)

v110.72 gives new players a car, a garage and some money, and stops charging twice for the same upgrade. It has not been deployed. Confirm **V110.72 BETA** / **v110.72**.

- **New save:** the garage, the Civic Type R and $300 (`STARTER_CASH`), enough for one $250 upgrade stage. The game opens in the garage, ready to drive out.
- **Existing saves:** money and cars are kept. A save without the garage or the Civic is given what it lacks, once, and no cash. Nothing is refunded to players who already bought them. `career.given` says what this visit was given.
- **Unreadable save:** it is copied to `slipstream-grove-career-v1-unreadable` before a new one starts.
- **Bayshore's car:** both modes share the saved car. When The Grove falls back to the Civic because the saved car is not owned, it no longer saves that over the player's choice (`swapCar(choice, remember)`).
- **Upgrades:** each stage is paid for once and can be refitted free (`mods.owned`). Before, going back to stock and refitting cost the full price again. Parts already fitted in old saves count as owned; stages removed before this version were never recorded, so they cannot be restored.
- **Garage panel:** shows the balance, the next upgrade and next car with the price and how much is still needed, the price and effect of each stage, and that repairs are free.
- **Start buttons:** in both modes, the performance panel is hidden while the start panel is open, because it covered **Start drive** and **Drive out**. The version label in the page footer stays.
- **Not changed:** activity pay, car prices and the $250 stage price. They have not been balanced against real playtime.
- **Tests:** `career-test.mjs` covers new, existing, part-complete, unreadable and blocked saves, reloading, upgrade costs and next goals. Its old check for a $0 start without a garage is gone, because that start no longer exists. `activity-test.mjs` now adds the starting cash to its payout check.

---

# For Codex: v110.71 (branch `grove-slice-activities`)

v110.71 makes the Ninja's fork and bars turn with its front wheel, and the rider moves with them. It has not been deployed. Confirm **V110.71 BETA** / **v110.71**.

- **Steering:** Ninja parts marked `steer: 'upper'` (fork legs, clamp, bars) or `'lower'` (sliders, calipers, front fender) are drawn on their own entities. They turn with the front wheel about the line from the axle to the top of the fork (`model.fork`), not straight up and down. `poseRig` uses `rig.fork` for the bike's front wheel. Steering angles, physics and collision are unchanged.
- **Suspension:** the sliders can move with the front wheel's travel, but bikes have no suspension travel in the game yet, so they stay still.
- **Rider** (`vehicle-rider.mjs`): every part has a `bone`. `riderBones` turns the torso, head and arms; the hands stay on the bars and the elbows bend. The legs and seat do not move. `player.ride(dt, { speed, lean })` runs after `poseRig` in both modes.
  - With the usual upright pose, the outer arm is about 6 cm short at full lock. The shoulders turn with the bars, and the torso tips only as far as both arms need (at most 11.6 degrees in the test).
  - The rider tucks in at speed and returns to the usual pose under braking. It cannot sit up further, because the arms are already nearly straight.
- `Player.rider` is now a parent entity with one child for each bone. Turn it on and off as before.
- **Test:** `bike-test.mjs` checks the marked parts, the usual pose, and hands, elbows and smoothness in 909 poses from lock to lock.

The rider's helmet view (a 2D overlay) is unchanged. Not checked: riding by hand, wheelies, jumps, crashes and getting back on with the new rider, small screens and other browsers. Set poses (steering, leaning, speed) were checked with the bike switched on by script: by eye in Bayshore, and by joint angles in The Grove. Nothing was ridden there.

---

# For Codex: v110.70 (branch `grove-slice-activities`)

v110.70 remodels Bayshore's scenery and the tyre effects, and makes new Bayshore sections faster to build. It has not been deployed. Confirm **V110.70 BETA** / **v110.70**.

- **Faster sections:** a new section is built in one frame while you drive, which could stutter. Nearly all of that time went on building each tree leaf by leaf. `stampTree` now builds 12 palm and 8 shade tree shapes once and copies them. Trees vary a little less. Their positions and obstacle sizes are unchanged.
  - Building 17 sections took 0.39-0.47 s, against 1.35-1.53 s in v110.57 (four runs each in the same hidden browser window), with 490,536 triangles against 427,264.
  - Not measured in a visible window, while driving, or as frame rate. The first use of each tree shape still has to build it.
- **`Geometry.polygon`** uses plain numbers instead of temporary vectors. Its output was compared before and after on boxes, beams, ellipsoids, trees, docks and 450 sample buildings, and every number matched.
- **Scenery:** parapets, roof items and lobby doors on towers; parapets and roof items on low blocks; stepped tops on the far skyline; boat rigging, rails and portholes; tapered lamps; slatted benches; a third bar on the seafront railing. Bayshore's shop doors were hidden behind the shopfront panel; new glass doors now stand in front of it. It is drawn only, and `obstacle` sizes are unchanged. The roof items and doors come from `grove-building-details.mjs`.
- **Effects** (both modes): smoke and dust are soft flat puffs that face `look.camera`, instead of spheres with hard edges. Tyre marks have soft edges and faint grooves. Pass `camera` to any new `buildEffects` call, or its puffs will not turn.
- **Test:** `onfoot-test.mjs` checks that copied trees match trees built in place.

Smoke and tyre marks were looked at once in Bayshore at sunset, made by a script and not by driving. Dust in The Grove, engine and wreck smoke, other times of day, weather, other browsers and small screens were not checked.

---

# For Codex: v110.69 (branch `grove-slice-activities`)

v110.69 adds detail to The Grove's streets, docks, far trees, lawns, sky and water. It has not been deployed. Confirm **V110.69 BETA** / **v110.69**.

- **New `grove-street-details.mjs`:** plank seams, edge boards, capped piles and cleats on docks and gangways; joints and drains on raised sidewalks; covers and repaired patches on main roads. It is drawn only. On roads, sidewalks and decks nothing is more than about 1 cm thick. Piles stand outside the deck edges, and `dockCover` keeps them off other decks where docks overlap. The old posts under the middle of the docks are gone.
- **Drains** use the drawn height of their own road (`pointY`). Nothing is drawn where a road's markings stop for a junction.
- **Far shade trees** (`shadeTreeFar`) use the same trunk position and leaf masses as the near tree with the same seed. If `shadeTree` changes the order of its random numbers, change both.
- **Ground, sky and water:** faint mown bands in parks; thin high clouds and stars of different brightness; fine ripples close by and darker wind bands on the water. The sky and water shaders are shared with Bayshore, so Bayshore changes too. The sky does one more cloud calculation per pixel.
- **Test:** `onfoot-test.mjs` checks the flat details, triangle counts, dock piles and the far trees.

Frame rate has not been measured. Other times of day and weather, the far trees in the game, other browsers and small screens were not checked.

---

# For Codex: v110.68 (branch `grove-slice-activities`)

v110.68 remodels The Grove's buildings. It has not been deployed. Confirm **V110.68 BETA** / **v110.68**.

- **New `grove-building-details.mjs`:** parapets, roof equipment, entrances, fins, pylons, blade signs, drainpipes and chimneys. It is drawn only: none of it is solid, so a flying car can pass through roof items. At street level nothing but low steps stands more than .36 m out from a wall.
- **`grove-buildings.mjs`:** the facade texture is twice as sharp, with curtains, blinds, frames and shop displays. Each kind of building uses the new parts. Sizes and collision are unchanged.
- **`grove-landmarks.mjs`:** roof items on Grand Bay, Mayfair House, City Hall, Sushi Maki, the sailing centre and the CocoWalk offices; planters and benches on the CocoWalk and Ritz-Carlton terraces. `rooftop` takes `avoid` outlines (a tower on the same roof) and `garden`.
- **Houses:** walls now reach the roof. In v110.57, 472 of the 684 mapped houses had a gap of up to 1.4 m under the roof (the game leaves out some of those houses). `onfoot-test.mjs` checks this.
- **Map:** about 2.16 million triangles, up from 1.80 million. Frame rate has not been measured.
- **Test:** `onfoot-test.mjs` builds every building the game keeps after `buildRaster`, and every landmark. It chooses building types more simply than the game. Street clearance and roof positions are checked on ordinary buildings; landmarks are checked for sound geometry only.

Checked by eye at sunset: several roofs and landmarks, and a few buildings from the street (a shop, houses, a glass-fronted entrance and a deco pylon). Not checked: the Sushi Maki and sailing centre roofs, house doors and blade signs close up, other times of day, small screens and other browsers. Bayshore's buildings are unchanged.

---

# For Codex: v110.67 (branch `grove-slice-activities`)

v110.67 remodels the four walk-in rooms and the garage. It has not been deployed. Confirm **V110.67 BETA** / **v110.67**.

- **Rooms** (`grove-interiors.mjs`, `furnish`): new finishes and furniture for CocoWalk, Monty's Raw Bar, Bayline Bank and Miami City Hall. Every old solid area and counter is in the same place. New plants, rope posts and the bank's writing desk are solid too; the ropes between posts are not. `grove-phase2.mjs` still makes the rooms, lights and exits.
- **Light:** the sun reaches the rooms because their walls cast no shadow. Their surfaces now reflect less, so pale rooms no longer wash out.
- **Garage** (`furnishGarage`): a workshop along the back wall, pipes, ducts, a cable tray, chargers, wheel stops and drains. The workshop is solid (`GARAGE_BENCH`). Nothing else is at car height where cars drive.
- **Test:** `onfoot-test.mjs` checks the solid areas, walking routes and garage clearance.

Checked at sunset by stepping the game: walked in and out of all four rooms and took the bank's cash (prompt, $4,800, 3 stars). The final brightness was only checked in the city hall. Other times of day, parking by hand, the shop and bar from other angles, small screens and frame rate were not checked.

---

# For Codex: v110.66 (branch `grove-slice-activities`)

v110.66 improves the driving view. It has not been deployed. Confirm **V110.66 BETA** / **v110.66**.

- **Hands** (`playcanvas-hands.mjs`): gloved hands and forearms on the steering wheel. They follow it at first (up to 66 degrees, less on a yoke), then let it slide through them. The forearms keep one length.
- **Pillars:** `cockpitFit` now returns `pillar`, the windscreen's edge. Each car's trims follow it. They used the Rennsport's fixed width before, so they stood beside the real pillars. Open cars have none, and the Rennsport keeps its own.
- **Light:** a little more light in the cabin, and the pillars and roof use the car's trim colour instead of near-black.
- **Roadster:** the seat is further back, and a shelf fills the gap between the dash and the windscreen.
- **Tests:** `real-test.mjs` checks the trims and the hands.

Checked by eye at sunset, standing still: Supra (straight ahead), Roadster and Hellcat (wheel turned). Please look at the other cockpits, night and bright daylight, special editions, the Batmobile, the yoke, and the mirrors. Frame rate was not measured. The dashes, seats and consoles have no new shapes, and the bike's rider view is unchanged.

---

# For Codex: v110.65 (branch `grove-slice-activities`)

v110.65 rebuilds the Roadster. It has not been deployed. Confirm **V110.65 BETA** / **v110.65**.

- **Body:** flat panels built from cross-sections measured on the reference photos, with real wheel wells, a one-piece sweep of glass, rising sills and a full-width rear light. The block is the same in `dev/vehicle-src/fleet-cars.js` and `dist/vehicle-models.js`. It no longer uses `buildGenerated`, so it has no `m.section`, and it has no `vehicle-fit.mjs` entry.
- **Size:** wheelbase 2.825 m (was 2.70). Length, width and height are unconfirmed; see `docs/VEHICLE-SHAPE-CHECK.md`. Handling and the thrusters take their positions from the new size.
- **Wheels:** a new six-blade design (`six` in `RIM_STYLES`).
- **Body details:** `dressBody` adds no skirts or door lines to it.

Please test driving and flying it: handling, the lift, turn and thrust jets, the driving view, crashes, and frame rate. So far it has had one short stepped run in The Grove: straight-line driving, a lift and a landing. Steering, the turn and thrust jets, crashes, the look of the driving view and frame rate were not checked.

---

# For Codex: v110.64 (branch `grove-slice-activities`)

v110.64 fixes falls, getting up, and getting off the bike. It has not been deployed. Confirm **V110.64 BETA** / **v110.64**.

- **Falls:** a person's own body now follows the ragdoll (`fromRagdoll` in `grove-people.mjs`), then blends into getting up (`snapshot`, `blendFrom`). The plain figures remain only for someone without a body. Pedestrians get up facing the way they lie, then turn.
- **Recovery wait:** v110.63's shorter wait never took effect, because `settled` already means a second of lying still. The player now starts getting up after 0.35 s of lying still.
- **Timing:** pedestrian poses now use game time. They used the real clock, so a slow frame could cut the movement short.
- **Bike:** it tips over gradually after a crash, and leans on a side stand when parked. `rider.away` keeps the rider hidden once off the bike. Before, a camera change brought the rider back.
- **Loaner:** starting Precision no longer leaves a copy of you standing at the Garage Office.

Checked in The Grove by stepping the game at 1/60 s: getting in and out of a Civic, loaner start and return, getting off and back on the bike, one bike crash and nearby pedestrians. Falling and getting up join without a jump. Still to play by hand: slopes, walls, crowds, thefts and other browsers.

---

# For Codex: v110.63 (branch `grove-slice-activities`)

v110.63 adds movements for getting up and for getting in and out of cars. It has not been deployed. Confirm **V110.63 BETA** / **v110.63**.

- **Movements** (`ACTIONS`, `actionPose` and `rig.play` in `grove-people.mjs`): `rise`, `exit` and `enter`.
- **Getting up:** after a fall you push up and stand where the body lies, with no walking, jumping or punching for about a second. The wait before that is shorter (0.35 s still, 5.2 s at most). Knocked-down pedestrians also get up before they run.
- **Cars:** you still take control at once. The movement is only drawn. Getting in is skipped in cockpit view, on bikes and once the car moves off. Getting out is skipped on bikes and at speed.
- **Test:** `people-test.mjs` checks the movement keys. `people-inspect.html?set=rise` and `?set=car` show them.

Please play-test falls, bail-outs, knocked-down pedestrians, thefts, slopes and walls. Only the poses and the start of the game were checked for this version.

---

# For Codex: v110.62 (branch `grove-slice-activities`)

v110.62 rebuilds the motorcycle rider and shows the bike's own wheels. It has not been deployed. Confirm **V110.62 BETA** / **v110.62**.

- **Rider** (`vehicle-rider.mjs`): an original figure with a shaped body, full-face helmet, gloves and boots. It uses the same pose points as before (`VehicleModels.riderPose`), so the hands and feet stay on the bars and pegs. About 5,300 triangles, up from about 2,200. It is still one rigid piece that leans with the bike. The legacy page (`game.js`) keeps the old rider.
- **Wheels:** the 3D bike used car wheels whose deep barrels looked like solid discs. It now uses the model's own five twin-spoke wheels. Wheel size, position and spin are unchanged. Garage rim colours apply to the rims and spokes. The red rear calliper that came with the car wheels is gone.
- **Test:** `bike-test.mjs` checks the rider's reach and parts.

Please test riding, leaning, steering, the rider's view, falling off and getting back on, and garage rim colours on the bike. The bike's bodywork has not changed, and the bike has only been compared with photo thumbnails.

---

# For Codex: v110.61 (branch `grove-slice-activities`)

v110.61 rebuilds the traffic bus and pickup and improves the box truck. It has not been deployed. Confirm **V110.61 BETA** / **v110.61**.

- **Bus and pickup** (`vehicle-heavy.mjs`): new unbranded bodies with real wheel openings. The old flat arch panels covered the tops of their wheels. `modelTrafficStyle` uses them for near and far views. They keep the source model's wheels and `bounds`; bumpers and mouldings make the bodies a few centimetres longer and wider inside those bounds. The bus doors are now on the right, the kerb side. The pickup has an open bed.
- **Box truck** (`playcanvas-truck.mjs`): wipers, sun visor, front mudguards, side guards and a cooling unit. Its badge strip no longer floats in front of the windscreen. Its shape helpers are now exported.
- **Test:** `real-test.mjs` checks the bus and pickup wheels, bounds and wheel openings.
- **Dev page:** `fleet-inspect.html?traffic=1&ids=bus,pickup,truck` shows traffic vehicles.

Please test traffic collisions and dents on all three, the change to the far view at 60 m, and frame rate. The everyday traffic cars and the Ninja have no new shape work in this version.

---

# For Codex: v110.60 (branch `grove-slice-activities`)

v110.60 fixes special-edition heights that v110.59 got wrong. It has not been deployed. Confirm **V110.60 BETA** / **v110.60**.

- **Cause:** the photo correction in `vehicle-fit.mjs` expects a closed roof. It stretched the open Zonda edition to 1.34 m (should be 1.14 m). The Hellcat edition's tall hood intake was counted as part of its roof, which lowered the car to 1.39 m (should be 1.45 m). The Chiron edition was 2 cm too tall.
- **Different bodies:** the GT-R, Chiron, Zonda, Hellcat and Corvette editions (`r34`, `divo`, `zonda_roadster`, `charger`, `c8r`) are different cars. They no longer use the standard car's photo corrections, which had also left pale patches on the Hellcat edition. They are still scaled to the standard car's published size, as before, and their own real sizes have not been checked.
- **Fix:** open editions also skip the cabin and roof correction, and only parts standing on the roof count towards its height.
- **Test:** `real-test.mjs` now checks the size of every special edition of a real car. It fails on v110.59 and passes here. A second check covers editions with their own body.
- `fleet-inspect.html` takes `&special=1` to show special editions.

---

# For Codex: v110.59 (branch `grove-slice-activities`)

v110.59 reworks the car bodies and checks their shapes against photos. It has not been deployed. Confirm **V110.59 BETA** / **v110.59**.

- **Shapes** (`vehicle-fit.mjs`, used by `scaleModel`): cabin position, top outline, overhangs, mirrors and wings. `docs/VEHICLE-SHAPE-CHECK.md` gives the result for each car, how sure it is, and what was not checked. Published sizes still apply. The MX-5 is now sized as an NA with smaller tyres. The Roadster's size is an estimate.
- **Body details** (`vehicle-bodywork.mjs`): arch lips, rims round lamps and grilles, splitters, skirts, shut lines, handles, fuel flap, wipers. They are only drawn: wheels, cockpit, panels and hitbox are measured from the plain model. Nearby traffic gets the arch lips and rims only. `ev_bus` and `ev_pickup` have no `body` part and are skipped.
- **Paint:** paint, glass and metal reflect the sky colours. The red paint is deeper (`#c8261d`).
- Do not run `dev/vehicle-src/splice.py`. `fleet-cars4.js` does not match the live library, so it would undo newer edits. Make each edit in both places.

## Please test

- Reload with a cleared cache. An old `vehicle-real.mjs` with a new `vehicle-fit.mjs` gives wrong shapes.
- Driving view, doors, crash panels and hidden parts on the reshaped cars, and MX-5 and Roadster handling after their size changes.
- Special editions, traffic, and frame rate. Performance has not been measured on v110.59.

Not finished: front, rear and top shapes; a proper reshape of the Roadster; the Ninja; the bus, pickup and box truck; cockpits, interiors, buildings, landmarks, effects and the remaining animations.

---

# For Codex: v110.58 (branch `grove-slice-activities`)

v110.58 joins Claude's activity slice (v110.57) with your activity systems (`fa48e7e`) and starts the full remodel. It has not been deployed. Confirm **V110.58 BETA** / **v110.58**.

## Combined activities

See `docs/GROVE-ACTIVITY-HANDOFF.md`. There is one Bayshore Precision, using the finished course, tiers and medals with your Civic loaner, pay, records and theft changes.

- Your ledger moved from `grove-activities.mjs` to `grove-activity-records.mjs`. Phase 2 still receives it as `activities`; the drive page calls it `records`.
- The pilot course (`grove-precision-route.json`) and its gate checks are gone. `activity-test.mjs` was rewritten to run the finished course.
- Pay is scaled by the course's reference time over the pilot's 95 s. It has not been balanced against the Chop Shop, and harder tiers pay no more.

## Remodel so far

- **Street:** palms near and far (`palmFar`), near shade trees, streetlights, bus shelters. Far shade trees are unchanged. Trunk collider sizes are unchanged.
- **People** (`grove-people.mjs`): new bodies with `head` and `foot` joints (13 meshes, at most 2,203 triangles in the test). New idle, walk, run, turn, jump, fall, land and punch poses. The rig reads turning and falling from its root entity.
- **On foot:** early and late jump presses count; punches slow you by elapsed time, can step in to a target, and keep a late press for the next punch; traffic hits use the car's oriented box.
- **Under the panels** (`vehicle-internals.mjs`): engines, cooling, suspension, crash structure, exhausts and the cabin seen through a missing door. They are built when first uncovered and pulled inside the car's measured body. The C8 Corvette's engine layout is now mid, which changes where hits damage it.
- **Wheels:** six rim designs, tyre tread, drilled discs, caliper details. Wheel sizes and positions are unchanged.
- **Dev pages:** `people-inspect.html`, `fleet-inspect.html`.

## Please test

- Precision in your own car, practice in a stolen car, Master with the loaner, and the 180 s limit.
- A full Chop Shop theft and sale, including the End / Stop tracking button.
- The punch step toward a target, and a theft fight.
- Real crashes: the first time parts are uncovered took 11-48 ms in the fleet viewer (hood only, five cars) and may hitch.
- Driving by hand, Bayshore mode, other browsers, and both HUD panels at 844 x 390 and 390 x 844.
- Frame rate. It was last measured before the wheels and the combined activities.

Vehicle bodies, cockpits, interiors, buildings, landmarks, effects and the remaining animations have not been remodelled yet.

---

# For Codex: integrate the Coconut Grove activity slice (v110.57, branch `grove-slice-activities`)

This branch is built on your v110.56 (`6a3cf8e`). The activity data, rules, playtests and expected times are in **`docs/ACTIVITIES.md`**. Screenshots are `docs/shots/slice-*.jpg`, plus the overview map `docs/shots/slice-map.png`.

## Shared code touched: please review before merging

1. **`dist/playcanvas-grove-drive.mjs`:** 5 lines, each marked "Claude activity slice":
   - the import;
   - `let phase2 = null, activities = null`;
   - `activities = await installActivities({...})` after the career guide setup;
   - `activities?.update(dt)` after `updateRouteArrows()`;
   - `activities?.drawMinimap(mctx, toScreen)` in `drawMinimap`.

   Nothing else in gameplay, UI, police or economy code changed.
2. **`dist/grove-raster.mjs`:** a `SIGHT_LINES` list, plus one line in `treeOK`. No trees at the course corners, the Chop Shop apron or the garage drive mouth. Trees elsewhere are reseeded: 722 instead of 728.
3. **What the activity module does at runtime, without editing your files:**
   - **phase 2 big map:** it wraps `phase2.drawBig` to draw its own layers on top;
   - **guide:** it adds `phase2.services.precision`, and a **Precision** button to `#careerGuide`. Your click handler sets the waypoint;
   - **parking:** it pushes hot-spot slots into the page's `slots` array;
   - **police:** it reads `phase2.police.busted` and **clears it** after reporting a failed delivery. Nothing else read it; it was never reset before.
   - **economy:** it never writes career or economy state. Payouts are your `chopPayout`. Best precision times are under their own localStorage key.

## Please retest

- `node tools/grove/activities-test.mjs` (31 checks), plus the existing suite. All 23 repo test scripts pass on this branch.
- **The playtests** in `docs/ACTIVITIES.md` §1 and §2, on hardware and on a phone.
- **The tracker panel** sits under the cash (`#careerHud`). Check it against your HUD at 844 × 390 and 390 × 844.

## Known issues

- **Chop Shop placement:**
  - `findChopShop` is procedural and depends on the world's props. In Node, with no props, it picks a different heading.
  - The JSON therefore pins the live v110.56 shop: (−245, −123), heading 3π/2.
  - The page ends every route at the live `world.chopShop`, so a move will not break it. Rebuild the JSON if you move the shop.
- **Road arrows:** they still follow phase 2's shortest route (the traffic graph), not the escape route the panel suggests. The suggested routes are drawn on the maps only.
- **Wrong-way metres:** this data has no legal one-way link from Tigertail back to northbound 27th Avenue. Darwin Back Streets runs 111 m against a one-way, and Charthouse and Pan American 36 m each. The numbers are in the JSON.
- **Traffic:**
  - expected times are clean autopilot laps with no traffic;
  - Bayshore traffic can queue behind a car stopped in the start box, and can block a gate.
- **Hot-spot parking:** hot-spot cars come from the 18-car parking pool, which fills the 18 nearest free slots within 230 m. Near two hot spots at once, the pool is shared.
- **Pylons:** they are permanent solid props just off the asphalt, at their 0.14 m drawn radius. Traffic and police do not steer round them; neither drives off the asphalt.
- **Service bay:** visual only, with no lift interaction.
- **Not yet done:** a full human-driven precision lap in the browser.
  - Headless SwiftShader runs at 1–4 fps.
  - The browser checks covered arming, the countdown, timing, the HUD, the dressing and the Chop Shop loop end to end.
  - The full lap through the real rule code was driven by the Node autopilot.

---

# For Codex: deploy v110.49 beta and retest

v110.49 (handoff section v110.49). Confirm **V110.49 BETA** / **v110.49**, then retest:

- **Getting out at speed (E):** you should be on foot at once. The empty car coasts, and W / S / A / D don't move it.
- **E** in and out, through doors, and taking cars; the prompts have no "(a crime)".
- **Mouse look with no button**, driving (it recentres) and on foot. Click to lock the pointer; Esc releases it.
- **People:** walk round pedestrians close up and look at them from every side. Nothing should be see-through.
- **Suspension:** hard turns and launches should roll or squat once, then settle, with no rocking.
- **Walking:** down slopes and off kerbs (no hop pose), uphill, and into pedestrians.

---

# For Codex: deploy v110.48 beta and retest your QA list

v110.48 answers your v110.46 QA handoff item by item. See `docs/QA-V110.46-RETEST.md` for each item's status and numbers; screenshots are in `docs/shots/qa-v110.48-*`. Confirm **V110.48 BETA** / **v110.48** everywhere, then rerun your replays:

- **Fence:** Regatta Park fence from x −392.18, z −189.28, heading −1.633. Also on foot, and through the entry opening.
- **Sign:** the Roadster through the start sign at about 6 m (it should stop), under it on the ground, and above it. Also the I-95 north gantry, and the endless I-95's overhead gantries.
- **RaptorTRAX:** turning both ways at 25 km/h on the endless I-95, and over Grove kerbs. Each track unit should follow its own corner.
- **Tree corner:** the corner scrape at 1.17 m offset (keeps about 58 of 83 km/h), and head-on.
- **Buildings:** your edge scan and Shake-A-Leg. Also the Grand Bay towers (now solid on their drawn, twisted floor plate) and the landmark columns, planters and boats.
- **I-95 walls:** the through-lane, exit-side divider, Coconut Grove exit and north / south closure tests.
- **Poles:** head-on and corner, at normal and low frame rates.
- **Phones:** 844 × 390 and 390 × 844, driving (Ninja first person) and on foot. Nothing should overlap.
- **Bayshore:** chase → cockpit, first and subsequent switches.

---

# For Codex: deploy v110.47 beta and retest

v110.47 renames the game **Slipstream** and the city **The Grove**, and reworks the police, getting out, melee, ragdolls, panels and doors (handoff section v110.47). Confirm **V110.47 BETA** / **v110.47**, then retest:

- **Fullscreen:**
  - the ⛶ quick button (top right) and the Fullscreen buttons put the game frame itself fullscreen;
  - on an iPhone it should fill the screen (pseudo-fullscreen).
  - Garage (G) and sound (🔊) quick buttons.
- **Clean world:** no floating names, beacons, waypoint column or place pop-ups; the gantry and closure signs read like real ones.
- **Endless I-95:**
  - the ENDLESS I-95 button in the garage starts it; the exit or G ends it back in the garage;
  - the I-95 north end in The Grove is barricaded.
- **Police:**
  - steal a car: the first unit takes a few seconds;
  - try to outrun them at three stars or more on a long straight (you shouldn't be able to);
  - lose them by breaking line of sight behind buildings and staying hidden;
  - the stars climb the longer they see you;
  - the siren is a continuous wail / yelp.
- **Get out at speed (Enter):** you roll out and the car rolls on. At rest, the door opens and shuts.
- **Melee on foot** (B, V or click; Punch on touch): stagger, knock down, they get up and run; a star for assault.
- **Hit pedestrians at 50 / 120 km/h:** they wrap, are thrown low and slide; nobody flies off.
- **Crashes:** panels dent and stay on through ordinary hits; it takes repeated hard hits to tear them off.
- **Car selector:** both drop-downs readable (dark list), and picking a car works.
- **Mustang rear:** the tail-light edges are clean (the decals z-fought where the fascia wraps round).
- **Cockpit view:** the side windows are clear (they were blacked out).

---

# For Codex: deploy v110.46 beta and retest

v110.46 adds realistic people and real-size cars (handoff section v110.46, `docs/VEHICLE-AUDIT.md`). Confirm **V110.46 BETA** / **v110.46**, then retest:

- **People:**
  - walk among pedestrians: shapes, faces, hair, clothes, the walk cycle (knees, arms), turning along their paths, running when scared;
  - your own person walking, running and jumping;
  - watch the frame rate where many pedestrians are close.
- **Cars:**
  - look at every car in the bay;
  - check each cockpit (especially the MX-5, now 14% taller, the Zonda, 9% lower, and the Roadster, shorter);
  - hitboxes with the overlay;
  - damage panels on two or three cars.

---

# For Codex: deploy v110.45 beta and retest

v110.45 is a finishing pass (handoff section v110.45). Confirm **V110.45 BETA** / **v110.45**, then retest:

- **Frame rate:**
  - driving, cockpit and mirrors on the MacBook (Medium) and a phone;
  - the first switch to cockpit should no longer hitch.
- **Damage:** crash until panels come off. Check the door openings (no floating frame pieces), the pillars staying on, and that repair restores everything.
- **Ninja:** crash hard (thrown off, on foot), then Enter at the bike.
- **Interiors:** CocoWalk, Monty's Raw Bar, City Hall: each its own room.
- **Phone on foot:** Out / In, stick, Run, Jump, the map.
- **Bus shelters** along South Bayshore Drive and Main Highway.

---

# For Codex: deploy v110.44 beta and retest (street furniture, Phase 2 on foot)

Handoff sections v110.43 and v110.44. Confirm **V110.44 BETA** / **v110.44**. Retest on desktop, the MacBook and a phone:

- **On foot:**
  - Enter to get out and back in;
  - walk, run and jump up and down the hills;
  - walk into walls, palms, cars and posts;
  - traffic going round your parked car.
- **Taking cars:**
  - take a parked car and a stopped traffic car;
  - drive them, crash them;
  - G takes you back to the garage in your own car;
  - walk back to your own car instead.
- **Police:**
  - one, two and three stars;
  - get busted by stopping;
  - lose them by driving away;
  - ram one;
  - check the sirens and lights.
- **Map:** Tab, set and clear waypoints, follow the route, arrive.
- **Doors:** CocoWalk, Monty's Raw Bar, City Hall: in and out.
- **Street furniture:**
  - streetlights and bus shelters solid;
  - night and dusk lighting;
  - zebra crossings at the signals.
- **Phone:** the Out / In button, the stick and buttons on foot, the map.

---

# For Codex: deploy v110.43 beta and retest

v110.43 adds hills to the Grove, per-wheel grip, Ninja wheelies, traffic that goes round wrecks, and traffic damage (handoff section v110.43). Retest:

- **Hills:**
  - drive up and down Via Abitare Way, Emathla Street and Main Highway;
  - look for any floating or sunken road, kerb, building, tree, sign or car, and any grass showing through roads;
  - check that the car coasts faster downhill and that you can stop on a hill.
- **Grip and wheelies:**
  - put two wheels on the grass at speed (it pulls), and brake with two wheels on grass;
  - on the Ninja, full throttle from rest (wheelie) and hard braking from 100 km/h (stoppie).
- **Traffic:**
  - stop in a lane and watch cars go round you;
  - crash a traffic car hard: it dents, smokes, and becomes a wreck with hazards;
  - watch traffic pass the wreck.
- **Trees:** drive into palms; you should stop at the trunk.

---

# For Codex: deploy v110.42 beta and retest (Coconut Grove sandbox, phase 1, part 4: the drive-in garage)

Details are in `docs/V110-VISUAL-HANDOFF.md`, section v110.42. The v110.39–v110.41 retest list below still applies.

1. **Deploy** branch `v110-beta` (the commit titled "Sandbox v110.42 …") to the **beta** site, as before. Don't touch `main` or the live site. Confirm **V110.42 BETA** on `grove.html` and `playcanvas.html`, and **v110.42** on `index.html`.
2. **Retest the garage (Grove; desktop, MacBook Medium, and a phone):**
   - **Drive in:** drive down the service drive to the Grove at Grand Bay door.
     - The roll-up door opens as you come at it.
     - Drive through slowly and down the ramp tunnel into P1.
     - Stop on the turntable in the gold bay: the car eases to the centre and the bay panel opens.
     - Try it with the Raptor (tall and wide), the Jesko or Miata (low), the Batmobile (widest) and the Ninja.
     - Bump the columns, the walls and the residents' cars: you should not drive through any of them.
   - **Drive out:** the turntable turns the car to the ramp; drive up the tunnel and you come out on the service drive.
     - Enter, or "Skip to the street", is the instant exit.
     - G / Garage from anywhere still drops you parked in the bay.
   - **Customize:** paint (presets and Custom), wheels, trim, and the four upgrades. Each change shows on the turntable car at once, with no reload. Then check:
     - the stats move;
     - Repair fixes a damaged car;
     - switching cars loads that car's own mods;
     - refreshing the page keeps the car and its mods.
   - **Upgrades:** compare stock against Stage 3 / Race / Semi-slick / Track on the same car: acceleration, top speed, braking distance, cornering grip, body roll and ride height.
   - **Phone:** the bay panel is a bottom sheet; the turntable stays visible above it; you can drive in the room with the touch controls.
   - Report anything that clips, sticks or resets wrongly, with the car, what you did and where.
3. **Report** as `Tokyo-Slipstream-v110.42-QA.zip`.

---

# (Earlier) For Codex: deploy v110.41 beta and retest (Coconut Grove sandbox, phase 1, parts 1–3)

Commits:
- `8161db2` v110.39: suspension, relief, steering, drivetrains
- `f39f847` v110.40: collision overlay, props, tunnelling, wall slides
- `f9121b5` v110.41: local damage, debris, structure, breakdown, wrecks, recovery, garage repair

Details are in `docs/V110-VISUAL-HANDOFF.md`, sections v110.39 to v110.41.

1. **Deploy** branch `v110-beta` (the commit titled "Sandbox v110.41 …") to the **beta** site, as before. Don't touch `main` or the live site. Confirm **V110.41 BETA** on `grove.html` and `playcanvas.html`, and **v110.41** on `index.html`.
2. **Retest (Grove first; Medium on the MacBook):**
   - **Suspension and kerbs:**
     - drive onto the raised sidewalks of South Bayshore, Main Highway and Grand Ave at 10, 30 and 60 km/h, square and at an angle;
     - curb cuts at junctions and driveways are flush;
     - body dive, squat and roll in Rennsport vs Civic vs RS Q8 vs Raptor;
     - Roadster landings compress;
     - no invisible bumps anywhere you do not see a kerb.
   - **Steering:**
     - full lock and U-turns at parking speed;
     - high speed stays calm;
     - wheels return gradually when released;
     - Civic pushes wide under power; RWD cars hold drifts; AWD cars less so.
   - **Collision:**
     - turn on the dev menu's Hitboxes (or `grove.html?hitboxes`) and check that boxes, posts and walls match what you see;
     - scrape the I-95 walls at shallow angles at speed: the car slides along without stopping dead;
     - hit sign posts, signal poles and gantry legs;
     - boost into walls;
     - low frame rate.
   - **Damage:**
     - parking scrapes vs hard hits on the front, sides and rear;
     - panels loosen, rattle and tear off, and the debris tumbles and settles;
     - look into the exposed bays and cabins from close up and from the chase camera;
     - an engine failing to dead (the car coasts), fire, the rare explosion;
     - R recovers you nearby, repaired; the garage repairs;
     - repeat crash / repair cycles;
     - watch frame rate with debris around.
   - Report clipping, falling-through or invisible-blocker cases with the location, car, direction, speed and steps.
3. **Report** as `Tokyo-Slipstream-v110.41-QA.zip`.

---

Earlier (v110.38) instructions, still valid for the retest items:

# For Codex: deploy v110.38 beta and retest

v110.38 changes:
- The v109 UI returns on both PlayCanvas pages.
- Weather / time-of-day selector.
- A visible sunset on the horizon.
- Grove traffic keeps to its lanes.
- Bikes leave one tyre mark.
- The minimap moves clear of the HUD.

Details are in `docs/V110-VISUAL-HANDOFF.md`, section v110.38.

1. **Deploy** branch `v110-beta` (the commit titled "Release v110.38 beta") to the **beta** site, as before. Don't touch `main` or the live site. Confirm **V110.38 BETA** in the diagnostics card on `grove.html` and `playcanvas.html`, and **v110.38** on `index.html`.
2. **Retest:**
   - **UI:** compare both pages with v109 (`index.html`):
     - top bar, game frame, hero, bottom HUD, menu tabs (each opens its panel), help modal, footer;
     - every control still works: car / paint / edition, tuning sliders, traffic, weather, camera, freecam, reset, render, sound, fullscreen, pause, Grove garage;
     - check desktop and phone portrait / landscape, including the touch pedals and stick.
   - **Weather:** cycle all seven live, on both pages. Check the sky, light, fog, bay and road; rain, storm and lightning; snow; the grip loss; that the choice is remembered after a reload; and that the legacy game shares it.
   - **Sunset:** the sun disc and glow are visible on the horizon over the bay while driving Bayshore. Shadows stay reasonable.
   - **Traffic lanes (Grove):** two-lane one-way and wide two-way streets. Cars stay centred in a lane, never on the dashed line, including through junctions. The new dividers are painted.
   - **Ninja H2:** one skid mark, not two.
   - **Minimap:** bottom right, above the boost meter, not covering the HUD (desktop and phones).
   - Still open: the v110.37 items below.
3. **Report** as `Tokyo-Slipstream-v110.38-QA.zip`.

---

Earlier (v110.37) instructions, still valid for the retest items:

# For Codex: deploy v110.37 beta and retest

v110.37 changes:
- Roadster thruster animations.
- Boost is back on B, with a Boost touch button.
- Turbo sound: a whoosh instead of a tone, on every turbo car.
- Graphics revamp to v109's golden-hour look, with v109's HUD and page theme.
- Ninja H2 leans like v109, and its first-person view is v109's rider view.

Details are in `docs/V110-VISUAL-HANDOFF.md`, section v110.37.

1. **Deploy** branch `v110-beta` (the commit titled "Release v110.37 beta") to the **beta** site, as before. Don't touch `main` or the live site. Confirm **V110.37 BETA** on `grove.html` and `playcanvas.html`, and **v110.37** on `index.html`.
2. **Retest:**
   - **Look:** both pages at sunset by default; `?time=day` still gives the clear day. Compare against v109 (`index.html`): sky, haze, road colour, vignette and grain, HUD (speed, gear, rev bar, OVERBOOST meter), panels and fonts. Check phone portrait and landscape: the HUD must not cover the touch buttons.
   - **Boost:**
     - Hold B with throttle on several cars: faster, above top speed, meter drains and refills, status line.
     - Boost touch button.
     - Roadster: B is cold-gas thrust from the jet tank.
     - Dev menu Infinite boost.
   - **Thrusters (Roadster):**
     - lift plumes under the car and the ground glow (orbit the camera to the side, or use a low chase);
     - Q/E side jets;
     - B tail plumes;
     - no plumes on the ground at rest, in the garage, or on other cars after a swap.
   - **Turbo sound:**
     - Porsche Turbo S, GT-R, Supra, AMG, Chiron, Miata LS: spool is air rather than a whistle;
     - a blow-off "pssh" on lift;
     - boost spools it harder;
     - Batmobile turbine on boost;
     - the Roadster jets hiss.
   - **Ninja H2:**
     - parking-lot turns: the bars turn, almost no lean;
     - town corners: moderate lean;
     - fast sweepers: no more than about 24°;
     - left-right flicks;
     - braking while leaned.
     - First person (C): v109's rider view (tach, LCD, fork caps, gloves, tank, mirrors) sits above the control bar, and the 3D bike is hidden under it. Check desktop, phone landscape and portrait.
   - Still open: the v110.36 items below (jets, Shift drift, dev menu).
3. **Report** as `Tokyo-Slipstream-v110.37-QA.zip`.

---

Earlier (v110.36) instructions, still valid for the retest items:

# For Codex: deploy v110.36 beta and retest

v110.36 brings back v109's Roadster jets in place of the plane flight. Shift is now drift on every car, and a simplified dev menu is back. See `docs/V110-VISUAL-HANDOFF.md`, section v110.36.

1. **Deploy** branch `v110-beta` (the commit titled "Release v110.36 beta") to the **beta** site, as before. Don't touch `main` or the live site. Confirm **V110.36 BETA** on `grove.html` and `playcanvas.html`, and **v110.36** on `index.html`.
2. **Retest:**
   - **Roadster jets**, in the Grove and on the Bayshore run:
     - hold Space to rise to 12 m, release to settle;
     - Q/E (and the arrows while up) roll and push sideways;
     - the tank drains and refills;
     - pass over traffic;
     - blocked by buildings below their tops, flies over them at 12 m;
     - rest on a roof and drive off the edge;
     - on touch: the Lift button.
   - **Shift drift** on several cars, including the Ninja H2. Space acts as a handbrake on non-jet cars. On touch: the Drift button.
   - **Dev menu:**
     - type `devdevdevdevdev`;
     - a wrong password is refused (ask the owner for the real one);
     - test each toggle;
     - Unlock all cars shows the Batmobile;
     - Esc closes it.
   - Still open from v110.35: the ragdoll replay (`tools/grove/ragdoll-stress.py`) and the v110.33 findings list below.
3. **Report** as `Tokyo-Slipstream-v110.36-QA.zip`.

---

Earlier (v110.35) instructions, still valid for the retest items:

# For Codex: deploy v110.35 beta and retest

v110.35 fixes the ragdoll mesh crash you reported in v110.34 (see `docs/V110-VISUAL-HANDOFF.md`, v110.35); repeat your 28-impact replay too, or run `tools/grove/ragdoll-stress.py`.

1. **Deploy** branch `v110-beta` (the commit titled "Release v110.35 beta") to the **beta** site, as before. Don't touch `main` or the live site. Confirm **V110.35 BETA** on `grove.html` and `playcanvas.html`, and **v110.35** on `index.html`.
2. **Retest the v110.33 findings** (details in `docs/V110-VISUAL-HANDOFF.md`, section v110.34):
   - Garage button and G from the far district and from endless I‑95 (car and paint kept, run result saved), then drive out.
   - Ninja H2: first-person (cluster, bars, hands, mirrors, horizon in corners) and chase. Steering at parking speed, tight turns, a fast sweeper, left-right flicks and braking while leaned.
   - Rennsport paint about 6.5 km down endless I‑95 (traffic off), front three-quarter angle, compared with the start.
   - Endless I‑95 roadside buildings standing on ground, near the start and several km in.
   - Grove I‑95:
     - drive against both walls along the length;
     - drive up to both barricades;
     - the east-side city is visible from the motorway and unreachable;
     - the north end still starts the endless run before its barricade.
   - Mary Street (x −48, z 3), overhead and from the driver's seat: closed at the wall, markings stay on Mary Street.
   - Batmobile and Revuelto first-person at 76°; phone 844 × 390 (pedals clear of the dashboard) and 390 × 844.
   - Recheck: endless I‑95 divider from both sides, the normal Coconut Grove exit, the rightmost through lane, Heavy traffic near the garage (x −262, z −74).
3. **New features to test:**
   - **Roadster flight:** controls are listed in the page footer and the flight HUD. At MIA:
     - take off from 09/27;
     - climb, then bank both ways;
     - fly slowly into a stall and recover;
     - land on a runway and drive on;
     - make a hard landing;
     - fly into and over buildings;
     - try to leave the airspace;
     - repeat on the touch layout.
   - **Pedestrian ragdolls:** hit pedestrians at different speeds and angles. Check how bodies tumble and come to rest, against walls, and that they are cleared afterwards.
4. **Report** as before, as `Tokyo-Slipstream-v110.35-QA.zip`.

Map, drive, wall, bike, flight and ragdoll checks run in Node: `node tools/grove/<test>.mjs`. Browser checks: `tools/grove/highway-divider-test.py` with `dist/` served on :8765.
