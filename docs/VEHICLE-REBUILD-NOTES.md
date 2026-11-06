# Fleet rebuild: status (2026-11-05)

Drop-in replacement for `dist/vehicle-models.js`. Same API, ids and cockpit `variantId`s, and it's
loaded and driven in the real game with traffic. Nothing was pushed or published.

## Rebuilt
| Car | Source | Notes |
|---|---|---|
| 911 Turbo S, GT3 R Rennsport | photos + dims | approved; shorter tails, Rennsport lettering |
| Shelby GT500 + Carbon Widebody | photos + dims | approved; bold front/rear, "GT 500" plates |
| AMG GT 63 PRO (+ Orange Pulse livery) | side photo + dims | |
| Corvette C8 | dims | faceted/angular body, hexagonal arches, pointed nose kept |
| Revuelto (+ Neon V12 livery) | dims, glimpse of photo | faceted/angular body, Y lamps |
| GT-R Nismo, Skyline R34 (Bayside) | dims | |
| Supra A90 FE (+ Street Artwork) | dims | |
| Civic Type R (+ Shark graphic) | dims | |
| RS Q8 (+ Orange Contrast) | dims | |
| G 63 (+ Golden G) | dims | |
| F-150 Raptor R | dims | "FORD"/"RAPTOR" block lettering |
| Chiron Super Sport | dims | horseshoe grille, C-line, roof spine |
| Jesko Absolut (+ Gold Carbon) | dims | twin fins |
| Zonda F (+ Violet Carbon) | dims | roof scoop, quad exhaust cluster |
| MX-5 NA + Twin-Turbo LS | dims | open cockpit; LS edition shows V8 + turbos |
| Challenger Hellcat | dims | |
| Batmobile (2022) | dims | |
| Tesla Roadster | dims | |

"dims" means published dimensions and known body shape. The connection to the Drive photos kept
dropping, so these still need a pass against the reference photos (side overlay, as done for the
Porsche and Mustang).

## Still the old models (waiting for photos)
C8.R, RaptorTrax, Divo, Jesko Attack, Zonda Roadster, Toretto Charger, classic Batmobile.

## Proportion rule
Official wheelbase. Overall length is about 4% under official, matching your preferred compact look,
with the front/rear overhang split taken from each photo or known car.

## Faceted mode
`angular:true` gives flat panels between section points, straight lines along the body,
hexagonal arches and crisp shading creases (`part.crease`). It's used on the Corvette and Revuelto.

## Budgets
Player cars: 35–100k triangles. Near traffic (detail 1): 17–25k. Far traffic (detail 0): 10–12k.
That's roughly double the old traffic cost; check frame rate in dense traffic on your machine.
