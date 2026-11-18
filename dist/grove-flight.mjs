/* Claude: arcade flight for the Roadster (pure JS: the page and the Node tests share it).
 * On the ground the Roadster drives exactly as before. Above the rotation speed, pitching up lifts it off; from then
 * on it flies until the wheels touch the ground again.
 *   throttle  builds and holds (W / up arrow raises it, S / down arrow lowers it and opens an air brake);
 *   pitch     nose up / down at up to 0.55 rad/s, 24 degrees up to 34 down (less authority when slow);
 *   roll      banks up to 65 degrees; let go and the wings level by themselves;
 *   yaw       a little rudder; the turn itself comes from the bank (coordinated: rate = g tan(bank) / speed);
 *   lift      grows with airspeed squared; below the stall speed the car sinks and the nose drops on its own;
 *             lowering the nose trades height for speed (gravity along the path), which recovers lift;
 *   collision a height map of buildings, trees, walls, airport structures and parked jets: the car cannot fly into
 *             or through them (the move is undone and it registers an impact); outside the district outline is
 *             closed airspace (the car is turned back), and there is a ceiling;
 *   touchdown descending gently (under 3.5 m/s), nearly wings-level and not nose-down: a landing, back to driving at
 *             the ground speed. Anything harder registers an impact proportional to the descent rate.
 * Heading convention as in the physics: forward = (sin h, cos h); a positive bank (right wing down) turns right,
 * which is a negative heading rate. */
export const FLIGHT = { rotate: 46, stall: 38, ceiling: 450, maxBank: 1.13, gentle: 3.5 };
const g = 9.81, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function canTakeOff(state) { return !state.fly && Math.abs(state.speed) >= FLIGHT.rotate; }

export function startFlight(state) {
  state.fly = { y: .25, pitch: .1, bank: 0, V: Math.abs(state.speed), throttle: .75, vy: 0, impacts: 0, stall: false, outside: 0 };
  return state.fly;
}

/* inp: { throttleUp, throttleDown, pitch (-1..1, + nose up), roll (-1..1, + right), yaw (-1..1, + right) }
 * world: { heightAt(x, z) -> top of whatever stands there (0 = open ground), surfaceSolid(x, z), outside(x, z) }
 * Returns { landed, gentle, impact } (impact: m/s of the hit, 0 if none). */
export function flightStep(state, inp, world, dt) {
  const f = state.fly; let impact = 0;
  f.throttle = clamp(f.throttle + ((inp.throttleUp ? 1 : 0) - (inp.throttleDown ? 1 : 0)) * .7 * dt, 0, 1);
  const lift = clamp((f.V / FLIGHT.stall) ** 2, 0, 1.6), authority = Math.min(1, .25 + .75 * Math.min(1, lift));
  f.stall = lift < 1;
  // attitude
  f.pitch += clamp(inp.pitch || 0, -1, 1) * .55 * authority * dt;
  if (f.stall) f.pitch += (-.35 - f.pitch) * (1 - lift) * 1.4 * dt;           // the nose drops in a stall
  f.pitch = clamp(f.pitch, -.6, .42);
  const roll = clamp(inp.roll || 0, -1, 1);
  if (roll) f.bank = clamp(f.bank + roll * 1.7 * dt, -FLIGHT.maxBank, FLIGHT.maxBank);
  else f.bank -= Math.sign(f.bank) * Math.min(Math.abs(f.bank), .75 * dt);    // wings level themselves
  // speed: thrust, drag, air brake, gravity along the path
  const thrust = f.throttle * 15, drag = .00052 * f.V * f.V + (inp.throttleDown && f.throttle === 0 ? 5 : 0);
  f.V = Math.max(0, f.V + (thrust - drag - g * Math.sin(f.pitch)) * dt);
  // turn: from the bank (needs lift), plus a little rudder
  const r = -(g * Math.tan(f.bank) / Math.max(f.V, 20)) * Math.min(1, lift) + -(inp.yaw || 0) * .3;
  const prev = { x: state.x, z: state.z, y: f.y };
  state.heading += r * dt; state.yawRate = r;
  const sink = f.stall ? (1 - lift) * 11 : 0;
  f.vy = f.V * Math.sin(f.pitch) - sink;
  const ground = f.V * Math.cos(f.pitch);
  state.x += Math.sin(state.heading) * ground * dt; state.z += Math.cos(state.heading) * ground * dt; f.y += f.vy * dt;
  if (f.y > FLIGHT.ceiling) { f.y = FLIGHT.ceiling; f.pitch = Math.min(f.pitch, 0); }
  // closed airspace: outside the district, the car is pushed back and turned round
  if (world.outside(state.x, state.z)) {
    state.x = prev.x; state.z = prev.z; f.outside = (f.outside || 0) + dt;
    state.heading += Math.PI * .9 * dt * (f.bank >= 0 ? -1 : 1); f.V *= Math.exp(-.6 * dt);
  } else f.outside = 0;
  // obstacles: the car's footprint (centre and four points 2 m out) against the height map
  const topAt = (x, z) => Math.max(...[[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dz]) => world.heightAt(x + dx, z + dz)));
  const top = topAt(state.x, state.z);
  if (top > .6 && f.y < top + .4) {
    if (prev.y >= top + .3) { f.y = top + .4; f.pitch = Math.max(f.pitch, .05); impact = Math.max(impact, Math.max(0, -f.vy)); }   // came down onto it: bounce off the roof
    else { state.x = prev.x; state.z = prev.z; impact = Math.max(impact, f.V * .8); f.V *= .3; f.pitch = Math.max(f.pitch, .15); }   // flew into its side
    f.impacts++;
  }
  // never below whatever stands under the car where it is now (a podium beside a tower it just hit)
  { const under = topAt(state.x, state.z); if (under > .6 && f.y < under + .4) { f.y = under + .4; if (f.vy < 0) { impact = Math.max(impact, -f.vy); f.pitch = Math.max(f.pitch, 0); } } }
  // the ground
  if (f.y <= 0) {
    const descent = Math.max(0, -f.vy), solid = world.surfaceSolid(state.x, state.z);
    const gentle = !solid && descent < FLIGHT.gentle && Math.abs(f.bank) < .3 && f.pitch > -.18;
    if (!gentle) impact = Math.max(impact, descent * 1.6 + (Math.abs(f.bank) > .3 ? 4 : 0) + (solid ? 6 : 0));
    state.speed = ground * (gentle ? 1 : .55); state.vLat = 0; state.yawRate = 0;
    state.fly = null;
    return { landed: true, gentle, impact, descent };
  }
  return { landed: false, gentle: false, impact };
}

/* Open airspace: the district outline, the airport site, and an approach corridor on each runway's axis (1.4 km out
 * from both ends, 260 m either side), so a pilot can fly a straight-in approach to any runway. */
export function airspace(data) {
  const pip = (poly, p) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > p[1]) !== (bz > p[1]) && p[0] < (bx - ax) * (p[1] - az) / (bz - az) + ax) c = !c; } return c; };
  const rws = data.layout.airport.runways.map(r => { const L = Math.hypot(r.to[0] - r.from[0], r.to[1] - r.from[1]); return { a: r.from, u: [(r.to[0] - r.from[0]) / L, (r.to[1] - r.from[1]) / L], L }; });
  return (x, z) => !(pip(data.outline, [x, z]) || pip(data.layout.airport.siteRing, [x, z]) || rws.some(r => { const dx = x - r.a[0], dz = z - r.a[1], along = dx * r.u[0] + dz * r.u[1], side = Math.abs(dx * r.u[1] - dz * r.u[0]); return along > -1400 && along < r.L + 1400 && side < 260; }));
}

/* Height map for flight collisions: the tops of buildings, trees, walls and airport structures on a 2 m grid. */
export function buildHeightMap(data, design, raster) {
  const cell = 2, x0 = raster.x0, z0 = raster.z0, W = Math.ceil(raster.W / cell), H = Math.ceil(raster.H / cell), h = new Float32Array(W * H);
  const put = (x, z, v) => { const cx = Math.floor((x - x0) / cell), cz = Math.floor((z - z0) / cell); if (cx >= 0 && cz >= 0 && cx < W && cz < H) { const i = cz * W + cx; if (v > h[i]) h[i] = v; } };
  const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
  const fillPoly = (poly, v) => { const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
    for (let x = Math.min(...xs); x <= Math.max(...xs) + cell; x += cell / 2) for (let z = Math.min(...zs); z <= Math.max(...zs) + cell; z += cell / 2) if (inPoly(poly, x, z)) put(x, z, v); };
  const line = (pts, width, v) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 1) + 1;
    for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; for (let dx = -width / 2; dx <= width / 2; dx += 1) for (let dz = -width / 2; dz <= width / 2; dz += 1) put(x + dx, z + dz, v); } } };
  for (const b of data.buildings) if (!b.skip && !b.part) fillPoly(b.p, b.groundPlate ? 76 : b.h + 1.5);   // + parapet and roof plant
  for (const t of raster.trees || []) for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) put(t.x + dx, t.z + dz, t.kind === 'palm' ? 9 : 10);
  for (const w of design.barriers) line(w, 1, 1);
  const A = data.layout.airport;
  fillPoly(A.terminal, 18); for (const hg of A.hangars) fillPoly(hg, 16); for (const c of A.concourses) line(c.roof, 10, 11);
  { const tc = A.terminal.reduce((m, p) => [m[0] + p[0] / A.terminal.length, m[1] + p[1] / A.terminal.length], [0, 0]); for (let dx = -6; dx <= 6; dx += 2) for (let dz = -6; dz <= 6; dz += 2) put(tc[0] - 70 + dx, tc[1] + 20 + dz, 41); }
  for (const j of design.jets) { const f = [Math.sin(j.h), Math.cos(j.h)], s = [Math.cos(j.h), -Math.sin(j.h)];
    for (let a = -18; a <= 19; a += 1) for (let bb = -2; bb <= 2; bb += 1) put(j.x + (f[0] * a + s[0] * bb) * j.k, j.z + (f[1] * a + s[1] * bb) * j.k, 6.5 * j.k);
    for (let bb = -15; bb <= 15; bb += 1) for (let a = -9; a <= 2; a += 1) put(j.x + (f[0] * a + s[0] * bb) * j.k, j.z + (f[1] * a + s[1] * bb) * j.k, 3.8 * j.k);   // wings
    for (let a = -19; a <= -13; a += 1) put(j.x + f[0] * a * j.k, j.z + f[1] * a * j.k, 11.5 * j.k); }   // tail fin
  return { cell, at: (x, z) => { const cx = Math.floor((x - x0) / cell), cz = Math.floor((z - z0) / cell); return cx >= 0 && cz >= 0 && cx < W && cz < H ? h[cz * W + cx] : 0; } };
}
