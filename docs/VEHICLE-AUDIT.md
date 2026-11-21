# Vehicle audit (v110.44, cross-reference v110.46)

What was checked on every garage car, what was fixed, and what is left. Measurements come from the built models (`vehicle-models.js` through `playcanvas-vehicles.mjs`); the real figures are manufacturer length, width without mirrors, and height.

## Proportions

| Car | Model L × W(mirrors) × H, m | Real L × W × H, m | Notes |
|---|---|---|---|
| Rennsport | 4.68 × 2.16 × 1.36 | 4.62 × 2.04 × 1.28 | wing and roof scoop in the height |
| 911 Turbo S | 4.40 × 2.04 × 1.30 | 4.54 × 1.90 × 1.30 | |
| Mustang GT500 | 4.68 × 2.20 × 1.36 | 4.82 × 1.92 × 1.38 | widest mirrors in the set |
| Corvette C8 | 4.80 × 2.13 × 1.38 | 4.63 × 1.93 × 1.24 | |
| AMG GT 63 | 4.94 × 2.18 × 1.50 | 4.73 × 1.94 × 1.36 | |
| Revuelto | 4.94 × 2.23 × 1.31 | 4.95 × 2.03 × 1.16 | |
| GT-R Nismo | 4.90 × 2.10 × 1.52 | 4.71 × 1.90 × 1.37 | |
| GR Supra | 4.60 × 2.06 × 1.44 | 4.38 × 1.85 × 1.29 | |
| Civic Type R | 4.81 × 2.09 × 1.56 | 4.59 × 1.89 × 1.41 | |
| RS Q8 | 5.23 × 2.20 × 1.84 | 5.01 × 2.00 × 1.69 | |
| G 63 | 4.99 × 2.18 × 2.12 | 4.87 × 1.98 × 1.97 | spare wheel in the length |
| F-150 Raptor R | 6.20 × 2.40 × 2.18 | 5.92 × 2.20 × 1.99 | |
| Chiron SS | 4.83 × 2.24 × 1.36 | 4.54 × 2.04 × 1.21 | |
| Jesko Absolut | 4.83 × 2.23 × 1.36 | 4.61 × 2.03 × 1.21 | |
| Zonda F | 4.66 × 2.26 × 1.29 | 4.44 × 2.06 × 1.14 | |
| MX-5 | 4.21 × 1.88 × 1.20 | 3.92 × 1.73 × 1.24 | |
| Challenger Hellcat | 5.23 × 2.12 × 1.61 | 5.03 × 1.92 × 1.45 | |
| Roadster | 4.96 × 2.20 × 1.34 | 4.18 × 1.98 × 1.25 | v109 "Roadster Rocket" spec (4.75 m body) kept as in v109 |
| Ninja H2 | 2.10 × 0.80 × 1.13 | 2.09 × 0.78 × 1.13 | |
| Batmobile | 5.45 × 2.44 × 1.45 | 5.4 × 2.3 × 1.4 | |

- **Lengths:** within ±7% except the Roadster (deliberate).
- **Widths:** about 10% over because the measurement includes the door mirrors, which v110 enlarges for the cockpit view.
- **Heights:** about 10% over on most cars (aerials, wings, roof scoops and the 2D-era roof line). The bodies are not rescaled: every cockpit, panel split, hitbox and suspension corner is fitted to the current models, and a rescale would move them all.

## Meshes

- **Closed shells:** the painted shell is cut into ten panels (v110.41) that close on themselves when they detach (a 22 mm inner skin plus a rim). The "open" parts in the models are decals (livery, badges, vents), which lie on closed panels.
- **Remaining:** thin dark window-frame slivers show around a missing door's aperture (Mustang, left door off, from 3 m out).

## Cockpits

- Every car has its own v109 interior (`playcanvas-cabin.mjs` + `playcanvas-cockpit109.mjs`, task 51).
- **Steering wheel direction:** a right turn turns it clockwise from the driver's seat, at a fixed 10:1 ratio to the road wheels (`wheelTurn` × 10). Bikes turn the bars by their real angle.
- Mirrors are live camera feeds, refreshed on alternate frames.
- **Look and zoom:**
  - Q/E look out of the side windows (eased);
  - the mouse or a drag looks around;
  - the wheel or pinch zooms the cockpit FOV (42–98°) and the chase distance.
- **Touch:** input is released on pointer up, pointer cancel, lost capture, window blur and tab switch, so steering can't get stuck after a dropped touch.

## Sounds

- **Engine:** v109's AudioWorklet engine per car (task 50), with turbo whoosh on boost (v110.37).
- **Tyres:** squeal and scrub when grip breaks; gravel crunch on dirt; wind with speed.
- **Impacts:** a thump plus a crunch, scaled by the collision impulse.
- **New in v110.44:**
  - a clang and scrape when a panel tears off;
  - a deep boom and rumble for the explosion, played once whether it came from a hit or a fire burning out;
  - a thump when the springs bottom on a kerb or a landing;
  - a rumble when the garage roll-up door opens.

## Cross-reference with the real cars (v110.46)

Every garage car is now matched to the manufacturer's figures (`dist/vehicle-real.mjs`). Width and height scale the whole body. The length is made up in the overhangs only, ahead of the front wheel arch and behind the rear one, because on these models the wheelbases were already true to the real cars, and stretching the middle would have moved them and made the wheel arches oval. Everything measured from the model follows: hitbox, cockpit fit, panel split, wheel positions, suspension corners. Garage-model traffic (Supra, Corvette, AMG, GT-R) is scaled the same way.

| Car | Real L × W × H, m · wheelbase | Model before (body) | After |
|---|---|---|---|
| 911 Turbo S (992) | 4.535 × 1.900 × 1.303 · 2.450 | L −3%, W +1% | all within 0.5%, wheelbase as modelled (0%) |
| Mustang Shelby GT500 | 4.818 × 1.916 × 1.383 · 2.720 | L −4%, W +2%, H −2% | within 0.5% · WB 0% |
| Corvette C8 Stingray | 4.630 × 1.934 × 1.234 · 2.722 | L −4%, W +1% | within 0.5% · WB 0% |
| AMG GT 63 | 4.728 × 1.984 × 1.354 · 2.700 | L −3%, W +1% | within 0.5% · WB 0% |
| Revuelto | 4.947 × 2.033 × 1.160 · 2.779 | L −7% | within 0.5% · WB 0% |
| GT-R Nismo | 4.690 × 1.895 × 1.370 · 2.780 | L −3%, W +1% | within 0.5% · WB 0% |
| GR Supra | 4.379 × 1.854 × 1.292 · 2.470 | L −3%, W +1% | within 0.5% · WB 0% |
| Civic Type R (FL5) | 4.594 × 1.890 × 1.407 · 2.735 | L −4%, W +1% | within 0.5% · WB 0% |
| RS Q8 | 5.012 × 1.998 × 1.694 · 2.998 | L −3%, W +1%, H +1% | within 0.5% · WB 0% |
| G 63 | 4.873 × 1.984 × 1.969 · 2.890 | L −1%, W +3% | within 0.5% · WB 0% |
| F-150 Raptor R | 5.890 × 2.200 × 1.990 · 3.700 | L +3%, H +2% | within 0.5% · WB 0% |
| Chiron Super Sport | 4.640 × 2.038 × 1.212 · 2.711 | L −3%, W +1%, H +2% | within 0.5% · WB 0% |
| Jesko Absolut | 4.610 × 2.030 × 1.210 · 2.700 | L −3%, W +1% | within 0.5% · WB 0% |
| Zonda F | 4.435 × 2.055 × 1.141 · 2.730 | L −2%, W +1%, **H +10%** | within 0.5% · WB 0% |
| MX-5 (ND) | 3.915 × 1.735 × 1.235 · 2.310 | L −1%, W −3%, **H −12%** | within 0.5% · WB −2% |
| Challenger Hellcat | 5.027 × 1.923 × 1.450 · 2.946 | L −2%, W +1%, H +1% | within 0.5% · WB 0% |
| Roadster (2nd gen) | 4.180 × 1.980 × 1.250 · 2.580 | **L +10%**, W +2%, H −5% | within 0.5% · WB +5% (Tesla's figures are not final) |

- **Tyres:** the measured diameters match the real fitments (27–28 in on the sports cars, 31 in on the RS Q8 and G 63, 36 in on the Raptor's 37 in tyres).
- **Not scaled:**
  - the Rennsport (tuned race-car constants, within 1–6%);
  - the Ninja H2 (its rider is fitted to the bars; length and height already within 1%);
  - the Batmobile (a film car with no manufacturer figures).
- **Tests:** `tools/grove/real-test.mjs` checks L / W / H within 1.5%, the wheelbase unchanged, wheel arches untouched, the shared models never modified, and all ten panels still found on every scaled car.

This replaces the earlier decision to leave the models unscaled: with the overhang-only scaling and everything else derived from the model, the cockpit, panels and hitboxes follow automatically.
