/* A detailed box truck (medium-duty, cab-over-engine style) for traffic, in the VehicleModels part format
 * (model space: metres, +X = the truck's right, +Z forward, ground at y 0) so it goes through the same
 * pipeline as every other vehicle: paint, glass, head/tail lamps, decals and measured wheel assemblies.
 *
 * Cab in the traffic colour; white ribbed cargo box with a coloured stripe, roll-up rear door, ICC bar,
 * marker lights; ladder chassis, fuel tank, steps, big mirrors; single front and dual rear wheels.
 * detail 0 drops the small parts (ribs, markers, door slats) for distance. */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

function solid(m, v, faces, material, color, component) {
  const c = v.reduce((s, p) => [s[0] + p[0] / v.length, s[1] + p[1] / v.length, s[2] + p[2] / v.length], [0, 0, 0]);
  m.parts.push({ v, closed: true, material, component, faces: faces.map(ids => {
    let n = norm(cross(sub(v[ids[1]], v[ids[0]]), sub(v[ids[2]], v[ids[0]])));
    const fc = ids.reduce((s, i) => [s[0] + v[i][0] / ids.length, s[1] + v[i][1] / ids.length, s[2] + v[i][2] / ids.length], [0, 0, 0]);
    if (dot(n, sub(fc, c)) < 0) { ids = ids.slice().reverse(); n = n.map(x => -x); }
    return { i: ids, normal: n, material, color };
  }) });
}
// eight corners: bottom (y0) and top (y1), each with its own z range and half widths
export function hexa(m, [x0, x1], [y0, y1], [zb0, zb1], [zt0, zt1], material, color, component) {
  const v = [];
  for (const [y, z0, z1] of [[y0, zb0, zb1], [y1, zt0, zt1]]) for (const z of [z0, z1]) for (const x of [x0, x1]) v.push([x, y, z]);
  solid(m, v, [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]], material, color, component);
}
export const box = (m, x0, x1, y0, y1, z0, z1, material, color, component) => hexa(m, [x0, x1], [y0, y1], [z0, z1], [z0, z1], material, color, component);
// a flat patch facing `out` (lamps, glass, grille, decals)
export function patch(m, pts, out, material, color, component) {
  let n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
  if (dot(n, out) < 0) { pts = pts.slice().reverse(); n = n.map(x => -x); }
  m.parts.push({ v: pts, closed: false, material, component, faces: [{ i: pts.map((_, i) => i), normal: n, material, color }] });
}
export const rectX = (m, x, y0, y1, z0, z1, side, material, color, component) =>     // on a side face (x = const)
  patch(m, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], [side, 0, 0], material, color, component);
export const rectZ = (m, z, x0, x1, y0, y1, dir, material, color, component) =>      // on a front/back face (z = const)
  patch(m, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, dir], material, color, component);
function wheel(m, xc, zc, R, w) {                                               // tyre + rim as one cylinder part
  const n = 16, v = [];
  for (const x of [xc - w / 2, xc + w / 2]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; v.push([x, R + Math.cos(a) * R, zc + Math.sin(a) * R]); }
  const faces = [Array.from({ length: n }, (_, i) => i), Array.from({ length: n }, (_, i) => n + i)];
  for (let i = 0; i < n; i++) faces.push([i, (i + 1) % n, n + (i + 1) % n, n + i]);
  solid(m, v, faces, 'rubber', '#15191d', 'wheel');
}

export function buildBoxTruck(paint = '#b6c5bf', detail = 1, stripe = '#2f7f8f') {
  const m = { id: 'box_truck', variantId: 'box_truck', name: 'Box truck', paint, parts: [], l: 8.7, w: 2.5, h: 3.4 };
  const HW = 1.22, CAB = paint, BOX = '#eef0ee', DARK = '#1a1f24', CHROME = '#c3c9cd';
  const zF = 4.3, zCab = 2.45, zBoxF = 2.3, zR = -4.3, R = .5;
  // ---- chassis: ladder rails, cross members, fuel tank, battery box, steps
  for (const s of [-1, 1]) box(m, s * .42, s * .58, .52, .74, zR + .2, zF - .3, 'trim', DARK);
  box(m, -.42, .42, .55, .7, -3.6, -3.4, 'trim', DARK); box(m, -.42, .42, .55, .7, .2, .4, 'trim', DARK);
  box(m, .62, 1.12, .42, .86, .6, 1.7, 'metal', CHROME);                         // fuel tank (right)
  box(m, -1.08, -.62, .45, .86, .7, 1.4, 'trim', '#2a3036');                     // battery box (left)
  // ---- cab: lower body around the front wheels, upper cab with a raked windscreen, roof fairing
  box(m, -HW, HW, .6, 1.02, zF - .62, zF, 'paint', CAB);                         // front apron ahead of the wheels
  box(m, -HW, HW, .6, 1.02, zCab, zCab + .18, 'paint', CAB);                     // behind the wheels
  box(m, -HW + .02, HW - .02, 1.0, 1.04, zCab + .18, zF - .62, 'trim', DARK);      // wheel-arch tops
  hexa(m, [-HW, HW], [1.02, 2.62], [zCab, zF], [zCab, zF - .42], 'paint', CAB);   // cab, front leaning back
  hexa(m, [-HW + .1, HW - .1], [2.62, 3.0], [zCab, zF - .5], [zCab + .05, zF - 1.0], 'paint', CAB);   // roof fairing
  // glass: windscreen (two panes split by a pillar), side windows, door quarter
  const slope = (y) => zF - (y - 1.02) / 1.6 * .42;
  const ws = (x0, x1) => patch(m, [[x0, 1.62, slope(1.62) + .004], [x1, 1.62, slope(1.62) + .004], [x1, 2.5, slope(2.5) + .004], [x0, 2.5, slope(2.5) + .004]], [0, .4, 1], 'glass');
  ws(-HW + .08, -.03); ws(.03, HW - .08);
  for (const s of [-1, 1]) {
    rectX(m, s * (HW + .002), 1.62, 2.45, zCab + .55, zF - .62, s, 'glass');
    rectX(m, s * (HW + .002), 1.62, 2.2, zCab + .1, zCab + .45, s, 'glass');
    rectX(m, s * (HW + .003), 1.05, 2.5, zCab + .5, zCab + .52, s, 'seam', '#2a3138');   // door shut lines
    rectX(m, s * (HW + .003), 1.05, 2.5, zF - .6, zF - .58, s, 'seam', '#2a3138');
    box(m, s * (HW - .01), s * (HW + .03), 1.45, 1.5, zCab + .65, zCab + .85, 'metal', CHROME);   // door handle
    // steps under the door
    box(m, s * (HW - .3), s * (HW + .02), .38, .44, zCab - .02, zCab + .16, 'metal', CHROME);
    box(m, s * (HW - .3), s * (HW + .02), .72, .76, zCab - .02, zCab + .16, 'metal', CHROME);
    // west-coast mirrors on arms
    box(m, s * HW, s * (HW + .32), 2.05, 2.08, zF - .55, zF - .5, 'metal', CHROME, 'mirror');
    box(m, s * HW, s * (HW + .32), 1.55, 1.58, zF - .55, zF - .5, 'metal', CHROME, 'mirror');
    box(m, s * (HW + .26), s * (HW + .4), 1.45, 2.15, zF - .6, zF - .48, 'trim', DARK, 'mirror');
    rectZ(m, zF - .601, s > 0 ? HW + .27 : -HW - .39, s > 0 ? HW + .39 : -HW - .27, 1.5, 2.1, -1, 'glass', null, 'mirror');
  }
  // front: grille, headlamps, indicators, bumper, plate, badge strip
  rectZ(m, zF + .002, -.78, .78, 1.12, 1.62, 1, 'grille', '#0b0f13');
  if (detail) for (let k = 1; k < 6; k++) rectZ(m, zF + .004, -.76, .76, 1.12 + k * .083, 1.135 + k * .083, 1, 'metal', '#8b949b');
  for (const s of [-1, 1]) {
    rectZ(m, zF + .003, s > 0 ? .86 : -1.16, s > 0 ? 1.16 : -.86, 1.15, 1.4, 1, 'head', '#e8f4ff', 'lamp');
    rectZ(m, zF + .003, s > 0 ? .86 : -1.16, s > 0 ? 1.16 : -.86, 1.43, 1.52, 1, 'head', '#ffb347', 'lamp');
    rectX(m, s * (HW + .004), 2.66, 2.74, zF - .9, zF - .7, s, 'head', '#ffb347', 'lamp');      // cab markers
  }
  box(m, -HW - .02, HW + .02, .45, .78, zF, zF + .18, 'metal', '#9aa2a8');                       // bumper
  rectZ(m, zF + .181, -.26, .26, .52, .68, 1, 'plate', '#e0e1d8');
  rectZ(m, zF + .003, -.5, .5, .9, .98, 1, 'accent', stripe);
  // wipers, a sun visor, front mudguards, side guards and a cooling unit on the box
  if (detail) for (const s of [-1, 1]) box(m, s * .12, s * .85, 1.6, 1.625, slope(1.61) + .008, slope(1.61) + .03, 'trim', '#0b0d0f');
  hexa(m, [-HW + .06, HW - .06], [2.54, 2.62], [zF - .44, zF - .12], [zF - .44, zF - .2], 'trim', DARK);
  for (const s of [-1, 1]) {
    hexa(m, [s * (HW - .3), s * (HW + .03)], [1.04, 1.1], [zCab + .12, zF - .56], [zCab + .2, zF - .64], 'trim', DARK);
    if (detail) for (const y of [.56, .8]) box(m, s * 1.2, s * 1.24, y, y + .09, -1.9, .4, 'metal', '#9aa2a8');
    if (detail) for (const z of [-1.8, -.75, .3]) box(m, s * 1.17, s * 1.2, .54, 1.0, z - .03, z + .03, 'trim', DARK);
  }
  hexa(m, [-.75, .75], [3.0, 3.36], [zBoxF, zBoxF + .34], [zBoxF, zBoxF + .28], 'trim', '#d5dadd');
  // ---- cargo box: walls, floor sill, roof, corner posts and side ribs, stripe, rear door, lamps
  box(m, -1.25, 1.25, 1.04, 3.38, zR, zBoxF, 'paint', BOX);
  box(m, -1.27, 1.27, .98, 1.1, zR - .02, zBoxF, 'trim', '#9aa2a8');                             // bottom rail
  box(m, -1.27, 1.27, 3.34, 3.42, zR - .02, zBoxF + .02, 'metal', '#c9ced2');                     // top rail
  for (const s of [-1, 1]) {
    for (const z of [zR, zBoxF]) box(m, s * 1.2, s * 1.275, 1.04, 3.38, z - .04, z + .04, 'metal', '#c9ced2');   // corner posts
    if (detail) for (let z = zR + .55; z < zBoxF - .2; z += .55) rectX(m, s * 1.253, 1.12, 3.33, z - .02, z + .02, s, 'seam', '#c6cbcf');   // ribs
    rectX(m, s * 1.254, 1.55, 1.9, zR + .3, zBoxF - .3, s, 'accent', stripe);                                 // livery stripe
    rectX(m, s * 1.255, 1.92, 1.98, zR + .3, zBoxF - .3, s, 'accent', '#f2c94c');
    if (detail) for (const z of [zR + .4, -1.0, 1.8]) rectX(m, s * 1.256, 1.14, 1.24, z - .06, z + .06, s, 'head', '#ffb347', 'lamp');   // side markers
  }
  // rear: roll-up door with slats, handle, tail/indicator/reverse lamps, ICC bar, mud flaps
  rectZ(m, zR - .003, -1.12, 1.12, 1.14, 3.28, -1, 'trim', '#dfe3e5');
  if (detail) for (let y = 1.3; y < 3.25; y += .24) rectZ(m, zR - .005, -1.1, 1.1, y, y + .012, -1, 'seam', '#b4babe');
  box(m, -.2, .2, 1.18, 1.24, zR - .05, zR, 'metal', CHROME);
  for (const s of [-1, 1]) {
    rectZ(m, zR - .006, s > 0 ? .88 : -1.18, s > 0 ? 1.18 : -.88, 1.14, 1.38, -1, 'tail', '#d9323a', 'lamp');
    rectZ(m, zR - .006, s > 0 ? .88 : -1.18, s > 0 ? 1.18 : -.88, 1.4, 1.5, -1, 'head', '#ffb347', 'lamp');
    rectZ(m, zR - .006, s > 0 ? .7 : -.84, s > 0 ? .84 : -.7, 1.14, 1.24, -1, 'head', '#f4f6f8', 'lamp');
    rectZ(m, zR - .006, s > 0 ? .7 : -.84, s > 0 ? .84 : -.7, 3.2, 3.3, -1, 'tail', '#d9323a', 'lamp');    // upper markers
    box(m, s * .7, s * 1.1, .2, .62, -3.25, -3.23, 'trim', '#101316');                              // mud flaps
  }
  box(m, -1.05, 1.05, .45, .58, zR + .02, zR + .14, 'metal', '#8f979d');                             // ICC bar
  for (const s of [-1, 1]) box(m, s * .5, s * .58, .58, 1.0, zR + .05, zR + .13, 'metal', '#8f979d');
  rectZ(m, zR - .007, -.26, .26, .62, .78, -1, 'plate', '#e0e1d8');
  // ---- wheels: single front, dual rear (one cylinder per dual pair, as the tyres touch)
  for (const s of [-1, 1]) { wheel(m, s * 1.02, zF - 1.15, R, .3); wheel(m, s * .98, -2.6, R, .56); }
  m.bounds = { min: [-1.42, 0, zR - .1], max: [1.42, 3.42, zF + .18] };
  return m;
}
