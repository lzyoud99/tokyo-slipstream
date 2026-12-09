// the imported F-16 decodes into the game's frame: nose +z, 15 m long, wheels' ground at y = 0, every index in range
import fs from 'fs';
import { decodeAam } from '../../dist/grove-aircraft-ext.mjs';
const D = decodeAam(new Uint8Array(fs.readFileSync(new URL('../../dist/models/f16.aam', import.meta.url))));
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } else console.log('ok  ', m); };
const len = D.box.max[2] - D.box.min[2]; ok(Math.abs(len - D.meta.len) < 1.5, `body length ${len.toFixed(2)} m vs ${D.meta.len}`);
ok(D.meta.nozzles[0].z < 0, `nozzle at the tail (z ${D.meta.nozzles[0].z.toFixed(2)})`);
ok(D.meta.gear.find(g => g.nose).z > 0 && D.meta.gear.filter(g => !g.nose).every(g => g.z < 0), 'nose wheel forward, mains behind');
ok(D.box.min[1] > 0 && D.box.min[1] < 2.2, `belly ${D.box.min[1].toFixed(2)} m above the ground`);
// the nose is the narrow end: the body is wider at the wings than 1 m from the tip
const w = (z0, z1) => { const b = D.parts.body; let lo = 1e9, hi = -1e9; for (let i = 0; i < b.pos.length; i += 3) if (b.pos[i + 2] > z0 && b.pos[i + 2] < z1) { lo = Math.min(lo, b.pos[i]); hi = Math.max(hi, b.pos[i]); } return hi - lo; };
ok(w(D.box.max[2] - 1, 1e9) < w(-2, 2), 'narrow nose at +z, wide wings mid-body');
for (const [n, p] of Object.entries(D.parts)) { let m = 0; for (const i of p.idx) m = Math.max(m, i); ok(m < p.pos.length / 3 && p.nrm.length === p.pos.length, `${n}: indices in range`); }
// winding kept: a triangle's normal agrees with its vertex normals for most of the body
{ const b = D.parts.body; let agree = 0, n = 0; for (let t = 0; t < b.idx.length; t += 3 * 7) { const [a, c, d] = [0, 1, 2].map(k => b.idx[t + k] * 3); const u = [0, 1, 2].map(k => b.pos[c + k] - b.pos[a + k]), v = [0, 1, 2].map(k => b.pos[d + k] - b.pos[a + k]);
  const f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; n++; if (f[0] * b.nrm[a] + f[1] * b.nrm[a + 1] + f[2] * b.nrm[a + 2] > 0) agree++; }
  ok(agree / n > .8, `faces wind outward (${Math.round(agree / n * 100)}%)`); }
process.exit(bad ? 1 : 0);
