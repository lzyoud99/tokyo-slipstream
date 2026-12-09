/* v110.100: aircraft and boats as modes of their own (QA pass on v110.90).
 *  - modeUI: the HUD, the desktop key strip and the touch buttons say what they do in the aircraft, on a motorboat, on a
 *    sailboat and on the F1 circuits (no GAS / DRIFT / OVERBOOST labels there). A Fish button appears on the water.
 *  - landingGrade: the takeoff-and-landing challenge's feedback (alignment, touchdown speed, sink rate)
 *  - buoyCourse: an optional buoy course from the launch point: an upwind mark, a reaching mark, back to the start
 *  - buildWake: a speed-dependent wake and bow spray behind motorboats
 * The pure parts (landingGrade, buoyMarks, buoyStep, approachGuide) are tested in Node (tools/grove/craft-ui-test.mjs). */

/* ---- mode UI ---------------------------------------------------------------------------------------------------- */
const K = k => `<kbd>${k}</kbd>`;
export const MODE_UI = {
  car: null,
  plane: { speed: 'AIRSPEED', unit: 'KN', keys: [`${K('W')}${K('S')} THROTTLE`, `${K('SPACE')} PULL ${K('SHIFT')} PUSH`, `${K('A')}${K('D')} ROLL`, `${K('Z')}${K('X')} RUDDER`, `${K('V')} FLAPS`, `${K('K')} GEAR`, `${K('B')} BRAKES`, `${K('L')} ASSIST`, `${K('C')} VIEW`],
    touch: { gas: 'Throttle +', reverse: 'Throttle −', lift: 'Flaps', handbrake: 'Brakes', boost: 'Assist', use: 'Exit', fish: null }, stick: 'pull down: nose up' },
  boat: { speed: 'SPEED', unit: 'KN', keys: [`${K('W')} THROTTLE`, `${K('S')} ASTERN`, `${K('A')}${K('D')} HELM`, `${K('SPACE')} FISH (STOPPED)`, `${K('C')} VIEW`, `${K('E')} BACK TO THE CAR`],
    touch: { gas: 'Throttle', reverse: 'Astern', lift: null, handbrake: null, boost: null, use: 'Exit', fish: 'Fish' }, stick: 'helm' },
  sail: { speed: 'SPEED', unit: 'KN', keys: [`${K('W')} SHEET IN`, `${K('S')} EASE OUT`, `${K('A')}${K('D')} HELM`, `${K('SPACE')} FISH (STOPPED)`, `${K('C')} VIEW`, `${K('E')} BACK TO THE CAR`],
    touch: { gas: 'Sheet in', reverse: 'Ease out', lift: null, handbrake: null, boost: null, use: 'Exit', fish: 'Fish' }, stick: 'helm' },
  wake: { speed: 'SPEED', unit: 'KM/H', keys: [`${K('A')}${K('D')} CARVE`, `${K('SPACE')} HOP`, `${K('C')} VIEW`],
    touch: { gas: null, reverse: null, lift: 'Hop', handbrake: null, boost: null, use: null, fish: null }, stick: 'carve' },
  f1: { speed: 'SPEED', unit: null, keys: [`${K('W')} THROTTLE`, `${K('S')} BRAKE`, `${K('A')}${K('D')} STEER`, `${K('R')} RESET (VOIDS THE LAP)`, `${K('C')} VIEW`, `${K('ESC')} MODES`],
    touch: { gas: 'Throttle', reverse: 'Brake', lift: null, handbrake: null, boost: null, use: null, fish: null }, stick: 'steer' }
};
// v110.102: the Cessna's own keys (the mouse steers); everything else about the plane mode is shared
MODE_UI.cessna = { ...MODE_UI.plane, keys: [`MOUSE STEER`, `${K('S')} PULL ${K('W')} PUSH`, `${K('A')}${K('D')} BANK`, `${K('SHIFT')}${K('CTRL')} THROTTLE`, `${K('Z')}${K('X')} RUDDER`, `${K('V')} FLAPS`, `${K('B')} BRAKES`, `${K('L')} ASSIST`, `${K('C')} VIEW`] };
export function modeUI(doc = document) {
  let last = null, strip = null;
  const label = doc.querySelector('.speed-wrap .hud-label'), car = label?.textContent || 'GROUND SPEED';
  const buttons = () => [...doc.querySelectorAll('.touch-pedals [data-drive]')];
  const defaults = new Map(buttons().map(b => [b, b.textContent]));
  return {
    apply(kind) {
      if (kind === last) return; last = kind; const M = MODE_UI[kind] || null, body = doc.body;
      for (const k of Object.keys(MODE_UI)) body.classList.toggle('vm-' + k, k === kind && !!MODE_UI[k]);
      body.classList.toggle('vm-craft', !!M);
      if (label) label.textContent = M?.speed || car;
      if (!strip) { strip = doc.createElement('div'); strip.className = 'desktop-controls mode-controls'; doc.querySelector('.bottom-hud .speed-wrap')?.after(strip); }
      strip.innerHTML = M ? M.keys.map(k => `<span>${k}</span>`).join('') : ''; strip.hidden = !M;
      for (const b of buttons()) { const t = M ? M.touch[b.dataset.drive] : b.dataset.drive === 'fish' ? null : defaults.get(b);
        b.hidden = t === null || (t === undefined && b.dataset.drive === 'fish'); if (t) b.textContent = t; }
    },
    get kind() { return last; } };
}

/* ---- the takeoff-and-landing challenge ------------------------------------------------------------------------- */
/* guidance on the approach: how far to the threshold, how far left/right of the centre line, above or below a 3 degree
 * glide slope. rw = { from: [x, z], to: [x, z] } (the landing direction is from -> to) */
export function approachGuide(rw, x, z, alt) {
  const dx = rw.to[0] - rw.from[0], dz = rw.to[1] - rw.from[1], L = Math.hypot(dx, dz), f = [dx / L, dz / L], r = [f[1], -f[0]];
  const along = (x - rw.from[0]) * f[0] + (z - rw.from[1]) * f[1], side = (x - rw.from[0]) * r[0] + (z - rw.from[1]) * r[1];
  const toGo = -along, slope = toGo > 0 ? toGo * Math.tan(3 * Math.PI / 180) : 0;
  return { toGo, side, onRunway: along >= 0 && along <= L && Math.abs(side) < 25, L, slopeErr: alt - slope, heading: Math.atan2(f[0], f[1]) };
}
/* touchdown feedback: lateral offset (m), heading error (rad), speed over the stall (m/s), sink (m/s) */
export function landingGrade({ side, angle, speed, sink, onRunway }, spec) {
  const notes = [], pts = [];
  if (!onRunway) return { score: 0, grade: 'Missed the runway', notes: ['Touched down off the runway'] };
  const a = Math.abs(side), h = Math.abs(angle) * 180 / Math.PI, over = speed / Math.max(1, spec.stall || 20), s = Math.abs(sink);
  pts.push(a < 3 ? 35 : a < 8 ? 25 : a < 15 ? 12 : 4); notes.push(a < 3 ? 'On the centre line' : `${a.toFixed(0)} m ${side > 0 ? 'left' : 'right'} of the centre line`);
  pts.push(h < 3 ? 15 : h < 8 ? 10 : 3); if (h >= 3) notes.push(`${h.toFixed(0)}° off the runway heading`);
  pts.push(over < 1.25 ? 25 : over < 1.5 ? 16 : 6); notes.push(over < 1.25 ? 'Good touchdown speed' : `Fast: ${Math.round(speed * 1.944)} kn`);
  pts.push(s < 1 ? 25 : s < 2 ? 18 : s < 3.2 ? 10 : 3); notes.push(s < 1 ? 'Smooth as butter' : s < 2 ? 'Smooth landing' : s < 3.2 ? 'Firm landing' : 'Hard landing');
  const score = pts.reduce((x, y) => x + y, 0);
  return { score, grade: score >= 90 ? 'Excellent' : score >= 70 ? 'Good' : score >= 45 ? 'Fair' : 'Rough', notes };
}

/* ---- the buoy course ------------------------------------------------------------------------------------------- */
/* marks round a start point: one upwind, one across the wind, then back through the start. wet(x, z) says open water.
 * Each mark is moved closer until it and a 14 m circle round it are water. */
export function buoyMarks(start, windFrom, wet, legs = [[0, 260], [Math.PI / 2, 220]]) {
  const open = (x, z) => { if (!wet(x, z)) return false; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; if (!wet(x + Math.cos(a) * 14, z + Math.sin(a) * 14)) return false; } return true; };
  const marks = []; let p = [start.x, start.z];
  for (const [off, dist] of legs) {
    let best = null;
    for (const turn of [0, .35, -.35, .7, -.7]) { const h = windFrom + off + turn; for (let d = dist; d >= 60 && !best; d -= 20) { const x = p[0] + Math.sin(h) * d, z = p[1] + Math.cos(h) * d; if (open(x, z)) best = [x, z]; } if (best) break; }
    if (!best) break; marks.push(best); p = best;
  }
  marks.push([start.x, start.z]);
  return marks;
}
/* c = { marks, i, t, done } ; rounding a mark = passing within R of it */
export function buoyStep(c, x, z, dt, R = 16) {
  if (c.done) return null; c.t += dt; const m = c.marks[c.i];
  if (Math.hypot(x - m[0], z - m[1]) < R) { c.i++; if (c.i >= c.marks.length) { c.done = true; return { type: 'finish', time: c.t }; } return { type: 'mark', n: c.i, of: c.marks.length }; }
  return null;
}

/* ---- wake and spray (PlayCanvas) ------------------------------------------------------------------------------- */
export function buildWake(app, { pc, Geometry, attach }) {
  const mat = new pc.StandardMaterial(); mat.diffuse.set(1, 1, 1); mat.emissive.set(.55, .6, .62); mat.opacity = .55; mat.blendType = pc.BLEND_NORMAL; mat.depthWrite = false; mat.useLighting = true; mat.update();
  const up = [0, 1, 0], g = new Geometry();
  // a V of two strips from the stern, unit length (scaled by speed), and a flat white trail between them
  for (const s of [1, -1]) g.polygon([[s * .5, 0, 0], [s * .5 + s * .35, 0, -1], [s * .5 + s * .5, 0, -1], [s * .5 + s * .12, 0, 0]].map(p => p), '#ffffff', [up, up, up, up]);
  g.polygon([[.35, 0, 0], [-.35, 0, 0], [-.6, 0, -1], [.6, 0, -1]], '#eef6f8', [up, up, up, up]);
  const spray = new Geometry(); for (let k = 0; k < 10; k++) { const s = k % 2 ? 1 : -1, z = -k * .12; spray.box(s * (.4 + k * .06), .1 + (k % 3) * .08, z, .18, .14, .18, '#ffffff'); }
  const root = new pc.Entity('Wake'); app.root.addChild(root); root.enabled = false;
  const trail = attach(app, 'Wake trail', [[g.mesh(app.graphicsDevice), mat]], root), bow = attach(app, 'Bow spray', [[spray.mesh(app.graphicsDevice), mat]], root);
  return { hide() { root.enabled = false; },
    update(B, y, t) {
      const b = B.b, u = Math.abs(b.u), on = u > 1.5 && !B.wake; root.enabled = on; if (!on) return;
      const L = B.spec.L, W = B.spec.B, len = Math.min(80, 6 + u * 2.6) * (B.spec.type === 'sail' ? .35 : 1), spread = W * (1 + b.plane * .6);
      root.setPosition(b.x, y + .03, b.z); root.setEulerAngles(0, b.heading * 180 / Math.PI, 0);
      trail.setLocalPosition(0, 0, -L / 2); trail.setLocalScale(spread, 1, len);
      const sp = B.spec.type === 'sail' ? 0 : Math.min(1, u / (B.spec.top * .6)) * (1 - b.plane * .55) + b.plane * .3;
      bow.enabled = sp > .15; bow.setLocalPosition(0, 0, L * .32); bow.setLocalScale(W * .5 * (1 + sp), .5 + sp * 1.4 + Math.sin(t * 9) * .1, 1 + sp);
    } };
}
/* orange buoys (PlayCanvas) */
export function buildBuoys(app, { pc, Geometry, attach, material }, marks, y) {
  const root = new pc.Entity('Buoy course'); app.root.addChild(root);
  marks.forEach((m, i) => { const g = new Geometry(), last = i === marks.length - 1;
    if (last) for (const s of [1, -1]) { g.beam([s * 9, 0, 0], [s * 9, 2.4, 0], .35, '#f2f2ee', 10); g.beam([s * 9, 2.4, 0], [s * 9, 3.0, 0], .3, '#2a8a3a', 10); }
    else { g.beam([0, -.2, 0], [0, 1.6, 0], .9, '#f07a1a', 14); g.beam([0, 1.6, 0], [0, 2.4, 0], .45, '#f07a1a', 12); g.beam([0, 2.4, 0], [0, 3.4, 0], .06, '#2a2d31', 6); }
    const e = attach(app, 'Buoy ' + i, [[g.mesh(app.graphicsDevice), material(.3)]], root); e.setPosition(m[0], y, m[1]); });
  return root;
}
