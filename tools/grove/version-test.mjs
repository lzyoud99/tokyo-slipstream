/* One release label everywhere (node tools/grove/version-test.mjs): v110.47 QA item 9 (the Grove showed V110.46 in
 * the developer HUD and v110.41 in its footer). Every page's labels must name the same release. */
import fs from 'fs';
const read = f => fs.readFileSync(new URL('../../dist/' + f, import.meta.url), 'utf8');
const found = [];
for (const f of ['grove.html', 'playcanvas.html', 'index.html']) {
  const s = read(f);
  for (const m of s.matchAll(/v(\d{3}\.\d+)\s*(?:beta|BETA|Developer Beta|developer beta)/gi)) found.push([f, m[1]]);
  for (const m of s.matchAll(/V(\d{3}\.\d+) BETA/g)) found.push([f, m[1]]);
}
const versions = [...new Set(found.map(x => x[1]))];
const ok = versions.length === 1 && found.length >= 5;
console.log((ok ? 'OK  ' : 'FAIL') + ' one release label on every page'.padEnd(40), `${found.length} labels · ${versions.join(', ')}` + (ok ? '' : ' · ' + found.map(x => x.join(':')).join(' ')));
process.exit(ok ? 0 : 1);
