/* v110.67: the rooms you walk into (original designs): CocoWalk's shop, the raw bar, the bank and the city hall lobby.
 * grove-phase2.mjs makes the room itself (floor, walls, ceiling, lights, the way out) and owns what is solid. This file
 * adds the finishes and furniture. The counters and every solid area are where they always were.
 *
 * furnish(name, room): room = { g, glow, glass, at, solid, round, IW, ID, IH, T }
 *   g lit geometry, glow self-lit, glass see-through; at(x, z) room -> world; x to the side, z towards the way out
 *   solid(x, z, w, d) / round(x, z, r) mark what you cannot walk through (they draw nothing) */
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0')).join(''); };

export function furnish(name, room) {
  const { g, glow, glass, at, solid, round, IW, ID, IH, T } = room;
  const box = (x, y, z, w, h, d, c, top = c, q = g) => { const [X, Z] = at(x, z); q.box(X, y, Z, w, h, d, c, top); };
  const rod = (a, b, r, c, n = 8, q = g) => { const [ax, az] = at(a[0], a[2]), [bx, bz] = at(b[0], b[2]); q.beam([ax, a[1], az], [bx, b[1], bz], r, c, n); };
  const ball = (x, y, z, rx, ry, rz, c, q = g, n = 10) => { const [X, Z] = at(x, z); q.ellipsoid(X, y, Z, rx, ry, rz, c, n, Math.max(4, n >> 1), true); };
  const flat = (x0, z0, x1, z1, y, c) => { const p = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([x, z]) => { const [X, Z] = at(x, z); return [X, y, Z]; }); g.polygon(p, c, Array(4).fill([0, 1, 0])); };
  const back = -ID, front = ID;

  // ---- finishes every room has: skirting, a cornice, recessed ceiling panels, and a framed way out with a mat
  for (const z of [back + .03, front - .03]) { box(0, 0, z, 2 * IW, .14, .06, shade(T.wall, .72)); box(0, IH - .16, z, 2 * IW, .16, .09, shade(T.ceil, .94)); }
  for (const x of [-IW + .03, IW - .03]) { box(x, 0, 0, .06, .14, 2 * ID, shade(T.wall2, .72)); box(x, IH - .16, 0, .09, .16, 2 * ID, shade(T.ceil, .94)); }
  for (const x of [-.92, .92]) box(x, 0, front - .07, .16, 2.4, .12, shade(T.wall2, .55));
  box(0, 2.28, front - .07, 2.0, .16, .12, shade(T.wall2, .55)); flat(-.85, front - 1.5, .85, front - .25, .012, '#3a3f45'); flat(-.78, front - 1.43, .78, front - .32, .016, '#4b525a');
  const plant = (x, z, s = 1) => {
    rod([x, 0, z], [x, .38 * s, z], .19 * s, '#b96f4a', 12); rod([x, .34 * s, z], [x, .4 * s, z], .21 * s, '#a45f3d', 12); rod([x, .38 * s, z], [x, .8 * s, z], .02, '#5d4a35', 5);
    for (let k = 0; k < 9; k++) { const a = k * 2.4, t = .5 + (k % 3) * .22; rod([x, (.55 + k * .035) * s, z], [x + Math.cos(a) * .22 * s, (.85 + t * .5) * s, z + Math.sin(a) * .22 * s], .009, '#3f7a45', 4);
      ball(x + Math.cos(a) * .34 * s, (.92 + t * .48) * s, z + Math.sin(a) * .34 * s, .17 * s, .035 * s, .1 * s, ['#3f8a4c', '#4d9a55', '#35783f'][k % 3], g, 8); }
    round(x, z, .26 * s);
  };
  const picture = (x, y, z, w, h, c, side = 0) => {       // side 0: on the back wall; -1 or 1: on a side wall
    if (!side) { box(x, y, z, w, h, .04, '#2a2622'); box(x, y + .05, z + .022, w - .1, h - .1, .02, c); box(x, y + h * .18, z + .035, w * .5, h * .22, .01, shade(c, 1.3)); }
    else { box(x, y, z, .04, h, w, '#2a2622'); box(x - side * .022, y + .05, z, .02, h - .1, w - .1, c); box(x - side * .035, y + h * .18, z, .01, h * .22, w * .5, shade(c, 1.3)); }
  };
  const pendant = (x, z, y, c, r = .17) => { rod([x, IH, z], [x, y + .16, z], .008, '#1d2024', 5); rod([x, y + .02, z], [x, y + .17, z], r * .62, c, 12); rod([x, y, z], [x, y + .03, z], r, c, 14); ball(x, y + .015, z, r * .55, .05, r * .55, '#fff0c4', glow, 10); };
  const screen = (x, y, z) => { box(x, y, z, .16, .02, .12, '#1b1f24'); rod([x, y, z], [x, y + .14, z], .012, '#1b1f24', 6); box(x, y + .12, z, .46, .28, .025, '#14171b'); box(x, y + .135, z - .016, .42, .25, .008, '#79c7ff', '#79c7ff', glow); };

  if (name === 'CocoWalk') {
    // large pale tiles with a warm border
    for (let i = -8; i < 9; i += 2) for (let k = -6; k < 7; k += 2) flat(i - .98, k - .98, i + .98, Math.min(ID, k + .98), .006, (i + k) / 2 % 2 ? '#e4dfd5' : '#dad4c8');
    const cloth = ['#e85d75', '#3fa7a0', '#f0b84c', '#7a5cc4', '#f2f2ee', '#2f6fd0'];
    for (const s of [-1, 1]) for (let k = -2; k <= 2; k++) {
      // open shelving in place of the old blocks: uprights, boards, folded clothes, shoes and boxes
      const x = s * (IW - .5), z = k * 2.4; solid(x, z, .8, 2);
      for (const e of [-.98, 0, .98]) box(x, 0, z + e, .78, 2.2, .04, '#c9b08a'); box(s * (IW - .12), 0, z, .03, 2.2, 2, '#b39a74');
      for (let r = 0; r < 5; r++) { const y = .12 + r * .48; box(x, y, z, .76, .035, 1.96, '#d8c19c');
        for (const e of [-.5, .5]) for (let q = -1; q <= 1; q++) { const c = cloth[Math.abs(k * 3 + r * 2 + q + (e > 0 ? 1 : 0)) % 6];
          if (r === 0) box(x - s * .05, y + .035, z + e + q * .28, .34, .17, .23, shade(c, .85), shade(c, 1.05));
          else if ((r + k + 4) % 3 === 0) for (const t of [-.055, .055]) { box(x - s * .1, y + .035, z + e + q * .28 + t, .27, .045, .085, '#f4f4f0'); box(x - s * .02, y + .075, z + e + q * .28 + t, .13, .05, .08, c); }
          else for (let f = 0; f < 4; f++) box(x - s * (.05 + (f % 2) * .01), y + .035 + f * .042, z + e + q * .28, .36, .038, .23, f % 2 ? shade(c, .9) : c); } }
    }
    for (const [x, z] of [[-3, 0], [3, 0], [0, 2.5]]) {
      // clothes rails: a round-topped frame, hangers and shaped shirts
      solid(x, z, 2, .6); rod([x - .85, 1.5, z], [x + .85, 1.5, z], .018, '#b8bec4'); for (const e of [-.85, .85]) { rod([x + e, .05, z], [x + e, 1.5, z], .018, '#b8bec4'); rod([x + e, .05, z - .26], [x + e, .05, z + .26], .02, '#8c9299'); }
      for (let i = 0; i < 9; i++) { const px = x - .72 + i * .18, c = cloth[(i * 2 + Math.abs(z)) % 6 | 0];
        rod([px, 1.5, z], [px, 1.42, z], .005, '#9aa0a5', 4); rod([px, 1.42, z], [px, 1.35, z - .2], .008, '#8a6a48', 4); rod([px, 1.42, z], [px, 1.35, z + .2], .008, '#8a6a48', 4);
        box(px, .72, z, .05, .64, .36, c, shade(c, 1.1)); for (const e of [-1, 1]) box(px, 1.02, z + e * .225, .045, .32, .1, shade(c, .93)); }
    }
    // the till: a panelled counter with a screen, card reader and bags
    solid(0, back + 1.3, 3.2, .9); box(0, 0, back + 1.3, 3.2, 1.0, .9, '#2b2f36'); for (let i = -7; i <= 7; i++) box(i * .21, .06, back + 1.76, .13, .88, .03, '#c9b08a'); box(0, 1.0, back + 1.3, 3.36, .05, 1.02, '#f1ede4');
    screen(-.7, 1.05, back + 1.25); box(.25, 1.05, back + 1.5, .1, .04, .17, '#22262b'); for (let i = 0; i < 3; i++) { box(1.0 + i * .2, 1.05, back + 1.3, .15, .26 - i * .04, .1, cloth[i]); rod([.96 + i * .2, 1.31 - i * .04, back + 1.3], [1.04 + i * .2, 1.31 - i * .04, back + 1.3], .006, '#f2f2ee', 4); }
    box(0, 2.6, back + .05, 4, .6, .06, '#ffd374', '#ffd374', glow); box(0, 2.52, back + .03, 4.3, .76, .04, '#22262b');
    for (const x of [-5.2, 5.2]) picture(x, 1.2, back + .05, 1.5, 1.1, x < 0 ? '#3fa7a0' : '#e85d75');
    for (const x of [-3, 0, 3]) pendant(x, x ? 0 : 2.5, 2.45, '#2b2f36'); plant(-2.2, back + .7); plant(2.2, back + .7); plant(-2.1, front - .6, 1.15); plant(2.1, front - .6, 1.15);
  } else if (name === "Monty's Raw Bar") {
    // planks, in staggered lengths
    for (let i = 0; i < 45; i++) { const x = -IW + i * .4; for (let k = -1; k < 4; k++) { const z = back + k * 4 + (i * 1.7) % 4, a = Math.max(back, z), b = Math.min(front, z + 3.97); if (b > a) flat(x, a, x + .385, b, .006, ['#86633f', '#7c5a3a', '#92704a', '#74532f'][(i * 3 + k + 4) % 4]); } }
    // tongue-and-groove boards round the lower walls
    for (let x = -IW + .2; x < IW; x += .4) { box(x, .14, back + .05, .37, .95, .03, '#e9e4d6'); if (Math.abs(x) > 1.1) box(x, .14, front - .05, .37, .95, .03, '#e9e4d6'); }
    for (const s of [-1, 1]) for (let z = back + .2; z < front; z += .4) box(s * (IW - .05), .14, z, .03, .95, .37, '#e9e4d6');
    // the bar: a panelled front, a thick wooden top, a foot rail, taps and glasses
    solid(0, back + 1.2, 12, .9); box(0, 0, back + 1.2, 12, 1.04, .8, '#4c3020'); for (let i = -9; i <= 9; i++) box(i * .63, .14, back + 1.62, .5, .78, .03, '#6b472e', '#7a5436');
    box(0, 1.04, back + 1.22, 12.2, .07, 1.0, '#a9793f', '#c9985a'); rod([-5.9, .2, back + 1.82], [5.9, .2, back + 1.82], .025, '#c9a04a'); for (let i = -5; i <= 5; i++) rod([i * 1.15, .2, back + 1.82], [i * 1.15, .2, back + 1.62], .012, '#c9a04a', 6);
    for (const x of [-3.4, 3.4]) { box(x, 1.11, back + 1.15, .7, .03, .22, '#8d969c'); for (let i = -1; i <= 1; i++) { rod([x + i * .2, 1.12, back + 1.1], [x + i * .2, 1.42, back + 1.1], .022, '#c9d0d5'); rod([x + i * .2, 1.4, back + 1.1], [x + i * .2, 1.37, back + 1.24], .012, '#c9d0d5', 6); rod([x + i * .2, 1.42, back + 1.1], [x + i * .2, 1.6, back + 1.1], .02, ['#b8323c', '#f0b84c', '#2d6f8f'][i + 1]); } }
    for (let i = -8; i <= 8; i += 2) { const x = i * .62 + .3; rod([x, 1.11, back + 1.45], [x, 1.25, back + 1.45], .032, '#d7eef5', 10, glass); rod([x, 1.115, back + 1.45], [x, 1.21, back + 1.45], .027, i % 4 ? '#e0a53a' : '#e8604a', 10); }
    // back bar: shelves of bottles, lit from behind
    for (let r = 0; r < 3; r++) { const y = 1.25 + r * .42; box(0, y, back + .2, 8, .04, .3, '#5a3b26'); box(0, y + .04, back + .06, 7.9, .36, .015, '#c88a4a', '#c88a4a', glow);
      for (let i = 0; i < 34; i++) { const x = -3.85 + i * .233, h = .17 + ((i * 7 + r * 3) % 5) * .018, c = ['#2f6b4a', '#8a4a2a', '#d9c27a', '#4a2f6b', '#a83a3a', '#cfe3ea'][(i * 5 + r) % 6]; rod([x, y + .04, back + .2], [x, y + .04 + h, back + .2], .034, c, 7); rod([x, y + .04 + h, back + .2], [x, y + .12 + h, back + .2], .012, shade(c, .8), 5); } }
    for (const x of [-4.1, 4.1]) box(x, 1.05, back + .2, .14, 1.5, .34, '#4c3020');
    for (let i = -5; i <= 5; i++) {
      const x = i * 1.05, z = back + 2.1; round(x, z, .22); rod([x, .01, z], [x, .04, z], .2, '#33373c', 12); rod([x, .03, z], [x, .72, z], .028, '#9aa1a7'); rod([x - .13, .28, z], [x + .13, .28, z], .012, '#9aa1a7', 5); rod([x, .28, z - .13], [x, .28, z + .13], .012, '#9aa1a7', 5);
      rod([x, .72, z], [x, .8, z], .18, '#b8323c', 14); rod([x, .715, z], [x, .73, z], .187, '#c9d0d5', 14);
    }
    for (const s of [-1, 1]) for (const z of [-1, 2.5]) {
      // booths: buttoned seats, a pedestal table, plates and a lamp
      const x = s * (IW - .9); solid(x, z, 1.4, 2.2);
      box(s * (IW - .36), 0, z, .3, .42, 2.2, '#3b2a1e'); box(s * (IW - .40), .42, z, .42, .12, 2.14, '#b8323c', '#cc414c'); box(s * (IW - .24), .5, z, .14, .72, 2.14, '#a62b36');
      for (let k = -3; k <= 3; k++) { box(s * (IW - .315), .56, z + k * .3, .03, .6, .012, '#7f1f29'); ball(s * (IW - .32), .86, z + k * .3 + .15, .012, .018, .018, '#7f1f29', g, 6); }
      rod([s * (IW - 1.15), 0, z], [s * (IW - 1.15), .04, z], .26, '#33373c', 12); rod([s * (IW - 1.15), .03, z], [s * (IW - 1.15), .72, z], .045, '#33373c'); box(s * (IW - 1.15), .72, z, .84, .045, 1.7, '#8d6238', '#b98850');
      for (const e of [-.45, .45]) { rod([s * (IW - 1.15), .766, z + e], [s * (IW - 1.15), .778, z + e], .14, '#f4f1e8', 16); for (let q = 0; q < 5; q++) ball(s * (IW - 1.15) + Math.cos(q * 1.26) * .075, .788, z + e + Math.sin(q * 1.26) * .075, .036, .012, .024, q % 2 ? '#dcd6ca' : '#c6cfd2', g, 7); ball(s * (IW - 1.15), .79, z + e, .025, .012, .025, '#f2d24a', g, 7); }
      pendant(s * (IW - 1.15), z, 1.75, '#c98f3a', .2);
    }
    // neon: a fish and a wave; nets with floats; a life ring
    const neon = (pts, c) => { for (let i = 0; i + 1 < pts.length; i++) rod([pts[i][0], pts[i][1], back + .14], [pts[i + 1][0], pts[i + 1][1], back + .14], .018, c, 6, glow); };
    neon(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * Math.PI * 2; return [-6.2 + Math.cos(a) * .62, 2.35 + Math.sin(a) * .28]; }), '#5ff0d2'); neon([[-5.6, 2.35], [-5.25, 2.6], [-5.25, 2.1], [-5.6, 2.35]], '#5ff0d2'); neon([[-6.5, 2.42], [-6.46, 2.46], [-6.42, 2.42]], '#ffffff');
    for (let r = 0; r < 2; r++) neon(Array.from({ length: 25 }, (_, i) => [5.2 + i * .085, 2.3 + r * .22 + Math.sin(i * .78) * .07]), r ? '#ff8a5c' : '#ffc45c');
    for (const s of [-1, 1]) { for (let i = 0; i <= 10; i++) { const z = -5 + i, y = 2.85 - .35 * Math.sin(i / 10 * Math.PI); rod([s * (IW - .06), 3.1, z], [s * (IW - .06), y - .35, z + .5], .006, '#d9c9a0', 4); rod([s * (IW - .06), 3.1, z + .5], [s * (IW - .06), y - .35, z], .006, '#d9c9a0', 4); if (i % 3 === 0) ball(s * (IW - .12), y - .33, z + .25, .08, .08, .08, i % 2 ? '#e8604a' : '#f0b84c', g, 8); } }
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, b = (i + 1) / 20 * Math.PI * 2; rod([3.2 + Math.cos(a) * .36, 1.95 + Math.sin(a) * .36, front - .1], [3.2 + Math.cos(b) * .36, 1.95 + Math.sin(b) * .36, front - .1], .07, i % 5 === 0 ? '#f4f1e8' : '#e8604a', 8); }
    for (const x of [-4, 0, 4]) pendant(x, back + 1.5, 2.1, '#2d6f8f', .2);
  } else if (name === 'Bayline Bank') {
    for (let i = -8; i < 9; i += 2) for (let k = -6; k < 7; k += 2) { flat(i - .99, k - .99, i + .99, Math.min(ID, k + .99), .006, (i + k) / 2 % 2 ? '#cddbd9' : '#bccdca'); }
    flat(-1.3, back + 3.1, 1.3, front - 1.7, .012, '#2f5f5e'); flat(-1.18, back + 3.22, 1.18, front - 1.82, .016, '#3a7472');
    // the counter: stone top, fluted front, glass with a gap at each of three windows
    solid(0, back + 2, 9.2, .9); box(0, 0, back + 2, 9.2, 1.12, .82, '#2f4b4c'); for (let i = -21; i <= 21; i++) box(i * .213, .1, back + 2.43, .12, .96, .04, '#416566'); box(0, 1.12, back + 2, 9.4, .06, 1.0, '#cfe9e2', '#e3f4ef');
    for (const x of [-3, 0, 3]) { for (const e of [-1.45, 1.45]) box(x + e, 1.18, back + 2.1, .06, 1.1, .06, '#9fb0b0'); for (const e of [-.88, .88]) box(x + e, 1.18, back + 2.1, 1.08, 1.05, .02, '#bfe6ea', '#bfe6ea', glass); box(x, 1.62, back + 2.1, .7, .61, .02, '#bfe6ea', '#bfe6ea', glass);
      box(x, 2.24, back + 2.1, 2.96, .1, .08, '#9fb0b0'); box(x, 2.36, back + 2.12, .5, .2, .03, '#8dffe0', '#8dffe0', glow); screen(x + .85, 1.18, back + 1.85); box(x, 1.18, back + 2.25, .34, .015, .22, '#22303a'); }
    // desks and chairs behind it, a round safe door on the back wall
    for (const x of [-3, 0, 3]) { solid(x, back + .7, .85, .6); rod([x, .02, back + .7], [x, .4, back + .7], .03, '#2b3136'); for (let k = 0; k < 5; k++) rod([x, .06, back + .7], [x + Math.cos(k * 1.257) * .25, .04, back + .7 + Math.sin(k * 1.257) * .25], .016, '#2b3136', 5); box(x, .42, back + .7, .46, .09, .44, '#34494b', '#426063'); box(x, .56, back + .5, .42, .52, .07, '#34494b'); }
    const dial = (r, z, c, n = 28, q = g) => rod([6.6, 1.35, z], [6.6, 1.35, z + .05], r, c, n, q);
    dial(1.12, back + .02, '#5f7376'); dial(.98, back + .07, '#8ea2a5'); dial(.9, back + .12, '#a9bbbd'); dial(.2, back + .17, '#6b7f82', 16);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; rod([6.6 + Math.cos(a) * .8, 1.35 + Math.sin(a) * .8, back + .16], [6.6 + Math.cos(a) * .8, 1.35 + Math.sin(a) * .8, back + .22], .045, '#dbe7e8', 8); }
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + .3; rod([6.6, 1.35, back + .25], [6.6 + Math.cos(a) * .42, 1.35 + Math.sin(a) * .42, back + .25], .022, '#dbe7e8'); ball(6.6 + Math.cos(a) * .42, 1.35 + Math.sin(a) * .42, back + .25, .04, .04, .04, '#2f4b4c', g, 8); }
    // a waiting bench, a low table, rope barriers, a writing desk and a clock
    solid(-IW + 1, 3, .7, 2.8); box(-IW + .95, .16, 3, .6, .12, 2.76, '#2b3136'); for (let k = -1; k <= 1; k++) { box(-IW + .98, .28, 3 + k * .92, .64, .17, .88, '#4f7a7a', '#5d8c8b'); box(-IW + .62, .42, 3 + k * .92, .16, .5, .88, '#466e6e'); } for (const z of [1.75, 4.25]) for (const x of [.72, 1.2]) rod([-IW + x, 0, z], [-IW + x, .18, z], .02, '#9fb0b0');
    for (const s of [-1, 1]) for (const z of [-2.6, -.4, 1.8]) { const x = s * 1.7; round(x, z, .16); rod([x, 0, z], [x, .025, z], .16, '#c9a04a', 14); rod([x, .02, z], [x, .95, z], .022, '#d8b25a'); ball(x, .98, z, .04, .04, .04, '#d8b25a', g, 8); if (z < 1) for (let k = 0; k < 6; k++) { const a = k / 6, b = (k + 1) / 6, y = t => .86 - .22 * Math.sin(t * Math.PI); rod([x, y(a), z + a * 2.2], [x, y(b), z + b * 2.2], .018, '#8f2f3a', 7); } }
    rod([IW - 1.4, .98, 3], [IW - 1.4, 1.02, 3], .5, '#cfe9e2', 20); rod([IW - 1.4, 0, 3], [IW - 1.4, .98, 3], .07, '#2f4b4c', 10); rod([IW - 1.4, 0, 3], [IW - 1.4, .04, 3], .32, '#2f4b4c', 16); round(IW - 1.4, 3, .5); for (let k = 0; k < 3; k++) { const a = k * 2.1; box(IW - 1.4 + Math.cos(a) * .25, 1.02, 3 + Math.sin(a) * .25, .16, .008, .22, '#f7f7f2'); }
    rod([-6.6, 2.1, back + .03], [-6.6, 2.1, back + .08], .42, '#2f4b4c', 28); rod([-6.6, 2.1, back + .08], [-6.6, 2.1, back + .1], .37, '#f4f8f6', 28); rod([-6.6, 2.1, back + .12], [-6.6, 2.33, back + .12], .012, '#22303a', 5); rod([-6.6, 2.1, back + .12], [-6.42, 2.02, back + .12], .014, '#22303a', 5);
    box(0, 2.75, back + .08, 3.2, .36, .08, '#8dffe0', '#8dffe0', glow); box(0, 2.67, back + .04, 3.5, .52, .05, '#22393a');
    picture(-IW + .05, 1.35, -2, 1.6, 1.0, '#5d8c8b', -1); picture(IW - .05, 1.35, -2, 1.6, 1.0, '#c9a04a', 1); plant(-IW + .8, back + .8, 1.3); plant(-IW + .8, front - .8, 1.2); plant(IW - .8, front - .8, 1.2);
    for (const x of [-5, 0, 5]) { box(x, IH - .1, 1, 2.2, .04, .7, '#f4fffb', '#f4fffb', glow); box(x, IH - .07, 1, 2.34, .05, .84, '#b8c8c6'); }
  } else {
    // the lobby: a chequered floor with a round inlay, fluted columns, a coffered ceiling and wall panels
    for (let i = -9; i < 9; i++) for (let k = -7; k < 7; k++) flat(i + .01, k + .01, i + .99, k + .99, .006, (i + k) & 1 ? '#f1ece1' : '#c9bfae');
    { const [X, Z] = at(0, .8), N = 40, ring = (r0, r1, y, c) => { for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, b = (i + 1) / N * Math.PI * 2, p = (r, t) => [X + Math.cos(t) * r, y, Z + Math.sin(t) * r]; g.polygon([p(r0, b), p(r1, b), p(r1, a), p(r0, a)], typeof c === 'function' ? c(i) : c, Array(4).fill([0, 1, 0])); } };
      ring(.02, 1.75, .011, '#efe9dc'); ring(1.5, 1.72, .014, '#2c4a7a'); ring(.75, 1.42, .014, i => i % 5 < 2 ? '#c9a96e' : '#efe9dc'); ring(.02, .62, .014, '#2c4a7a'); ring(.02, .3, .017, '#f2c230'); }
    for (const [x, z] of [[-5, -3], [5, -3], [-5, 3], [5, 3]]) {
      round(x, z, .5); box(x, 0, z, .98, .16, .98, '#d0c8b9'); box(x, .16, z, .86, .1, .86, '#e3dccd'); rod([x, .26, z], [x, .34, z], .4, '#f0eadd', 20); rod([x, .34, z], [x, IH - .42, z], .3, '#f4f0e6', 20);
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; rod([x + Math.cos(a) * .3, .36, z + Math.sin(a) * .3], [x + Math.cos(a) * .285, IH - .44, z + Math.sin(a) * .285], .024, '#e6dfd0', 5); }
      rod([x, IH - .44, z], [x, IH - .36, z], .38, '#e3dccd', 20); rod([x, IH - .36, z], [x, IH - .26, z], .44, '#f0eadd', 20); box(x, IH - .26, z, 1.0, .12, 1.0, '#e3dccd');
      for (const a of [0, 1, 2, 3]) ball(x + Math.cos(a * Math.PI / 2 + .785) * .42, IH - .31, z + Math.sin(a * Math.PI / 2 + .785) * .42, .07, .07, .07, '#c9a96e', g, 8);
    }
    for (let x = -7.5; x <= 7.6; x += 2.5) box(x, IH - .2, 0, .22, .2, 2 * ID, '#e3dac8'); for (let z = -5; z <= 5.1; z += 2.5) box(0, IH - .18, z, 2 * IW, .18, .22, '#e3dac8');
    for (const s of [-1, 1]) for (const z of [-5.2, 0, 5.2]) { box(s * (IW - .04), .5, z, .04, 2.1, 1.9, '#d9cfbb'); box(s * (IW - .07), .62, z, .03, 1.86, 1.66, '#efe7d6'); }
    for (const x of [-6.6, 6.6]) { box(x, .5, back + .04, 2.2, 2.1, .04, '#d9cfbb'); picture(x, 1.05, back + .07, 1.4, 1.1, x < 0 ? '#3b6f8f' : '#8f6a3b'); }
    // the reception desk: panelled wood with a stone top, a screen, a bell and papers
    solid(0, back + 2, 4.5, 1.1); box(0, 0, back + 2, 4.4, .98, 1.0, '#5e4029'); for (let i = -3; i <= 3; i++) { box(i * .61, .12, back + 2.52, .5, .74, .03, '#7c5a3c'); box(i * .61, .2, back + 2.54, .38, .58, .02, '#8d6a48'); } box(0, .98, back + 2, 4.6, .07, 1.16, '#2e2723', '#4a403a');
    screen(-1.2, 1.05, back + 2); ball(.35, 1.08, back + 2.2, .06, .045, .06, '#d8b25a', g, 12); ball(.35, 1.125, back + 2.2, .012, .012, .012, '#8a6a2a', g, 6); for (let i = 0; i < 4; i++) box(1.2 + i * .012, 1.05 + i * .006, back + 2.1, .22, .006, .3, i % 2 ? '#f7f5ee' : '#ece8dc');
    rod([1.8, 1.05, back + 2], [1.8, 1.4, back + 2], .012, '#c9a96e'); rod([1.8, 1.36, back + 2], [1.8, 1.5, back + 2], .13, '#3f7a5a', 14); ball(1.8, 1.36, back + 2, .06, .03, .06, '#ffe9b0', glow, 8);
    // a round seal between two hanging flags
    rod([0, 2.05, back + .03], [0, 2.05, back + .08], .62, '#c9a96e', 32); rod([0, 2.05, back + .08], [0, 2.05, back + .1], .54, '#2c4a7a', 32); rod([0, 2.05, back + .1], [0, 2.05, back + .12], .34, '#f4efe4', 28);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; rod([Math.cos(a) * .12, 2.05 + Math.sin(a) * .12, back + .14], [Math.cos(a) * .3, 2.05 + Math.sin(a) * .3, back + .14], .016, '#f2a030', 5); } ball(0, 2.05, back + .13, .11, .11, .02, '#f2c230', g, 14);
    for (const [x, a, b] of [[-1.6, '#2c4a7a', '#3d639f'], [1.6, '#e0ad22', '#f2c230']]) {
      round(x, back + .6, .2); rod([x, 0, back + .6], [x, .06, back + .6], .2, '#8a6a2a', 16); rod([x, .05, back + .6], [x, 2.6, back + .6], .022, '#c9a96e'); ball(x, 2.64, back + .6, .05, .05, .05, '#d8b25a', g, 8);
      for (let k = 0; k < 7; k++) { const s = Math.sign(x), px = x + s * (.05 + k * .075), h = 1.35 - k * .1; box(px, 2.42 - h + (k % 2) * .02, back + .6 + (k % 2 ? .03 : -.03), .085, h, .05, k % 2 ? a : b); }
    }
    for (const s of [-1, 1]) {
      const x = s * (IW - .6); solid(x, 0, .55, 3); for (let k = -2; k <= 2; k++) box(x + k * .1, .43, 0, .08, .035, 3, '#8d6a48', '#a07d57'); for (const z of [-1.3, 0, 1.3]) { box(x, 0, z, .46, .43, .09, '#4a3322'); box(x + s * .25, .4, z, .05, .5, .09, '#4a3322'); } for (let k = 0; k < 3; k++) box(x + s * .25, .56 + k * .13, 0, .035, .09, 3, '#8d6a48');
    }
    // two chandeliers, a runner to the desk, and plants
    for (const z of [-1.4, 3]) { rod([0, IH, z], [0, IH - .42, z], .014, '#c9a96e', 6); ball(0, IH - .46, z, .09, .07, .09, '#c9a96e', g, 10); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, x = Math.cos(a) * .55, q = z + Math.sin(a) * .55; rod([0, IH - .48, z], [x, IH - .52, q], .012, '#c9a96e', 5); rod([x, IH - .52, q], [x, IH - .42, q], .022, '#f4efe4', 7); ball(x, IH - .38, q, .03, .05, .03, '#fff0c4', glow, 7); } }
    flat(-.8, 2.7, .8, front - 1.6, .012, '#7a2634'); flat(-.7, 2.8, .7, front - 1.7, .016, '#93303f'); flat(-.8, back + 2.8, .8, -1.1, .012, '#7a2634'); flat(-.7, back + 2.9, .7, -1.2, .016, '#93303f');
    box(0, 2.95, back + .05, 5, .22, .06, '#ffd374', '#ffd374', glow);
    plant(-3, back + .8, 1.3); plant(3, back + .8, 1.3); plant(-2.2, front - .7, 1.2); plant(2.2, front - .7, 1.2);
  }
}

/* v110.67: the residents' garage (the page draws its floor, walls, columns, bays, ramp and turntable). Only the workshop
 * along the back wall is solid (GARAGE_BENCH, checked by the page); the rest is overhead, on the walls or round the columns. */
export const GARAGE_BENCH = { half: 5.9, depth: .95 };
export function furnishGarage({ g, glow, paint, GX, GZ, R, H }) {
  const box = (x, y, z, w, h, d, c, top = c, q = g) => q.box(GX + x, y, GZ + z, w, h, d, c, top);
  const rod = (a, b, r, c, n = 8, q = g) => q.beam([GX + a[0], a[1], GZ + a[2]], [GX + b[0], b[1], GZ + b[2]], r, c, n);
  const ball = (x, y, z, rx, ry, rz, c, q = g, n = 8) => q.ellipsoid(GX + x, y, GZ + z, rx, ry, rz, c, n, 4, true);
  const back = -R;
  // overhead: sprinkler pipes with heads, a cable tray and air ducts
  for (const x of [-10, 10]) {
    rod([x, H - .34, -R + .3], [x, H - .34, R - .3], .045, '#b5363a', 10);
    for (let z = -12; z <= 12; z += 4) { rod([x, H - .34, z], [x, H - .52, z], .016, '#b5363a', 6); ball(x, H - .54, z, .045, .02, .045, '#c9ced2'); rod([x, H, z + 1], [x, H - .3, z + 1], .008, '#8c9299', 4); }
  }
  for (const x of [-5.6, -5.2]) rod([x, H - .4, -R + .3], [x, H - .4, R - .3], .014, '#8c9299', 5);
  for (let z = -R + .6; z < R - .4; z += .5) rod([-5.6, H - .4, z], [-5.2, H - .4, z], .01, '#8c9299', 4);
  ['#22262b', '#2f5f8f', '#22262b', '#b8732c'].forEach((c, k) => rod([-5.52 + k * .08, H - .37, -R + .3], [-5.52 + k * .08, H - .37, R - .3], .022, c, 6));
  for (let z = -R + 1; z < R - 1.5; z += 2) {
    box(5.6, H - .62, z + .97, .72, .4, 1.9, '#a9b1b6', '#bcc4c9'); box(5.6, H - .64, z, .8, .44, .06, '#8c959b');
    if ((z + R) % 4 < 2) box(5.6, H - .65, z + 1, .46, .03, .46, '#5d656b');
  }
  // fittings round the light strips, so they read as lamps
  for (const x of [-12, -4, 4, 12]) for (const e of [-.14, .14]) box(x + e, H - .1, 0, .05, .1, 2 * R - 3, '#d5d9dc');
  // columns: a painted band and a cap; the middle two carry a fire extinguisher
  for (const cx of [-8, 8]) for (const cz of [-8, 0, 8]) {
    rod([cx, 1.5, cz], [cx, 1.95, cz], .33, '#2f6f8f', 18); rod([cx, 1.47, cz], [cx, 1.5, cz], .336, '#f2f2ee', 18); rod([cx, 1.95, cz], [cx, 1.98, cz], .336, '#f2f2ee', 18); rod([cx, H - .75, cz], [cx, H - .55, cz], .4, '#b3b5b1', 16);
    if (cz) continue;
    const s = Math.sign(cx), x = cx + s * .4;          // on the side away from your bay
    rod([x, .62, cz], [x, 1.06, cz], .075, '#c9302c', 12); ball(x, 1.07, cz, .07, .05, .07, '#c9302c'); rod([x, 1.1, cz], [x, 1.17, cz], .025, '#22262b', 8); rod([x, 1.14, cz], [x + s * .06, .84, cz + .09], .012, '#22262b', 5);
  }
  // residents' bays: rubber wheel stops, and wall chargers with a coiled lead
  for (const side of [-1, 1]) for (let k = -3; k <= 3; k++) {
    if (side < 0 && Math.abs(k) <= 1) continue;
    const z = k * 3 + .05;
    box(side * (R - .62), 0, z, .16, .1, 1.7, '#22262b', '#2e343a'); for (const e of [-.55, 0, .55]) box(side * (R - .62), .1, z + e, .165, .006, .2, '#f2c230');
    if (k % 2 === 0) continue;
    box(side * (R - .1), 1.15, z, .16, .52, .34, '#e9edf0', '#f6f8fa'); box(side * (R - .19), 1.42, z, .02, .08, .18, '#4fd08a', '#4fd08a', glow);
    for (let q = 0; q < 10; q++) { const a = q / 10 * Math.PI * 2, b = (q + 1) / 10 * Math.PI * 2, X = side * (R - .22); rod([X, 1 + Math.sin(a) * .17, z + Math.cos(a) * .17], [X, 1 + Math.sin(b) * .17, z + Math.cos(b) * .17], .016, '#1b1f24', 6); }
  }
  // floor: two drains, and faint tyre tracks into your bay
  for (const x of [-6.5, 6.5]) { box(x, .004, 0, .3, .01, 2 * R - 2, '#50565b'); for (let z = -R + 1.2; z < R - 1.2; z += .5) box(x, .012, z, .24, .006, .3, '#2a2f33'); }
  for (const x of [-.8, .8]) for (let k = 0; k < 10; k++) {
    const X = GX + x, Z = GZ + 4.2 + k * 1.1;
    paint.polygon([[X - .13, .011, Z], [X - .13, .011, Z + .95], [X + .13, .011, Z + .95], [X + .13, .011, Z]], k % 2 ? '#717476' : '#75787a', Array(4).fill([0, 1, 0]));
  }
  // ---- the workshop along the back wall, below the sign: drawers under a bench, tools on a board, a vice and a toolbox
  for (let i = -4; i <= 0; i++) {
    const x = i * .72 - .1; box(x, .06, back + .42, .7, .78, .6, '#2d3a45');
    for (let q = 0; q < 3; q++) { box(x, .1 + q * .25, back + .73, .63, .22, .03, '#c23a35', '#d24a44'); box(x, .23 + q * .25, back + .76, .34, .022, .02, '#d5dade'); }
  }
  box(-1.54, .84, back + .46, 3.75, .06, .78, '#8d6238', '#b98850'); box(-1.54, .9, back + .1, 3.7, .68, .03, '#3a444d');
  for (let i = 0; i < 8; i++) { const x = -3.1 + i * .34, l = .2 + (i % 4) * .05; rod([x, 1.48, back + .14], [x, 1.48 - l, back + .14], .012, '#cfd5da', 6); ball(x, 1.48 - l, back + .14, .028, .028, .012, '#cfd5da'); box(x, 1.5, back + .12, .03, .02, .03, '#8c9299'); }
  ['#f2c230', '#c23a35', '#2f6fd0', '#3fa75a', '#f28a30'].forEach((c, i) => { const x = -.35 + i * .13; rod([x, 1.2, back + .14], [x, 1.32, back + .14], .016, c, 7); rod([x, 1.2, back + .14], [x, 1.06, back + .14], .006, '#cfd5da', 5); });
  box(-2.95, .9, back + .5, .2, .12, .26, '#39566b'); box(-2.95, 1.02, back + .5, .26, .06, .1, '#4b6c84'); rod([-2.95, .97, back + .62], [-2.95, .97, back + .85], .014, '#cfd5da', 6);
  box(-1.2, .9, back + .5, .42, .16, .22, '#c23a35', '#d24a44'); rod([-1.36, 1.1, back + .5], [-1.04, 1.1, back + .5], .014, '#22262b', 6);
  // a rolling tool chest
  box(1.55, .12, back + .48, .98, 1.0, .58, '#b8322e', '#c9413c');
  for (let q = 0; q < 6; q++) { box(1.55, .18 + q * .155, back + .78, .9, .135, .03, '#cf4843'); box(1.55, .27 + q * .155, back + .805, .62, .018, .02, '#e3e7ea'); }
  for (const x of [1.16, 1.94]) for (const z of [.26, .68]) rod([x - .02, .06, back + z], [x + .02, .06, back + z], .06, '#22262b', 10);
  // a tyre rack
  for (const x of [2.5, 4.1]) for (const z of [.16, .68]) rod([x, 0, back + z], [x, 1.56, back + z], .022, '#3a444d', 6);
  for (const y of [.12, .84]) {
    for (const z of [.24, .6]) rod([2.5, y, back + z], [4.1, y, back + z], .02, '#3a444d', 6);
    for (let i = 0; i < 6; i++) for (const [r, c, w] of [[.33, '#1b1e21', .105], [.2, '#9aa3aa', .108], [.055, '#3a444d', .112]]) { const x = 2.66 + i * .255; rod([x - w, y + .35, back + .42], [x + w, y + .35, back + .42], r, c, 20); }
  }
  // an air compressor, and drums
  rod([4.55, .42, back + .45], [5.55, .42, back + .45], .25, '#2f6fa8', 16); ball(4.55, .42, back + .45, .09, .25, .25, '#2f6fa8', g, 14); ball(5.55, .42, back + .45, .09, .25, .25, '#2f6fa8', g, 14);
  box(5.0, .66, back + .45, .46, .28, .3, '#3a444d'); rod([5.35, .8, back + .45], [5.42, .8, back + .45], .15, '#22262b', 14);
  for (const x of [4.65, 5.45]) { rod([x - .03, .12, back + .62], [x + .03, .12, back + .62], .12, '#22262b', 14); rod([x, 0, back + .28], [x, .2, back + .28], .02, '#3a444d', 6); }
  ['#3a6ea5', '#c9a13a', '#3a6ea5', '#7d858c'].forEach((c, i) => {
    const x = -4.75 + (i % 2) * .42, y = i > 1 ? .52 : 0; rod([x, y, back + .4], [x, y + .5, back + .4], .19, c, 14);
    for (const e of [.02, .25, .48]) rod([x, y + e - .012, back + .4], [x, y + e + .012, back + .4], .198, '#2a3036', 14);
  });
}
