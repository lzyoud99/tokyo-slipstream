import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach } from './playcanvas-world.mjs';

/* Tyre effects: skid marks laid on the road by sliding wheels, and tyre smoke puffs.
 * emit(key, x, z, heading, width, intensity): call each frame for each sliding wheel (key = a stable id per
 * wheel). Marks are a ring buffer of quads in one dynamic mesh; smoke is a small pool of fading spheres. */
const MAX_QUADS = 700, SMOKE = 36;

export function buildEffects(app, look = {}) {
  // look (Claude): { mark: [r,g,b], markOpacity, smoke: [r,g,b], glow: [r,g,b], name } e.g. brown ruts and dust on dirt
  const device = app.graphicsDevice;
  // ---- skid marks
  const pos = new Float32Array(MAX_QUADS * 4 * 3).fill(0), idx = [];
  for (let i = 0; i < MAX_QUADS; i++) { const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  for (let i = 0; i < pos.length; i += 3) pos[i + 1] = -500;            // parked below the world until used
  const normals = new Float32Array(MAX_QUADS * 4 * 3);
  for (let i = 0; i < normals.length; i += 3) normals[i + 1] = 1;
  const mesh = new pc.Mesh(device);
  mesh.setPositions(pos); mesh.setNormals(normals); mesh.setIndices(idx); mesh.update(pc.PRIMITIVE_TRIANGLES, false);
  const mat = new pc.StandardMaterial();
  mat.useLighting = false; mat.diffuse.set(0, 0, 0); mat.emissive.set(...(look.mark || [.02, .02, .025]));
  mat.opacity = look.markOpacity ?? .8; mat.blendType = pc.BLEND_NORMAL; mat.depthWrite = false; mat.depthBias = -2; mat.slopeDepthBias = -3; mat.cull = pc.CULLFACE_NONE;
  mat.update();
  const marks = attach(app, look.name ? look.name + ' marks' : 'Skid marks', [[mesh, mat]]);
  marks.render.meshInstances[0].cull = false;
  const last = new Map();
  let next = 0, dirty = false;

  // ---- smoke
  const puff = new Geometry();
  puff.ellipsoid(0, 0, 0, 1, 1, 1, '#ffffff', 10, 6, true);
  const puffMesh = puff.mesh(device);
  const smoke = Array.from({ length: SMOKE }, (_, i) => {
    const m = new pc.StandardMaterial();
    m.diffuse.set(...(look.smoke || [.86, .87, .88])); m.emissive.set(...(look.glow || [.35, .35, .36])); m.opacity = 0; m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; m.update();
    const e = attach(app, 'Tyre smoke ' + i, [[puffMesh, m]]);
    e.enabled = false;
    return { e, m, age: 9, life: 1.6, x: 0, y: 0, z: 0, vx: 0, vz: 0 };
  });
  let si = 0, smokeClock = 0, groundAt = () => 0;   // v110.43: marks and smoke sit on the ground (hills)

  function emit(key, x, z, heading, width, intensity, dt) {
    const p = last.get(key);
    if (p && Math.hypot(x - p.x, z - p.z) < 4) {
      if (Math.hypot(x - p.x, z - p.z) > .3) {
        const sx = Math.cos(heading) * width / 2, sz = -Math.sin(heading) * width / 2;
        const psx = Math.cos(p.heading) * width / 2, psz = -Math.sin(p.heading) * width / 2;
        const o = next * 12, y = .02, G = groundAt;
        pos.set([p.x - psx, y + G(p.x - psx, p.z - psz), p.z - psz, p.x + psx, y + G(p.x + psx, p.z + psz), p.z + psz, x + sx, y + G(x + sx, z + sz), z + sz, x - sx, y + G(x - sx, z - sz), z - sz], o);
        next = (next + 1) % MAX_QUADS; dirty = true;
        last.set(key, { x, z, heading });
      }
    } else last.set(key, { x, z, heading });
    smokeClock += dt * intensity * 14;
    while (smokeClock > 1) {
      smokeClock -= 1;
      const s = smoke[si]; si = (si + 1) % SMOKE;
      Object.assign(s, { age: 0, life: 1.2 + Math.random() * .8, x, y: .35 + groundAt(x, z), z, vx: (Math.random() - .5) * .8, vz: (Math.random() - .5) * .8 });
      s.e.enabled = true;
    }
  }
  function end(key) { last.delete(key); }
  function update(dt) {
    if (dirty) { mesh.setPositions(pos); mesh.update(pc.PRIMITIVE_TRIANGLES, false); dirty = false; }
    for (const s of smoke) {
      if (s.age >= s.life) { if (s.e.enabled) s.e.enabled = false; continue; }
      s.age += dt;
      const t = s.age / s.life, r = .35 + t * 2.2;
      s.x += s.vx * dt; s.z += s.vz * dt; s.y += .5 * dt;
      s.e.setPosition(s.x, s.y + r * .3, s.z); s.e.setLocalScale(r, r * .7, r);
      s.m.opacity = .32 * (1 - t) * Math.min(1, t * 6); s.m.update();
    }
  }
  function clear() { for (const k of [...last.keys()]) last.delete(k); for (let i = 0; i < pos.length; i += 3) pos[i + 1] = -500; dirty = true; }
  return { emit, end, update, clear, get marks() { return next; }, mesh, setGround(fn) { groundAt = fn || (() => 0); } };
}
