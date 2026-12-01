/* v110.79: shaped cabin parts (pure: they only add to a Geometry, so tools/grove can check them).
 *
 * Cabin space is the one playcanvas-cabin.mjs uses: metres, +Z forward, +Y up, the driver at x +.36. The eye is near
 * (.36, 1.075, -.30), so nothing here may rise in front of it. Every function returns the triangles it added. */
const tris = g => g.indices.length / 3;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const l = Math.hypot(...v); return l > 1e-9 ? v.map(c => c / l) : [0, 1, 0]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/* A smooth surface through rows of points. `face`: a direction its outside roughly faces; color(i, j) per quad. */
export function sheet(g, rows, face, color) {
  const R = rows.length, C = rows[0].length;
  const normals = rows.map((row, i) => row.map((_, j) => {
    const along = sub(rows[i][Math.min(C - 1, j + 1)], rows[i][Math.max(0, j - 1)]);
    const down = sub(rows[Math.min(R - 1, i + 1)][j], rows[Math.max(0, i - 1)][j]);
    const n = unit(cross(along, down));
    return dot(n, face) < 0 ? n.map(c => -c) : n;
  }));
  for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++)
    g.polygon([rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]], color(i, j),
      [normals[i][j], normals[i][j + 1], normals[i + 1][j + 1], normals[i + 1][j]]);
}

/* The strip that joins the edges of two matching sheets, facing away from their middle. */
function rim(g, front, back, color) {
  const loop = rows => [...rows[0], ...rows.slice(1).map(r => r[r.length - 1]), ...rows[rows.length - 1].slice(0, -1).reverse(), ...rows.slice(1, -1).map(r => r[0]).reverse()];
  const a = loop(front), b = loop(back), all = a.concat(b), mid = [0, 1, 2].map(k => all.reduce((s, p) => s + p[k], 0) / all.length);
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length, q = [a[i], a[j], b[j], b[i]];
    const c = [0, 1, 2].map(k => q.reduce((s, p) => s + p[k], 0) / 4);
    let n = unit(cross(sub(a[j], a[i]), sub(b[i], a[i])));
    if (dot(n, sub(c, mid)) < 0) n = n.map(v => -v);
    g.polygon(q, color, [n, n, n, n]);
  }
}

/* A bucket seat: a ribbed back with side bolsters that narrows into the headrest, a shaped cushion, a hard shell
 * behind and two belt slots. It keeps to the old seat's space: no wider than .27 m each side of x, no higher than
 * 1.085 m, and no further forward than z -.03. */
export const SEAT = { half: .27, top: 1.085, front: -.03 };
export function seat(cloth, shell, x, P) {
  const t0 = tris(cloth) + tris(shell), COLS = 12, ROWS = 16;
  const lean = y => -.475 - (y - .3) * .18;
  // half width by height: hips, waist, shoulders, then the headrest
  const profile = [[0, .235], [.18, .225], [.4, .235], [.62, .262], [.74, .235], [.82, .145], [.95, .135], [1, .105]];
  const widthAt = t => { let k = 1; while (k < profile.length - 1 && t > profile[k][0]) k++; const [a, wa] = profile[k - 1], [b, wb] = profile[k], s = (t - a) / (b - a); return wa + (wb - wa) * s * s * (3 - 2 * s); };
  const front = [], back = [];
  for (let i = 0; i <= ROWS; i++) {
    const t = i / ROWS, y = .36 + t * .72, w = widthAt(t), bolster = t < .78 ? .075 : .02, f = [], b = [];
    for (let j = 0; j <= COLS; j++) {
      const u = j / COLS * 2 - 1, z = lean(y);
      f.push([x + u * w, y, z + bolster * Math.abs(u) ** 3 + (t > .8 ? .02 : 0)]);
      b.push([x + u * w, y, z - .075 + .035 * u * u]);
    }
    front.push(f); back.push(b);
  }
  const insert = j => Math.abs((j + .5) / COLS * 2 - 1) < .5;
  sheet(cloth, front, [0, 0, 1], (i, j) => insert(j) && i > 1 && i < 12 ? (i % 2 ? P.insert : P.insert2) : insert(j) ? P.seatBase : P.bolster);
  sheet(shell, back, [0, 0, -1], () => P.shell);
  rim(shell, front, back, P.shell);
  // cushion: hollowed for the legs, bolstered at the sides, rolled over at the front edge
  const top = [], under = [], DEPTH = 9;
  for (let i = 0; i <= DEPTH; i++) {
    const t = i / DEPTH, z = -.56 + t * .52, f = [], b = [];
    for (let j = 0; j <= COLS; j++) {
      const u = j / COLS * 2 - 1, roll = Math.max(0, (t - .8) / .2);
      f.push([x + u * .245, .39 + .075 * Math.abs(u) ** 3 * (1 - roll * .6) + .02 * t - .06 * roll * roll, z]);
      b.push([x + u * .235, .27, z - .01]);
    }
    top.push(f); under.push(b);
  }
  sheet(cloth, top, [0, 1, 0], (i, j) => insert(j) && i < 8 ? (i % 2 ? P.insert : P.insert2) : insert(j) ? P.seatBase : P.bolster);
  rim(cloth, top, under, P.bolster);
  // stitching between the insert and the bolsters, belt slots, and the runners the seat slides on
  for (const s of [-1, 1]) {
    for (let i = 2; i < 12; i++) { const a = front[i], b = front[i + 1], j = s < 0 ? 3 : COLS - 3; shell.beam([a[j][0], a[j][1], a[j][2] + .004], [b[j][0], b[j][1], b[j][2] + .004], .0028, P.stitch, 3); }
    shell.box(x + s * .075, .885, lean(.895) + .004, .05, .018, .016, '#07090a');
    shell.box(x + s * .17, .215, -.30, .03, .055, .46, '#565d63', '#8b9399');
  }
  return tris(cloth) + tris(shell) - t0;
}

/* A rectangular air vent: a dark throat, a raised frame, thin angled vanes, upright guides behind them and a thumb
 * tab. (x, y) is the middle of its bottom edge and z is its face, as for the old box vent. */
export function ventRect(g, x, y, z, w, h, trim) {
  const t0 = tris(g), cy = y + h / 2, e = .006;
  g.box(x, y, z + .009, w, h, .014, '#05080a');
  g.box(x, y - e, z - .002, w + e * 2, e, .02, trim); g.box(x, y + h, z - .002, w + e * 2, e, .02, trim);
  for (const s of [-1, 1]) g.box(x + s * (w + e) / 2, y, z - .002, e, h, .02, trim);
  const n = Math.max(3, Math.round(h / .016));
  for (let k = 0; k < n; k++) {
    const vy = y + h * (k + .5) / n, up = [0, .94, -.34];
    g.polygon([[x - w * .48, vy - .003, z + .001], [x + w * .48, vy - .003, z + .001], [x + w * .48, vy + .004, z - .008], [x - w * .48, vy + .004, z - .008]], '#4b565d', [up, up, up, up]);
    g.box(x, vy + .0025, z - .009, w * .96, .0028, .003, '#77848b');
  }
  for (const s of [-.5, 0, .5]) g.box(x + s * w * .6, y + .004, z + .004, .004, h - .008, .004, '#2b3338');
  g.box(x, cy - .006, z - .012, .014, .012, .008, trim);
  return tris(g) - t0;
}

/* The parts of the dash that were plain: knee pads, the passenger trim blade, the glovebox lid and latch, demister
 * slots by the screen and a padded armrest behind the selector. Nothing is higher than the dash top (.905 m) and
 * nothing is in front of the screens, which are between x -.23 and .11. */
export function dashDetails(soft, hard, P) {
  const t0 = tris(soft) + tris(hard);
  for (const x of [.36, -.42]) {
    const rows = [];
    for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI * .5, row = []; for (let j = 0; j <= 8; j++) { const u = j / 8 * 2 - 1; row.push([x + u * .2, .515 + .035 * Math.sin(a), .402 - .022 * Math.cos(a) * (1 - u * u * .5)]); } rows.push(row); }
    sheet(soft, rows, [0, .3, -1], () => P.dashTop);
  }
  // passenger side only: from the screen's edge to the outer vent
  hard.box(-.415, .765, .390, .30, .012, .014, P.trim);
  hard.box(-.415, .752, .392, .30, .004, .010, P.accent);
  for (const s of [-1, 1]) hard.box(-.42 + s * .19, .555, .397, .004, .115, .008, '#0a0d0f');
  hard.box(-.42, .668, .397, .384, .004, .008, '#0a0d0f');
  hard.box(-.42, .640, .392, .07, .014, .012, P.trim);
  for (let k = 0; k < 9; k++) hard.box(-.48 + k * .12, .868, .79, .085, .004, .010, '#050708');
  const pad = [];
  for (let i = 0; i <= 6; i++) { const z = -.46 + i * .035, row = []; for (let j = 0; j <= 8; j++) { const u = j / 8 * 2 - 1; row.push([u * .105, .612 + .035 * (1 - u ** 4) * (1 - (i / 3 - 1) ** 6), z]); } pad.push(row); }
  sheet(soft, pad, [0, 1, 0], () => P.bolster);
  for (const s of [-1, 1]) hard.beam([s * .075, .645, -.425], [s * .075, .645, -.285], .0025, P.stitch, 3);
  return tris(soft) + tris(hard) - t0;
}

/* A thruster's metal nozzle: a bell that opens towards -Y from the origin, with a rolled lip and cooling ribs. Its
 * mouth is `r` wide and it is `len` long; nothing goes below the mouth, so ground clearance does not change. */
export function nozzle(g, r, len) {
  const t0 = tris(g), N = 20, rings = [[.42, 1], [.5, .78], [.68, .48], [.88, .18], [1, 0]];
  const at = (k, i, inner = 1) => { const a = i / N * Math.PI * 2; return [Math.cos(a) * rings[k][0] * r * inner, rings[k][1] * len, Math.sin(a) * rings[k][0] * r * inner]; };
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < N; i++) {
    const n = j => { const a = j / N * Math.PI * 2; return unit([Math.cos(a), .45, Math.sin(a)]); }, m = j => n(j).map(c => -c);
    g.polygon([at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i)], k % 2 ? '#8d959c' : '#757d85', [n(i), n(i + 1), n(i + 1), n(i)]);
    g.polygon([at(k, i, .9), at(k, i + 1, .9), at(k + 1, i + 1, .9), at(k + 1, i, .9)], k < 2 ? '#2d1f1b' : '#453a39', [m(i), m(i + 1), m(i + 1), m(i)]);
  }
  for (let i = 0; i < N; i++) {
    const a = at(4, i), b = at(4, i + 1), lift = r * .07;
    g.beam([a[0] * .95, lift, a[2] * .95], [b[0] * .95, lift, b[2] * .95], r * .065, '#b4bcc2', 5);
    if (i % 4 === 0) g.beam(at(0, i, 1.02), at(2, i, 1.02), r * .05, '#5f676e', 4);
  }
  return tris(g) - t0;
}
