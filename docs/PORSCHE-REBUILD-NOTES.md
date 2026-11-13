# 911 Turbo S + GT3 R Rennsport rebuild: style test (2026-11-05)

Drop-in replacement for `dist/vehicle-models.js`. Only the two Porsche builders and the shared
toolkit they use changed; every other vehicle builds exactly as before. Nothing was pushed or published.

## How the new models are built
- Bodies are lofted from cross-sections whose control points come from z-tables measured on the
  reference photos (side and top-down), plus published dimensions. Every station has the same
  topology, so feature lines stay continuous along the car.
- Windows, livery, intakes and lights are clipped onto the actual skin (no floating panels).
  Headlights and mirrors are real 3D parts sitting on the surface.
- Same API as before: `VehicleModels.get` / `draw` / `faces`, ids, `variantId:'rennsport'` for the
  cockpit, and `l/w/h` for gameplay. Checked in the real game (lobby + chase camera).

## Proportions
| | Turbo S (992) | Rennsport |
|---|---|---|
| Length / width / height | 4.535 / 1.90 / 1.303 m | 4.62 / 2.05 / 1.30 m (+ wing overhang) |
| Wheelbase | 2.450 m | 2.507 m |
| Front / rear overhang | 0.85 / 1.235 m (measured) | 0.80 / 1.31 m (measured from top view) |
| Tyres | 255/35 R20, 315/30 R21 | slicks, 18" rims |

The old Turbo S had equal 1.04 m overhangs. Its side view now overlays the reference photo closely
(wheels, roofline, fastback, glasshouse). The Rennsport catalogue entry changed from 4.79 m to 4.62 m:
the old figure included the wing. The GT3 R numbers are approximate; my search didn't confirm them.

## Rennsport decisions kept
Earlier 911 body/roof, rounded low front bumper, swan-neck wing with red end plates, red/blue/white
livery from the top-down photo.

Update (same day): lettering added at the user's request. It includes white 911 door numbers with dark
keylines, a PORSCHE wordmark on the lower doors, windscreen strip, rear and wing, RENNSPORT script on
the rear quarters and end plates, a GT3 R sticker, a row of small stickers behind the front arches,
a nose number roundel, a tow arrow and white tyre-sidewall arcs. Everything is plain block lettering:
no crest or sponsor logo artwork is reproduced. Small items are skipped on distant traffic (detail 0).

## Shorter tails (user preference, same day)
Both rears were shortened behind the rear arches; wheels, arches, cabin and front are unchanged,
and the meshes are re-centred. Turbo S rear overhang is now 1.085 m (measured on the real car: 1.235),
so it's 4.385 m long. Rennsport rear overhang is 1.14 m (was 1.31), so it's 4.45 m long.
Catalogue lengths and axle fractions were updated to match.

## Triangle budget (detail 2 / 1 / 0)
- Turbo S: 80k / 43k / 21k (old: 63k / 33k / 21k)
- Rennsport: 99k / 55k / 25k (with lettering)

## Not done yet
- Cockpits are still the existing 2D art. The new Rennsport cockpit photo is saved for that pass.
- Headless test FPS is meaningless (software GL); check real FPS on your machine.
