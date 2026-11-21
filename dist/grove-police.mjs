/* Phase 2 (v110.44): the police response in Coconut Grove. Pure logic for the Node tests; the page draws the cars.
 *
 *  Wanted level 0-3 stars, raised by crimes (taking a car, running someone over, wrecking a car, ramming the police).
 *  Each star calls in more units (1, 2, 4), sent from the streets 120-220 m away. A unit drives at you (kinematic
 *  pursuit that looks ahead for walls and steers round them), sirens on, and rams if it catches you.
 *  Busted: a unit within 7 m while you are stopped (or on foot) for 3 s. Lost them: out of sight (no unit within
 *  160 m) for 14 s drops a star; at zero the units leave. */
export const POLICE = { units: [0, 1, 2, 4], speed: [0, 22, 27, 33], bustRange: 7, bustTime: 3, loseRange: 160, loseTime: 14, accel: 7 };
const CRIME = { steal: 1, pedestrian: 1, wreck: 1, ramPolice: 1, explode: 2 };

export function makePolice() {
  const P = { wanted: 0, heat: 0, lostT: 0, bustT: 0, busted: false, units: [], events: [] };
  P.crime = kind => { const add = CRIME[kind] || 1; const before = P.wanted; P.wanted = Math.min(3, P.wanted + add); P.lostT = 0; if (P.wanted > before) P.events.push({ kind: 'wanted', stars: P.wanted, why: kind }); };
  P.clear = () => { P.wanted = 0; P.lostT = 0; P.bustT = 0; for (const u of P.units) u.leaving = true; };
  /* one frame. target = { x, z, speed, onFoot }; env = { solid(x, z), spawnAt(near, minD, maxD) -> {x, z, heading} | null }
   * units are plain objects the page renders ({ x, z, heading, speed, width, length, ... }); newUnit() makes one */
  P.update = (dt, target, env, newUnit) => {
    const want = POLICE.units[P.wanted];
    // call in units
    const active = P.units.filter(u => !u.leaving);
    if (active.length < want) { const at = env.spawnAt(target, 120, 220); if (at) { const u = newUnit(); Object.assign(u, at, { speed: 0, leaving: false, police: true, stuck: 0 }); P.units.push(u); P.events.push({ kind: 'unit' }); } }
    while (P.units.filter(u => !u.leaving).length > want) P.units.find(u => !u.leaving).leaving = true;
    let nearest = Infinity;
    for (const u of P.units) {
      const dx = target.x - u.x, dz = target.z - u.z, d = Math.hypot(dx, dz);
      if (!u.leaving) nearest = Math.min(nearest, d);
      // pursuit: head for the target (away when leaving), slowing to stop beside it; look ahead and steer round walls
      let aim = Math.atan2(dx, dz); if (u.leaving) aim += Math.PI;
      const look = 6 + u.speed * .6, free = a => { for (let s = 2; s <= look; s += 2) if (env.solid(u.x + Math.sin(a) * s, u.z + Math.cos(a) * s)) return s; return look + 1; };
      let best = aim, bestScore = -1e9;
      for (const off of [0, .35, -.35, .7, -.7, 1.1, -1.1, 1.6, -1.6]) { const a = aim + off, f = free(a), score = f * 2 - Math.abs(off) * 4; if (score > bestScore) { bestScore = score; best = a; } }
      const dh = Math.atan2(Math.sin(best - u.heading), Math.cos(best - u.heading));
      u.heading += Math.max(-2.2 * dt, Math.min(2.2 * dt, dh)) * Math.min(1, .3 + u.speed / 8);
      const cap = POLICE.speed[Math.max(1, P.wanted)] * (u.leaving ? .7 : 1);
      const targetSpeed = u.leaving ? cap : d < 9 ? Math.max(0, (d - 5) * 1.5) + (target.speed || 0) * .9 : Math.min(cap, 6 + d * .5);
      const blockedAhead = free(u.heading) < 3;
      u.speed += Math.max(-9 * dt, Math.min(POLICE.accel * dt, (blockedAhead ? 2 : targetSpeed) - u.speed));
      const nx = u.x + Math.sin(u.heading) * u.speed * dt, nz = u.z + Math.cos(u.heading) * u.speed * dt;
      if (!env.solid(nx, nz)) { u.x = nx; u.z = nz; u.stuck = 0; } else { u.speed *= .3; u.stuck = (u.stuck || 0) + dt; if (u.stuck > 2) { u.heading += Math.PI / 2; u.stuck = 0; } }
      u.siren = !u.leaving;
    }
    P.units = P.units.filter(u => !(u.leaving && Math.hypot(u.x - target.x, u.z - target.z) > 260));
    // busted / lost them
    if (P.wanted > 0) {
      if (nearest < POLICE.bustRange && (target.onFoot || Math.abs(target.speed || 0) < 1.5)) P.bustT += dt; else P.bustT = Math.max(0, P.bustT - dt * 2);
      if (P.bustT >= POLICE.bustTime) { P.busted = true; P.events.push({ kind: 'busted' }); P.clear(); P.bustT = 0; }
      if (nearest > POLICE.loseRange) { P.lostT += dt; if (P.lostT >= POLICE.loseTime) { P.wanted--; P.lostT = 0; P.events.push({ kind: P.wanted ? 'lost-star' : 'escaped', stars: P.wanted }); if (!P.wanted) P.clear(); } }
      else P.lostT = 0;
    }
    return P;
  };
  return P;
}
