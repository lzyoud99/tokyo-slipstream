/* The F1 circuits (node tools/grove/tracks-test.mjs): dist/f1-tracks.mjs.
 *  - each lap is the real length (within 1%), and no part of a circuit comes near another part
 *  - no corner is tighter than a car can take (6.5 m radius on the middle line)
 *  - the middle of the track is road, the edge of a corner is kerb, and it is solid exactly beyond the drawn walls
 *  - the grid slots are on the road, facing round the lap, and progress counts up round the lap from the line */
import { makeTrack, trackSurface, TRACKS, KERB } from '../../dist/f1-tracks.mjs';
import { S, SURFACE } from '../../dist/grove-raster.mjs';
let fail = 0; const out = (ok, n, info = '') => { if (!ok) fail++; console.log((ok ? 'OK  ' : 'FAIL') + ' ' + n.padEnd(62) + ' ' + info); };
for (const id of Object.keys(TRACKS)) {
  const t = makeTrack(id), T = TRACKS[id], n = t.n, c = t.c, surf = trackSurface(t, SURFACE, S);
  out(Math.abs(t.L / T.length - 1) < .01, `${T.name}: lap length`, `${t.L} m (real ${T.length} m)`);
  let worst = Infinity; for (let i = 0; i < n; i += 2) for (let j = i + 2; j < n; j += 2) { const gap = Math.min(j - i, n - (j - i)) * 2; if (gap < 4 * t.wallD + 60) continue; worst = Math.min(worst, Math.hypot(c[i][0] - c[j][0], c[i][1] - c[j][1])); }
  out(worst > 2 * t.wallD + 4, `${T.name}: no part of the circuit runs into another`, `closest ${worst.toFixed(1)} m, walls need ${(2 * t.wallD).toFixed(1)} m`);
  const R = Math.min(...t.head.map((h, i) => { let d = t.head[(i + 2) % n] - t.head[(i - 2 + n) % n]; d = Math.atan2(Math.sin(d), Math.cos(d)); return 8 / Math.max(1e-6, Math.abs(d)); }));
  out(R >= 6.5, `${T.name}: every corner can be taken`, `tightest ${R.toFixed(1)} m`);
  let bad = 0, kerbs = 0;
  for (let i = 0; i < n; i += 3) { const h = t.head[i], l = [-Math.cos(h), Math.sin(h)], P = o => [c[i][0] + l[0] * o, c[i][1] + l[1] * o];
    for (const sd of [1, -1]) {
      if (surf(...P(0)) !== SURFACE[S.ROAD]) bad++;
      if (surf(...P(sd * (t.hw - .3))) !== SURFACE[S.ROAD]) bad++;
      if (t.corner[i] && surf(...P(sd * (t.hw + KERB / 2))) === SURFACE[S.KERB]) kerbs++;
      const q = P(sd * (t.wallD + .2)), near = t.nearest(...q);
      if (near && Math.abs(near.d - (t.wallD + .2)) < .05 && !surf(...q).solid) bad++;      // beyond the wall: solid
      const r = P(sd * (t.wallD - .4)), nr = t.nearest(...r); if (nr && Math.abs(nr.d - (t.wallD - .4)) < .05 && surf(...r).solid) bad++;   // inside it: open
    } }
  out(!bad && kerbs > 20, `${T.name}: road, kerbs and walls where they are drawn`, `${bad} wrong points, ${kerbs} kerb points`);
  let slots = 0; for (let k = 0; k < 10; k++) { const sp = t.spawn(k); if (surf(sp.x, sp.z) === SURFACE[S.ROAD]) slots++; }
  let back = 0, prev = null; for (let i = 0; i < n; i += 5) { const q = t.progress(...c[i]); if (prev !== null && q.s < prev && !(prev > t.L - 40 && q.s < 40)) back++; prev = q.s; }
  out(slots === 10 && !back, `${T.name}: grid slots on the road; progress counts round the lap`, `${slots}/10 slots, ${back} steps backwards`);
}
console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
