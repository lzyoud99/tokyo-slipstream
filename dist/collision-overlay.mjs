import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
/* Claude: the collision overlay (dev menu "Hitboxes", or ?hitboxes): every collider around the car, drawn through
 * the scene each frame so gaps can be judged against what is visible.
 *   red      solid raster borders within 32 m (buildings, walls and barriers, water, trees, the map edge), as walls
 *   orange   prop colliders (sign posts, gantry legs, signal poles, bollards) at their real radius and height
 *   green    the player's physics outline (the box the wall test sweeps), at sill and roof height
 *   yellow   traffic and parked cars (the boxes the contact test uses)
 *   cyan     each wheel: ground contact to wheel centre (suspension travel), red when the wheel is unloaded
 *   white    raised kerb edges (grove-relief.mjs) within 40 m */
const C = { wall: new pc.Color(1, .25, .2), prop: new pc.Color(1, .6, .1), me: new pc.Color(.2, 1, .35), car: new pc.Color(1, .9, .2), wheel: new pc.Color(.2, .9, 1), off: new pc.Color(1, .1, .1), kerb: new pc.Color(1, 1, 1) };
import { runSpan } from './grove-relief.mjs';
export function makeCollisionOverlay(app, { raster, props, relief, solidCode, groundAt = null }) {
  let on = false; try { on = new URLSearchParams(location.search).has('hitboxes'); } catch {}
  const P = [], K = [];
  const G = (x, z) => groundAt ? groundAt(x, z) : 0;   // v110.43: drawn on the hills
  const seg = (a, b, col) => { P.push(new pc.Vec3(a[0], a[1] + G(a[0], a[2]), a[2]), new pc.Vec3(b[0], b[1] + G(b[0], b[2]), b[2])); K.push(col, col); };
  const box = (x, z, h, hw, hl, y0, y1, col) => {
    const s = Math.sin(h), c = Math.cos(h), pt = (lx, lz, y) => [x + c * lx + s * lz, y, z - s * lx + c * lz];
    const q = [[hw, hl], [-hw, hl], [-hw, -hl], [hw, -hl]];
    for (let i = 0; i < 4; i++) { const [ax, az] = q[i], [bx, bz] = q[(i + 1) % 4]; seg(pt(ax, az, y0), pt(bx, bz, y0), col); seg(pt(ax, az, y1), pt(bx, bz, y1), col); seg(pt(ax, az, y0), pt(ax, az, y1), col); }
  };
  return {
    get on() { return on; }, set on(v) { on = !!v; },
    toggle() { on = !on; return on; },
    draw({ state, player, cars = [], parked = [], force = false }) {
      if (!(on || force) || !state) return;
      P.length = 0; K.length = 0;
      const R = 32, x0 = Math.floor(state.x - R), z0 = Math.floor(state.z - R), cell = raster.cell || 1;
      // solid raster borders as 1.2 m walls (only the edges between a solid and a free cell)
      for (let x = x0; x < x0 + 2 * R; x += cell) for (let z = z0; z < z0 + 2 * R; z += cell) {
        if (!solidCode(raster.at(x + .5, z + .5))) continue;
        for (const [dx, dz, ax, az, bx, bz] of [[1, 0, 1, 0, 1, 1], [-1, 0, 0, 0, 0, 1], [0, 1, 0, 1, 1, 1], [0, -1, 0, 0, 1, 0]])
          if (!solidCode(raster.at(x + .5 + dx, z + .5 + dz))) { seg([x + ax, .06, z + az], [x + bx, .06, z + bz], C.wall); seg([x + ax, 1.2, z + az], [x + bx, 1.2, z + bz], C.wall); seg([x + ax, .06, z + az], [x + ax, 1.2, z + az], C.wall); }
      }
      for (const p of props.near(state.x, state.z, R)) if (p.type === 's') {
        // a segment collider (fence rail, sign panel, box outline): its two long sides at the bottom and top of its band
        const dx = p.bx - p.ax, dz = p.bz - p.az, l = Math.hypot(dx, dz) || 1, ox = -dz / l * p.r, oz = dx / l * p.r, y0 = (p.y0 || 0) + .06;
        for (const s2 of [1, -1]) for (const y of [y0, p.h]) seg([p.ax + ox * s2, y, p.az + oz * s2], [p.bx + ox * s2, y, p.bz + oz * s2], C.prop);
        for (const [x, z] of [[p.ax, p.az], [p.bx, p.bz]]) seg([x, y0, z], [x, p.h, z], C.prop);
      } else for (let i = 0; i < 12; i++) {
        const a = i / 12 * 6.283, b = (i + 1) / 12 * 6.283;
        for (const y of [(p.y0 || 0) + .06, p.h]) seg([p.x + Math.sin(a) * p.r, y, p.z + Math.cos(a) * p.r], [p.x + Math.sin(b) * p.r, y, p.z + Math.cos(b) * p.r], C.prop);
        if (i % 3 === 0) seg([p.x + Math.sin(a) * p.r, .06, p.z + Math.cos(a) * p.r], [p.x + Math.sin(a) * p.r, p.h, p.z + Math.cos(a) * p.r], C.prop);
      }
      if (relief) for (const run of relief.runs) {
        if (Math.abs(run.a[0] - state.x) > 60 || Math.abs(run.a[1] - state.z) > 60) continue;
        const pt = (s2, lat) => [run.a[0] + run.fx * s2 + run.rx * lat * run.side, .17, run.a[1] + run.fz * s2 + run.rz * lat * run.side];
        { const [a, b] = runSpan(run, run.w / 2); seg(pt(a, run.w / 2), pt(b, run.w / 2), C.kerb); }
      }
      // the player's physics box (vehicle.width is the half width), and every other car's
      const alt = state.jet ? state.jet.alt : 0;
      box(state.x, state.z, state.heading, player.width, player.length / 2, .15 + alt, 1.2 + alt, C.me);
      for (const c of [...cars, ...parked]) if (c && Math.abs(c.x - state.x) < 50 && Math.abs(c.z - state.z) < 50) box(c.x, c.z, c.heading, c.width || 1, (c.length || 4.6) / 2, .1, 1.4, C.car);
      // wheels: contact to centre, unloaded in red
      const S = player.susp;
      if (S) S.corners.forEach(([lx, lz], i) => { const s = Math.sin(state.heading), c = Math.cos(state.heading), x = state.x + c * lx + s * lz, z = state.z - s * lx + c * lz, wy = S.wheelY[i] + alt;
        seg([x, wy, z], [x, wy + .45, z], S.load[i] > 0 ? C.wheel : C.off); });
      if (P.length) app.drawLines(P, K, false, app.scene.layers.getLayerById(pc.LAYERID_WORLD));   // the world layer: the camera renders it
    }
  };
}
