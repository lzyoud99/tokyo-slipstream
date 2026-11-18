# For Codex: deploy v110.33 beta and keep bug-testing

The owner has approved this deploy and a continued QA pass.

1. **Deploy.** Publish branch `v110-beta` at commit `053bcad` ("Release v110.33 beta") to the **beta** site, the same way you published v110.28–v110.32. Don't touch `main` or the live site. Afterwards, confirm the beta pages show **V110.33 BETA** (`grove.html`, `playcanvas.html`) and **v110.33** (`index.html`).

2. **Retest what v110.33 fixed** (details in `docs/V110-VISUAL-HANDOFF.md`, sections v110.32 and v110.33). Run the same method as your v110.31 retest:
   - **Endless I‑95 exit divider:** replay your case (Rennsport, x −3.6, z 1204, heading −1.2, 12 m/s). Also drive at it from the exit-lane side, take the Coconut Grove exit normally, and drive past the exit in the rightmost through lane. `tools/grove/highway-divider-test.py` automates this; serve `dist/` on :8765 or pass a URL.
   - **Moving traffic overlaps:** Heavy traffic, player parked at the Grove garage, about 18 s of polls, the same audit as `traffic-live.json`. Earlier failures clustered at x −262, z −74 and around SW 27th Ave / S Bayshore Dr. The in-repo equivalent (`node tools/grove/test-grove.mjs`, line "heavy traffic at the garage") reports 0/14,400 ticks.
   - **First-person views:** Revuelto and Batmobile at default FOV, Drive out, then C.
   - **Portrait phone (390 × 844, cockpit):** the 3D view should now stop above the stick and pedals, so the full instrument panel shows.
   - **Mary Street / I‑95 junction (freecam near x −48, z 3):** side-street markings stop at the I‑95 edge, with a broken give-way line across the street's mouth.

3. **Keep bug-testing.** Use the same roster, landmark, world-scan and highway passes as the v110.30 and v110.31 reports. Also cover what they marked out of scope where you can:
   - a manually driven Regatta Park lap
   - long endless-I‑95 runs (several km; check the car paint for flicker far from the origin)
   - landscape phone layout
   - camera turns while driving, for frame time

4. **Report** in the same format: fix-first list, verified improvements, then coverage and limits, with screenshots and JSON. Call it `Tokyo-Slipstream-v110.33-QA.zip` so it can be handed back to Claude.

`node tools/grove/test-grove.mjs` and `node tools/grove/drive-test.mjs` run the map and driving checks without a browser. All of them pass at `053bcad`.
