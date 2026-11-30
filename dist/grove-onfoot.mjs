/* Phase 2 (v110.44): on foot in Coconut Grove. Pure logic for the Node tests plus the character's rig.
 *
 *  stepPerson(p, inp, dt, env)  walk / run / jump relative to the camera, on the ground (hills and kerbs), blocked by
 *                               walls, water, props and cars (circle against boxes), sliding along them
 *  routeOn(graph, from, to)     the shortest way along the streets between two points (waypoints): a polyline
 *  buildPersonRig(...)          a low-poly person with swinging arms and legs (the walk cycle follows the speed)
 *
 * Heading convention as everywhere: forward = (sin h, cos h); the right of travel is (-cos h, sin h). */
export const PERSON = { walk: 2.15, run: 7.1, accel: 18, brake: 27, turn: 14, radius: .3, jump: 4.2, g: 9.81, height: 1.78 };

export function personBlocked(x, z, env) {
  const r = PERSON.radius, d = r / Math.SQRT2;
  return env.solid(x, z) || env.solid(x + r, z) || env.solid(x - r, z) ||
    env.solid(x, z + r) || env.solid(x, z - r) ||
    env.solid(x + d, z + d) || env.solid(x - d, z + d) ||
    env.solid(x + d, z - d) || env.solid(x - d, z - d) ||
    !!env.circle?.(x, z, r);
}

/* inp: { fwd -1..1, side -1..1 (+ right), run bool, jump bool, yaw (the camera's heading) }
 * env: { solid(x, z) -> bool, groundAt(x, z) -> metres, cars: [{x, z, heading, width (half), length}] } */
export function stepPerson(p, inp, dt, env) {
  const P = PERSON, f = Math.max(-1, Math.min(1, inp.fwd || 0)), s = Math.max(-1, Math.min(1, inp.side || 0)), mag = Math.min(1, Math.hypot(f, s));
  const yaw = inp.yaw ?? p.heading, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = -Math.cos(yaw), rz = Math.sin(yaw);
  let wx = (fx * f + rx * s), wz = (fz * f + rz * s); const wl = Math.hypot(wx, wz) || 1; wx /= wl; wz /= wl;
  // v110.48: uphill is slower (a 10% grade takes ~15% off), downhill a little quicker; grade from the ground ahead
  let slope = 0; if (mag > .05 && env.groundAt) { const g0 = env.groundAt(p.x, p.z), g1 = env.groundAt(p.x + wx * .5, p.z + wz * .5); slope = Math.max(-.6, Math.min(.6, (g1 - g0) / .5)); }
  const top = (inp.run ? P.run : P.walk) * mag * (slope > 0 ? 1 / (1 + slope * 1.6) : 1 - slope * .25), tvx = wx * top, tvz = wz * top;
  const dvx = tvx - (p.vx || 0), dvz = tvz - (p.vz || 0);
  const slowing = mag < .05 || dvx * (p.vx || 0) + dvz * (p.vz || 0) < 0;
  const k = Math.min(1, (slowing ? P.brake : P.accel) * dt / Math.max(.01, Math.hypot(dvx, dvz)));
  p.vx = (p.vx || 0) + (tvx - (p.vx || 0)) * (p.grounded === false ? k * .25 : k);        // less control in the air
  p.vz = (p.vz || 0) + (tvz - (p.vz || 0)) * (p.grounded === false ? k * .25 : k);
  if (mag > .05) { const want = Math.atan2(wx, wz), d = Math.atan2(Math.sin(want - p.heading), Math.cos(want - p.heading)); p.heading += d * (1 - Math.exp(-P.turn * dt)); }
  // move, then push out of anything solid (each axis on its own: slides along walls)
  const blocked = (x, z) => { const r = P.radius;
    for (const o of env.people || []) if ((x - o.x) ** 2 + (z - o.z) ** 2 < (r + (o.r || .28)) ** 2 && (p.x - o.x) ** 2 + (p.z - o.z) ** 2 > (x - o.x) ** 2 + (z - o.z) ** 2) return true;   // other people (only blocks moving into them)
    if (personBlocked(x, z, env)) return true;
    for (const c of env.cars || []) { const dx = x - c.x, dz = z - c.z, h = c.heading, lx = dx * Math.cos(h) - dz * Math.sin(h), lz = dx * Math.sin(h) + dz * Math.cos(h);
      if (Math.abs(lx) < (c.width || 1) + r && Math.abs(lz) < c.length / 2 + r) return true; }
    return false; };
  const steps = Math.max(1, Math.ceil(Math.hypot(p.vx, p.vz) * dt / .12));
  for (let i = 0; i < steps; i++) {
    const nx = p.x + p.vx * dt / steps, nz = p.z + p.vz * dt / steps;
    if (!blocked(nx, nz)) { p.x = nx; p.z = nz; }
    else if (!blocked(nx, p.z)) { p.x = nx; p.vz = 0; }
    else if (!blocked(p.x, nz)) { p.z = nz; p.vx = 0; }
    else { p.vx = 0; p.vz = 0; break; }
  }
  // vertical: on the ground, or a small jump
  p.ground = env.groundAt(p.x, p.z);
  if (p.y === undefined) p.y = p.ground;
  // v110.48: feet stay on the ground walking down a slope or off a kerb (up to 0.45 m): it used to count as a fall every
  // frame (a quarter of the control, the jump pose, no jumping)
  if (p.grounded && (p.vy || 0) <= 0 && p.y > p.ground && p.y - p.ground < .45) { p.y = p.ground; p.vy = 0; }
  const onGround = p.y <= p.ground + .02;
  // forgiving jump: a press up to 0.13 s before landing is kept, and one up to 0.1 s after leaving an edge still jumps
  p.jumpWait = inp.jump && !p.jumpHeld ? .13 : Math.max(0, (p.jumpWait || 0) - dt);
  p.coyote = onGround && (p.vy || 0) <= 0 ? .1 : Math.max(0, (p.coyote || 0) - dt);
  if (p.jumpWait > 0 && p.coyote > 0) { p.vy = P.jump; p.jumpWait = p.coyote = 0; }
  p.jumpHeld = !!inp.jump;
  p.vy = (p.vy || 0) - P.g * dt; p.y += p.vy * dt;
  if (p.y < p.ground) { p.y = p.ground; p.vy = 0; }
  p.grounded = p.y <= p.ground + .02;
  p.speed = Math.hypot(p.vx, p.vz);
  const stride = 1.5 + 1.4 * Math.max(0, Math.min(1, (p.speed - P.walk) / (P.run - P.walk)));
  if (p.grounded) p.phase = ((p.phase || 0) + p.speed * dt * 2 * Math.PI / stride) % (2 * Math.PI);
  return p;
}

/* Shortest route along the street graph (Dijkstra; one-way streets respected) from the street nearest `from` to the
 * street nearest `to`; returns [[x, z], ...] starting at `from`, or null. */
export function routeOn(graph, from, to) {
  const nearestNode = p => { let best = null, bd = 1e18; for (const n of graph.nodes) { if (!n.out.length) continue; const d = (n.x - p[0]) ** 2 + (n.z - p[1]) ** 2; if (d < bd) { bd = d; best = n; } } return best; };
  const a = nearestNode(from), b = nearestNode(to); if (!a || !b) return null;
  const dist = new Map([[a, 0]]), prev = new Map(), done = new Set(), open = [a];
  while (open.length) {
    let bi = 0; for (let i = 1; i < open.length; i++) if (dist.get(open[i]) < dist.get(open[bi])) bi = i;
    const n = open.splice(bi, 1)[0]; if (done.has(n)) continue; done.add(n); if (n === b) break;
    for (const o of n.out) {
      if (o.e.dead) continue;
      const m = o.dir > 0 ? o.e.b : o.e.a, d = dist.get(n) + o.e.L;
      if (d < (dist.get(m) ?? Infinity)) { dist.set(m, d); prev.set(m, { n, e: o.e, dir: o.dir }); open.push(m); }
    }
  }
  if (!prev.has(b) && a !== b) return null;
  const legs = []; for (let m = b; m !== a; m = prev.get(m).n) legs.unshift(prev.get(m));
  const pts = [[from[0], from[1]], [a.x, a.z]];
  for (const l of legs) { const ps = l.dir > 0 ? l.e.pts : [...l.e.pts].reverse(); for (let i = 1; i < ps.length; i++) pts.push(ps[i]); }
  pts.push([to[0], to[1]]);
  return pts;
}
export const routeLength = pts => { let L = 0; for (let i = 1; i < (pts || []).length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };

/* The character: hips and shoulders as pivots so the legs and arms swing; tilted forward when running. */
export function buildPersonRig(pc, app, { Geometry, attach, material }, outfit = ['#2f6fd0', '#2a2f3a', '#c68c62', '#2a1d14']) {
  const [shirt, legs, skin, hair] = outfit, mat = material(.25);
  const root = new pc.Entity('Player on foot'); app.root.addChild(root);
  const body = new pc.Entity('Body'); root.addChild(body);
  const part = (name, build, parent = body) => { const g = new Geometry(); build(g); const e = attach(app, name, [[g.mesh(app.graphicsDevice), mat]], parent); e.render.castShadows = true; return e; };
  part('Torso', g => { g.box(0, .9, 0, .42, .58, .24, shirt, shirt); g.box(0, .86, 0, .4, .1, .22, '#1c1f24', '#1c1f24'); });
  part('Head', g => { g.ellipsoid(0, 1.63, 0, .11, .13, .12, skin, 10, 6, true); g.ellipsoid(0, 1.69, -.015, .115, .08, .125, hair, 10, 4); });
  part('Neck', g => g.beam([0, 1.46, 0], [0, 1.53, 0], .05, skin, 6));
  const limb = (name, x, y, len, r, col, foot) => { const pivot = new pc.Entity(name); pivot.setLocalPosition(x, y, 0); body.addChild(pivot);
    part(name + ' mesh', g => { g.beam([0, 0, 0], [0, -len, 0], r, col, 6); if (foot) g.box(0, -len - .02, .05, .1, .07, .24, '#1b1b1d', '#1b1b1d'); else g.ellipsoid(0, -len - .03, 0, .045, .05, .045, skin, 6, 4); }, pivot); return pivot; };
  const legL = limb('Leg L', .1, .88, .84, .07, legs, true), legR = limb('Leg R', -.1, .88, .84, .07, legs, true);
  const armL = limb('Arm L', .26, 1.42, .56, .05, shirt, false), armR = limb('Arm R', -.26, 1.42, .56, .05, shirt, false);
  return {
    root,
    pose(p, ground = 0) {
      root.setPosition(p.x, p.y + .01, p.z); root.setEulerAngles(0, p.heading * 180 / Math.PI, 0);
      const run = Math.min(1, p.speed / 6), amp = Math.min(1, p.speed / 1.6) * (.45 + .45 * run), s = Math.sin(p.phase || 0);
      const air = p.y > ground + .05;
      legL.setLocalEulerAngles((air ? -25 : s * 38 * amp), 0, 0); legR.setLocalEulerAngles((air ? 15 : -s * 38 * amp), 0, 0);
      armL.setLocalEulerAngles(-s * 34 * amp + (air ? -40 : 0), 0, 0); armR.setLocalEulerAngles(s * 34 * amp + (air ? -40 : 0), 0, 0);
      body.setLocalEulerAngles(8 * run, 0, 0); body.setLocalPosition(0, Math.abs(Math.cos(p.phase || 0)) * .04 * amp, 0);
    },
    setVisible(v) { root.enabled = v; }
  };
}
