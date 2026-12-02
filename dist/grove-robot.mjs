/* v110.98: the Bumblebee transformation. In the Bumblebee edition of the Camaro or the Beetle, stop and press T: the car's
 * panels lift, turn and unfold into a 4.2 m robot in the edition's yellow and black, which walks with the car's controls
 * (slowly: up to about 25 km/h) and swings its arms and legs; T again folds it back into the car.
 * Each part is a block with a packed place (inside the car's outline) and a standing place; transformAt eases between them.
 * A look-alike for this private game. */
export const ROBOT_TOP = 7;     // m/s on foot
const ease = t => t * t * (3 - 2 * t);
/* the parts: [name, size [w, h, d], colour key, standing centre, packed centre, packed spin (degrees about x), limb] */
export function robotParts(c) {
  const Y = c.base, K = '#14171a', G = '#8b939a', B = '#56c8ff';
  return [
    ['pelvis', [1.0, .5, .7], G, [0, 2.05, 0], [0, .45, 0], 0],
    ['chest', [1.5, 1.0, .85], Y, [0, 2.95, 0], [0, .78, 1.0], 90],
    ['grille', [1.0, .3, .05], K, [0, 2.75, .45], [0, .55, 2.3], 0],
    ['windows', [1.1, .32, .05], K, [0, 3.2, .45], [0, 1.05, .25], -60],
    ['head', [.5, .5, .5], G, [0, 3.72, .02], [0, .7, .2], 180],
    ['eyes', [.34, .08, .04], B, [0, 3.78, .28], [0, .7, .45], 180],
    ['backL', [.7, .8, .1], Y, [-.55, 3.0, -.55], [-.5, 1.2, -.6], 90], ['backR', [.7, .8, .1], Y, [.55, 3.0, -.55], [.5, 1.2, -.6], 90],
    ['doorL', [.08, .7, 1.1], Y, [-.95, 3.15, -.62], [-.94, .72, .1], 0], ['doorR', [.08, .7, 1.1], Y, [.95, 3.15, -.62], [.94, .72, .1], 0],
    ['armUL', [.36, .9, .36], Y, [-1.0, 2.85, 0], [-.7, .6, .9], 90, 'armL'], ['armUR', [.36, .9, .36], Y, [1.0, 2.85, 0], [.7, .6, .9], 90, 'armR'],
    ['armLL', [.34, .9, .34], K, [-1.05, 1.95, .08], [-.7, .55, -.4], 90, 'armL'], ['armLR', [.34, .9, .34], K, [1.05, 1.95, .08], [.7, .55, -.4], 90, 'armR'],
    ['legUL', [.46, 1.0, .5], K, [-.36, 1.35, 0], [-.45, .5, -1.2], 90, 'legL'], ['legUR', [.46, 1.0, .5], K, [.36, 1.35, 0], [.45, .5, -1.2], 90, 'legR'],
    ['legLL', [.52, 1.05, .58], Y, [-.38, .52, 0], [-.6, .55, -1.9], 90, 'legL'], ['legLR', [.52, 1.05, .58], Y, [.38, .52, 0], [.6, .55, -1.9], 90, 'legR'],
    ['wheelFL', [.2, .66, .66], K, [-1.18, 2.4, -.1], [-.8, .33, 1.45], 0, 'wheel'], ['wheelFR', [.2, .66, .66], K, [1.18, 2.4, -.1], [.8, .33, 1.45], 0, 'wheel'],
    ['wheelRL', [.2, .66, .66], K, [-.66, .95, -.1], [-.8, .33, -1.45], 0, 'wheel'], ['wheelRR', [.2, .66, .66], K, [.66, .95, -.1], [.8, .33, -1.45], 0, 'wheel']];
}
/* where a part is at transformation t (0 = car, 1 = robot) and walk phase w (radians, swing scaled by stride 0..1) */
export function transformAt(part, t, w = 0, stride = 0) {
  const [, , , stand, packed, spin, limb] = part, e = ease(Math.max(0, Math.min(1, t)));
  const p = packed.map((v, k) => v + (stand[k] - v) * e), rot = [spin * (1 - e), 0, 0];
  if (e > .98 && limb) {
    const s = Math.sin(w) * stride, side = limb.endsWith('L') ? 1 : -1;
    if (limb.startsWith('leg')) { rot[0] = s * 28 * side; p[2] += s * side * (part[0].startsWith('legL') ? .32 : .12); }
    else if (limb.startsWith('arm')) { rot[0] = -s * 22 * side; p[2] -= s * side * (part[0].startsWith('armL') ? .22 : .08); }
  }
  return { p, rot, scale: .6 + .4 * e };
}
export function buildRobot(app, { pc, Geometry, attach, material }, colours) {
  const root = new pc.Entity('Robot'); app.root.addChild(root); root.enabled = false;
  const parts = robotParts(colours).map(part => { const [name, [w, h, d], col] = part, g = new Geometry();
    if (part[6] === 'wheel') { g.beam([-w / 2, 0, 0], [w / 2, 0, 0], h / 2, col, 14); g.beam([w / 2, 0, 0], [w / 2 + .01, 0, 0], h / 3.2, '#9aa3aa', 10); }
    else g.box(0, -h / 2, 0, w, h, d, col);
    const e = attach(app, 'Robot ' + name, [[g.mesh(app.graphicsDevice), material(name === 'eyes' ? 0 : .4)]], root); e.render.castShadows = true; return { e, part }; });
  return { root, pose(t, w, stride) { for (const { e, part } of parts) { const q = transformAt(part, t, w, stride); e.setLocalPosition(q.p[0], q.p[1], q.p[2]); e.setLocalEulerAngles(q.rot[0], 0, 0); e.setLocalScale(q.scale, q.scale, q.scale); } } };
}
