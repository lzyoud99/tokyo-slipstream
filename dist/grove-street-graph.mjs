/* Claude (activity slice): a street graph over every mapped drivable way (OSM roads, residential streets and service
 * lanes, one-way respected), for laying activity routes along real streets. Pure; the activity builder
 * (tools/grove/build-activities.mjs) and the tests use it. The traffic graph (grove-traffic.mjs) only carries the
 * through roads, so routes through Cornelia Drive or a car park could not be planned on it.
 * skip: road classes to leave out; cost: a length multiplier per road class ({ service: 4 } uses service lanes only
 * where nothing else reaches); wrongWay: when set, one-way streets can be driven against their direction at that
 * length multiplier (a getaway route; steps flagged wrong: true). */
export function streetGraph(data, { drivable = null, skip = null, cost = null, wrongWay = 0 } = {}) {
  const nodes = new Map(), key = p => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2);
  const node = p => { const k = key(p); let n = nodes.get(k); if (!n) nodes.set(k, n = { x: p[0], z: p[1], out: [] }); return n; };
  for (const r of data.roads) {
    if (!r.p || r.p.length < 2 || (skip && skip.includes(r.c))) continue;
    for (let i = 1; i < r.p.length; i++) {
      const a = node(r.p[i - 1]), b = node(r.p[i]), L = Math.hypot(b.x - a.x, b.z - a.z); if (L < .01) continue;
      if (drivable && !drivable(a.x, a.z, b.x, b.z)) continue;
      const C = L * (cost?.[r.c] ?? 1);
      a.out.push({ n: b, L, C, name: r.n || r.c, w: r.w }); if (!r.o) b.out.push({ n: a, L, C, name: r.n || r.c, w: r.w }); else if (wrongWay) b.out.push({ n: a, L, C: C * wrongWay, name: r.n || r.c, w: r.w, wrong: true });
    }
  }
  // road ends that stop just short of another road (mapped a few metres apart) are joined to its nearest node
  const ends = new Set(); for (const r of data.roads) { if (!r.p || r.p.length < 2 || (skip && skip.includes(r.c))) continue; ends.add(node(r.p[0])); ends.add(node(r.p.at(-1))); }
  const all = [...nodes.values()];
  for (const e of ends) {
    let best = null, bd = 5;
    for (const n of all) { if (n === e) continue; const d = Math.hypot(n.x - e.x, n.z - e.z); if (d < bd && !e.out.some(o => o.n === n) && !n.out.some(o => o.n === e)) { bd = d; best = n; } }
    if (best && bd > .6 && (!drivable || drivable(e.x, e.z, best.x, best.z))) { const name = (e.out[0] || best.out[0])?.name; e.out.push({ n: best, L: bd, C: bd, name, w: 6 }); best.out.push({ n: e, L: bd, C: bd, name, w: 6 }); }
  }
  const list = [...nodes.values()];
  const nearest = (p, maxD = 60) => { let best = null, bd = maxD; for (const n of list) { if (!n.out.length) continue; const d = Math.hypot(n.x - p[0], n.z - p[1]); if (d < bd) { bd = d; best = n; } } return best; };
  /* shortest street path through the given points in order: [[x, z], ...] with the street name of each step */
  function route(points) {
    const out = [];
    for (let i = 1; i < points.length; i++) {
      const a = nearest(points[i - 1]), b = nearest(points[i]); if (!a || !b) return null;
      const dist = new Map([[a, 0]]), prev = new Map(), done = new Set(), open = [a];
      while (open.length) { let bi = 0; for (let k = 1; k < open.length; k++) if (dist.get(open[k]) < dist.get(open[bi])) bi = k;
        const n = open.splice(bi, 1)[0]; if (done.has(n)) continue; done.add(n); if (n === b) break;
        for (const o of n.out) { const d = dist.get(n) + o.C; if (d < (dist.get(o.n) ?? Infinity)) { dist.set(o.n, d); prev.set(o.n, { n, name: o.name, w: o.w, wrong: o.wrong }); open.push(o.n); } } }
      if (a !== b && !prev.has(b)) return null;
      const leg = []; for (let m = b; m !== a; m = prev.get(m).n) leg.unshift({ x: m.x, z: m.z, name: prev.get(m).name, w: prev.get(m).w, wrong: !!prev.get(m).wrong });
      if (!out.length) out.push({ x: a.x, z: a.z, name: leg[0]?.name, w: leg[0]?.w });
      out.push(...leg);
    }
    return out;
  }
  return { nodes: list, nearest, route };
}
export const pathLength = pts => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); return L; };
