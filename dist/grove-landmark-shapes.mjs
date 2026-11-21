/* Claude (v110.47 QA): the ground-level outlines of landmarks that are not drawn on their OSM footprint, shared by the
 * drive raster (collision) and grove-landmarks.mjs (drawing), so what you hit is what is drawn. Pure (no renderer).
 *  Grove at Grand Bay: each tower is drawn from its floor-plate outline, centred on the tower and twisted 38 degrees
 *  from base to roof; the ground storey is the plate turned back by the whole twist. */
export const GRAND_BAY = { w1529521451: { plate: 'w1528212240', dir: 1 }, w1529521452: { plate: 'w1528212261', dir: 1 }, floors: 20, twist: 38 * Math.PI / 180 };
const centroid = r => r.reduce((m, p) => [m[0] + p[0] / r.length, m[1] + p[1] / r.length], [0, 0]);
export const cleanRing = r => r.filter((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > .3; });
export const openRing = p => p[0][0] === p.at(-1)[0] && p[0][1] === p.at(-1)[1] ? p.slice(0, -1) : p;
export function rotateRing(r, c, a) { const cs = Math.cos(a), sn = Math.sin(a); return r.map(p => { const x = p[0] - c[0], z = p[1] - c[1]; return [c[0] + x * cs - z * sn, c[1] + x * sn + z * cs]; }); }
/* the plate of a Grand Bay tower centred on it (storey s of `floors`: turned by (s / floors - 1) * twist) */
export function grandBayPlate(b, ringOf, s = 0) {
  const g = GRAND_BAY[b.id]; if (!g) return null;
  const ring = openRing(b.p), plate0 = cleanRing(ringOf(g.plate) || ring), c = b.centre || centroid(ring), pc0 = centroid(plate0);
  const plate = plate0.map(p => [p[0] - pc0[0] + c[0], p[1] - pc0[1] + c[1]]);
  return rotateRing(plate, c, (s / GRAND_BAY.floors - 1) * GRAND_BAY.twist * g.dir);
}
/* the outline a landmark is drawn on at ground level (null: its own footprint) */
export function groundOutline(b, ringOf) { return grandBayPlate(b, ringOf, 0); }
