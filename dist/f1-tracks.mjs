/* v110.84: the Formula One circuits (Miami, Monaco, Spa), each a place of its own like the endless I-95.
 * The layouts are drawn by hand from the circuits' well-known shapes (not traced from a map) and scaled to the real lap
 * length; they are flat (Spa's hills are not modelled yet). Pure JS for the surface (the physics and the Node tests use
 * it); buildTracks() draws them in PlayCanvas.
 *   surfaceAt(x, z)  road, kerb, run-off, or a solid wall exactly where the walls are drawn
 *   progress(x, z)   metres round the lap from the start line, and the distance from the middle of the track
 *   spawn(slot)      a grid slot behind the line, facing the first corner */
export const TRACKS = {
  miami: { name: 'Miami', length: 5412, width: 14, runoff: 'paved', wall: 9, colour: '#5d8a49',
    pts: [[0, 0], [0, 300], [40, 360], [120, 380], [160, 340], [150, 280], [200, 240], [280, 250], [300, 320], [260, 420], [300, 480], [600, 480], [980, 470], [1010, 430], [990, 390], [900, 380], [880, 330], [920, 280], [960, 120], [940, 40], [860, 0], [700, -20], [560, 0], [520, 60], [460, 80], [400, 40], [300, -40], [120, -60], [40, -40]] },
  monaco: { name: 'Monaco', length: 3337, width: 10, runoff: 'street', wall: 1.6, colour: '#8d8a84',
    pts: [[24, 16], [220, 16], [270, 32], [290, 70], [330, 200], [360, 290], [380, 330], [430, 350], [470, 330], [505, 290], [528, 250], [515, 212], [478, 214], [462, 188], [495, 160], [540, 140], [650, 150], [760, 160], [820, 150], [850, 130], [840, 110], [810, 105], [700, 90], [600, 70], [560, 60], [520, 40], [490, 50], [460, 30], [420, 40], [380, 20], [340, -10], [300, -30], [250, -35], [230, -20], [210, -40], [150, -45], [80, -40], [30, -40], [-6, -34], [-24, -16], [-22, 2], [-6, 12]] },
  spa: { name: 'Spa', length: 7004, width: 14, runoff: 'grass', wall: 22, colour: '#4f7d3f',
    elev: { 0: 0, 1: 1, 2: 2, 4: 1.5, 5: -3, 6: -11, 7: -16, 8: -13, 9: 0, 10: 9, 11: 20, 12: 28, 13: 33, 15: 32, 17: 22, 19: 8, 21: -6, 23: -18, 25: -28, 26: -33, 28: -30, 30: -22, 32: -12, 34: -6, 36: -2, 37: 0 },
    pts: [[0, 0], [0, 250], [10, 330], [-20, 360], [-60, 340], [-60, 280], [-80, 180], [-110, 120], [-120, 80], [-90, 40], [-100, -40], [-160, -300], [-230, -600], [-250, -700], [-220, -740], [-260, -780], [-320, -800], [-380, -830], [-420, -870], [-400, -910], [-350, -925], [-290, -965], [-250, -1040], [-200, -1110], [-130, -1135], [-60, -1095], [0, -1015], [35, -925], [45, -820], [30, -700], [60, -560], [90, -420], [100, -300], [120, -160], [110, -100], [80, -80], [60, -60], [30, -40]] }
};
export const KERB = 1.4;

/* a closed Catmull-Rom loop through the points, resampled every `step` metres, scaled to the real lap length */
function loop(pts, length, step = 2) {
  const n = pts.length, P = i => pts[((i % n) + n) % n], dense = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < 12; k++) { const t = k / 12, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    dense.push([0, 1].map(j => .5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t * t * t))); }
  let L = 0; for (let i = 0; i < dense.length; i++) L += Math.hypot(dense[(i + 1) % dense.length][0] - dense[i][0], dense[(i + 1) % dense.length][1] - dense[i][1]);
  const k = length / L, scaled = dense.map(([x, z]) => [x * k, z * k]);
  // even spacing
  const out = [scaled[0]]; let carry = 0;
  for (let i = 0; i < scaled.length; i++) { const a = scaled[i], b = scaled[(i + 1) % scaled.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let t = step - carry; while (t <= l) { out.push([a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l]); t += step; } carry = l - (t - step); }
  if (Math.hypot(out.at(-1)[0] - out[0][0], out.at(-1)[1] - out[0][1]) < step * .5) out.pop();
  out.scale = k;
  // v110.100: where each control point falls round the lap (metres), for the elevation profile
  { let a = 0; out.ctrl = []; for (let i = 0; i < dense.length; i++) { if (i % 12 === 0) out.ctrl.push(a * k); a += Math.hypot(dense[(i + 1) % dense.length][0] - dense[i][0], dense[(i + 1) % dense.length][1] - dense[i][1]); } }
  return out;
}

export function makeTrack(id) {
  const T = TRACKS[id], c = loop(T.pts, T.length), n = c.length, hw = T.width / 2, wallD = hw + KERB + T.wall;
  // headings, the left normal (x right, z forward: left of travel is (-cos h, sin h)) and how sharp each point is
  const head = c.map((p, i) => { const q = c[(i + 1) % n], o = c[(i - 1 + n) % n]; return Math.atan2(q[0] - o[0], q[1] - o[1]); });
  const turn = head.map((h, i) => { let d = head[(i + 3) % n] - head[(i - 3 + n) % n]; d = Math.atan2(Math.sin(d), Math.cos(d)); return d / 12; });   // radians per metre
  const corner = turn.map((_, i) => { let m = 0; for (let k = -6; k <= 6; k++) m = Math.max(m, Math.abs(turn[(i + k + n) % n])); return m > 1 / 120; });
  const s = c.map((_, i) => i * 2);
  // a 20 m grid of the centre-line points for nearest-point queries
  const G = 20, grid = new Map(), key = (x, z) => Math.floor(x / G) + ',' + Math.floor(z / G);
  c.forEach((p, i) => { const k = key(p[0], p[1]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); });
  const reach = Math.ceil((wallD + 4) / G);
  function nearest(x, z) {
    const cx = Math.floor(x / G), cz = Math.floor(z / G); let best = -1, bd = Infinity;
    for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) for (const i of grid.get((cx + a) + ',' + (cz + b)) || []) { const d = (c[i][0] - x) ** 2 + (c[i][1] - z) ** 2; if (d < bd) { bd = d; best = i; } }
    if (best < 0) return null;
    // refine on the two segments either side of the nearest point
    let out = null;
    for (const j of [best, (best - 1 + n) % n]) { const a = c[j], b = c[(j + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      const px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(x - px, z - pz), side = Math.sign(dx * (z - a[1]) - dz * (x - a[0])) || 1;
      if (!out || d < out.d) out = { i: j, t, d, side, s: (j + t) * 2 }; }
    return out;
  }
  const L = n * 2;
  /* v110.100: elevation. hy[i] is the road's height at each 2 m point (smooth between the control heights); heightAt(x, z)
   * is the road's height near the track, easing to a coarse height field further out (the hills the scenery stands on) */
  const hy = new Float64Array(n);
  if (T.elev) { const ks = Object.keys(T.elev).map(Number).sort((a, b) => a - b), cs = ks.map(k => [c.ctrl[k], T.elev[k]]);
    for (let i = 0; i < n; i++) { const si = i * 2; let a = cs[cs.length - 1], b = cs[0], da = si - a[0] + (si < a[0] ? L : 0), span = b[0] - a[0] + L;
      for (let k = 0; k < cs.length - 1; k++) if (si >= cs[k][0] && si < cs[k + 1][0]) { a = cs[k]; b = cs[k + 1]; da = si - a[0]; span = b[0] - a[0]; }
      const t = Math.max(0, Math.min(1, da / Math.max(1, span))), e = t * t * (3 - 2 * t); hy[i] = a[1] + (b[1] - a[1]) * e; } }
  const roadY = q => hy[q.i] + (hy[(q.i + 1) % n] - hy[q.i]) * q.t;
  const xs = c.map(p => p[0]), zs = c.map(p => p[1]), bx0 = Math.min(...xs) - 900, bz0 = Math.min(...zs) - 900, GS = 25, GW = Math.ceil((Math.max(...xs) + 900 - bx0) / GS) + 1, GH = Math.ceil((Math.max(...zs) + 900 - bz0) / GS) + 1;
  const far = new Float32Array(GW * GH);
  if (T.elev) for (let gz = 0; gz < GH; gz++) for (let gx = 0; gx < GW; gx++) { const x = bx0 + gx * GS, z = bz0 + gz * GS; let sw = 0, sh = 0;
    for (let i = 0; i < n; i += 6) { const d2 = (c[i][0] - x) ** 2 + (c[i][1] - z) ** 2 + 400, w = 1 / (d2 * d2); sw += w; sh += w * hy[i]; } far[gz * GW + gx] = sh / sw; }
  const farAt = (x, z) => { const fx = Math.max(0, Math.min(GW - 1.001, (x - bx0) / GS)), fz = Math.max(0, Math.min(GH - 1.001, (z - bz0) / GS)), ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz, A = far[iz * GW + ix], B = far[iz * GW + ix + 1], C = far[(iz + 1) * GW + ix], D = far[(iz + 1) * GW + ix + 1];
    return (A * (1 - u) + B * u) * (1 - v) + (C * (1 - u) + D * u) * v; };
  const heightAt = (x, z) => { if (!T.elev) return 0; const q = nearest(x, z), f = farAt(x, z); if (!q) return f; const w = Math.max(0, Math.min(1, (q.d - wallD) / 60)), e = w * w * (3 - 2 * w); return roadY(q) * (1 - e) + f * e; };
  return { id, ...T, c, n, L, hw, wallD, head, corner, s, nearest, hy, heightAt, scale: c.scale,
    grade(x, z, h) { const fx = Math.sin(h) * 2, fz = Math.cos(h) * 2; return (heightAt(x + fx, z + fz) - heightAt(x - fx, z - fz)) / 4; },
    bank(x, z, h) { const rx = Math.cos(h) * 1.5, rz = -Math.sin(h) * 1.5; return (heightAt(x + rx, z + rz) - heightAt(x - rx, z - rz)) / 3; },
    progress(x, z) { const q = nearest(x, z); return q ? { s: q.s, d: q.d, side: q.side, corner: corner[q.i] } : null; },
    spawn(slot = 0) { const i = (n - 12 - slot * 4) % n, p = c[i], h = head[i], side = slot % 2 ? -1 : 1; return { x: p[0] - Math.cos(h) * side * hw * .35, z: p[1] + Math.sin(h) * side * hw * .35, heading: h }; },
    onTrack(x, z) { const q = nearest(x, z); return !!q && q.d < hw; }
  };
}

/* surfaces in the physics' terms (playcanvas-grove-drive passes its own SURFACE table) */
export function trackSurface(track, SURFACE, S) {
  const solid = { ...SURFACE[S.BARRIER], name: 'barrier' }, road = SURFACE[S.ROAD], kerb = SURFACE[S.KERB], paved = SURFACE[S.PAVE], grass = SURFACE[S.GRASS];
  const runoff = track.runoff === 'grass' ? grass : paved;
  return (x, z) => {
    const q = track.nearest(x, z); if (!q || q.d >= track.wallD) return solid;
    if (q.d < track.hw) return road;
    if (q.d < track.hw + KERB) return track.corner[q.i] ? kerb : runoff;
    return runoff;
  };
}

/* the drawn circuits (PlayCanvas), one root each, hidden until used */
export function buildTracks(app, { pc, Geometry, attach, material, asphaltMaterial }) {
  const device = app.graphicsDevice, out = {};
  for (const id of Object.keys(TRACKS)) {
    const tr = makeTrack(id), root = new pc.Entity('F1 track ' + id); app.root.addChild(root); root.enabled = false;
    const { c, n, hw, head, corner, wallD } = tr, up = [0, 1, 0];
    const left = i => [-Math.cos(head[i]), Math.sin(head[i])];
    const at = (i, off) => { const l = left(i); return [c[i][0] + l[0] * off, c[i][1] + l[1] * off]; };
    // the ground under the whole circuit
    const xs = c.map(p => p[0]), zs = c.map(p => p[1]), pad = 400, x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, z0 = Math.min(...zs) - pad, z1 = Math.max(...zs) + pad;
    const ground = new Geometry(), hy = tr.hy, H = tr.heightAt;
    if (tr.elev) { const GS = 20, nx = Math.ceil((x1 - x0) / GS), nz = Math.ceil((z1 - z0) / GS), Y = []; for (let b = 0; b <= nz; b++) { Y[b] = []; for (let a = 0; a <= nx; a++) Y[b][a] = H(x0 + a * GS, z0 + b * GS) - .45; }
      for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) { const X0 = x0 + a * GS, Z0 = z0 + b * GS, p = [[X0, Y[b][a], Z0], [X0, Y[b + 1][a], Z0 + GS], [X0 + GS, Y[b + 1][a + 1], Z0 + GS], [X0 + GS, Y[b][a + 1], Z0]];
        const nn = (() => { const u = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]], v = [p[1][0] - p[3][0], p[1][1] - p[3][1], p[1][2] - p[3][2]], cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...cr) || 1; return cr[1] < 0 ? cr.map(q => -q / l) : cr.map(q => q / l); })();
        ground.polygon(p, tr.colour, [nn, nn, nn, nn]); } }
    else ground.polygon([[x0, 0, z0], [x0, 0, z1], [x1, 0, z1], [x1, 0, z0]], tr.colour, [up, up, up, up]);
    attach(app, 'Track ground ' + id, [[ground.mesh(device), material(.05)]], root).render.receiveShadows = true;
    // the asphalt, the run-off, the lines and kerbs in 100 m chunks (16-bit meshes, culled by distance)
    const roadMat = asphaltMaterial(device); roadMat.diffuseVertexColor = true; roadMat.update();
    const chunk = 50, chunks = [];
    for (let i0 = 0; i0 < n; i0 += chunk) {
      const road = new Geometry(), lit = new Geometry(), walls = new Geometry(); road.uvs = [];
      for (let i = i0; i < Math.min(n, i0 + chunk); i++) {
        const j = (i + 1) % n, yi = hy[i], yj = hy[j], q = (a, b, y, col, g = lit) => { const A = at(i, a), B = at(i, b), C = at(j, b), D = at(j, a); g.polygon([[A[0], y + yi, A[1]], [D[0], y + yj, D[1]], [C[0], y + yj, C[1]], [B[0], y + yi, B[1]]], col, [up, up, up, up]); };
        // asphalt (with world uvs for the grain)
        { const A = at(i, hw), B = at(i, -hw), C = at(j, -hw), D = at(j, hw); road.polygon([[A[0], .02 + yi, A[1]], [D[0], .02 + yj, D[1]], [C[0], .02 + yj, C[1]], [B[0], .02 + yi, B[1]]], '#ffffff', [up, up, up, up], null, [A, D, C, B].map(p => [p[0] * .25, p[1] * .25])); }
        // run-off beside it: paved (Miami, Monaco) or grass with a gravel edge (Spa)
        for (const sd of [1, -1]) {
          const a = sd * hw, b = sd * (wallD - .1), col = tr.runoff === 'grass' ? '#5f8c4a' : tr.runoff === 'street' ? '#7a7c7e' : '#6c6f71';
          q(a, b, .012, col);
          // white edge line, and a red / white kerb on the corners
          q(sd * (hw - .45), sd * (hw - .25), .03, '#f2f2ee');
          if (corner[i]) q(sd * hw, sd * (hw + KERB), .035, Math.floor(i / 1.5) % 2 ? '#d22b2b' : '#f2f2ee');
        }
        // walls: Armco (Monaco), concrete with fence posts (Miami), tyre walls (Spa); dropped where a tight inside offset
        // would fold back over the track (the surface stays solid there by distance)
        for (const sd of [1, -1]) {
          const A = at(i, sd * (wallD + .25)), B = at(j, sd * (wallD + .25)), okA = tr.nearest(A[0], A[1]), okB = tr.nearest(B[0], B[1]);
          if (!okA || !okB || okA.d < wallD - .3 || okB.d < wallD - .3) continue;
          const h = id === 'spa' ? .9 : 1.05, col = id === 'monaco' ? '#b9bdc2' : id === 'spa' ? '#2a2d31' : '#cfcec7', l = [-Math.sin(head[i]) * 0, 0];
          void l; const len = Math.hypot(B[0] - A[0], B[1] - A[1]) + .05, mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
          const hd = Math.atan2(B[0] - A[0], B[1] - A[1]), fx = Math.sin(hd), fz = Math.cos(hd), rx = Math.cos(hd), rz = -Math.sin(hd), ym = (yi + yj) / 2 - .05, P = (u, v, y) => [mx + fx * u + rx * v, y + ym, mz + fz * u + rz * v];
          const t = .25, faces = [[[P(-len / 2, -t, 0), P(len / 2, -t, 0), P(len / 2, -t, h), P(-len / 2, -t, h)], [-rx, 0, -rz]], [[P(len / 2, t, 0), P(-len / 2, t, 0), P(-len / 2, t, h), P(len / 2, t, h)], [rx, 0, rz]],
            [[P(-len / 2, -t, h), P(len / 2, -t, h), P(len / 2, t, h), P(-len / 2, t, h)], up]];
          for (const [f, nn] of faces) walls.polygon(f, f === faces[2][0] ? '#d9dcdf' : col, [nn, nn, nn, nn]);
          if (id === 'miami' && i % 4 === 0) walls.box(mx + rx * sd * .3, ym, mz + rz * sd * .3, .06, 3.2, .06, '#7d8287');   // debris fence posts
        }
      }
      const cx = c[Math.min(n - 1, i0 + chunk / 2)];
      const e = attach(app, `Track ${id} ${i0}`, [[road.mesh(device), roadMat], [lit.mesh(device), material(.12)], [walls.mesh(device), material(.2)]], root); e.render.receiveShadows = true;
      chunks.push({ e, x: cx[0], z: cx[1] });
    }
    // start line, grid boxes, the pit wall and a gantry with lights; scenery per circuit
    { const g = new Geometry(), i = 0, h = head[i], fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h), p = c[i];
      for (let k = 0; k < 14; k++) for (let r = 0; r < 2; r++) { const v = -hw + (k + .5) * (2 * hw / 14), u = r * .8; g.box(p[0] + rx * v + fx * u, .03, p[1] + rz * v + fz * u, 2 * hw / 14, .005, .8, (k + r) % 2 ? '#101214' : '#f2f2ee'); }
      for (let slot = 0; slot < 10; slot++) { const sp = tr.spawn(slot); g.box(sp.x, .03, sp.z, 2.0, .004, .15, '#f2f2ee'); }
      for (const sd of [1, -1]) g.box(p[0] + rx * sd * (hw + 3), 0, p[1] + rz * sd * (hw + 3), .3, 6.5, .3, '#3a3f45');
      g.box(p[0], 6.2, p[1], (hw + 3) * 2 + .3, .5, .4, '#2a2d31');
      for (let k = 0; k < 5; k++) g.box(p[0] + rx * (k - 2) * .9, 5.6, p[1] + rz * (k - 2) * .9, .45, .45, .2, '#c3202b');
      // grandstands along the start straight, the pit building opposite
      for (let k = -3; k <= 3; k++) { const u = k * 24 - 30; for (let r = 0; r < 8; r++) g.box(p[0] + fx * u + rx * (wallD + 4 + r * 1.2), r * .7, p[1] + fz * u + rz * (wallD + 4 + r * 1.2), 22 * Math.abs(fz) + 1.2 * Math.abs(fx), .7, 22 * Math.abs(fx) + 1.2 * Math.abs(fz), r % 2 ? '#5a6470' : '#6c7684'); }
      g.box(p[0] - fx * 40 - rx * (wallD + 18), 0, p[1] - fz * 40 - rz * (wallD + 18), 30 * Math.abs(rx) + 200 * Math.abs(fx), 9, 30 * Math.abs(rz) + 200 * Math.abs(fz), '#d9dcdf');
      // Monaco: buildings close behind the walls; Miami: the stadium in the infield; Spa: forest
      let seed = id.length * 977; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const ctrlI = k => Math.round(c.ctrl[k] / 2) % n, inside = (x, z) => { let ins = false; for (let a = 0, b = n - 1; a < n; b = a++) { const A = c[a], B = c[b]; if ((A[1] > z) !== (B[1] > z) && x < (B[0] - A[0]) * (z - A[1]) / (B[1] - A[1]) + A[0]) ins = !ins; } return ins; };
      const outSide = i => { const l = left(i), p = [c[i][0] + l[0] * 40, c[i][1] + l[1] * 40]; return inside(p[0], p[1]) ? -1 : 1; };
      const span = (k0, k1) => { const a = ctrlI(k0), b = ctrlI(k1), r = []; for (let i = a; i !== b; i = (i + 1) % n) r.push(i); return r; };
      const dbl = (G, p, col, nn) => { G.polygon(p, col, p.map(() => nn)); G.polygon([...p].reverse(), col, p.map(() => nn.map(v => -v))); }, quadUp = (G, p, col) => dbl(G, p, col, up);
      const nearTW = (i2, sd) => id === 'monaco' && ((span(15, 18).includes(i2)) || (span(19, 34).includes(i2) && sd === outSide(i2)));   // no buildings over the tunnel or in the harbour
      if (id === 'monaco') for (let i2 = 0; i2 < n; i2 += 18) for (const sd of [1, -1]) { const b = at(i2, sd * (wallD + 9 + rnd() * 6)), q2 = tr.nearest(b[0], b[1]); if (!q2 || q2.d < wallD + 6 || nearTW(i2, sd)) continue; g.box(b[0], 0, b[1], 14, 12 + rnd() * 30, 14, ['#e6d6b8', '#f1e7d0', '#d9c3a0', '#ece2cf'][Math.floor(rnd() * 4)]); }
      // v110.100 landmarks (QA: "recognizable street sections, including the waterfront and tunnel"; "readable stadium
      // surroundings"). Section indices are the layout's control points (TRACKS[id].pts), found round the lap by ctrlS().
      if (id === 'monaco') {
        // the tunnel under the Fairmont: walls, a roof and strip lights from Portier's exit to the chicane
        const tun = span(15, 18), T2 = new Geometry();
        for (let k = 0; k < tun.length - 1; k += 1) { const i = tun[k], j = tun[k + 1];
          for (const sd of [1, -1]) { const A = at(i, sd * (wallD + .3)), B = at(j, sd * (wallD + .3)); dbl(T2, [[A[0], 0, A[1]], [B[0], 0, B[1]], [B[0], 6.8, B[1]], [A[0], 6.8, A[1]]], '#8d8578', [-left(i)[0] * sd, 0, -left(i)[1] * sd]); }
          const A = at(i, wallD + .3), B = at(j, wallD + .3), C2 = at(j, -wallD - .3), D2 = at(i, -wallD - .3);
          dbl(T2, [[A[0], 6.8, A[1]], [D2[0], 6.8, D2[1]], [C2[0], 6.8, C2[1]], [B[0], 6.8, B[1]]], '#5d5850', [0, -1, 0]);
          dbl(T2, [[A[0], 7.6, A[1]], [B[0], 7.6, B[1]], [C2[0], 7.6, C2[1]], [D2[0], 7.6, D2[1]]], '#9a8f7a', up);
          if (k % 4 === 0) for (const sd of [.35, -.35]) { const L1 = at(i, sd * hw), L2 = at(j, sd * hw); dbl(T2, [[L1[0], 6.75, L1[1]], [L2[0], 6.75, L2[1]], [L2[0] + .01, 6.75, L2[1] + .01], [L1[0] + .01, 6.75, L1[1] + .01]], '#fff6d8', [0, -1, 0]); T2.box((L1[0] + L2[0]) / 2, 6.6, (L1[1] + L2[1]) / 2, .5, .12, 1.6, '#fff3c4'); } }
        attach(app, 'Monaco tunnel', [[T2.mesh(device), material(.2)]], root);
        // the harbour: open water off the waterfront from the chicane round Tabac and the pool to Rascasse, with yachts
        const wf = span(19, 34), W = new Geometry();
        for (let k = 0; k < wf.length - 1; k++) { const i = wf[k], j = wf[k + 1], sd = outSide(i), A = at(i, sd * (wallD + 1.5)), B = at(j, sd * (wallD + 1.5)), C2 = at(j, sd * 420), D2 = at(i, sd * 420);
          quadUp(W, [[A[0], -.4, A[1]], [D2[0], -.4, D2[1]], [C2[0], -.4, C2[1]], [B[0], -.4, B[1]]], '#1f6f8f'); quadUp(W, [[A[0], .02, A[1]], [B[0], .02, B[1]], [B[0], .02, B[1]], [A[0], .02, A[1]]], '#c9c2b2');
          if (k % 22 === 11) { const p = at(i, sd * (wallD + 18 + (k % 3) * 9)), h = head[i], fx = Math.sin(h), fz = Math.cos(h), Lh = 22 + (k % 5) * 6;   // a moored yacht: hull, two decks, a dark band of windows
            W.box(p[0], -.4, p[1], Math.abs(fz) * 6 + Math.abs(fx) * Lh, 2.2, Math.abs(fx) * 6 + Math.abs(fz) * Lh, '#f4f5f2'); W.box(p[0], 1.8, p[1], Math.abs(fz) * 4.6 + Math.abs(fx) * Lh * .6, 2.0, Math.abs(fx) * 4.6 + Math.abs(fz) * Lh * .6, '#eceee8');
            W.box(p[0], 2.5, p[1], Math.abs(fz) * 4.7 + Math.abs(fx) * Lh * .55, .6, Math.abs(fx) * 4.7 + Math.abs(fz) * Lh * .55, '#1d2a35'); W.box(p[0], 3.8, p[1], Math.abs(fz) * 3.4 + Math.abs(fx) * Lh * .3, 1.4, Math.abs(fx) * 3.4 + Math.abs(fz) * Lh * .3, '#f4f5f2'); } }
        attach(app, 'Monaco harbour', [[W.mesh(device), material(.35)]], root);
        // the Casino on its square (outside Massenet / Casino corner): a long facade, two towers and a green dome
        { const i = ctrlI(6), sd = outSide(i), p = at(i, sd * (wallD + 30)), h = head[i], fx = Math.sin(h), fz = Math.cos(h);
          g.box(p[0], 0, p[1], Math.abs(fz) * 22 + Math.abs(fx) * 60, 16, Math.abs(fx) * 22 + Math.abs(fz) * 60, '#e8d6b0');
          for (const e of [-1, 1]) { const q = [p[0] + fx * e * 27, p[1] + fz * e * 27]; g.box(q[0], 16, q[1], 7, 12, 7, '#e8d6b0'); g.beam([q[0], 28, q[1]], [q[0], 33, q[1]], 2.8, '#5f8a6c', 10); }
          g.beam([p[0], 16, p[1]], [p[0], 24, p[1]], 7, '#5f8a6c', 14); g.box(p[0] - fz * sd * 0, 0, p[1], 4, 9, 4, '#d8c49a'); }
      }
      if (id === 'miami') {
        // Hard Rock Stadium in the infield: a tiered bowl and the canopy roof held up by four corner masts
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, ring = (rx, rz, y0, y1, col, k = 40) => { for (let a = 0; a < k; a++) { const a0 = a / k * Math.PI * 2, a1 = (a + 1) / k * Math.PI * 2, P = (ang, r2, y) => [cx + Math.cos(ang) * rx * r2, y, cz + Math.sin(ang) * rz * r2];
          dbl(g, [P(a0, 1, y0), P(a1, 1, y0), P(a1, 1, y1), P(a0, 1, y1)], col, [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)]); } };
        for (let t = 0; t < 4; t++) { const k = 40, r0 = 1 - t * .08, y0 = 4 + t * 7; for (let a = 0; a < k; a++) { const a0 = a / k * Math.PI * 2, a1 = (a + 1) / k * Math.PI * 2, P = (ang, r2, y) => [cx + Math.cos(ang) * 140 * r2, y, cz + Math.sin(ang) * 110 * r2];
          dbl(g, [P(a0, r0, y0), P(a1, r0, y0), P(a1, r0 - .1, y0 + 7), P(a0, r0 - .1, y0 + 7)], t % 2 ? '#20406a' : '#2c5a8f', [-Math.cos(a0) * .6, .8, -Math.sin(a0) * .6]); } }
        ring(140, 110, 0, 4, '#c9ccd0'); ring(110, 86, 32, 33, '#e8eaec');
        for (let a = 0; a < 40; a++) { const a0 = a / 40 * Math.PI * 2, a1 = (a + 1) / 40 * Math.PI * 2, P = (ang, r2) => [cx + Math.cos(ang) * 140 * r2, 36, cz + Math.sin(ang) * 110 * r2];
          dbl(g, [P(a0, 1.05), P(a1, 1.05), P(a1, .72), P(a0, .72)], '#f2f2ee', [0, 1, 0]); }
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = cx + sx * 150, z = cz + sz * 120; g.beam([x, 0, z], [x, 62, z], 1.4, '#e8eaec', 10); g.beam([x, 62, z], [cx + sx * 95, 37, cz + sz * 75], .5, '#c9ced2', 6); }
        // the "marina" beside the track: turquoise water with yachts on blocks; palms along the straights; the overpass
        { const i = ctrlI(5), sd = outSide(i), p = at(i, sd * (wallD + 60)), W = new Geometry(); const clear = (x, z, r) => { const q = tr.nearest(x, z); return !q || q.d > wallD + r; };   // the water and the yachts keep clear of the track
          for (let gx = -80; gx < 80; gx += 10) for (let gz = -60; gz < 60; gz += 10) { const x = p[0] + gx, z = p[1] + gz; if (Math.hypot(gx / 80, gz / 60) > 1 || !clear(x + 5, z + 5, 9)) continue; quadUp(W, [[x, .03, z], [x, .03, z + 10], [x + 10, .03, z + 10], [x + 10, .03, z]], '#3cc0c8'); }
          for (let k = 0; k < 6; k++) { const x = p[0] - 50 + k * 20, z = p[1] + (k % 2 ? 18 : -18); if (!clear(x, z, 16)) continue; W.box(x, .03, z, 5, 2.4, 18, '#f4f5f2'); W.box(x, 2.4, z + 1, 3.6, 1.8, 9, '#eceee8'); W.box(x, 3.0, z + 1, 3.7, .5, 8, '#1d2a35'); }
          attach(app, 'Miami marina', [[W.mesh(device), material(.35)]], root); }
        for (let i2 = 0; i2 < n; i2 += 30) for (const sd of [1, -1]) { const b = at(i2, sd * (wallD + 6)), q2 = tr.nearest(b[0], b[1]); if (!q2 || q2.d < wallD + 3) continue;
          g.beam([b[0], 0, b[1]], [b[0] + .4, 9, b[1] + .3], .22, '#8a6f4a', 6); for (let f = 0; f < 6; f++) { const a = f / 6 * Math.PI * 2; dbl(g, [[b[0] + .4, 9, b[1] + .3], [b[0] + .4 + Math.cos(a) * 3.2, 7.6, b[1] + .3 + Math.sin(a) * 3.2], [b[0] + .4 + Math.cos(a + .3) * 3.0, 7.9, b[1] + .3 + Math.sin(a + .3) * 3.0]], '#3f7a3a', up); } }
        { const i = ctrlI(20), h = head[i], p = c[i], rx = Math.cos(h), rz = -Math.sin(h), fx = Math.sin(h), fz = Math.cos(h), w = wallD * 2 + 30;   // the Turnpike overpass across turns 13-16
          g.box(p[0], 7.5, p[1], Math.abs(rx) * w + Math.abs(fx) * 16, 1.4, Math.abs(rz) * w + Math.abs(fz) * 16, '#b9bdc2'); for (const e of [-1, 1]) for (const s2 of [-1, 1]) g.box(p[0] + rx * e * (wallD + 4) + fx * s2 * 5, 0, p[1] + rz * e * (wallD + 4) + fz * s2 * 5, 1.4, 7.5, 1.4, '#a9adb2'); }
      }
      // Spa: the Ardennes forest as conifers (a trunk and three stacked cones) on the hillsides, thicker away from the track
      if (id === 'spa') { const cone = (x, y, z, r, h, col) => { const k = 7; for (let a = 0; a < k; a++) { const a0 = a / k * Math.PI * 2, a1 = (a + 1) / k * Math.PI * 2, p0 = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], tip = [x, y + h, z];
          const nx = Math.cos((a0 + a1) / 2), nz = Math.sin((a0 + a1) / 2), nn = [nx * .8, .6, nz * .8]; g.polygon([p0, tip, p1], col, [nn, nn, nn]); } };
        for (let k = 0; k < 2600; k++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), q2 = tr.nearest(x, z); if (q2 && q2.d < wallD + 10) continue; const y = H(x, z) - .3, hgt = 14 + rnd() * 12, col = ['#24452a', '#2b5230', '#1f3d27'][k % 3];
          g.box(x, y, z, .5, hgt * .3, .5, '#4a3a2a'); cone(x, y + hgt * .2, z, hgt * .22, hgt * .45, col); cone(x, y + hgt * .45, z, hgt * .17, hgt * .38, col); cone(x, y + hgt * .68, z, hgt * .11, hgt * .32, col); } }
      attach(app, 'Track furniture ' + id, [[g.mesh(device), material(.15)]], root).render.castShadows = true; }
    out[id] = { track: tr, root, chunks,
      setVisible(v) { root.enabled = v; },
      update(x, z) { for (const ch of chunks) ch.e.enabled = Math.hypot(ch.x - x, ch.z - z) < 900; } };
  }
  return out;
}
