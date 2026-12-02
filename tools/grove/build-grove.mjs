/* Builds dist/grove-world.json from the Coconut Grove map package (tools/grove/source):
 *   map-data.js  OpenStreetMap features (© OpenStreetMap contributors, ODbL)
 *   layout.js    the game layout: I-95, district boundary, airport, junctions
 * The same projection and clipping rules as the package's map.js preview are used:
 *   local metres  x = (lon + 80.24) * 100250, y = (25.73 - lat) * 110820   (north is -y)
 *   district      I-95 edge (x - 15) + southBoundary + east edge; roads clip to x + 18 (they reach the ramps)
 *   airport       the relocated MIA site rectangle replaces whatever OSM has there
 * World space for PlayCanvas: X = -x (east is -X, so it lies to the right when facing north), Z = -y (north +Z).
 * Run: node tools/grove/build-grove.mjs
 */
import fs from 'fs';
import vm from 'vm';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ctx = {}; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(here, 'source/map-data.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(here, 'source/layout.js'), 'utf8').replace('const GROVE_GAME_LAYOUT', 'globalThis.GROVE_GAME_LAYOUT'), ctx);
const G = ctx.GROVE_MAP, L = ctx.GROVE_GAME_LAYOUT;

const project = ([lon, lat]) => [(lon + 80.24) * 100250, (25.73 - lat) * 110820];
const W = ([x, y]) => [Math.round(-x * 10) / 10, Math.round(-y * 10) / 10];     // map metres -> world X, Z
const r1 = v => Math.round(v * 10) / 10;

const { highway, east, southBoundary, airport, junctions } = L;
const outline = [...highway.map(([x, y]) => [x - 15, y]), ...southBoundary, [east, highway[0][1]]];
const streetOutline = [...highway.map(([x, y]) => [x + 18, y]), ...southBoundary, [east, highway[0][1]]];
function inside(poly, [x, y]) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i], [bx, by] = poly[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c;
  }
  return c;
}
const [ax0, ay0, aw, ah] = airport.site;
const onAirport = ([x, y], pad = 0) => x >= ax0 - pad && x <= ax0 + aw + pad && y >= ay0 - pad && y <= ay0 + ah + pad;

// land: the coastline closed round the north-west (as in map.js), plus the islands
const coastLL = G.shore.find(p => p.length > 100), [west, south, eastLon, north] = G.bounds;
const landLL = [...coastLL, [eastLon + .06, north + .04], [west - .04, north + .04], [west - .04, south - .03], coastLL[0]];
const land = landLL.map(project);
const islands = G.shore.filter(p => p.length > 3 && p[0].join() === p.at(-1).join()).map(r => r.map(project));
const onLand = p => inside(land, p) || islands.some(r => inside(r, p));

const centroid = pts => pts.reduce((m, p) => [m[0] + p[0] / pts.length, m[1] + p[1] / pts.length], [0, 0]);
const midpoint = pts => pts[Math.floor((pts.length - 1) / 2)];
const closed = ll => ll.length > 3 && ll[0].join() === ll.at(-1).join();

const ROAD_WIDTH = { trunk: 12, trunk_link: 7.5, primary: 12, primary_link: 7.5, secondary: 11, secondary_link: 7, tertiary: 9,
  tertiary_link: 6.5, residential: 6.5, unclassified: 6.5, service: 4.6, track: 4, construction: 6 };

const out = { meta: { source: 'OpenStreetMap contributors (ODbL) via Tokyo Slipstream Coconut Grove map package', projection: 'X=-(lon+80.24)*100250, Z=-(25.73-lat)*110820' },
  outline: outline.map(W), streetOutline: streetOutline.map(W), land: land.map(W), islands: islands.map(r => r.map(W)),
  roads: [], buildings: [], greens: [], parking: [], water: [], docks: [], paths: [], places: [] };

// roads: split where a segment leaves the street outline or enters the airport site
for (const i of G.items) {
  if (i.k !== 'road' || !i.p[0]?.length) continue;
  const h = i.t.highway, w = ROAD_WIDTH[h] ?? 6;
  const lanes = Number(i.t.lanes) || 0, oneway = i.t.oneway === 'yes';
  const width = oneway && lanes ? Math.max(w * .62, lanes * 3.4) : w;
  for (const ring of i.p) {
    const pts = ring.map(project);
    let run = [];
    const flush = () => { if (run.length > 1) out.roads.push({ c: h, n: i.t.name || '', w: r1(width), o: oneway ? 1 : 0, p: run.map(W) }); run = []; };
    for (let k = 0; k < pts.length; k++) {
      const ok = inside(streetOutline, pts[k]) && !onAirport(pts[k], 8);
      if (ok) run.push(pts[k]); else { if (run.length && k > 0) run.push(pts[k]); flush(); if (k + 1 < pts.length && inside(streetOutline, pts[k + 1]) && !onAirport(pts[k + 1], 8)) run.push(pts[k]); }
    }
    flush();
  }
}
// areas and lines
const residence = /^(house|detached|semidetached_house|bungalow|terrace|residential|cabin|garage|garages|shed|roof)$/i;
for (const i of G.items) {
  if (i.id[0] === 'n' || typeof i.p[0]?.[0] === 'number') {   // point features: labels only
    if (i.t.name && i.p[0]?.length) { const p = project(typeof i.p[0][0] === 'number' ? i.p[0] : i.p[0][0]); if (inside(outline, p) && !onAirport(p)) out.places.push({ n: i.t.name, k: i.k, t: i.t.amenity || i.t.shop || i.t.leisure || i.t.tourism || '', p: W(p) }); }
    continue;
  }
  if (!i.p[0]?.length || i.k === 'road' || i.k === 'shore') continue;
  const rings = i.p.map(r => r.map(project)), outer = rings[0], c = centroid(outer);
  if (i.k === 'dock') {
    // docks reach out over the water: keep them when they touch the district
    if (!outer.some(p => inside(outline, p))) continue;
    out.docks.push({ n: i.t.name || '', closed: closed(i.p[0]) ? 1 : 0, p: outer.map(W) });
    continue;
  }
  if (i.k === 'path') {
    // clipped like the roads: only the parts inside the district
    let run = [];
    const flush = () => { if (run.length > 1) out.paths.push({ c: i.t.highway, p: run.map(W) }); run = []; };
    for (const q of outer) { if (inside(outline, q) && !onAirport(q, 8)) run.push(q); else flush(); }
    flush();
    continue;
  }
  if (!inside(outline, c) || onAirport(c, 20)) continue;
  const poly = { n: i.t.name || '', p: outer.map(W) };
  if (i.k === 'building') {
    if (!onLand(c)) continue;
    const levels = Number(i.t['building:levels']), height = parseFloat(i.t.height);
    const house = residence.test(i.t.building || '');
    poly.h = r1(Number.isFinite(height) && height > 2 ? height : Number.isFinite(levels) && levels > 0 ? levels * 3.2 + .8 : house ? 5.5 : 8);
    poly.r = house ? 1 : 0;
    if (i.t.shop || i.t.amenity || i.t.tourism) poly.u = i.t.shop || i.t.amenity || i.t.tourism;
    poly.id = i.id;
    out.buildings.push(poly);
  } else if (i.k === 'green') { poly.t = i.t.leisure || i.t.landuse || i.t.natural || ''; poly.id = i.id; out.greens.push(poly); }
  else if (i.k === 'parking') out.parking.push(poly);
  else if (i.k === 'water' || i.k === 'marina') { poly.k = i.k; out.water.push(poly); }
}
// the game layout (world space)
out.layout = {
  highway: highway.map(W), east: -east, junctions: junctions.map(j => ({ name: j.name, anchor: W(j.anchor), road: j.road.map(W) })),
  airport: {
    site: (() => { const [x, y, w2, h2] = airport.site; return [W([x, y]), W([x + w2, y + h2])]; })(),
    terminal: airport.terminal, apron: airport.apron.map(W), concourses: airport.concourses.map(c2 => ({ roof: c2.roof.map(W), gates: c2.gates.map(W) })),
    hangars: airport.hangars, cargoApron: airport.cargoApron, parking: airport.parking,
    runways: airport.runways.map(r => ({ ends: r.ends, from: W(r.from), to: W(r.to), width: r.width })),
    taxiways: airport.taxiways.map(t => t.map(W)), terminalRoad: airport.terminalRoad.map(W), highwayRoad: airport.highwayRoad.map(W)
  }
};
// rect helpers in world space: [x, y, w, h] map rects -> world corner rings
const rect = ([x, y, w2, h2]) => [[x, y], [x + w2, y], [x + w2, y + h2], [x, y + h2]].map(W);
out.layout.airport.terminal = rect(airport.terminal);
out.layout.airport.hangars = airport.hangars.map(rect);
out.layout.airport.cargoApron = rect(airport.cargoApron);
out.layout.airport.parking = rect(airport.parking);
out.layout.airport.siteRing = rect(airport.site);

const file = path.join(here, '../../dist/grove-world.json');
// v110.84: join up the streets, open I-95 for every street that reaches it, car parks (connect-roads.mjs)
const joined = await (await import('./connect-roads.mjs')).connectRoads(out, path.join(here, '../../dist'));
console.log('connect-roads:', Object.fromEntries(Object.entries(joined).map(([k, v]) => [k, v.length])));
fs.writeFileSync(file, JSON.stringify(out));
const n = k => out[k].length;
console.log('wrote', file, (fs.statSync(file).size / 1e6).toFixed(2), 'MB', { roads: n('roads'), buildings: n('buildings'), greens: n('greens'),
  parking: n('parking'), water: n('water'), docks: n('docks'), paths: n('paths'), places: n('places') });
