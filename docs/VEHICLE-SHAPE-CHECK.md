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

## Ford GT40 Mk II (added in v110.74)

- **Source:** the user's own film project. `body.py` there measured its control points from one near-side-on photo of a
  Mk II by Iain A Wanless (CC BY 2.0, Wikimedia Commons). The photo was used to judge shape only. It is not in the game and
  is not used as a texture. The film files were not changed; the game's body was made from a copy of them.
- **Game version:** the film's full surface was calculated first, then every 8th row and 4th column was kept. Against the
  full surface, the kept skin is 0.32 mm off on average and 2.08 mm at worst (checked at points across one side, away from
  the wheel arches and the tail cut). The low-detail version is 2.07 mm and 12.95 mm.
- **Size:** 4.146 x 1.775 x 1.025 m with a 2.413 m wheelbase. The published figures used for the film are 4.14 x 1.778 x
  1.029 m and 95.0 in (2.413 m); one source gives a lower roof, 39 in. The car is not scaled.
- **Estimates:** tyre sizes, track, wheel design, snorkels, scoop, mirrors, lamp positions and tail details follow the
  film model, which lists several of them as approximate. The spokes are a simple game design.
- **Not checked:** the game car has not been overlaid on a photo. The film has its own side overlay. Front, rear and top
  views were compared by eye only with the film project's description, not with photos. The cabin is the game's default,
  with the steering wheel on the left; the real cars were usually right-hand drive. The sound is the game's Corvette V8.
- **Performance:** gameplay estimates. 485 hp is often quoted but was not confirmed for this car.
- **Left out on purpose:** race numbers, roundels, Ford lettering and the 1966 race livery.
- **Rights:** nobody has permission to use Ford's name, trademarks or the car's design, and there has been no legal review.
  Before any public or paid release, get permission or replace it with an unbranded original design. The same applies to the
  other real cars in the game.

## v110.81 road cars (not checked)

The Corvette C6 Z06, Infiniti G35 Coupe, DeLorean DMC-12, Volkswagen Beetle and Chevrolet Camaro use sizes from memory. Their sizes and shapes have not been compared with a source or a photo. They have no badges or film markings. Their names and designs are not cleared for a public or paid release.
