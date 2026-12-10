/* v110.103: imported aircraft models (personal use only: remove before any public release).
 * The F-16 comes from the Atoll Aces artifact's model pack (models/f16.aam, textures f16_*.jpg): a third-party 3D model,
 * all rights stay with its authors. See docs/CREDITS-MODELS.md. The pack is a small binary: "AAM1", the length of a JSON
 * header, then quantised positions, normals, uvs and indices per part, in metres, nose toward -z, with measurements.
 * decodeAam() is pure (tested in tools/grove/aircraft-ext-test.mjs); it returns the parts in the game's frame
 * (+z forward, y up from the ground under the wheels), a half turn about y of the pack's frame, so winding is kept.
 * loadExt() turns them into PlayCanvas meshes with the paint, normal and roughness textures. */
export function decodeAam(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (String.fromCharCode(...u8.subarray(0, 4)) !== 'AAM1') throw new Error('not an AAM1 pack');
  const hl = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + hl))), base = 8 + hl, up = -(H.meta.ground || 0);
  const parts = {}, box = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
  for (const p of H.parts) {
    const n = p.nv, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) {
      const c = i % 3, v = p.posMin[c] + dv.getUint16(base + p.pos + i * 2, true) / 65535 * p.posRange[c], q = dv.getInt8(base + p.nrm + i) / 127;
      pos[i] = c === 1 ? v + up : -v; nrm[i] = c === 1 ? q : -q;   // a half turn about y: x and z change sign
      if (p.name === 'body') { box.min[c] = Math.min(box.min[c], pos[i]); box.max[c] = Math.max(box.max[c], pos[i]); }
    }
    let uv = null;
    if (p.uv != null) { uv = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) { const c = i % 2; uv[i] = p.uvMin[c] + dv.getUint16(base + p.uv + i * 2, true) / 65535 * p.uvRange[c]; } }
    const idx = p.idx32 ? new Uint32Array(p.ni) : new Uint16Array(p.ni);
    for (let i = 0; i < p.ni; i++) idx[i] = p.idx32 ? dv.getUint32(base + p.idx + i * 4, true) : dv.getUint16(base + p.idx + i * 2, true);
    parts[p.name] = { pos, nrm, uv, idx, color: p.color };
  }
  const m = H.meta, flip = a => [-a[0], a[1] + up, -a[2]], top = box.min[1] + .25;   // the gear hangs from the belly: its geometry is relative to y = top
  if (parts.gear) for (let i = 1; i < parts.gear.pos.length; i += 3) parts.gear.pos[i] -= top;
  // moving surfaces (the F-16's): the part's vertices become relative to its hinge; k is radians per unit of stick, signed so that + is
  // elevator trailing edge up (pull), right aileron up / left down (roll right), rudder to the pilot's right (game right is -x)
  const surfaces = {};
  for (const [n, s] of Object.entries(m.surfaces || {})) if (parts[n]) {
    const pv = flip(s.pivot), ax = [-s.axis[0], s.axis[1], -s.axis[2]], P = parts[n].pos, c = [0, 0, 0];
    for (let i = 0; i < P.length; i += 3) for (let j = 0; j < 3; j++) { P[i + j] -= pv[j]; c[j] += P[i + j] / (P.length / 3); }
    const w = [ax[1] * c[2] - ax[2] * c[1], ax[2] * c[0] - ax[0] * c[2], ax[0] * c[1] - ax[1] * c[0]];   // axis x centroid: the way + turns the trailing edge
    const el = n.startsWith('elev'), ru = n === 'rudder', want = ru ? [-1, 0, 0] : [0, el || n.endsWith('R') ? 1 : -1, 0], sg = Math.sign(w[0] * want[0] + w[1] * want[1] + w[2] * want[2]) || 1;
    surfaces[n] = { pivot: pv, axis: ax, ch: el ? 'de' : ru ? 'dr' : 'da', k: sg * (el ? .44 : ru ? .5 : .35) };
  }
  return { parts, box, top, surfaces, meta: { len: m.realLen, gear: (m.gear || []).map(g => ({ ...g, x: -g.x, z: -g.z })), nozzles: (m.nozzles || []).map(z => { const [x, y, zz] = flip([z.x, z.y, z.z]); return { x, y, z: zz, r: z.r }; }) } };
}

/* game aircraft id -> model pack (the F-16's is the small one with its own paint, roughness and pilot maps; the others are colour + normal + orm, roughness in g and metalness in b) */
export const EXT_PACKS = { f16: 'f16', fa18: 'f18n', f15: 'f15n', f22: 'f22', f35: 'f35', a10: 'a10' };
/* one plane's meshes: [mesh, material] pairs for the body, glass and pilot, and the wheels as a vertex-coloured Geometry */
export async function loadExt(pc, device, Geometry, base, id = 'f16') {
  const pack = EXT_PACKS[id], small = pack === 'f16';
  const get = async f => { const r = await fetch(base + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r; };
  const D = decodeAam(new Uint8Array(await (await get(pack + '.aam')).arrayBuffer()));
  const tex = async (f, srgb) => { const blob = await (await get(f)).blob(), img = await createImageBitmap(blob, { imageOrientation: 'none' });   // three's loader flips; so do we
    const t = new pc.Texture(device, { name: f, format: srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, anisotropy: 8, flipY: true });
    t.setSource(img); return t; };
  const [paint, nrmT, rough, pilotT] = await Promise.all(small ? [tex('f16_paint.jpg', true), tex('f16_normal.jpg', false), tex('f16_rough.jpg', false), tex('f16_pilot.jpg', true)] : [tex(pack + '_color.jpg', true), tex(pack + '_normal.jpg', false), tex(pack + '_orm.jpg', false), null]);
  const skin = new pc.StandardMaterial(); skin.diffuse.set(1, 1, 1); skin.diffuseMap = paint; skin.normalMap = nrmT; skin.bumpiness = 1; skin.useMetalness = true; skin.metalness = small ? .3 : 1; skin.glossMap = rough; skin.glossMapChannel = small ? 'r' : 'g'; skin.glossInvert = true; skin.gloss = 1; skin.useSkybox = false;
  if (!small) { skin.metalnessMap = rough; skin.metalnessMapChannel = 'b'; skin.metalness = .35; }   // painted aircraft: metal under the coat, so the packed metalness is scaled down
  skin.update();
  const pilotM = new pc.StandardMaterial(); if (pilotT) pilotM.diffuseMap = pilotT; pilotM.useMetalness = true; pilotM.metalness = 0; pilotM.gloss = .3; pilotM.useSkybox = false; pilotM.update();
  const dark = new pc.StandardMaterial(); dark.diffuse.set(.07, .07, .08); dark.useMetalness = true; dark.metalness = 0; dark.gloss = .4; dark.useSkybox = false; dark.update();
  const glass = new pc.StandardMaterial(); glass.diffuse.set(.16, .13, .05); glass.useMetalness = true; glass.metalness = .6; glass.gloss = .92; glass.opacity = .5; glass.blendType = pc.BLEND_NORMAL; glass.depthWrite = false; glass.cull = pc.CULLFACE_NONE; glass.useSkybox = false; glass.update();
  const mat = { glass, pilot: pilotM, seat: dark };
  const all = Object.entries(D.parts).map(([name, p]) => {
    const m = new pc.Mesh(device); m.setPositions(p.pos); m.setNormals(p.nrm); if (p.uv) { m.setUvs(0, p.uv); m.setVertexStream(pc.SEMANTIC_TANGENT, pc.calculateTangents(Array.from(p.pos), Array.from(p.nrm), Array.from(p.uv), Array.from(p.idx)), 4); }
    m.setIndices(p.idx); m.update(pc.PRIMITIVE_TRIANGLES); return [name, m, mat[name] || skin]; });
  const meshes = all.filter(([n]) => n !== 'gear' && n !== 'gearUp' && !D.surfaces[n]).map(([, m, s]) => [m, s]), gm = all.find(([n]) => n === 'gear'), du = all.find(([n]) => n === 'gearUp');
  const surfs = all.filter(([n]) => D.surfaces[n]).map(([n, m, s]) => ({ mesh: m, mat: s, ...D.surfaces[n] }));
  // the burner flame: a unit cone, base at the nozzle (radius 1), pointing aft; the game scales it with the throttle. The A-10's turbofans have none.
  const cg = new pc.ConeGeometry({ baseRadius: 1, peakRadius: 0, height: 1, heightSegments: 1, capSegments: 12 }); for (let i = 1; i < cg.positions.length; i += 3) cg.positions[i] += .5;
  const fm = new pc.StandardMaterial(); fm.useLighting = false; fm.diffuse.set(0, 0, 0); fm.emissive.set(1, .55, .2); fm.opacity = .6; fm.blendType = pc.BLEND_ADDITIVEALPHA; fm.depthWrite = false; fm.cull = pc.CULLFACE_NONE; fm.update();
  // the pack has no landing gear: legs and wheels from its measurements, hanging from the belly (y = top) so scaling folds them
  const top = D.top, G = gm ? null : new Geometry(), Y = y => y - top;   // the gear entity sits at y = top, so its geometry is relative to it
  if (!gm) for (const w of D.meta.gear) { const x = w.x, z = w.z, tx = x * .55;   // the leg runs from just inside the wheel up into the belly
    G.beam([tx, 0, z], [x, Y(w.r), z], .045, '#9aa0a6', 8);
    G.beam([x - w.w / 2, Y(w.r), z], [x + w.w / 2, Y(w.r), z], w.r, '#16181b', 14); G.beam([x - w.w / 2 - .01, Y(w.r), z], [x + w.w / 2 + .01, Y(w.r), z], w.r * .55, '#b9bec3', 10); }
  return { meshes, surfs, doors: du ? [du[1], du[2]] : null, flame: [pc.Mesh.fromGeometry(device, cg), fm], flames: id === 'a10' ? [] : D.meta.nozzles, gear: G, gearMesh: gm ? [gm[1], gm[2]] : null, top, meta: D.meta, box: D.box };
}
