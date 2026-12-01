/* People (node tools/grove/people-test.mjs): dist/grove-people.mjs. Heights and proportions, feet on the ground, variety
 * across the crowd, and a walk cycle whose knees and elbows only bend the right way. */
globalThis.window = globalThis; globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} };
const { Geometry } = await import('../../dist/playcanvas-world.mjs');
const P = await import('../../dist/grove-people.mjs');
let fail = 0; const out = (ok, n, info) => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(52) + ' ' + info); };
const looks = Array.from({ length: 40 }, (_, i) => P.makeLook(i * 7 + 3));
const dims = looks.map(L => { const g = P.humanGeometry(Geometry, L); let y0 = 1e9, y1 = -1e9; for (let i = 1; i < g.positions.length; i += 3) { y0 = Math.min(y0, g.positions[i]); y1 = Math.max(y1, g.positions[i]); } return { L, y0, y1, tris: g.indices.length / 3 }; });
out(dims.every(d => d.y1 - d.y0 > d.L.height - .09 && d.y1 - d.y0 < d.L.height + .02 && d.y0 === 0), 'as tall as their look (less ~5 cm mid-stride), feet down', `${dims.length} people · ${Math.min(...dims.map(d => d.y1)).toFixed(2)}–${Math.max(...dims.map(d => d.y1)).toFixed(2)} m`);
{ const parts = P.humanParts(P.PLAYER_LOOK), hip = parts[0].at[1] / 1.8, sh = (parts[0].at[1] + parts[1].at[1] + parts.find(p => p.key === 'upperL').at[1]) / 1.8;
  out(hip > .48 && hip < .56 && sh > .78 && sh < .84, 'adult proportions: hip joint ~0.52 H, shoulders ~0.81 H', `hip ${hip.toFixed(2)} · shoulders ${sh.toFixed(2)}`); }
{ const n = k => new Set(looks.map(L => L[k])).size;
  out(n('skin') >= 5 && n('hairStyle') >= 5 && n('topKind') >= 4 && n('bottomKind') >= 4 && looks.some(L => L.female) && looks.some(L => !L.female), 'a varied crowd', `skins ${n('skin')} · hair ${n('hairStyle')} · tops ${n('topKind')} · bottoms ${n('bottomKind')} · ${looks.filter(L => L.female).length} women, ${looks.filter(L => !L.female).length} men`); }
{ let bad = 0, opposite = 0, n = 0; for (const v of [1.2, 1.6, 4, 6]) for (let k = 0; k < 64; k++) { const a = P.gait(k / 64 * Math.PI * 2, v); n++;
    if (a.shinL < 0 || a.shinR < 0 || a.foreL > 0 || a.foreR > 0) bad++; if (Math.sign(a.thighL) !== Math.sign(a.upperL) || a.thighL === 0) opposite++; }
  out(bad === 0 && opposite === n, 'knees and elbows bend one way; arms swing against the legs', `${n} poses · ${bad} wrong bends`); }
{ const run = P.gait(1, 6), walk = P.gait(1, 1.4); out(run.shinL + run.shinR > walk.shinL + walk.shinR && Math.abs(run.foreL) > Math.abs(walk.foreL) && run.lean > walk.lean, 'running: higher knees, bent elbows, leaning in', `knees ${(walk.shinL + walk.shinR).toFixed(0)}° → ${(run.shinL + run.shinR).toFixed(0)}° · lean ${walk.lean.toFixed(0)}° → ${run.lean.toFixed(0)}°`); }
out(dims.every(d => d.tris < 2500), 'a person stays light', `at most ${Math.max(...dims.map(d => d.tris))} triangles`);
{ // one-off movements (getting up, out of and into a car): no jumps, joints bend the right way, right start and end
  let jump = 0, wrong = 0; const ends = [];
  for (const name of Object.keys(P.ACTIONS)) { let last = null;
    for (let i = 0; i <= 200; i++) { const a = P.actionPose(name, i / 200); if (a.shinL < 0 || a.shinR < 0 || a.foreL > 0 || a.foreR > 0 || a.w < 0 || a.w > 1 || Object.values(a).some(v => v !== null && !Number.isFinite(v))) wrong++;
      if (last) for (const k of ['pitch', 'thighL', 'thighR', 'shinL', 'shinR', 'upperL', 'upperR', 'foreL', 'foreR', 'lean']) jump = Math.max(jump, Math.abs(a[k] * a.w - last[k] * last.w)); last = a; }
    ends.push(name + ' ' + P.actionPose(name, 0).w + '-' + P.actionPose(name, 1).w); }
  out(wrong === 0 && jump < 5 && ends.join() === 'rise 1-0,exit 1-0,enter 0-1', 'getting up, out and in: smooth, joints bend one way', `largest step ${jump.toFixed(1)} degrees in 1/200 of a movement · ${ends.join(', ')}`); }
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
