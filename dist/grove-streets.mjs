/* v110.82: which mapped streets are one street (pure JS). The map stores a long street as several pieces placed end to
 * end. Lines, curbs and edges run straight through those joins; they only stop where a different street meets. */
export const MAIN = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'primary_link', 'secondary_link', 'tertiary_link', 'trunk_link']);
export const isMain = r => MAIN.has(r.c);

/* for each street (by index): the indexes of the streets that carry straight on from one of its ends */
export function continuations(roads) {
  const key = p => p[0].toFixed(1) + ',' + p[1].toFixed(1), ends = new Map(), out = roads.map(() => new Set());
  const dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  roads.forEach((r, i) => {
    if (r.p.length < 2) return;
    for (const [p, q] of [[r.p[0], r.p[1]], [r.p.at(-1), r.p.at(-2)]]) { const k = key(p); if (!ends.has(k)) ends.set(k, []); ends.get(k).push({ i, u: dir(p, q) }); }   // u: from the end back along the street
  });
  for (const list of ends.values()) for (const a of list) {
    // the straightest partner within 50 degrees, of the same kind
    let best = null, bc = -.64;
    for (const b of list) {
      if (b.i === a.i || isMain(roads[a.i]) !== isMain(roads[b.i]) || (roads[a.i].c === 'service') !== (roads[b.i].c === 'service') || !!roads[a.i].o !== !!roads[b.i].o) continue;
      const c = a.u[0] * b.u[0] + a.u[1] * b.u[1]; if (c < bc) { bc = c; best = b; }
    }
    if (best) { out[a.i].add(best.i); out[best.i].add(a.i); }
  }
  return out;
}
