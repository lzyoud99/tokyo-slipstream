/* v110.101: the aircraft finished like the cars (the owner: "same quality as the cars"):
 *  - split by material: clear-coated paint, shiny glass, metal, rubber, lit lamps (the cars' own materials)
 *  - navigation lights (red on the left tip, green on the right, white on the tail) and a landing light
 *  - a pilot's view with its own cockpit: glareshield, instrument panel and windscreen frame (the Cessna's yoke, the
 *    airliner's twin yokes and centre post, the jets' head-up display and canopy bow)
 * The model frame: +z forward, +x left, y up. */
const GLASS = new Set(['#22313d', '#5c5232', '#4a4a3a', '#1a2330', '#1d2a35', '#2c3e4c', '#3a5568', '#0e2a3a']);
const METAL = new Set(['#3b3f44', '#9aa0a6', '#b9bec3', '#c9ced2', '#5b625f', '#4a5056']);
const RUBBER = new Set(['#16181b']);
const LAMPS = new Set(['#ff2a2a', '#2aff6a', '#ffffee', '#ffe9a0']);
export const kindOf = c => LAMPS.has(c) ? 'light' : GLASS.has(c) ? 'glass' : METAL.has(c) ? 'metal' : RUBBER.has(c) ? 'rubber' : 'paint';

/* a stand-in for Geometry that sorts everything drawn into it by material; parts() lists [kind, geometry] */
export function sorted(Geometry) {
  return class Sorted {
    constructor() { this.by = new Map(); this.tips = { left: null, right: null, tail: null, nose: null }; }
    of(c) { const k = kindOf(c); if (!this.by.has(k)) this.by.set(k, new Geometry()); return this.by.get(k); }
    see(p) { const t = this.tips; if (!t.left || p[0] > t.left[0]) t.left = p; if (!t.right || p[0] < t.right[0]) t.right = p; if (!t.tail || p[2] < t.tail[2]) t.tail = p; if (!t.nose || p[2] > t.nose[2]) t.nose = p; }
    polygon(points, color, ...rest) { for (const p of points) this.see(p); this.of(color).polygon(points, color, ...rest); }
    box(x, y, z, w, h, d, color, top) { this.see([x, y, z]); this.of(color).box(x, y, z, w, h, d, color, top); }
    beam(a, b, r, color, n) { this.see(a); this.see(b); this.of(color).beam(a, b, r, color, n); }
    parts() { return [...this.by]; }
    get indices() { return [...this.by.values()].flatMap(g => g.indices || [1]); }
  };
}
export function navLights(g, s) {
  const t = g.tips; if (!t.left || s.type === 'suit') return;
  const k = Math.max(.05, Math.min(.16, s.span * .006)), lamp = (p, c) => g.box(p[0], p[1] - k / 2, p[2] - k, k, k, k * 2, c, c);
  lamp(t.left, '#ff2a2a'); lamp(t.right, '#2aff6a'); lamp([0, t.tail[1], t.tail[2]], '#ffffee'); lamp([0, t.nose[1] - k * 3, t.nose[2] - s.L * .08], '#ffe9a0');
}

/* the cockpit about the pilot's eye (0, 0, 0 here; the entity is placed at the eye) */
export function buildCockpit(Geometry, s) {
  const g = new Geometry(), air = s.type === 'airliner', prop = s.type === 'cessna', jet = !air && !prop;
  const dark = '#1b1f24', trim = '#2a3036', frame = '#14171b', dial = '#e8ece8', face = '#0b0d10';
  const w = air ? 1.7 : prop ? .62 : .48, top = air ? -.34 : prop ? -.26 : -.22, d = jet ? .62 : .72;
  // glareshield and the panel under it, side sills
  g.box(0, top - .05, d + .08, w * 2, .06, .24, dark, dark); g.box(0, top - .42, d + .16, w * 2, .38, .04, trim, trim);
  for (const sd of [1, -1]) g.box(sd * (w + .03), top - .3, d * .45, .07, .22, d, dark, dark);
  const ring = (x, y, r) => { const n = 18, pts = Array.from({ length: n }, (_, k) => [x + Math.cos(k / n * Math.PI * 2) * r, y + Math.sin(k / n * Math.PI * 2) * r]); return pts; };
  const disc = (x, y, r, c, z) => { const p = ring(x, y, r).map(([a, b]) => [a, b, z]); g.polygon(p, c, p.map(() => [0, 0, -1])); g.polygon([...p].reverse(), c, p.map(() => [0, 0, -1])); };
  const needle = (x, y, r, a, z) => g.beam([x, y, z - .004], [x + Math.sin(a) * r * .8, y + Math.cos(a) * r * .8, z - .004], .004, dial, 4);
  const gauges = air ? [-1.1, -.9, -.7, -.5, -.3, -.1, .1, .3, .5, .7, .9, 1.1] : prop ? [-.34, -.2, -.06, .08] : [-.24, 0, .24];
  gauges.forEach((x, i) => { for (const row of prop || air ? [0, 1] : [0]) { const y = top - .15 - row * .15, r = prop || air ? .06 : .09, z = d + .135;
    disc(x, y, r * 1.12, '#9aa0a6', z + .002); disc(x, y, r, face, z); needle(x, y, r, (i * 1.7 + row * 2.3) % 6.28 - 3.14, z); } });
  // windscreen frame
  const up = air ? .62 : .46, post = (a, b, r) => g.beam(a, b, r, frame, 8);
  if (jet) { for (const sd of [1, -1]) post([sd * w, top - .05, d + .1], [sd * w * .55, up * .7, d - .12], .018); post([-w * .55, up * .7, d - .12], [0, up * .82, d - .12], .016); post([0, up * .82, d - .12], [w * .55, up * .7, d - .12], .016);
    // the head-up display: two supports and a clear combiner's frame
    for (const sd of [1, -1]) post([sd * .09, top - .02, d + .02], [sd * .09, top + .17, d - .04], .008); post([-.09, top + .17, d - .04], [.09, top + .17, d - .04], .006); post([-.03, top + .08, d - .035], [.03, top + .08, d - .035], .0025); post([0, top + .05, d - .035], [0, top + .11, d - .035], .0025); }
  else { for (const sd of [1, -1]) post([sd * w, top - .05, d + .14], [sd * w * .9, up, d - .1], air ? .045 : .028); post([-w * .9, up, d - .1], [w * .9, up, d - .1], .035);
    if (air) { post([0, top - .02, d + .16], [0, up, d - .1], .035); for (const sd of [1, -1]) post([sd * w * .5, top - .02, d + .15], [sd * w * .46, up, d - .1], .02); } else post([0, up - .02, d - .1], [0, up - .12, d - .12], .01);
    const yoke = x => { post([x, top - .36, d + .14], [x, top - .3, d - .08], .02); post([x - .13, top - .28, d - .09], [x + .13, top - .28, d - .09], .018); for (const sd of [1, -1]) post([x + sd * .13, top - .28, d - .09], [x + sd * .13, top - .19, d - .09], .02); };
    if (air) { yoke(.55); yoke(-.55); for (const k of [-1, 0, 1]) post([k * .07, top - .46, d - .05], [k * .07, top - .34, d - .12], .016); } else yoke(.16); }
  return g;
}
