# Vehicle shapes checked against photos (v110.59, Roadster v110.65)

## How

Each car's side view was drawn over a side photo of the same car. The two were lined up by the wheel centres, using a camera at an estimated distance. The outlines were compared and the top edge was traced or marked by eye. Corrections are in `dist/vehicle-fit.mjs`. Published length, width, height and wheelbase (`dist/vehicle-real.mjs`) still set the sizes, so photos only change proportions. Expect a few centimetres of error: camera distance and height are estimates.

**Photos used for measuring:** only the side photos in the owner's local `references` folder. Their licences were not checked. They are not in this repository, are not used as textures and must not be shipped.

**Photos viewed online:** Wikimedia Commons search results, as small thumbnails on 29-30 November 2026. They were used to judge the general look from other angles, mostly three-quarter views. None were downloaded into the project, overlaid or measured. Individual licences were not recorded because nothing was reused.

## Side views

| Car | Result | Confidence |
|---|---|---|
| Supra | Cabin, roof, overhangs, mirrors and wing corrected | Good |
| GT-R Nismo | Cabin, roof, overhangs corrected. Mirrors and wing also moved, but not overlaid again | Good; mirrors and wing fair |
| Civic Type R | Roof and overhangs corrected; roof rear raised from the rail trace by eye. Mirrors not overlaid again | Fair |
| Chiron | Cabin, roof, overhangs corrected. Mirrors not overlaid again | Fair |
| Challenger Hellcat | Cabin and roof corrected. The photo is slightly turned. Mirrors not overlaid again | Fair |
| Zonda F | Cabin, roof, scoop, mirrors and nose length corrected; windscreen and roof marked by eye. Final nose and hood not overlaid again | Fair |
| Jesko Absolut | Cabin and overhangs corrected. Roof still looks higher than in the photo. A low camera may explain it, but this is unconfirmed, so the published height was kept | Low |
| Roadster (rebuilt in v110.65) | New flat-panelled body. Its top outline, overhangs, sills and side window follow the side photo closely. Its front, rear and top were built from the other seven photos by eye, not measured. Size not confirmed (see below) | Side good; other views fair |
| Corvette, Revuelto, AMG GT 63 | Top outlines were already close. Overhangs and mirrors adjusted; mirrors not overlaid again | Good |
| 911 Turbo S | Top outline was already close; overhangs adjusted | Good |
| Mustang GT500 | Already close. Mirrors and wing adjusted; not overlaid again | Good |
| MX-5 | Resized from the ND to the NA. Windscreen angle, tyre size and overhangs corrected. The photo has its roof up and the game car is open, so roof shape was not compared. Mirrors were moved after the last overlay | Fair |
| RS Q8 | Already close; no shape change | Good |
| G 63 | Close; no shape change. The photo is slightly turned | Fair |
| F-150 Raptor R | **Not checked:** no true side photo was found. The Commons results were an older Raptor | None |
| 911 GT3 R rennsport | **Not measured.** Thumbnails only | None |
| Ninja H2 | **Not measured.** Thumbnails only; the rider is fitted to it, so it keeps its size | None |
| Batmobile | **Not checked.** It is a film car with no production figures, and its body is unchanged | None |

**Not measured on any car:** front, rear and top views. Front views were only compared with thumbnails by eye. Lamp, grille and bumper shapes are simplified.

## Roadster size

No full official size was found on 2026-12-01.

- **Wheelbase, 2.825 m:** given by [Wikipedia](https://en.wikipedia.org/wiki/Tesla_Roadster_(second_generation)) and [Top Electric SUV](https://topelectricsuv.com/news/tesla/tesla-roadster-update/). They may share a source.
- **Length, width and height, 4.400 x 1.995 x 1.195 m:** preliminary 2024 figures from [EVSpecs](https://www.evspecs.org/tech-specs/tesla/roadster/roadster), which predate the car's reveal. It gives a 2.850 m wheelbase. Scaled to 2.825 m, the side photo suggests about 4.35 m.
- **Tyres and track:** estimated from the photos. Replace all of these when official figures are published.

## Other faults fixed

- Mirrors and wings move as whole pieces, so they no longer bend.
- The arches keep their gap to the tyres. The smallest gaps are still 2 mm (Revuelto) and 4 mm (Mustang).
- The painted nose showed through flat grille and lamp panels. On the six cars measured again it is now at most 1 mm, except the Revuelto (4 mm at 15 of 8,880 sample points). The check does not cover the Raptor R, and the other cars were not measured again.

## Rights

Car names, shapes and badges belong to their makers, and no permission has been obtained. Ask about permission, or use unbranded original designs, before any public or paid release.
