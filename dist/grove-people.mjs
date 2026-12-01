/* v110.46 people: one human builder for the pedestrians, the player on foot and the ragdolls' clothes.
 *
 *  makeLook(seed)                   a person: height 1.55-1.95 m, build, skin tone, hair (short, long, bun, buzz, curly,
 *                                   cap), top (tee, shirt, tank, dress), bottom (jeans, chinos, shorts, skirt), shoes
 *  humanParts(look)                 the body as jointed parts (pelvis, torso with neck, head, upper arms, forearms with
 *                                   hands, thighs, shins, feet), each built about its own joint
 *  buildHumanRig(pc, app, kit, look) an articulated person (13 meshes): pose(phase, speed, opts) idles, walks, runs,
 *                                   turns, jumps, falls, lands and punches
 *  humanGeometry(Geometry, look)    the same person merged into one mesh in a mid-stride pose (distant pedestrians)
 *  gait(phase, speed, opts)         the joint angles (degrees) of the walk / run cycle, shared by both
 *
 * Proportions follow an adult of the given height (hip joint at 0.52 H, shoulders at 0.82 H, head 0.13 H). The person
 * faces +z; +x is their left. Pure geometry: Geometry / attach / material come in through `kit`. */
export const SKINS = ['#f1d0b5', '#e3b28f', '#c99572', '#a8714c', '#87553a', '#5f3a27'];
const HAIRS = ['#16110e', '#2a1d14', '#4a3527', '#7a5a3a', '#a8804f', '#d8b87a', '#8c8c8c'];
const TOPS = ['#e85d75', '#f2f2ee', '#3fa7a0', '#f0b84c', '#7a5cc4', '#2f6fd0', '#1f2a36', '#c4ef6a', '#ff8a5c', '#9aa5b1', '#b8323c', '#f4e7c8'];
const BOTTOMS = { jeans: ['#2f3e57', '#3a4f72', '#1f2633', '#5a6f8a'], chinos: ['#c9b48f', '#5a5146', '#2b2f36', '#8a7a62'], shorts: ['#2f3e57', '#c9b48f', '#e9e1cf', '#38404a', '#3fa7a0'], skirt: ['#1f2633', '#b8323c', '#e9e1cf', '#2f6fd0'] };
const SHOES = ['#f4f4f2', '#1b1b1d', '#5a3b26', '#d8d2c6', '#b8323c'];

export function makeLook(seed) {
  let s = (seed * 9301 + 49297) % 233280 || 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(r() * a.length)];
  const female = r() < .5;
  const height = female ? 1.56 + r() * .2 : 1.66 + r() * .24, build = .9 + r() * .25;
  const topKind = female ? pick(['tee', 'tee', 'tank', 'shirt', 'dress']) : pick(['tee', 'tee', 'shirt', 'tank', 'shirt']);
  const bottomKind = topKind === 'dress' ? 'skirt' : female ? pick(['jeans', 'shorts', 'skirt', 'chinos']) : pick(['jeans', 'chinos', 'shorts', 'shorts']);
  const hairStyle = female ? pick(['long', 'long', 'bun', 'curly', 'short']) : pick(['short', 'short', 'buzz', 'curly', 'cap', 'bald']);
  return { female, height, build, skin: pick(SKINS), hair: pick(HAIRS), hairStyle, top: pick(TOPS), topKind, bottom: pick(BOTTOMS[bottomKind]), bottomKind,
    shoes: pick(SHOES), cap: pick(['#1f2a36', '#b8323c', '#f2f2ee', '#2f6fd0']) };
}
export const PLAYER_LOOK = { female: false, height: 1.8, build: 1.05, skin: '#c99572', hair: '#2a1d14', hairStyle: 'short', top: '#2f6fd0', topKind: 'tee', bottom: '#2f3e57', bottomKind: 'jeans', shoes: '#f4f4f2', cap: '#1f2a36' };

/* ---- geometry helpers (remodel): smooth-shaded lofts through elliptic rings, with rounded-off ends */
const norm3 = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/* rings: [{ y, rx, rz, x, z, col }] in order along y. `map` turns the loft (a shoe runs along z); it must be a rotation. */
function loft(g, rings, sides = 10, map = v => v) {
  const n = rings.length, dir = Math.sign(rings[n - 1].y - rings[0].y) || 1;
  const vert = (k, i) => {
    const q = rings[k], a = rings[Math.max(0, k - 1)], c = rings[Math.min(n - 1, k + 1)], t = i / sides * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t);
    const dy = (c.y - a.y) || 1e-6, slope = -((c.rx + c.rz) - (a.rx + a.rz)) / 2 / dy;
    return { p: map([(q.x || 0) + cs * q.rx, q.y, (q.z || 0) + sn * q.rz]), n: map(norm3([cs * q.rz, slope * Math.min(q.rx, q.rz), sn * q.rx])) };
  };
  for (let k = 1; k < n; k++) for (let i = 0; i < sides; i++) {
    const q = [vert(k - 1, i), vert(k - 1, i + 1), vert(k, i + 1), vert(k, i)];
    g.polygon(q.map(v => v.p), rings[k].col || rings[0].col, q.map(v => v.n));
  }
  for (const [k, d] of [[0, -dir], [n - 1, dir]]) {
    const cap = Array.from({ length: sides }, (_, i) => vert(k, i).p), up = map([0, d, 0]);
    g.polygon(cap, rings[k].col || rings[0].col, cap.map(() => up));
  }
}
/* people are drawn two-sided (v110.48): open edges (sleeves, hems) never show the scene through a body */
export function personMaterial(m) { m.cull = 0; m.twoSidedLighting = true; m.update(); return m; }   // 0 = CULLFACE_NONE
const shadeHex = (hex, f) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f))).toString(16).padStart(2, '0')).join('');

/* the head's outline about its centre, chin to crown, for a 1.75 m person: [y, half width, half depth, forward offset] */
const SKULL = [[-.106, .022, .026, .04], [-.094, .042, .052, .028], [-.066, .06, .075, .014], [-.03, .071, .087, .005], [.01, .077, .094, 0],
  [.05, .077, .096, -.004], [.08, .064, .082, -.006], [.098, .041, .054, -.006], [.105, .014, .018, -.006]];
function skullAt(y) {
  let i = 1; while (i < SKULL.length - 1 && SKULL[i][0] < y) i++;
  const a = SKULL[i - 1], b = SKULL[i], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map(k => a[k] + (b[k] - a[k]) * t);
}
/* hair (or a cap) as a shell over the skull, from a hairline that is high at the brow and low at the nape up to the crown */
function hairShell(g, s, out, brow, nape, col, cols = 12, rows = 4) {
  const vert = (r, i) => {
    const t = i / cols * Math.PI * 2, front = Math.min(1, (Math.sin(t) + 1) * .78), e = front * front * (3 - 2 * front), low = nape + (brow - nape) * e;
    const u = r / rows, y = low + (.104 - low) * Math.sin(u * Math.PI / 2), [rx, rz, z] = skullAt(y), k = u === 1 ? 0 : out;
    const n = norm3([Math.cos(t) * (1 - u * u), u * 1.1, Math.sin(t) * (1 - u * u)]);
    return { p: [Math.cos(t) * (rx + k) * s, (y + u * out) * s, (z + Math.sin(t) * (rz + k)) * s], n };
  };
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
    const q = [vert(r, i), vert(r, i + 1), vert(r + 1, i + 1), vert(r + 1, i)];
    g.polygon(q.map(v => v.p), col, q.map(v => v.n));
  }
}

/* ---- the jointed parts. Each: { key, parent, at: joint position in the parent joint's frame, build(g) about its joint } */
const ANKLE = .045, HEEL = -.082, TOE = .178;      // sole below the ankle, and its ends ahead of it (m, for a 1.75 m person)
export function humanParts(L) {
  const H = L.height, s = H / 1.75, b = L.build, F = L.female, w = s * b;
  const hipY = .52 * H, shY = .82 * H, neckY = .845 * H, headY = .925 * H;
  const thigh = .245 * H, shin = .245 * H, upper = .17 * H, fore = .145 * H;
  const hipX = (F ? .095 : .088) * w, shX = (F ? .165 : .19) * w;
  const skin = L.skin, top = L.top, bot = L.bottom, topD = shadeHex(top, .8), dress = L.topKind === 'dress';
  const trousers = L.bottomKind === 'jeans' || L.bottomKind === 'chinos';
  const sleeve = L.topKind === 'shirt' ? 1 : L.topKind === 'tank' ? 0 : dress ? .15 : .46;
  const parts = [], torsoY = hipY + .1 * s, base = shY - torsoY, neckAt = neckY - torsoY + .035 * s;
  // pelvis: hips and seat, a belt over trousers, or a skirt flaring to the knee
  parts.push({ key: 'pelvis', parent: null, at: [0, hipY, 0], build: g => {
    const lower = dress ? top : bot, hip = F ? .172 : .156;
    loft(g, [{ y: -.072 * s, rx: hip * .62 * w, rz: .05 * w, z: -.012 * s, col: lower }, { y: -.03 * s, rx: hip * .98 * w, rz: .1 * w, z: -.012 * s, col: lower },
      { y: .02 * s, rx: hip * .99 * w, rz: .116 * w, z: -.006 * s, col: lower }, { y: .105 * s, rx: (F ? .137 : .15) * w, rz: .103 * w, col: lower }], 12);
    if (trousers) loft(g, [{ y: .06 * s, rx: (F ? .162 : .163) * w, rz: .12 * w, col: '#2a211b' }, { y: .086 * s, rx: (F ? .156 : .163) * w, rz: .119 * w, col: '#2a211b' }], 12);
    if (L.bottomKind === 'skirt') loft(g, [{ y: .05 * s, rx: (F ? .17 : .16) * w, rz: .12 * w, col: lower }, { y: -.1 * s, rx: .2 * w, rz: .155 * w, col: lower }, { y: -.27 * s, rx: .235 * w, rz: .19 * w, col: shadeHex(lower, .88) }], 12);
  } });
  // torso: waist, ribs, chest, sloping shoulders and the neck; a collar and placket on a shirt, a neckband on a tee
  parts.push({ key: 'torso', parent: 'pelvis', at: [0, .1 * s, 0], build: g => {
    const chest = F ? .16 : .18, yoke = L.topKind === 'tank' ? skin : top;
    loft(g, [{ y: -.012 * s, rx: (F ? .141 : .156) * w, rz: .108 * w, col: top }, { y: .09 * s, rx: (F ? .128 : .151) * w, rz: .1 * w, col: top },
      { y: .2 * s, rx: chest * .96 * w, rz: (F ? .12 : .114) * w, z: .006 * s, col: top }, { y: .275 * s, rx: chest * w, rz: (F ? .126 : .12) * w, z: .009 * s, col: top },
      { y: base - .04 * s, rx: shX * .99, rz: .1 * w, col: top }, { y: base - .006 * s, rx: shX * .9, rz: .088 * w, z: -.004 * s, col: yoke }, { y: base + .02 * s, rx: shX * .56, rz: .074 * w, z: -.006 * s, col: yoke }, { y: base + .042 * s, rx: .068 * s, rz: .062 * s, z: -.004 * s, col: yoke }], 12);
    loft(g, [{ y: base + .01 * s, rx: .058 * s, rz: .058 * s, z: -.006 * s, col: skin }, { y: neckAt + .035 * s, rx: .048 * s, rz: .05 * s, z: .004 * s, col: skin }], 8);
    if (L.topKind === 'shirt') { const line = [[-.008 * s, .108 * w], [.09 * s, .1 * w], [.2 * s, .114 * w + .006 * s], [.275 * s, .12 * w + .009 * s], [base - .04 * s, .1 * w]], h = .013 * s;
      for (let i = 1; i < line.length; i++) { const [y0, z0] = line[i - 1], [y1, z1] = line[i], o = .004 * s; g.polygon([[-h, y0, z0 + o], [h, y0, z0 + o], [h, y1, z1 + o], [-h, y1, z1 + o]], topD, Array(4).fill([0, 0, 1])); }
      loft(g, [{ y: base + .028 * s, rx: .078 * s, rz: .074 * s, col: topD }, { y: base + .062 * s, rx: .066 * s, rz: .064 * s, col: topD }], 8); }
    else if (L.topKind === 'tee') loft(g, [{ y: base + .03 * s, rx: .075 * s, rz: .07 * s, z: -.004 * s, col: topD }, { y: base + .046 * s, rx: .066 * s, rz: .062 * s, z: -.004 * s, col: topD }], 8);
  } });
  // head: turns on the top of the neck
  parts.push({ key: 'head', parent: 'torso', at: [0, neckAt, 0], build: g0 => {
    const hy = headY - torsoY - neckAt, o = g0.positions.length, g = g0;
    const ell = (x, y, z, rx, ry, rz, col, sl = 6, st = 4) => g.ellipsoid(x * s, y * s, z * s, rx * s, ry * s, rz * s, col, sl, st, true);
    loft(g, SKULL.map(([y, rx, rz, z]) => ({ y: y * s, rx: rx * s, rz: rz * s, z: z * s, col: skin })), 12);
    const N = [[0, .012, .09], [-.015, -.03, .088], [.015, -.03, .088], [0, -.027, .116]].map(v => v.map(q => q * s)), nose = shadeHex(skin, .95);
    g.polygon([N[0], N[1], N[3]], nose, Array(3).fill(norm3([-.8, .2, .6]))); g.polygon([N[0], N[3], N[2]], nose, Array(3).fill(norm3([.8, .2, .6]))); g.polygon([N[1], N[2], N[3]], shadeHex(skin, .8), Array(3).fill(norm3([0, -1, .3])));
    ell(0, -.054, .089, .022, .006, .006, F ? '#a3564f' : shadeHex(skin, .72), 6, 3);
    for (const x of [-1, 1]) {
      ell(x * .078, -.004, -.004, .01, .027, .017, skin, 5, 3);
      ell(x * .03, .012, .085, .0135, .0075, .006, '#efe9e0', 6, 3); ell(x * .03, .012, .0905, .0058, .006, .0025, '#2b211c', 5, 3);
      g.box(x * .029 * s, .029 * s, .084 * s, .025 * s, .005 * s, .007 * s, L.hair, L.hair);
    }
    const hs = L.hairStyle;
    if (hs === 'buzz') hairShell(g, s, .003, .066, -.045, L.hair);
    else if (hs === 'short') hairShell(g, s, .013, .064, -.06, L.hair);
    else if (hs === 'curly') { hairShell(g, s, .024, .058, -.07, L.hair); for (const [x, y, z] of [[-.06, .075, .03], [.06, .075, .03], [0, .1, -.01], [-.06, .05, -.06], [.06, .05, -.06]]) ell(x, y, z, .034, .03, .034, L.hair, 6, 3); }
    else if (hs === 'long') { hairShell(g, s, .016, .062, -.07, L.hair);
      loft(g, [{ y: .04 * s, rx: .082 * s, rz: .04 * s, z: -.062 * s, col: L.hair }, { y: -.1 * s, rx: .086 * s, rz: .036 * s, z: -.078 * s, col: L.hair }, { y: -.215 * s, rx: .05 * s, rz: .018 * s, z: -.085 * s, col: shadeHex(L.hair, 1.15) }], 8); }
    else if (hs === 'bun') { hairShell(g, s, .01, .064, -.06, L.hair); ell(0, .06, -.115, .036, .036, .034, L.hair, 8, 4); }
    else if (hs === 'cap') { hairShell(g, s, .006, .03, -.06, L.hair, 10, 2); hairShell(g, s, .016, .048, .02, L.cap);
      const brim = [[-.066, .05, .07], [-.05, .04, .155], [0, .037, .175], [.05, .04, .155], [.066, .05, .07]].map(v => v.map(q => q * s)); g.polygon(brim, shadeHex(L.cap, .85), brim.map(() => [0, 1, 0])); }
    // everything above is about the head's centre; move it up onto the neck joint
    for (let i = o + 1; i < g.positions.length; i += 3) g.positions[i] += hy;
  } });
  for (const side of [1, -1]) {
    const k = side > 0 ? 'L' : 'R';
    // upper arm: rounded shoulder and biceps, with the sleeve as a looser layer ending in a hem
    parts.push({ key: 'upper' + k, parent: 'torso', at: [side * shX * .95, base - .03 * s, 0], build: g => {
      const arm = t => (t < .35 ? .05 - .006 * t / .35 : .044 - .007 * (t - .35) / .65) * w, cut = sleeve;
      loft(g, [{ y: .026 * s, rx: .014 * w, rz: .022 * w, x: -side * .012 * s, col: sleeve ? top : skin }, { y: .012 * s, rx: .036 * w, rz: .043 * w, col: sleeve ? top : skin },
        { y: -.035 * s, rx: .053 * w, rz: .054 * w, col: sleeve ? top : skin }, { y: -upper * Math.max(.3, cut), rx: (arm(Math.max(.3, cut)) * (sleeve ? 1.14 : 1)), rz: arm(Math.max(.3, cut)) * (sleeve ? 1.14 : 1), col: sleeve ? top : skin }], 8);
      if (cut < 1) loft(g, [{ y: -upper * Math.max(.26, cut - .05), rx: arm(.4), rz: arm(.4), col: skin }, { y: -upper * .75, rx: arm(.75), rz: arm(.75) * 1.05, col: skin }, { y: -upper - .006 * s, rx: arm(1) * .98, rz: arm(1) * .98, col: skin }], 8);
    } });
    // forearm, palm, four fingers with a natural curl, and a thumb
    parts.push({ key: 'fore' + k, parent: 'upper' + k, at: [0, -upper, 0], build: g => {
      const long = L.topKind === 'shirt', col = long ? top : skin, e = long ? 1.12 : 1;
      loft(g, [{ y: .018 * s, rx: .032 * w * e, rz: .032 * w * e, col }, { y: -fore * .22, rx: .04 * w * e, rz: .038 * w * e, col }, { y: -fore * .65, rx: .033 * w * e, rz: .03 * w * e, col },
        { y: -fore, rx: .026 * w * e, rz: .022 * w * e, col: long ? topD : skin }], 8);
      loft(g, [{ y: -fore + .008 * s, rx: .017 * s, rz: .022 * s, col: skin }, { y: -fore - .03 * s, rx: .016 * s, rz: .037 * s, col: skin }, { y: -fore - .066 * s, rx: .013 * s, rz: .036 * s, col: skin }], 6);
      for (let f = 0; f < 4; f++) { const z = (-.027 + f * .018) * s, len = [.05, .062, .066, .058][f] * s;
        loft(g, [{ y: -fore - .06 * s, rx: .008 * s, rz: .0085 * s, z, col: skin }, { y: -fore - .06 * s - len, x: -side * .016 * s, rx: .006 * s, rz: .0065 * s, z, col: skin }], 4); }
      loft(g, [{ y: -fore - .018 * s, rx: .01 * s, rz: .011 * s, z: .03 * s, col: skin }, { y: -fore - .068 * s, x: -side * .012 * s, rx: .007 * s, rz: .008 * s, z: .052 * s, col: skin }], 4);
    } });
    // thigh: skin underneath only where it shows; shorts are a looser layer with a hem
    parts.push({ key: 'thigh' + k, parent: 'pelvis', at: [side * hipX, 0, 0], build: g => {
      const f = F ? 1.05 : 1, r = t => (.083 - .028 * t) * w * f, col = trousers ? bot : skin, e = trousers ? 1.07 : 1;
      loft(g, [{ y: .035 * s, rx: r(0) * .8 * e, rz: r(0) * .85 * e, col }, { y: -.03 * s, rx: r(.1) * e, rz: r(.1) * 1.08 * e, col }, { y: -thigh * .5, rx: r(.5) * e, rz: r(.5) * 1.1 * e, z: .006 * s, col },
        { y: -thigh * .85, rx: r(.9) * e, rz: r(.9) * 1.04 * e, col }, { y: -thigh - .012 * s, rx: r(1) * .96 * e, rz: r(1) * e, z: .004 * s, col }], 10);
      if (L.bottomKind === 'shorts') loft(g, [{ y: .03 * s, rx: r(0) * .98, rz: r(0) * 1.05, col: bot }, { y: -thigh * .3, rx: r(.2) * 1.15, rz: r(.2) * 1.22, col: bot }, { y: -thigh * .62, rx: r(.5) * 1.3, rz: r(.5) * 1.36, col: shadeHex(bot, .9) }], 10);
    } });
    // shin: calf behind, narrowing to the ankle; a straighter trouser leg that breaks over the shoe
    parts.push({ key: 'shin' + k, parent: 'thigh' + k, at: [0, -thigh, 0], build: g => {
      const col = trousers ? bot : skin;
      loft(g, trousers
        ? [{ y: .012 * s, rx: .058 * w, rz: .06 * w, col }, { y: -shin * .3, rx: .056 * w, rz: .062 * w, z: -.008 * s, col }, { y: -shin * .75, rx: .05 * w, rz: .056 * w, z: -.004 * s, col }, { y: -shin + .012 * s, rx: .05 * w, rz: .058 * w, z: .004 * s, col: shadeHex(bot, .85) }]
        : [{ y: .012 * s, rx: .05 * w, rz: .054 * w, col }, { y: -shin * .3, rx: .05 * w, rz: .06 * w, z: -.014 * s, col }, { y: -shin * .65, rx: .038 * w, rz: .043 * w, z: -.006 * s, col }, { y: -shin * .9, rx: .029 * w, rz: .033 * w, col }, { y: -shin - .01 * s, rx: .031 * w, rz: .036 * w, col }], 10);
    } });
    // foot: the ankle joint, a shaped shoe (heel, instep, toe box) on a separate sole
    parts.push({ key: 'foot' + k, parent: 'shin' + k, at: [0, -shin, 0], build: g => {
      const along = v => [v[0], -v[2], v[1]];   // the loft's y runs along the shoe (+z); its z runs down
      loft(g, [{ y: -.078, rx: .027, rz: .026, z: .002 }, { y: -.05, rx: .037, rz: .04, z: -.012 }, { y: .005, rx: .037, rz: .043, z: -.014 }, { y: .065, rx: .041, rz: .029, z: .002 }, { y: .13, rx: .043, rz: .021, z: .01 }, { y: .168, rx: .028, rz: .014, z: .016 }]
        .map(q => ({ y: q.y * s, rx: q.rx * s, rz: q.rz * s, z: q.z * s, col: L.shoes })), 8, along);
      const sole = [[HEEL, .03], [-.04, .04], [.03, .0435], [.11, .047], [.16, .036], [TOE, .014]], lo = -ANKLE * s, hi = lo + .016 * s, c = L.shoes === '#1b1b1d' ? '#3a3a3d' : '#1f1f22';
      const edge = [...sole.map(([z, x]) => [x * s, z * s]), ...[...sole].reverse().map(([z, x]) => [-x * s, z * s])];
      g.polygon(edge.map(([x, z]) => [x, lo, z]), c, edge.map(() => [0, -1, 0]));
      for (let i = 0; i < edge.length; i++) { const p = edge[i], q = edge[(i + 1) % edge.length], n = norm3([p[0] + q[0], 0, (p[1] + q[1]) - .09 * s]);
        g.polygon([[p[0], lo, p[1]], [q[0], lo, q[1]], [q[0], hi, q[1]], [p[0], hi, p[1]]], c, Array(4).fill(n)); }
    } });
  }
  return parts;
}

/* The walk / run cycle: joint angles in degrees. The left heel lands at phase pi/2 and its toe leaves at 3 pi/2; the right
 * leg is half a cycle behind. thigh / upper: + swings the limb forward; shin: + bends the knee; fore: - bends the elbow;
 * step: the foot's pitch against the ground, + toe down (heel strike, flat, push-off). Arms mirror their own side's leg.
 * The hips swing almost evenly through the stance (not as a plain sine), so the planted foot does not skate. */
export function gait(phase, speed, { air = false } = {}) {
  const run = Math.max(0, Math.min(1, (speed - 2.2) / 2.5)), amp = Math.min(1, speed / 1.4), s = Math.sin(phase), c = Math.cos(phase);
  if (air) return { thighL: 40, thighR: -8, shinL: 75, shinR: 35, stepL: 25, stepR: 30, upperL: 35, upperR: -25, foreL: -55, foreR: -55, lean: 8, bob: 0, twist: 0, sway: 0, tilt: 0 };
  const swing = (26 + 14 * run) * amp, forward = (3 + 7 * run) * amp, peak = (x, n) => Math.max(0, Math.cos(x)) ** n;
  const thigh = p => (Math.sin(p) - .09 * Math.sin(3 * p)) / 1.09 * swing + forward;
  // knee: gives a little as the weight lands, straightens, then folds to clear the ground and opens before the heel lands
  const knee = p => ((6 + 10 * run) + (13 + 14 * run) * peak(p - 2.1, 4) + (47 + 44 * run) * peak(p + .5, 2)) * amp;
  const step = p => (-17 * (1 - run * .75) * peak(p - Math.PI / 2, 5) + (28 + 12 * run) * peak(p - Math.PI * 1.5, 3)) * amp;
  const L = phase, R = phase + Math.PI, thighL = thigh(L), thighR = thigh(R), arm = .72 + .35 * run;
  return {
    thighL, thighR, shinL: knee(L), shinR: knee(R), stepL: step(L), stepR: step(R),
    upperL: -thighL * arm, upperR: -thighR * arm,
    foreL: -(14 + 68 * run) * amp - Math.max(0, -s) * 14 * amp, foreR: -(14 + 68 * run) * amp - Math.max(0, s) * 14 * amp,
    lean: 2.5 * amp + 9.5 * run, bob: run * .055 * s * s * amp, twist: s * (5 + 4 * run) * amp,
    sway: -c * (1 - run * .5) * amp, tilt: -c * 3 * amp               // weight over the standing leg (+ = left)
  };
}

const clamp01 = v => Math.max(0, Math.min(1, v));
/* One-off movements (v110.63). Each key: [time 0..1, how much it replaces the normal pose, then the pose]. pitch tips
 * the whole body forward at the hips, hip is the hip height as a share of standing (null: worked out from the legs). */
const KEYS = ['pitch', 'hip', 'thighL', 'thighR', 'shinL', 'shinR', 'upperL', 'upperR', 'foreL', 'foreR', 'lean'];
export const ACTIONS = {
  // lying face down, pushing up to hands and knees, one foot forward, standing
  rise: { time: 1.05, keys: [
    [0, 1, 82, .18, 2, 2, 6, 6, 40, 40, -125, -125, 0], [.14, 1, 80, .195, 4, 4, 10, 10, 46, 46, -120, -120, 2],
    [.42, 1, 68, .55, 68, 68, 88, 88, 78, 78, -14, -14, 6], [.68, 1, 22, .56, 108, 22, 88, 90, 48, 20, -62, -35, 14], [1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]] },
  // out of a seat: from a crouch beside the door
  exit: { time: .5, keys: [[0, 1, 0, null, 88, 62, 104, 92, 34, 12, -70, -45, 34], [1, 0, 0, null, 0, 0, 0, 0, 0, 0, 0, 0, 0]] },
  // down towards a seat
  enter: { time: .34, keys: [[0, 0, 0, null, 0, 0, 0, 0, 0, 0, 0, 0, 0], [1, 1, 0, null, 80, 58, 96, 86, 42, 18, -60, -40, 36]] }
};
/* the pose u (0..1) of the way through a movement: { w, pitch, hip, thighL, ... } */
export function actionPose(name, u) {
  const k = ACTIONS[name].keys; u = clamp01(u);
  let i = 1; while (i < k.length - 1 && u > k[i][0]) i++;
  const A = k[i - 1], B = k[i], r = clamp01((u - A[0]) / (B[0] - A[0])), t = r * r * (3 - 2 * r), fade = B[1] === 0 ? A : A[1] === 0 ? B : null;
  const o = { w: A[1] + (B[1] - A[1]) * t };
  KEYS.forEach((key, n) => { const a = (fade || A)[n + 2], b = (fade || B)[n + 2]; o[key] = a === null ? null : a + (b - a) * t; });   // while it fades, it keeps the pose it fades from
  return o;
}
const wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));
/* How far the sole reaches below the hip joint, for leg angles in degrees: puts the lower foot exactly on the ground. */
function legReach(thighDeg, shinDeg, footDeg, leg, s) {
  const r = Math.PI / 180, hip = -thighDeg * r, kneeA = hip + shinDeg * r, f = footDeg * r;
  const sole = z => -ANKLE * s * Math.cos(f) - z * s * Math.sin(f);
  return leg * Math.cos(hip) + leg * Math.cos(kneeA) - Math.min(sole(HEEL), sole(TOE));
}

export function buildHumanRig(pc, app, kit, look, parent = app.root) {
  const { Geometry, attach, material } = kit, mat = personMaterial(material(.22)), parts = humanParts(look);
  const root = new pc.Entity('Person'); parent.addChild(root);
  const joints = {}, rest = {};
  for (const p of parts) {
    const j = new pc.Entity(p.key); (p.parent ? joints[p.parent] : root).addChild(j); j.setLocalPosition(...p.at); joints[p.key] = j; rest[p.key] = p.at;
    const g = new Geometry(); p.build(g); const e = attach(app, p.key + ' mesh', [[g.mesh(app.graphicsDevice), mat]], j); e.render.castShadows = true;
  }
  const hipY = parts[0].at[1], leg = .245 * look.height, size = look.height / 1.75;
  const beat = look.height * 37 + look.build * 91;                   // each person idles in their own time
  const st = { air: 0, land: 0, v: null, turn: 0, vy: 0, guard: 0, last: 0, y: null, yaw: null, wasAir: false };
  // a joint turned so its limb runs from point a to point b (limbs hang down their own -y), its x axis along `side`
  const ax = new pc.Vec3(), ay = new pc.Vec3(), az = new pc.Vec3(), m4 = new pc.Mat4(), qa = new pc.Quat(), va = new pc.Vec3();
  const aim = (joint, a, b, side) => {
    ay.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (ay.length() < 1e-4) return; ay.normalize();
    ax.set(side[0], side[1], side[2]); ax.sub(va.copy(ay).mulScalar(ax.dot(ay)));
    if (ax.length() < 1e-3) { ax.set(0, 0, 1); ax.sub(va.copy(ay).mulScalar(ax.dot(ay))); }
    ax.normalize(); az.cross(ax, ay);
    m4.set([ax.x, ax.y, ax.z, 0, ay.x, ay.y, ay.z, 0, az.x, az.y, az.z, 0, 0, 0, 0, 1]); qa.setFromMat4(m4); joint.setRotation(qa);
  };
  return {
    root, joints, look,
    /* v110.64 follow a ragdoll (grove-ragdoll.mjs): P its points in the world, I their numbers by name */
    fromRagdoll(P, I) {
      const at = n => P[I[n]], hips = at('lHi').map((v, k) => v - at('rHi')[k]), sh = at('lSh').map((v, k) => v - at('rSh')[k]);
      joints.pelvis.setPosition((at('lHi')[0] + at('rHi')[0]) / 2, (at('lHi')[1] + at('rHi')[1]) / 2, (at('lHi')[2] + at('rHi')[2]) / 2);
      aim(joints.pelvis, at('chest'), at('pelvis'), hips); aim(joints.torso, at('neck'), at('chest'), sh); aim(joints.head, at('head'), at('neck'), sh);
      for (const k of ['L', 'R']) { const s = k === 'L' ? 'l' : 'r';
        aim(joints['upper' + k], at(s + 'Sh'), at(s + 'El'), sh); aim(joints['fore' + k], at(s + 'El'), at(s + 'Ha'), sh);
        aim(joints['thigh' + k], at(s + 'Hi'), at(s + 'Kn'), hips); aim(joints['shin' + k], at(s + 'Kn'), at(s + 'Ft'), hips);
        joints['foot' + k].setLocalEulerAngles(22, 0, 0); }
    },
    /* where every joint is now, and: ease from that into the normal poses (from this rig or another of the same kind) */
    snapshot() { return { p: joints.pelvis.getPosition().clone(), r: joints.pelvis.getRotation().clone(), local: Object.fromEntries(Object.entries(joints).map(([k, j]) => [k, j.getLocalRotation().clone()])) }; },
    blendFrom(from, time = .5) { st.from = from; st.fromT = 0; st.fromTime = time; },
    /* start a one-off movement ('rise', 'exit', 'enter'); null stops it */
    play(name) { st.act = name ? { name, t: 0 } : null; },
    get acting() { return st.act ? st.act.name : null; },
    /* phase: the stride (radians, advanced by the distance walked); speed m/s; opts.air: off the ground; opts.punch:
     * { t 0..1, side }; opts.dt: frame time (measured here when not given). Turning and falling are read from the root. */
    pose(phase, speed, opts = {}) {
      const now = performance.now() / 1000, gap = now - st.last, fresh = st.v === null || gap > .5; st.last = now;
      const dt = Math.min(.1, Math.max(.001, opts.dt ?? gap)), ease = k => fresh ? 1 : 1 - Math.exp(-k * dt);
      const y = root.getPosition().y, q = root.getLocalRotation(), yaw = 2 * Math.atan2(q.y, q.w);
      const jumped = fresh || Math.abs(y - st.y) > 1.5;                // placed somewhere new: no swoop or lean from it
      st.v = fresh ? speed : st.v + (speed - st.v) * ease(12);
      st.vy += ((jumped ? 0 : (y - st.y) / dt) - st.vy) * ease(14);
      st.turn += ((jumped ? 0 : Math.max(-4, Math.min(4, wrapPi(yaw - st.yaw) / dt))) - st.turn) * ease(7);
      st.y = y; st.yaw = yaw;
      const air = !!opts.air;
      if (st.wasAir && !air && !fresh) st.land = clamp01(Math.max(.25, -st.vy / 6));
      st.wasAir = air; st.land *= Math.exp(-7 * dt);
      st.air += (Number(air) - st.air) * ease(air ? 16 : 20);
      st.guard += (Number(!!opts.punch) - st.guard) * ease(opts.punch ? 26 : 9);

      const v = st.v, a = gait(phase, v), idle = 1 - clamp01(v / .7), t = now + beat;
      // standing: breathing, a slow shift of weight from leg to leg, and a look around
      const shift = Math.sin(t * .55) * idle, breath = Math.sin(t * 1.7);
      a.sway += shift * .9; a.tilt += shift * 2.2; a.lean += breath * .8 * idle;
      a.shinL += Math.max(0, -shift) * 9; a.thighL += Math.max(0, -shift) * 4.5; a.shinR += Math.max(0, shift) * 9; a.thighR += Math.max(0, shift) * 4.5;
      a.foreL -= (9 + breath) * idle; a.foreR -= (9 + breath) * idle;
      // landing: knees and hips take it, the arms drop forward
      a.thighL += 30 * st.land; a.thighR += 30 * st.land; a.shinL += 58 * st.land; a.shinR += 58 * st.land; a.lean += 14 * st.land;
      a.foreL -= 25 * st.land; a.foreR -= 25 * st.land;
      if (st.air > .001) {
        // going up: one knee drives; coming down: the legs reach for the ground and the arms rise for balance
        const up = gait(phase, v, { air: true }), down = { thighL: 16, thighR: 4, shinL: 24, shinR: 16, stepL: 14, stepR: 14, upperL: 22, upperR: 12, foreL: -38, foreR: -38, lean: 4, bob: 0, twist: 0, sway: 0, tilt: 0 };
        const fall = clamp01(.5 - st.vy / 4);
        for (const key of Object.keys(a)) a[key] += (up[key] + (down[key] - up[key]) * fall - a[key]) * st.air;
      }
      // a one-off movement takes over from the normal pose and fades back to it
      let pitch = 0, hipAt = null, hipW = 0;
      if (st.act) {
        const act = st.act, k = actionPose(act.name, act.t / ACTIONS[act.name].time);
        for (const key of KEYS) if (key !== 'pitch' && key !== 'hip') a[key] += (k[key] - a[key]) * k.w;
        for (const key of ['stepL', 'stepR', 'sway', 'tilt', 'twist', 'bob']) a[key] *= 1 - k.w;
        pitch = k.pitch * k.w; if (k.hip !== null) { hipAt = k.hip * hipY; hipW = k.w; }
        act.t += dt; if (act.t >= ACTIONS[act.name].time && act.name !== 'enter') st.act = null;
      }
      const armsOut = 5 + 34 * st.air * clamp01(.5 - st.vy / 4) + 10 * st.land, bank = Math.max(-11, Math.min(11, -st.turn * v * 1.1));
      let reach = 0, low = 0;                                          // low: how far the lowest knee or ankle is below the hips
      for (const k of ['L', 'R']) {
        const th = a['thigh' + k], kn = Math.max(0, a['shin' + k]), foot = a['step' + k], out = k === 'L' ? 1 : -1;
        joints['thigh' + k].setLocalEulerAngles(-th, 0, -a.tilt); joints['shin' + k].setLocalEulerAngles(kn, 0, 0);
        const level = Math.max(-35, Math.min(45, foot - (kn - th + pitch)));
        joints['foot' + k].setLocalEulerAngles(level, 0, 0);
        joints['upper' + k].setLocalEulerAngles(-a['upper' + k], 0, out * armsOut); joints['fore' + k].setLocalEulerAngles(a['fore' + k], 0, 0);
        const hipA = (pitch - th) * Math.PI / 180, kneeD = leg * Math.cos(hipA);
        low = Math.max(low, kneeD + .06 * size, kneeD + leg * Math.cos(hipA + kn * Math.PI / 180) + .055 * size);
        reach = Math.max(reach, legReach(th - pitch, kn, level + kn - th + pitch, leg, size));
      }
      const stand = reach + (hipY - reach) * st.air + a.bob;
      joints.pelvis.setLocalPosition(a.sway * .02 * size, hipAt === null ? stand : Math.max(low, stand + (hipAt - stand) * hipW), 0);
      joints.pelvis.setLocalEulerAngles(pitch, -a.twist * .5, a.tilt);
      let lean = a.lean, twist = a.twist, headTurn = 0;
      // a punch: the fists come up, the arm is drawn back, drives straight out (full reach halfway, when it lands) and
      // recovers; hips and shoulders turn into it and the other hand stays by the chin
      if (st.guard > .001) {
        const p = opts.punch || { t: 1, side: st.side || 'R' }, side = st.side = p.side, o = side === 'L' ? 'R' : 'L', sg = side === 'R' ? 1 : -1, u = clamp01(p.t);
        const smooth = x => { const k = clamp01(x); return k * k * (3 - 2 * k); };
        const back = u < .28 ? Math.sin(u / .28 * Math.PI) : 0, hit = u < .5 ? smooth((u - .2) / .28) : 1 - smooth((u - .56) / .44), g = st.guard;
        const mix = (from, to) => from + (to - from) * g;
        joints['upper' + side].setLocalEulerAngles(mix(-a['upper' + side], -(38 - 34 * back + 50 * hit)), 0, mix((side === 'L' ? 1 : -1) * armsOut, 0));
        joints['fore' + side].setLocalEulerAngles(mix(a['fore' + side], -(112 + 12 * back - 106 * hit)), 0, 0);
        joints['upper' + o].setLocalEulerAngles(mix(-a['upper' + o], -42), 0, mix((o === 'L' ? 1 : -1) * armsOut, o === 'L' ? 4 : -4));
        joints['fore' + o].setLocalEulerAngles(mix(a['fore' + o], -126), 0, 0);
        // + yaw turns the left side back: a right-hand punch brings the right shoulder (-x) forward
        const turn = sg * (30 * hit - 14 * back) * g;
        lean += (4 + 6 * hit) * g; twist += turn; headTurn -= turn;
      }
      joints.torso.setLocalEulerAngles(lean, twist, -a.tilt * .8 + bank);
      // the head stays level and looks ahead (into a turn, or about while standing)
      const glance = (Math.sin(t * .37) * 16 + Math.sin(t * .91) * 7) * idle * (1 - st.guard);
      joints.head.setLocalEulerAngles(-lean * .75 - pitch * .55 + Math.sin(t * .6) * 2 * idle, -twist * .6 + headTurn * .4 + glance + Math.max(-14, Math.min(14, st.turn * 7)), -bank * .7);
      if (st.from) {
        const u = clamp01(st.fromT / st.fromTime), k = 1 - u * u * (3 - 2 * u); st.fromT += dt;
        for (const key of Object.keys(joints)) if (key !== 'pelvis' && st.from.local[key]) joints[key].setLocalRotation(qa.slerp(joints[key].getLocalRotation(), st.from.local[key], k));
        va.lerp(joints.pelvis.getPosition(), st.from.p, k); qa.slerp(joints.pelvis.getRotation(), st.from.r, k);
        joints.pelvis.setPosition(va); joints.pelvis.setRotation(qa);
        if (u >= 1) st.from = null;
      }
    },
    setVisible(v) { root.enabled = v; }
  };
}

/* the same person as one mesh, mid-stride (a distant pedestrian: one draw). All the joints turn about parallel x axes,
 * so a limb's rotation is the sum of its own and its parents'. */
export function humanGeometry(Geometry, look) {
  const parts = humanParts(look), a = gait(1.2, 1.4), out = new Geometry();
  const own = { thighL: -a.thighL, thighR: -a.thighR, shinL: a.shinL, shinR: a.shinR, upperL: -a.upperL, upperR: -a.upperR, foreL: a.foreL, foreR: a.foreR,
    footL: a.stepL - (a.shinL - a.thighL), footR: a.stepR - (a.shinR - a.thighR) };
  const rot = (deg, v) => { const t = deg * Math.PI / 180, c = Math.cos(t), sn = Math.sin(t); return [v[0], v[1] * c - v[2] * sn, v[1] * sn + v[2] * c]; };
  const W = {};
  for (const p of parts) {
    const par = p.parent ? W[p.parent] : { o: [0, 0, 0], ang: 0 }, at = rot(par.ang, p.at), w = W[p.key] = { o: [par.o[0] + at[0], par.o[1] + at[1], par.o[2] + at[2]], ang: par.ang + (own[p.key] || 0) };
    const g = new Geometry(); p.build(g); const o = out.positions.length / 3;
    for (let i = 0; i < g.positions.length; i += 3) { const v = rot(w.ang, [g.positions[i], g.positions[i + 1], g.positions[i + 2]]); out.positions.push(v[0] + w.o[0], v[1] + w.o[1], v[2] + w.o[2]); }
    for (let i = 0; i < g.normals.length; i += 3) { const n = rot(w.ang, [g.normals[i], g.normals[i + 1], g.normals[i + 2]]); out.normals.push(n[0], n[1], n[2]); }
    for (const c of g.colors) out.colors.push(c);
    for (const i of g.indices) out.indices.push(i + o);
  }
  let low = Infinity; for (let i = 1; i < out.positions.length; i += 3) low = Math.min(low, out.positions[i]);
  for (let i = 1; i < out.positions.length; i += 3) out.positions[i] -= low;   // the lower foot on the ground
  return out;
}
/* the ragdoll's outfit [shirt, legs, skin, hair] from a look */
export const outfitOf = L => [L.top, L.bottomKind === 'shorts' || L.bottomKind === 'skirt' ? L.skin : L.bottom, L.skin, L.hair];
