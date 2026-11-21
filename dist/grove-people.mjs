/* v110.46 people: one human builder for the pedestrians, the player on foot and the ragdolls' clothes.
 *
 *  makeLook(seed)                   a person: height 1.55-1.95 m, build, skin tone, hair (short, long, bun, buzz, curly,
 *                                   cap), top (tee, shirt, tank, dress), bottom (jeans, chinos, shorts, skirt), shoes
 *  humanParts(look)                 the body as jointed parts (pelvis, torso with neck and head, upper arms, forearms with
 *                                   hands, thighs, shins with feet), each built about its own joint
 *  buildHumanRig(pc, app, kit, look) an articulated person (10 meshes): pose(phase, speed, opts) walks, runs, jumps
 *  humanGeometry(Geometry, look)    the same person merged into one mesh in a mid-stride pose (distant pedestrians)
 *  gait(phase, speed, opts)         the joint angles (degrees) of the walk / run cycle, shared by both
 *
 * Proportions follow an adult of the given height (hip joint at 0.52 H, shoulders at 0.82 H, head 0.13 H). The person
 * faces +z; +x is their left. Pure geometry: Geometry / attach / material come in through `kit`. */
export const SKINS = ['#f1d0b5', '#e3b28f', '#c99572', '#a8714c', '#87553a', '#5f3a27'];
const HAIRS = ['#16110e', '#2a1d14', '#4a3527', '#7a5a3a', '#a8804f', '#d8b87a', '#8c8c8c'];
const TOPS = ['#e85d75', '#f2f2ee', '#3fa7a0', '#f0b84c', '#7a5cc4', '#2f6fd0', '#1f2a36', '#c4ef6a', '#ff8a5c', '#9aa5b1', '#b8323c', '#f4e7c8'];
const BOTTOMS = { jeans: ['#2f3e57', '#3a4f72', '#1f2633', '#5a6f8a'], chinos: ['#c9b48f', '#5a5146', '#2b2f36', '#8a7a62'], shorts: ['#2f3e57', '#c9b48f', '#e9e1cf', '#38404a', '#3fa7a0'], skirt: ['#1f2633', '#b8323c', '#e9e1cf', '#2f6fd0'] };
const SHOES = ['#f4f4f2', '#1b1b1d', '#5a3b26', '#d8d2c6', '#b8323c'];

export function makeLook(seed) {
  let s = (seed * 9301 + 49297) % 233280 || 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(r() * a.length)];
  const female = r() < .5;
  const height = female ? 1.56 + r() * .2 : 1.66 + r() * .24, build = .9 + r() * .25;
  const topKind = female ? pick(['tee', 'tee', 'tank', 'shirt', 'dress']) : pick(['tee', 'tee', 'shirt', 'tank', 'shirt']);
  const bottomKind = topKind === 'dress' ? 'skirt' : female ? pick(['jeans', 'shorts', 'skirt', 'chinos']) : pick(['jeans', 'chinos', 'shorts', 'shorts']);
  const hairStyle = female ? pick(['long', 'long', 'bun', 'curly', 'short']) : pick(['short', 'short', 'buzz', 'curly', 'cap', 'bald']);
  return { female, height, build, skin: pick(SKINS), hair: pick(HAIRS), hairStyle, top: pick(TOPS), topKind, bottom: pick(BOTTOMS[bottomKind]), bottomKind,
    shoes: pick(SHOES), cap: pick(['#1f2a36', '#b8323c', '#f2f2ee', '#2f6fd0']) };
}
export const PLAYER_LOOK = { female: false, height: 1.8, build: 1.05, skin: '#c99572', hair: '#2a1d14', hairStyle: 'short', top: '#2f6fd0', topKind: 'tee', bottom: '#2f3e57', bottomKind: 'jeans', shoes: '#f4f4f2', cap: '#1f2a36' };

/* ---- geometry helpers: an elliptic tube between two points (tapered), stacked rings, caps */
function tube(g, a, b, ra, rb, col, sides = 8) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, ax = d.map(v => v / L);
  const ref = Math.abs(ax[1]) > .9 ? [0, 0, 1] : [0, 1, 0];
  let u = [ax[1] * ref[2] - ax[2] * ref[1], ax[2] * ref[0] - ax[0] * ref[2], ax[0] * ref[1] - ax[1] * ref[0]]; const ul = Math.hypot(...u); u = u.map(v => v / ul);
  const w = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]];
  const ring = (c, r) => Array.from({ length: sides }, (_, i) => { const t = i / sides * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t), rx = Array.isArray(r) ? r[0] : r, rz = Array.isArray(r) ? r[1] : r;
    return [c[0] + u[0] * cs * rx + w[0] * sn * rz, c[1] + u[1] * cs * rx + w[1] * sn * rz, c[2] + u[2] * cs * rx + w[2] * sn * rz]; });
  const A = ring(a, ra), B = ring(b, rb);
  // v110.48: every face wound to face outwards whichever way the tube runs (limbs run down, the neck up: half the
  // parts used to be inside-out, so back-face culling showed straight through the people)
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, q = [A[i], A[j], B[j], B[i]], c = centroid3(q), t = (c[0] - mid[0]) * ax[0] + (c[1] - mid[1]) * ax[1] + (c[2] - mid[2]) * ax[2];
    outward(g, q, [c[0] - mid[0] - ax[0] * t, c[1] - mid[1] - ax[1] * t, c[2] - mid[2] - ax[2] * t], col); }
  outward(g, A, ax.map(v => -v), col); outward(g, B, ax, col);
}
const centroid3 = q => q.reduce((m, p) => [m[0] + p[0] / q.length, m[1] + p[1] / q.length, m[2] + p[2] / q.length], [0, 0, 0]);
/* add a polygon wound so its face normal points along `out` (reversed if it would face inwards) */
function outward(g, q, out, col) {
  const a = q[0], b = q[1], c = q[2], n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
  g.polygon(n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0 ? [...q].reverse() : q, col);
}
/* people are drawn two-sided (v110.48): the faces are wound outwards, and open edges (sleeves, hair) never show the
 * scene through a body */
export function personMaterial(m) { m.cull = 0; m.twoSidedLighting = true; m.update(); return m; }   // 0 = CULLFACE_NONE
/* a lofted body: rings [{ y, rx, rz, z (front offset), col }] stacked up the y axis */
function loft(g, rings, sides = 12) {
  const R = rings.map(q => Array.from({ length: sides }, (_, i) => { const t = i / sides * Math.PI * 2; return [Math.cos(t) * q.rx, q.y, Math.sin(t) * q.rz + (q.z || 0)]; }));
  for (let k = 1; k < R.length; k++) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, q = [R[k - 1][i], R[k - 1][j], R[k][j], R[k][i]], c = centroid3(q), zc = ((rings[k - 1].z || 0) + (rings[k].z || 0)) / 2;
    outward(g, q, [c[0], 0, c[2] - zc], rings[k].col || rings[k - 1].col); }
  outward(g, R[0], [0, -1, 0], rings[0].col); outward(g, R.at(-1), [0, 1, 0], rings.at(-1).col);
}

/* ---- the jointed parts. Each: { key, parent, at: joint position in the parent joint's frame, build(g) about its joint } */
export function humanParts(L) {
  const H = L.height, s = H / 1.75, b = L.build, F = L.female;
  const hipY = .52 * H, shY = .82 * H, neckY = .845 * H, headY = .925 * H;
  const thigh = .245 * H, shin = .245 * H, upper = .17 * H, fore = .145 * H;
  const hipX = (F ? .095 : .088) * s * b, shX = (F ? .165 : .19) * s * b;
  const skin = L.skin, top = L.top, bot = L.bottom, legsBare = L.bottomKind === 'shorts' || L.bottomKind === 'skirt';
  const sleeve = L.topKind === 'shirt' ? 1 : L.topKind === 'tank' ? 0 : L.topKind === 'dress' ? .15 : .42;
  const thighCover = L.bottomKind === 'jeans' || L.bottomKind === 'chinos' ? 1 : L.bottomKind === 'shorts' ? .55 : 0;
  const parts = [];
  // pelvis: hips and seat (in the bottoms), a skirt or the dress's skirt flaring to the knee
  parts.push({ key: 'pelvis', parent: null, at: [0, hipY, 0], build: g => {
    const lower = L.topKind === 'dress' ? top : bot;
    loft(g, [{ y: -.07 * s, rx: (F ? .17 : .155) * s * b, rz: .11 * s * b, col: lower }, { y: .05 * s, rx: (F ? .175 : .16) * s * b, rz: .115 * s * b, col: lower }, { y: .1 * s, rx: (F ? .15 : .155) * s * b, rz: .11 * s * b, col: lower }]);
    if (L.bottomKind === 'skirt') tube(g, [0, .06 * s, 0], [0, -.26 * s, 0], [(F ? .18 : .17) * s * b, .13 * s * b], [.25 * s * b, .2 * s * b], lower, 12);
  } });
  // torso: waist, ribs, chest, shoulders; the neck and the head ride on it
  parts.push({ key: 'torso', parent: 'pelvis', at: [0, .1 * s, 0], build: g => {
    const T = top, y0 = 0, chest = (F ? .165 : .18) * s * b;
    loft(g, [{ y: y0, rx: (F ? .145 : .155) * s * b, rz: .105 * s * b, col: T }, { y: .12 * s, rx: (F ? .132 : .15) * s * b, rz: .1 * s * b, col: T }, { y: .24 * s, rx: chest, rz: (F ? .125 : .115) * s * b, z: F ? .01 * s : 0, col: T },
      { y: (shY - hipY - .1 * s) - .02 * s, rx: shX * .98, rz: .1 * s * b, col: T }, { y: (shY - hipY - .1 * s) + .03 * s, rx: shX * .6, rz: .08 * s * b, col: L.topKind === 'tank' ? skin : T }]);
    const base = shY - hipY - .1 * s;
    tube(g, [0, base + .02 * s, -.005], [0, neckY - hipY - .1 * s + .06 * s, .005], .052 * s, .048 * s, skin, 8);
    // head: skull, jaw, nose, ears, eyes, brows, hair
    const hy = headY - hipY - .1 * s, hc = [0, hy, .01 * s];
    const ell = (c, r, col, sl = 10, st = 7) => g.ellipsoid(c[0], c[1], c[2], r[0], r[1], r[2], col, sl, st, true);
    ell(hc, [.081 * s, .105 * s, .093 * s], skin, 12, 8);
    ell([0, hy - .055 * s, .03 * s], [.065 * s, .05 * s, .07 * s], skin, 8, 5);                                  // jaw
    ell([0, hy - .018 * s, .103 * s], [.012 * s, .023 * s, .016 * s], skin, 8, 4);
    ell([0, hy - .052 * s, .102 * s], [.023 * s, .004 * s, .004 * s], '#95665a', 6, 4);                                     // nose
    for (const x of [-1, 1]) { ell([x * .084 * s, hy - .005 * s, 0], [.012 * s, .026 * s, .018 * s], skin, 6, 4);   // ears
      ell([x * .032 * s, hy + .01 * s, .096 * s], [.012 * s, .005 * s, .004 * s], '#d6c4ad', 6, 4);
      ell([x * .032 * s, hy + .01 * s, .1 * s], [.005 * s, .004 * s, .0025 * s], '#292322', 6, 4);                // eyes
      g.box(x * .032 * s, hy + .032 * s, .086 * s, .03 * s, .007 * s, .012 * s, L.hair, L.hair); }                  // brows
    const hairCap = (sc, col) => ell([0, hy + .047 * s, -.027 * s], [.088 * s * sc, .075 * s * sc, .085 * s * sc], col, 12, 6);
    if (L.hairStyle === 'short') hairCap(1.06, L.hair);
    else if (L.hairStyle === 'buzz') hairCap(1.02, L.hair);
    else if (L.hairStyle === 'curly') { hairCap(1.16, L.hair); for (const [x, z] of [[-.06, .02], [.06, .02], [0, -.07]]) ell([x * s, hy + .07 * s, z * s], [.045 * s, .04 * s, .045 * s], L.hair, 6, 4); }
    else if (L.hairStyle === 'long') { hairCap(1.08, L.hair); ell([0, hy - .11 * s, -.079 * s], [.088 * s, .165 * s, .041 * s], L.hair, 10, 6); }
    else if (L.hairStyle === 'bun') { hairCap(1.06, L.hair); ell([0, hy + .08 * s, -.08 * s], [.045 * s, .045 * s, .045 * s], L.hair, 8, 5); }
    else if (L.hairStyle === 'cap') { hairCap(1.05, L.hair); ell([0, hy + .045 * s, -.005 * s], [.093 * s, .07 * s, .104 * s], L.cap, 10, 4); g.box(0, hy + .03 * s, .12 * s, .14 * s, .012 * s, .09 * s, L.cap, L.cap); }
  } });
  // arms: upper arm (sleeve over the top), forearm with the hand
  for (const side of [1, -1]) {
    const k = side > 0 ? 'L' : 'R';
    parts.push({ key: 'upper' + k, parent: 'torso', at: [side * shX, shY - hipY - .1 * s - .03 * s, 0], build: g => {
      const r0 = .05 * s * b, r1 = .04 * s * b, cut = upper * sleeve;
      if (cut > .01) tube(g, [0, .02 * s, 0], [0, -cut, 0], r0 * 1.12, (r0 + (r1 - r0) * sleeve) * 1.1, top, 8);
      if (upper - cut > .01) tube(g, [0, -cut, 0], [0, -upper, 0], r0 + (r1 - r0) * sleeve, r1, skin, 8);
      g.ellipsoid(0, 0, 0, r0 * 1.15, r0 * 1.1, r0 * 1.1, sleeve > 0 ? top : skin, 8, 5, true);              // shoulder ball
    } });
    parts.push({ key: 'fore' + k, parent: 'upper' + k, at: [0, -upper, 0], build: g => {
      const col = L.topKind === 'shirt' ? top : skin;
      tube(g, [0, 0, 0], [0, -fore, 0], .038 * s * b, .029 * s * b, col, 8);
      g.ellipsoid(0, -fore - .045 * s, .01 * s, .028 * s, .05 * s, .018 * s, skin, 7, 5, true);                  // hand
      g.ellipsoid(side * -.022 * s, -fore - .025 * s, .025 * s, .011 * s, .026 * s, .011 * s, skin, 5, 3, true); // thumb
    } });
    // legs: thigh (bottoms over the top, bare below shorts / skirt), shin with the shoe
    parts.push({ key: 'thigh' + k, parent: 'pelvis', at: [side * hipX, 0, 0], build: g => {
      const r0 = .078 * s * b * (F ? 1.05 : 1), r1 = .055 * s * b, cut = thigh * thighCover;
      if (cut > .01) tube(g, [0, .02 * s, 0], [0, -cut, 0], r0 * 1.06, (r0 + (r1 - r0) * thighCover) * 1.06, L.topKind === 'dress' ? skin : bot, 8);
      if (thigh - cut > .01) tube(g, [0, -cut, 0], [0, -thigh, 0], r0 + (r1 - r0) * thighCover, r1, skin, 8);
    } });
    parts.push({ key: 'shin' + k, parent: 'thigh' + k, at: [0, -thigh, 0], build: g => {
      const col = legsBare ? skin : bot;
      tube(g, [0, 0, 0], [0, -shin * .7, -.01 * s], .052 * s * b, .042 * s * b, col, 8);
      tube(g, [0, -shin * .7, -.01 * s], [0, -shin + .05 * s, 0], .042 * s * b, .032 * s * b, col, 8);
      g.ellipsoid(0, -shin - .002 * s, .045 * s, .052 * s, .041 * s, .127 * s, L.shoes, 10, 5, true);                      // shoe
      g.box(0, -shin - .04 * s, .045 * s, .095 * s, .02 * s, .265 * s, '#1b1b1d', '#1b1b1d');                    // sole
    } });
  }
  return parts;
}

/* the walk / run cycle: joint angles in degrees. thigh / upper: + swings the limb forward; shin: + bends the knee (the
 * foot goes back); fore: - bends the elbow (the hand comes forward). Each arm swings against its own side's leg. */
export function gait(phase, speed, { air = false } = {}) {
  const run = Math.max(0, Math.min(1, (speed - 2.2) / 2.5)), amp = Math.min(1, speed / 1.4), s = Math.sin(phase), c = Math.cos(phase);
  if (air) return { thighL: 40, thighR: -8, shinL: 75, shinR: 35, upperL: 35, upperR: -25, foreL: -55, foreR: -55, lean: 8, bob: 0, twist: 0 };
  const swing = (26 + 14 * run) * amp, knee = phase => Math.max(0, Math.sin(phase + .6)) * (35 + 55 * run) * amp + 4 * amp;
  return {
    thighL: s * swing, thighR: -s * swing,
    shinL: knee(phase + Math.PI), shinR: knee(phase),                     // the knee bends as the leg swings forward
    upperL: -s * (20 + 25 * run) * amp, upperR: s * (20 + 25 * run) * amp,
    foreL: -(12 + 70 * run) * amp - Math.max(0, -s) * 10 * amp, foreR: -(12 + 70 * run) * amp - Math.max(0, s) * 10 * amp,
    lean: 3 * amp + 9 * run, bob: Math.abs(c) * (.02 + .05 * run) * amp, twist: s * (4 + 4 * run) * amp
  };
}

export function buildHumanRig(pc, app, kit, look, parent = app.root) {
  const { Geometry, attach, material } = kit, mat = personMaterial(material(.22)), parts = humanParts(look);
  const root = new pc.Entity('Person'); parent.addChild(root);
  const joints = {};
  for (const p of parts) {
    const j = new pc.Entity(p.key); (p.parent ? joints[p.parent] : root).addChild(j); j.setLocalPosition(...p.at); joints[p.key] = j;
    const g = new Geometry(); p.build(g); const e = attach(app, p.key + ' mesh', [[g.mesh(app.graphicsDevice), mat]], j); e.render.castShadows = true;
  }
  const hipY = parts[0].at[1], legLen = .245 * look.height, shoeScale = look.height / 1.75;
  let airBlend = 0;
  return {
    root, joints, look,
    /* phase: the stride (radians, advanced by the distance walked); speed m/s; opts.air: in a jump */
    pose(phase, speed, opts = {}) {
      const a = gait(phase, speed);
      const blend = opts.dt === undefined ? 1 : 1 - Math.exp(-16 * opts.dt);
      airBlend += (Number(!!opts.air) - airBlend) * blend;
      if (airBlend > .001) {
        const jump = gait(phase, speed, { air: true });
        for (const key of Object.keys(a)) a[key] += (jump[key] - a[key]) * airBlend;
      }
      for (const k of ['L', 'R']) {
        joints['thigh' + k].setLocalEulerAngles(-a['thigh' + k], 0, 0); joints['shin' + k].setLocalEulerAngles(a['shin' + k], 0, 0);
        joints['upper' + k].setLocalEulerAngles(-a['upper' + k], 0, k === 'L' ? -4 : 4); joints['fore' + k].setLocalEulerAngles(a['fore' + k], 0, 0);
      }
      const reach = k => {
        const hipAngle = -a['thigh' + k] * Math.PI / 180;
        const shinAngle = hipAngle + a['shin' + k] * Math.PI / 180;
        return legLen * Math.cos(hipAngle) + (legLen + .045 * shoeScale) * Math.cos(shinAngle)
          + .045 * shoeScale * Math.sin(shinAngle);
      };
      const stance = Math.max(reach('L'), reach('R'));
      joints.pelvis.setLocalPosition(0, stance + (hipY - stance) * airBlend + a.bob * .18, 0);
      joints.pelvis.setLocalEulerAngles(0, -a.twist * .5, 0);
      joints.torso.setLocalEulerAngles(a.lean, a.twist, 0);
      // v110.47 a punch (opts.punch = { t 0..1, side 'L' | 'R' }): fists up in a guard, the striking arm drives straight
      // out at shoulder height and back, the shoulders turn into it; the other hand stays up by the chin
      if (opts.punch) {
        const { t, side } = opts.punch, e = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) ** .7, o = side === 'L' ? 'R' : 'L', sg = side === 'R' ? 1 : -1;
        joints['upper' + side].setLocalEulerAngles(-(35 + 52 * e), 0, side === 'L' ? -4 : 4); joints['fore' + side].setLocalEulerAngles(-(105 - 95 * e), 0, 0);
        joints['upper' + o].setLocalEulerAngles(-30, 0, o === 'L' ? -6 : 6); joints['fore' + o].setLocalEulerAngles(-120, 0, 0);
        joints.torso.setLocalEulerAngles(a.lean + 5 * e, -sg * 22 * e, 0);
      }
    },
    setVisible(v) { root.enabled = v; }
  };
}

/* the same person as one mesh, mid-stride (a distant pedestrian: one draw). All the joints turn about parallel x axes,
 * so a limb's rotation is the sum of its own and its parents'. */
export function humanGeometry(Geometry, look) {
  const parts = humanParts(look), a = gait(1.2, 1.4), out = new Geometry();
  const own = { thighL: -a.thighL, thighR: -a.thighR, shinL: a.shinL, shinR: a.shinR, upperL: -a.upperL, upperR: -a.upperR, foreL: a.foreL, foreR: a.foreR };
  const rot = (deg, v) => { const t = deg * Math.PI / 180, c = Math.cos(t), sn = Math.sin(t); return [v[0], v[1] * c - v[2] * sn, v[1] * sn + v[2] * c]; };
  const W = {};
  for (const p of parts) {
    const par = p.parent ? W[p.parent] : { o: [0, 0, 0], ang: 0 }, at = rot(par.ang, p.at), w = W[p.key] = { o: [par.o[0] + at[0], par.o[1] + at[1], par.o[2] + at[2]], ang: par.ang + (own[p.key] || 0) };
    const g = new Geometry(); p.build(g); const o = out.positions.length / 3;
    for (let i = 0; i < g.positions.length; i += 3) { const v = rot(w.ang, [g.positions[i], g.positions[i + 1], g.positions[i + 2]]); out.positions.push(v[0] + w.o[0], v[1] + w.o[1], v[2] + w.o[2]); }
    for (let i = 0; i < g.normals.length; i += 3) { const n = rot(w.ang, [g.normals[i], g.normals[i + 1], g.normals[i + 2]]); out.normals.push(n[0], n[1], n[2]); }
    for (const c of g.colors) out.colors.push(c);
    for (const i of g.indices) out.indices.push(i + o);
  }
  let low = Infinity; for (let i = 1; i < out.positions.length; i += 3) low = Math.min(low, out.positions[i]);
  for (let i = 1; i < out.positions.length; i += 3) out.positions[i] -= low;   // the lower foot on the ground
  return out;
}
/* the ragdoll's outfit [shirt, legs, skin, hair] from a look */
export const outfitOf = L => [L.top, L.bottomKind === 'shorts' || L.bottomKind === 'skirt' ? L.skin : L.bottom, L.skin, L.hair];
