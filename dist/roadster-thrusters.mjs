import * as pc from './vendor/playcanvas-2.24.1.min.mjs';

/* Claude: the Roadster's thrusters, animated (v109 drew them in the same places and colours, game.js drawCar):
 *   lift jets    four nozzles under the floor fire straight down while Space lifts (pale cyan, long flickering plumes)
 *   turn jets    a side jet fires outward on the side opposite the roll (Q / E), pushing the car over
 *   thrust       two cold-gas plumes from the tail while B thrusts
 * Each plume is a white-hot core inside a softer cyan sheath and a faint wide halo (additive, unlit, no depth write),
 * scaled and flickered every frame; a glow pad under the car lights the ground beneath the lift jets.
 * Model space as in playcanvas-vehicles.mjs: +z forward, +x the car's left, y up; parented to the body pivot so the
 * plumes roll and pitch with the body. */
const COLORS = { core: [1, 1, 1], sheath: [.62, .9, 1], halo: [.32, .62, 1] };
let shared = null;
function materials() {
  if (shared) return shared;
  const make = (rgb, opacity) => {
    const m = new pc.StandardMaterial();
    m.useLighting = false; m.useFog = false; m.diffuse = new pc.Color(0, 0, 0); m.emissive = new pc.Color(...rgb); m.emissiveIntensity = 1;
    m.opacity = opacity; m.blendType = pc.BLEND_ADDITIVE; m.depthWrite = false; m.cull = pc.CULLFACE_NONE; m.update(); return m;
  };
  shared = { core: make(COLORS.core, .9), sheath: make(COLORS.sheath, .55), halo: make(COLORS.halo, .22), pad: make([.55, .85, 1], .5) };
  return shared;
}

export function buildThrusters(app, car) {
  const device = app.graphicsDevice, M = materials();
  const cone = new pc.ConeGeometry({ baseRadius: 1, peakRadius: 0, height: 1, heightSegments: 1, capSegments: 14 });
  const coneMesh = pc.Mesh.fromGeometry(device, cone);
  const disc = pc.Mesh.fromGeometry(device, new pc.CylinderGeometry({ radius: 1, height: .01, heightSegments: 1, capSegments: 20 }));
  const b = car.bounds, cg = car.cg || [0, 0, 0], hw = Math.max(.7, b.max[0]), L = b.max[2] - b.min[2], zc = (b.max[2] + b.min[2]) / 2;
  const root = new pc.Entity('Roadster thrusters'); car.bodyPivot.addChild(root); root.setLocalPosition(-cg[0], -cg[1], -cg[2]);
  // a plume: pivot at the nozzle, pointing along its local -Y; the cone layers hang below it with the wide end up
  const plume = (name, pos, euler, r, len) => {
    const pivot = new pc.Entity(name); root.addChild(pivot); pivot.setLocalPosition(...pos); pivot.setLocalEulerAngles(...euler);
    const layer = (mat, rs, ls) => { const e = new pc.Entity(); e.addComponent('render', { meshInstances: [new pc.MeshInstance(coneMesh, mat)], castShadows: false, receiveShadows: false });
      e.setLocalEulerAngles(180, 0, 0); e.setLocalPosition(0, -.5 * ls, 0); e.setLocalScale(rs, ls, rs); pivot.addChild(e); return e; };
    layer(M.halo, 1.9, 1.15); layer(M.sheath, 1.25, 1); layer(M.core, .55, .72);
    pivot.enabled = false;
    return { pivot, r, len, k: 0, seed: Math.random() * 10 };
  };
  const yFloor = b.min[1] + .16, yTail = b.min[1] + .42;
  const lift = [[1, .3], [-1, .3], [1, -.27], [-1, -.27]].map(([sx, fz], i) => plume('lift ' + i, [sx * hw * .62, yFloor, zc + fz * L], [0, 0, 0], .11, 1.25));
  const side = [1, -1].map(sx => plume(sx > 0 ? 'turn left' : 'turn right', [sx * (hw + .02), b.min[1] + .55, zc + .05 * L], [0, 0, sx > 0 ? 90 : -90], .085, .9));
  const tail = [1, -1].map(sx => plume('thrust ' + sx, [sx * hw * .48, yTail, b.min[2] + .02], [-90, 0, 0], .12, 1.6));
  // glow pad on the ground under the lift jets (follows the car; drawn at the floor height the jets see)
  const pad = new pc.Entity('lift glow'); pad.addComponent('render', { meshInstances: [new pc.MeshInstance(disc, M.pad)], castShadows: false, receiveShadows: false });
  app.root.addChild(pad); pad.enabled = false;
  let t = 0;
  const drive = (p, target, dt, i) => {
    p.k += (target - p.k) * Math.min(1, dt * (target > p.k ? 14 : 8));
    if (p.k < .02) { p.pivot.enabled = false; return; }
    p.pivot.enabled = true;
    const fl = .82 + .12 * Math.sin(t * 61 + p.seed * 7) + .08 * Math.sin(t * 37 + i) + .1 * Math.random();
    const w = p.r * (.55 + .45 * p.k) * (.94 + .1 * Math.random());
    p.pivot.setLocalScale(w, p.len * p.k * fl, w);
  };
  return {
    root,
    /* jet: state.jet (alt, floor, lift, turn, thrust); world: { x, z, heading } for the glow pad; on: false hides all */
    update(jet, dt, on = true, world = null) {
      t += dt;
      const L1 = on && jet && jet.lift ? 1 : 0, turn = on && jet ? jet.turn || 0 : 0, T = on && jet && jet.thrust ? 1 : 0;
      lift.forEach((p, i) => drive(p, L1, dt, i));
      side.forEach((p, i) => drive(p, (i === 0 ? turn > 0 : turn < 0) ? 1 : 0, dt, i + 4));
      tail.forEach((p, i) => drive(p, T, dt, i + 6));
      const glow = lift[0].k, h = jet ? jet.alt - (jet.floor || 0) : 0;
      if (world && glow > .05 && h < 6) {
        pad.enabled = true; const s = (1.6 + h * .35) * (.9 + .1 * Math.random());
        pad.setPosition(world.x, (jet.floor || 0) + .03, world.z); pad.setLocalScale(s, 1, s * 1.35); pad.setEulerAngles(0, world.heading * 180 / Math.PI, 0);
        M.pad.opacity = .45 * glow * (1 - h / 6); M.pad.update();
      } else pad.enabled = false;
    },
    destroy() { root.destroy(); pad.destroy(); }
  };
}
