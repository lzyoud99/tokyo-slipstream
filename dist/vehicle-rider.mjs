/* v110.62: the motorcycle rider (an original design): a tucked figure in leathers, with a full-face helmet, gloves and
 * boots. It uses the same pose points as VehicleModels' rider, so the hands stay on the bars and the feet on the pegs.
 * Model space: metres, +X = the rider's right, +Z forward. Same part format as VehicleModels. */
import { loft } from './vehicle-heavy.mjs';

const SUIT = '#1b1e23', PANEL = '#343a43', BOOT = '#0f1113', GLOVE = '#14171a', SOLE = '#26292d';
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

/* A limb or body through stations of { p, a, b }: a is the half width along `side`, b the half depth across it. */
function limb(m, stations, { n = 14, side = [1, 0, 0], look = () => ['trim', SUIT] } = {}) {
  const rings = stations.map((s, i) => {
    const t = unit(sub(stations[Math.min(i + 1, stations.length - 1)].p, stations[Math.max(i - 1, 0)].p)), v = unit(cross(t, side)), u = unit(cross(v, t));
    return Array.from({ length: n }, (_, j) => { const w = j / n * Math.PI * 2; return add(add(s.p, u, Math.cos(w) * s.a), v, Math.sin(w) * s.b); });
  });
  loft(m, rings, look);
  m.parts.at(-1).crease = .5;
}
/* stations between two joints: [[0..1 along, half width, half depth, sideways offset]] */
const between = (A, B, list, push = [0, 0, 0]) => list.map(([t, a, b, o = 0]) => ({ p: add(mix(A, B, t), push, o), a, b }));

/* half width, front and back depth of the helmet at each height */
const HELMET = [[-.162, .06, .07, .045], [-.15, .088, .118, .078], [-.11, .114, .146, .106], [-.06, .127, .154, .134], [0, .133, .15, .15], [.05, .131, .139, .156], [.09, .118, .116, .147], [.12, .094, .086, .122], [.14, .06, .05, .08], [.149, .022, .02, .03]];
function helmetAt(y) {
  const i = Math.max(0, Math.min(HELMET.length - 2, HELMET.findIndex((h, k) => k + 1 < HELMET.length && y <= HELMET[k + 1][0]))), A = HELMET[i], B = HELMET[i + 1], t = Math.max(0, Math.min(1, (y - A[0]) / (B[0] - A[0])));
  return mix(A, B, t);
}
function helmet(m, c, paint) {
  const n = 24, spot = (y, w, off = 0) => { const [, half, front, back] = helmetAt(y), z = Math.cos(w); return [c[0] + Math.sin(w) * (half + off), c[1] + y, c[2] + z * ((z > 0 ? front : back) + off)]; };
  loft(m, HELMET.map(([y]) => Array.from({ length: n }, (_, j) => spot(y, j / n * Math.PI * 2))), () => ['paint', paint]);
  m.parts.at(-1).crease = .3;
  // a wrapped strip on the shell (the visor and its surround, the chin vent, a stripe over each side)
  const strip = (y0, y1, w0, w1, off, material, color, rows = 4, cols = 12) => {
    const v = [], faces = [];
    for (let r = 0; r <= rows; r++) for (let k = 0; k <= cols; k++) v.push(spot(y0 + (y1 - y0) * r / rows, w0 + (w1 - w0) * k / cols, off));
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      let i = [r * (cols + 1) + k, r * (cols + 1) + k + 1, (r + 1) * (cols + 1) + k + 1, (r + 1) * (cols + 1) + k];
      let q = unit(cross(sub(v[i[1]], v[i[0]]), sub(v[i[2]], v[i[0]]))); const mid = mix(v[i[0]], v[i[2]], .5);
      if (q[0] * (mid[0] - c[0]) + q[1] * (mid[1] - c[1]) + q[2] * (mid[2] - c[2]) < 0) { i = i.reverse(); q = q.map(x => -x); }
      faces.push({ i, normal: q, material, color });
    }
    m.parts.push({ v, closed: false, crease: .3, faces });
  };
  strip(-.052, .064, -1.2, 1.2, .001, 'trim', '#0b0d0f', 8, 24);
  // the visor is one closed piece, so light runs smoothly across it
  const rows = [-.042, -.02, 0, .02, .04, .055];
  loft(m, Array.from({ length: 25 }, (_, k) => { const w = -1.08 + 2.16 * k / 24; return [...rows.map(y => spot(y, w, .007)), ...rows.slice().reverse().map(y => spot(y, w, .001))]; }), () => ['glass', '#101820']);
  m.parts.at(-1).crease = .5;
  strip(-.128, -.104, -.3, .3, .003, 'trim', '#0b0d0f', 2, 6);
  for (const s of [-1, 1]) strip(.078, .094, s * .5, s * 2.5, .002, 'accent', '#20242a', 1, 12);
}

/* ---------- v110.71: moving the rider. Every part carries `bone`: torso, head, legs, or upper/lower + the side (1 or -1,
 * the sign of x in the space the joints are given in). The feet, legs and seat stay put; the torso turns about the hips,
 * the head about the neck, and each arm bends at the elbow so its hand stays on its bar.
 * Quaternions are [x, y, z, w]. Each bone gets { pivot (its rest joint), to (where that joint goes), q }: a point p of
 * the bone moves to `to + q * (p - pivot)`. */
const qAxis = (a, t) => { const s = Math.sin(t / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(t / 2)]; };
const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qTurn = (q, v) => { const t = cross(q, v).map(x => x * 2), c = cross(q, t); return v.map((x, i) => x + q[3] * t[i] + c[i]); };
const qBetween = (a, b) => { const u = unit(a), v = unit(b), w = 1 + u[0] * v[0] + u[1] * v[1] + u[2] * v[2], c = cross(u, v), l = Math.hypot(...c, w) || 1; return [...c, w].map(x => x / l); };
const len = a => Math.hypot(...a);
/* the joints in rig space (x mirrored, as the bike's meshes are) */
export function riderJoints(pose, mirror = -1) {
  const at = ([x, y, z], s) => [s * mirror * x, y, z], J = { hip: [...pose.hip], neck: add(mix(pose.hip, pose.shoulder, 1.1), [0, .01, 0]), arms: {} };
  for (const s of [-1, 1]) J.arms[s] = { S: at([.185, pose.shoulder[1] - .025, pose.shoulder[2]], s), E: at(pose.elbow, s), G: at(pose.hand, s) };
  return J;
}
/* hand(p): where a point of the bars is now. tuck: 0 to 1, lower behind the screen. lean: the bike's roll (radians).
 * steer: the bars' angle. Returns the bones, how far the torso is tipped, and `miss`, the larger gap between a hand and its bar. */
export function riderBones(J, { hand = p => p, tuck = 0, lean = 0, steer = 0 } = {}) {
  const yaw = steer * .45, roll = Math.max(-.16, Math.min(.16, lean * .22)), target = {};
  for (const s of [-1, 1]) target[s] = hand(J.arms[s].G);
  let tip = Math.max(0, Math.min(1, tuck)) * .14, body, q;
  const reaches = t => {
    tip = t; q = qMul(qAxis([0, 0, 1], roll), qMul(qAxis([0, 1, 0], yaw), qAxis([1, 0, 0], tip))); body = p => add(J.hip, qTurn(q, sub(p, J.hip)));
    return [-1, 1].every(s => { const { S, E, G } = J.arms[s]; return len(sub(target[s], body(S))) < len(sub(E, S)) + len(sub(G, E)) - .003; });
  };
  // tip the torso forward only as far as both arms need, found closely enough that it never moves in visible steps
  if (!reaches(tip)) {
    let low = tip, high = tip + .02; while (!reaches(high) && high < .5) { low = high; high += .02; }
    for (let k = 0; k < 10; k++) { const t = (low + high) / 2; if (reaches(t)) high = t; else low = t; }
    reaches(high);
  }
  const neck = body(J.neck), bones = { legs: { pivot: J.hip, to: J.hip, q: [0, 0, 0, 1] }, torso: { pivot: J.hip, to: J.hip, q },
    head: { pivot: J.neck, to: neck, q: qMul(qAxis([0, 0, 1], -lean * .45), qMul(qAxis([0, 1, 0], steer * .35), qAxis([1, 0, 0], tip * .25))) } };
  let miss = 0;
  for (const s of [-1, 1]) {
    const { S, E, G } = J.arms[s], a = len(sub(E, S)), b = len(sub(G, E)), A = body(S), T = target[s], d = Math.min(len(sub(T, A)), a + b - 1e-4), dir = unit(sub(T, A));
    // the elbow bends the way it does in the usual pose, turned with the torso. (Aiming at the carried elbow itself made
    // it flip, because that point is almost in line with a nearly straight arm.)
    const rest = unit(sub(G, S)), r0 = sub(E, S), rk = r0.reduce((t, v, i) => t + v * rest[i], 0), bend = qTurn(q, unit(sub(r0, rest.map(v => v * rk))));
    const along = (a * a - b * b + d * d) / (2 * d), high = Math.sqrt(Math.max(0, a * a - along * along)), k = bend.reduce((t, v, i) => t + v * dir[i], 0);
    const side = unit(sub(bend, dir.map(v => v * k))), elbow = add(add(A, dir, along), side, high), end = add(A, dir, d);
    miss = Math.max(miss, len(sub(end, T)));
    bones['upper' + s] = { pivot: S, to: A, q: qBetween(sub(E, S), sub(elbow, A)) };
    bones['lower' + s] = { pivot: E, to: elbow, q: qBetween(sub(G, E), sub(end, elbow)) };
  }
  return { bones, tip, miss };
}

export function buildRider(pose, paint = '#c4ef6a') {
  const m = { id: 'rider', variantId: 'rider', name: 'Rider', l: 1, w: .6, h: 1.6, paint, parts: [], bounds: { min: [-.45, 0, -.6], max: [.45, 1.7, .7] } };
  const { hip, shoulder: sh, head } = pose, up = t => mix(hip, sh, t);
  let marked = 0; const bone = name => { for (; marked < m.parts.length; marked++) m.parts[marked].bone = name; };
  // ---- torso: pelvis, waist, a rounded back, chest and shoulders, ending at the neck
  const arch = (t, o) => add(up(t), [0, o * .8, -o * .6]);
  limb(m, [
    { p: add(up(0), [0, -.075, -.085]), a: .1, b: .06 }, { p: add(up(0), [0, -.04, -.05]), a: .162, b: .115 }, { p: add(up(0), [0, .01, 0]), a: .176, b: .128 },
    { p: arch(.28, .012), a: .16, b: .116 }, { p: arch(.5, .022), a: .165, b: .12 }, { p: arch(.72, .022), a: .187, b: .128 },
    { p: arch(.92, .012), a: .205, b: .118 }, { p: up(1.04), a: .18, b: .096 }, { p: add(up(1.12), [0, .012, 0]), a: .105, b: .075 }, { p: add(up(1.17), [0, .022, 0]), a: .066, b: .06 }
  ], { n: 20, look: j => ['trim', j === 4 || j === 5 || j === 14 || j === 15 ? PANEL : SUIT] });
  // an aerodynamic hump behind the neck
  const H0 = add(up(.7), [0, .105, -.085]), H1 = add(up(1.1), [0, .1, -.06]);
  limb(m, between(H0, H1, [[0, .02, .012], [.2, .062, .034], [.5, .08, .05], [.8, .07, .046], [1, .03, .02]]), { n: 12, look: () => ['trim', PANEL] });
  limb(m, between(add(up(1.1), [0, .01, 0]), add(head, [0, -.11, -.02]), [[0, .062, .06], [.5, .056, .056], [1, .06, .06]]), { n: 12 });
  bone('torso'); helmet(m, head, paint); bone('head');
  for (const s of [-1, 1]) {
    const at = ([x, y, z]) => [s * x, y, z], S = [s * .185, sh[1] - .025, sh[2]], E = at(pose.elbow), G = at(pose.hand), P = [s * .105, hip[1] - .005, hip[2] - .01], K = at(pose.knee), A = at(pose.ankle);
    // ---- arms: shoulder, upper arm, elbow, forearm, cuff
    // two pieces with rounded, overlapping ends at the elbow, so the arm can bend there
    const seam = { n: 14, look: j => ['trim', j === 0 || j === 13 || j === 6 || j === 7 ? PANEL : SUIT] };
    limb(m, between(S, E, [[-.14, .03, .03], [-.06, .062, .06], [.06, .072, .07], [.3, .063, .063], [.65, .054, .056], [.92, .05, .053], [1.03, .049, .05], [1.11, .04, .041], [1.16, .02, .02]]), seam); bone('upper' + s);
    limb(m, between(E, G, [[-.16, .02, .02], [-.11, .041, .042], [-.03, .051, .052], [.08, .052, .052], [.3, .054, .05], [.6, .046, .043], [.82, .038, .036]]), seam);
    limb(m, between(add(E, [s * .012, 0, -.03]), add(E, [s * .012, -.004, .035]), [[0, .018, .018], [.3, .045, .042], [.7, .045, .042], [1, .018, .018]]), { n: 10, look: () => ['trim', PANEL] });   // elbow cup
    // ---- gloves: a flared cuff, the back of the hand and fingers curled round the grip
    limb(m, between(E, G, [[.74, .03, .03], [.76, .048, .045], [.9, .044, .04], [.98, .045, .035], [1.06, .046, .03], [1.1, .02, .015]]), { n: 12, look: () => ['trim', GLOVE] });
    for (let f = 0; f < 4; f++) { const x = G[0] + s * (-.033 + f * .022); limb(m, [[x, G[1] + .018, G[2] + .018], [x, G[1] + .014, G[2] + .042], [x, G[1] - .014, G[2] + .05], [x, G[1] - .034, G[2] + .026]].map((p, k) => ({ p, a: k === 3 ? .007 : .0105, b: k === 3 ? .007 : .0105 })), { n: 7, look: () => ['trim', GLOVE] }); }
    limb(m, [[G[0] - s * .035, G[1] + .004, G[2] - .012], [G[0] - s * .058, G[1] - .008, G[2] + .008], [G[0] - s * .06, G[1] - .03, G[2] + .02]].map((p, k) => ({ p, a: .012 - k * .002, b: .012 - k * .002 })), { n: 7, look: () => ['trim', GLOVE] });
    bone('lower' + s);
    // ---- legs: hip, thigh, knee, shin
    limb(m, [...between(P, K, [[-.12, .05, .05], [0, .098, .1], [.2, .1, .1], [.5, .088, .088], [.82, .07, .072], [.98, .062, .064]]),
      ...between(K, A, [[.1, .062, .064], [.3, .063, .066], [.55, .055, .056], [.8, .045, .046]])], { n: 16, look: j => ['trim', j === 0 || j === 15 || j === 7 || j === 8 ? PANEL : SUIT] });
    limb(m, between(add(K, [0, -.035, .03]), add(K, [0, .045, .036]), [[0, .022, .02], [.25, .056, .044], [.75, .056, .044], [1, .022, .02]]), { n: 12, look: () => ['trim', PANEL] });   // knee armour
    limb(m, between(add(K, [s * .052, -.03, .012]), add(K, [s * .052, .03, .012]), [[0, .012, .022], [.3, .02, .036], [.7, .02, .036], [1, .012, .022]]), { n: 10, look: () => ['trim', SOLE] });   // slider
    // ---- boots: a shaft, then heel to toe with a separate sole
    limb(m, between(K, A, [[.56, .05, .05], [.58, .063, .065], [.8, .056, .058], [1, .05, .058], [1.06, .03, .035]]), { n: 14, look: () => ['trim', BOOT] });
    const F = [A[0], A[1] - .045, A[2]], foot = [[-.075, .02, .022, .0], [-.066, .036, .042, .0], [-.01, .042, .054, .0], [.06, .046, .042, -.012], [.12, .046, .034, -.022], [.155, .036, .025, -.028], [.17, .014, .012, -.032]];
    limb(m, foot.map(([z, a, b, y]) => ({ p: [F[0], F[1] + y, F[2] + z], a, b })), { n: 14, look: () => ['trim', BOOT] });
    loft(m, foot.slice(1, -1).map(([z, a, b, y]) => { const top = F[1] + y - b * .72, low = F[1] - .062; return [[F[0] - a, top, F[2] + z], [F[0] + a, top, F[2] + z], [F[0] + a * .94, low, F[2] + z], [F[0] - a * .94, low, F[2] + z]]; }), () => ['rubber', SOLE]);
    bone('legs');
  }
  return m;
}
