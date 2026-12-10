/* v110.103: imported aircraft models (personal use only: remove before any public release).
 * The F-16 comes from the Atoll Aces artifact's model pack (models/f16.aam, textures f16_*.jpg): a third-party 3D model,
 * all rights stay with its authors. See docs/CREDITS-MODELS.md. The pack is a small binary: "AAM1", the length of a JSON
 * header, then quantised positions, normals, uvs and indices per part, in metres, nose toward -z, with measurements.
 * decodeAam() is pure (tested in tools/grove/aircraft-ext-test.mjs); it returns the parts in the game's frame
 * (+z forward, y up from the ground under the wheels), a half turn about y of the pack's frame, so winding is kept.
 * loadExt() turns them into PlayCanvas meshes with the paint, normal and roughness textures. */
/* carve(part, box, hinge): cut the part's triangles at the planes of an axis box and, with a hinge (two points of the hinge line), at the vertical plane through
 * it: what lies inside the box and aft of the hinge becomes a part of its own, the rest stays. Triangles on the border are clipped (position, normal and uv
 * interpolated), so the cut is exact however coarse the mesh. */
export function carve(part, box, hinge) {
  const pl = [[1, 0, 0, box[0]], [-1, 0, 0, -box[1]], [0, 1, 0, box[2]], [0, -1, 0, -box[3]], [0, 0, 1, box[4]], [0, 0, -1, -box[5]]];   // inside: n . p >= d
  if (hinge) { const [a, b] = hinge, l = [0, 1, 2].map(j => b[j] - a[j]), h = Math.abs(l[1]) > Math.abs(l[0]) ? [1, 0, 0] : [0, 1, 0];
    let n = [l[1] * h[2] - l[2] * h[1], l[2] * h[0] - l[0] * h[2], l[0] * h[1] - l[1] * h[0]]; const k = Math.hypot(...n) * (n[2] > 0 ? -1 : 1); n = n.map(v => v / k);   // aft (-z) is inside
    pl.push([...n, n[0] * a[0] + n[1] * a[1] + n[2] * a[2]]); }
  const { pos, nrm, uv, idx } = part, V = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2], uv ? uv[i * 2] : 0, uv ? uv[i * 2 + 1] : 0];
  const split = (poly, [nx, ny, nz, d]) => { const inn = [], out = [];
    for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], sp = nx * p[0] + ny * p[1] + nz * p[2] - d, sq = nx * q[0] + ny * q[1] + nz * q[2] - d;
      (sp >= 0 ? inn : out).push(p); if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq), v = p.map((x, j) => x + (q[j] - x) * t); inn.push(v); out.push(v); } }
    return [inn, out]; };
  const kept = [], bodyP = [], cutP = [];
  for (let t = 0; t < idx.length; t += 3) {
    const vs = [0, 1, 2].map(k => V(idx[t + k]));
    if ([0, 1, 2].some(j => vs.every(v => v[j] < box[j * 2]) || vs.every(v => v[j] > box[j * 2 + 1]))) { kept.push(idx[t], idx[t + 1], idx[t + 2]); continue; }
    let rest = vs; for (const p of pl) { const [inn, out] = split(rest, p); if (out.length > 2) bodyP.push(out); rest = inn; if (rest.length < 3) break; }
    if (rest.length > 2) cutP.push(rest);
  }
  const pack = (polys, base) => { const P = [], N = [], U = [], I = []; let n = base;
    for (const poly of polys) { for (let i = 1; i < poly.length - 1; i++) for (const v of [poly[0], poly[i], poly[i + 1]]) { P.push(v[0], v[1], v[2]); const l = Math.hypot(v[3], v[4], v[5]) || 1; N.push(v[3] / l, v[4] / l, v[5] / l); U.push(v[6], v[7]); I.push(n++); } }
    return { P, N, U, I }; };
  const nb = pack(bodyP, pos.length / 3), cp = pack(cutP, 0);
  return { body: { pos: Float32Array.from([...pos, ...nb.P]), nrm: Float32Array.from([...nrm, ...nb.N]), uv: uv && Float32Array.from([...uv, ...nb.U]), idx: Uint32Array.from([...kept, ...nb.I]) },
    cut: { pos: Float32Array.from(cp.P), nrm: Float32Array.from(cp.N), uv: uv && Float32Array.from(cp.U), idx: Uint32Array.from(cp.I) } };
}
export function decodeAam(u8, sc = [1, 1, 1], lift = 0, cuts = []) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (String.fromCharCode(...u8.subarray(0, 4)) !== 'AAM1') throw new Error('not an AAM1 pack');
  const hl = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + hl))), base = 8 + hl, up = -(H.meta.ground || 0) + lift / sc[1];
  const parts = {}, box = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
  for (const p of H.parts) {
    const n = p.nv, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) {
      const c = i % 3, v = p.posMin[c] + dv.getUint16(base + p.pos + i * 2, true) / 65535 * p.posRange[c], q = dv.getInt8(base + p.nrm + i) / 127;
      pos[i] = (c === 1 ? v + up : -v) * sc[c]; nrm[i] = (c === 1 ? q : -q) / sc[c];   // a half turn about y: x and z change sign; a squeezed model's normals follow the inverse scale
      if (p.name === 'body') { box.min[c] = Math.min(box.min[c], pos[i]); box.max[c] = Math.max(box.max[c], pos[i]); }
    }
    for (let i = 0; i < n * 3; i += 3) { const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1; nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l; }
    let uv = null;
    if (p.uv != null) { uv = new Float32Array(n * 2); for (let i = 0; i < n * 2; i++) { const c = i % 2; uv[i] = p.uvMin[c] + dv.getUint16(base + p.uv + i * 2, true) / 65535 * p.uvRange[c]; } }
    const idx = p.idx32 ? new Uint32Array(p.ni) : new Uint16Array(p.ni);
    for (let i = 0; i < p.ni; i++) idx[i] = p.idx32 ? dv.getUint32(base + p.idx + i * 4, true) : dv.getUint16(base + p.idx + i * 2, true);
    parts[p.name] = { pos, nrm, uv, idx, color: p.color };
  }
  const m = H.meta, flip = a => [-a[0] * sc[0], (a[1] + up) * sc[1], -a[2] * sc[2]], top = box.min[1] + .25;   // the gear hangs from the belly: its geometry is relative to y = top
  if (parts.gear) for (let i = 1; i < parts.gear.pos.length; i += 3) parts.gear.pos[i] -= top;
  // moving surfaces. The F-16's come as separate parts; for the other packs they are cut out of the body at their hinge (carve). Either way the part's
  // vertices end up relative to its hinge, and g gives radians per unit of elevator (de), aileron (da) and rudder (dr), signed so that + is: elevator
  // trailing edge up (pull), right aileron up and left down (roll right), rudder to the pilot's right (game right is -x)
  const surfaces = {};
  const surf = (n, pv, ax, kind) => {
    const k = Math.hypot(...ax); ax = ax.map(v => v / k);
    const P = parts[n].pos, c = [0, 0, 0], R = n.endsWith('R'), g = { de: 0, da: 0, dr: 0 };
    for (let i = 0; i < P.length; i += 3) for (let j = 0; j < 3; j++) { P[i + j] -= pv[j]; c[j] += P[i + j] / (P.length / 3); }
    const w = [ax[1] * c[2] - ax[2] * c[1], ax[2] * c[0] - ax[0] * c[2], ax[0] * c[1] - ax[1] * c[0]], tu = Math.sign(w[1]) || 1;   // axis x centroid: the way + moves the part's middle
    if (kind === 'rud') g.dr = (Math.sign(-w[0]) || 1) * .5;
    else { if (kind !== 'ail') g.de = tu * .44; if (kind !== 'elev') g.da = tu * (R ? 1 : -1) * (kind === 'ail' ? .35 : .2); }
    surfaces[n] = { pivot: pv, axis: ax, g };
  };
  for (const [n, s] of Object.entries(m.surfaces || {})) if (parts[n]) surf(n, flip(s.pivot), [-s.axis[0], s.axis[1], -s.axis[2]], n.startsWith('elev') ? 'elev' : n === 'rudder' ? 'rud' : 'ail');
  for (const c of cuts) { const r = carve(parts.body, c.box, c.hinge); if (!r.cut.idx.length) continue; parts.body = { ...parts.body, ...r.body }; parts[c.name] = r.cut; surf(c.name, c.pivot, c.axis, c.kind); }
  return { parts, box, top, surfaces, meta: { len: m.realLen * sc[2], gear: (m.gear || []).map(g => ({ ...g, x: -g.x * sc[0], z: -g.z * sc[2] })), nozzles: (m.nozzles || []).map(z => { const [x, y, zz] = flip([z.x, z.y, z.z]); return { x, y, z: zz, r: z.r * sc[0] }; }) } };
}

/* game aircraft id -> model pack (the F-16's is the small one with its own paint, roughness and pilot maps; the others are colour + normal + orm, roughness in g and metalness in b) */
export const EXT_PACKS = { f16: 'f16', fa18: 'f18n', f15: 'f15n', f22: 'f22', f35: 'f35', a10: 'a10', starscream: 'f15n', batwing: 'b2' };
/* per game aircraft: tint (the paint map's multiplier), sc (x, y, z squeeze to the game's span, height and length), lift (belly clearance for a pack
 * that has no landing gear), gear (wheels for such a pack: {nose,x,z,r,w}). The Batwing is the B-2 squeezed (51 m span to 16, 21 m long to 11). */
/* the moving surfaces cut out of a body (carve): both sides from one description in the left (+x) half; box = [x0, x1, y0, y1, z0, z1], hinge = two points of the hinge line
 * (what is aft of it moves), pivot and axis = what it turns about; kind: stab (whole stabilator: pitch and roll), elev, ail, rud. Found from top views of each model. */
const pair = (base, kind, box, hinge, pivot, axis) => [['L', 1], ['R', -1]].map(([sd, m]) => ({ name: base + sd, kind, box: m > 0 ? box : [-box[1], -box[0], box[2], box[3], box[4], box[5]],
  hinge: hinge && hinge.map(p => [p[0] * m, p[1], p[2]]), pivot: [pivot[0] * m, pivot[1], pivot[2]], axis: [axis[0] * m, axis[1], axis[2]] }));
const F15 = { cuts: [...pair('stab', 'stab', [1.7, 4.5, 2.0, 2.6, -9.8, -6.2], null, [2.0, 2.3, -7.6], [1, 0, 0]),
  ...pair('ail', 'ail', [3.2, 6.7, 1.9, 3.0, -6.0, -3.0], [[3.2, 2.5, -4.4], [6.4, 2.5, -4.4]], [3.2, 2.5, -4.4], [1, 0, 0]),
  ...pair('rud', 'rud', [1.4, 2.2, 2.7, 6.0, -9.0, -5.5], [[1.7, 2.8, -7.4], [1.7, 5.7, -7.7]], [1.7, 2.8, -7.4], [0, 1, -.1])] };
/* per game aircraft: tint (the paint map's multiplier), sc (x, y, z squeeze to the game's span, height and length), lift (belly clearance for a pack
 * that has no landing gear), gear (wheels for such a pack: {nose,x,z,r,w}), cuts (surfaces). The Batwing is the B-2 squeezed (51 m span to 16, 21 m long to 11). */
export const EXT_OPT = {
  f15: F15, starscream: { ...F15, tint: [.78, .84, 1.08] },
  f22: { cuts: [...pair('stab', 'stab', [1.7, 4.7, 1.7, 2.5, -9.8, -5.75], null, [2.2, 2.1, -6.7], [1, 0, 0]),
    ...pair('ail', 'ail', [3.6, 6.9, 1.6, 2.7, -5.6, -2.0], [[3.6, 2.1, -4.0], [6.4, 2.1, -2.8]], [3.6, 2.1, -4.0], [2.8, 0, 1.2]),
    ...pair('rud', 'rud', [1.3, 3.2, 2.4, 5.5, -7.2, -4.0], [[1.7, 2.6, -5.9], [2.7, 4.9, -5.9]], [1.7, 2.6, -5.9], [1, 2.3, 0])] },
  fa18: { cuts: [...pair('stab', 'stab', [1.0, 3.5, 1.9, 2.8, -8.7, -6.0], null, [1.6, 2.4, -7.3], [1, 0, 0]),
    ...pair('ail', 'ail', [3.4, 6.3, 1.9, 3.0, -5.0, -2.0], [[3.4, 2.3, -3.1], [6.2, 2.3, -2.8]], [3.4, 2.3, -3.1], [2.8, 0, .3]),
    ...pair('rud', 'rud', [1.0, 2.4, 2.5, 5.2, -6.7, -4.0], [[1.5, 2.6, -5.5], [1.9, 4.9, -5.7]], [1.5, 2.6, -5.5], [.4, 2.3, -.2])] },
  f35: { cuts: [...pair('stab', 'stab', [2.4, 4.4, 1.6, 2.7, -7.8, -4.7], null, [2.6, 2.1, -6.0], [1, 0, 0]),
    ...pair('ail', 'ail', [3.4, 6.7, 1.7, 2.7, -5.5, -2.5], [[3.4, 2.2, -3.4], [6.4, 2.2, -3.2]], [3.4, 2.2, -3.4], [3, 0, .2]),
    ...pair('rud', 'rud', [1.3, 2.8, 2.6, 4.8, -7.2, -4.4], [[1.8, 2.8, -6.0], [2.4, 4.4, -6.2]], [1.8, 2.8, -6.0], [.6, 1.6, -.2])] },
  a10: { cuts: [...pair('elev', 'elev', [.9, 3.3, 1.7, 3.1, -8.2, -5.8], [[.9, 2.4, -7.2], [3.0, 2.4, -7.2]], [.9, 2.4, -7.2], [1, 0, 0]),
    ...pair('rud', 'rud', [2.6, 3.4, 3.2, 5.2, -7.6, -5.4], [[3.0, 3.2, -6.9], [3.0, 4.9, -6.9]], [3.0, 3.2, -6.9], [0, 1, 0]),
    ...pair('ail', 'ail', [5.0, 8.9, 1.7, 3.4, -2.0, 1.2], [[5.0, 2.5, -.4], [8.6, 2.5, -.4]], [5.0, 2.5, -.4], [1, 0, 0])] },
  batwing: { sc: [.31, .85, .52], lift: 1.1, gear: [{ nose: true, x: 0, z: 4, r: .3, w: .2 }, { x: -1.5, z: -1.2, r: .4, w: .24 }, { x: 1.5, z: -1.2, r: .4, w: .24 }],
    cuts: pair('ail', 'ail', [4.4, 8.4, .3, 3.0, -5.6, -1.0], [[4.4, 2.3, -2.1], [7.6, 2.3, -4.3]], [4.4, 2.3, -2.1], [3.2, 0, -2.2]) },
};
/* one plane's meshes: [mesh, material] pairs for the body, glass and pilot, and the wheels as a vertex-coloured Geometry */
export async function loadExt(pc, device, Geometry, base, id = 'f16') {
  const pack = EXT_PACKS[id], small = pack === 'f16', O = EXT_OPT[id] || {};
  const get = async f => { const r = await fetch(base + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r; };
  const D = decodeAam(new Uint8Array(await (await get(pack + '.aam')).arrayBuffer()), O.sc, O.lift, O.cuts); if (O.gear) D.meta.gear = O.gear;   // already in the game's frame
  const tex = async (f, srgb) => { const blob = await (await get(f)).blob(), img = await createImageBitmap(blob, { imageOrientation: 'none' });   // three's loader flips; so do we
    const t = new pc.Texture(device, { name: f, format: srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, anisotropy: 8, flipY: true });
    t.setSource(img); return t; };
  const [paint, nrmT, rough, pilotT] = await Promise.all(small ? [tex('f16_paint.jpg', true), tex('f16_normal.jpg', false), tex('f16_rough.jpg', false), tex('f16_pilot.jpg', true)] : [tex(pack + '_color.jpg', true), tex(pack + '_normal.jpg', false), tex(pack + '_orm.jpg', false), null]);
  const skin = new pc.StandardMaterial(); skin.diffuse.set(...(O.tint || [1, 1, 1])); skin.diffuseMap = paint; skin.normalMap = nrmT; skin.bumpiness = 1; skin.useMetalness = true; skin.metalness = small ? .3 : 1; skin.glossMap = rough; skin.glossMapChannel = small ? 'r' : 'g'; skin.glossInvert = true; skin.gloss = 1; skin.useSkybox = false;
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
  const dbg = typeof location !== 'undefined' && /surfdebug/.test(location.search), red = new pc.StandardMaterial();   // ?surfdebug paints the moving surfaces red
  red.diffuse.set(1, 0, 0); red.useLighting = false; red.emissive.set(1, 0, 0); red.update();
  const surfs = all.filter(([n]) => D.surfaces[n]).map(([n, m, s]) => ({ mesh: m, mat: dbg ? red : s, ...D.surfaces[n] }));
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
