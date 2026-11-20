/* Claude: colliders for the small solid props the drive raster (1 m cells) cannot represent: sign posts, gantry
 * legs, closure bollards, traffic-signal poles. The renderer registers each one where it draws it (same position, its
 * real radius and height), so the collision matches what is visible. The car's outline is sampled every 0.4 m and
 * swept every 0.25 m (playcanvas-physics.mjs worldContact), so each footprint is at least 0.25 m in radius: a post
 * can be grazed by a few centimetres but never passed through. hit(x, z, alt) -> the prop under that point (props
 * lower than alt, the Roadster flying over them, do not count). The collision overlay draws them (all). */
export function makePropColliders() {
  const G = 8, grid = new Map(), all = [];
  const key = (x, z) => Math.floor(x / G) + ',' + Math.floor(z / G);
  function add(x, z, r, h = 3, kind = 'post') {
    const p = { x, z, r: Math.max(.25, r), visR: r, h, kind }; all.push(p);
    for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) { const k = key(x + dx * p.r, z + dz * p.r); if (!grid.has(k)) grid.set(k, new Set()); grid.get(k).add(p); }
    return p;
  }
  function hit(x, z, alt = 0) {
    const s = grid.get(key(x, z)); if (!s) return null;
    for (const p of s) if (alt < p.h && (x - p.x) ** 2 + (z - p.z) ** 2 < p.r * p.r) return p;
    return null;
  }
  const near = (x, z, d) => all.filter(p => Math.abs(p.x - x) < d && Math.abs(p.z - z) < d);
  return { add, hit, near, all };
}
