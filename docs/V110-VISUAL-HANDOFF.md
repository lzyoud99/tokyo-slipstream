# v110 PlayCanvas: visual handoff (Claude → Codex)

Branch `v110-beta`. Visual/model work only; driving, collisions, streaming and publishing stay with Codex.

## Files

| File | Owner | What |
|---|---|---|
| `dist/playcanvas-vehicles.mjs` | Claude | Rennsport rig, wheel assemblies, traffic rigs, `poseRig()` |
| `dist/playcanvas-traffic.mjs` | Claude | 3D port of the v109 Bayshore traffic lineup (shapes, windows, lamps, arches) |
| `dist/playcanvas-cabin.mjs` | Claude | Rennsport cockpit, dash display, live mirrors |
| `dist/playcanvas-atmosphere.mjs` | Claude | Time-of-day palettes, sky/clouds, water, asphalt, sun + shadows |
| `dist/playcanvas-world.mjs` | shared | Codex: streaming/chunks/colliders. Claude: colours, water strips, far shore, boats |
| `dist/playcanvas-drive.mjs` | Codex | Small visual hooks by Claude (marked): `buildCabin(..., {cockpitShell, cockpitOuter})`, `cabin.setView()`, `aimSun()`, sky phase, far clip 900, localhost `__bayshoreDebug` |
| `dist/playcanvas-inspect.html` | Claude | Dev page: any vehicle from any angle, posed. `?car=rennsport|sedan|hatch|suv|kei|van|pickup|sport|bus|truck&view=side|front|rear|top|q3|q3r|wheel|wheelr|low&steer=&roll=&pitch=&spin=&travel=&fov=&paint=` |
| `dist/vehicle-models.js` | shared | Added an optional `get('porsche', null, 'clean', detail)` (no lettering; not used by default) and tagged blocky traffic wheels `component: 'wheel'`. Livery letter layers lifted further apart (white numbers 6.2 mm, wordmarks 4.8–5.4 mm). |

## Coordinate conventions (all vehicles)

**Axis note:** `VehicleModels` geometry uses +X = the car's *right*. The PlayCanvas rigs mirror X on import (`partsToGeometry`, and the v109 traffic port), so in every rig **+X is the car's left**. Without the mirror, the lettering read backwards and the left-hand-drive cockpit sat on the wrong side.

- Units: metres. Origin: on the ground under the body; Rennsport uses its model origin (body length −2.378…+2.305 in Z).
- +Z = forward, +Y = up, +X = the car's left (left-hand drive: driver sits at +X).
- Wheel spin: rotation about local +X; positive angle rolls the car forward (top of the tyre moves +Z).
- Steer: yaw about +Y on the wheel mount, positive = front wheels point left.

## Rig hierarchy and the `poseRig()` contract

```
root                    world position + heading (set by the driving code)
├─ bodyPivot            at the centre of gravity; roll / pitch / heave move the body only
│   └─ body             shell (+ cabin parented here), offset by −CG so it stays in model space
│   └─ cockpitOuter     window-cut single-sided shell, enabled only in cockpit view (Rennsport)
└─ wheels[i].mount      at the axle centre at rest; Y = suspension travel, yaw = steer
    ├─ wheels[i].caliper   fixed to the upright: steers, never spins (player only)
    └─ wheels[i].spin      tyre, rim, spokes, centre-lock nut, rotor: rotates about X
```

`poseRig(rig, { steer, spin, travel, roll, pitch, heave })`, all optional:

- `steer`: front road-wheel angle, radians, + = left.
- `spin`: per-wheel angle array (or one number), radians.
- `travel`: per-wheel metres, + = compression (wheel moves up relative to root). 0 = resting contact; wheels stay planted while the body moves.
- `roll`: radians, + = body leans to its right (+X side rises): a left turn should give + roll.
- `pitch`: radians, + = nose down (dive under braking); − = squat.
- `heave`: metres, body vertical offset.

`demoMotion()` is the placeholder that drove it before your physics; you now call `poseRig` directly, which is the intended use.

## Rennsport (player)

- Model: `VehicleModels.get('porsche', null, true, 2)`: GT3 R Rennsport with its full v109 livery (911 race numbers with keyline, PORSCHE door wordmarks, GT3 R wing plates, RENNSPORT rear-quarter script, windscreen sun strip, nose number board, rear and wing wordmarks, contingency stickers, name strips). About 121k triangles including the wheels. `buildRennsport(app, { livery: 'clean' })` builds a version with no lettering.
- **Use detail 2 for the player.** Detail 1 is the library's simplified model and drops parts of the lettering.
- Livery rendering:
  - Decals use one outward normal each and are lifted 1–5 mm off the paint in layer order, so they don't z-fight on 16-bit depth buffers.
  - Meshes are split before 65,536 vertices.
- Body bounds: X ±1.08, Y 0 … 1.36, Z −2.378 … +2.305 (length 4.68 incl. wing/splitter; body shell 4.45).
- CG / body pivot: (0, 0.46, 0.12).
- Wheel centres (measured from the tyre and rotor geometry; the tyre metadata `center` is 85 mm off, don't use it):

| Wheel | Centre (x, y, z) | Radius | Width | Rotor Ø | Caliper |
|---|---|---|---|---|---|
| FL | (+0.845, 0.340, +1.425) | 0.340 | 0.30 | 0.38 | at −2.05 rad (rear-upper) |
| FR | (−0.845, 0.340, +1.425) | 0.340 | 0.30 | 0.38 | same |
| RL | (+0.860, 0.355, −1.082) | 0.355 | 0.32 | 0.36 | at −2.15 rad |
| RR | (−0.860, 0.355, −1.082) | 0.355 | 0.32 | 0.36 | same |

  Wheelbase 2.507 m; track front 1.69 m, rear 1.72 m; rim 18-inch (0.2286 m radius).
- Limits checked visually in the inspector:
  - **Steering lock: 0.42 rad (24°) is clear of the bumper and arch.** At 0.52 rad the tyre's leading edge pokes through the front bumper corner. `poseRig` now clamps the visual front-wheel angle to `rig.maxSteer` (0.42) on its own; your physics can keep its 0.58 rad for the turning radius.
  - Roll ±0.045 rad (2.6°), pitch ±0.025 rad, suspension travel ±0.045 m: no visible tyre/arch intersection.

## Traffic (v109 lineup)

Port of the legacy `carMesh`/`trafficModelFull` shapes with their window, lamp, grille, plate and arch decorations. Lengths and widths match v109:

| Type | L (m) | W (m) | Body tris | Axles (m from rear) | Wheel R |
|---|---|---|---|---|---|
| sedan | 4.85 | 1.84 | 208 | 1.07, 3.88 | 0.333 |
| hatch | 4.28 | 1.80 | 212 | 0.77, 3.41 | 0.317 |
| suv | 4.65 | 1.86 | 266 | 1.00, 3.70 | 0.367 |
| kei | 3.40 | 1.47 | 208 | 0.43, 2.87 | 0.292 |
| van | 5.15 | 1.99 | 162 | 1.06, 4.15 | 0.358 |
| pickup | 5.89 | 2.03 | 260 | 1.21, 4.89 | 0.417 |
| sport | 4.40 | 1.90 | 218 | 0.92, 3.48 | 0.342 |
| bus | 12.00 | 2.55 | 162 | 3.30, 9.30 | 0.500 |
| truck | 8.75 | 2.25 | 152 | 1.05, 2.10, 7.44 | 0.467 |

- Each traffic wheel is its own assembly (one merged mesh, one draw call; no caliper at traffic range). Front wheels are flagged `front: true` for steering.
- Changes from v109: the box truck's box floor is raised to 1.03 m so it clears the wheels (the 2D version painted over the wheel tops), and the truck cab has a wheel arch. Wheels sit 12 mm proud of the body sides with dark arch wells behind them.
- Colours: names from the legacy `TRAFFIC_COLORS` table (`trafficStyle(app, type, 'navy')`).
- Distance detail: `rig.lod(distance)` is called from the drive loop.
  - **Within 60 m:** the full wheel.
  - **60–180 m:** a 10-sided, 5-spoke wheel. It's a child of the spin node, so it still turns.
  - **Beyond 180 m:** no wheel geometry; the arch wells keep the silhouette and wheel placement.
  - The switch only toggles visibility. Never replace a render component's mesh instances: PlayCanvas destroys the old ones.

## Cockpit (Rennsport)

- Eye: (0.36, 1.075, −0.30) in body space. Look target (0.36, 1.015, 38).
- The real shell is used from inside:
  - `cockpitOuter` is the shell with the window areas removed and single-sided, so the hood, wings and mirror housings still show through the openings.
  - The cabin draws the same shell again with front faces culled in dark trim, for the pillars, roof and door inners.
  - The window openings follow the actual glass outlines. The model layers its glass over a closed body, so the faces under the glass are cut.
- Interior, modelled from your three reference photos:
  - **Wheel:** a carbon yoke with D-shaped grips, three backlit rotary rings (red, green, blue), coloured round keys down both sides and paddles.
  - **Dash display:** wide, live. It has shift lights, a boxed gear and data grids, numbers only.
  - **Centre console:** a key tower to the right of the wheel with a 4 × 6 backlit grid, rotaries and red buttons.
  - **Rear-view monitor:** 16:9, on top of the dash at the centre.
  - **Cabin:** felt dash top, air hose, bucket seat, red harness, white roll cage and door cards.
- Live feeds: each is a render-target camera looking along −Z (rearward):

| Feed | Camera position | Yaw | FOV | Display (centre, size) | Resolution |
|---|---|---|---|---|---|
| Left mirror | (+0.88, 0.99, 0.47) | −12° (outward) | 26° | (+0.8655, 0.99, 0.4845), 0.143 × 0.06 m, in the housing glass | 192 × 80 |
| Right mirror | (−0.88, 0.99, 0.47) | +12° | 26° | (−0.8655, 0.99, 0.4845), 0.143 × 0.06 m | 192 × 80 |
| Rear-view monitor | (0, 1.16, −2.00) | 0° | 38° | (−0.02, 0.95, 0.561), 0.16 × 0.09 m | 320 × 180 |

  Feeds are mirror-reversed. They refresh on alternate frames with a 200 m far clip, because each one re-renders the world and its shadow cascades.
- Still to refine:
  - **Race-wheel mesh:** the plate is now chamfered and the grips round, but it still reads heavy at the cockpit camera's distance.
  - **Console:** key legends are blank.
  - **Gear and rpm:** the display shows a gear and rpm estimated from road speed. Feed `cabin.update({ gear, rpm })` from the drivetrain when it exists.

## Clear-day Bayshore

- Clear day is the default; `?time=sunset` gives the dusk look.
- **Palettes:** `PALETTES` in `playcanvas-atmosphere.mjs` holds the sun direction and colour, ambient light, fog, sky, clouds, water and asphalt.
- **Sun:** `aimSun(light)` points the sun and sets up cascaded shadows: 3 cascades, a 110 m shadow distance and 2048-pixel shadow maps.
  - Cars, trees and buildings cast shadows; the road and sections receive them.
  - Shadows roughly double the draw calls in chase view.
- **Sky:** fbm cumulus with self-shadowing (lit tops, grey bases), a sun glow and horizon haze that matches the fog.
- **Water:**
  - Ripples, Fresnel sky reflection and sun glitter.
  - Shallowness is stored in the water strips' vertex colour (red = 1 at the sea wall, 0 offshore). It drives the shallows-to-deep colour and the lapping foam at the wall.
- **Asphalt:** a lit standard material, so it takes shadows. Its tiled aggregate texture uses world UVs with a 4 m repeat.
- **Far shore:** about 430 m across the bay, with a sand edge, land and downtown/Brickell towers per section.
- **Buildings:**
  - Pilasters, window sills and head bands, rooftop plant, and reflective sun-lit glass by day.
  - Condo balconies have glass rails and top rails.
  - Grove storefronts have striped slanted awnings, valances, sign bands and glass doors.
- **Trees:** coconut palms with royal palms mixed in on the bay side, and broadleaf shade trees inland.

### Roadside placement offsets (lateral from the centreline; + = bay side, which is −X in world)

| Item | Lateral (m) |
|---|---|
| Road edge / kerb | ±8.20 / ±8.41 |
| Sidewalk outer edge | ±10.58 |
| Street lamps | −9.95 |
| Bay-side palms | +10.94 |
| Inland trees (shade tree, every 5th a palm) | −11.21 |
| Benches | +12.6 (back +12.91) |
| Promenade rail | +16.8 |
| Sea wall / water starts | +17.2 |
| Sailboats | +31 … +75 |
| Motor yachts | +55 … +175 |
| Storefronts (grove sections) / condos | −21 / −26 |
| Towers behind condos | −56 |
| Far shore | x ≈ −430 + 0.2 · road x |

Everything is generated per 64 m section (`chunkSize`), so it streams in both directions and reuses the material set: one surface, one asphalt, one water and one glow material per section.

## Performance

Measured here with SwiftShader software rendering, so frame times are about 100× a real GPU. Only the counts compare meaningfully: chase view about 418k triangles and about 400 draws; cockpit view about 298k triangles and about 400–1,100 draws depending on the mirror frame. Please check frame times on real hardware through bends, with traffic, in both views; the diagnostics panel is still visible. The main costs are below, with the levers if needed:

1. **Sun shadows:** about +200 draws. Lower the shadow distance to 70 m or use 2 cascades.
2. **Mirror feeds:** three extra world passes on alternate frames. Use a lower far clip or 1-in-3 frames.
3. **Player detail 2 (121k triangles):** detail 1 is about 60k and looks nearly the same from the chase camera.

## Missing references

- **Rennsport interior:** used the three photos supplied in chat. No dimensioned drawings, so dash and console sizes are estimated.
- **Rennsport exterior:** no photos in the repo (`dev/refs` only has Ninja H2). The shape is the existing VehicleModels Rennsport, kept as it was; only the livery text was removed.
- **Bayshore:** v109 itself is the reference. No street-level photo set.

## Driving physics and effects (v110.7 – v110.15, Claude)

These changes went into Codex's files (`playcanvas-physics.mjs`, `playcanvas-drive.mjs`) at the owner's request. Merge with care.

**Player car** (`step()` in `playcanvas-physics.mjs`):
- **Steering and front axle:** the v109 steering is kept: lock, sensitivity, ramp-up and the grip-limited yaw rate. The front axle supplies the lateral force that produces that yaw rate, within its grip, so the car understeers at the limit.
- **Rear axle:** a real tyre, `capR = 1.3 × aMax × rear load × m·a/L`, `tanh(slip / 0.06)`. It has more capacity than the front ever needs, so the car never oversteers by itself.
- **Handbrake (Space):** locks the rears. Sliding friction acts against the rear contact's motion: about 0.5 g of braking with no lateral grip. There is no drive while it's held, and the car stops if it's held.
- **Drift:** `state.drifting` is set when the rear comes round under the handbrake or after an impact. Throttle keeps it going (scaled by `driftSensitivity`); lifting off or catching it ends it.
- **Stability aid:** `spinSensitivity` allows a slip angle of `0.3 + 2.6·S` before pulling the yaw target back (strength `1 − S`).
- **Speed and grip:**
  - Downforce: `1 + 0.35 (v/55.6)²`, capped at +60%.
  - Power-limited acceleration: `min(11.8, 360/v)` m/s².
  - Drag: `0.48 + 0.035 v + 0.00035 v²`, plus engine braking.
  - Brakes limited by grip: `min(21·brakeForce, 1.5 g × aero)`. Top speed is about 263 km/h.
  - Mild longitudinal weight transfer (front and rear load factors no lower than 0.85).
- **Surfaces:** road 1, concrete 0.9, lawn 0.55 with extra drag. Kerbs jolt the suspension.
- **New state fields:** `vLat`, `yawRate`, `slipAngle`, `drifting`, `sliding` (for effects), `gear`, `rpm`, `rearTravel` (frozen while the rears are locked), `surfaceGrip`, `damage`, `alignment`, `impacts`, `lastImpact`.
- **Tuning:** shared with the legacy page via `tokyo-slipstream-tuning`: `steeringSensitivity`, `steerRamp`, `brakeForce`, `driftSensitivity`, `spinSensitivity`.

**Collisions:** 2D rigid-body impulses (`resolve()`): mass, yaw inertia, restitution 0.12, friction 0.45.
- **Masses:** bus 12 t, truck 9 t, sedan 1.5 t, player 1.3 t. Scenery is immovable.
- **Hard-hit traffic:** becomes `dynamic`, slides and spins to rest, waits 1.5 s, then `recover`s. It steers back into the nearest lane of its direction, turning round if needed, and rejoins traffic.
- **Light bumps:** only slow a car in its lane.

**Traffic AI:**
- Cars brake for anything ahead in their lane, measured along the road, holding a ~1.4 s gap and stopping 3 m back.
- After being blocked for 1.5 s, a car changes into a free adjacent lane of its direction.
- `car.braking` drives the brake lights.

**Damage (player):** impacts over 1500 N·s dent the body mesh at the contact point (`rig.dent`, reverted by `rig.repair` on reset). Heavy damage costs up to 35% power; front hits bend the steering by up to 0.035 rad.

**Effects:**
- `playcanvas-effects.mjs`: skid marks (700-quad ring buffer) and tyre smoke.
- `playcanvas-audio.mjs`: Web Audio flat-six engine following the rpm, tyre squeal, wind and impacts. M mutes.
- Brake lights: a per-car tail material, `rig.setBrake`.

**Camera:** hold the right mouse button to orbit the chase camera 360°, from below to overhead, or to turn the cockpit view fully round. It eases back about a second after release.

## Cockpit: road GT3 RS (v110.16)

The race interior is replaced by a road 911 GT3 RS cockpit, built from the owner's reference photo:
- Dark alcantara dash with red stitching and a hooded, curved instrument cluster. The cluster is live: round rev counter with speed, gear and red zone, tyre temperatures and a lap timer.
- Central touchscreen showing the drive-mode menu.
- Carbon trim strip, air vents, a switch row and the Sport Chrono clock.
- Round three-spoke alcantara wheel with button pads, crest hub, drive-mode dial and paddles.
- Centre console with a short selector in an alcantara boot.
- Alcantara door cards with red stitching and carbon pull loops.
- Sport bucket seats with 3-point belts, and aluminium pedals.
- Windscreen-mounted rear-view mirror: its live feed comes from a camera at (0, 1.12, −0.9) and shows on the mirror glass at (0, 1.1425, 0.4285).
- Cockpit field of view is 76°.

### v110.19: v109 cockpit style in 3D

At the owner's request ("do it in the old style, but with 3d structure"), the cabin keeps the 3D GT3 RS structure from v110.16–v110.18 but takes the v109 2D cockpit's look:
- Slate-teal trim in place of the black alcantara, carbon and red accents. Grey stitching and trim lines; the yellow GT3 RS badge is removed.
- The cluster uses the v109 five analogue gauges: TEMP, OIL, a large RPM dial with speed and gear, WATER and FUEL. The faces are dark, the ticks pale and the needles orange. Each dial sits in a 3D tube with a chrome bezel and a deeper visor on top. The panel is 0.40 × 0.137 m, and the dial positions are in `CLUSTER_DIALS`.
- Round dark rim with three silver spokes and a slate hub. The wheel sits at y 0.735, so the gauges show above the rim.
- The centre screen is the v109 teal route card: destination, road, and a live gear and speed readout.
- A 2 × 4 button grid sits on the console; the first button is lit red.

### v110.20: colour and v109 digital mirrors

- Brighter teal trim, plus v109's Rennsport accent blue (`#348fe9`) on the stitching, belts, pull straps, the 12 o'clock wheel marker, and the seat and door inserts. Blue ambient light strips run under the dash lip and along the door cards.
- The mirrors now work like v109's digital mirrors. The door-mirror cameras feed two screens (0.2 × 0.085 m) on stalks at the dash ends, angled toward the driver and labelled L and R. The rear camera feeds a wide screen (0.31 × 0.084 m) at the top of the windscreen, labelled REAR. All three have silver bezels.
- The exterior mirror housings show their normal glass again.

### v110.21: realistic mirrors

The v110.20 digital mirror screens are removed. The door-mirror feeds are back on the exterior housings and fill the real glass: the panel is an ellipse matching the model's mirror glass (0.143 × 0.06 m, from `doorMirror` in `vehicle-models.js`: semi-axes w·0.42 × h·0.38), centred at x ±0.8655, y 0.99, with the panel 0.6 mm proud of the glass at z 0.4845 and slightly oversized (0.146 × 0.062 m). The interior mirror is a rounded-rectangle mirror body (0.27 × 0.072 m) with a framed housing and a roof stalk, and the rear feed fills its whole face. `shapedPanel()` builds both shapes, with UVs spanning the shape so the feed covers the glass edge to edge.

### v110.22: bigger mirrors, gloss-black cabin, steering and tilt from real motion

- **Mirrors:** `enlargeMirrors()` in `playcanvas-vehicles.mjs` scales the player car's door-mirror parts (housing, glass and stalk) by 1.5 about their door edge and lifts them 35 mm. It works on a copy of the cached model, so traffic Porsches are unchanged. The scaled glass ellipses are passed to `buildCabin` as `mirrorGlass` (one small marked edit in `playcanvas-drive.mjs`), so the live feeds fill the new glass exactly. Both mirrors now clear the door line from the driver's seat.
- **Cabin:** gloss-black trim (specular about 0.55, gloss about 0.8, low fill light) for contrast with the road. The blue accents, gauges and screens are unchanged.
- **Steering visuals** (`state.wheelTurn`, in `playcanvas-physics.mjs`): the front wheels point along the front axle's actual velocity, −atan2(vLat + 0.52·L·yawRate, |u|), above walking pace. Below it they follow the steering input. So they show the real turn angle, and countersteer in a slide. The cockpit steering wheel turns 10:1 with that angle.
- **Roll:** driven by speed × yaw rate, so the body leans when the car actually turns rather than when the key is pressed. During contacts the full lateral acceleration is still used.
- **Chase camera:** trails the car's heading (rate 3.5, at most 1.2 rad behind) instead of being locked to it, so the car visibly turns in and leans, as in v109. It snaps back on reset.

### v110.23: the full garage and realistic traffic

**Garage.** `GARAGE` in `playcanvas-vehicles.mjs` lists every v109 car with its v109 stats: the Rennsport, 911 Turbo S, Mustang GT500, Corvette C8, AMG GT 63, Revuelto, GT-R Nismo, Supra, Civic Type R, RS Q8, G 63, Raptor R, Chiron, Jesko, Zonda F, MX-5, Challenger Hellcat and Tesla Roadster. Bikes are not included yet (no rider or lean in 3D), nor are the RaptorTrax tracks or the secret Batmobile.
- The start panel has Car, Paint (the v109 paints) and Special edition pickers. The choice is stored in `localStorage['slipstream-playcanvas-car']`, and the page reloads to rebuild.
- `buildCar()` generalises the Rennsport builder for any garage model:
  - `measureWheels()` takes the wheel assemblies from the model's own ground-touching wheel parts (it reproduces the hand-measured Rennsport values exactly).
  - Each car also gets the enlarged mirrors, a window-cut cockpit shell, brake lights, and dents with repair.
  - `buildRennsport()` now calls `buildCar({ id: 'rennsport' })`.
- **Performance** (`performance()`, applied in `playcanvas-physics.mjs` through `vehicle.perf`; the Rennsport keeps its own tune with `perf` null):
  - acceleration scales with power-to-weight relative to the 911;
  - launch scales with grip × power^0.6;
  - grip scales with traction/10.65 (clamped 0.75–1.3, as in v109);
  - brakes scale with brake/12;
  - the speed-dependent resistance is multiplied so each car tops out at its v109 top speed, which is verified in simulation for every car checked;
  - collision mass is the car's own;
  - gear spacing stretches with top speed.
- **Simulated performance:**

  | Car | 0–100 km/h | Top speed |
  |---|---|---|
  | 911 Turbo S | 2.5 s | 330 km/h |
  | Civic Type R | 5.2 s | 275 km/h |
  | MX-5 | 6.1 s | 220 km/h |
  | G 63 | 5.2 s | 220 km/h |
  | Raptor R | 5.3 s | 180 km/h |
  | Chiron | 1.9 s | 440 km/h |
  | Jesko | 2.1 s | 531 km/h |
  | Roadster | 1.9 s | 430 km/h |

- **Cockpit fit** (`cockpitFit()`, the `fit` option of `buildCabin`): the cabin scales across by half-width, up by the dash line (the windscreen base), and slides to the windscreen. The steering wheel, live mirror feeds, their cameras and the inner shell sit in a separate body-space entity, so they never shear or distort.

**Traffic.** `modelTrafficStyle()` builds traffic from the detailed `VehicleModels` street models (`ev_sedan`, `ev_hatch`, `ev_suv`, `ev_minivan`, `ev_kei`, `ev_pickup`, `ev_bus`) and uses garage cars (Supra, Corvette, AMG GT, GT-R) as the sporty traffic. They go through the same pipeline as the player car: lamps, glass and measured wheel assemblies. The body is detail 1 within 60 m and detail 0 beyond, swapped in `trafficRig`'s `lod()` alongside the wheel LOD. There are 20 styles instead of 12. The box truck is still the v109 model, since there is no detailed truck. Scene triangles rise from about 0.63M to about 1.0M with 24 cars.

### v110.24: bikes, RaptorTrax, Batmobile, box truck, per-car engines

- **Kawasaki Ninja H2** (`buildBike` in `playcanvas-vehicles.mjs`):
  - The wheels are found by geometry. The tyres are the ground-touching rubber parts, and every part inside a tyre's bounds goes with that wheel.
  - The v109 rider is a separate entity, so it can hide in the helmet view.
  - The rig pivots at the ground, and its wheel mounts are reparented under the body pivot, so the bike, wheels and rider lean together.
  - Physics (`vehicle.bike`): the lean is the balance angle, −atan(u·r/g), capped at 50° and reached at rate 7, from the actual turn.
  - First person is a helmet view (`bikeView` in `playcanvas-drive.mjs`): the eye is 0.4 m above and 0.12 m ahead of the seat anchor, with no cabin.
  - The Panigale, Fat Boy and Vespa never had models in v109 (they were placeholders that fell back to the 911), so they are not included.
- **RaptorTrax** (the Raptor's special edition): the rollers stay in the body. The tread belts are eight phase-shifted meshes from v109's `VehicleModels.trackVariant`, cycled by distance travelled (`rig.setTreads`, about 0.1 m pitch). The round wheel assemblies are hidden but kept for the physics' axle layout.
- **Batmobile (The Batman, 2022):** hidden until "bat" is typed three times in a row, as in v109. The unlock is kept in `sessionStorage['slipstream-bat']`, so the car-switch reload keeps it but a new session doesn't. The Classic edition is left out because its model has no wheel parts.
- **Box truck** (`playcanvas-truck.mjs`): a detailed, hand-built model in the `VehicleModels` part format, about 840 triangles near and 750 far. It has a cab in the traffic colour with a raked split windscreen, side glass, grille, headlamps, indicators, steps and arm mirrors. The ladder chassis carries a fuel tank and battery box. The ribbed cargo box has a livery stripe, roll-up door, tail and marker lamps, an ICC bar and mud flaps. The wheels are single at the front and dual at the rear. Two trucks are in the traffic mix.
- **Engine sounds** (`ENGINES` and `engineFor` in `playcanvas-audio.mjs`): each car uses its v109 profile.
  - The firing rate is set by the cylinder count, and the physics' rev range is mapped onto each engine's redline.
  - Exhaust darkness and level come from the profile, plus rasp, turbo whistle, supercharger whine and the cross-plane V8 lope.
  - Special editions keep their own engines: the Hellcat edition is "Toretto", the Raptor edition is RaptorTrax, the MX-5 edition is the LS swap, and the Corvette edition is the C8.R.
  - The Roadster is electric: only a motor whine.

### v110.25: v109 engine sounds verbatim, v109 interiors per car, no scaling

**Engine sound.** `playcanvas-engine109.mjs` is generated from `game.js` and copies the following byte for byte: the AudioWorklet engine (`ENGINE_WORKLET_SRC`), the `ENGINES` profiles, the `CARS` table (gears, idle, redline, sound model) and the legacy signal chain (32 Hz high-pass, 145 Hz body peak, throttle low-pass, compressor, master gain 1). `makeGearbox()` is v109 `drivePhysics()`'s gearbox (gear choice, kickdown, shift cut, engineRPM), run from v110's road speed, so each car revs and shifts exactly as in v109. `updateAudio()`'s parameter writes are reproduced, including the Batmobile turbine and "deep" flags. `playcanvas-audio.mjs` keeps only the tyre, wind and impact layers; the v110 synth engine is gone.

**Interiors.** `playcanvas-cockpit109.mjs` is generated from `game.js` and contains every car's interior palette (`INTERIORS`), its layout (`COCKPITS`: wheel, vent and shifter style, plus the cluster and centre-stack painters), the bespoke cockpits (911 default; Mustang, Corvette and AMG reference; Revuelto; Tesla) and their helpers. The only edits:
- the 2D steering wheels are stubbed out;
- the 911 and Tesla inline wheels are removed;
- the mirrors are stubbed out.

The code runs in a `with` sandbox whose globals are supplied per paint. In `playcanvas-cabin.mjs`, `v109Kit()`:
- paints the car's v109 cockpit at 1600×900 about 10 times a second;
- crops its cluster and centre stack (`CROPS` per family) onto 3D panels at the crop's own aspect ratio;
- feeds the 3D cabin the car's palette (dash, hood, pillar, door, trim, accent, console, wheel, spoke, hub, stitch, seat and seat trim) and its styles:
  - vents: rect, round, turbine or slim;
  - shifter: auto, gated, ball, wood, rotary or toggles;
  - wheel: three, two, four, flat-bottom, wood, drilled, square or yoke.

Additional details:
- **Jesko:** the SmartCluster screen is painted with v109's own `cpGlass`, `cpSweep` and `cpText` calls on a panel on the wheel.
- **Bespoke cars:** palettes for the cars without an `INTERIORS` entry are read off their painters (`BESPOKE`).
- **Rennsport:** unchanged; `v109` and `fit` are null.

**No scaling.** The cabin is placed rigidly: it is lifted to the car's windscreen base and slid along to it (reference: the Rennsport at y 0.861, z 0.870 by `cockpitFit`).
- On wider cars the door cards, pillars and sills move out to the doors (`outward`). Only the plain dash, roof-lining and floor panels widen (`widen`).
- The roof lining, visors, overhead console and mirror drop under low roofs (`lower`).
- The steering column and wheel are in body space, unscaled.
- On v109 cars the wheel sits 4.5 cm lower so the binnacle shows above the rim. The Jesko and Tesla have no binnacle, so they keep the standard height.

**Windscreen detection** (`cockpitFit`): the windscreen is a glass part that reaches the roof line, using its forward- and upward-facing faces. Convertibles fall back to the lowest forward- and upward-facing glass point.

**Open tops (MX-5):** the 2D-era model is closed over the cockpit. In the cockpit view the deck and any solid inside the cabin volume are cut from the shell, and there is no roof lining. The seat is moved 0.24 m forward (`SEAT_FWD`) to clear the folded top.
- v110.26: the Batmobile's seat is 0.17 m lower (`SEAT_UP`): its low slot canopy blocked the view. All 20 garage cockpits were rendered and checked; screenshots are in the session notes.

### v110.27: RaptorTrax plow, Chiron and Divo cockpits, Mustang rear

- **RaptorTrax plows through traffic, as in v109's `softTrafficHit`** (`vehicle.plow` in `playcanvas-physics.mjs`; `plow` is set on the Raptor's special edition). The car it hits is pushed clear, shoved sideways at 4–9 m/s and spun out. The RaptorTrax loses about 6% of its speed per car, at most once every 6 m. It is never deflected and takes no dents or damage. Scenery still stops it.
- **Window-cut edges:** the body's inner shell in the cockpit view is near-black again for every car. Car-coloured shells (the Chiron's tan) showed the jagged triangle edges of the window cuts.
- **Windscreen top edge:** `cockpitFit` now also returns the header rail (`wsTopY`, `wsTopZ`). The roof lining ends at it, and the overhead console and rear-view mirror sit just behind it. The A-pillar trims run from the windscreen base to the header. Visors are dropped when the header is far back. Before this, all of these hung outside steeply raked screens (the Divo).
- **Divo:** seat 0.34 m forward and 0.06 m up (`SEAT_FWD` and `SEAT_UP`, keyed by the v109 cockpit identity), so its short raked screen gives a usable view.
- **Exterior glass** (`underGlass(…, whole)`): the exterior now removes only body faces lying wholly under a pane. Removing partly covered faces left jagged holes around the windows, for example the Mustang's rear quarter windows. Head and tail lamps get a stronger depth bias (−2/−4), so the paint around them no longer pokes through.

## v110.28: Coconut Grove open world (Claude)

New page `dist/grove.html` (linked from `playcanvas.html` and the launcher). The Bayshore run (`playcanvas.html` /
`playcanvas-drive.mjs`) is unchanged apart from the link and the version label.

**Data pipeline.** `tools/grove/source/` holds the map package (`map-data.js` OSM features, ODbL; `layout.js` game layout;
`map.js`/`index.html` preview). `node tools/grove/build-grove.mjs` projects and clips it the same way as the preview and
writes `dist/grove-world.json` (roads, buildings, parks, parking, water, docks, paths, places, the I-95/airport layout) in
world space: `X = -(lon+80.24)*100250`, `Z = -(25.73-lat)*110820` (north +Z, east −X).

**Modules.**
- `grove-design.mjs` — gameplay on top of the map: the Regatta Park dirt loop (control points in map metres, a straight on
  the east side, two linked sweepers round the south and west, a tighter north-west corner; 10 m wide, entered from Pan
  American Drive by a 7 m lane), the Grove at Grand Bay garage door (west face of the south tower, on the service drive),
  I-95 ends, coming-soon markers (Dinner Key Marina, US Sailing Center, Coral Reef Yacht Club, MIA, Miami GP), landmark labels
  and the I-95 jersey barriers (open at both ramps and the airport road).
- `grove-raster.mjs` — 1 m drive raster (3038 × 3124, ~0.5 s to build) used by the physics: surface code per cell with
  grip / drag / loose flags (asphalt 1, concrete .94, runway 1, dock .82, grass .58 + drag, dirt .66 loose, sand .5) and
  solid cells (buildings, water, barriers, the map edge). Docks get short gangways to dry land; roads are painted over
  building footprints so OSM drives into garages never leave gaps, and a building the roads mostly cover (78 of 999, mostly
  OSM areas along I-95) is dropped from both collision and rendering (`b.skip`).
- `playcanvas-grove.mjs` — the 3D map: ground texture painted from the raster (bay cut out, water shader under it), road /
  I-95 / ramp / runway / taxiway ribbons with markings, every mapped building extruded to its height (tile-roofed houses,
  window-banded blocks and towers), docks and piles, palms along South Bayshore Drive / Main Highway / McFarlane and in the
  parks, the dirt loop with tyre stacks and a start gantry, MIA (terminal, concourses, hangars, tower, parked jets, runway
  numbers and edge lights), signs, the garage door and the coming-soon beacons. Static geometry is in 220 m chunks
  (switched off beyond 760 m). It also draws the minimap.
- `playcanvas-grove-drive.mjs` — the page: three places in one scene.
  - **Garage** (off-map showroom): car / paint / edition pickers rebuild the car live, no reload; the choice is saved to the
    same `slipstream-playcanvas-car` key as the Bayshore run. Built cars are kept hidden and reused (the vehicle builder
    shares wheel meshes, so destroying a car broke the next one). Drive in again at the door (slowly, facing it) or press G
    within 30 m.
  - **Roam**: the whole district. Drive the north end of I-95 to start the endless run.
  - **Endless I-95**: off-map straight highway in recycled 1.5 km tiles, four lanes of traffic (external cars driven by the
    page, collisions by the physics), near misses (passing a car with < 1.3 m of side gap above 80 km/h: +points × combo; a contact resets the combo). Every 1.5 km an exit:
    Coconut Grove (open: take the exit lane to return to the district at the I-95 north end), Miami GP and West Palm Beach
    (closed with barrels, "Coming soon").
  - Dirt loop: lap timer with four checkpoints (best / last lap), brown ruts and dust (a second `buildEffects` instance), a
    gravel crunch in the tyre audio and a looser rear on dirt.
- Shared modules touched (backwards compatible): `playcanvas-physics.mjs` (`vehicle.world.surfaceAt` hook: tyre-patch grip and
  drag, wall slide without bounce, external traffic skipped by the route AI; Bayshore path unchanged), `playcanvas-effects.mjs`
  (optional colours), `playcanvas-audio.mjs` (gravel layer, `close()`).

**Tests.**
- `node tools/grove/test-grove.mjs` — raster, garage door / exit surfaces, roads-only reachability from the garage of I-95 (both
  ramps, north end), the airport road, runways 08L and 12/30, the dirt loop gate and start, every marker; road network
  connectivity (3105/3110 mapped road points join the garage; the 5 are single end points clipped at the I-95 edge); docks
  (57/73 reachable by car, 21 without crossing a lawn).
- `node tools/grove/drive-test.mjs` — the real physics driven by an autopilot over the raster: garage → I-95 north end
  (2.0 km), garage → Dinner Key waterfront, garage → MIA terminal, terminal → runway 09/27, Pan American Drive → dirt loop, and
  a full timed dirt lap (≈18.4 s, no wall contacts).
- Browser (headless Chromium, SwiftShader): load, live car swap ×3 and a paint change without reload, drive out, drive back in
  through the door, I-95 north end → endless run, traffic, near-miss scoring, Grove exit back to the district, closed Miami GP
  exit — all pass with no page errors.

**Still to do / known gaps.**
- No traffic in the district itself (only on the endless I-95). Pedestrians, parked cars and traffic lights are not modelled.
- Frame rate on real GPUs is not measured here (headless SwiftShader only: ~120k map triangles, 60–210 draw calls in the
  district); the docks, MIA and the garage were checked for errors and draw counts only.
- Some docks (16 of 73) are separate from the shore in the data and unreachable by car; 52 of the 73 need a lawn crossing.
- The dirt loop has no barriers: run-off is the park lawn (grass grip + drag). Tyre stacks are decoration only.
- The garage interior is a generic showroom; the Grand Bay tower facade has a modelled door but no ramp.
- Buildings use simple palettes; no per-building facade detail beyond the window texture. Bridges to the islands are not modelled.
- Boats, sailing, flying and the Miami GP are markers only ("Coming soon").

## v110.29: Coconut Grove look pass and street life (Claude)

Owner feedback on v110.28: "backrooms" textures, inside-out buildings, a building on I-95, poor ground and trees, side
streets that don't connect to the houses.

- **Buildings** (`grove-buildings.mjs`): v110.28 extruded footprints without fixing their winding, so about half the walls
  faced inward. Every wall, slab and roof now has an explicit outward normal. Buildings are classed and drawn in the v109
  Miami styles (game.js `drawBuilding`, playcanvas-world.mjs `building`/`glassTower`):
  condo (balcony slabs every floor wrapping the corners, cyan glass rails, floor-to-ceiling glass lighter up high, dark
  lobby with a coloured canopy), office (stepped podium, tower set back, punched windows with shadowed reveals, teal
  curtain-wall stripe, light crown), deco (pastel, eyebrow ledges, stepped parapet), shop (shopfronts on street-facing
  walls with striped awnings, valance and sign band), villa (stucco, shuttered windows, terracotta hip roof with eaves and
  soffits). All get a plinth and cornice; flat roofs get plant. Window detail is one facade atlas (8 rows, one 3.2 m bay ×
  one storey per row, gloss map for the glass); depth is real geometry. Counts: 624 villas, 85 condos, 75 offices,
  72 shops, 65 deco.
- **I-95**: any footprint within the motorway (or 6.5 m of a ramp) is dropped from rendering and collision (100 total
  skipped, including the ones roads mostly cover).
- **Ground**: drawn from the map shapes at 1 m/texel (antialiased) instead of the 1.5 m raster painting: land, park lawns,
  car parks, footpaths, sidewalks and kerbs along every street, all street asphalt (junctions merge cleanly), driveways,
  turning circles, the loop apron; water cut out. A tiled grain (`diffuseDetailMap`, overlay, 3 m) keeps it sharp up
  close. Main streets (tertiary and up) keep textured ribbons with markings on top.
- **Side streets**: 17 turning circles at streets that end inside the district; 636 driveways from houses and small
  buildings to the nearest street (paved in the drive raster too).
- **Trees**: the v109 palm and shade tree (exported from playcanvas-world.mjs), GPU-instanced per 220 m region with a
  low-poly far version beyond 300 m. 729 trees placed in the raster (solid trunks): palms along Bayshore / Main Highway /
  McFarlane / Grand Ave / Tigertail / Pan American / Darwin / Aviation, shade trees on residential streets, both in parks.
- **Street life** (`grove-traffic.mjs`): road graph from the mapped streets (326 street segments), 48 traffic signals at
  main-street junctions (two phases, 16 s green, 3 s amber, 1 s all-red; poles, mast arms, three-lamp heads; lit lamps
  are one mesh per signal per phase, culled beyond 320 m). District traffic (the I-95 rigs reused) keeps right, follows,
  slows for the player, turns at junctions and stops at red. 18 parked cars follow you through 1,073 kerb and car-park slots
  (solid). 24 pedestrians walk the paths and main-street sidewalks and step aside from the car (never hit).
- **Docks**: longer gangways for piers that float off the shore and access lanes to the nearest street: 69/73 reachable by
  car (54 without crossing a lawn, was 21).
- **Dirt loop**: timber post-and-rail fences round the run-off on both sides (solid), open at the entry.
- **Garage**: the residents' garage under the towers (concrete columns with yellow-black bases, beams, LED strips, painted
  bays, other residents' cars, the ramp up to daylight); on the tower a concrete entrance portal with a lit ramp, chevrons
  and the GARAGE sign.

Tests: `test-grove.mjs` adds a 2-minute traffic simulation (38/40 cars travel, 98.7% of samples on the road, cars stop at
red); `drive-test.mjs` (all six drives incl. a full dirt lap with the fences) passes.

Still open: landmark buildings are generic until reference photos arrive (owner offered them); bridges to the Dinner Key
islands are not modelled because none exist in reality; frame rate on a real GPU is unmeasured (headless SwiftShader only).

## v110.30: Coconut Grove landmarks (Claude)

`dist/grove-landmarks.mjs` models the named buildings one by one on their OSM footprints. It uses the same facade atlas, lit trim and glass rails as `grove-buildings.mjs`. The building loop in `playcanvas-grove.mjs` checks `LANDMARKS[id]` before the generic kinds. The reference pack (Codex, `START-HERE.md` and `building-index.csv`) only has links, and those hosts are blocked from the cloud session. So the models follow the real footprints plus the known look of each building. Photos are still needed to fine-tune them; see the open questions below.

| Footprint | Building | Model |
|---|---|---|
| `w1529521451`, `w1529521452` | Grove at Grand Bay | 20 white floor plates per tower, turning 38° from base to roof; recessed glass; glass rails; columns that lean with the twist; planted base. The 22 stacked OSM floor parts (`w1528212235–45`, `w1528212256–66`) are no longer drawn as overlapping full-height prisms (`LANDMARK_SKIP`). |
| `w435808547` | Ritz-Carlton Coconut Grove | 5-storey arcaded podium over the parcel with a pool deck; two cream wings on the long side with white balconies and terracotta hipped crowns; porte-cochère on the street side. |
| `r6474399` | Mayfair House | Terracotta and verdigris walls stepping back every 3 floors; planters with greenery on every ledge; arched Florida Ave entrance with a copper canopy; rooftop pergola. |
| `w435746373` | Miami City Hall (Pan Am terminal) | 2 tall Moderne storeys (height reduced from the OSM 18.4 m); blue frieze of winged globes; stepped entrance pavilion; flagpoles. |
| `w483500395`, `w749259902` | Bayshore Landing: Monty's, Sushi Maki | Low white waterfront block with Monty's thatched palapas and deck on the water side; Sushi Maki's charcoal storefront with a red sign band. |
| `w436108009` + 4 annexes | Coral Reef Yacht Club | White clubhouse with a terracotta tiled roof, an arched loggia to the marina and a flagpole; annexes in the same style. |
| `w435844342` | US Sailing Center | Two-storey ribbed metal boathouse; blue fascia; roll-up doors; two boat hoists; sailboats on trailers in the yard. |
| `w483481841` | CocoWalk | 3 storeys of shopfronts, timber screens and white eyebrows; rooftop garden; One CocoWalk office block placed at the deepest point of the parcel. The planned I‑95 clips its north-east corner, so `grove-raster.mjs` cuts it back from the carriageway (`CLIP_NOT_DROP`) instead of dropping it. |
| `w916266981` | Courtyard by Marriott | 15-storey beige tower (OSM says 8 m) with a porte-cochère. |

Open questions for references: the Ritz massing and height (OSM gives 88.7 m over a 106 × 179 m parcel); Mayfair House (OSM footprint is only 13 × 20 m); which buildings are the Coral Reef Yacht Club's (assigned by position next to its marina); Courtyard's floor count; Park Grove (not modelled yet).

## v110.31: Coconut Grove QA fixes (Claude, from the v110.30 audit)

| Audit item | Fix | Check |
|---|---|---|
| I‑95 barrier crossing the lanes; building in the carriageway | `grove-design.mjs`: the barrier's district side is chosen once for the whole motorway by majority vote. Choosing it per point flipped sides where I‑95 follows the outline, and the barrier then cut across all six lanes. The renderer, raster, barriers and building test all use one curve, `i95.dense`. Buildings are tested along their walls every 2 m and by any I‑95 point inside them. | `test-grove`: "I‑95 lanes clear" samples the centreline and six lanes every 2 m. |
| Traffic through solid/out-of-map cells; overlaps | `grove-traffic.mjs`: both lanes of every edge are sampled each metre (centre and ±1 m). A street that leaves the map is cut back to its clean stretch; one blocked in the middle is dropped. Cars choose the next street early and follow whoever is on it. A junction is held by one car from 14 m before it to 9 m after it, and the others wait at the line. Cars see a signal past a short next street. Spawns keep 14 m from other cars and 8 m from junctions. Gridlocked cars respawn. | "traffic lanes clear" 34,352/34,352 samples. 2 simulated minutes: 0/2400 ticks with moving overlaps (was 1,110), 0 late reds. |
| Drive-through buildings | `grove-raster.mjs`: every drawn building is solid all the way through. A small building (<1,500 m²) that a service lane runs through is dropped instead. The 42 Grand Bay floor parts are no longer obstacles. Grand Bay's footprint is now the twisted model's ground floor, not the jagged OSM union. | "building footprints solid": every drawn building. Road network 3,079/3,102 points (23 points of enclosed campus service lanes are cut off). |
| Garage exit into a wall at 16 m | The garage door moved onto the tower's face, with a paved forecourt; the drive-in trigger is at the door. | "garage exit lead-in": 46 m clear. |
| Mottled paint (Chiron, Jesko, G 63…) | The garage room and the endless I‑95 were at x = ±9000. Float32 spacing there is ~1 mm, so layered body panels z-fought. Both now sit near the origin (the district is hidden while they show); parked cars hide outside free roam. No sun shadows in the indoor garage. | Showroom shots from several angles are clean. |
| Zonda special edition cockpit | It is the open Roadster, so `openTop` now includes open special editions (no roof lining; the deck over the seats is cut away). | Cockpit shot: gauges and windscreen clear. Revuelto checked. The Batmobile's slot view is intentional (the 2022 car). |
| Q/E look snapped; no pinch zoom | Eased like the route game (`cockpitLookYaw`, 3/s). Two-finger pinch: cockpit FOV, chase distance, showroom orbit. | — |
| Phone HUD | `grove.html`: below 650 px wide or 500 px tall, the title shrinks to one line, the performance card, tuning sliders and key list hide, and the banner and a small minimap move to the top right. | 390×844 and 844×390 shots. |
| MIA jets in concourses; runway striping | `design.jets`: one per gate, nose-in or angled, the whole aircraft on the apron and clear of the concourses (full size, else a 0.75 regional jet). Only 3 of 6 gates have room on this apron. The fuselage and engines are solid in the raster. Pavement layers are spaced: apron .02, shoulder .035, taxiway .055, runway .075, markings .095. | Apron shots. |
| Saw-tooth docks | Gangways are drawn as plank ribbons from `raster.gangways` (the same segments the raster paints), not as 2 m raster tiles. | Marina shot. Docks reachable: 69/73 (4 are detached boat platforms). |

`tools/grove/drive-test.mjs`: autopilot drives leave the garage facing their route (the autopilot cannot three-point turn), and A* keeps a little further from obstacles.

## v110.32: endless I‑95 exit divider is solid (Claude, from the v110.31 retest)

- The concrete divider between the through lanes and the Coconut Grove exit lane was drawn but had no collision. `highwaySurface` now returns a barrier on exactly the drawn box: x from −EDGE−0.7 to −EDGE−0.2, from `DIVIDER_FROM` (40 m past the gore) to `EXIT_LEN`. The drawing and the collision share `DIVIDER_FROM`.
- `playcanvas-physics.mjs` `worldContact` now samples the body outline every ≤0.4 m (it used 8 points, so a 0.5 m wall could pass between them). Each physics step is also swept in 0.25 m increments, so a fast sideways step cannot cross a thin wall between two steps.
- `tools/grove/highway-divider-test.py` (browser): five runs into the divider (the QA replay from x −3.6, z 1204, heading −1.2 at 12 m/s; 30 m/s shallow; 60 m/s steep; two from the exit lane). The outline stops at the wall faces (−7.8 / −8.3) and never crosses. Driving the exit lane normally returns to Coconut Grove, and the rightmost through lane continues past the exit.
- Regressions: the 6 drives, the map checks and the 12-step browser flow all pass.

## v110.33: rest of the v110.31 retest (Claude)

- **Traffic overlaps (x −262, z −74, Heavy, player parked at the garage).** `grove-traffic.mjs`:
  - Every car watches the corridor just ahead for any car on any street: unjoined crossings, merges, stopped cars. When two cars see each other, the one holding the junction goes first.
  - Each approach has a stop line clear of every crossing street (`stopA`/`stopB`). Shallow merges such as Bayshore into SW 27th Avenue need 12–20 m instead of 9. Red lights use the same line.
  - Cars claim a junction at braking distance (stop line + v²/14 + 6 m), not at 14 m. A car at a red light does not hold one.
  - Don't block the box: with no room past the junction, a car waits at the line.
  - Last-resort guard after every update: a step that turns a gap into contact with another car is undone and that car waits. Its range covers 11 m buses, whose centres can be 10 m apart when they touch.
  - `test-grove` adds Codex's scenario: player parked at the garage, mixed cars and buses, six seeds × 2 minutes. 0/14,400 ticks with moving overlaps, 222/240 cars travelled 50 m+. The basic run is 0/2,400.
- **Revuelto and Batmobile first-person.** `playcanvas-cabin.mjs` `EYE`: Revuelto eye 5 cm lower and 14 cm forward; Batmobile 7 cm lower and 8 cm forward. Far more windscreen at 76°; the Batmobile's slot canopy stays.
- **Portrait phones.** The 3D view's viewport stops at the top of the touch stick and pedals (`fitViewport`, portrait only), so the whole instrument panel shows above them.
- **Mary Street markings.** Street markings are masked inside I‑95, its ramps and any wider street they meet (equal widths: the earlier street keeps its lines). A broken give-way line is painted across each street end that opens onto such a road.

## v110.34: v110.33 retest, Roadster flight, pedestrian ragdolls (Claude)

| Item | Change | Check |
|---|---|---|
| Garage from anywhere | `tryGarage` (G and the Garage button) goes straight to the Grand Bay garage from free roam or the endless I‑95, keeping the car and paint, with no reload. Leaving I‑95 ends the run; the result and best are saved (`localStorage` `tokyo-slipstream-grove-i95-run`) and shown in the garage. The door still works. | Browser: G from 600 m away, the button on I‑95, drive out twice, drive in at the door. |
| Ninja H2 first person | `playcanvas-bikecockpit.mjs` (both games): TFT cluster (speed, gear, rev bar, shift light, lean), yoke, clip-ons turning about the raked axis, grips, levers, switchgear, gloved hands and forearms, mirror glass. Eye: seat + 0.5 m up, 0.19 m forward, looking 10° down. The camera rolls a third of the lean. | Screenshots straight and at 38° of lean. |
| Ninja H2 steering | `bikeSteer` in `playcanvas-physics.mjs`: bars steer directly below 3 m/s; above 9 m/s input sets a lean and the turn follows it (yaw rate = g tan(lean)/v). Max lean is limited by grip and by braking (friction circle). Roll rate is quicker at low speed than at high speed. Cars are unchanged. | `tools/grove/bike-test.mjs`: 2.4 m radius when walking; 14 m at 50 km/h vs 114 m at 144 km/h; flicks peak at 2.3 rad/s; eases upright; braking while leaned stands the bike up; cars still use the car model. |
| Paint breakup 6.5 km down I‑95 | `rebaseHighway`: once the car is 3.1 km in, the car, traffic and scenery move back one 1.5 km period. `HW_SHIFT` keeps the exit sequence and distance going, so coordinates stay under 3.1 km. | Rennsport front three-quarter before and after a rebase while driving. |
| Endless I‑95 ground | Verges run out to `VERGE` = 200 m on both sides (buildings stand 75–166 m out); each tile is exactly one period, so the ground is continuous where tiles repeat. | Screenshots. |
| Grove I‑95 walls, ends, east side | `grove-design.mjs`: the outer wall is unbroken (all ramps and the airport road leave on the district side). Both ends continue 900 m, with barricades across all lanes; the north one sits 72 m out, past the 46 m endless-run trigger. Raster barriers are 1.5 m wide: a 0.8 m line along a cell boundary left holes, which is how the south closure leaked. **Designated connections:** street pockets that only met I‑95 at grade (SW 25th Terrace NW neighbourhood, Hibiscus St/Devon Rd, one service road) get one aligned opening each, so they stay reachable; everywhere else stays closed. `playcanvas-grove.mjs` `i95Beyond`: continuation carriageways and walls, barricades (Type III boards, lamps, ROAD CLOSED panel, cone taper, ROAD CLOSED AHEAD 160 m out), and a city strip east of the wall (ground, frontage street, streetlights, utility poles and wires, palms, shrubs, cross streets, two rows of buildings). Nothing is placed inside the district outline or the airport site. | `tools/grove/wall-test.mjs`: 424 runs into both walls (25/45 m/s, shallow and steep), body corners stay ≥ 0.22 m short of the wall line; all six lanes stop at both barricades at 45 m/s. Road network 3,077/3,101. |
| Mary Street at I‑95 | Street markings stop at the wall's far face (13.75 m from the I‑95 centreline). A street end that meets the wall with no opening gets a solid end line and a two-row red/white barricade with amber lamps; ramps and connections keep the dashed give-way line. | Overhead and driver-height shots. |
| Batmobile and Revuelto views | Batmobile eye 9 cm inboard (clear of the driver-side pillar), 7 cm lower, 8 cm forward. Revuelto as in v110.33. | Cockpit shots. |
| Landscape 844 × 390 | Touch pedals in a column at the right edge, above the footer, clear of the passenger-side dashboard. Portrait keeps the viewport above the controls. | Phone shots. |
| **Roadster flight** (new) | `grove-flight.mjs`. Ground handling is unchanged. Above 166 km/h, K (or **Lift off** on touch) pitches up and the car lifts off. In flight: W/S throttle (holds; S at zero is an air brake), I/K nose down/up, A/D or ←/→ roll, Z/X rudder; touch uses the stick for pitch and roll and Gas/Brake for throttle. Lift grows with v²: below 136 km/h it stalls, sinks and the nose drops, and lowering the nose with throttle recovers. Turns are coordinated from the bank, and the wings level themselves. A height map (buildings, Grand Bay 76 m, trees, walls, terminal, hangars, concourses, tower, jets) blocks flying into things and lets the car fly over them. Airspace is the district, the airport site and 1.4 km approach corridors on each runway axis; outside it the car is turned back. Ceiling 450 m. Touchdown under 3.5 m/s, near-level and not nose-down is a landing; anything else is an impact (damage). Held inputs are cleared at takeoff and at landing. The chase camera trails the flight path and rolls a quarter of the bank; the cockpit keeps part of it. A HUD shows altitude, speed, climb rate, throttle, pitch, bank and stall, plus desktop or touch controls. Grove has no bridges or tunnels. | `tools/grove/flight-test.mjs` (14 checks): ground roll, lift-off, climb, 90° banked turns both ways, wings level, stall and recovery, 1.2 m/s touchdown on 09/27 then braking on the runway, hard landing, blocked at 20 m by the towers and clear over them at 110 m, airspace edge. Browser: the same sequence in the game (desktop and the 844 × 390 touch layout). |
| **Pedestrian ragdolls** (new) | `grove-ragdoll.mjs`: a 15-point Verlet body (bones, braced torso, joint limits, knees bend forwards only), gravity, ground friction, raster walls. A car hit throws the legs with the bumper and folds the upper body over the bonnet. Pedestrians sidestep at 2.6 m/s, so a fast car can catch them. Bodies are drawn from unit parts in the walker's clothes (pool of 5) and are cleared after 7 s at rest. | `tools/grove/ragdoll-test.mjs`: 20/40/70 km/h throws 2.7/6.3/17 m, at rest lying within 3.3 s, bones within 3%, joint limits hold, a wall stops it. Browser: struck, airborne, at rest. |

Regressions: `test-grove` (with Heavy traffic at the garage 0/14,400 and the basic run 0/2,400), the 6 drives, the 12-step browser flow and the endless I‑95 divider test all pass.

## v110.35: ragdoll mesh ownership (Claude, from Codex's v110.34 report)

- **Crash.** `buildRagdollPool` cached the unit meshes, but `dress()` replaced `render.meshInstances`. PlayCanvas destroys the replaced instances, and with them any mesh whose reference count reaches zero. The cache then handed out destroyed meshes, throwing "Cannot read properties of undefined (reading 'impl')" every frame from about the sixth impact.
- **Fix:**
  - The cache owns one reference to each mesh (`incRefCount` on creation), so a cached mesh never drops to zero while cached.
  - `setMesh` skips the swap when the part already shows that mesh.
  - `dispose()` empties the parts, drops the cache's references, destroys meshes nobody else holds, and removes the pool. It runs on the app's `destroy`.
  - When the pool takes a busy body for a new impact, the previous walker is cleared (`rag`, `slot`, path).
  - Leaving free roam (garage, I‑95) releases every body.
  - The hit code is now `hitWalker()` (also a localhost debug hook).
- **Test:** `tools/grove/ragdoll-stress.py`:
  - 40 impacts on all 24 pedestrians, all 6 outfits, the 5-body pool reused and re-dressed, re-hits of bodies in the air, a garage round trip every 10 impacts.
  - Old build: page errors from the first batch, 800 by the end, and a body survived a garage round trip.
  - Fixed build: 0 errors, 30 cached meshes intact after every batch, 0 bodies after each garage trip.
  - `app.destroy()` with 8 live bodies frees all 28 cached meshes without errors.
  - The 12-step browser flow passes.

## v110.36: v109-style Roadster jets, Shift drift, dev menu (Claude)

- **Flight is v109's again** (`dist/roadster-jets.mjs`, used by the Grove and the Bayshore run). The arcade plane model from v110.34 is gone, and `grove-flight.mjs` now only holds the obstacle height map.
  - Roadster: **hold Space** to rise at 3 m/s, up to 12 m. Let go and it settles back at 2.8 m/s. It keeps driving the whole time.
  - **Q/E** roll the car on its turn jets (2.4 rad/s). The arrows also roll while the jets are lit or the car is up. A banked car is pushed sideways. On landing it rolls back upright.
  - Jet tank: lift uses 14 %/s, roll 7 %/s, and it refills at 9 %/s when the jets are idle. HUD: "ROCKET · ALT · JETS".
  - While airborne in the Grove, the car passes over traffic above 1.4 m. Buildings, trees and walls block it below their tops. It can rest on a roof and drive off the edge. The map edge stays closed.
- **Shift = drift (handbrake) on every car.** On cars without jets, Space is still a handbrake. Touch layouts get a **Drift** button and, on the Roadster, a **Lift** button.
- **Dev menu is back, simplified** (`dist/dev-menu.mjs`, both pages):
  - Open it by typing `devdevdevdevdev`. The first time each session it asks for the developer password, which is checked against its SHA-256 hash only.
  - Options: Infinite boost (jets), Invincible (no damage), No-clip (traffic, walls, buildings; the map edge stays closed), Power ×1/×2/×4, Unlock all cars (Batmobile included), Reset. Esc closes it.
  - Settings last for the browser session.
- **Tests:**
  - `tools/grove/jets-test.mjs`: 16 checks pass (it replaces `flight-test.mjs`).
  - All existing regressions pass: test-grove, drive-test, wall-test, bike-test, ragdoll-test, highway-divider.
  - Browser playtest:
    - Shift and Space give a handbrake on a Porsche.
    - The Roadster rises and rolls.
    - The dev gate refuses a wrong password.
    - Every toggle works: infinite boost keeps the tank full; invincible takes 0 damage from a 40 kN·s hit.
    - Neither page shows errors.

## v110.37: thrusters, boost, turbo whoosh, the v109 look, Ninja like v109 (Claude)

- **Roadster thrusters** (`dist/roadster-thrusters.mjs`, both pages). Each plume has a white core, a cyan sheath and a faint halo. They are additive and unlit, flicker every frame, and roll and pitch with the body.
  - Four lift jets fire straight down under the floor while Space lifts. A glow pad lights the ground beneath them when the car is within 6 m of it.
  - A side turn jet fires outward on the side opposite the roll (Q/E).
  - Two tail plumes fire while B thrusts.
- **Boost is back** (`dist/boost.mjs`, physics `input.boost`). This is v109's OVERBOOST on **B**, with a **Boost** touch button.
  - Effect: +20% engine power, an extra push of 5.5 m/s² × grip, and up to 15% over the car's top speed. When you let go, the extra speed bleeds off through drag instead of snapping back.
  - Ordinary cars have their own tank: it drains at 26 %/s and refills at 12 %/s once B is released.
  - The Roadster's B is cold-gas thrust (35 m/s²) taken from the shared jet tank at 33 %/s.
  - The dev menu's Infinite boost covers both tanks.
- **Turbo sound** (`playcanvas-engine109.mjs`, every turbo car):
  - The sine whistle is replaced by spool air: noise through a resonant band-pass whose centre sweeps from about 350 Hz to 2.4 kHz with shaft speed, a wider low band for body, and only a trace of whistle.
  - Blow-off is a band-passed "pssh" that falls in pitch.
  - Boost spools the turbo harder. The engine now receives the `boost` and `thrust` inputs, which v110 used to leave at 0: the Batmobile turbine is heard on boost and the Roadster's jets hiss.
  - Offline render, turbo layer only: spectral flatness 0.22 → 0.42, and the 3.9 kHz tone peak is gone.
- **The v109 look:**
  - The golden-hour palette is the default (`?time=day` brings back the clear day). Lilac sky over peach haze, a warm low sun, a lit violet road instead of near-black, softer purple shadows, and sunset water.
  - v109's vignette and film grain sit over the 3D view.
  - The page theme follows v109: Barlow / Barlow Condensed, navy panels and sunset pink.
  - The v109 driving HUD (`dist/hud109.mjs`): big italic speed, gear box and skewed rev bar; the OVERBOOST / THRUST meter with its status line.
- **Ninja H2 like v109** (`bikeSteer` in the physics, `dist/ninja-cockpit109.mjs`):
  - It steers with the cars' steering: big bar angles at parking speed, small ones at speed. At low speed the front wheel turns it.
  - The lean is v109's: half the cornering angle, small corrections stay upright, capped at 24°, on a critically damped spring. It fades in between about 10 and 45 km/h. The old model leaned up to about 55°.
  - First person is v109's rider view, ported as a 2D overlay drawn over the road: smoked double-bubble screen, tach and LCD, green fork caps, clip-on bars, gloves, painted tank, mirrors. The 3D bike is hidden under it.
- **Tests:**
  - `jets-test.mjs` adds 4 boost checks (20 OK).
  - `bike-test.mjs` was rewritten for v109's lean: walking pace 0°, 16 km/h about 1°, at most 24.1° at any speed (10 OK).
  - test-grove, drive-test, wall-test and ragdoll-test still pass.

## v110.38: the v109 UI, weather / time of day, a visible sunset, lane-keeping traffic, one bike tyre mark (Claude)

- **v109 UI on both PlayCanvas pages.** `playcanvas.html` and `grove.html` are rebuilt around v109's page (`style.css`, Miami theme), plus `dist/playcanvas-v109.css` for the 3D-only pieces.
  - Top bar: brand, DRIVE / HOW TO PLAY / the other world, Miami clock.
  - The framed game view with v109's route badge, weather readout, vignette and grain.
  - The "CHASE THE HORIZON." hero with the start button.
  - v109's bottom HUD: speed, gear, rev bar, key hints and the OVERBOOST / THRUST meter.
  - The menu strip: GARAGE, TUNING, TRAFFIC, SETTINGS, AUDIO / VIDEO.
  - v109's help modal and footer.
  - Every element the games use keeps its id. `dist/ui109.mjs` runs the tabs, help, clock and weather.
  - Touch stick and pedals sit inside the frame while driving. Fullscreen shows only the game frame.
- **Weather / time of day** (SETTINGS → WEATHER / TIME). This is v109's list, shared with the legacy game through `tokyo-slipstream-weather`: Sunset (default), Clear night, Clear day, Rain, Storm, Dense fog, Snow.
  - It changes live, without a reload. The sky and bay shaders take the palette as uniforms, and the sun, ambient light, fog, road tint and cameras are registered and updated (`setWeather` in `playcanvas-atmosphere.mjs`).
  - Night has stars and a moon. Rain and storm streaks lean with speed, the storm adds lightning, and snow streams towards you (`dist/weatherfx.mjs`).
  - Grip follows v109: rain ×0.78, storm ×0.64, fog ×0.88, snow ×0.5, on both cornering and braking (`weatherFlags`).
  - `?time=day` still opens on Clear day.
- **A visible sunset.**
  - The sunset sun sits about 3.5° up, ahead and to the right over the bay on the Bayshore run.
  - It has a large disc drawn after the horizon haze, a warm glow band along the skyline, and a glitter path on the water.
  - The shading light keeps the sun's direction but sits about 22° up, so shadows stay short.
- **Traffic keeps to its lanes** (Grove district, `grove-traffic.mjs` `lanesOf`).
  - One-way streets 6.5 m and wider have two lanes either side of the dashed line. Before, cars drove on the line.
  - Two-way streets 12.8 m and wider have two lanes each way, with a new dashed divider painted between them. Before, cars sat on the line between them.
  - Each car keeps its lane from street to street, eases across at junctions, and follows only the car ahead in its own lane.
  - New check in `test-grove.mjs`: 2,827 of 2,827 mid-street samples sit on a lane centre (±0.3 m).
- **Bikes leave one tyre mark,** from the rear tyre on the centreline and narrower. Cars still leave two.
- **Minimap** now sits clear of the OVERBOOST meter, inside the frame above it.

## v110.39: Coconut Grove sandbox, phase 1 part 1: suspension, ground relief, steering, drivetrains (Claude)

**Baseline** (commit `1c337b5`, before these changes). Grove, Rennsport, Heavy traffic; headless Chromium with the software renderer (SwiftShader), so the CPU times count and the wall times do not.

| Phase | CPU ms avg | CPU ms p95 | Draw calls |
|---|---|---|---|
| Straight from the garage | 21.6 | 34.7 | 1082 |
| Full-lock tight turn | 131.8 | 36.4 | 925 |
| Cockpit pan | 201.8 | 39.9 | 1886 |

The averages above p95 come from one-off spikes, such as shader compiles on a view change. The cockpit doubles the draw calls because of the mirrors. The car ended stopped against something after the tight turn (2 contacts). Script: `scratchpad/sbx/baseline.py` (CPU per frame via `app.on('frameend')`).

- **Independent-wheel suspension** (`dist/vehicle-suspension.mjs`, both pages):
  - The sprung body (heave, pitch, roll) sits on four spring-damper corners. They have ride height, bump and droop travel, a progressive bump stop, an anti-roll bar, and wheels that leave the ground.
  - The tyre is modelled as a 0.33 m round profile with some compliance, so it climbs a kerb over about 0.25 m instead of launching.
  - Weight transfer comes from mass, centre of gravity, wheelbase and track: braking dives, acceleration squats, cornering rolls outward.
  - Classes: track, sport, road, muscle, SUV, truck, heavy, bike. Measured roll at 0.8 g: SUV 7.0°, road car 4.0°, Rennsport class 0.8°.
  - Jet landings compress, and a stiff car reaches its bump stop. Contacts jolt the body.
  - Wheels that are light or in the air cost grip (`state.suspGrip`).
  - Wheels animate their travel.
- **Ground relief** (`dist/grove-relief.mjs`):
  - The main streets (tertiary and up) get raised 0.13 m sidewalks, 1.9 m wide, with a bevelled kerb face. They are drawn from exactly the runs the suspension reads (869 runs, 16 km).
  - Curb cuts with 0.6 m ramps at every junction, driveway, access lane, turning circle and I-95 connection. All 1,012 street ends are flush.
  - Residential streets keep flush edges, as in the real Grove; parked cars sit half on the verge there.
  - Pedestrians walk on the slabs.
- **Steering:**
  - Full lock at parking speed: about 0.6 rad on cars, less on the Raptor, G63 and Batmobile.
  - Above about 30 km/h the v109 curve is unchanged, so high speed stays controllable.
  - The return to centre is slow when parking and at full rate above about 28 km/h.
- **Drivetrains:** rear drive holds a drift on the throttle. All-wheel drive (911 Turbo S, GT-R, Chiron, Revuelto, RS Q8, G63, Raptor, Roadster) holds it about half as well. Front drive (Civic) cannot, and pushes wide under power.
- **Tests:**
  - New: `tools/grove/suspension-test.mjs` (11), `tools/grove/relief-test.mjs` (4).
  - All existing tests pass. The bike test's walking-pace lock is now 38°.

## v110.40: sandbox phase 1 part 2: collision overlay, hitbox audit, tunnelling, wall slides (Claude)

- **Collision overlay** (`dist/collision-overlay.mjs`). Turn it on with the dev menu's "Hitboxes" or `grove.html?hitboxes`. It draws every collider around the car through the scene:
  - red: solid raster borders as 1.2 m walls (buildings, walls and barriers, water, trees, the map edge);
  - orange: prop colliders at their real radius and height;
  - green: the player's physics box at sill and roof height;
  - yellow: traffic and parked-car boxes;
  - cyan: each wheel's contact and travel (red when the wheel is unloaded);
  - white: raised kerb edges.
- **Collider inventory (Grove):**

  | Source | Colliders | Status |
  |---|---|---|
  | Drive raster, 1 m cells | buildings, I-95 walls / divider / closures, dirt-loop fences, parked jets (fuselage and engines), water, map edge, tree trunks | fitted. Trunk cells are 1 m against a ~0.4 m trunk, so the car can stop up to ~0.3 m short of the visible trunk (conservative) |
  | Prop colliders (new, `dist/grove-colliders.mjs`) | road and ramp sign posts, the I-95 north gantry and dirt-loop gantry legs, south-closure bollards, traffic-signal poles (141 props) | registered where they are drawn, at least 0.25 m radius so the 0.4 m outline sampling and 0.25 m sweep cannot miss them |
  | Vehicle boxes | player (half width = model bounds, length = bounds), traffic, parked | box = model bounds. Mirrors are included in the width, so it is slightly generous |
  | Flight | `grove-flight.mjs` height map: roofs, trees, walls, airport, jets | unchanged (jets-test) |

  Not yet colliders: streetlights, bus shelters and benches, the dirt loop's tyre stacks, dock posts. These are small, mostly off the carriageway, and next in line.
- **Tunnelling and contact, with the real physics** (`tools/grove/collision-test.mjs`, 11 checks):
  - 134 m/s (420 km/h plus boost) into the I-95 wall at 90°, 30° and 8°, at 60 and 10 fps: 80 runs, never through or inside.
  - Head on into 11 towers at 60 and 10 fps.
  - Sign posts and signal poles at 60 m/s, struck centre and corner.
  - Reversing into a wall.
  - Head on with traffic at 45 + 28 m/s, at 60 and 10 fps.
  - Spawn and recovery points clear.
- **Wall slides fixed (snagging).**
  - Problem: a glancing 4° brush at 100 m/s used to stop the car dead or spin it. The contact could only slide along world x or z, and its "normal" pointed along the heading. On a diagonal raster wall both failed, and the speed was cut every step.
  - Fix: the wall's normal is now the solidity gradient at the exact pose where the sweep met it. Only the velocity into the wall is removed. The slide may push 2–25 cm off the wall's raster stair-steps, and a glancing contact turns the car parallel to the wall. Scraping friction scales with the impact angle.
  - Result: the 4° brush at 100 m/s keeps 356 km/h and runs on along the wall. Square hits still stop.

## v110.41: sandbox phase 1 part 3: local damage, detachable panels, exposed structure, breakdown, wrecks, recovery (Claude)

The old "squish" (one dent field over the whole body) is replaced by local panel damage.
- **Panels** (`dist/vehicle-panels.mjs`): each car's painted shell is cut into ten panels.
  - The panels: front and rear bumper, hood, rear lid, four fenders, two doors. The shell keeps the roof, pillars, sills and glass.
  - The split is measured from the car itself: axles, wheel radius, beltline (the windscreen base), rear glass, half width.
  - All 19 garage cars get all ten panels in the right places (`damage-test.mjs`).
  - Note: the model's faces are in its own frame (+x = right). The rig mirrors x, and the panels are classified in the rig frame.
- **Damage states:** each hit lands on the panel nearest the impact, with neighbours within 0.9 m getting a share, scaled by impulse against that panel's strength.
  - The states run scraped, then dented (a local dent on that panel only), then loose (it sags on its hinge and rattles with speed), then torn off.
  - A parking scrape under 2.5 kN s only scrapes the paint.
- **Debris** (`dist/vehicle-damage-rig.mjs`):
  - A torn-off panel becomes a rigid body. It keeps the car's momentum plus a kick, tumbles, bounces, slides, is stopped by walls and settles.
  - It has thickness: a 22 mm inner skin in e-coat grey, plus a rim along its open edges.
  - At most ten pieces are active; the oldest settled ones are hidden.
  - The car's own collision box is unchanged; the exposed structure stays solid.
- **What a panel uncovers** is built the first time that panel comes off, per car layout:
  - **Under the hood:** front-engine cars get an engine bay (inner fenders, firewall, block, cam covers — V8 pairs, red on the Hellcat — intake, air box, battery, coolant tank, strut towers, radiator). The 911 / Rennsport, the mid-engined cars and the Roadster get a front trunk.
  - **Under the rear lid:** a flat-six with its fan shroud on the 911s, a V8 / V12 on the mid-engined cars, a boot otherwise.
  - **Behind the bumpers:** beams, crash cans, radiator and intercooler cores; exhausts at the rear except on the EV.
  - **Behind the fenders:** wheel liners, struts and arms.
  - **Behind a door:** a closed cabin (floor, dash, bulkheads, headliner, seats, wheel). The opposite door's inside shows only while that door is still on.
- **Mechanicals:**
  - Engine health falls with hits near the engine: full at its end of the car, a third at the doors, little from the far end. EVs take 45% from anywhere.
  - Hits also wear the drivetrain and the nearest suspension corner. A worn corner costs grip and pulls the steering towards that side.
  - The physics reads `state.enginePower`, `state.damageGrip` and `state.alignment`.
  - A dead engine stalls the car: it coasts and brakes normally, and boost is off.
- **Breakdown → fire → catastrophic wreck:**
  - A failing engine smokes.
  - A dead engine hit hard again (over 26 kN s) catches fire, with flames over the engine.
  - A fire left 14 s, or a further very heavy hit (over 62 kN s), explodes the car: a fireball, every remaining panel thrown off, the body charred, the car disabled.
  - One huge hit on a healthy car does not explode it.
- **Feedback:**
  - Banners for torn-off panels, loose panels, engine dead, fire and destroyed.
  - A damage card (`#damageHud`): status, engine %, suspension %, panels off. Amber when the engine is weak, red for dead, fire or destroyed.
- **Recovery and repair:**
  - **R** recovers the car upright on the nearest clear road within ~40 m (garage exit if none), repaired.
  - Entering the garage (drive in, or G) repairs it: panels back on their hinges, dents out, debris cleared, materials restored, structure hidden, engine and suspension restored.
  - Repeated crash, repair, crash cycles leave no stale parts (`debrisRoots` 0 after repair in the browser test).
- **Both pages:**
  - The Bayshore run uses the same rig (its R resets as before).
  - Bikes keep their old dent.
  - Traffic cars do not use panel damage yet (see Unresolved).
- **Tests:** `tools/grove/damage-test.mjs` (11) covers the roster split, scrape, front and side locality, escalation, front versus rear engine, stall, fire and explosion, the one-huge-hit rule, suspension pull and debris.

## v110.42: sandbox phase 1 part 4: drive-in garage, your bay, customization, saves (Claude)

The garage is now driven, not just teleported into.
- **The street door** (`dist/playcanvas-grove.mjs`, `garageDoor`):
  - A roll-up door in the Grove at Grand Bay portal: slats and a bottom rail, hung from the head box.
  - It rolls up as a car comes at it (within 20 m, facing it, under 80 km/h) and rolls down again behind.
  - Drive through it slowly (under ~32 km/h, door at least 60% open) to enter.
  - The banner says "Drive in slowly through the door · or press G".
- **Ramp tunnel and room** (`buildShowroom` in `dist/playcanvas-grove-drive.mjs`):
  - You arrive at the top of the ramp tunnel, with walls, ceiling, a lit strip and a centre line, and drive down into P1 yourself.
  - The room is solid (`showroom.solidAt`, used as the physics surface while in the garage): walls, the six round columns and the residents' parked cars.
  - The tunnel is 6.7 m wide; the ceiling beams are at 3.05 m.
- **Your bay:**
  - The turntable in the gold-outlined bay, with a stop line on its far side.
  - Stop on it (within 1.4 m of the centre, under ~4 km/h): the car eases onto the centre, the camera switches to the showroom orbit, and the bay panel opens.
  - **Drive out**: the turntable turns the car to face the ramp, then you drive up the tunnel. The leading end of the car reaching the daylight puts you on the service drive outside the door, at your speed (capped at 6 m/s).
  - **Skip to the street** (hero link, or Enter anywhere in the garage) is the old instant exit.
  - **G / Garage** from anywhere still puts you straight in the open bay, parked and repaired. From inside the room while driving, it parks you.
- **Bay panel** (`#bayPanel`, right side; a bottom sheet on phones): car, paint (8 presets plus any custom colour), wheels, trim, four upgrades, live stats (power, top speed, grip, braking), a damage line with **Repair**, and a summary of the car's mods.
  - Every click rebuilds or retunes the car on the turntable at once (the 3D preview) and saves it. No reload.
  - Repairing is now a button in the bay. Driving in keeps your damage until you press it; G still repairs.
- **Customization** (`dist/garage-tune.mjs`, saved per car in `localStorage['slipstream-grove-mods']`):
  - **Wheels:** stock, gloss black, chrome, gold, bronze, white (spoke, face, lip and barrel colours); also on the Ninja.
  - **Trim:**
    - stock (black);
    - chrome (window line and mirror caps, metal);
    - body colour (mirror caps and wing in the paint);
    - gold accents.
    - Grilles and intakes stay black.
    - Built through a new `recolor` hook in `partsToGeometry`, applied to the shell, the panels and the cockpit shell alike.
  - **Engine** (Stock, Stage 1–3): power ×1.10 / 1.20 / 1.32, top ×1.03 / 1.06 / 1.09. The drag multiplier is re-solved so drive equals resistance at the new top speed.
  - **Brakes** (Stock / Sport / Race): ×1.12 / 1.25. Race brakes get yellow calipers.
  - **Tyres** (Street / Sport / Semi-slick): grip ×1.05 / 1.10.
  - **Suspension** (Stock / Sport / Track):
    - springs ×1.22 / ×1.45 and anti-roll bars ×1.35 / ×1.7 on the car's chassis class (`rig.suspTune` → `makeSuspension` overrides);
    - more damping;
    - the body 18 / 34 mm lower;
    - grip ×1.02 / ×1.04.
  - The Rennsport, which has no stats record of its own, gets the same upgrades on its built-in tune.
  - The car choice (`slipstream-playcanvas-car`) and each car's mods survive a refresh. Switching cars loads that car's own mods.
- **Tests:**
  - `tools/grove/garage-test.mjs` (9): stock untouched, Stage 3 power/top/drag balance, brakes/tyres/suspension, the Rennsport, suspension overrides, per-car saves with junk and broken JSON, trim locality, door/tunnel/ceiling clearance for all 20 cars, and caliper/rim finishes.
  - The browser test drives the full loop: customize in the bay, Drive out (turntable), drive up the ramp to the street, line up on the door, door opens, roll in, drive down, stop on the turntable, park, reload. It then checks the same car, mods and tuned performance.
- `highway-divider-test.py` and `ragdoll-stress.py` now click `#skipOut` (the instant exit) instead of `#start`.

## v110.43: elevation, tree trunks, split grip, wheelies, traffic round wrecks and traffic damage (Claude)

- **Elevation** (`dist/grove-terrain.mjs`): the Grove is no longer flat.
  - The height comes from the distance to the sea (bay water, canals, docks), smoothed. The Miami Rock Ridge rises 13 m inland over ~380 m, with rolling swells of ±4 m that fade toward the shore.
  - Roads run from sea level to about 17 m; road grades go up to 7.7% (90% of road under 5.6%).
  - Water and docks stay at sea level (0 of 110,779 samples off).
  - Every static mesh is lifted by the height at its own (x, z) when the world is built: ground, roads, kerbs, buildings, landmarks, signs, signals, the garage portal and door, beacons, and trees (instanced).
  - Long triangles are split to 8 m first, so surfaces stay within ~2.5 cm of the curve and layers don't cross.
  - Cars, traffic, parked cars, shadows, pedestrians, ragdolls, debris, tyre marks, smoke, the hitbox overlay and the camera all sit on the ground. Cars and their shadows tilt with the slope (pitch along the heading, roll across it).
  - The physics feels the grade: `state.grade`, gravity along the heading. Coasting uphill slows the car, downhill speeds it up; full throttle up 5% is slower; a car with no brakes holds on grades under ~5% and rolls back on steeper ones.
  - The garage room and the endless I-95 stay flat.
  - Build time is unchanged (~11.7 s on the software renderer).
- **Tree trunks**: palms and shade trees are round colliders fitted to the drawn trunk (0.25 / 0.32 m) instead of a whole 1 m raster cell. Their cell is now a drivable "tree base", and the car stops at the bark. The dirt-loop tyre stacks are solid too.
- **Per-wheel grip** (`playcanvas-physics.mjs`): the surface under each wheel is kept per axle and per side.
  - A front axle on grass understeers; a rear axle on grass slides.
  - Two wheels on grass drag the car toward the grass.
  - Braking with one side on low grip pulls toward the grippy side.
- **Ninja H2 wheelies and stoppies**:
  - Full throttle under ~108 km/h lifts the front, up to about 30°, with the wheelie control cutting power past ~26°.
  - Hard braking over ~29 km/h lifts the rear, up to ~16°.
  - A lifted front wheel doesn't steer.
  - The bike pitches about the tyre that stays down.
- **Traffic round wrecks** (`grove-traffic.mjs`):
  - A car blocked by a wreck (or a stopped player car) waits ~2.5 s, then takes a line beside it with room for both. It doesn't cross into the oncoming lane while anyone is coming within 60 m.
  - It creeps round at walking pace, turns its nose into the lane change, and merges back once past.
  - Everyone slows to ~20 km/h passing a wreck.
- **Traffic damage**: player-to-traffic hits over 1.5 kN s, and traffic-to-traffic hits over 2.5 kN s, dent the car where it was hit.
  - Traffic bodies are shared per style, so the first hit gives that car its own copy of its mesh; it is put back when the car is recycled.
  - Badly hurt cars smoke from the engine.
  - Health 0 makes a wreck: it stops, flashes its hazards and stays until you are 150 m away.
- **Tests:**
  - `terrain-test.mjs` (7);
  - `handling-test.mjs` (6);
  - `traffic-wreck-test.mjs` (3);
  - `collision-test.mjs` +1 (tree trunks).

## v110.44: street furniture and night lighting, sounds, vehicle audit, Phase 2 on foot (Claude)

### Grove street level (L1)
- **Streetlights** on every main street (tertiary and up):
  - 450 of them, staggered on both sidewalks about every 34 m, clear of junctions and driveways;
  - pole, arm and lamp head, each solid (prop collider);
  - the lamp lenses glow at night, half-lit at dusk and in rain, fog, storm and snow;
  - soft warm pools of light on the road once it is properly dark.
- **Bus shelters** on South Bayshore Drive and Main Highway, about every 220 m: roof, glass back, a lit ad panel and a bench; solid.
- **Zebra crossings** on every approach to the 42 signalled junctions, between the stop line and the junction mouth.
- Everything follows the hills.

### Sounds
A clang when a panel tears off, the explosion boom (once), a thump when the springs bottom (kerbs, landings), the garage door rumble, and the police siren. See `docs/VEHICLE-AUDIT.md`.

### Vehicle audit
`docs/VEHICLE-AUDIT.md` covers proportions against the real cars, meshes, cockpits (steering wheel direction verified, look and zoom, touch release), and sounds.

### Phase 2: on foot (`grove-onfoot.mjs`, `grove-police.mjs`, `grove-phase2.mjs`)
- **Enter** (touch: Out / In):
  - gets you out once the car is nearly stopped (driver's side, or the other side if that one is blocked);
  - the car stays, parked and solid; Enter beside it gets you back in.
- **Taking cars:** at any parked car or stopped traffic car, Enter takes it. That's a crime, so a wanted star.
  - It drives with the same physics, with its own stats by type (sports, SUV, truck, kei and so on). There is no cockpit interior; the cockpit camera sits in the driver's seat.
  - Your garage car stays where you left it, and G takes you back to the garage in it.
- **Walking:**
  - W/S/A/D (or the stick) relative to the camera; Shift (or a full stick) runs at 6.2 m/s; Space jumps;
  - the right mouse button or a drag looks round; the camera stays out of walls;
  - you walk on the hills and kerbs, are blocked by buildings, water, posts, trees and cars, and get knocked aside by traffic.
- **Police:**
  - Stars (up to 3) for taking a car, hitting a pedestrian, wrecking a car, ramming a police car.
  - Each star calls in more units (1, 2, 4), black-and-white sedans with flashing red/blue bars and a siren. They are in the collision list, so they ram and you can ram them.
  - **BUSTED:** a unit within 7 m while you are stopped or on foot, for 3 s. You're put back in the garage in your own car, and the wanted level clears.
  - **Losing them:** no unit within 160 m for 14 s drops a star.
  - Units show on both maps.
- **Pedestrians:** they run away along their path from explosions, wrecks, someone being hit, and police chases.
- **Map** (Tab or the Map button):
  - the whole district with landmark names and doors;
  - click to set a waypoint (click it again to clear);
  - the route along the streets (shortest, one-way streets respected) is drawn on both maps, a pink beam marks the spot, and it clears on arrival.
- **Buildings:** CocoWalk, Monty's Raw Bar and Miami City Hall have a lit door. Enter at it takes you into a café interior (off the map, with its own lights); Enter at the way out returns you to the door.
- **Context prompts** say what Enter would do there.
- Traffic, parked cars and pedestrians fill in around you on foot as well as driving.
- **Tests:**
  - `onfoot-test.mjs` (8): walk and run speeds, walls, cars, a jump, the hills, a waypoint route, busted, losing them.
  - The browser run covers: out of the car, walk, run, back in, take a parked car, the police come, the map with a waypoint and route, busted to the garage in your own car, into CocoWalk and back out. No page errors.

## v110.45: finishing pass: draw calls, panel split fix, more shelters, three interiors, Ninja crashes, shader warm-up (Claude)

- **Draw calls:** an undamaged car draws its ten panels as one merged body (`vehicle-damage-rig.mjs`). The first hit that marks a panel splits it back into the hinged panels, and a repair merges them again.
- **Frame times** on the fixed route (Heavy traffic, software renderer; CPU ms is the meaningful number):

  | Phase | Baseline (1c337b5) | v110.41 | v110.45 |
  |---|---|---|---|
  | Straight | 21.6 ms · 1082 draws | 21.9 ms · 1307 draws | 19.4 ms · 1179 draws |
  | Tight turn | 131.8 ms · 925 draws | 96.7 ms · 1187 draws | 20.4 ms · 941 draws |
  | Cockpit pan | 201.8 ms · 1886 draws | 146.3 ms · 2143 draws | 1842 draws (one-off compile, below) |

  The extra draws since the baseline are now mostly the streetlights, shelters, crossings and doors.
- **First cockpit switch:** about 12 s on the software renderer (shader compile for the cabin and the mirror feeds; much shorter on a real GPU). Switching again costs 9–141 ms. The cockpit is now drawn for one frame right after you first drive out, under the fade, so the compile no longer lands mid-drive.
- **Panel split** (`vehicle-panels.mjs`):
  - Each door now takes its whole window frame up to the roof rail, so no frame slivers are left hanging when it comes off.
  - The windscreen and rear pillars above the beltline stay on the body instead of flying off with a fender.
  - The 19-car split test still finds all ten panels in place.
- **Bus shelters:** each spot tries several setbacks either side of the road.
- **Interiors:** each enterable building has its own room.
  - CocoWalk: a shop with shelves, clothes racks and a till.
  - Monty's Raw Bar: blue walls, a long bar with stools, booths, a neon fish and nets.
  - Miami City Hall: a marble lobby with columns, a reception desk, flags and benches.
  - Furniture is solid.
- **Ninja crashes:**
  - A hit over 12 kN s throws the rider off as a ragdoll, and the bike slides to a stop and lies on its side.
  - Once the body settles you're on foot where it landed.
  - Enter at the bike stands it up and rides on; G and busted also stand it up.
- **Phones on foot:** the touch stick and buttons now stay on screen on foot. Before, they were tied to the HUD's driving state and disappeared when you got out. The pedals read Walk, Run, Jump and Out / In, and Brake and Boost are hidden.
- **Verified in the browser (no page errors):**
  - the light pools fade softly and only come on when it is dark;
  - a taken parked car's space stays empty;
  - the wanted stars sit clear of Pause;
  - 11 bus shelters (up from 3);
  - the merged body splits on damage and merges again after repair;
  - a door torn off leaves a clean opening onto the cabin;
  - all three interiors, in and out;
  - Ninja thrown off, then back on;
  - phone: Out / In, walking with the stick.
- **Fixed during this pass:** the panel merge first crashed the page on load (vertex arrays too big to spread). It was caught by the boot check before any push.

## v110.46: realistic people; every vehicle cross-referenced with the real car (Claude)

### People (`dist/grove-people.mjs`)
- **One human builder** for the pedestrians, you on foot, and the clothes of struck pedestrians (the ragdolls).
- **Proportions:** an adult of the look's height (1.56–1.95 m): hip joint at 0.52 H, shoulders at 0.81 H, head 0.13 H.
- **Body:** a lofted torso (women and men shaped differently: hips, waist, chest, shoulders), tapered limbs, knees and elbows, hands with thumbs, shoes with soles, a neck.
- **Face:** skull, jaw, nose, ears, eyes, brows.
- **Hair:** short, buzz, curly, long, bun, cap, bald.
- **Clothes:**
  - tops: tees with short sleeves, long-sleeved shirts, tank tops, dresses;
  - bottoms: jeans, chinos, shorts, skirts (bare legs where they should be).
- **Variety:** six skin tones, seven hair colours, builds 0.9–1.15, a mixed crowd (in the test 40 pedestrians: 22 women, 18 men, every style).
- **Walk and run cycle:**
  - the thighs swing and the knees bend on the forward swing;
  - the arms swing against the legs with bent elbows (more when running);
  - the body leans in and bobs, and the hips drop as the legs open, so the planted foot stays down;
  - in a jump the legs tuck.
  - The stride follows the ground speed (about 1.4 m walking, 2.7 m running).
- **Pedestrians within ~55 m of the camera** are articulated (10 meshes). Beyond that, each is one merged mesh in a mid-stride pose.
- Fixed in passing: pedestrians now turn to face the way they walk (that call had ended up inside a comment).
- **Tests:** `people-test.mjs` (6): heights and feet down, adult proportions, a varied crowd, knees and elbows bend the right way with the arms against the legs, running vs walking, a person under 2,500 triangles.

### Vehicles cross-referenced with the real cars (`dist/vehicle-real.mjs`, `docs/VEHICLE-AUDIT.md`)
- **Manufacturer figures** (length, width without mirrors, height, wheelbase, wheel sizes) for all 17 road cars and the Ninja.
- **Before:**
  - most bodies were 2–7% short (the overhangs) and 1–3% wide;
  - the Zonda was 10% too tall and the MX-5 12% too low;
  - the Roadster was 10% too long.
- **Scaling:** width and height scale the whole body; the length is made up in the overhangs only, so the wheelbase (already true on these models) and the round wheel arches are unchanged.
- **After:** every car is within 1.5% on length, width and height (within 0.5% in practice).
- **Wheelbases:** within 2%, except the Roadster at +5% (Tesla's figures are not final).
- **Tyre diameters** match the real fitments.
- Cockpits, panel splits, hitboxes, wheel positions and suspension follow automatically, since all are measured from the model. Garage-model traffic is scaled the same way.
- **Not scaled:** the Rennsport (tuned constants), the Ninja (rider fit; already within 1%), the Batmobile (film car).
- **Tests:** `real-test.mjs` (6).

## v110.47: The Grove / Slipstream rename, fullscreen, police that escalate, bail out, melee, ragdolls, sturdier panels, opening doors (Claude)

### Name and clutter
- **Name:** the game is **Slipstream** (no place in the name); the city is **The Grove**. Header, titles, footers, music artist, banners and map use them.
- **Removed (nothing like it exists in real life, or it was branding):**
  - the floating landmark names, the place beacons and their labels (`playcanvas-grove.mjs`: `billboards` and `beacons` are empty);
  - the waypoint light column (the route is on the map and minimap);
  - the place-name pop-ups when driving past places, the panel-damage banners ("Panels torn off"), "Car taken", "Waypoint set" and the "coming soon" exits;
  - the header clock, nav numbers, hero headline and tagline, the menu-bar best box and the footer slogans.
- **Signs kept are real-world ones, with real text:**
  - the I-95 gantry: I-95 NORTH / Fort Lauderdale, ROAD CLOSED / 1/4 mile, US-1 SOUTH;
  - closures, ramp and airport signs, the garage door GARAGE / Residents only, the P1 sign;
  - the Regatta Park start arch.

### Fullscreen and the quick buttons (`dist/fullscreen.mjs`)
- The **game frame** goes fullscreen (before, it was the whole page, so the game stayed at its in-page size), with the WebKit API as a fallback.
- Where element fullscreen does not exist (iPhone Safari), the frame is stretched over the viewport instead (`.pseudo-fs`; Esc or the button leaves).
- **Top-right quick buttons:** fullscreen, garage (G) and sound (🔊/🔇), on both pages; the Bayshore page has no garage button.

### Endless I-95 is its own mode
- It is no longer a road out of The Grove (that was a way to shake the police).
- **ENDLESS I-95** in the garage starts a run; taking the exit, or G, ends it back in the garage.
- The I-95 north end in The Grove is closed by its barricade.

### Police (`dist/grove-police.mjs`)
- **0–5 stars.** Units per level: 1, 2, 3, 5, 6.
- **Dispatch delay:** 9 s at one star, down to 1.5 s at five. Units come from 180–300 m away.
- **Before the first sighting:** units head for where you were reported (witnesses).
- **You can't outrun them:**
  - from three stars a unit matches your speed, plus 8–20 m/s to catch up when behind;
  - a unit left more than 260 m behind is sent round to cut you off ahead.
- **The heat builds:** every 35 s in their sight adds a star.
- **Losing them means getting out of sight:**
  - sight is 110–170 m, with nothing solid in between;
  - unseen, they search where you were last seen;
  - staying unseen 8 / 14 / 22 / 32 / 45 s drops a star.
- **Siren:** a continuous electronic siren through a horn (square wave, horn resonance, the highs cut with distance). Far off it is a slow wail of about 4 s; within 70 m, the fast yelp. Two cars sound out of step. It is silent once they leave (`playcanvas-audio.mjs` `siren()`).
- **Tests:** `onfoot-test.mjs`:
  - the dispatch delay, then busted;
  - three stars at 180 km/h in the open for 120 s: never lost, up to five stars;
  - out of sight behind walls: the stars drop one by one, then escaped.

### Getting out whenever you like
- **Enter at any speed.** Slow: you step out (the door opens and shuts).
- **Fast:** you bail out of the driver's door as a ragdoll and the empty car rolls on, under physics, until it stops or hits something. You get up where you land (`bailOut()` in the drive file).
- **The bike:** the same as being thrown off.

### Melee (`grove-phase2.mjs`, `punchWalker` in the drive file, `grove-people.mjs` pose `punch`)
- **Controls:** B, V or a mouse click on foot; the Punch button on touch (the Boost pedal relabelled).
- **The punch:** a jab, left and right in turn. The fists come up in a guard, the striking arm drives out and back, and the shoulders turn into it.
- **Who it hits:** whoever is within 1.5 m in front.
- **Effect:**
  - the first punch staggers them back;
  - the second (or a running punch) knocks them down: a ragdoll toppled by `shove()`, upper body pushed, feet planted;
  - they lie still a couple of seconds, get up where they fell and run; the crowd nearby flees.
- **Assault** is a crime (a star, once per victim).
- **Bumped slowly by a car** (under 25 km/h), people also get up again.

### Realistic ragdolls (`dist/grove-ragdoll.mjs`)
- **The strike:** a wrap / forward projection.
  - The bumper carries the legs at the car's speed, and the upper body (86%) folds onto the bonnet.
  - The vertical throw is a 5–8° launch, capped at 2.2 m/s + 4.5% of v.
  - Before, the lift was 30–40% of the car's speed: 20 m into the air at 250 km/h.
- **Peak heights now:**

  | Speed | Peak height | Thrown |
  |---|---|---|
  | 50 km/h | 1.7 m | 10 m |
  | 120 km/h | 2.0 m | 33 m |
  | 250 km/h | 2.8 m | 82 m |

- **Gravity** stays 9.81 m/s².
- **Air drag** is quadratic (a 75 kg body of about 0.7 m²).
- **Ground friction** is Coulomb (μ 0.7: about 7 m/s² of braking while it scrapes), instead of halving the speed every substep. So the body slides and tumbles to a stop rather than stopping dead.
- **Walls:** a final pass after the bones keeps every point out of walls.

### Sturdier panels (`dist/vehicle-panels.mjs`)
- **Strength is about 2.6× higher** (bumpers 78 kN s, doors 82 kN s).
- **What it takes now:**
  - a 50 km/h wall hit (about 21 kN s) marks the bumper and it stays on;
  - an 80 km/h hit dents it;
  - it takes about three 80 km/h hits to tear it off.
- **Tests:** `damage-test.mjs` was updated to match.

### Doors (`dist/vehicle-damage-rig.mjs`)
- **`rig.openDoor('L' | 'R', hold)`:** the door swings out about 63° on its front hinge (eased), then shuts after `hold` seconds.
- **While a door is open:**
  - the merged body is split;
  - the cabin (seats, dash, floor) shows through the opening;
  - an undamaged car merges again once both doors are shut.
- **When it is used:** getting out (the side you get out on), getting back in, and taking a parked or stopped car (the side you stand at).
- **Doors still tear off** in crashes, as before (just much later now).

### Car selector
- The native drop-down list was the browser's white list with light text (hard to read); selects are now dark (`color-scheme: dark`, dark option colours).
- Arrowing through the list built a car for every step; the pick now waits until the choice settles (220 ms).

### First-person windows
- **Cause:** in the cockpit the cabin swaps the exterior for the window-cut shell, which is already the whole car. Since the panel split (v110.41/45), the body panels (merged or split) were drawn on top of it as well, and their door trim and glass covered the side windows (blacked out from the driver's seat).
- **How it was found:** in the browser, hiding the panels' trim mesh in the cockpit cleared the windows.
- **Fix:** `rig.setCockpitGlass(on)` hides the attached panels while in the cockpit (torn-off ones stay as debris), on both pages.

### Mustang tail lights (`dist/vehicle-models.js`, `buildGT500`)
- **The problem:** the jagged red, white and black sawtooth round the outer ends of the GT500's tail lights. It was not the real-size stretch (affine there).
- **Cause:** decals that crossed the steep side walls of the recessed lamp band, where the fascia wraps round the corners. Decals are clipped to the body skin facing the mount axis, so over a wall they broke into shards.
  - The outer lamp segment ran past the band's floor onto its wall.
  - The black band itself was a decal laid over the recess, walls included.
- **Fix:**
  - the lamps and their dark surround are moved in to sit on the flat floor (three segments at 0.675 / 0.58 / 0.485 m from the centre);
  - the band is black body surface (as the lower valance already was), not a decal;
  - the rear cap's grid is snapped to the band's outline (`sculptFascias` option `snapRear`, as the front lamps and grille already were), so its edges and walls are straight instead of stair-stepped.
- **Verified** in the browser with a before / after close-up.
- **Siren:** silent outside The Grove (garage, I-95, interiors, paused).
- **Roadster jets fall under gravity** (`roadster-jets.mjs`). Lit, the lift jets still hold a 3 m/s climb (pushing at about 2.5 g to get there). Cut, the car falls freely at 9.81 m/s², where it used to sink at a constant 2.8 m/s; a hard landing thumps. `jets-test` was updated (7.1 m after 1 s from the 12 m ceiling).

## v110.48: Codex QA handoff (findings from v110.46, `62a3ac3`), retested on the v110.47 head and fixed (Claude)

The per-item report with statuses and screenshots is in `docs/QA-V110.46-RETEST.md`. Summary of the engine changes:

### Exact colliders for thin and edge solids
- **`grove-colliders.mjs` rewrite.**
  - **Shapes:**
    - circles (posts, trunks, columns);
    - segments with a half thickness (fence rails, sign panels, gantry crossbars, planters);
    - oriented boxes as their outline (City Hall's entrance blocks, US Sailing's boats on trailers).
  - **Height band:** each has `y0..h`, so a sign panel 5.75–7.45 m up stops a flying Roadster at that height, and cars pass underneath.
  - **`box()`:** tests the car's real rectangle against them exactly (Liang–Barsky clip for segments). It returns the contact normal (car → collider) and the touching point.
  - **No padding:** before, it was point tests against circles padded to 0.25 m.
- **Physics (`playcanvas-physics.mjs` `worldContact`):**
  - `blocked()` also asks `W.obstacle(x, z, h, B, L)`;
  - the slide uses the obstacle's own normal (posts no longer add the raster's axis-aligned gradient);
  - a post caught on a corner keeps its tangential motion instead of being cut to 20%;
  - an off-centre blow adds a yaw kick.
- **Registered where drawn, at the drawn radius** (several were registered thinner than drawn):
  - sign posts 0.10 m (was 0.06), Regatta gantry legs 0.16 m (was 0.10), I-95 gantry legs 0.22 m (was 0.14);
  - signal poles 0.11 m (was padded to 0.25), streetlights 0.17 m (the base plinth);
  - every sign panel (`sign()`), and the I-95 north gantry crossbar.
- **Regatta Park fence:** exact rails (0.07 m half thickness, 1.08 m tall, `addTrackColliders`, shared with the tests), not a 0.5 m raster stroke that missed 43% of the line.
- **On foot:** `stepPerson` tests a 0.30 m body circle against the same colliders (`env.circle`).
- **Endless I-95:** the overhead gantries (advance and gore) are solid at their height for a flying Roadster (`highwayObstacle`).

### Exact building and wall edges (`grove-raster.mjs` `codeAt` / `solidAt`)
- **The cells along every drawn building outline** (within 1.8 m) and **every jersey wall line** (within 1.6 m) remember those shapes, and there the true shape decides:
  - inside the footprint, or within 0.32 m of a wall line (its drawn 0.64 m base), is solid;
  - outside is the open surface next to it.
- **Overlapping bands:** a band cell also lists every building that covers it (two footprints close together).
- **Unchanged:** water, the map edge, airport buildings and the deep interiors stay the raster's.
- **Who uses it:** the drive, the Roadster's jets, on foot and the ragdolls; the tests use it too.
- **Cost:** about 0.3 s more raster build (247k edge cells) and about 0.3 µs per lookup.
- **Landmarks:**
  - The Grand Bay towers stand on their twisted floor plate, not the OSM footprint (`grove-landmark-shapes.mjs` `groundOutline`, shared with the drawing). About 230 m² of each tower used to be drivable and about 145 m² of empty footprint solid.
  - Landmark extras outside footprints are solid: porte-cochère, palapa and Grand Bay ground-storey columns, flagpoles, City Hall's entrance blocks, US Sailing's boats and hoist posts, Grand Bay's planters.

### RaptorTRAX
- **Each track unit** (its rollers and its belt, 8 belt phases) is split per corner and hangs on that corner's wheel mount. It follows that corner's suspension travel, and the front units steer.
- **Before:** the belts rode on the rolling body.

### Phones
- Landscape: the pedals are a two-column block bottom-right, the minimap sits under the quick buttons, and the speed readout sits right of the stick.
- Portrait: three-column pedals, Pause under the place name, and the on-foot prompt above the pedals.
- The Ninja's 2D first-person canvas now lives inside the game frame, under the HUD.

### Bayshore cockpit warm-up
- `playcanvas-drive.mjs` draws the cockpit for one frame early in the drive, as the Grove page has since v110.45.

### Tests
- **`thin-colliders-test.mjs` (14 checks):**
  - the fence replay and 488 fence approaches;
  - the entry opening;
  - on foot;
  - the sign (at height, underneath, above);
  - thin poles at 60 / 10 fps;
  - the tree head-on and as a corner scrape;
  - building edges (33k samples) and wall edges (3k samples);
  - Grand Bay;
  - the Shake-A-Leg replay.
- **`version-test.mjs`:** one release label everywhere.
- **`wall-test.mjs`:** measures the body against the drawn wall line (≥ 0.32 m).
- **`collision-test.mjs`:** the glancing-scrape start is moved 0.6 m closer (the wall's face moved out to its drawn base).

## v110.49: instant exit, E to interact, always-on mouse look, solid people, calmer suspension, walking physics (Claude)

### Getting out (`grove-phase2.mjs` `exitCar`)
- **No delay at any speed:** no ragdoll wait any more. At speed you jump out with part of the car's momentum (35%, capped at 6 m/s), and you have control at once.
- **The car you left rolls on by itself.** The page coasts it with no input, so your keys move you, never it.
- **The riderless bike** goes down and slides.
- **Doors** still swing open and shut.

### E to interact
- E gets you in and out, takes a car, and goes through doors (Enter still works too).
- **Exception:** up on the Roadster's jets, E still rolls it.
- **Prompts** read "E: get in" or "E: take this car"; the "(a crime)" text is gone.

### Mouse look without clicking (Grove page)
- Moving the mouse over the game turns the view. A click locks the pointer so you can keep turning; Esc gives the cursor back.
- **Driving:** the view eases back behind the car about 1.4 s after the mouse rests.
- **On foot:** the view stays where you put it, and you walk the way the camera faces. The camera's own follow stays off while you're using the mouse.
- Right-drag still works.

### People
- **Inside-out parts fixed:** the tube helper (limbs, neck) and the loft helper (torso, pelvis) used to wind half their faces inwards, depending on which way a part ran. So back-face culling showed the scene through the people.
- **Every face now faces outwards** (`outward()` checks each face against its outward direction).
- **Two-sided materials** (`personMaterial`): pedestrians, you, and the ragdolls. Open edges never show through either.

### Suspension (`vehicle-suspension.mjs`)
- **Damping:** close to critical (0.7–0.85), where it used to be 0.35–0.62 (visibly rocking).
- **Springs and anti-roll bars:** firmer.
- **Roll in a 0.8 g turn:** road car 2.1°, SUV 3.7°, track car 0.55°. A 6 cm step settles in well under a second with no ringing.
- **Tests:** `suspension-test` passes unchanged. `relief-test`: the kerb heave threshold is now 60 mm (the stiffer car lifts 75 mm).

### Walking physics (`grove-onfoot.mjs` `stepPerson`)
- **Down slopes and off kerbs (up to 0.45 m)** the feet stay on the ground. It used to count as a fall every frame: a quarter of the control, the jump pose, no jumping.
- **Uphill is slower** (a 10% grade takes about 15% off) and downhill a little quicker.
- **You bump into pedestrians** instead of walking through them.
- **Test:** `onfoot-test` check 10.
