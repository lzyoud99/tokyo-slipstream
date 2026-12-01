import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach } from './playcanvas-world.mjs';

/* The driver's hands and forearms in the cockpit view (v110.66, an original design): driving gloves gripping the rim.
 *
 * Everything lives in the steering column's frame: the rim lies in its x/y plane, +x is the driver's left, -z faces the
 * driver. rimAt(angle) gives a point on the rim (it is not always round). The hands go round with the wheel at first,
 * then let it slide through them, because nobody's arms turn 240 degrees. */

/* lit by the sun, plus the light the windows bounce into the cabin */
function skinMaterial() {
  const m = new pc.StandardMaterial(); m.diffuseVertexColor = true; m.emissiveVertexColor = true; m.emissive.set(.34, .34, .36);
  m.useSkybox = false; m.gloss = .35; m.specular.set(.1, .1, .1); m.update(); return m;
}

/* how far (radians) the hands follow a wheel turned by `turn` radians: 1:1 near the middle, never past `most` */
export const handTurn = (turn, most = 1.15) => most * Math.tanh(turn / most);

/* where each hand holds the rim, where each elbow rests (left first), and the length of a forearm. The arms never stretch:
 * the elbows, which are out of view, move instead. */
export const GRIP = .2, FOREARM = .5;
export const ELBOWS = [[.30, -.31, -.40], [-.30, -.31, -.40]];

/* the wrist of a hand on the rim, in the column's frame. s: 1 left, -1 right; a: how far the hands have turned */
export const WRIST = [.052, -.052, -.046];
export function handPose(s, a, rimAt) {
  const [x, y] = rimAt(s > 0 ? GRIP + a : Math.PI - GRIP + a), c = Math.cos(a), n = Math.sin(a), wx = s * WRIST[0], wy = WRIST[1];
  return { at: [x, y, 0], wrist: [x + wx * c - wy * n, y + wx * n + wy * c, WRIST[2]] };
}

/* a tapered, rounded limb through points [x, y, z, radius] */
function limb(g, stations, color, n = 10) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const rings = stations.map((p, i) => {
    const t = unit(sub(stations[Math.min(i + 1, stations.length - 1)], stations[Math.max(i - 1, 0)])), ref = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    const u = unit(cross(ref, t)), v = cross(t, u);
    return Array.from({ length: n }, (_, k) => { const a = k / n * Math.PI * 2, d = [0, 1, 2].map(q => u[q] * Math.cos(a) + v[q] * Math.sin(a)); return { p: d.map((x, q) => p[q] + x * p[3]), d }; });
  });
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) {
    const j = (k + 1) % n, q = [rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]];
    g.polygon(q.map(x => x.p), color, q.map(x => x.d));
  }
  g.polygon(rings[0].map(x => x.p).reverse(), color); g.polygon(rings.at(-1).map(x => x.p), color);
}

function handGeometry(s, glove, trim) {
  const g = new Geometry(), q = ([x, y, z, r]) => [s * x, y, z, r];
  // the palm rests on the outside of the rim; the fingers go round behind it and the thumb lies along the front
  g.ellipsoid(s * .024, -.004, -.019, .027, .044, .019, glove, 14, 7, true);
  for (let f = 0; f < 4; f++) {
    const y = .031 - f * .0205, r = f === 3 ? .0082 : .0095;
    limb(g, [[.036, y, -.018, r], [.041, y, .004, r * 1.04], [.030, y, .025, r], [.004, y, .031, r * .95], [-.017, y, .020, r * .85], [-.021, y, .008, r * .6]].map(q), glove, 8);
    g.ellipsoid(s * .039, y, -.012, .0055, .0078, .0085, trim, 8, 4, true);                      // knuckle pad
  }
  limb(g, [[.016, .018, -.030, .0125], [.004, .036, -.033, .0115], [-.009, .052, -.027, .0098], [-.013, .060, -.022, .006]].map(q), glove, 8);
  limb(g, [[.026, -.022, -.024, .021], [.040, -.040, -.036, .0235], [WRIST[0], WRIST[1], WRIST[2], .025]].map(q), glove, 10);
  return g;
}
/* a forearm of length 1 along +y, from the glove's cuff to the elbow (stretched to fit each frame) */
function armGeometry(skin, glove, trim) {
  const g = new Geometry();
  limb(g, [[0, -.02, 0, .020], [0, 0, 0, .0285], [0, .13, 0, .031]], glove, 14);
  limb(g, [[0, .118, 0, .0325], [0, .145, 0, .0325]], trim, 14);
  limb(g, [[0, .13, 0, .0255], [0, .3, 0, .030], [0, .55, 0, .0385], [0, .8, 0, .043], [0, 1, 0, .041]], skin, 14);
  return g;
}

export function buildHands(app, column, layer, rimAt, { skin = '#c68c62', glove = '#4a525b', trim = '#9aa4ab', most = 1.15 } = {}) {
  const device = app.graphicsDevice, root = new pc.Entity('Driver hands'), mat = skinMaterial(); column.addChild(root);
  const put = (name, g) => { const e = attach(app, name, [[g.mesh(device), mat]], root); e.render.layers = [layer.id]; return e; };
  const arm = armGeometry(skin, glove, trim);
  const sides = [1, -1].map((s, i) => ({ s, elbow: ELBOWS[i], hand: put(s > 0 ? 'Left hand' : 'Right hand', handGeometry(s, glove, trim)), arm: put(s > 0 ? 'Left forearm' : 'Right forearm', arm) }));
  const up = new pc.Vec3(0, 1, 0), dir = new pc.Vec3(), axis = new pc.Vec3(), rot = new pc.Quat();
  return {
    root,
    /* turn: the steering wheel's angle in radians */
    update(turn) {
      const a = handTurn(turn, most);
      for (const h of sides) {
        const { at, wrist } = handPose(h.s, a, rimAt);
        h.hand.setLocalPosition(...at); h.hand.setLocalEulerAngles(0, 0, a * 180 / Math.PI);
        dir.set(h.elbow[0] - wrist[0], h.elbow[1] - wrist[1], h.elbow[2] - wrist[2]); dir.normalize();
        axis.cross(up, dir); const sin = axis.length();
        if (sin < 1e-5) rot.setFromEulerAngles(dir.y > 0 ? 0 : 180, 0, 0); else rot.setFromAxisAngle(axis.mulScalar(1 / sin), Math.atan2(sin, dir.y) * 180 / Math.PI);
        h.arm.setLocalPosition(...wrist); h.arm.setLocalRotation(rot); h.arm.setLocalScale(1, FOREARM, 1);
      }
    }
  };
}
