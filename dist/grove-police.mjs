/* Phase 2 (v110.47): the police response in The Grove. Pure logic for the Node tests; the page draws the cars.
 *
 *  Wanted level 0-5 stars, raised by crimes (taking a car, running someone over, hitting someone, wrecking a car,
 *  ramming the police) and by staying seen: every 35 s in sight adds a star, so a long chase only gets harder.
 *  Response: dispatch takes a while (a few seconds at one star, almost none at five); units come from the streets
 *  180-300 m away, more of them with every star.
 *  You cannot simply outrun them: from three stars a unit is as fast as you and catches up when it falls behind, and
 *  a unit left far behind is sent round to cut you off ahead of where it last saw you.
 *  Losing them is about being out of sight, not distance: a unit sees you within 110 m (more at higher stars) with
 *  nothing solid in between. Unseen, units drive to where you were last seen; staying unseen for a time that grows
 *  with the stars (8 s at one, 45 s at five) drops a star; at zero they leave.
 *  Before a unit first sees you, they head for where you were reported (witnesses: kept up to date for 20 s).
 *  Busted: a unit within 7 m while you are stopped (or on foot) for 3 s. */
export const POLICE = {
  units: [0, 1, 2, 3, 5, 6], speed: [0, 20, 25, 31, 38, 46], catchUp: [0, 0, 2, 8, 14, 20], dispatch: [0, 9, 6, 4, 2.5, 1.5],
  sight: [0, 110, 120, 135, 150, 170], loseTime: [0, 8, 14, 22, 32, 45], heatTime: 35, maxStars: 5,
  bustRange: 7, bustTime: 3, accel: 8, spawnMin: 180, spawnMax: 300, cutOff: 260
};
const CRIME = { bank: 3, steal: 1, pedestrian: 1, assault: 1, wreck: 1, ramPolice: 1, explode: 2 };
export const REASON = { bank: 'Bank robbery', steal: 'Stolen car', pedestrian: 'Person hit by your car', assault: 'Assault', wreck: 'Car wrecked in a serious crash', ramPolice: 'Police car rammed', explode: 'Explosion', chase: 'Long chase' };
/* v110.73: seconds during which the same thing done to the same target is one incident (the theft of one car has several steps) */
const INCIDENT = { steal: 60 }, INCIDENT_TIME = 12;
/* v110.73: collision impulses (N s), measured with the Civic against a stopped traffic car. `light` is about 17 km/h into its
 * back: anything below does no wreck damage, however often it happens. `major` is about 35 km/h into the back, 55 into a
 * side; only a car the player hit that hard can add a star when it is wrecked. `ram` is the same for a police car. */
export const CONTACT = { light: 4000, major: 8000, ram: 6000 };
/* what one contact between the player and another car does. hit.push / hit.pull: how fast the player / the other car was
 * moving into the other just before. Being hit is never the player's offence. */
export function trafficContact(hit, car) {
  const mine = (hit.push ?? 1) > 0 && (hit.push ?? 1) >= (hit.pull ?? 0);
  if (mine && hit.j >= CONTACT.major) car.majorHit = true;
  return { damage: hit.j >= CONTACT.light ? hit.j / 40000 : 0, crime: car.police && mine && hit.j >= CONTACT.ram ? 'ramPolice' : null };
}
/* what the police are doing, in a few words (empty when not wanted) */
export function policeStatus(P) {
  if (!P.wanted) return '';
  if (P.seen) return 'Police can see you';
  if (!P.spotted && (P.reportT || 0) < 20) return 'Police are on the way';
  return 'Out of sight · a star goes in ' + Math.max(1, Math.ceil(POLICE.loseTime[P.wanted] - P.lostT)) + ' s';
}

export function makePolice() {
  const P = { wanted: 0, heat: 0, lostT: 0, bustT: 0, seenT: 0, dispatchT: 0, busted: false, seen: false, last: null, units: [], events: [], clock: 0, why: '' };
  let incidents = [];
  let disabled = false;
  /* who: the person, car or place it was done to. The same thing to the same target counts once (INCIDENT). */
  P.crime = (kind, who = null) => {
    if (disabled) return false;
    if (who) {
      const known = incidents.find(q => q.kind === kind && q.who === who);
      if (known && P.clock - known.t < (INCIDENT[kind] || INCIDENT_TIME)) { if (kind !== 'steal') known.t = P.clock; return false; }
      incidents = incidents.filter(q => q !== known && P.clock - q.t < 60); incidents.push({ kind, who, t: P.clock });
    }
    const add = CRIME[kind] || 1, before = P.wanted; P.wanted = Math.min(POLICE.maxStars, P.wanted + add); P.lostT = 0;
    if (!before) { P.dispatchT = POLICE.dispatch[P.wanted]; P.spotted = false; P.reportT = 0; }
    P.why = REASON[kind] || '';
    if (P.wanted > before) P.events.push({ kind: 'wanted', stars: P.wanted, why: kind });
    return true;
  };
  /* the target is now something else (a traffic car used again): what was done to it before no longer matters */
  P.forget = who => { incidents = incidents.filter(q => q.who !== who); };
  P.clear = () => { incidents = []; P.why = ''; P.wanted = 0; P.lostT = 0; P.bustT = 0; P.seenT = 0; P.last = null; for (const u of P.units) u.leaving = true; };
  P.setDisabled = value => {
    if (disabled === value) return;
    disabled = value;
    if (!disabled) return;
    P.clear();
    Object.assign(P, { spotted: false, seen: false, reportT: 0, dispatchT: 0, busted: false });
    P.units.length = 0;
    P.events.length = 0;
  };
  /* one frame. target = { x, z, speed, heading, onFoot }; env = { solid(x, z), spawnAt(near, minD, maxD) -> {x, z, heading} | null }
   * units are plain objects the page renders ({ x, z, heading, speed, width, length, ... }); newUnit() makes one */
  P.update = (dt, target, env, newUnit) => {
    if (disabled) return P;
    P.clock += dt;
    const W = P.wanted, want = POLICE.units[W];
    // line of sight: within range and nothing solid between (sampled every 4 m)
    const sees = u => { const dx = target.x - u.x, dz = target.z - u.z, d = Math.hypot(dx, dz); if (d > POLICE.sight[W]) return false;
      for (let s = 4; s < d - 2; s += 4) if (env.solid(u.x + dx / d * s, u.z + dz / d * s)) return false; return true; };
    // call in units (after the dispatch delay; one at a time, a second or so apart)
    P.dispatchT = Math.max(0, P.dispatchT - dt);
    const active = P.units.filter(u => !u.leaving);
    if (W && active.length < want && P.dispatchT <= 0) {
      const at = env.spawnAt(P.last || target, POLICE.spawnMin, POLICE.spawnMax);
      if (at) { const u = newUnit(); Object.assign(u, at, { speed: 14, leaving: false, police: true, stuck: 0, far: 0 }); P.units.push(u); P.events.push({ kind: 'unit' }); P.dispatchT = 1.2; }
    }
    while (P.units.filter(u => !u.leaving).length > want) P.units.find(u => !u.leaving).leaving = true;
    let nearest = Infinity, seen = false;
    for (const u of P.units) if (!u.leaving && sees(u)) { seen = true; break; }
    if (seen) P.spotted = true;
    // until a unit has seen you, they are sent to where you were reported (and keep getting updates for 20 s)
    P.reportT = (P.reportT || 0) + dt;
    if (seen || (!P.spotted && P.reportT < 20)) P.last = { x: target.x, z: target.z, heading: target.heading || 0, speed: target.speed || 0 };
    P.seen = seen;
    for (const u of P.units) {
      // chase where they see you; otherwise drive to where you were last seen
      const goal = seen || !P.last ? target : P.last;
      const dx = goal.x - u.x, dz = goal.z - u.z, d = Math.hypot(dx, dz), dReal = Math.hypot(target.x - u.x, target.z - u.z);
      if (!u.leaving) nearest = Math.min(nearest, dReal);
      // fallen far behind: sent round to cut you off ahead (where a fresh unit could come from)
      u.far = !u.leaving && dReal > POLICE.cutOff ? (u.far || 0) + dt : 0;
      if (u.far > 4) {
        const ahead = { x: goal.x + Math.sin(goal.heading || 0) * 120, z: goal.z + Math.cos(goal.heading || 0) * 120 };
        const at = env.spawnAt(ahead, 40, 140); if (at && Math.hypot(at.x - target.x, at.z - target.z) > 60) { Object.assign(u, at, { speed: 12, far: 0, stuck: 0 }); continue; }
        u.far = 0;
      }
      // pursuit: head for the goal (away when leaving), slowing to stop beside it; look ahead and steer round walls
      let aim = Math.atan2(dx, dz); if (u.leaving) aim += Math.PI;
      const look = 6 + u.speed * .6, free = a => { for (let s = 2; s <= look; s += 2) if (env.solid(u.x + Math.sin(a) * s, u.z + Math.cos(a) * s)) return s; return look + 1; };
      let best = aim, bestScore = -1e9;
      for (const off of [0, .35, -.35, .7, -.7, 1.1, -1.1, 1.6, -1.6]) { const a = aim + off, f = free(a), score = f * 2 - Math.abs(off) * 4; if (score > bestScore) { bestScore = score; best = a; } }
      const dh = Math.atan2(Math.sin(best - u.heading), Math.cos(best - u.heading));
      u.heading += Math.max(-2.4 * dt, Math.min(2.4 * dt, dh)) * Math.min(1, .3 + u.speed / 8);
      // top speed: the star's speed, and from three stars as fast as you plus a catch-up margin when behind
      const tv = Math.abs(target.speed || 0), cap = (u.leaving ? POLICE.speed[1] : Math.max(POLICE.speed[Math.max(1, W)], POLICE.catchUp[W] ? tv + (d > 40 ? POLICE.catchUp[W] : 2) : 0));
      const targetSpeed = u.leaving ? cap : d < 9 ? Math.max(0, (d - 5) * 1.5) + tv * .9 : Math.min(cap, 8 + d * .6);
      const blockedAhead = free(u.heading) < 3;
      u.speed += Math.max(-10 * dt, Math.min((POLICE.accel + W * 1.5) * dt, (blockedAhead ? 2 : targetSpeed) - u.speed));
      const nx = u.x + Math.sin(u.heading) * u.speed * dt, nz = u.z + Math.cos(u.heading) * u.speed * dt;
      if (!env.solid(nx, nz)) { u.x = nx; u.z = nz; u.stuck = 0; } else { u.speed *= .3; u.stuck = (u.stuck || 0) + dt; if (u.stuck > 2) { u.heading += Math.PI / 2; u.stuck = 0; } }
      u.siren = !u.leaving;
    }
    P.units = P.units.filter(u => !(u.leaving && Math.hypot(u.x - target.x, u.z - target.z) > 320));
    if (W > 0) {
      // busted
      if (nearest < POLICE.bustRange && (target.onFoot || Math.abs(target.speed || 0) < 1.5)) P.bustT += dt; else P.bustT = Math.max(0, P.bustT - dt * 2);
      if (P.bustT >= POLICE.bustTime) { P.busted = true; P.events.push({ kind: 'busted' }); P.clear(); P.bustT = 0; return P; }
      // seen: the heat builds (a star every 35 s in sight); unseen: the stars drop off one by one
      if (seen) { P.lostT = 0; P.seenT += dt; if (P.seenT >= POLICE.heatTime && P.wanted < POLICE.maxStars) { P.seenT = 0; P.wanted++; P.why = REASON.chase; P.events.push({ kind: 'wanted', stars: P.wanted, why: 'chase' }); } }
      else if (P.spotted || P.reportT >= 20) {
        P.lostT += dt;
        if (P.lostT >= POLICE.loseTime[P.wanted]) { P.wanted--; P.lostT = 0; P.seenT = 0; P.events.push({ kind: P.wanted ? 'lost-star' : 'escaped', stars: P.wanted }); if (!P.wanted) P.clear(); }
      }
    }
    return P;
  };
  return P;
}
