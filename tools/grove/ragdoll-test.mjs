/* Pedestrian ragdoll (node tools/grove/ragdoll-test.mjs): grove-ragdoll.mjs on flat ground and against a wall. */
import { makeRagdoll, strike, stepRagdoll, RAGDOLL } from '../../dist/grove-ragdoll.mjs';
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(44) + ' ' + info); };
const flat = { solid: () => false };
const bonesOK = rd => Math.max(...rd.bones.map(([a, b, L]) => Math.abs(Math.hypot(...[0, 1, 2].map(k => rd.p[a][k] - rd.p[b][k])) - L) / L));
for (const kmh of [20, 40, 70]) {
  const rd = makeRagdoll(0, 0, 0); strike(rd, 0, kmh / 3.6);
  let maxY = 0, minY = 9, maxStretch = 0, maxDist = 0, t = 0;
  for (; t < 12 && !rd.settled; t += 1 / 60) { stepRagdoll(rd, 1 / 60, flat); maxY = Math.max(maxY, rd.p[RAGDOLL.I.pelvis][1]); minY = Math.min(minY, ...rd.p.map(p => p[1])); maxStretch = Math.max(maxStretch, bonesOK(rd)); maxDist = Math.max(maxDist, rd.p[RAGDOLL.I.pelvis][2]); }
  const head = rd.p[RAGDOLL.I.head][1], down = head < .45;
  out(rd.settled && down && maxStretch < .06 && minY >= .04, `struck at ${kmh} km/h`, `thrown ${maxDist.toFixed(1)} m, pelvis up to ${maxY.toFixed(2)} m · at rest after ${t.toFixed(1)} s lying (head ${head.toFixed(2)} m) · bones within ${(maxStretch * 100).toFixed(1)}% · lowest point ${minY.toFixed(2)} m`);
}
// knees never bend backwards; limbs never fold flat
{
  const rd = makeRagdoll(0, 0, 0); strike(rd, 0, 50 / 3.6); let worstMin = 9;
  for (let t = 0; t < 6; t += 1 / 60) { stepRagdoll(rd, 1 / 60, flat); for (const [a, b, m] of rd.mins) worstMin = Math.min(worstMin, Math.hypot(...[0, 1, 2].map(k => rd.p[a][k] - rd.p[b][k])) / m); }
  out(worstMin > .9, 'joint limits hold through a tumble', `closest fold ${(worstMin * 100).toFixed(0)}% of the limit`);
}
// a wall 3 m ahead stops the body
{
  const wall = { solid: (x, z) => z > 3 }; const rd = makeRagdoll(0, 0, 0); strike(rd, 0, 60 / 3.6); let maxZ = 0;
  for (let t = 0; t < 6; t += 1 / 60) { stepRagdoll(rd, 1 / 60, wall); maxZ = Math.max(maxZ, ...rd.p.map(p => p[2])); }
  out(maxZ <= 3.02, 'a wall stops it', `furthest point ${maxZ.toFixed(2)} m (wall at 3 m)`);
}
// standing untouched: it just collapses in place (no hit, no explosion)
{
  const rd = makeRagdoll(5, 5, 1); for (let t = 0; t < 5; t += 1 / 60) stepRagdoll(rd, 1 / 60, flat);
  const c = rd.p[RAGDOLL.I.pelvis]; out(Math.hypot(c[0] - 5, c[2] - 5) < 1.2 && rd.settled, 'unstruck body slumps in place and rests', `pelvis moved ${Math.hypot(c[0] - 5, c[2] - 5).toFixed(2)} m`);
}
process.exitCode = fail ? 1 : 0;
