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
  return { id, ...T, c, n, L, hw, wallD, head, corner, s, nearest,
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
    const ground = new Geometry(); ground.polygon([[x0, 0, z0], [x0, 0, z1], [x1, 0, z1], [x1, 0, z0]], tr.colour, [up, up, up, up]);
    attach(app, 'Track ground ' + id, [[ground.mesh(device), material(.05)]], root).render.receiveShadows = true;
    // the asphalt, the run-off, the lines and kerbs in 100 m chunks (16-bit meshes, culled by distance)
    const roadMat = asphaltMaterial(device); roadMat.diffuseVertexColor = true; roadMat.update();
    const chunk = 50, chunks = [];
    for (let i0 = 0; i0 < n; i0 += chunk) {
      const road = new Geometry(), lit = new Geometry(), walls = new Geometry(); road.uvs = [];
      for (let i = i0; i < Math.min(n, i0 + chunk); i++) {
        const j = (i + 1) % n, q = (a, b, y, col, g = lit) => { const A = at(i, a), B = at(i, b), C = at(j, b), D = at(j, a); g.polygon([[A[0], y, A[1]], [D[0], y, D[1]], [C[0], y, C[1]], [B[0], y, B[1]]], col, [up, up, up, up]); };
        // asphalt (with world uvs for the grain)
        { const A = at(i, hw), B = at(i, -hw), C = at(j, -hw), D = at(j, hw); road.polygon([[A[0], .02, A[1]], [D[0], .02, D[1]], [C[0], .02, C[1]], [B[0], .02, B[1]]], '#ffffff', [up, up, up, up], null, [A, D, C, B].map(p => [p[0] * .25, p[1] * .25])); }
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
          const hd = Math.atan2(B[0] - A[0], B[1] - A[1]), fx = Math.sin(hd), fz = Math.cos(hd), rx = Math.cos(hd), rz = -Math.sin(hd), P = (u, v, y) => [mx + fx * u + rx * v, y, mz + fz * u + rz * v];
          const t = .25, faces = [[[P(-len / 2, -t, 0), P(len / 2, -t, 0), P(len / 2, -t, h), P(-len / 2, -t, h)], [-rx, 0, -rz]], [[P(len / 2, t, 0), P(-len / 2, t, 0), P(-len / 2, t, h), P(len / 2, t, h)], [rx, 0, rz]],
            [[P(-len / 2, -t, h), P(len / 2, -t, h), P(len / 2, t, h), P(-len / 2, t, h)], up]];
          for (const [f, nn] of faces) walls.polygon(f, f === faces[2][0] ? '#d9dcdf' : col, [nn, nn, nn, nn]);
          if (id === 'miami' && i % 4 === 0) walls.box(mx + rx * sd * .3, 0, mz + rz * sd * .3, .06, 3.2, .06, '#7d8287');   // debris fence posts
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
      if (id === 'monaco') for (let i2 = 0; i2 < n; i2 += 18) for (const sd of [1, -1]) { const b = at(i2, sd * (wallD + 9 + rnd() * 6)), q2 = tr.nearest(b[0], b[1]); if (!q2 || q2.d < wallD + 6) continue; g.box(b[0], 0, b[1], 14, 12 + rnd() * 30, 14, ['#e6d6b8', '#f1e7d0', '#d9c3a0', '#ece2cf'][Math.floor(rnd() * 4)]); }
      if (id === 'miami') { const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; g.box(cx + Math.cos(a) * 120, 0, cz + Math.sin(a) * 90, 34, 28, 34, '#c9ccd0'); } }
      if (id === 'spa') for (let k = 0; k < 900; k++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), q2 = tr.nearest(x, z); if (q2 && q2.d < wallD + 8) continue; const hgt = 10 + rnd() * 10; g.box(x, 0, z, .6, hgt * .35, .6, '#4a3a2a'); g.box(x, hgt * .3, z, 4.5, hgt * .75, 4.5, '#2f5a2e'); }
      attach(app, 'Track furniture ' + id, [[g.mesh(device), material(.15)]], root).render.castShadows = true; }
    out[id] = { track: tr, root, chunks,
      setVisible(v) { root.enabled = v; },
      update(x, z) { for (const ch of chunks) ch.e.enabled = Math.hypot(ch.x - x, ch.z - z) < 900; } };
  }
  return out;
}
