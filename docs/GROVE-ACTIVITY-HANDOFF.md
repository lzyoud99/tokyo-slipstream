# Grove activity integration

Both activities share the Grove wallet and record recent completed or failed attempts. Police, timing, rewards and activity state belong to the gameplay branch. World meshes, road alignment, signs, locations and the finished route belong to the content branch.

The pilot is playable from the **Bayshore Precision** button in the Grove career HUD. Start on foot near the Garage Office. A loaner Civic is supplied, so a new save can earn its way into the garage. The existing Chop Shop run starts when you challenge a driver and ends when the counter accepts the delivered car.

## Content handoff

- Provide the signed precision course in `dist/grove-precision-route.json`. Use world-space metres in `[x, z]` order and a start heading in radians. The heading uses the game’s forward vector `[sin(heading), cos(heading)]`.
- The route has an `id`, a player-visible `title`, `parSeconds`, a `start` with `point` and `heading`, and ordered `gates`. Each gate has a `point`, a `label`, a `radius` in metres, and optional `speedKmh`. Keep the start and gates on open pavement. Change the pilot ID when replacing the course so the results identify the correct route.
- Keep the existing Garage Office and Chop Shop service integrations, including the shop’s approach point, drop-off angle and counter. Share the verified start, escape alternatives and timings for the final world layout.

## Balance pass

Record full runs from starting the activity through cash settlement. Count failed attempts, restarts and repair costs. Compare net payout per minute and time to reach the $3,000 combined garage and starter-car cost. Use the results to tune both paths before publishing. The current payout values and the pilot route are starting points for that playtest.
