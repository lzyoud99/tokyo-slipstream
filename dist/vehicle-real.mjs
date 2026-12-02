/* v110.46: every garage car cross-referenced with the real car. Manufacturer figures (length, width without mirrors,
 * height, wheelbase, wheel sizes); the model is scaled per axis so its body matches (bumper to bumper, body side to body
 * side, ground to roof: wings, mirrors and splitters do not count). Everything else (cockpit fit, panel split, hitbox,
 * wheel positions, suspension corners) is measured from the model afterwards, so it follows.
 *  - the Rennsport keeps its race-car constants (its wheels, cg and limits are tuned numbers, and it is within 1-6%);
 *  - the Batmobile has no manufacturer figures (a film car), so it is left as modelled;
 *  - Pure: the Node tests and the page use the same table. */
import { FIT, fitWarp } from './vehicle-fit.mjs';

export const REAL = {
  porsche:  { name: 'Porsche 911 Turbo S (992)',            L: 4.535, W: 1.900, H: 1.303, WB: 2.450, wheels: '20 in front, 21 in rear' },
  mustang:  { name: 'Ford Mustang Shelby GT500 (2020)',      L: 4.818, W: 1.916, H: 1.383, WB: 2.720, wheels: '20 in' },
  corvette: { name: 'Chevrolet Corvette C8 Stingray',        L: 4.630, W: 1.934, H: 1.234, WB: 2.722, wheels: '19 in front, 20 in rear' },
  amg:      { name: 'Mercedes-AMG GT 63 (C192)',             L: 4.728, W: 1.984, H: 1.354, WB: 2.700, wheels: '20/21 in' },
  revuelto: { name: 'Lamborghini Revuelto',                  L: 4.947, W: 2.033, H: 1.160, WB: 2.779, wheels: '20 in front, 21 in rear' },
  gtr:      { name: 'Nissan GT-R Nismo (R35)',               L: 4.690, W: 1.895, H: 1.370, WB: 2.780, wheels: '20 in' },
  supra:    { name: 'Toyota GR Supra (A90)',                 L: 4.379, W: 1.854, H: 1.292, WB: 2.470, wheels: '19 in' },
  civic:    { name: 'Honda Civic Type R (FL5)',              L: 4.594, W: 1.890, H: 1.407, WB: 2.735, wheels: '19 in' },
  rsq8:     { name: 'Audi RS Q8',                            L: 5.012, W: 1.998, H: 1.694, WB: 2.998, wheels: '22/23 in' },
  g63:      { name: 'Mercedes-AMG G 63 (W463)',              L: 4.873, W: 1.984, H: 1.969, WB: 2.890, wheels: '22 in' },
  raptor:   { name: 'Ford F-150 Raptor R (SuperCrew)',       L: 5.890, W: 2.200, H: 1.990, WB: 3.700, wheels: '17 in, 37 in tyres' },
  chiron:   { name: 'Bugatti Chiron Super Sport',            L: 4.640, W: 2.038, H: 1.212, WB: 2.711, wheels: '20 in front, 21 in rear' },
  jesko:    { name: 'Koenigsegg Jesko Absolut',              L: 4.610, W: 2.030, H: 1.210, WB: 2.700, wheels: '20 in front, 21 in rear' },
  zonda:    { name: 'Pagani Zonda F',                        L: 4.435, W: 2.055, H: 1.141, WB: 2.730, wheels: '19 in front, 20 in rear' },
  miata:    { name: 'Mazda MX-5 (NA)',                       L: 3.970, W: 1.675, H: 1.235, WB: 2.265, wheels: '14 in' },
  hellcat:  { name: 'Dodge Challenger SRT Hellcat',          L: 5.027, W: 1.923, H: 1.450, WB: 2.946, wheels: '20 in' },
  roadster: { name: 'Tesla Roadster (shown October 2026; size not confirmed)', L: 4.400, W: 1.995, H: 1.195, WB: 2.825, wheels: 'estimated' },
  gt40:     { name: 'Ford GT40 Mk II (published size; the model is 4.146 x 1.775 x 1.025 m)', L: 4.140, W: 1.778, H: 1.029, WB: 2.413, wheels: '15 in', keep: true },   // built to size: not scaled
  c6z06:    { name: 'Chevrolet Corvette C6 Z06 (size not checked)', L: 4.460, W: 1.928, H: 1.244, WB: 2.685, wheels: '18 in front, 19 in rear' },
  g35:      { name: 'Infiniti G35 Coupe (size not checked)', L: 4.628, W: 1.816, H: 1.392, WB: 2.850, wheels: '18 in' },
  delorean: { name: 'DeLorean DMC-12 (size not checked)',    L: 4.267, W: 1.857, H: 1.140, WB: 2.413, wheels: '14 in front, 15 in rear' },
  beetle:   { name: 'Volkswagen Beetle (size not checked)',  L: 4.070, W: 1.540, H: 1.500, WB: 2.400, wheels: '15 in' },
  camaro:   { name: 'Chevrolet Camaro, fifth generation (size not checked)', L: 4.836, W: 1.918, H: 1.377, WB: 2.852, wheels: '20 in' },
  ninja:    { name: 'Kawasaki Ninja H2',                     L: 2.085, W: 0.770, H: 1.125, WB: 1.455, wheels: '17 in', keep: true }   // the rider is fitted to it: not scaled
};
/* how far (m) the flat nose panels (grilles, lamps) move forward so the body's creases do not show through them */
const LIFT = { chiron: .018, rsq8: .0095, g63: .0045, jesko: .0045, zonda: .0035, revuelto: .0045, amg: .0035, gtr: .0025, civic: .002, miata: .002 };
/* special editions with a body of their own: they are different cars, so the standard car's photo corrections do not apply */
const OWN_BODY = new Set(['r34', 'divo', 'zonda_roadster', 'charger', 'c8r', 'rennsport', 'raptortrax']);
const SKIP_W = new Set(['mirror']), SKIP_H = new Set(['mirror', 'rearWing', 'splitter']);

/* the body's own dimensions: bumper to bumper, body side to body side (no mirrors), ground to roof (no wing) */
export function bodyDims(model) {
  let w = 0, h = 0, z0 = Infinity, z1 = -Infinity;
  for (const p of model.parts) {
    if (p.component === 'wheel' && model.parts.length > 1) { for (const v of p.v) { if (Math.abs(v[0]) > w) w = Math.abs(v[0]); } continue; }
    for (const v of p.v) {
      if (!SKIP_W.has(p.component) && Math.abs(v[0]) > w) w = Math.abs(v[0]);
      if (!SKIP_H.has(p.component) && v[1] > h) h = v[1];
      if (p.component !== 'mirror') { if (v[2] < z0) z0 = v[2]; if (v[2] > z1) z1 = v[2]; }
    }
  }
  return { L: z1 - z0, W: w * 2, H: h };
}
/* the axles and wheel radius from the model's own wheel parts */
function axlesOf(model) {
  let zf = -Infinity, zr = Infinity, R = .33;
  for (const p of model.parts) { if (p.component !== 'wheel' || !p.v.length) continue;
    let cx = 0, cz = 0, y0 = Infinity, y1 = -Infinity; for (const v of p.v) { cx += v[0]; cz += v[2]; y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); } cx /= p.v.length; cz /= p.v.length;
    if (Math.abs(cx) < .2 || y0 > .08) continue; zf = Math.max(zf, cz); zr = Math.min(zr, cz); R = Math.max(R * 0 + (y1 - y0) / 2, .2); }
  return Number.isFinite(zf) && Number.isFinite(zr) && zf - zr > .5 ? { zf, zr, R } : null;
}
/* the scale that makes the model's body match the real car (null: leave it as modelled). Width and height scale the
 * whole body; the length is made up in the overhangs only (ahead of the front wheel arch and behind the rear one), so
 * the wheelbase, already true to the real car on these models, and the round wheel arches stay as they are. */
export function realScale(id, model) {
  const r = REAL[id]; if (!r || r.keep || !model?.parts?.length) return null;
  const d = bodyDims(model), c = v => Math.max(.78, Math.min(1.2, v)), ax = axlesOf(model);
  // v110.84: the RaptorTrax stands on tracks: about 0.3 m taller and 0.15 m wider than the Raptor it is built from. Scaling it
  // to the Raptor's own 1.99 m squashed it (the owner: "raptor trax appears to be squished")
  const trax = model.variantId === 'raptortrax', s = { sx: c((r.W + (trax ? .15 : 0)) / d.W), sy: c((r.H + (trax ? .30 : 0)) / d.H), sz: 1 };
  if (ax) {
    let z0 = Infinity, z1 = -Infinity; for (const p of model.parts) if (p.component !== 'mirror') for (const v of p.v) { if (v[2] < z0) z0 = v[2]; if (v[2] > z1) z1 = v[2]; }
    const a = ax.R + .08, Lf = z1 - (ax.zf + a), Lr = (ax.zr - a) - z0;
    const own = OWN_BODY.has(model.variantId), fit = own ? null : FIT[id], lim = v => Math.max(.6, Math.min(1.6, v));
    if (Lf + Lr > .3) {
      const k = lim(1 + (r.L - d.L) / (Lf + Lr));
      Object.assign(s, { zf: ax.zf, zr: ax.zr, a, k, kf: k, kr: k, c: 0 });
      if (fit?.front) {
        // share the same total length between the overhangs as on the real car, then re-centre the car on its origin
        const total = (Lf + Lr) * k + 2 * a, front = total * fit.front;
        s.kf = Math.max(.6, Math.min(2.2, (front - a) / Lf)); s.kr = lim((total - a - (ax.zf + a + Lf * s.kf - ax.zf)) / Lr);
        const n1 = ax.zf + a + Lf * s.kf, n0 = ax.zr - a - Lr * s.kr, o1 = ax.zf + a + Lf * k, o0 = ax.zr - a - Lr * k;
        s.c = (n1 + n0) / 2 - (o1 + o0) / 2;
      }
      if (LIFT[id] && !own) s.lift = LIFT[id];
      if (fit) { s.fit = fit; s.R = ax.R; s.height = r.H; }
    }
    else s.sz = c(r.L / d.L);
  } else s.sz = c(r.L / d.L);
  return s;
}
/* where a model z lands after scaling (overhangs stretched, the middle kept) */
export function mapZ(s, z) {
  if (!s.k) return z * s.sz;
  if (z > s.zf + s.a) return s.zf + s.a + (z - s.zf - s.a) * (s.kf ?? s.k);
  if (z < s.zr - s.a) return s.zr - s.a + (z - s.zr + s.a) * (s.kr ?? s.k);
  return z;
}
/* a face's normal after its corners have moved, on the same side as before */
function turned(v, f) {
  const n = [0, 0, 0], o = f.normal || [0, 1, 0];
  for (let j = 0; j < f.i.length; j++) { const a = v[f.i[j]], b = v[f.i[(j + 1) % f.i.length]]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
  const l = Math.hypot(...n); if (l < 1e-9) return o;
  const k = (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? -1 : 1) / l; return n.map(x => x * k);
}
/* a scaled copy (the source models are cached and shared, so they are never changed in place) */
export function scaleModel(model, s) {
  if (!s) return model;
  const { sx, sy } = s, c = s.c || 0, sized = v => [v[0] * sx, v[1] * sy, mapZ(s, v[2])], sv = v => { const q = sized(v); q[2] -= c; return q; };
  const parts = model.parts.map(p => ({ ...p, v: p.v.map(sized) }));
  // v110.59: the cabin position and top outline measured from photographs (vehicle-fit.mjs); wheels are never moved
  if (s.fit) for (const p of fitWarp(s.fit, parts, { zf: s.zf, zr: s.zr, R: s.R * sy }, s.height)) p.faces = p.faces.map(f => ({ ...f, normal: turned(p.v, f) }));
  if (s.lift) for (const p of parts) {
    if (p.component || p.closed || !p.v.length || !p.faces.length || !p.v.every(v => v[2] > s.zf)) continue;
    if (p.faces.reduce((t, f) => t + (f.normal?.[2] ?? 0), 0) > p.faces.length * .4) for (const v of p.v) v[2] += s.lift;
  }
  if (c) for (const p of parts) for (const v of p.v) v[2] -= c;
  const out = { ...model, parts, _faces: undefined, realScale: s };
  if (model.bounds) out.bounds = { ...model.bounds, min: sv(model.bounds.min), max: sv(model.bounds.max) };
  for (const k of ['w', 'h']) if (Number.isFinite(model[k])) out[k] = model[k] * (k === 'w' ? sx : sy);
  if (Array.isArray(model.exhausts)) out.exhausts = model.exhausts.map(e => Array.isArray(e) ? sv(e) : e && typeof e === 'object' && Array.isArray(e.p) ? { ...e, p: sv(e.p) } : e);
  if (model.treads) out.treads = model.treads;
  return out;
}
/* the cross-reference: model body vs the real car, before and after scaling, and the wheelbase that results */
export function crossReference(id, model, wheels) {
  const r = REAL[id]; if (!r) return null;
  const d = bodyDims(model), axles = (wheels || []).map(w => w.center[2]), wb = axles.length ? Math.max(...axles) - Math.min(...axles) : null;
  return { id, name: r.name, real: r, model: d, wheelbase: wb, dev: { L: d.L / r.L - 1, W: d.W / r.W - 1, H: d.H / r.H - 1, WB: wb ? wb / r.WB - 1 : null } };
}
