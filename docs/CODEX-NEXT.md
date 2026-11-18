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
