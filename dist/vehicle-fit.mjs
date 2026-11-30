/* Shapes checked against photographs (v110.59). Each car's side view was laid over a side photo of the same car, lined up
 * by its wheel centres with a matching camera distance, and the photo's top edge was traced. docs/VEHICLE-SHAPE-CHECK.md
 * lists the photos, how sure each one is, and what could not be checked. Photos are for measuring only; none are shipped.
 *
 *  front   the share of the two overhangs that is ahead of the front wheels
 *  shift   [z, metres]: how far the cabin (everything above the waist) moves forward (+) or back (-) at each z
 *  top     [z, height]: the car's top outline, after the shift. Heights are fitted to the published roof height, so only
 *          their shape matters
 *  scoop   how much of its height a roof scoop keeps (the published height includes it)
 *  wing    how much of its height above the boot lid the wing keeps
 *  mirror  where (z) the mirrors stand, on top of the front fenders (otherwise they follow the side windows)
 *  mirrorBy [up, forward]: a last adjustment to where the mirrors sit on the doors
 *  tyre    the tyres' radius against the model's (they still stand on the ground)
 *  rake    leans an open car's windscreen (its parts ahead of z) back by this much between the two heights
 * z is in metres in the model's frame before it is re-centred (+ forward). The wheels, wheelbase and arches never move. */
export const FIT = {
  supra: { front: .496, wing: .2, mirrorBy: [-.07, -.28], shift: [[1.3, 0], [.9, -.4], [.5, -.34], [-.2, -.24], [-.8, -.36], [-1.05, -.4], [-1.95, 0]],
    top: [[1.79, .713], [1.68, .759], [1.45, .8], [1.22, .823], [1, .844], [.78, .872], [.66, .888], [.55, .904], [.44, .93], [.33, .989], [.21, 1.056], [.1, 1.116], [-.01, 1.172], [-.13, 1.228], [-.24, 1.257],
      [-.35, 1.268], [-.57, 1.264], [-.8, 1.247], [-1.03, 1.204], [-1.25, 1.141], [-1.47, 1.066], [-1.7, 1.013], [-1.9, 1]] },
  gtr: { front: .51, wing: .72, mirrorBy: [-.08, -.5], shift: [[1.25, 0], [.8, -.15], [.4, -.23], [-.2, -.12], [-1, -.16], [-1.3, -.22], [-2, 0]],
    top: [[1.89, .766], [1.65, .8], [1.41, .844], [1.28, .86], [1.1, .905], [.92, .95], [.79, .977], [.67, 1.025], [.55, 1.07], [.43, 1.12], [.3, 1.177], [.18, 1.237], [.06, 1.288], [-.06, 1.325], [-.18, 1.34], [-.43, 1.34],
      [-.55, 1.331], [-.67, 1.314], [-.92, 1.274], [-1.16, 1.225], [-1.4, 1.162], [-1.6, 1.1], [-1.8, 1.07], [-2.05, 1.055]] },
  // the trace ran along the roof rail, 4-5 cm under the roof itself, so the roof's rear slope is the trace raised by that
  civic: { front: .559, mirrorBy: [-.14, -.41], top: [[2, .79], [1.89, .86], [1.66, .905], [1.42, .942], [1.18, .965], [1.06, .98], [.94, 1.02], [.83, 1.065], [.71, 1.12], [.59, 1.19], [.47, 1.263], [.35, 1.325], [.23, 1.368], [.1, 1.392], [-.12, 1.407],
    [-.48, 1.407], [-.72, 1.398], [-.95, 1.371], [-1.07, 1.349], [-1.31, 1.29], [-1.43, 1.237], [-1.55, 1.19], [-1.66, 1.15], [-1.78, 1.125]] },
  chiron: { front: .437, mirrorBy: [-.12, -.42], shift: [[1.75, 0], [1, .25], [.3, .28], [-.15, 0]],
    top: [[2.07, .69], [1.95, .75], [1.83, .8], [1.71, .84], [1.59, .88], [1.48, .91], [1.25, .98], [1, 1.06], [.76, 1.135], [.52, 1.195], [.28, 1.225], [.04, 1.235], [-.19, 1.231], [-.43, 1.217], [-.67, 1.184], [-.91, 1.148],
      [-1.15, 1.104], [-1.39, 1.035], [-1.63, .969], [-1.86, .922], [-2.1, .893]] },
  // marked by eye: the car and the wall behind it are nearly the same colour
  jesko: { front: .51, mirrorBy: [-.06, -.65], shift: [[1.55, 0], [.95, .25], [.5, .2], [0, 0]],
    top: [[2.07, .52], [1.92, .64], [1.73, .72], [1.51, .77], [1.29, .81], [1.1, .9], [.92, 1.01], [.735, 1.1], [.587, 1.155], [.365, 1.195], [.07, 1.21], [-.227, 1.185], [-.52, 1.11], [-.82, 1.025], [-1.1, .97], [-1.41, .935],
      [-1.7, .89], [-2, .825]] },
  // the windscreen and roof were marked by eye (the trace followed the side window)
  zonda: { front: .572, scoop: .3, mirror: 1.2, shift: [[1.8, 0], [.95, .38], [.4, .4], [0, .3], [-.95, .34], [-1.75, 0]],
    top: [[1.88, .62], [1.65, .7], [1.43, .75], [1.3, .8], [1.07, .92], [.85, 1.03], [.64, 1.11], [.42, 1.141], [.21, 1.141], [-.07, 1.11], [-.29, 1.03], [-.47, .965], [-.79, .94], [-1.36, .927], [-1.64, .888]] },
  // the photo is slightly turned, so this is part of the difference it shows
  hellcat: { mirrorBy: [-.1, -.28], shift: [[1, 0], [.45, .08], [0, 0], [-1.2, -.04], [-1.95, 0]],
    top: [[2.2, .89], [1.94, .92], [1.54, .945], [1.27, .96], [1.01, .985], [.75, 1.015], [.61, 1.08], [.48, 1.17], [.35, 1.25], [.22, 1.33], [.09, 1.385], [-.18, 1.43], [-.57, 1.45], [-.97, 1.445], [-1.1, 1.43], [-1.23, 1.4],
      [-1.37, 1.33], [-1.5, 1.24], [-1.63, 1.16], [-1.76, 1.11], [-1.9, 1.08], [-2.3, 1.08]] },
  // proportions only: no published size was found for the version in the photo, so it keeps the game's overall size
  roadster: { front: .544, shift: [[1.8, 0], [.95, .3], [.5, .2], [0, 0], [-.9, -.22], [-1.95, 0]],
    top: [[1.94, .66], [1.83, .724], [1.72, .76], [1.51, .803], [1.29, .835], [1.18, .856], [1.08, .89], [.97, .93], [.86, .968], [.75, 1], [.65, 1.035], [.54, 1.08], [.43, 1.12], [.32, 1.152], [.21, 1.17], [0, 1.178], [-.22, 1.178],
      [-.43, 1.166], [-.65, 1.148], [-.86, 1.112], [-1.08, 1.083], [-1.18, 1.069], [-1.5, 1.02], [-1.83, .965]] },
  // the top outlines of these already matched; only the overhangs are rebalanced
  corvette: { front: .521, mirrorBy: [-.04, -.04] }, porsche: { front: .466 }, revuelto: { front: .523, mirrorBy: [-.06, -.07] },
  amg: { front: .482, mirrorBy: [-.06, -.18] }, mustang: { wing: .8, mirrorBy: [-.08, -.23] }, miata: { front: .473, mirrorBy: [-.07, -.37], tyre: .89, rake: { z: .2, from: .87, to: 1.24, by: -.25 } }
};

const clamp01 = v => Math.max(0, Math.min(1, v)), smooth = t => { const k = clamp01(t); return k * k * (3 - 2 * k); };
/* a table of [z, value] running from front to back, eased between its points */
function ease(table, z) {
  if (z >= table[0][0]) return table[0][1]; if (z <= table.at(-1)[0]) return table.at(-1)[1];
  let i = 1; while (table[i][0] > z) i++; const [za, a] = table[i - 1], [zb, b] = table[i]; return a + (b - a) * smooth((za - z) / (za - zb));
}
function straight(table, z) {
  if (z >= table[0][0]) return table[0][1]; if (z <= table.at(-1)[0]) return table.at(-1)[1];
  let i = 1; while (table[i][0] > z) i++; const [za, a] = table[i - 1], [zb, b] = table[i]; return a + (b - a) * (za - z) / (za - zb);
}

/* Moves a car's parts (scaled, not re-centred) in place, except its wheels. ax: { zf, zr, R }. Returns the parts that
 * changed shape (their face normals need working out again); mirrors, wings and scoops move as whole pieces. */
export function fitWarp(fit, parts, ax, height) {
  if (fit?.tyre) for (const p of parts) if (p.component === 'wheel' && p.v.length) {
    const z = p.v.reduce((t, v) => t + v[2], 0) / p.v.length, c = Math.abs(z - ax.zf) < Math.abs(z - ax.zr) ? ax.zf : ax.zr;
    if (Math.abs(z - c) < .3) p.v = p.v.map(v => [v[0], v[1] * fit.tyre, c + (v[2] - c) * fit.tyre]);
  }
  const done = [];
  if (fit?.rake) {
    const r = fit.rake, leant = parts.filter(p => !p.component && p.v.length && p.v.every(v => v[2] > r.z && v[2] < ax.zf) && p.v.some(v => v[1] > r.to - .15));
    for (const p of leant) p.v = p.v.map(v => [v[0], v[1], v[2] + r.by * Math.max(0, (v[1] - r.from) / (r.to - r.from))]);
    done.push(...leant);
  }
  const body = fit && parts.find(p => p.component === 'body');
  if (!body || !(fit.top || fit.wing || fit.mirrorBy)) return done;
  // an open special edition has no roof to fit: it keeps its own shape above the waist
  if (fit.top && Math.max(...body.v.map(v => v[1])) < height * .85) fit = { ...fit, top: null, shift: null };
  // beside the wheels the shift only starts above the arch, so the arches keep their shape and their gap to the tyres
  const beside = z => smooth((ax.R + .24 - Math.min(Math.abs(z - ax.zf), Math.abs(z - ax.zr))) / .16);
  // only the outer part of the car needs that: across the whole width it would ripple the hood
  const halfW = Math.max(...body.v.map(v => Math.abs(v[0]))), outer = v => smooth((Math.abs(v[0]) - halfW + .42) / .22) * beside(v[2]);
  const slide = v => { if (!fit.shift) return v[2]; const from = .62 + Math.max(0, 2 * ax.R + .07 - .62) * outer(v); return v[2] + ease(fit.shift, v[2]) * smooth((v[1] - from) / .22); };
  // the car's own top outline after the shift
  const C = .05, N = 140, own = new Array(N).fill(null), cell = z => Math.max(0, Math.min(N - 1, Math.round(z / C) + N / 2));
  for (const f of body.faces) for (let k = 0; k < f.i.length; k++) {
    const a = body.v[f.i[k]], b = body.v[f.i[(k + 1) % f.i.length]], za = slide(a), zb = slide(b), n = Math.max(1, Math.ceil(Math.abs(zb - za) / (C / 2)));
    for (let q = 0; q <= n; q++) { const t = q / n, c = cell(za + (zb - za) * t), y = a[1] + (b[1] - a[1]) * t; if (own[c] === null || y > own[c]) own[c] = y; }
  }
  const ownTop = z => { const g = z / C + N / 2, i = Math.floor(g), t = g - i, a = own[i], b = own[i + 1]; return a == null ? b : b == null ? a : a + (b - a) * t; };
  let change = () => 0;
  if (fit.top) {
  const peak = Math.max(...fit.top.map(p => p[1])), low = .6;
  // whatever stands on the roof (a scoop, an aerial) is part of the published height; a tall hood intake is not
  const zPeak = fit.top.find(p => p[1] === peak)[0], stands = [];
  for (const p of parts) if (p !== body && !['wheel', 'mirror', 'rearWing', 'splitter'].includes(p.component)) for (const v of p.v) { const z = slide(v), mine = ownTop(z); if (Math.abs(z - zPeak) < .9 && mine != null && v[1] > mine) stands.push([z, v[1] - mine]); }
  const want = y => y > low ? low + (y - low) * k : y;
  let k = (height - low) / (peak - low);
  const z1 = fit.top[0][0], z0 = fit.top.at(-1)[0];
  // the height change along the car, smoothed (about 12 cm each way) so the panels stay fair
  const reach = () => { const raw = own.map((_, i) => { const z = (i - N / 2) * C, mine = ownTop(z); return mine == null ? null : (want(straight(fit.top, z)) - mine) * smooth((z1 + .25 - z) / .25) * smooth((z - z0 + .25) / .25); });
    return raw.map((v, i) => { if (v === null) return 0; let sum = 0, w = 0; for (let j = -7; j <= 7; j++) { const q = raw[i + j]; if (q == null) continue; const g = Math.exp(-((j * C / .12) ** 2)); sum += q * g; w += g; } return sum / w; }); };
  let fair = reach();
  change = z => { const g = Math.max(0, Math.min(N - 1.001, z / C + N / 2)), i = Math.floor(g); return fair[i] + (fair[i + 1] - fair[i]) * (g - i); };
  // smoothing takes a little off the roof: put it back, so the published height still holds
  for (let n = 0; n < 4; n++) { let got = 0; own.forEach((y, i) => { if (y !== null) got = Math.max(got, y + fair[i]); }); for (const [z, up] of stands) got = Math.max(got, ownTop(z) + change(z) + up * (fit.scoop ?? 1)); k *= (height - low) / (got - low); fair = reach(); }
  }
  const move = v => {
    if (!fit.top) return v;
    const z = slide(v), mine = ownTop(z); if (mine == null) return [v[0], v[1], z];
    // nothing below the waist moves, and nothing up to the top of a wheel arch beside the wheels
    const waist = Math.min(.58, mine * .6), base = Math.min(mine - .02, waist + (2 * ax.R + .07 - waist) * outer([v[0], v[1], z])), d = Math.max(-.6 * (mine - base), change(z));
    return [v[0], v[1] + d * clamp01((v[1] - base) / (mine - base)), z];
  };
  // whole pieces: each mirror, and whatever stands on the body at the back (a wing) or on the roof (a scoop)
  const groups = new Map(), bent = [], put = (key, part) => { if (!groups.has(key)) groups.set(key, []); groups.get(key).push(part); };
  for (const p of parts) {
    if (p.component === 'wheel' || !p.v.length) continue;
    const mid = [0, 1, 2].map(k => p.v.reduce((t, v) => t + v[k], 0) / p.v.length), over = mid[1] - (ownTop(slide(mid)) ?? 9);
    if (p.component === 'mirror') put(mid[0] > 0 ? 'mirror R' : 'mirror L', p);
    else if (p !== body && (p.component === 'rearWing' || p.closed && over > .03)) put(mid[2] < ax.zr + .45 ? 'wing' : 'roof', p);
    else bent.push(p);
  }
  // the body's side and its upper surface near a point (to keep the mirrors touching it)
  const side = (y, z) => { let x = 0; for (const v of body.v) if (Math.abs(v[1] - y) < .06 && Math.abs(v[2] - z) < .08) x = Math.max(x, Math.abs(v[0])); return x; };
  const above = (x, z) => { let y = 0; for (const v of body.v) if (Math.abs(Math.abs(v[0]) - x) < .06 && Math.abs(v[2] - z) < .06) y = Math.max(y, v[1]); return y; };
  const feet = new Map();
  for (const [key, list] of groups) {
    const all = list.flatMap(p => p.v);
    if (key.startsWith('mirror')) { const foot = all.reduce((m, v) => Math.abs(v[0]) < Math.abs(m[0]) ? v : m); feet.set(key, { foot, gap: Math.abs(foot[0]) - side(foot[1], foot[2]) }); }
    else { const m = [0, 1, 2].map(i => all.reduce((t, v) => t + v[i], 0) / all.length); feet.set(key, { foot: [0, ownTop(m[2]) ?? m[1], m[2]] }); }
  }
  if (fit.top) for (const p of bent) p.v = p.v.map(move); else bent.length = 0;
  for (const [key, list] of groups) {
    const { foot, gap } = feet.get(key);
    if (key === 'roof' && !fit.top) continue;
    if (key === 'roof') {
      // a scoop follows the roof under it, keeping a share of its own height
      const keep = fit.scoop ?? 1;
      for (const p of list) { p.v = p.v.map(v => { const z = slide([0, 2, v[2]]), y = ownTop(z) ?? v[1]; return [v[0], y + change(z) + (v[1] - y) * (v[1] > y ? keep : 1), z]; }); bent.push(p); }
    } else if (key === 'wing') {
      const to = move(foot), keep = fit.wing ?? 1;
      for (const p of list) {
        const low = Math.min(...p.v.map(v => v[1])), stands = low < foot[1] + .06, plate = fit.wing ? .55 : 1, drop = stands ? 0 : (low - foot[1]) * (1 - keep);
        p.v = p.v.map(v => [v[0], to[1] + (stands && v[1] > foot[1] ? (v[1] - foot[1]) * keep : low - foot[1] - drop + (v[1] - low) * plate), v[2] + to[2] - foot[2]]);
        bent.push(p);
      }
    } else {
      const s = Math.sign(foot[0]); let x = Math.abs(foot[0]), y, z;
      if (fit.mirror) { z = fit.mirror; y = 0; for (let q = halfW * .6; q < halfW * .88; q += .02) { const h = above(q, z); if (h > y) { y = h; x = q; } } }   // the crest of the fender
      else { const [up, on] = fit.mirrorBy || [0, 0]; z = foot[2] + (fit.shift ? ease(fit.shift, foot[2]) : 0) + on; y = move([foot[0], foot[1], foot[2]])[1] + up; x = side(y, z) + gap; }
      for (const p of list) p.v = p.v.map(v => [v[0] + s * (x - Math.abs(foot[0])), v[1] + y - foot[1], v[2] + z - foot[2]]);
    }
  }
  return [...done, ...bent];
}
