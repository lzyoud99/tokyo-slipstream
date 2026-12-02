/* Claude: body panels, damage states and debris (pure JS: playcanvas-vehicles.mjs builds the meshes, the Node tests
 * check the logic). v110.41 replaces the old "squish" (one dent field over the whole car) with local panel damage.
 *
 * Panels. The model's painted shell is one surface; each face is assigned to a panel by where it sits on the car,
 * measured from the car itself (axles, wheel radius, windscreen base = beltline, rear glass, half width):
 *   bumperF, bumperR   the nose and tail below the beltline, ahead of / behind the wheels
 *   hood, lidR         the upper deck ahead of the windscreen / behind the rear glass (front or rear engine cover)
 *   fenderFL/FR/RL/RR  the sides over the wheels
 *   doorL, doorR       the sides between the wheels, up to the window line (their glass with them)
 *   shell              everything else (roof, pillars, sills, floor, glass): it stays on the car
 * Body frame: +x = the car's left, +z forward, y up.
 *
 * Damage. Every hit lands on the panel nearest the impact point (and a little on its neighbours), scaled by the
 * impulse (N s) against the panel's strength. hp 1 -> intact; < 0.9 scraped; < 0.65 dented; < 0.35 loose (it
 * sags on its hinge and rattles); <= 0 torn off (becomes debris). A light parking scrape (< 2.5 kN s) only scrapes.
 * Hits also wear the mechanicals: the engine (where the engine is), the drivetrain, and the suspension corner
 * nearest the hit (steering pull, lost grip). Engine at 0 stalls the car: it coasts and brakes normally. A dead
 * engine smoulders; a further heavy hit, or a fire left burning, can end in a rare catastrophic explosion. */
export const PANELS = ['bumperF', 'hood', 'fenderFL', 'fenderFR', 'doorL', 'doorR', 'fenderRL', 'fenderRR', 'lidR', 'bumperR'];
export const ENGINE = { f1: 'mid', corvette: 'mid', porsche: 'rear', rennsport: 'rear', revuelto: 'mid', chiron: 'mid', jesko: 'mid', zonda: 'mid', gt40: 'mid', delorean: 'rear', beetle: 'rear', roadster: 'ev', hummerev: 'ev', golfcart: 'ev', tank: 'rear' };   // others: front
/* v110.47: about 2.6x sturdier than before. Impulse j ~ mass x speed change: a 1.5 t car into a wall at 50 km/h is
 * ~21 kN s, which now dents the bumper (it used to leave it hanging); it takes a 100 km/h hit to work a panel loose and
 * repeated heavy hits (or one very big one) to tear it off. Doors hang on two hinges and a latch: the toughest. */
const STRENGTH = { bumperF: 78000, bumperR: 78000, hood: 68000, lidR: 68000, fenderFL: 64000, fenderFR: 64000, fenderRL: 68000, fenderRR: 68000, doorL: 82000, doorR: 82000 };

/* geometry of the car for the classifier: from the model bounds, the measured wheels and the cockpit fit */
export function panelFrame(model, wheels, fit) {
  const b = model.bounds, zs = wheels.map(w => w.center[2]), R = Math.max(...wheels.map(w => w.R || .33));
  let rgZ = b.min[2] + .9, rgY = 1;      // rear glass base: the lowest point of backward-facing glass
  for (const p of model.parts) { if (p.material !== 'glass' || p.component === 'lamp' || p.component === 'mirror') continue;
    for (const f of p.faces) { const n = f.normal || [0, 0, 0]; if (n[2] > -.3) continue; for (const i of f.i) { const v = p.v[i]; if (v[1] > .5 && v[1] < rgY + .3 && Math.abs(v[0]) < fit.halfW * .7) { if (v[1] < rgY || rgY === 1) { rgY = v[1]; rgZ = v[2]; } } } } }
  const fz = Math.max(...zs), rz = Math.min(...zs), belt = Math.min(fit.wsY || .9, rgY);
  return { fz, rz, R, belt, wsZ: fit.wsZ, rgZ: Math.min(rgZ, fit.wsZ - .6), halfW: fit.halfW, zMax: b.max[2], zMin: b.min[2], roof: fit.roof || b.max[1],
    doorF: Math.min(fit.wsZ + .05, fz - R * 1.15), doorR: Math.max(rz + R * 1.15, fit.wsZ - Math.max(1.05, (fz - rz) * .5)) };
}
/* which panel a face (centroid c, normal n) belongs to; null = the shell */
export function panelOf(c, n, F) {
  const [x, y, z] = c, side = x >= 0 ? 'L' : 'R', sideFace = Math.abs(n[0]) > .45, low = y < F.belt * .82;
  if (y > F.roof - .06) return null;                                                       // roof
  if (z > F.fz + F.R * .95 && (low || n[2] > .55)) return 'bumperF';
  if (z < F.rz - F.R * .95 && (low || n[2] < -.55)) return 'bumperR';
  if (!sideFace && n[1] > .3 && y > F.belt * .7 && Math.abs(x) < F.halfW * .86) {
    if (z > F.wsZ - .02) return 'hood';
    if (z < F.rgZ + .02) return 'lidR';
    return null;                                                                            // roof / tonneau between
  }
  if (sideFace && y > F.R * .55) {
    // v110.45: the windscreen and rear pillars above the beltline stay on the body (they are not fender metal), and the
    // door takes its whole window frame up to the roof rail (no frame slivers left hanging when it comes off)
    const pillar = y > F.belt + .08;
    if (z > F.doorF) return pillar ? null : z > F.fz + F.R * 1.05 ? 'bumperF' : 'fender' + 'F' + side;
    if (z < F.doorR) return pillar ? null : z < F.rz - F.R * 1.05 ? 'bumperR' : 'fender' + 'R' + side;
    return 'door' + side;
  }
  return null;
}

/* the damage state of one car */
export function makeDamage(carId, panelCentroids = {}) {
  const panels = Object.fromEntries(PANELS.map(p => [p, { hp: 1, state: 'ok', c: panelCentroids[p] || null }]));
  return { carId, layout: ENGINE[carId] || 'front', panels, engine: 1, drivetrain: 1, susp: [1, 1, 1, 1], burning: 0, smoke: 0, destroyed: false, stalled: false, log: [] };
}
const stateOf = hp => hp <= 0 ? 'off' : hp < .35 ? 'loose' : hp < .65 ? 'dented' : hp < .9 ? 'scraped' : 'ok';
/* a hit at (lx, lz) in the body frame with impulse j (N s); corners: [[x, z] x4] wheel positions (suspension). Returns
 * the events: [{ kind: 'panel', panel, from, to } | { kind: 'engine', to } | { kind: 'stall' } | { kind: 'fire' } | { kind: 'explode' }] */
export function applyHit(D, lx, lz, j, corners = []) {
  if (D.destroyed) return [];
  const ev = [];
  if (j < 2500) {                                                                           // a parking scrape: paint only
    const p = nearestPanel(D, lx, lz); if (p) { const P = D.panels[p]; const was = P.state; P.hp = Math.max(.75, P.hp - Math.max(.11, j / 12000)); P.state = stateOf(P.hp); if (P.state !== was) ev.push({ kind: 'panel', panel: p, from: was, to: P.state }); }
    return ev;
  }
  // the panel hit hardest, and its neighbours within 0.9 m a little
  const ranked = PANELS.filter(p => D.panels[p].c && D.panels[p].state !== 'off').map(p => [p, Math.hypot(D.panels[p].c[0] - lx, D.panels[p].c[2] - lz)]).sort((a, b) => a[1] - b[1]);
  ranked.forEach(([p, d], k) => {
    const share = k === 0 ? 1 : d < .9 ? .35 : 0; if (!share) return;
    const P = D.panels[p], was = P.state;
    P.hp = Math.max(-.01, P.hp - j * share / STRENGTH[p]); P.state = stateOf(P.hp);
    if (P.state !== was) ev.push({ kind: 'panel', panel: p, from: was, to: P.state });
  });
  // the engine sits under the hood (front), the rear lid (rear / mid); EVs have motors at both axles
  // how much reaches the engine depends on how close the hit is to it: full at the engine's end of the car, a third at
  // the doors, little from the far end (EVs have motors at both axles)
  const toFront = Math.max(.1, Math.min(1, (lz + .6) / 2.2)), toRear = Math.max(.1, Math.min(1, (-lz + .6) / 2.2));
  const toEngine = D.layout === 'front' ? toFront : D.layout === 'ev' ? .45 : toRear;
  const e0 = D.engine; D.engine = Math.max(0, D.engine - j * toEngine / 95000); D.drivetrain = Math.max(0, D.drivetrain - j / 260000);
  if (corners.length) { let bi = 0, bd = 1e9; corners.forEach(([x, z], i) => { const d = Math.hypot(x - lx, z - lz); if (d < bd) { bd = d; bi = i; } }); D.susp[bi] = Math.max(0, D.susp[bi] - j / 70000); }
  if (Math.floor(e0 * 4) !== Math.floor(D.engine * 4) && D.engine > 0) ev.push({ kind: 'engine', to: D.engine });
  if (D.engine <= 0 && !D.stalled) { D.stalled = true; ev.push({ kind: 'stall' }); }
  // a dead engine hit hard again catches fire; a very heavy hit on a burning or dead car can explode it
  if (D.stalled && !D.burning && j > 26000) { D.burning = .001; ev.push({ kind: 'fire' }); }
  if (D.stalled && j > 62000 && (D.burning || D.engine <= 0)) { D.destroyed = true; ev.push({ kind: 'explode' }); }
  return ev;
}
/* time passes: a fire burns for up to 14 s and then the car explodes; a stalled engine smokes */
export function tickDamage(D, dt) {
  if (D.destroyed) return [];
  D.smoke = D.engine < .25 ? Math.min(1, (.25 - D.engine) * 4) : 0;
  if (D.burning) { D.burning += dt; if (D.burning > 14) { D.destroyed = true; return [{ kind: 'explode' }]; } }
  return [];
}
function nearestPanel(D, lx, lz) { let best = null, bd = 1e9; for (const p of PANELS) { const c = D.panels[p].c; if (!c || D.panels[p].state === 'off') continue; const d = Math.hypot(c[0] - lx, c[2] - lz); if (d < bd) { bd = d; best = p; } } return best; }
/* what the physics should see: drive power, grip (worst suspension corner) and steering pull */
export function damageEffects(D) {
  const power = D.destroyed || D.stalled ? 0 : Math.min(1, .3 + .7 * D.engine) * Math.min(1, .45 + .55 * D.drivetrain);
  const worst = Math.min(...D.susp), pull = (D.susp[1] + D.susp[3] - D.susp[0] - D.susp[2]) * .02;   // left-right imbalance
  return { power, grip: .55 + .45 * worst, pull, dead: D.destroyed || D.stalled };
}

/* debris: a detached panel as a rigid body (position, velocity, orientation as Euler rates), bouncing and sliding on
 * the ground (groundAt), stopped by walls (solid), settling; the renderer copies pos / rot to the entity */
export function makeDebris(pos, vel, size) {
  return { p: pos.slice(), v: vel.slice(), r: [0, 0, 0], w: [(Math.random() - .5) * 8, (Math.random() - .5) * 6, (Math.random() - .5) * 8], size, still: 0, settled: false, age: 0 };
}
export function stepDebris(d, dt, { groundAt = () => 0, solid = () => false } = {}) {
  if (d.settled) return d;
  const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
  for (let k = 0; k < n; k++) {
    d.v[1] -= 9.81 * h;
    const nx = d.p[0] + d.v[0] * h, nz = d.p[2] + d.v[2] * h;
    if (solid(nx, nz)) { d.v[0] *= -.2; d.v[2] *= -.2; } else { d.p[0] = nx; d.p[2] = nz; }
    d.p[1] += d.v[1] * h;
    for (let i = 0; i < 3; i++) d.r[i] += d.w[i] * h;
    const floor = groundAt(d.p[0], d.p[2]) + d.size[1] / 2 + .01;
    if (d.p[1] < floor) {
      d.p[1] = floor;
      if (d.v[1] < -1.2) d.v[1] *= -.28; else d.v[1] = 0;
      const fr = Math.exp(-h * 6); d.v[0] *= fr; d.v[2] *= fr; for (let i = 0; i < 3; i++) d.w[i] *= Math.exp(-h * 5);
      // lying flat: settle the tilt towards the nearest face-down / face-up
      d.r[0] += (Math.round(d.r[0] / Math.PI) * Math.PI - d.r[0]) * Math.min(1, h * 4); d.r[2] += (Math.round(d.r[2] / Math.PI) * Math.PI - d.r[2]) * Math.min(1, h * 4);
    }
  }
  d.age += dt;
  const sp = Math.hypot(...d.v) + Math.hypot(...d.w) * .2;
  d.still = sp < .15 ? d.still + dt : 0; d.settled = d.still > .8 || d.age > 30;
  return d;
}
