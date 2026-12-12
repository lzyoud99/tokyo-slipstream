/* Claude: independent-wheel suspension and weight transfer (v110.39), shared by the Grove sandbox and the Bayshore run.
 * The sprung body is a rigid chassis with three degrees of freedom over the ground frame - heave (h, m, + up),
 * pitch (p, rad, + nose down) and roll (r, rad, + right side down / left side up) - carried by four corners.
 * Each corner is a spring and damper between the body and its wheel; the wheel rides the ground under it (heightAt)
 * within its travel: compression up to the bump stop (a stiff progressive stop when it bottoms out), droop down to
 * the limit (past it the wheel leaves the ground and carries no load). The driving accelerations load the body
 * through its centre of gravity: braking dives the nose, acceleration squats the tail, cornering rolls it outward;
 * an anti-roll bar stiffens roll only. Mass, CG height, wheelbase, track, spring rate (as a ride frequency), damping
 * ratio, ride height and travel come from the vehicle class, so a Rennsport, a road car, an SUV and a pickup differ.
 * Integrated at 1/240 s. Body frame: +x is the car's left, +z forward, y up (playcanvas-vehicles.mjs rigs).
 * Outputs per frame: heave / pitch / roll for the body pivot, each wheel's height in the ground frame (travel), the
 * normal load on each corner (N), how many wheels touch, and events (bottomed out, landed). */
const G = 9.81, H = 1 / 240;
// ride frequency (Hz), damping ratio, CG height (m), travel (bump, droop, m), anti-roll (share of roll stiffness added)
// v110.48: damped close to critical (0.7-0.85) with firmer springs and anti-roll bars: the body settles into a turn or
// a launch and stays there instead of rocking back and forth (it used to run 0.35-0.62, visibly oscillating)
export const CHASSIS = {
  track:  { hz: 2.9, zeta: .85, cg: .42, bump: .055, droop: .06, arb: 1.3 },  // Rennsport, GT cars: stiff, short travel
  sport:  { hz: 2.4, zeta: .8, cg: .48, bump: .075, droop: .08, arb: 1.0 },   // 911, Corvette, GT-R, Supra, AMG ...
  road:   { hz: 1.85, zeta: .75, cg: .55, bump: .10, droop: .10, arb: .75 },  // hatches, saloons, traffic
  muscle: { hz: 1.8, zeta: .72, cg: .55, bump: .09, droop: .10, arb: .65 },   // Mustang, Hellcat: still the softest cars
  suv:    { hz: 1.65, zeta: .72, cg: .78, bump: .13, droop: .13, arb: .85 },  // RS Q8, G63: tall, rolls more
  truck:  { hz: 1.45, zeta: .7, cg: .85, bump: .19, droop: .2, arb: .6 },     // Raptor: long travel, soft
  heavy:  { hz: 2.0, zeta: .8, cg: .7, bump: .09, droop: .09, arb: 1.1 },     // Batmobile, armoured
  bike:   { hz: 1.9, zeta: .5, cg: .6, bump: .12, droop: .1, arb: 0 }
};
export const CLASS_OF = { rennsport: 'track', porsche: 'sport', corvette: 'sport', gtr: 'sport', supra: 'sport', amg: 'sport', revuelto: 'track', chiron: 'track',
  jesko: 'track', zonda: 'track', gt40: 'track', c6z06: 'sport', g35: 'road', delorean: 'road', beetle: 'road', camaro: 'muscle', roadster: 'sport', miata: 'sport', civic: 'road', mustang: 'muscle', hellcat: 'muscle', rsq8: 'suv', g63: 'suv', raptor: 'truck',
  batmobile: 'heavy', ninja: 'bike',
  f150: 'truck', towtruck: 'truck', schoolbus: 'truck', jeep: 'suv', bronco: 'suv', hummerev: 'truck', limo: 'heavy', paddywagon: 'truck', coachcar: 'suv', lowrider: 'muscle', golfcart: 'road', tank: 'heavy',
  scooter: 'bike', onewheel: 'bike', vespa_pizza: 'bike', hamster: 'bike', gokart: 'track', gokart_weighted: 'track', baller: 'road',
  prime: 'truck', mcqueen: 'track', parkedcar: 'sport', mysterymachine: 'road', tcar: 'track', ghostrider: 'bike' };

/* corners: [[x, z], ...] wheel contact points in the body frame (FL, FR, RL, RR order is not required) */
export function makeSuspension({ mass = 1400, corners, cls = 'road', overrides = {} }) {
  const C = { ...(CHASSIS[cls] || CHASSIS.road), ...overrides };
  const n = corners.length, mc = mass / n, w = 2 * Math.PI * C.hz;
  const k = mc * w * w, c = 2 * C.zeta * Math.sqrt(k * mc);
  const xs = corners.map(q => q[0]), zs = corners.map(q => q[1]);
  const track = Math.max(.3, Math.max(...xs) - Math.min(...xs)), wb = Math.max(.5, Math.max(...zs) - Math.min(...zs));
  const Ip = mass * (wb * wb + .8) / 12 * 1.3, Ir = mass * (track * track + .8) / 12 * 1.4;
  const sag = mc * G / k;                                          // static compression at rest
  return { C, mass, corners, k, c, Ip, Ir, sag, kArb: C.arb * k * track * track / 2,
    h: 0, vh: 0, p: 0, vp: 0, r: 0, vr: 0, comp: corners.map(() => sag), wheelY: corners.map(() => 0), load: corners.map(() => mc * G),
    contact: n, airborne: false, bottomed: 0, landed: 0, lastBase: null };
}

/* one frame. inp: { x, z, heading, base (the chassis frame's height above the world: 0 on the road, the jets' altitude
 * in flight), long (m/s2, + forward), lat (m/s2, + towards the car's left), heightAt(x, z) } */
export function stepSuspension(S, inp, dt) {
  const { C } = S, sh = Math.sin(inp.heading), ch = Math.cos(inp.heading), base = inp.base || 0;
  // carried by the jets (base above its floor): the body eases back to neutral and the wheels hang at full droop;
  // touching down hands the descent speed to the body, so a landing compresses (or bottoms) the springs
  const vBase = S.lastBase !== null && dt > 0 ? (base - S.lastBase) / dt : 0; S.lastBase = base;
  if (inp.flying) {
    const k = 1 - Math.exp(-dt * 5); S.h -= S.h * k; S.p -= S.p * k; S.r -= S.r * k; S.vh = S.vp = S.vr = 0;
    S.wheelY = S.corners.map(() => S.h - C.droop); S.load = S.corners.map(() => 0); S.contact = 0; S.landed = 0; S.bottomed = 0;
    S.airborne = true; S.vFall = Math.min(0, vBase); return S;
  }
  if (S.airborne && S.vFall) { S.vh = Math.min(S.vh, S.vFall); S.vFall = 0; }
  // the tyre is round, not a point: the ground it rests on is the highest point under its profile along the
  // direction of travel (a kerb is climbed over ~0.25 m, as a 0.33 m tyre rolls up it), and the rubber gives a
  // little (a short low-pass), so a step is a firm jolt rather than a launch
  const R0 = S.tyreR || .33, offs = [-.24, -.12, 0, .12, .24], drop = offs.map(d => R0 - Math.sqrt(R0 * R0 - d * d));
  const target = S.corners.map(([lx, lz]) => {
    if (!inp.heightAt) return -base;
    const cx = inp.x + ch * lx + sh * lz, cz = inp.z - sh * lx + ch * lz; let g = -1e9;
    for (let k = 0; k < offs.length; k++) g = Math.max(g, inp.heightAt(cx + sh * offs[k], cz + ch * offs[k]) - drop[k]);
    return g - base;
  });
  S.tyreG = S.tyreG || target.slice();
  const ground = target.map((g, i) => (S.tyreG[i] += (g - S.tyreG[i]) * Math.min(1, dt * 45)));
  const n = Math.max(1, Math.round(dt / H)), hdt = dt / n;
  const mExt = S.mass * (inp.long || 0) * C.cg, rExt = S.mass * (inp.lat || 0) * C.cg;
  let bottomed = 0, contacts = 0;
  for (let it = 0; it < n; it++) {
    let F = -S.mass * G, Mp = -mExt, Mr = rExt - S.kArb * S.r - S.kArb * .08 * S.vr;
    contacts = 0;
    for (let i = 0; i < S.corners.length; i++) {
      const [lx, lz] = S.corners[i];
      const body = S.h - lz * S.p + lx * S.r, vbody = S.vh - lz * S.vp + lx * S.vr;    // corner height and speed vs its rest point
      let comp = S.sag + ground[i] - body;                                              // spring compression
      let f = 0;
      if (comp > 0) {
        f = S.k * comp - S.c * (vbody - 0);
        if (comp > S.sag + C.bump) { const over = comp - S.sag - C.bump; f += S.k * (3 + 40 * over) * over + S.c * Math.max(0, -vbody); bottomed = Math.max(bottomed, over); }   // progressive bump stop
        f = Math.max(0, f); if (f > 0) contacts++;
        S.wheelY[i] = ground[i];
      } else S.wheelY[i] = Math.max(ground[i], body - S.sag - C.droop * 0);
      // droop limit: the wheel hangs at most C.droop below its rest point; beyond, it leaves the ground
      if (body - ground[i] > S.sag + C.droop) { if (f > 0) contacts--; f = 0; S.wheelY[i] = body - C.droop; }
      S.comp[i] = comp; S.load[i] = f;
      F += f; Mp += -lz * f; Mr += lx * f;
    }
    S.vh += F / S.mass * hdt; S.vp += Mp / S.Ip * hdt; S.vr += Mr / S.Ir * hdt;
    S.h += S.vh * hdt; S.p += S.vp * hdt; S.r += S.vr * hdt;
    // never through the ground: the body cannot sink past full bump on every wheel
    const floorH = Math.min(...ground) - C.bump * 1.6;
    if (S.h < floorH) { S.h = floorH; if (S.vh < 0) S.vh = 0; }
    S.p = Math.max(-.25, Math.min(.25, S.p)); S.r = Math.max(-.3, Math.min(.3, S.r));
  }
  const was = S.airborne; S.contact = Math.max(0, contacts); S.airborne = contacts === 0;
  S.landed = was && !S.airborne ? 1 : 0; S.bottomed = bottomed;
  return S;
}
/* body pose for the rig (heave relative to rest, pitch, roll) and each wheel's height in the chassis frame */
export const suspensionPose = S => ({ heave: S.h, pitch: S.p, roll: S.r, travel: S.wheelY.slice() });
/* the share of the tyres' grip available: wheels in the air carry no load */
export const gripShare = S => Math.min(1, S.load.reduce((a, b) => a + b, 0) / (S.mass * G)) * (S.contact / S.corners.length) ** .5;

/* The rig's suspension, built once per rig from its measured wheel positions, mass and class, and stepped each frame
 * from the physics state: longitudinal acceleration (state.longAccel), lateral (speed x yaw rate: + to the left),
 * the ground under each wheel (opts.heightAt) and the jets (opts.base / opts.flying). Returns the pose for poseRig
 * (body heave, pitch, roll and each wheel's height, in rig.wheels order) and leaves state.suspGrip (the share of
 * the tyres' grip available while wheels are light or in the air) and state.suspEvent (bottomed / landed). */
export function rigSuspension(rig, state, dt, opts = {}) {
  if (rig.bike || !rig.wheels?.length) return null;
  if (!rig.susp) rig.susp = makeSuspension({ mass: rig.mass || 1400, cls: CLASS_OF[rig.carId] || 'road', corners: rig.wheels.map(w => [w.center[0], w.center[2]]), overrides: rig.suspTune || {} });   // suspTune: garage upgrades
  const S = rig.susp, long = state.longAccel || 0, lat = (state.speed || 0) * (state.yawRate || 0);
  // contacts with walls and traffic jolt the body (an impulse into heave and roll)
  if ((state.contacts || 0) > (S.lastContacts || 0)) { const j = Math.min(1, (state.lastImpact || 3000) / 20000); S.vh += .25 * j; S.vr += (Math.random() - .5) * 1.2 * j; }
  S.lastContacts = state.contacts || 0;
  stepSuspension(S, { x: state.x, z: state.z, heading: state.heading, base: opts.base || 0, flying: !!opts.flying, heightAt: opts.heightAt,
    long: Math.max(-14, Math.min(14, long)), lat: Math.max(-14, Math.min(14, lat)) }, Math.min(.05, Math.max(0, dt)));
  state.suspGrip = S.airborne ? 0 : Math.max(.25, gripShare(S));
  state.suspEvent = S.landed ? 'landed' : S.bottomed > .005 ? 'bottomed' : null;
  return { heave: S.h, pitch: S.p, roll: S.r, travel: S.wheelY.slice() };
}
