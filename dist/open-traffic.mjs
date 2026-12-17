/* Claude (v110.114): traffic on Open Roads (pure: the Node tests drive it too).
 *
 * The page's traffic cars (their rigs, sizes and the physics' contacts) are driven here along the generated roads:
 *  - each car keeps to its lane (right-hand traffic: country roads one lane each way, arterials two), at its own
 *    cruising speed (about 60-75 km/h on country roads, 85-105 on arterials), slower through bends;
 *  - it follows the car ahead in its lane, and you (anywhere in its lane ahead, it brakes for you);
 *  - at a junction it slows, waits while another car is crossing it, then turns onto a road of its choosing (never
 *    straight back);
 *  - cars far behind you (or far away) are taken off and put back on a road ahead of you, out of sight;
 *  - a car the physics knocked loose (car.dynamic, after a hard hit) slides to a stop and stays there as a wreck
 *    until it is far from you.
 * Positions: the car objects hold the page's local coordinates (x, z = world - origin), plus y and grade from the
 * road for drawing on the hills. */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const stopIn = d => Math.sqrt(2 * 4.5 * Math.max(0, d));   // the speed from which a car stops in d metres

export const OPEN_TRAFFIC = { NEAR: 140, SPAWN: [260, 640], DROP: 820, JUNCTION: 13 };

export function makeOpenTraffic(W, seed = 7) {
  let rs = seed >>> 0 || 7; const rnd = () => (rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0) / 4294967296;
  const laneW = e => e.hw / e.lanes;
  // a point on a road: distance s from the end the car started at (dir +1: from a; -1: from b)
  function along(e, dir, s) {
    const S = e.S, L = e.length, u = clamp(dir > 0 ? s : L - s, 0, L);
    let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= u) lo = m; else hi = m; }
    const t = (u - S[lo]) / ((S[hi] - S[lo]) || 1), p = e.pts[lo], q = e.pts[hi];
    let h = Math.atan2(q[0] - p[0], q[1] - p[1]), g = (e.y[hi] - e.y[lo]) / ((S[hi] - S[lo]) || 1); if (dir < 0) { h += Math.PI; g = -g; }
    return { x: lerp(p[0], q[0], t), z: lerp(p[1], q[1], t), y: lerp(e.y[lo], e.y[hi], t), heading: h, grade: g };
  }
  const endNode = (e, dir) => dir > 0 ? e.b : e.a;
  // put a car on a road
  function place(c, e, dir, s, lane) {
    const art = e.art;
    c.ow = { e, dir, s, lane: Math.min(lane, e.lanes - 1), wait: 0, cruise: (art ? 24 : 17) + rnd() * (art ? 5 : 4), next: null };
    c.ow.lat = (c.ow.lane + .5) * laneW(e);
    c.speed = c.ow.cruise * .8; c.dynamic = false; c.recover = false; c.w = 0; c.vx = 0; c.vz = 0; c.braking = false; c.stoppedFor = 0; c.wrecked = false; c.health = 1;
  }
  // a free spot on a road round (wx, wz), between r0 and r1 m away, not within 18 m of another car on the same lane
  function spawnSpot(cars, wx, wz, r0, r1) {
    const roads = W.edgesIn(wx - r1, wz - r1, wx + r1, wz + r1);
    for (let tries = 0; tries < 30 && roads.length; tries++) {
      const e = roads[Math.floor(rnd() * roads.length)], dir = rnd() < .5 ? 1 : -1, s = 20 + rnd() * Math.max(1, e.length - 40), lane = Math.floor(rnd() * e.lanes);
      const p = along(e, dir, s), d = Math.hypot(p.x - wx, p.z - wz); if (d < r0 || d > r1) continue;
      if (cars.some(o => o.ow && o.ow.e.key === e.key && o.ow.dir === dir && o.ow.lane === lane && Math.abs(o.ow.s - s) < 18)) continue;
      return { e, dir, s, lane };
    }
    return null;
  }
  // where a car is, in world coordinates (its lane's centre)
  // a lane's point: distance s along road e (direction dir), lat m right of the centre line
  function lanePoint(e, dir, s, lat) {
    const p = along(e, dir, s), rx = -Math.cos(p.heading), rz = Math.sin(p.heading);
    return { x: p.x + rx * lat, z: p.z + rz * lat, y: p.y, heading: p.heading, grade: p.grade };
  }
  function worldPose(c) {
    const o = c.ow;
    if (o.turn) {
      // through the junction on a curve (quadratic: from the lane in, via the lanes' crossing point, to the lane out)
      const T = o.turn, u = clamp(T.d / T.len, 0, 1), v = 1 - u, P0 = T.p0, P1 = T.p1, P2 = T.p2;
      const x = v * v * P0.x + 2 * v * u * P1.x + u * u * P2.x, z = v * v * P0.z + 2 * v * u * P1.z + u * u * P2.z;
      const dx = 2 * v * (P1.x - P0.x) + 2 * u * (P2.x - P1.x), dz = 2 * v * (P1.z - P0.z) + 2 * u * (P2.z - P1.z);
      return { x, z, y: lerp(P0.y, P2.y, u), heading: Math.atan2(dx, dz), grade: 0 };
    }
    return lanePoint(o.e, o.dir, o.s, o.lat ?? (o.lane + .5) * laneW(o.e));
  }
  // set up the curve through a junction: in at distance r before the end, out at r along the next road
  function startTurn(o, next, node) {
    const e = o.e, r = Math.min(e.length / 3, Math.max(e.hw, next.hw) + 3), dir = next.a.i === node.i && next.a.j === node.j ? 1 : -1, lane = Math.min(o.lane, next.lanes - 1);
    const lat2 = (lane + .5) * laneW(next), r2 = Math.min(next.length / 3, r);
    const p0 = lanePoint(e, o.dir, e.length - r, o.lat ?? (o.lane + .5) * laneW(e)), p2 = lanePoint(next, dir, r2, lat2);
    // where the two lane lines cross (the curve's control point); nearly parallel (straight on / back): halfway
    const a = [Math.sin(p0.heading), Math.cos(p0.heading)], b = [Math.sin(p2.heading), Math.cos(p2.heading)], den = a[0] * b[1] - a[1] * b[0];
    let p1 = { x: (p0.x + p2.x) / 2, z: (p0.z + p2.z) / 2 };
    if (Math.abs(den) > .2) { const t = ((p2.x - p0.x) * b[1] - (p2.z - p0.z) * b[0]) / den; if (t > 0 && t < 3 * r) p1 = { x: p0.x + a[0] * t, z: p0.z + a[1] * t }; }
    else if (a[0] * b[0] + a[1] * b[1] < 0) p1 = { x: p1.x + a[0] * r, z: p1.z + a[1] * r };   // a U-turn bulges forward
    // its length (sampled)
    let len = 0, prev = p0; for (let k = 1; k <= 12; k++) { const u = k / 12, v = 1 - u, q = { x: v * v * p0.x + 2 * v * u * p1.x + u * u * p2.x, z: v * v * p0.z + 2 * v * u * p1.z + u * u * p2.z }; len += Math.hypot(q.x - prev.x, q.z - prev.z); prev = q; }
    o.turn = { p0, p1, p2, len: Math.max(1, len), d: 0, next, dir, lane, lat2, r2, node };
  }
  /* one frame. cars: the active pool (page objects with width, length, x, z ...); player: { x, z, heading, speed } in
   * world coordinates; origin: [ox, oz] (local = world - origin). */
  function step(cars, dt, player, origin) {
    const [ox, oz] = origin;
    // (re)place cars that have none yet, or are far away
    for (const c of cars) {
      if (c.dynamic) { const d = Math.hypot(c.x + ox - player.x, c.z + oz - player.z); if (d < OPEN_TRAFFIC.DROP * .4) continue; c.dynamic = false; c.ow = null; }
      const far = c.ow && Math.hypot(c.wx - player.x, c.wz - player.z) > OPEN_TRAFFIC.DROP;
      if (!c.ow || far) {
        // ahead of the player when moving, anywhere round when stopped
        const fx = Math.sin(player.heading), fz = Math.cos(player.heading), moving = Math.abs(player.speed) > 3;
        const cx = moving ? player.x + fx * 420 : player.x, cz = moving ? player.z + fz * 420 : player.z;
        const sp = spawnSpot(cars, cx, cz, moving ? 0 : OPEN_TRAFFIC.SPAWN[0], moving ? 380 : OPEN_TRAFFIC.SPAWN[1]);
        if (!sp || Math.hypot(along(sp.e, sp.dir, sp.s).x - player.x, along(sp.e, sp.dir, sp.s).z - player.z) < OPEN_TRAFFIC.NEAR + (c.ow ? 260 : 0)) { if (!c.ow) c.hidden = true; continue; }
        place(c, sp.e, sp.dir, sp.s, sp.lane); c.hidden = false;
      }
    }
    // junction occupancy: who is crossing which junction now
    const inJunction = new Map();
    for (const pass of [0, 1]) for (const c of cars) { if (!c.ow || c.dynamic || c.hidden) continue; const o = c.ow, n = endNode(o.e, o.dir), rem = o.e.length - o.s;
      if (pass === 0 ? o.turn : rem < OPEN_TRAFFIC.JUNCTION) { const k = n.i + ',' + n.j; if (!inJunction.has(k)) inJunction.set(k, c); } }
    for (const c of cars) {
      if (c.hidden) continue;
      if (c.dynamic) {
        // knocked loose: slides and spins to a stop (its own x, z, local)
        const f = [Math.sin(c.heading), Math.cos(c.heading)], sd = [f[1], -f[0]];
        let cf = c.vx * f[0] + c.vz * f[1], cl = c.vx * sd[0] + c.vz * sd[1];
        cf -= Math.sign(cf) * Math.min(Math.abs(cf), 4.5 * dt); cl -= Math.sign(cl) * Math.min(Math.abs(cl), 8 * dt);
        c.vx = f[0] * cf + sd[0] * cl; c.vz = f[1] * cf + sd[1] * cl; c.w -= Math.sign(c.w) * Math.min(Math.abs(c.w), .9 * dt);
        c.x += c.vx * dt; c.z += c.vz * dt; c.heading += c.w * dt; c.speed = Math.max(0, cf); c.wheelTravel = (c.wheelTravel || 0) + Math.max(0, cf) * dt;
        c.y = null; c.grade = 0; c.braking = true;
        continue;
      }
      const o = c.ow, e = o.e, rem = e.length - o.s, me = worldPose(c);
      // cruising speed, less through bends (heading change over the next 40 m)
      let target = o.cruise;
      const a1 = along(e, o.dir, Math.min(e.length, o.s + 20)), a2 = along(e, o.dir, Math.min(e.length, o.s + 45));
      const bend = Math.abs(Math.atan2(Math.sin(a2.heading - me.heading), Math.cos(a2.heading - me.heading))) / 45 + Math.abs(Math.atan2(Math.sin(a1.heading - me.heading), Math.cos(a1.heading - me.heading))) / 20;
      if (bend > 1e-4) target = Math.min(target, Math.sqrt(3.2 / (bend / 2)));
      // the junction ahead: slow to turn; wait while someone else is in it
      if (rem < 45) target = Math.min(target, 8 + rem * .35);
      const n = endNode(e, o.dir), occ = inJunction.get(n.i + ',' + n.j);
      const turnAt = Math.min(e.length / 3, 7.2 + 3);
      if (!o.turn && occ && occ !== c && rem < turnAt + 30) { o.wait += dt; if (o.wait < 5) target = Math.min(target, stopIn(rem - turnAt - 1.5)); }
      else o.wait = 0;
      // the car ahead in the lane (on this road), and the player anywhere ahead in the lane
      const fx = Math.sin(me.heading), fz = Math.cos(me.heading);
      for (const q of cars) { if (q === c || q.hidden) continue;
        const qx = q.dynamic ? q.x + ox : q.wx, qz = q.dynamic ? q.z + oz : q.wz; if (qx === undefined) continue;
        const dx = qx - me.x, dz = qz - me.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
        if (ahead > 0 && ahead < 60 && side < 2) target = Math.min(target, Math.sqrt((q.dynamic ? 0 : q.speed) ** 2 + 2 * 4.5 * Math.max(0, ahead - c.length / 2 - q.length / 2 - 4))); }
      { const dx = player.x - me.x, dz = player.z - me.z, ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
        if (ahead > 0 && ahead < 60 && side < 2.3) target = Math.min(target, Math.sqrt(Math.max(0, player.speed * Math.cos(player.heading - me.heading)) ** 2 + 2 * 4.5 * Math.max(0, ahead - c.length / 2 - 6.5))); }
      target = Math.max(0, target);
      // choose the next road well before the junction; on a four-lane road, move to the lane that suits it
      if (!o.next && rem < 70) { const node = endNode(e, o.dir), roads = W.roadsAt(node), opts = roads.filter(r => r.key !== e.key); o.next = (opts.length ? opts : roads)[Math.floor(rnd() * (opts.length || roads.length))]; }
      let laneTo = o.next && rem < 70 ? Math.min(o.lane, o.next.lanes - 1) : o.lane;
      if (laneTo !== o.lane && !o.turn) {
        // a lane change only into a gap: anyone in that lane within 14 m (either way) and it holds its lane, dropping back
        const blocker = cars.find(q => q !== c && !q.hidden && !q.dynamic && q.ow && q.ow.e.key === e.key && q.ow.dir === o.dir && q.ow.lane === laneTo && Math.abs(q.ow.s - o.s) < 14);
        if (blocker) { laneTo = o.lane; target = Math.min(target, Math.max(0, blocker.speed - 2)); }
      }
      const latTo = (laneTo + .5) * laneW(e);
      o.lat = (o.lat ?? latTo) + clamp(latTo - (o.lat ?? latTo), -1.3 * dt, 1.3 * dt);
      if (laneTo !== o.lane && Math.abs(o.lat - latTo) < .05) o.lane = laneTo;   // changed lanes
      c.braking = target < c.speed - .3;
      c.speed += clamp(target - c.speed, -7 * dt, 2.4 * dt);
      // along the road, then through the junction on the turning curve, then onto the next road
      if (o.turn) {
        o.turn.d += c.speed * dt;
        if (o.turn.d >= o.turn.len) { const T = o.turn, next = T.next;
          c.ow = { ...o, e: next, dir: T.dir, s: T.r2 + (T.d - T.len), lane: T.lane, lat: T.lat2, next: null, turn: null, cruise: (next.art ? 24 : 17) + (o.cruise - (e.art ? 24 : 17)) * (next.art === e.art ? 1 : .8) }; }
      } else {
        o.s += c.speed * dt;
        const node = endNode(e, o.dir), r = Math.min(e.length / 3, 7.2 + 3);   // the widest turn's start (an arterial's)
        if (o.s >= e.length - r - .01 && e.length - o.s < r + 8) {
          const roads = W.roadsAt(node), opts = roads.filter(q => q.key !== e.key);
          const next = (o.next && roads.find(q => q.key === o.next.key)) || (opts.length ? opts : roads)[Math.floor(rnd() * (opts.length || roads.length))];
          const over = o.s - (e.length - Math.min(e.length / 3, Math.max(e.hw, next.hw) + 3));
          if (over >= 0) { startTurn(o, next, node); o.turn.d = over; }
        }
      }
      const p = worldPose(c);
      c.wx = p.x; c.wz = p.z; c.x = p.x - ox; c.z = p.z - oz; c.y = p.y; c.heading = p.heading; c.grade = p.grade;
      c.wheelTravel = (c.wheelTravel || 0) + c.speed * dt;
    }
  }
  return { step, place, worldPose, along, spawnSpot };
}
