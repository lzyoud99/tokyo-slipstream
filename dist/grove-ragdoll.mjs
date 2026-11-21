/* Claude: pedestrian ragdolls (pure JS; the page draws them, the Node test checks them).
 * A position-based (Verlet) body: 15 points (head, neck, chest, pelvis, shoulders, elbows, hands, hips, knees, feet)
 * held by bone constraints of fixed length, a rigid torso (shoulders, hips and spine braced against each other) and
 * joint limits (elbows, knees and the neck cannot fold flat; knees and elbows cannot bend backwards). Gravity, air
 * drag, ground contact with friction (rolling and sliding to rest), and walls from the drive raster.
 * A hit from a car carries the legs with the bumper and folds the upper body over the bonnet; the vertical throw is
 * small and capped (v110.47), so the body wraps, is projected forward low, lands, slides and tumbles, then settles.
 * Coordinates: x, y (up), z in metres; standing poses face +z before turning to the walker's heading. */
const NAMES = ['head', 'neck', 'chest', 'pelvis', 'lSh', 'rSh', 'lEl', 'rEl', 'lHa', 'rHa', 'lHi', 'rHi', 'lKn', 'rKn', 'lFt', 'rFt'];
const I = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const POSE = { head: [0, 1.66, 0], neck: [0, 1.47, 0], chest: [0, 1.25, 0], pelvis: [0, .93, 0], lSh: [.21, 1.42, 0], rSh: [-.21, 1.42, 0],
  lEl: [.26, 1.16, .02], rEl: [-.26, 1.16, .02], lHa: [.28, .9, .06], rHa: [-.28, .9, .06], lHi: [.1, .9, 0], rHi: [-.1, .9, 0],
  lKn: [.1, .48, .02], rKn: [-.1, .48, .02], lFt: [.1, .06, 0], rFt: [-.1, .06, 0] };
const BONES = [['head', 'neck'], ['neck', 'chest'], ['chest', 'pelvis'], ['neck', 'lSh'], ['neck', 'rSh'], ['lSh', 'lEl'], ['lEl', 'lHa'], ['rSh', 'rEl'], ['rEl', 'rHa'],
  ['pelvis', 'lHi'], ['pelvis', 'rHi'], ['lHi', 'lKn'], ['lKn', 'lFt'], ['rHi', 'rKn'], ['rKn', 'rFt']];
// torso braces: shoulders, hips and spine form a rigid box
const BRACES = [['lSh', 'rSh'], ['lHi', 'rHi'], ['lSh', 'lHi'], ['rSh', 'rHi'], ['lSh', 'rHi'], ['rSh', 'lHi'], ['chest', 'lSh'], ['chest', 'rSh'], ['chest', 'lHi'], ['chest', 'rHi'], ['neck', 'pelvis'], ['head', 'chest']];
// joint limits as minimum spans (a joint folds at most so far) and maximum spans (no hyperextension past straight)
const MIN_SPAN = [['lSh', 'lHa', .16], ['rSh', 'rHa', .16], ['lHi', 'lFt', .24], ['rHi', 'rFt', .24], ['head', 'chest', .34], ['head', 'lSh', .2], ['head', 'rSh', .2], ['lKn', 'chest', .3], ['rKn', 'chest', .3]];
const RADIUS = { head: .12, chest: .15, pelvis: .13 }, R0 = .05;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = v => Math.hypot(v[0], v[1], v[2]);

export function makeRagdoll(x, z, heading, y0 = 0) {
  const c = Math.cos(heading), s = Math.sin(heading);
  // local +z (forward) -> world (sin h, cos h); local +x -> (cos h, -sin h)
  const toW = ([lx, ly, lz]) => [x + lx * c + lz * s, ly + y0, z - lx * s + lz * c];
  const p = NAMES.map(n => toW(POSE[n])), q = p.map(v => v.slice());
  const rest = pairs => pairs.map(([a, b, m]) => [I[a], I[b], m ?? len(sub(POSE[a], POSE[b]))]);
  return { p, q, bones: rest(BONES), braces: rest(BRACES), mins: MIN_SPAN.map(([a, b, m]) => [I[a], I[b], m]), age: 0, still: 0, settled: false, ground: y0 };
}

/* Throw the body: car velocity (vx, vz) m/s at the moment of contact, the car's bonnet height (front top). */
const H = 1 / 120;                                                               // fixed substep
export function strike(rd, vx, vz, bonnet = .85) {
  // v110.47: a real wrap / forward projection. The bumper carries the legs at the car's speed; the upper body lags and
  // folds onto the bonnet. The vertical throw is small (a launch of about 5-8 degrees, as measured in crash
  // reconstructions) and capped: even at 250 km/h the body vaults a car's height, it does not fly off.
  const v = Math.hypot(vx, vz), ux = vx / (v || 1), uz = vz / (v || 1);
  rd.p.forEach((pt, i) => {
    const y = pt[1] - (rd.ground || 0), low = y < bonnet, k = low ? 1.0 : .86;
    const lift = low ? .04 : .1 + .05 * Math.min(1, y - bonnet);
    const jitter = ((i * 7919) % 13 - 6) / 60;                                  // a little asymmetry: the body twists
    const nvx = vx * k - uz * jitter * v * .12, nvz = vz * k + ux * jitter * v * .12, nvy = Math.min(v * lift, 2.2 + v * .045);
    rd.q[i] = [pt[0] - nvx * H, pt[1] - nvy * H, pt[2] - nvz * H];              // Verlet: velocity = (p - q) / H
  });
  rd.struckAt = rd.age; rd.speed = v;
}

/* v110.47 a blow (a punch or a shove) at speed v m/s along (vx, vz): the upper body takes it, the feet stay planted, so
 * the body topples over backwards instead of sliding. */
export function shove(rd, vx, vz) {
  const g0 = rd.ground || 0;
  rd.p.forEach((pt, i) => { const k = Math.max(0, Math.min(1, (pt[1] - g0 - .5) / 1.2)) ** 1.3, nvy = k * .4;
    rd.q[i] = [pt[0] - vx * k * H, pt[1] - nvy * H, pt[2] - vz * k * H]; });
  rd.struckAt = rd.age; rd.speed = Math.hypot(vx, vz);
}

/* Advance by dt (fixed 1/120 s substeps); world.solid(x, z) -> true for walls (buildings, barriers). */
export function stepRagdoll(rd, dt, world) {
  const n = Math.max(1, Math.round(dt / H)), g = 9.81;
  let moved = 0;
  for (let k = 0; k < n; k++) {
    for (let i = 0; i < rd.p.length; i++) {
      const p = rd.p[i], q = rd.q[i], sp = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / H, air = 1 - Math.min(.02, .0056 * sp * H);   // quadratic air drag of a tumbling body (75 kg, ~0.7 m2)
      const vx = (p[0] - q[0]) * air, vy = (p[1] - q[1]) * air, vz = (p[2] - q[2]) * air;
      rd.q[i] = [p[0], p[1], p[2]];
      p[0] += vx; p[1] += vy - g * H * H; p[2] += vz;
    }
    for (let it = 0; it < 16; it++) {
      for (const [a, b, L] of rd.braces) satisfy(rd.p, a, b, L, .9);
      for (const [a, b, m] of rd.mins) { const d = len(sub(rd.p[a], rd.p[b])); if (d < m) satisfy(rd.p, a, b, m, .8); }
      hinge(rd, I.lHi, I.lKn, I.lFt, I.pelvis, I.chest); hinge(rd, I.rHi, I.rKn, I.rFt, I.pelvis, I.chest);   // knees bend forwards only
      for (let i = 0; i < rd.p.length; i++) {
        const p = rd.p[i], r = RADIUS[NAMES[i]] || R0, fl = world && world.groundAt ? world.groundAt(p[0], p[2]) : 0;   // the ground (hills, kerbs)
        if (p[1] < fl + r) {
          p[1] = fl + r;
          // ground friction (v110.47): Coulomb sliding, mu 0.7 on asphalt (about 7 m/s2 of braking while it scrapes along),
          // plus a little scuff so a slow body comes to rest instead of creeping
          const q = rd.q[i], hx = p[0] - q[0], hz = p[2] - q[2], hv = Math.hypot(hx, hz), cut = .7 * g * H * H * 1.6, fr = hv > cut ? (hv - cut) / hv * .985 : 0;
          q[0] = p[0] - hx * fr; q[2] = p[2] - hz * fr; if (q[1] < p[1]) q[1] = p[1] + (p[1] - q[1]) * .2;   // small bounce
        }
        if (world && world.solid(p[0], p[2])) { const q = rd.q[i]; p[0] = q[0]; p[2] = q[2]; }   // walls stop it
      }
      for (const [a, b, L] of rd.bones) satisfy(rd.p, a, b, L, 1);              // bones last: limbs keep their length
      if (world) for (let i = 0; i < rd.p.length; i++) { const p = rd.p[i]; if (world.solid(p[0], p[2])) { const q = rd.q[i]; p[0] = q[0]; p[2] = q[2]; } }   // and never through a wall
    }
    if (k === n - 1) for (let i = 0; i < rd.p.length; i++) moved += len(sub(rd.p[i], rd.q[i]));
  }
  rd.age += dt;
  rd.motion = moved / rd.p.length / H;                                           // mean point speed, m/s
  rd.still = rd.motion < .12 ? rd.still + dt : 0;
  rd.settled = rd.still > 1;
}
function satisfy(P, a, b, L, stiff) {
  const pa = P[a], pb = P[b], dx = pb[0] - pa[0], dy = pb[1] - pa[1], dz = pb[2] - pa[2], d = Math.hypot(dx, dy, dz) || 1e-6, f = (d - L) / d * .5 * stiff;
  pa[0] += dx * f; pa[1] += dy * f; pa[2] += dz * f; pb[0] -= dx * f; pb[1] -= dy * f; pb[2] -= dz * f;
}
// keep the middle joint (knee) in front of the line hip-foot, "front" = the body's facing (from the torso)
function hinge(rd, a, j, b, pel, ch) {
  const P = rd.p, A = P[a], J = P[j], B = P[b];
  const sh = sub(P[I.lSh], P[I.rSh]), up = sub(P[ch], P[pel]), fwd = [up[1] * sh[2] - up[2] * sh[1], up[2] * sh[0] - up[0] * sh[2], up[0] * sh[1] - up[1] * sh[0]], fl = len(fwd) || 1;
  const ab = sub(B, A), t = Math.max(0, Math.min(1, ((J[0] - A[0]) * ab[0] + (J[1] - A[1]) * ab[1] + (J[2] - A[2]) * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1)));
  const m = [A[0] + ab[0] * t, A[1] + ab[1] * t, A[2] + ab[2] * t], off = sub(J, m), side = (off[0] * fwd[0] + off[1] * fwd[1] + off[2] * fwd[2]) / fl;
  if (side < 0) { const k = -side / fl * .5; J[0] += fwd[0] * k; J[1] += fwd[1] * k; J[2] += fwd[2] * k; }
}
export const RAGDOLL = { NAMES, I, BONES };
