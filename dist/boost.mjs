/* Claude: boost (v109's OVERBOOST), shared by the Grove and the Bayshore run. Hold B (or the Boost button) with the
 * throttle: +20% engine power, a push of its own and 15% more top speed (playcanvas-physics.mjs).
 *   ordinary cars   their own boost tank: drains 26 %/s while lit, refills 12 %/s once B is let go
 *   Roadster        cold-gas thrust from the shared jet tank (33 %/s; the jets refill it, roadster-jets.mjs)
 * Returns whether boost is lit this frame. */
import { dev } from './dev-menu.mjs';
export function boostStep(state, requested, dt, rocket) {
  state.boostRocket = !!rocket;
  if (rocket) {
    if (dev.infiniteBoost && state.jet) state.jet.fuel = 100;
    return state.boostLit = !!requested && (state.jet ? state.jet.fuel : 100) > 0;
  }
  state.boostTank ??= 100;
  if (dev.infiniteBoost) state.boostTank = 100;
  const lit = !!requested && state.boostTank > 0;
  if (lit) state.boostTank = Math.max(0, state.boostTank - 26 * dt);
  else if (!requested) state.boostTank = Math.min(100, state.boostTank + 12 * dt);
  return state.boostLit = lit;
}
export const boostLevel = state => state.jet && state.boostRocket ? state.jet.fuel : state.boostTank ?? 100;
