/* v110.101: aircraft flight as a rigid body (the owner: "work on making the controls and handling realistic").
 * Six degrees of freedom: lift from the angle of attack with a stall, induced and parasite drag, sideslip, control and
 * damping moments, propeller or jet thrust with spool-up, flaps, landing gear, three sprung wheels with steering and
 * brakes, tail and wing-tip strikes. The F-16, F/A-18, F-22 and F-35 are fly-by-wire (the stick asks for g and roll rate,
 * with an angle-of-attack limit); the others move their surfaces directly. The "assist" is an autopilot that flies the
 * controls (wings level, hold altitude) while the stick is centred; with it off, only the aerodynamics act.
 *
 * Frames: the maths is the usual aircraft one (body x forward, y right, z down; world north, east, down). The game's
 * north is +z, east is -x, up is +y; p.heading = -yaw, p.roll = -bank, p.pitch = nose-up.
 *
 * Sources (looked up 2026-12-03; rounded, at a normal flying weight, not maximum):
 *  - 172S: wing 174 sq ft, 180 hp, 2550 lb, climb 730 fpm: cessna.txtav.com/piston/cessna-skyhawk, aopa.org fact sheet
 *  - F-16C: wing 300 sq ft (aerospaceweb.org/aircraft/fighter/f16), 29,000 lb thrust and 19,700 lb empty (shaw.af.mil fact sheet)
 *  - F/A-18C: wing 400 sq ft, 23,000 lb empty, F404-402 11,000 / 17,750 lbf (history.navy.mil, aerospaceweb.org/aircraft/fighter/f18)
 *  - F-15C: wing 608 sq ft, 29,340 / 47,660 lbf; F-22: 840 sq ft, 35,000 lbf each; F-35A: 460 sq ft, 25,000 / 40,000 lbf
 *    (secondary sources: wikipedia, airandspaceforces.com, aviationweek.com)
 *  - A-10C: wing 506 sq ft, TF34 9,065 lbf each, 46,000 lb limit
 *  - 727-200: span 108 ft, landing weight 158,000 lb (globalair.com); JT8D-11 15,000 lbf each
 * NOT verified (textbook estimates): maximum lift coefficients, drag figures, the stability derivatives, 727 wing area,
 * F-22 dry thrust, inertias (Roskam's radius-of-gyration method). They are tuned so stall, takeoff and climb come out near
 * the published behaviour; tools/grove/flight-test.mjs prints what each aircraft actually does. */
const G = 9.81, DEG = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* S wing area m2, b span, c mean chord, m mass kg; thrust N (mil, ab) or power W (prop); CL0, CLa, CLmax clean and with full
 * flaps; CD0; e Oswald; gear: nose z, main z, half track (the model's frame); cgH height of the CG over the ground */
const BASE = { CL0: .2, e: .8, flapCL0: .5, flapCD: .06, gearCD: .015, spool: 1.2, tail: 14, sinkMax: 4.5, fbw: false,
  Cm0: .02, Cma: -.7, Cmq: -14, Cmde: .6, Clb: -.08, Clp: -.45, Clr: .08, Clda: .09, Cnb: .1, Cnr: -.18, Cnp: -.03, Cndr: .07, Cnda: .004, CYb: -.6, pMax: 4, nMax: 9, aLim: 25 };
const J = o => ({ ...BASE, CL0: .05, CLa: 3.8, CLmax: 1.35, flapMax: 1.65, flapCL0: .3, CD0: .019, e: .75, Cma: -.4, Cmq: -8, Cmde: .5, Clp: -.35, Clda: .08, Cnb: .12, Cnr: -.3, spool: 1.6, tail: 14, sinkMax: 6.5, ...o });
export const DATA = {
  cessna: { ...BASE, m: 1157, S: 16.2, b: 11.0, c: 1.49, power: 134000, static: 2700, CL0: .31, CLa: 5.1, CLmax: 1.55, flapMax: 1.92, CD0: .031, e: .75, fixed: true,
    Cm0: .05, Cma: -.9, Cmq: -12.4, Cmde: .7, Clb: -.089, Clp: -.47, Clr: .096, Clda: .07, Cnb: .065, Cnr: -.1, Cndr: .066, spool: .4, tail: 15, sinkMax: 3.8, gearCD: 0, gear: { nose: 3.06, main: .25, track: 1.2 }, cgH: 1.25 },
  f16: J({ m: 12000, S: 27.9, b: 9.96, c: 3.45, mil: 76000, ab: 129000, fbw: true, pMax: 4.5, nMax: 9, gear: { nose: 3.0, main: -.9, track: 1.15 }, cgH: 1.85 }),
  fa18: J({ m: 15000, S: 37.2, b: 12.3, c: 3.5, mil: 98000, ab: 158000, fbw: true, pMax: 3.9, nMax: 7.5, aLim: 35, CLmax: 1.6, flapMax: 1.95, gear: { nose: 4.96, main: -1.37, track: 1.6 }, cgH: 1.95 }),
  f15: J({ m: 20000, S: 56.5, b: 13.0, c: 4.9, mil: 130000, ab: 212000, fbw: true, pMax: 3.5, gear: { nose: 4.85, main: -.97, track: 1.4 }, cgH: 2.1 }),
  f22: J({ m: 25000, S: 78.0, b: 13.6, c: 6.0, mil: 208000, ab: 312000, fbw: true, pMax: 3.8, nMax: 9, aLim: 40, CLmax: 1.55, flapMax: 1.8, gear: { nose: 5.3, main: -1.13, track: 1.6 }, cgH: 2.0 }),
  f35: J({ m: 18000, S: 42.7, b: 10.7, c: 4.4, mil: 111000, ab: 178000, fbw: true, pMax: 3.5, nMax: 9, aLim: 30, CD0: .022, gear: { nose: 4.7, main: -.8, track: 1.4 }, cgH: 1.85 }),
  a10: J({ m: 15000, S: 47.0, b: 17.5, c: 2.8, mil: 80600, vlapse: .5, CL0: .2, CLa: 4.8, CLmax: 1.6, flapMax: 2.1, CD0: .032, e: .8, Cma: -.8, Cmq: -14, Cmde: .6, Clp: -.45, Clda: .07, pMax: 2.2, gear: { nose: 6.5, main: 1.3, track: 2.4 }, cgH: 1.6 }),
  b727: J({ m: 70000, S: 157.9, b: 32.9, c: 5.45, mil: 200000, vlapse: .25, CL0: .22, CLa: 4.9, CLmax: 1.5, flapMax: 2.5, flapCL0: .9, flapCD: .09, CD0: .018, e: .8, gearCD: .02,
    Cm0: .04, Cma: -1.2, Cmq: -23, Cmde: .9, Clb: -.13, Clp: -.45, Clr: .13, Clda: .055, Cnb: .12, Cnr: -.28, Cndr: .09, spool: 3.2, tail: 11, sinkMax: 4.2, gear: { nose: 16.2, main: 1.2, track: 3.6 }, cgH: 3.9 })
};
DATA.b727e = DATA.b727; DATA.starscream = { ...DATA.f15 }; DATA.batwing = J({ m: 7000, S: 55, b: 16, c: 4, mil: 90000, ab: 130000, fbw: true, gear: { nose: 3.3, main: -.8, track: 1.3 }, cgH: 1.8 });
DATA.tjet = J({ m: 9000, S: 40, b: 15, c: 3, mil: 80000, CLa: 4.4, CLmax: 1.5, flapMax: 1.9, gear: { nose: 4.2, main: -1.05, track: 1.2 }, cgH: 1.6 });
DATA.b2 = J({ m: 150000, S: 460, b: 52.4, c: 8.8, mil: 300000, vlapse: .3, fbw: true, pMax: 1.6, nMax: 3, aLim: 20, CLmax: 1.3, flapMax: 1.6, CD0: .014, e: .85, tail: 12, sinkMax: 4, gear: { nose: 6.5, main: -1.5, track: 2.8 }, cgH: 3.0 });   // v110.107
export const FLAPS = [0, .5, 1];

/* ---- small vector and quaternion help (q turns body vectors into world ones) ---- */
const qmul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
const rot = (q, v) => { const [w, x, y, z] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
const unrot = (q, v) => rot([q[0], -q[1], -q[2], -q[3]], v);
const fromEuler = (yaw, pitch, bank) => { const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2), cr = Math.cos(bank / 2), sr = Math.sin(bank / 2);
  return [cr * cp * cy + sr * sp * sy, sr * cp * cy - cr * sp * sy, cr * sp * cy + sr * cp * sy, cr * cp * sy - sr * sp * cy]; };
export const euler = q => { const [w, x, y, z] = q; return { bank: Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)), pitch: Math.asin(clamp(2 * (w * y - z * x), -1, 1)), yaw: Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)) }; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* the model's frame (x left, y up from the ground, z forward) to body axes about the CG */
const cgZ = d => d.gear.main + (d.gear.nose - d.gear.main) * .08;
const body = (d, mx, my, mz) => [mz - cgZ(d), -mx, d.cgH - my];
const WHEELS = d => [{ r: body(d, 0, 0, d.gear.nose), nose: true, share: .08 }, { r: body(d, d.gear.track, 0, d.gear.main), share: .46 }, { r: body(d, -d.gear.track, 0, d.gear.main), share: .46 }];
/* points that must not touch: the tail (by the tail-strike angle), the wing tips, the nose */
const HULL = (d, s) => { const back = s.L * .36, h = Math.tan(d.tail * DEG) * back; return [
  { r: body(d, 0, h, d.gear.main - back), what: 'a tail strike', soft: true }, { r: body(d, s.span / 2, Math.min(d.cgH * .7, s.H * .4), -1), what: 'a wing on the ground' },
  { r: body(d, -s.span / 2, Math.min(d.cgH * .7, s.H * .4), -1), what: 'a wing on the ground' }, { r: body(d, 0, d.cgH * .45, s.L / 2 - .3), what: 'the nose' }]; };

/* lift coefficient against angle of attack, with a stall: linear to near CLmax, then falling towards a flat plate's */
export function liftCoef(d, alpha, flap) {
  const CL0 = d.CL0 + d.flapCL0 * flap, max = d.CLmax + (d.flapMax - d.CLmax) * flap, aS = (max - CL0) / d.CLa + 1.2 * DEG;
  const lin = CL0 + d.CLa * alpha, plate = 2 * Math.sin(alpha) * Math.cos(alpha), min = -.8 * d.CLmax;
  const over = alpha > aS ? (alpha - aS) / (9 * DEG) : alpha < -aS ? (-aS - alpha) / (9 * DEG) : 0;
  const k = clamp(over, 0, 1), attached = clamp(lin, min, max);
  return { CL: attached * (1 - k) + plate * k, aS, stalled: Math.min(1, over * 2.5) };
}

function init(p, s, d) {
  const q = fromEuler(-(p.heading || 0), p.pitch || 0, -(p.roll || 0)), V = p.v || 0, flap = p.flap ?? 0;
  const off = rot(q, [cgZ(d), 0, -d.cgH]);   // the CG from the model's origin
  const pos = [(p.z || 0) + off[0], -(p.x || 0) + off[1], -(p.y || 0) + off[2]];
  // in the air: the velocity is along the flight path at the angle of attack that carries the weight, and the trim holds it
  const qbar = .6125 * Math.max(V, 1) ** 2, CLn = d.m * G / (qbar * d.S), a = p.onGround ? 0 : clamp((CLn - d.CL0 - d.flapCL0 * flap) / d.CLa, -4 * DEG, 14 * DEG);
  const trimSpeed = p.onGround ? Math.sqrt(2 * d.m * G / (1.225 * d.S * (d.CLmax * .6))) : Math.max(V, 20);
  const aT = clamp((d.m * G / (.6125 * trimSpeed ** 2 * d.S) - d.CL0 - d.flapCL0 * flap) / d.CLa, -3 * DEG, 12 * DEG);
  return { pos, q, vel: [V * Math.cos(a), 0, V * Math.sin(a)], w: [0, 0, 0], trim: clamp(-(d.Cm0 + d.Cma * aT) / d.Cmde, -.8, .8), spool: p.throttle || 0,
    flap, gear: p.gearPos ?? 1, de: 0, da: 0, dr: 0, air: p.onGround ? 0 : 2, integ: 0, holdAlt: null, out: null };
}

/* one fixed step */
function step(f, d, s, c, dt, W, ev) {
  const [u, v, w] = f.vel, V = Math.hypot(u, v, w), h = -f.pos[2], rho = 1.225 * Math.exp(-Math.max(0, h) / 8500), qbar = .5 * rho * V * V;
  const alpha = V > 1 ? Math.atan2(w, u) : 0, beta = V > 1 ? Math.asin(clamp(v / V, -1, 1)) : 0, [P, Q, R] = f.w, e = euler(f.q), AR = d.b * d.b / d.S;
  const L = liftCoef(d, alpha, f.flap), mach = V / 340;
  const wave = .028 * clamp((mach - .85) / .2, 0, 1);
  const CD = d.CD0 + L.CL * L.CL / (Math.PI * d.e * AR) * (1 - L.stalled) + d.flapCD * f.flap + d.gearCD * f.gear + wave + 1.6 * L.stalled * Math.sin(alpha) ** 2 + .8 * Math.sin(beta) ** 2;
  // aerodynamic force in body axes: lift across the relative wind, drag along it, side force from sideslip
  const lift = qbar * d.S * L.CL, drag = qbar * d.S * CD, side = qbar * d.S * d.CYb * beta;
  let F = V > .5 ? [-drag * u / V + lift * Math.sin(alpha), -drag * v / V + side, -drag * w / V - lift * Math.cos(alpha)] : [0, 0, 0];
  // thrust: a propeller's falls with speed; a jet spools; above 90 % a reheated engine lights
  f.spool += (c.throttle - f.spool) * Math.min(1, dt / Math.max(.05, d.spool));
  const lapse = (rho / 1.225) ** .75; let T;
  if (d.power) { const eta = .45 + .33 * clamp(V / 64, 0, 1); T = f.spool * Math.min(d.static, eta * d.power / Math.max(V, 1)) * lapse; }
  else T = (d.ab ? (f.spool <= .9 ? f.spool / .9 * d.mil : d.mil + (f.spool - .9) / .1 * (d.ab - d.mil)) : f.spool * d.mil) * lapse + (d.mil * .035) * lapse * (V < 5 ? 0 : 1);
  T *= 1 - (d.vlapse || 0) * clamp(V / 200, 0, 1);   // a high-bypass engine loses thrust with speed
  F[0] += T;
  // moments
  const k = V > 5 ? 1 / (2 * V) : 0, ph = P * d.b * k, qh = Q * d.c * k, rh = R * d.b * k, drop = L.stalled * (beta >= 0 ? -1 : 1) * .012;
  const Cm = d.Cm0 + d.Cma * alpha + d.Cmq * qh + d.Cmde * clamp(f.de + f.trim, -1.2, 1.2) - .5 * L.stalled * Math.max(0, alpha - L.aS);
  const Cl = d.Clb * beta + d.Clp * ph * (1 - 1.4 * L.stalled) + d.Clr * rh + d.Clda * f.da * (1 - .7 * L.stalled) + drop;
  const Cn = d.Cnb * beta + d.Cnr * rh + d.Cnp * ph + d.Cndr * f.dr + d.Cnda * f.da;
  let M = [qbar * d.S * d.b * Cl, qbar * d.S * d.c * Cm, qbar * d.S * d.b * Cn];
  // gravity in body axes
  const g = unrot(f.q, [0, 0, G * d.m]); F = [F[0] + g[0], F[1] + g[1], F[2] + g[2]];
  // wheels
  const vW = rot(f.q, f.vel); let touching = 0;
  if (f.gear > .95) for (const wh of f.wheels) {
    const arm = rot(f.q, wh.r), depth = f.pos[2] + arm[2] - 0;   // below the ground is positive (down)
    if (depth <= -.0) continue;
    const vp = rot(f.q, [f.vel[0] + (Q * wh.r[2] - R * wh.r[1]), f.vel[1] + (R * wh.r[0] - P * wh.r[2]), f.vel[2] + (P * wh.r[1] - Q * wh.r[0])]);
    const K = d.m * G * wh.share / (wh.nose ? .07 : .12), C = 1.4 * Math.sqrt(K * d.m * wh.share);
    const N = Math.max(0, K * depth + C * vp[2]); if (!N) continue; touching++;
    if (!wh.nose) ev.main = true;
    const steer = wh.nose ? c.steer * clamp(1 - V / 45, .08, 1) * 40 * DEG : 0, hd = e.yaw + steer, fx = Math.cos(hd), fy = Math.sin(hd);
    const vl = vp[0] * fx + vp[1] * fy, vs = -vp[0] * fy + vp[1] * fx, mu = .022 * W.rough + (wh.nose ? 0 : .42 * c.brake);
    const Fl = -mu * N * clamp(vl / .3, -1, 1), Fs = -.75 * N * clamp(vs / (.35 + V * .03), -1, 1);
    const Fw = [Fl * fx - Fs * fy, Fl * fy + Fs * fx, -N], Fb = unrot(f.q, Fw), mm = cross(wh.r, Fb);
    F = [F[0] + Fb[0], F[1] + Fb[1], F[2] + Fb[2]]; M = [M[0] + mm[0], M[1] + mm[1], M[2] + mm[2]];
  }
  ev.touch = touching;
  // the airframe on the ground
  for (const pt of f.hull) { const arm = rot(f.q, pt.r); if (f.pos[2] + arm[2] > .02) { if (pt.soft && V < 120 && Math.abs(vW[2]) < 2.5) { ev.scrape = true; const lift2 = d.m * G * 4 * Math.min(.3, f.pos[2] + arm[2]), Fb = unrot(f.q, [0, 0, -lift2]), mm = cross(pt.r, Fb); F = [F[0] + Fb[0], F[1] + Fb[1], F[2] + Fb[2]]; M = [M[0] + mm[0], M[1] + mm[1], M[2] + mm[2]]; } else ev.crash = pt.what; } }
  if (f.gear <= .95 && f.pos[2] + rot(f.q, [0, 0, d.cgH * .6])[2] > 0) ev.crash = 'a landing with the gear up';
  // rigid body: velocities in body axes, then the attitude and the position
  const I = f.I, a = [F[0] / d.m - (Q * w - R * v), F[1] / d.m - (R * u - P * w), F[2] / d.m - (P * v - Q * u)];
  const dw = [(M[0] + (I[1] - I[2]) * Q * R) / I[0], (M[1] + (I[2] - I[0]) * R * P) / I[1], (M[2] + (I[0] - I[1]) * P * Q) / I[2]];
  f.vel = [u + a[0] * dt, v + a[1] * dt, w + a[2] * dt]; f.w = [P + dw[0] * dt, Q + dw[1] * dt, R + dw[2] * dt];
  const qd = qmul(f.q, [0, f.w[0], f.w[1], f.w[2]]); f.q = f.q.map((x, i) => x + .5 * qd[i] * dt); const n = Math.hypot(...f.q); f.q = f.q.map(x => x / n);
  const world = rot(f.q, f.vel); f.pos = [f.pos[0] + world[0] * dt, f.pos[1] + world[1] * dt, f.pos[2] + world[2] * dt];
  // a stationary aircraft on its brakes stays put
  if (touching >= 3 && V < .4 && c.throttle < .08) { f.vel = [0, 0, f.vel[2]]; f.w = [f.w[0], f.w[1], 0]; }
  ev.alpha = alpha; ev.beta = beta; ev.stalled = L.stalled; ev.aS = L.aS; ev.nz = -(F[2] - g[2]) / (d.m * G); ev.V = V;
}

/* what the stick, pedals and assist ask of the surfaces */
function controls(f, d, c, dt, onGround) {
  const e = euler(f.q), [P, Q, R] = f.w, V = Math.hypot(...f.vel), vs = rot(f.q, f.vel)[2], alpha = V > 1 ? Math.atan2(f.vel[2], f.vel[0]) : 0, beta = V > 1 ? Math.asin(clamp(f.vel[1] / V, -1, 1)) : 0;
  let pitch = c.pitch, roll = c.roll, yaw = c.yaw;
  const auto = c.assist && !onGround;
  // v110.102: c.gamma is a flight-path angle to hold instead of level (+ climb); c.hold, below,
  // with a bank target (c.hold, radians, + right wing down) the stick-centred roll holds that bank, assist or not
  if ((auto || (c.hold !== undefined && !onGround)) && Math.abs(c.roll) < .05) roll = clamp(((c.hold ?? 0) - e.bank) * 1.4 - P * .35, -.55, .55);
  if (auto && Math.abs(c.pitch) < .05) {
    // hold the flight path level: aim for no climb or descent (gently), through a pitch rate
    const want = c.gamma ?? clamp((vs) * .012, -.12, .12), cur = Math.asin(clamp(-vs / Math.max(V, 20), -1, 1));
    pitch = clamp((want - cur) * 3.2 - Q * 1.1 + (1 / Math.max(.4, Math.cos(e.bank)) - 1) * .6, -.45, .55);
    if (d.fbw) pitch = pitch > 0 ? Math.min(pitch * .55, .18) : Math.max(pitch * 1.3, -.55);   // a fly-by-wire stick asks for g: gentle pulls (about 2.5 g), firmer pushes back to level
    // and it will not pull towards the stall: near it the nose goes down instead
    const near = liftCoef(d, alpha, f.flap).aS - 6 * DEG; if (alpha > near) pitch = Math.min(pitch, -(alpha - near) * (d.fbw ? 1.5 : 5) - Q * 1.5);
  }
  // with the assist on, the pilot's own pull is held short of a tail strike (near the ground) and of the stall
  if (c.assist && pitch > 0) {
    const low = -f.pos[2] < d.cgH * 2.5, nose = (d.tail - 2.5) * DEG, near = liftCoef(d, alpha, f.flap).aS - 5 * DEG;
    if (low) pitch = Math.min(pitch, (nose - e.pitch) * 4 - Q * 1.8);
    if (V > 12 && !onGround) pitch = Math.min(pitch, (near - alpha) * (d.fbw ? 1.5 : 5) - Q * 1.2 + (d.fbw ? .1 : .25));
  }
  let de, da;
  if (d.fbw && !onGround) {
    const n = 1 + (pitch >= 0 ? pitch * (d.nMax - 1) : pitch * 3), level = Math.cos(e.pitch) * Math.cos(e.bank);
    let qc = (n - level) * G / Math.max(V, 60);
    const lim = Math.min(d.aLim * DEG, liftCoef(d, alpha, f.flap).aS - 1.5 * DEG);   // the limiter holds it short of the stall if (alpha > lim - 5 * DEG) qc = Math.min(qc, (lim - alpha) * 2.2);
    const err = qc - Q; f.integ = clamp(f.integ + err * dt * 2.5, -.7, .7);
    de = clamp(err * 2.2 + f.integ - f.trim, -1, 1);
    const pc = roll * d.pMax; da = clamp((pc - P) * .55 + pc * -d.Clp * d.b / (2 * Math.max(V, 60)) / d.Clda, -1, 1);
  } else { de = clamp(pitch, -1, 1); da = clamp(roll, -1, 1); f.integ = 0; }
  // the yaw damper and turn coordination: jets and the airliner always; the Cessna only with the assist
  let dr = yaw;
  if (!onGround && (c.assist || !d.power)) dr = clamp(yaw + (R - Math.sin(e.bank) * Math.cos(e.pitch) * G / Math.max(V, 30)) * -1.6 + beta * 1.2, -1, 1);
  const rate = d.fbw ? 8 : d.power ? 4 : 3.5, move = (x, t) => x + clamp(t - x, -rate * dt, rate * dt);
  f.de = move(f.de, de); f.da = move(f.da, da); f.dr = move(f.dr, dr);
}

/* One frame. p carries x, y, z, heading, pitch, roll, v, throttle, onGround (written), and flap (0, .5, 1), gearDown,
 * assist, trim. inp: gas / reverse (throttle up / down), pitch (+ nose up), roll (+ right), yaw (+ right), steer, brake.
 * W: ground(x, z), top(x, z), rough(x, z). Returns null, { crash }, { hit, speed } or { landed: { sink, speed, roll } }. */
export function fly(p, s, d, inp, dt, W) {
  let f = p.fm;
  if (!f || (f.out && (Math.abs(f.out[0] - p.x) > .01 || Math.abs(f.out[1] - p.y) > .01 || Math.abs(f.out[2] - p.z) > .01 || Math.abs(f.out[3] - p.v) > .01 || Math.abs(f.out[4] - p.pitch) > .001))) {
    f = p.fm = init(p, s, d);
    f.wheels = WHEELS(d); f.hull = HULL(d, s);
    f.I = [d.m * (.25 * d.b / 2) ** 2 * 1.4, d.m * (.38 * s.L / 2) ** 2 * (d.power ? 1.5 : 1), d.m * (.39 * (d.b + s.L) / 4) ** 2 * 1.2];
    if (p.onGround) f.pos[2] += .09;   // settle on the wheels
  }
  p.throttle = clamp((p.throttle || 0) + ((inp.gas || 0) - (inp.reverse || 0)) * dt * (s.type === 'airliner' ? .35 : .6), 0, 1);
  f.trim = clamp(f.trim + (inp.trim || 0) * dt * .18, -.9, .9);
  const gearWant = d.fixed || p.onGround || p.gearDown !== false ? 1 : 0; f.gear = clamp(f.gear + (gearWant ? 1 : -1) * dt / 1.6, 0, 1);
  f.flap += clamp((p.flap || 0) - f.flap, -dt * .2, dt * .2);
  const c = { throttle: p.throttle, pitch: clamp(inp.pitch || 0, -1, 1), roll: clamp(inp.roll || 0, -1, 1), yaw: clamp(inp.yaw || 0, -1, 1), hold: inp.hold, gamma: inp.gamma, steer: clamp(inp.steer ?? (inp.yaw || inp.roll || 0), -1, 1),
    brake: inp.brake ? 1 : (p.onGround && inp.reverse && p.throttle < .05 ? 1 : 0), assist: p.assist !== false };
  const n = Math.max(1, Math.ceil(dt / (1 / 240))), h = dt / n;
  let ev = {}, landed = null, crash = null;
  for (let i = 0; i < n && !crash; i++) {
    const sink = rot(f.q, f.vel)[2], bankBefore = euler(f.q).bank;
    controls(f, d, c, h, p.onGround);
    ev = {}; step(f, d, s, c, h, { rough: W.rough(-f.pos[1], f.pos[0]) }, ev);
    if (ev.main && f.air > 1) {
      landed = { sink: Math.max(0, sink), speed: ev.V, roll: -bankBefore };
      if (sink > d.sinkMax) crash = 'a hard landing'; else if (Math.abs(bankBefore) > 14 * DEG) crash = 'a wing on the ground';
    }
    if (ev.crash && !crash) crash = ev.crash;
    f.air = ev.touch ? 0 : f.air + h;
    p.onGround = ev.touch > 0 ? true : f.air > .15 ? false : p.onGround;
  }
  // write the game's view of it
  const e = euler(f.q), off = rot(f.q, [cgZ(d), 0, -d.cgH]), origin = [f.pos[0] - off[0], f.pos[1] - off[1], f.pos[2] - off[2]], world = rot(f.q, f.vel);
  p.x = -origin[1]; p.z = origin[0]; p.y = p.onGround ? Math.max(0, -origin[2]) : -origin[2];
  p.heading = -e.yaw; p.pitch = e.pitch; p.roll = -e.bank; p.v = Math.hypot(...f.vel); p.sink = world[2];
  p.alpha = ev.alpha ?? 0; p.nz = ev.nz ?? 1; p.stalled = !p.onGround && (ev.stalled > .05); p.warn = !p.onGround && ev.alpha > ev.aS - 4 * DEG; p.scrape = !!ev.scrape;
  p.flapPos = f.flap; p.gearPos = f.gear; p.trim = f.trim; p.surf = { de: f.de, da: f.da, dr: f.dr }; p.spool = f.spool;
  f.out = [p.x, p.y, p.z, p.v, p.pitch];
  if (crash) return { crash };
  // buildings: under the aircraft in the air; ahead of the nose and wing tips while taxiing
  const ground = W.top(p.x, p.z);
  if (!p.onGround && ground > 1 && p.y < ground) return { crash: 'a building' };
  if (p.onGround && p.v < 60) {
    const fw = [Math.sin(p.heading), Math.cos(p.heading)], r = [Math.cos(p.heading), -Math.sin(p.heading)], ahead = p.v * dt + .3;
    const probes = [[0, s.L / 2 + ahead, .4], [s.span / 2, ahead, s.H * .3], [-s.span / 2, ahead, s.H * .3]];
    if (p.v > .05 && probes.some(([a, b, clear]) => W.top(p.x + r[0] * a + fw[0] * b, p.z + r[1] * a + fw[1] * b) > clear)) {
      const speed = p.v; f.vel = [0, 0, 0]; f.w = [0, 0, 0]; p.v = 0; f.out[3] = 0; return { hit: speed > 12 ? 'crash' : 'bump', speed };
    }
  }
  return landed ? { landed } : null;
}
