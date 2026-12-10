// every imported pack decodes into the game's frame: nose +z, right length, wheels' ground at y = 0, every index in range
import fs from 'fs';
import { decodeAam, EXT_PACKS, EXT_OPT } from '../../dist/grove-aircraft-ext.mjs';
import { AIRCRAFT } from '../../dist/grove-aircraft.mjs';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } else console.log('ok  ', m); };
for (const [id, pack] of Object.entries(EXT_PACKS)) {
console.log('--', id, pack);
const D = decodeAam(new Uint8Array(fs.readFileSync(new URL(`../../dist/models/${pack}.aam`, import.meta.url))), EXT_OPT[id]?.sc, EXT_OPT[id]?.lift, EXT_OPT[id]?.cuts);
if (EXT_OPT[id]?.gear) D.meta.gear = EXT_OPT[id].gear;
ok(Math.abs(D.box.max[2] - D.box.min[2] - AIRCRAFT[id].L) < 1.5, `${id}: body ${(D.box.max[2] - D.box.min[2]).toFixed(2)} m long vs the game's ${AIRCRAFT[id].L} m`);
ok(D.meta.nozzles.every(n => n.z < 0), `${D.meta.nozzles.length} nozzle(s) at the tail`);
if (D.meta.gear.length) ok(D.meta.gear.find(g => g.nose).z > 0 && D.meta.gear.filter(g => !g.nose).every(g => g.z < 0), 'nose wheel forward, mains behind');
// moving surfaces: the hinge sits on the part, and + stick turns the trailing edge the right way (elevator up, right aileron up, left down, rudder to the right = -x)
for (const [n, S] of Object.entries(D.surfaces)) { const P = D.parts[n].pos, c = [0, 0, 0], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i++) { c[i % 3] += P[i] / (P.length / 3); lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
  ok([0, 1, 2].every(j => lo[j] < .3 && hi[j] > -.3), `${n}: hinge on the part`);
  const w = [S.axis[1] * c[2] - S.axis[2] * c[1], S.axis[2] * c[0] - S.axis[0] * c[2], S.axis[0] * c[1] - S.axis[1] * c[0]], R = n.endsWith('R'), g = S.g;   // how + stick moves the part's middle
  ok(n === 'rudder' || n.startsWith('rud') ? -w[0] * g.dr > 0 : n.startsWith('elev') ? w[1] * g.de > 0 : n.startsWith('stab') ? w[1] * g.de > 0 && w[1] * g.da * (R ? 1 : -1) > 0 : w[1] * g.da * (R ? 1 : -1) > 0, `${n}: + stick moves the trailing edge the right way`); }
ok(D.box.min[1] > 0 && D.box.min[1] < 2.2, `belly ${D.box.min[1].toFixed(2)} m above the ground`);
// the nose is the narrow end: the body is wider at the wings than 1 m from the tip
const w = (z0, z1) => { const b = D.parts.body; let lo = 1e9, hi = -1e9; for (let i = 0; i < b.pos.length; i += 3) if (b.pos[i + 2] > z0 && b.pos[i + 2] < z1) { lo = Math.min(lo, b.pos[i]); hi = Math.max(hi, b.pos[i]); } return hi - lo; };
ok(w(D.box.max[2] - 1, 1e9) < w(-2, 2), 'narrow nose at +z, wide wings mid-body');
for (const [n, p] of Object.entries(D.parts)) { let m = 0; for (const i of p.idx) m = Math.max(m, i); ok(m < p.pos.length / 3 && p.nrm.length === p.pos.length, `${n}: indices in range`); }
// winding kept: a triangle's normal agrees with its vertex normals for most of the body
{ const b = D.parts.body; let agree = 0, n = 0; for (let t = 0; t < b.idx.length; t += 3 * 7) { const [a, c, d] = [0, 1, 2].map(k => b.idx[t + k] * 3); const u = [0, 1, 2].map(k => b.pos[c + k] - b.pos[a + k]), v = [0, 1, 2].map(k => b.pos[d + k] - b.pos[a + k]);
  const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; n++; if (f[0] * b.nrm[a] + f[1] * b.nrm[a + 1] + f[2] * b.nrm[a + 2] > 0) agree++; }
  ok(agree / n > .8, `faces wind outward (${Math.round(agree / n * 100)}%)`); }
}
process.exit(bad ? 1 : 0);
