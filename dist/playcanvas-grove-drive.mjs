import { installLookSensitivity } from './camera-look.mjs';
import { compassHeading } from './grove-chop-shop.mjs';
import { carPrice, dollars, loadCareer, nextGoal, STARTER_CAR } from './grove-career.mjs';
import { createGroveActivities, ATTEMPT_LIMIT } from './grove-activity-records.mjs';
import { bikeCockpit } from './playcanvas-bikecockpit.mjs';
import { buildHeightMap } from './grove-flight.mjs';
import { updateJets, airborne, JETS } from './roadster-jets.mjs';
import { dev, installDevMenu } from './dev-menu.mjs';
import { boostStep } from './boost.mjs';
import { rigSuspension, CHASSIS, CLASS_OF } from './vehicle-suspension.mjs';
import { buildTerrain } from './grove-terrain.mjs';
import { installPhase2 } from './grove-phase2.mjs';
import { installActivities } from './grove-activities-page.mjs';   // Claude (activity slice): Bayshore Precision + Chop Shop guidance
import { bindFullscreenButtons } from './fullscreen.mjs';
import { bindChaseView, bindDrawDistance } from './settings109.mjs';
import { ACTIONS, PLAYER_LOOK, makeLook, buildHumanRig, humanGeometry, outfitOf, personMaterial } from './grove-people.mjs';
import { UPGRADES, UPGRADE_LABEL, RIMS, TRIMS, loadMods, saveMods, tunedPerf, suspOverrides, rideDrop, caliperColors, trimRecolor, modsSummary, upgradeCost, upgradeEffect, upgradesLeft } from './garage-tune.mjs';
import { makeCollisionOverlay } from './collision-overlay.mjs';
import { installHud109 } from './hud109.mjs';
import { buildThrusters } from './roadster-thrusters.mjs';
import { makeRagdoll, strike, shove, stepRagdoll, RAGDOLL } from './grove-ragdoll.mjs';
import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach, material } from './playcanvas-world.mjs';
import { advanceVehicle, handlingTuning, initialVehicle, saveHandlingTuning } from './playcanvas-physics.mjs';
import { buildCabin } from './playcanvas-cabin.mjs';
import { aimSun, asphaltMaterial, buildAtmosphere, contactMaterial } from './playcanvas-atmosphere.mjs';
import { buildEffects } from './playcanvas-effects.mjs';
import { trafficContact } from './grove-police.mjs';
import { signalLamp, signalStand } from './grove-fixtures.mjs';
import { farBlock, roadLamp, roadPalm, truss } from './grove-roadside.mjs';
import { buildAudio, engineFor } from './playcanvas-audio.mjs';
import { GARAGE, PAINTS, buildCar, modelTrafficStyle, poseRig, trafficRig, performance as perfOf } from './playcanvas-vehicles.mjs';
import { TRAFFIC_COLORS } from './playcanvas-traffic.mjs';
import { buildBoxTruck } from './playcanvas-truck.mjs';
import { furnishGarage, GARAGE_BENCH } from './grove-interiors.mjs';
import { buildDesign, headingOf } from './grove-design.mjs';
import { S, SURFACE, buildRaster, reachable, snapMarkers, ROAD_ONLY } from './grove-raster.mjs';
import { buildGroveWorld } from './playcanvas-grove.mjs';
import { buildRoadGraph, makeTraffic, parkingSlots, walkways, walkPose, signal, poseOn } from './grove-traffic.mjs';

/* Coconut Grove open world (v110 beta). Three places share one PlayCanvas scene and one car:
 *   garage   - the Grove at Grand Bay showroom (off-map room): pick a car, paint and edition; the car is
 *              rebuilt live (no page reload) and the choice is saved for the Bayshore run too;
 *   roam     - the whole district from the mapped data (grove-world.json): every surface comes from the 1 m
 *              drive raster (grip, drag, walls) through the physics' vehicle.world hook;
 *   highway  - I-95 north of the district as the endless run: four lanes of traffic, near misses and a combo,
 *              exits back to the Grove (open), Miami GP and West Palm Beach (coming soon).
 */
const degrees = 180 / Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const byId = id => document.getElementById(id);
const CAR_KEY = 'slipstream-playcanvas-car', BAT_KEY = 'slipstream-bat';
const batUnlocked = () => { try { return sessionStorage.getItem(BAT_KEY) === '1'; } catch { return false; } };
function chosenCar() {
  let c = {};
  try { c = JSON.parse(localStorage.getItem(CAR_KEY) || '{}') || {}; } catch {}
  if (GARAGE[c.id]?.secret && !batUnlocked()) c.id = 'rennsport';
  const id = GARAGE[c.id] ? c.id : 'rennsport', m = storedMods(id);
  return { id, paint: m.paint || (PAINTS[c.paint] || /^#[0-9a-f]{6}$/i.test(c.paint || '') ? c.paint : 'silver'), special: !!c.special, rims: m.rims, trim: m.trim, brakes: m.tune.brakes };
}
// v110.42 garage customization, saved per car (garage-tune.mjs)
const storage = (() => { try { return localStorage; } catch { return null; } })();
const storedMods = id => loadMods(storage, id, PAINTS);
const paintHex = p => PAINTS[p] || p;

function bikeView(app, bike) { return bikeCockpit(app, bike); }   // playcanvas-bikecockpit.mjs
function buildPlayer(app, skyLayer, choice) {
  const car = buildCar(app, { ...choice, detail: 2, rims: RIMS[choice.rims]?.colors || null, recolor: trimRecolor(choice.trim, paintHex(choice.paint)), calipers: caliperColors(choice.brakes || 0) });
  if (car.bike) return { ...car, choice, cabin: bikeView(app, car), wheelbase: Math.abs(car.wheels[0].center[2] - car.wheels[1].center[2]) };
  const cabin = buildCabin(app, car.body, skyLayer, { cockpitShell: car.cockpitShell, cockpitOuter: car.cockpitOuter, mirrorGlass: car.mirrorGlass,
    fit: car.carId === 'rennsport' ? null : car.fit, openTop: car.openTop,
    v109: car.carId === 'rennsport' ? null : { model: car.carId, special: !!car.special } });
  // v110.47: the panels' door glass goes clear from the driver's seat too (vehicle-damage-rig setCockpitGlass)
  const baseView = cabin.setView.bind(cabin); cabin.setView = on => { baseView(on); car.setCockpitGlass?.(on); };
  const axles = car.wheels.map(w => w.center[2]);
  return { ...car, choice, cabin, wheelbase: Math.max(...axles) - Math.min(...axles) };
}

const TRAFFIC_SPECS = [['sedan', 'navy'], ['suv', 'teal'], ['hatch', 'mustard'], ['truck', 'crimson'], ['van', 'pearl'], ['sport', 'crimson', 'supra'],
  ['pickup', 'graphite'], ['sedan', 'silver'], ['suv', 'maroon'], ['bus', 'beige'], ['sport', 'orange', 'corvette'], ['sedan', 'graphite'], ['hatch', 'sky'],
  ['suv', 'pearl'], ['sport', 'navy', 'amg'], ['van', 'sand'], ['sedan', 'crimson'], ['sport', 'silver', 'gtr'], ['kei', 'mint'], ['truck', 'navy']];
function makeTrafficStyle(app, [type, paint, modelId]) {
  if (type === 'truck') {
    const c = TRAFFIC_COLORS[paint] || paint, stripe = ['#2f7f8f', '#b8323c', '#2c3e5e'][paint.length % 3];
    return modelTrafficStyle(app, type, c, 'box_truck', { near: buildBoxTruck(c, 1, stripe), far: buildBoxTruck(c, 0, stripe) });
  }
  return modelTrafficStyle(app, type, TRAFFIC_COLORS[paint] || paint, modelId);
}

/* ------------------------------------------------------------------ the endless I-95 (off-map, along +Z) */
// The endless run and the garage room live near the origin (the district is hidden while they are shown): at
// x = 9000 the 1 mm float32 spacing made closely layered body panels z-fight (black blotches on the paint).
const DIVIDER_FROM = 40, VERGE = 200;
const HX = 0, LANE = 3.6, LANES = [1.5, .5, -.5, -1.5].map(n => HX + n * LANE), EDGE = 7.6, SHOULDER = 10.1, PERIOD = 1500, EXIT_AT = 1100, EXIT_LEN = 210;
const EXITS = [
  { id: 'grove', title: 'The Grove', sub: 'Exit 1A · Grand Ave · Bayshore', open: true },
  { id: 'gp', title: 'Miami GP', sub: 'Hard Rock Stadium · Coming soon', open: false },
  { id: 'wpb', title: 'West Palm Beach', sub: 'Coming soon', open: false }
];
// The run is kept near the origin: once the car is a period past REBASE_AT, the car, traffic and scenery all move back
// one PERIOD and HW_SHIFT remembers how many periods were taken off (so the exit sequence and the distance carry on).
// Without it, 6.5 km out the float32 spacing (0.5 mm) broke up the Rennsport's layered paint and decals.
let HW_SHIFT = 0;
const REBASE_AT = 2 * 1500 + 100;
const exitOf = z => { const k = Math.floor(z / PERIOD); return { k, type: EXITS[(((k + HW_SHIFT) % 3) + 3) % 3], z0: k * PERIOD + EXIT_AT }; };
function highwaySurface(x, z) {
  const dx = x - HX, e = exitOf(z), into = z - e.z0;
  // right side (-X) gets an exit lane between z0 - 60 (taper) and z0 + EXIT_LEN
  let right = -SHOULDER;
  if (into > -60 && into < EXIT_LEN) right = -(SHOULDER + 3.6 * clamp((into + 60) / 60, 0, 1));
  if (dx > SHOULDER || dx < right) return HSOLID;
  if (!e.type.open && into > 40 && into < 46 && dx < -EDGE - .3) return HSOLID;              // barrels across a closed exit
  if (into >= EXIT_LEN - 4 && dx < -EDGE - .3) return HSOLID;                                // exit lane end
  // the concrete divider between the through lanes and the exit lane, from the end of the gore to the ramp end:
  // exactly the drawn box (centre EDGE + .45, 0.5 m wide, DIVIDER_FROM..EXIT_LEN)
  if (into >= DIVIDER_FROM && into <= EXIT_LEN && dx <= -EDGE - .2 && dx >= -EDGE - .7) return HSOLID;
  return Math.abs(dx) < EDGE ? HROAD : HSHOULDER;
}
/* v110.47 (QA): the endless I-95's overhead gantries (advance sign 450 m before each exit, exit sign at the gore) are solid
 * at their height for a flying Roadster: the crossbar (7.03-7.48 m) and the sign panels on it (7.85-9.95 m); cars pass
 * under. Returns a contact normal (car -> gantry) like grove-colliders box(). */
function highwayObstacle(x, z, h, B, L, alt, top) {
  if (top < 7.0 || alt > 9.95) return null;
  const ext = Math.abs(Math.cos(h)) * L + Math.abs(Math.sin(h)) * B, k = Math.floor(z / PERIOD);
  for (let j = k - 1; j <= k + 1; j++) for (const dz of [-450, -8]) {
    const gz = j * PERIOD + EXIT_AT + dz, d = z - gz, xL = HX - SHOULDER - (dz > -100 ? 4 : 0) - .4, xR = HX + SHOULDER + .4;
    if (Math.abs(d) < ext + .25 && x > xL - B - L && x < xR + B + L) return { nx: 0, nz: d < 0 ? 1 : -1 };
  }
  return null;
}
const HSOLID = { ...SURFACE[S.BARRIER], name: 'barrier' }, HROAD = SURFACE[S.ROAD], HSHOULDER = SURFACE[S.PAVE];

function buildHighway(app, textCanvas) {
  const device = app.graphicsDevice, root = new pc.Entity('I-95 endless'); app.root.addChild(root);
  const road = new Geometry(); road.uvs = [];
  const lit = new Geometry(), glow = new Geometry();
  const L = PERIOD;
  const strip = (x0, x1, z0, z1, y, col, g = lit, uv = false) => {
    g.polygon([[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]], col, [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]], null,
      uv ? [[x0 * .25, z0 * .25], [x0 * .25, z1 * .25], [x1 * .25, z1 * .25], [x1 * .25, z0 * .25]] : undefined);
  };
  // carriageway in 50 m pieces (so the fog and depth precision stay smooth), shoulders, exit lane
  for (let z = 0; z < L; z += 50) {
    strip(HX - EDGE, HX + EDGE, z, z + 50, .02, '#ffffff', road, true);
    strip(HX + EDGE, HX + SHOULDER + .6, z, z + 50, .02, '#c9c9c4', road, true);
    const into = z - EXIT_AT, wide = into >= -60 && into < EXIT_LEN ? 3.6 : 0;
    strip(HX - SHOULDER - wide - .6, HX - EDGE, z, z + 50, .02, '#c9c9c4', road, true);
    // verges out to VERGE (past the farthest roadside building, 75-145 m out plus half its width), so every building
    // stands on ground; each tile is exactly one PERIOD long, so the ground is continuous where tiles repeat
    strip(HX - VERGE, HX - SHOULDER - wide - .6, z, z + 50, .01, '#5d7a4a');
    strip(HX + SHOULDER + .6, HX + VERGE, z, z + 50, .01, '#5d7a4a');
  }
  // lane lines: dashed between lanes, solid edges, gore stripes at the exit
  for (let z = 0; z < L; z += 12) for (const k of [-1, 0, 1]) strip(HX + k * LANE - .07, HX + k * LANE + .07, z, z + 4, .03, '#f2f2ee');
  for (const x of [HX - EDGE + .3, HX + EDGE - .3]) for (let z = 0; z < L; z += 50) strip(x - .09, x + .09, z, z + 50, .03, x > HX ? '#e7c24a' : '#f2f2ee');
  for (let z = EXIT_AT - 60; z < EXIT_AT + 40; z += 5) strip(HX - EDGE - 1.6, HX - EDGE - .4, z, z + 2, .031, '#f2f2ee');
  // jersey barriers and light poles
  const barrier = (x, z0, z1) => lit.box(x, 0, (z0 + z1) / 2, .5, .85, z1 - z0, '#bdbcb5', '#cfcec7');
  for (let z = 0; z < L; z += 50) {
    barrier(HX + SHOULDER + .35, z, z + 50);
    const into = z - EXIT_AT;
    if (into >= -60 && into < EXIT_LEN) barrier(HX - SHOULDER - 3.6 - .35, z, z + 50); else barrier(HX - SHOULDER - .35, z, z + 50);
  }
  barrier(HX - EDGE - .45, EXIT_AT + DIVIDER_FROM, EXIT_AT + EXIT_LEN);   // exit lane divider after the gore (solid in highwaySurface)
  lit.box(HX - SHOULDER - 1.8, 0, EXIT_AT + EXIT_LEN - 2, 4.4, .9, .5, '#bdbcb5');   // exit lane end wall
  for (let z = 20; z < L; z += 60) {
    const x = HX + SHOULDER + .35;
    roadLamp(lit, glow, x, z, { y0: .85, H: 10, reach: 3 });   // v110.76 (grove-roadside.mjs)
  }
  // palms and low Miami buildings beyond the verges
  const rnd = (() => { let v = 7; return () => ((v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296); })();
  for (let z = 10; z < L; z += 34) for (const side of [-1, 1]) {
    const x = HX + side * (17 + rnd() * 12), H = 7 + rnd() * 3;
    roadPalm(lit, x, z, H, z + side);
  }
  for (let z = 0; z < L; z += 70 + rnd() * 50) for (const side of [-1, 1]) {
    const w = 16 + rnd() * 26, d = 14 + rnd() * 30, h = 6 + rnd() * (rnd() < .2 ? 40 : 14), x = HX + side * (75 + rnd() * 70);
    farBlock(lit, x, z, w, h, d, ['#e9e4d8', '#d8dcd6', '#f0e2cc', '#cfd6dc', '#e6d4c4'][Math.floor(rnd() * 5)], Math.round(z + w));
  }
  const roadMat = asphaltMaterial(device); roadMat.diffuseVertexColor = true; roadMat.update();
  const tile = new pc.Entity('I-95 tile'); root.addChild(tile);
  const parts = [[road.mesh(device), roadMat], [lit.mesh(device), material(.12)], [glow.mesh(device), material(0, false)]];
  const tiles = [-1, 0, 1, 2].map(i => { const e = attach(app, 'I-95 tile ' + i, parts.map(([m, mat]) => [m, mat]), root); e.render.receiveShadows = true; return e; });
  // exit signs: one set per exit type, moved to the period that has that exit
  const signMat = tex => { const m = new pc.StandardMaterial(); m.useLighting = false; m.diffuse.set(0, 0, 0); m.emissiveMap = tex; m.emissive.set(1, 1, 1); m.update(); return m; };
  const tex = canvas => { const t = new pc.Texture(device, { format: pc.PIXELFORMAT_RGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, anisotropy: 4 }); t.setSource(canvas); return t; };
  const panel = (g, x, y, z, w, h) => {
    // facing -Z (towards northbound drivers), readable from the south
    g.polygon([[x + w / 2, y - h / 2, z], [x - w / 2, y - h / 2, z], [x - w / 2, y + h / 2, z], [x + w / 2, y + h / 2, z]], '#ffffff', [[0, 0, -1], [0, 0, -1], [0, 0, -1], [0, 0, -1]]);
  };
  const exitGroups = EXITS.map(ex => {
    const group = new pc.Entity('Exit ' + ex.id); root.addChild(group);
    const frame = new Geometry();
    // advance gantry 450 m before, exit gantry at the gore
    for (const dz of [-450, -8]) {
      for (const x of [HX + SHOULDER + .4, HX - SHOULDER - (dz > -100 ? 4 : 0) - .4]) frame.beam([x, 0, EXIT_AT + dz], [x, 7.6, EXIT_AT + dz], .2, '#6c7378', 8);
      { const m = HX - (dz > -100 ? 2 : 0), half = (2 * SHOULDER + (dz > -100 ? 4.8 : 1)) / 2; truss(frame, [m - half, 7.475, EXIT_AT + dz], [m + half, 7.475, EXIT_AT + dz], .45); }
    }
    if (!ex.open) for (let k = 0; k < 4; k++) frame.beam([HX - EDGE - 1 - k * .85, 0, EXIT_AT + 42], [HX - EDGE - 1 - k * .85, 1, EXIT_AT + 42], .32, k % 2 ? '#e8742a' : '#f4f4f0', 8);
    attach(app, 'Exit frame ' + ex.id, [[frame.mesh(device), material(.2)]], group);
    const colour = ex.open ? '#0f6b3a' : '#5a5f66';
    const t1 = tex(textCanvas([(ex.open ? 'EXIT 1A  ' : 'EXIT  ') + ex.title, ex.open ? ex.sub + ' · 1/4 mile' : ex.sub], { w: 640, h: 180, bg: colour }));
    const t2 = tex(textCanvas([ex.title + (ex.open ? '  ↘' : ''), ex.open ? 'The Grove' : 'CLOSED · ' + ex.sub], { w: 640, h: 180, bg: ex.open ? colour : '#b05a18' }));
    const t3 = tex(textCanvas(['I-95 NORTH', 'Fort Lauderdale'], { w: 512, h: 180, bg: '#0f6b3a' }));
    const s1 = new Geometry(); panel(s1, HX - 4.5, 8.9, EXIT_AT - 450 - .3, 7.5, 2.1);
    const s2 = new Geometry(); panel(s2, HX - SHOULDER - .5, 8.9, EXIT_AT - 8 - .3, 7.5, 2.1);
    const s3 = new Geometry(); panel(s3, HX + 3.5, 8.9, EXIT_AT - 450 - .3, 6, 2.1);
    const uv = [0, 1, 1, 1, 1, 0, 0, 0];
    attach(app, 'Exit sign advance', [[s1.mesh(device, uv), signMat(t1)]], group);
    attach(app, 'Exit sign gore', [[s2.mesh(device, uv), signMat(t2)]], group);
    attach(app, 'I-95 N sign', [[s3.mesh(device, uv), signMat(t3)]], group);
    return { ex, group };
  });
  return {
    root, triangles: (road.indices.length + lit.indices.length + glow.indices.length) / 3 * 4,
    update(z) {
      const k = Math.floor(z / PERIOD);
      tiles.forEach((t, i) => t.setPosition(0, 0, (k - 1 + i) * PERIOD));
      for (const g of exitGroups) {
        // the period in k-1..k+2 whose exit is this type
        for (let j = k - 1; j <= k + 2; j++) if (EXITS[(((j + HW_SHIFT) % 3) + 3) % 3] === g.ex) { g.group.setPosition(0, 0, j * PERIOD); break; }
      }
    },
    setVisible(v) { root.enabled = v; }
  };
}

/* ------------------------------------------------------------------ the garage showroom (off-map room) */
const GX = 0, GZ = 0;
function buildShowroom(app, textCanvas) {
  // The Grove at Grand Bay residents' garage, under the towers: polished concrete, a grid of round columns with
  // yellow-and-black bases, painted bays with numbers, LED strip lights, the curved ramp up to the service drive with
  // daylight at the top, your bay with a turntable, and other residents' cars (added by the page).
  const device = app.graphicsDevice, root = new pc.Entity('Garage showroom'); app.root.addChild(root);
  const g = new Geometry(), glow = new Geometry(), floor = new Geometry(), paint = new Geometry();
  const R = 16, H = 3.6;
  floor.polygon([[GX - R, 0, GZ - R], [GX - R, 0, GZ + R], [GX + R, 0, GZ + R], [GX + R, 0, GZ - R]], '#7d8082', [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]]);
  const wall = (a, b, col) => { const n = [b[1] - a[1], 0, a[0] - b[0]]; const l = Math.hypot(n[0], n[2]); const nn = [n[0] / l, 0, n[2] / l];
    g.polygon([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], H, b[1]], [a[0], H, a[1]]], col, [nn, nn, nn, nn].map(v => v.map(x => -x))); };
  wall([GX - R, GZ - R], [GX + R, GZ - R], '#b9bbb8'); wall([GX + R, GZ - R], [GX + R, GZ + R], '#b9bbb8');
  // the back wall has the ramp tunnel's mouth in it (6.7 m wide, full height)
  wall([GX + R, GZ + R], [GX + 3.5, GZ + R], '#b9bbb8'); wall([GX - 3.5, GZ + R], [GX - R, GZ + R], '#b9bbb8'); wall([GX - R, GZ + R], [GX - R, GZ - R], '#b9bbb8');
  for (const [a, b] of [[[GX - R, GZ - R], [GX + R, GZ - R]], [[GX + R, GZ - R], [GX + R, GZ + R]], [[GX + R, GZ + R], [GX + 3.5, GZ + R]], [[GX - 3.5, GZ + R], [GX - R, GZ + R]], [[GX - R, GZ + R], [GX - R, GZ - R]]]) {
    const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), n = [-d[1] / l * .02, d[0] / l * .02];      // painted dado band
    paint.polygon([[a[0] - n[0] * -1, .02, a[1] - n[1] * -1], [b[0] - n[0] * -1, .02, b[1] - n[1] * -1], [b[0] - n[0] * -1, 1.1, b[1] - n[1] * -1], [a[0] - n[0] * -1, 1.1, a[1] - n[1] * -1]], '#2f6f8f');
  }
  g.polygon([[GX - R, H, GZ - R], [GX + R, H, GZ - R], [GX + R, H, GZ + R], [GX - R, H, GZ + R]], '#9a9c9a', [[0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]]);
  // beams and columns on an 8 m grid (kept clear of your bay)
  for (let k = -1; k <= 1; k++) g.box(GX + k * 8, H - .55, GZ, .6, .55, 2 * R, '#a9aba8');
  for (const cx of [-8, 8]) for (const cz of [-8, 0, 8]) {
    g.beam([GX + cx, 0, GZ + cz], [GX + cx, H, GZ + cz], .32, '#c4c6c2', 14);
    for (let b = 0; b < 4; b++) g.beam([GX + cx, b * .25, GZ + cz], [GX + cx, b * .25 + .25, GZ + cz], .335, b % 2 ? '#1a1a1a' : '#f2c230', 14);
  }
  // LED strips
  for (const x of [-12, -4, 4, 12]) glow.box(GX + x, H - .06, GZ, .18, .04, 2 * R - 3, '#f6f3ea');
  // painted bays (white lines, numbers as small yellow blocks), your bay outlined in gold
  for (const side of [-1, 1]) for (let k = -3; k <= 3; k++) {
    if (side < 0 && Math.abs(k) <= 1) continue;
    const z = GZ + k * 3, x0 = GX + side * (R - 5.5), x1 = GX + side * R;
    paint.polygon([[x0, .012, z - 1.35], [x1, .012, z - 1.35], [x1, .012, z - 1.25], [x0, .012, z - 1.25]], '#f2f2ee', [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]]);
    paint.polygon([[x0, .012, z - .2], [x0 + side * .7, .012, z - .2], [x0 + side * .7, .012, z + .2], [x0, .012, z + .2]], '#f2c230', [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]]);
  }
  for (const zz of [-1, 1]) paint.polygon([[GX - 4.8, .013, GZ + zz * 4.8], [GX + 4.8, .013, GZ + zz * 4.8], [GX + 4.8, .013, GZ + zz * 4.65], [GX - 4.8, .013, GZ + zz * 4.65]], '#ffd374', [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]]);
  // the ramp up to daylight (back wall), with an arrow on the floor
  g.polygon([[GX - 3.5, 0, GZ + R - .05], [GX + 3.5, 0, GZ + R - .05], [GX + 3.5, 0, GZ + R + 6], [GX - 3.5, 0, GZ + R + 6]], '#6f7274', [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]]);
  glow.polygon([[GX - 3.5, 0, GZ + R + 6], [GX + 3.5, 0, GZ + R + 6], [GX + 3.5, H + 1.5, GZ + R + 6], [GX - 3.5, H + 1.5, GZ + R + 6]], '#f4ecd8');
  for (let k = 0; k < 3; k++) paint.polygon([[GX - .6, .014, GZ + R - 6 + k * 1.6], [GX + .6, .014, GZ + R - 6 + k * 1.6], [GX, .014, GZ + R - 5 + k * 1.6]], '#f2f2ee', [[0, 1, 0], [0, 1, 0], [0, 1, 0]]);
  // v110.42: the ramp is a drivable tunnel (walls, ceiling, lights): you drive in from the street door down it, and
  // out up it to daylight; arrows the other way on its other lane
  for (const sx of [-1, 1]) g.polygon([[GX + sx * 3.5, 0, GZ + R], [GX + sx * 3.5, 0, GZ + R + 6], [GX + sx * 3.5, H, GZ + R + 6], [GX + sx * 3.5, H, GZ + R]], '#a9aba8', Array(4).fill([-sx, 0, 0]));
  g.polygon([[GX - 3.5, H, GZ + R], [GX + 3.5, H, GZ + R], [GX + 3.5, H, GZ + R + 6], [GX - 3.5, H, GZ + R + 6]], '#8c8e8c', Array(4).fill([0, -1, 0]));
  glow.box(GX, H - .05, GZ + R + 3, .18, .04, 5, '#f6f3ea');
  paint.polygon([[GX - .06, .014, GZ + R - 8], [GX + .06, .014, GZ + R - 8], [GX + .06, .014, GZ + R + 6], [GX - .06, .014, GZ + R + 6]], '#f2c230', Array(4).fill([0, 1, 0]));
  // your open bay: a gold P and a stop line on the far side of the turntable
  paint.polygon([[GX - 2.2, .014, GZ - 4.4], [GX + 2.2, .014, GZ - 4.4], [GX + 2.2, .014, GZ - 4.1], [GX - 2.2, .014, GZ - 4.1]], '#ffd374', Array(4).fill([0, 1, 0]));
  // turntable in your bay
  const N = 48, tt = new Geometry();
  for (let i = 0; i < N; i++) { const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
    tt.polygon([[GX, .03, GZ], [GX + Math.cos(a1) * 3.6, .03, GZ + Math.sin(a1) * 3.6], [GX + Math.cos(a0) * 3.6, .03, GZ + Math.sin(a0) * 3.6]], '#4a4f55', [[0, 1, 0], [0, 1, 0], [0, 1, 0]]);
    glow.polygon([[GX + Math.cos(a0) * 3.6, .035, GZ + Math.sin(a0) * 3.6], [GX + Math.cos(a1) * 3.6, .035, GZ + Math.sin(a1) * 3.6], [GX + Math.cos(a1) * 3.7, .035, GZ + Math.sin(a1) * 3.7], [GX + Math.cos(a0) * 3.7, .035, GZ + Math.sin(a0) * 3.7]], '#ffd374'); }
  furnishGarage({ g, glow, paint, GX, GZ, R, H });                      // v110.67 (grove-interiors.mjs)
  attach(app, 'Garage', [[floor.mesh(device), material(.55)], [g.mesh(device), material(.15)], [paint.mesh(device), material(.3)], [glow.mesh(device), material(0, false)]], root);
  const table = attach(app, 'Turntable', [[tt.mesh(device), material(.5)]], root);
  const t = new pc.Texture(device, { format: pc.PIXELFORMAT_RGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR });
  t.setSource(textCanvas(['P1', 'Residents parking'], { w: 1024, h: 200, bg: '#111418', border: '#ffd374', fg: '#ffd374', font: 'bold 84px system-ui, sans-serif', sub: '44px system-ui, sans-serif' }));
  const sm = new pc.StandardMaterial(); sm.useLighting = false; sm.diffuse.set(0, 0, 0); sm.emissiveMap = t; sm.emissive.set(1, 1, 1); sm.update();
  const sg = new Geometry(); sg.polygon([[GX - 4.5, 1.6, GZ - R + .06], [GX + 4.5, 1.6, GZ - R + .06], [GX + 4.5, 3.35, GZ - R + .06], [GX - 4.5, 3.35, GZ - R + .06]], '#ffffff', [[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]]);
  attach(app, 'Garage sign', [[sg.mesh(device, [0, 1, 1, 1, 1, 0, 0, 0]), sm]], root);
  for (const [x, z] of [[-8, -6], [8, -6], [-8, 6], [8, 6]]) { const light = new pc.Entity('Garage light'); light.addComponent('light', { type: 'omni', color: new pc.Color(1, .97, .92), intensity: .9, range: 14, castShadows: false }); light.setPosition(GX + x, H - .3, GZ + z); root.addChild(light); }
  // bays for other residents' cars (filled by the page)
  const bays = [[1, -3], [1, -1], [1, 2], [-1, -3], [-1, 3], [1, 3]].map(([side, k]) => ({ x: GX + side * (R - 2.9), z: GZ + k * 3 - .65, heading: side > 0 ? -Math.PI / 2 : Math.PI / 2 }));
  // what the car hits in here (v110.42): the walls (open to the ramp tunnel), the columns and the parked residents' cars
  const cols = []; for (const cx of [-8, 8]) for (const cz of [-8, 0, 8]) cols.push([GX + cx, GZ + cz]);
  const solidAt = (x, z) => {
    const lx = x - GX, lz = z - GZ;
    if (lz > R - .15) return !(Math.abs(lx) < 3.35 && lz < R + 9);            // the tunnel (its daylight end is the exit trigger)
    if (Math.abs(lx) > R - .15 || lz < -R + .15) return true;
    if (lz < -R + GARAGE_BENCH.depth && Math.abs(lx) < GARAGE_BENCH.half) return true;   // the workshop
    for (const [cx, cz] of cols) if ((x - cx) ** 2 + (z - cz) ** 2 < .4 * .4) return true;
    for (const b of bays) if (Math.abs(x - b.x) < 2.35 && Math.abs(z - b.z) < 1.02) return true;
    return false;
  };
  return { root, table, bays, R, H, solidAt, setVisible(v) { root.enabled = v; } };
}

/* ------------------------------------------------------------------ street furniture for the district */
// Traffic signals: a pole on the right before each approach, a mast arm over the lane and a three-lamp head facing
// the approaching cars. Dark lamps are part of the static mesh; the lit lamps of each (signal, group, colour) are
// one small mesh switched on by the phase.
function buildSignals(app, lights, propColliders = null, terrain = null) {
  const device = app.graphicsDevice, root = new pc.Entity('Traffic signals'); app.root.addChild(root);
  const poles = new Geometry(), lamps = new Map();
  const COL = { red: '#ff3b2f', amber: '#ffb020', green: '#3dff8a' };
  const STATES = [['green', 'red'], ['amber', 'red'], ['red', 'green'], ['red', 'amber'], ['red', 'red']];
  for (const l of lights) for (const a of l.approaches) {
    if (a.e.oneway && a.end === 0) continue;              // one-way street leaving the junction: no head
    const H = a.heading, fx = Math.sin(H), fz = Math.cos(H), rx = -Math.cos(H), rz = Math.sin(H);
    const back = Math.max(7, a.w / 2 + 5), side = a.w / 2 + 1.2, lane = a.e.oneway ? 0 : Math.max(1.3, Math.min(3.2, a.w / 4));
    const px = l.x - fx * back + rx * side, pz = l.z - fz * back + rz * side, hx = l.x - fx * back + rx * lane, hz = l.z - fz * back + rz * lane;
    signalStand(poles, [px, pz], [hx, hz], H);   // v110.75 (grove-fixtures.mjs)
    propColliders?.add(px, pz, .11, 6, 'signal pole');   // the drawn pole's radius (v110.47 QA: no padding)
    for (const [k, c] of [['red', 0], ['amber', 1], ['green', 2]]) {
      for (const st of STATES) if ((a.group === 0 ? st[0] : st[1]) === k) {
        const id = l.id + '|' + st.join();
        if (!lamps.has(id)) lamps.set(id, { l, st, g: new Geometry() });
        signalLamp(lamps.get(id).g, [hx, hz], H, c, COL[k]);
      }
    }
  }
  // v110.43 zebra crossings on every approach of a signalled junction, between the stop line and the junction mouth
  const zebra = new Geometry();
  for (const l of lights) for (const a of l.approaches) {
    const H = a.heading, fx = Math.sin(H), fz = Math.cos(H), rx = -Math.cos(H), rz = Math.sin(H), back = Math.max(7, a.w / 2 + 5) - 2.4;
    const cx = l.x - fx * back, cz = l.z - fz * back;
    for (let t = -a.w / 2 + .45; t <= a.w / 2 - .45; t += 1.05) {
      const P = (u, v) => [cx + fx * u + rx * v, .085, cz + fz * u + rz * v];
      zebra.polygon([P(-1.3, t - .25), P(-1.3, t + .25), P(1.3, t + .25), P(1.3, t - .25)], '#eeeee8', Array(4).fill([0, 1, 0]));
    }
  }
  if (terrain) { terrain.liftGeometry(poles, { split: 0 }); for (const L of lamps.values()) terrain.liftGeometry(L.g, { split: 0 }); terrain.liftGeometry(zebra, { split: 4 }); }   // on the hills
  if (zebra.indices.length) { const zm = material(.2); zm.depthBias = -1; zm.slopeDepthBias = -2; zm.update(); attach(app, 'Zebra crossings', [[zebra.mesh(device), zm]], root); }
  attach(app, 'Signal poles', [[poles.mesh(device), material(.3)]], root);
  const glow = material(0, false);
  const lit = [...lamps.values()].map(L => { const e = attach(app, 'Signal lamps', [[L.g.mesh(device), glow]], root); e.enabled = false; return { ...L, e }; });
  // only the lamps of the current phase, and only near the player
  return { root, update(t, px, pz) { for (const L of lit) L.e.enabled = Math.abs(L.l.x - px) < 320 && Math.abs(L.l.z - pz) < 320 && signal(L.l, 0, t) === L.st[0] && signal(L.l, 1, t) === L.st[1]; } };
}
// Pedestrians: simple low-poly people (legs, torso, arms, head) in six outfits, walking the paths.
// v110.46 pedestrians (grove-people.mjs): each a different person (height, build, skin, hair, clothes). Close by
// (under ~55 m) they are articulated and walk with bending knees and swinging arms; further off, one merged mesh each.
function buildWalkers(app, count) {
  const device = app.graphicsDevice, root = new pc.Entity('Pedestrians'); app.root.addChild(root);
  const mat = personMaterial(material(.2)), kit = { Geometry, attach, material };
  return Array.from({ length: count }, (_, i) => {
    const look = makeLook(i * 7 + 3), e = attach(app, 'Pedestrian', [[humanGeometry(Geometry, look).mesh(device), mat]], root); e.enabled = false; e.render.castShadows = true;
    const rig = buildHumanRig(pc, app, kit, look, root); rig.root.enabled = false;
    return { e, rig, look, phase: i * 1.7, w: null, s: 0, dir: 1, side: 0, dodge: 0, speed: 1.05 + (i % 5) * .1 + (look.female ? 0 : .06), outfit: outfitOf(look) };
  });
}

/* Ragdoll bodies (grove-ragdoll.mjs) drawn from unit parts placed between the simulated points each frame:
 * torso box, head, neck, upper arms, forearms (skin), thighs and shins; in the struck walker's own clothes. */
function buildRagdollPool(app, n) {
  const device = app.graphicsDevice, root = new pc.Entity('Ragdolls'), mat = personMaterial(material(.15)); app.root.addChild(root);
  const unitBeam = col => { const g = new Geometry(); g.beam([0, 0, 0], [0, 1, 0], 1, col, 7); return g.mesh(device); };
  const unitBox = col => { const g = new Geometry(); g.box(0, -.5, 0, 1, 1, 1, col, col); return g.mesh(device); };
  const unitHead = (skin, hair) => { const g = new Geometry(); g.ellipsoid(0, 0, 0, 1, 1.15, 1.05, skin, 8, 5, true); g.ellipsoid(0, .5, -.06, 1.04, .62, 1.1, hair, 8, 3); return g.mesh(device); };
  // Shared unit meshes, owned by this cache: each holds one cache reference (incRefCount), so when a render
  // component's mesh instances are replaced (PlayCanvas destroys the old instances and frees any mesh whose count
  // drops to zero) the cached mesh survives and can be reused by the next ragdoll. Released in dispose().
  const cache = new Map(), meshOf = (kind, a, b) => { const k = kind + a + (b || '');
    if (!cache.has(k)) { const m = kind === 'beam' ? unitBeam(a) : kind === 'box' ? unitBox(a) : unitHead(a, b); m.incRefCount(); cache.set(k, m); }
    return cache.get(k); };
  const I = RAGDOLL.I;
  const LIMBS = [['lSh', 'lEl', .055, 0], ['rSh', 'rEl', .055, 0], ['lEl', 'lHa', .045, 2], ['rEl', 'rHa', .045, 2], ['lHi', 'lKn', .075, 1], ['rHi', 'rKn', .075, 1], ['lKn', 'lFt', .06, 1], ['rKn', 'rFt', .06, 1], ['neck', 'head', .05, 2]];
  const pool = Array.from({ length: n }, () => {
    const g = new pc.Entity('Ragdoll'); root.addChild(g); g.enabled = false;
    const limbs = LIMBS.map(() => { const e = new pc.Entity('Limb'); g.addChild(e); e.addComponent('render', { meshInstances: [], castShadows: true }); return e; });
    const torso = new pc.Entity('Torso'); g.addChild(torso); torso.addComponent('render', { meshInstances: [], castShadows: true });
    const head = new pc.Entity('Head'); g.addChild(head); head.addComponent('render', { meshInstances: [], castShadows: true });
    return { g, limbs, torso, head, user: null, outfit: null };
  });
  const setMesh = (e, mesh) => { const cur = e.render.meshInstances; if (cur.length === 1 && cur[0].mesh === mesh) return; e.render.meshInstances = [new pc.MeshInstance(mesh, mat)]; };
  const up = new pc.Vec3(0, 1, 0), dir = new pc.Vec3(), axis = new pc.Vec3(), q = new pc.Quat(), m4 = new pc.Mat4();
  function dress(slot, outfit) {
    const [shirt, legs, skin, hair] = outfit, cols = [shirt, legs, skin];
    LIMBS.forEach((L, i) => setMesh(slot.limbs[i], meshOf('beam', cols[L[3]]))); setMesh(slot.torso, meshOf('box', shirt)); setMesh(slot.head, meshOf('head', skin, hair));
    slot.outfit = outfit;
  }
  function draw(slot, rd) {
    const P = rd.p;
    // v110.64: the person's own body falls (the plain parts below are only for someone without one)
    const own = slot.user?.rig;
    if (own?.fromRagdoll) { slot.g.enabled = false; own.root.enabled = true; own.fromRagdoll(P, I); return; }
    LIMBS.forEach(([a, b, r], i) => {
      const A = P[I[a]], B = P[I[b]], e = slot.limbs[i]; dir.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]); const L = dir.length() || .01; dir.mulScalar(1 / L);
      axis.cross(up, dir); const s2 = axis.length(), c2 = up.dot(dir);
      if (s2 < 1e-5) q.setFromEulerAngles(c2 > 0 ? 0 : 180, 0, 0); else q.setFromAxisAngle(axis.mulScalar(1 / s2), Math.atan2(s2, c2) * 57.2958);
      e.setPosition(A[0], A[1], A[2]); e.setRotation(q); e.setLocalScale(r, L, r);
    });
    // torso: up from pelvis to chest-neck, across the shoulders
    const ch = P[I.neck], pe = P[I.pelvis], ls = P[I.lSh], rs = P[I.rSh];
    const y = new pc.Vec3(ch[0] - pe[0], ch[1] - pe[1], ch[2] - pe[2]), len = y.length() || .01; y.mulScalar(1 / len);
    const x = new pc.Vec3(ls[0] - rs[0], ls[1] - rs[1], ls[2] - rs[2]); x.sub(y.clone().mulScalar(x.dot(y))); x.normalize(); const z = new pc.Vec3().cross(x, y);
    m4.set([x.x, x.y, x.z, 0, y.x, y.y, y.z, 0, z.x, z.y, z.z, 0, ch[0], ch[1], ch[2], 1]); q.setFromMat4(m4);
    slot.torso.setPosition(ch[0], ch[1], ch[2]); slot.torso.setRotation(q); slot.torso.setLocalScale(.4, len * 1.02, .23);
    const hd = P[I.head]; slot.head.setPosition(hd[0], hd[1], hd[2]); slot.head.setRotation(q); slot.head.setLocalScale(.12, .13, .125);
  }
  return {
    take(user, outfit) { const s2 = pool.find(p => !p.user) || pool.reduce((m, p) => (p.user.rag?.age || 0) > (m.user.rag?.age || 0) ? p : m); if (s2.user) { if (s2.user.rig) s2.user.rig.root.enabled = false; s2.user.rag = null; s2.user.slot = null; s2.user.w = null; } s2.user = user; dress(s2, outfit); s2.g.enabled = true; return s2; },
    release(slot) { if (slot.user?.rig) slot.user.rig.root.enabled = false; slot.user = null; slot.g.enabled = false; },
    draw,
    meshes: () => [...cache.values()],
    dispose() {
      for (const p of pool) { for (const e of [...p.limbs, p.torso, p.head]) e.render.meshInstances = []; }
      for (const m of cache.values()) { m.decRefCount(); if (m.refCount <= 0) m.destroy(); }
      cache.clear(); root.destroy();
    }
  };
}

async function boot() {
  const { scale: lookSensitivity, vertical: lookY } = installLookSensitivity();
  const career = loadCareer(storage);
  const canUseCar = id => dev.allCars || career.owns(id);
  const devMods = new Map();
  const garageMods = id => (dev.allCars && devMods.get(id)) || storedMods(id);
  const records = createGroveActivities(storage);   // paid activities: the one in progress, results, pay (the course is `activities`)
  const canvas = byId('scene');
  const app = new pc.Application(canvas, { graphicsDeviceOptions: { antialias: true, alpha: false, powerPreference: 'high-performance' } });
  const device = app.graphicsDevice;
  app.scene.ambientLight = new pc.Color(.37, .30, .39);
  app.scene.fog.type = pc.FOG_LINEAR; app.scene.fog.color = new pc.Color(.80, .52, .47); app.scene.fog.start = 160; app.scene.fog.end = 640;
  const camera = new pc.Entity('Drive camera');
  camera.addComponent('camera', { clearColor: new pc.Color(.83, .53, .46), nearClip: .3, farClip: 1100, fov: 58 });
  bindDrawDistance(camera.camera);
  app.root.addChild(camera);
  const sun = new pc.Entity('Sun');
  sun.addComponent('light', { type: 'directional', color: new pc.Color(1, .79, .65), intensity: 1.33 });
  app.root.addChild(sun);
  const atmosphere = buildAtmosphere(app, attach, Geometry);
  aimSun(sun);
  camera.camera.clearColor = atmosphere.clearColor;

  // ---- the map
  const t0 = performance.now();
  const data = await (await fetch('./grove-world.json')).json();
  const design = buildDesign(data);
  const raster = buildRaster(data, design);
  // Roadster flight: obstacle heights and the open airspace (grove-flight.mjs)
  // Roadster jets (roadster-jets.mjs): the tops of buildings, trees, walls and airport structures, so a car up on its
  // jets clears what it is above, rests on a roof it settles onto, and is stopped by anything taller. The map edge
  // (outside cells) stays closed at any height; over water the car hovers (it cannot settle into the bay).
  const heightMap = buildHeightMap(data, design, raster);
  const jetFloor = (x, z) => { const c = raster.codeAt(x, z); return c === S.WATER ? .5 : heightMap.at(x, z) * (raster.solid(c) || c === S.TREE ? 1 : 0); };
  const reach = reachable(raster, design.garage.exit.x, design.garage.exit.z, ROAD_ONLY);
  snapMarkers(raster, design.markers, reach);
  const terrain = buildTerrain(raster);                        // v110.43 elevation (grove-terrain.mjs)
  const world = buildGroveWorld(app, data, design, raster, terrain);
  const textCanvas = world.textCanvas;
  const highway = buildHighway(app, textCanvas);
  const showroom = buildShowroom(app, textCanvas);
  const loadMs = performance.now() - t0;
  // the drive surface: the raster plus the props it cannot hold (posts, poles, gantry legs: grove-colliders.mjs)
  const POST = { name: 'post', grip: 0, solid: true };
  const surfaceAt = (x, z) => {
    if (world.props.hit(x, z, state.jet?.alt || 0)) return POST;
    const surface = SURFACE[raster.codeAt(x, z)];
    const shop = world.chopShop;
    if (!shop || surface.solid) return surface;
    const dx = x - shop.x, dz = z - shop.z, fx = Math.sin(shop.heading), fz = Math.cos(shop.heading);
    const side = Math.abs(dx * fz - dz * fx), along = dx * fx + dz * fz;
    const apron = Math.hypot(shop.approach[0] - shop.x, shop.approach[1] - shop.z);
    return ((side < 6 && along >= -6 && along <= 6) || (side < 3.4 && along > 6 && along < apron)) ? SURFACE[S.ROAD] : surface;
  };   // v110.47: exact building / wall edges
  // district street life
  const roadGraph = buildRoadGraph(data, raster), streets = makeTraffic(roadGraph);
  const slots = parkingSlots(data, raster), walks = walkways(data, raster);
  const signals = buildSignals(app, roadGraph.lights, world.props, terrain);
  const overlay = makeCollisionOverlay(app, { raster, props: world.props, relief: world.relief, solidCode: c => !!SURFACE[c]?.solid, groundAt: (x, z) => gy(x, z) });
  const walkers = buildWalkers(app, 24);

  // ---- player (rebuilt live in the garage)
  let player = buildPlayer(app, atmosphere.layer, chosenCar());
  const hud109 = installHud109(); let lastThrusters = null;
  const playerCache = new Map([[JSON.stringify(player.choice), player]]);
  const setCameraLayers = () => { camera.camera.layers = [atmosphere.layer.id, pc.LAYERID_WORLD, player.cabin.layer.id]; };
  setCameraLayers();
  const contactGeometry = new Geometry();
  contactGeometry.polygon(Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), 0, -Math.sin(i * Math.PI / 8)]), '#17111e');
  const contactMesh = contactGeometry.mesh(device), shadowMaterial = contactMaterial();
  shadowMaterial.blendType = pc.BLEND_NORMAL; shadowMaterial.depthWrite = false;
  const shadow = (name, w, l) => { const e = attach(app, name, [[contactMesh, shadowMaterial]]); e.setLocalScale(w * 1.3, 1, l * .58); return e; };
  const playerShadow = shadow('Player contact shadow', player.width, player.length);
  const effects = buildEffects(app, { camera });
  const dust = buildEffects(app, { camera, name: 'Dirt', mark: [.17, .11, .055], markOpacity: .5, smoke: [.66, .53, .38], glow: [.3, .22, .13] });
  effects.setGround((x, z) => gy(x, z)); dust.setGround((x, z) => gy(x, z));
  let audio = buildAudio(engineFor(player.carId, player.special));

  // ---- traffic for the I-95 run (driven here, collisions in the physics)
  const styles = TRAFFIC_SPECS.map(spec => makeTrafficStyle(app, spec));
  const traffic = Array.from({ length: 40 }, (_, i) => {
    const style = styles[i % styles.length], rig = trafficRig(app, style);
    rig.root.enabled = false;
    return { rig, entity: rig.root, shadow: shadow('Traffic shadow', style.width, style.length), style, width: style.width, length: style.length,
      external: true, x: HX, z: 0, heading: 0, speed: 0, lane: 0, wheelTravel: 0, index: i };
  });
  traffic.forEach(c => { c.shadow.enabled = false; });
  // residents' cars in the garage
  { const small = styles.filter(st => !['bus', 'truck', 'van'].includes(st.type));
    showroom.bays.forEach((b, i) => { const rig = trafficRig(app, small[(i * 5 + 2) % small.length]); rig.root.reparent(showroom.root);
      rig.root.setPosition(b.x, .018, b.z); rig.root.setEulerAngles(0, b.heading * degrees, 0); poseRig(rig, { spin: rig.wheels.map(() => 0) }); }); }
  // parked cars: a pool of rigs moved to the parking slots nearest the player (static obstacles for the physics)
  const parked = Array.from({ length: 18 }, (_, i) => {
    const style = styles[(i * 7 + 3) % styles.length], rig = trafficRig(app, style); rig.root.enabled = false;
    return { rig, entity: rig.root, shadow: shadow('Parked shadow', style.width, style.length), style, width: style.width, length: style.length, slot: null, x: 0, z: 0, heading: 0 };
  });
  parked.forEach(c => { c.shadow.enabled = false; });
  const BUS = new Set(['bus', 'truck']);
  let lastParkAt = 0;
  function assignParking(force) {
    const H0 = here(), near = slots.map(sl => ({ sl, d: Math.hypot(sl.x - H0.x, sl.z - H0.z) })).filter(o => o.d < 230 && !o.sl.taken).sort((a, b) => a.d - b.d).slice(0, parked.length).map(o => o.sl);
    const keep = new Set(near);
    const freeCars = parked.filter(c => !c.slot || !keep.has(c.slot) || force);
    for (const c of freeCars) c.slot = null;
    const taken = new Set(parked.map(c => c.slot).filter(Boolean));
    for (const sl of near) {
      if (taken.has(sl)) continue;
      const c = parked.find(p => !p.slot && !BUS.has(p.style.type)); if (!c) break;
      c.slot = sl; c.taken = false; Object.assign(c, { x: sl.x, z: sl.z, heading: sl.heading });
    }
    for (const c of parked) {
      const on = !!c.slot && state.place === 'roam';
      c.entity.enabled = c.shadow.enabled = on;
      if (!on) continue;
      onGround(c.entity, c.x, c.z, c.heading); onGround(c.shadow, c.x, c.z, c.heading, .012);
      poseRig(c.rig, { spin: c.rig.wheels.map(() => 0) });
    }
  }
  // pedestrians on the paths near the player
  const ragdolls = buildRagdollPool(app, 5), wallsAt = { solid: (x, z) => raster.solidAt(x, z) || world.props.hit(x, z, 0), groundAt: (x, z) => gy(x, z) + (world.relief ? world.relief.heightAt(x, z) : 0) };
  function hitWalker(w, vx, vz, heading) {
    if (w.rag) { ragdolls.release(w.slot); w.rag = null; }
    w.rag = makeRagdoll(w.x, w.z, heading, gy(w.x, w.z)); phase2?.crime('pedestrian', w); scare(w.x, w.z); strike(w.rag, vx, vz, player.bike ? 1.05 : .82);
    w.knocked = Math.hypot(vx, vz) < 7;   // v110.47: a slow knock (under 25 km/h): they get up again and run
    w.slot = ragdolls.take(w, w.outfit); w.e.enabled = false; w.rig.root.enabled = false;
  }
  /* v110.47 melee: a punch from you on foot (grove-phase2.mjs). The first one staggers them back; the next (or a hard
   * one) knocks them down; they lie a few seconds, get up and run. Hitting someone is assault (a star). */
  function punchWalker(w, dx, dz, hard = false) {
    if (w.rag) return 'down';
    scare(w.x, w.z, 10);
    if (!w.assaulted) { w.assaulted = true; phase2?.crime('assault', w); }
    w.hits = (w.hits || 0) + 1;
    if (w.hits < 2 && !hard) { w.ox = (w.ox || 0) + dx * .45; w.oz = (w.oz || 0) + dz * .45; w.stagger = .45; audio.sfx?.('thump', .35); return 'stagger'; }
    w.hits = 0; audio.sfx?.('thump', .6);
    w.rag = makeRagdoll(w.x, w.z, Math.atan2(-dx, -dz), gy(w.x, w.z)); shove(w.rag, dx * 4.2, dz * 4.2); w.knocked = true;
    w.slot = ragdolls.take(w, w.outfit); w.e.enabled = false; w.rig.root.enabled = false;
    return 'down';
  }
  app.on('destroy', () => ragdolls.dispose());
  const here = () => phase2?.onFoot ? phase2.person : state;   // v110.44: the district fills in round you, on foot or driving
  const panic = { x: 0, z: 0, until: -1 };
  // thrown off the bike: the rider as a ragdoll from the seat, the bike down on its side; once the body settles you
  // stand up where it lies (on foot, the bike beside you: Enter rides on)
  let thrown = null;
  const riderOutfit = ['#c4ef6a', '#1d1f24', '#c68c62', '#2a1d14'];
  let fallRig = null;                                                          // your own body while you fall (built once)
  const fallBody = () => fallRig ||= buildHumanRig(pc, app, { Geometry, attach, material }, PLAYER_LOOK);
  function throwRider(vel) {
    const h = state.heading, y0 = gy(state.x, state.z) + .55;
    const rag = makeRagdoll(state.x, state.z, h, y0); strike(rag, vel[0] * 1.05, vel[2] * 1.05, .6);
    const user = { rag, rig: fallBody() }; user.slot = ragdolls.take(user, riderOutfit);
    thrown = { user, t: 0 }; if (player.rider) { player.rider.away = true; player.rider.enabled = false; }
    state.speed *= .25; state.vLat = 0; state.bikeDown = true; scare(state.x, state.z, 6);
    audio.sfx?.('thump', 1); showBanner('Thrown off', '', 2);
  }
  // v110.47 bailing out of a moving car: you roll out of the driver's door as a ragdoll and the car rolls on without you
  function bailOut() {
    if (thrown || state.mode !== 'driving' || state.place !== 'roam') return;
    if (player.bike) { throwRider([Math.sin(state.heading) * state.speed, 0, Math.cos(state.heading) * state.speed]); return; }
    const h = state.heading, side = (player.width || .95) + .35, lx = Math.cos(h) * side, lz = -Math.sin(h) * side;   // the left (driver's) side
    const x = state.x + lx, z = state.z + lz, v = state.speed * .85;
    const rag = makeRagdoll(x, z, h, gy(x, z) + .5); strike(rag, Math.sin(h) * v + Math.cos(h) * 1.5, Math.cos(h) * v - Math.sin(h) * 1.5, .9);
    const user = { rag, rig: fallBody() }; user.slot = ragdolls.take(user, riderOutfit);
    thrown = { user, t: 0, car: true }; player.cabin.setView(false);
    audio.sfx?.('thump', .8);
  }
  function clearThrown() {
    if (!thrown) return;
    ragdolls.release(thrown.user.slot);
    thrown = null;
  }
  function updateThrown(dt) {
    if (!thrown) return;
    const { user } = thrown; thrown.t += dt;
    stepRagdoll(user.rag, Math.min(dt, 1 / 30), wallsAt); ragdolls.draw(user.slot, user.rag);
    if (state.mode === 'driving' && !thrown.car) { state.speed *= Math.exp(-3 * dt); state.vLat = 0; }   // the riderless bike slides to a stop (a car rolls on)
    if (user.rag.still > .35 || thrown.t > 5.2) {                              // a moment lying still, then about a second to get up
      const pel = user.rag.p[RAGDOLL.I.pelvis], wasCar = thrown.car, from = user.rig.snapshot(); clearThrown();
      const top = user.rag.p[RAGDOLL.I.neck], faceX = top[0] - pel[0], faceZ = top[2] - pel[2];   // get up facing the way the body lies
      if (!wasCar) state.speed = 0; phase2.ejectTo(pel[0], pel[2], Math.hypot(faceX, faceZ) > .15 ? Math.atan2(faceX, faceZ) : state.heading, from);
    }
  }
  const scare = (x, z, secs = 8) => { panic.x = x; panic.z = z; panic.until = performance.now() / 1000 + secs; };
  function updateWalkers(dt, t) {
    for (const w of walkers) {
      if (state.place !== 'roam') { w.e.enabled = false; w.rig.root.enabled = false; if (w.rag) { ragdolls.release(w.slot); w.rag = null; } continue; }
      if (w.rag) {
        // struck: the body flies, tumbles and settles; after lying still a while (or once far away) it is cleared
        stepRagdoll(w.rag, Math.min(dt, 1 / 30), wallsAt); ragdolls.draw(w.slot, w.rag);
        const pel = w.rag.p[RAGDOLL.I.pelvis];
        // knocked down (a punch, a slow bump): after lying still a moment they get up where they lie and run off
        if (w.knocked && w.rag.settled && w.rag.still > 2.2 && w.w) {
          const from = w.rig.snapshot(), neck = w.rag.p[RAGDOLL.I.neck];
          w.riseYaw = Math.atan2(neck[0] - pel[0], neck[2] - pel[2]);                  // up facing the way they lie, then turn away
          ragdolls.release(w.slot); w.rag = null; w.knocked = false;
          const p0 = walkPose(w.w, w.s), rx0 = -Math.cos(p0.heading), rz0 = Math.sin(p0.heading), lat0 = w.side + (w.dodge || 0);
          w.ox = pel[0] - (p0.x + rx0 * lat0); w.oz = pel[2] - (p0.z + rz0 * lat0); scare(pel[0], pel[2], 12); w.fleeing = true;
          w.rising = ACTIONS.rise.time; w.rig.play('rise'); w.rig.blendFrom(from);   // up off the ground first, then away
          continue;
        }
        if ((w.rag.settled && w.rag.still > 7) || w.rag.age > 20 || Math.hypot(pel[0] - state.x, pel[2] - state.z) > 260) { ragdolls.release(w.slot); w.rag = null; w.w = null; w.knocked = false; }
        continue;
      }
      const H0 = here(), far = w.w && Math.hypot(w.x - H0.x, w.z - H0.z) > 230;
      if (!w.w || far) {
        // a walkway within 60-200 m (or anywhere near) that is not right in front of the car
        const cands = walks.filter(k => { const m = k.pts[Math.floor(k.pts.length / 2)], d = Math.hypot(m[0] - H0.x, m[1] - H0.z); return d > 50 && d < 200; });
        if (!cands.length) { w.e.enabled = false; w.rig.root.enabled = false; continue; }
        w.w = cands[Math.floor(Math.random() * cands.length)]; w.s = Math.random() * w.w.L; w.dir = Math.random() < .5 ? 1 : -1; w.side = (Math.random() - .5) * 1.2;
      }
      // v110.44 panic (an explosion, a wreck, someone hit, a police chase close by): run away along the path
      const scared = panic.until > t && Math.hypot(w.x - panic.x, w.z - panic.z) < 45;
      if (scared && !w.fleeing) { const a = walkPose(w.w, Math.min(w.w.L - .5, w.s + 1)), b = walkPose(w.w, Math.max(.5, w.s - 1)); w.dir = Math.hypot(a.x - panic.x, a.z - panic.z) > Math.hypot(b.x - panic.x, b.z - panic.z) ? 1 : -1; }
      w.fleeing = scared;
      w.rising = Math.max(0, (w.rising || 0) - dt);
      if (!w.rising && w.rig.acting) w.rig.play(null);              // out of view while getting up: do not play it late
      w.s += w.dir * w.speed * dt * (scared ? 3.4 : 1) * (w.stagger > 0 || w.rising > 0 ? 0 : 1);
      if (w.s > w.w.L - .5 || w.s < .5) { w.dir *= -1; w.s = Math.max(.5, Math.min(w.w.L - .5, w.s)); }
      const p = walkPose(w.w, w.s), away = p.heading + (w.dir < 0 ? Math.PI : 0);
      let h = away;
      if (w.riseYaw !== undefined) {
        if (!w.rising) w.riseYaw += Math.atan2(Math.sin(away - w.riseYaw), Math.cos(away - w.riseYaw)) * (1 - Math.exp(-9 * dt));
        h = w.riseYaw; if (!w.rising && Math.abs(Math.sin(away - h)) < .03 && Math.cos(away - h) > 0) w.riseYaw = undefined;
      }
      const rx = -Math.cos(p.heading), rz = Math.sin(p.heading);
      // step aside from the car (pedestrians are never hit)
      const dx = p.x + rx * w.side - state.x, dz = p.z + rz * w.side - state.z, d = Math.hypot(dx, dz);
      // step aside from an approaching car at a human sidestep (2.6 m/s): a slow car is always avoided, a fast one may not be
      if (d < 9 && Math.abs(state.speed) > .5) w.dodge = Math.max(-3.2, Math.min(3.2, w.dodge + dt * 2.6 * Math.sign(dx * rx + dz * rz || 1)));
      else w.dodge *= Math.exp(-dt * .8);
      const lat = w.side + w.dodge;
      // an offset off the path (a stagger from a punch, getting up where they fell) that eases back onto it
      const ease = Math.exp(-dt * (w.stagger > 0 || w.rising > 0 ? 0 : .9)); w.stagger = Math.max(0, (w.stagger || 0) - dt);
      w.ox = (w.ox || 0) * ease; w.oz = (w.oz || 0) * ease;
      w.x = p.x + rx * lat + w.ox; w.z = p.z + rz * lat + w.oz;
      if (raster.solid(raster.at(w.x, w.z))) { w.x = p.x; w.z = p.z; w.ox = w.oz = 0; }
      w.e.enabled = true;
      // on the ground (hills and raised sidewalks), facing the way they walk; close by, the articulated walk cycle
      const wy = gy(w.x, w.z) + (world.relief ? world.relief.heightAt(w.x, w.z) : 0), pace = w.rising > 0 ? 0 : w.speed * (w.fleeing ? 3.4 : 1);
      w.phase += pace * dt * (pace > 3 ? 2.3 : 4.4);
      const cam = camera.getPosition(), near = Math.hypot(cam.x - w.x, cam.z - w.z) < 55;
      w.e.setPosition(w.x, wy, w.z); w.e.setEulerAngles(0, h * degrees, 0); w.e.render.enabled = !near;
      w.rig.root.enabled = near; if (near) { w.rig.root.setPosition(w.x, wy, w.z); w.rig.root.setEulerAngles(0, h * degrees, 0); w.rig.pose(w.phase, pace, { dt }); }
      // hit by the player's car (its outline, 0.3 m of body radius): a ragdoll thrown with the car's velocity
      if (Math.abs(state.speed) > 2.5 && !((state.jet?.alt || 0) > 1.4)) {
        const fx = Math.sin(state.heading), fz = Math.cos(state.heading), ox = w.x - state.x, oz = w.z - state.z;
        const along = ox * fx + oz * fz, side = ox * fz - oz * fx;
        if (Math.abs(along) < player.length / 2 + .3 && Math.abs(side) < player.width + .3) {
          hitWalker(w, fx * state.speed + fz * (state.vLat || 0), fz * state.speed - fx * (state.vLat || 0), h);
          state.speed *= .94; state.lastImpact = Math.max(state.lastImpact || 0, Math.abs(state.speed) * 260);
        }
      }
    }
  }
  // district traffic: the I-95 rigs, driven on the street graph
  // a recycled traffic car comes back undamaged (its shared body meshes back, health full)
  function fixTraffic(c) { c.rig.recycle?.(); c.health = 1; c.wrecked = false; c.majorHit = false; phase2?.forget(c); c.dynamic = false; effects.end('wreck' + c.index); }
  function seedDistrict() {
    traffic.forEach(fixTraffic);
    const active = traffic.slice(0, trafficCount); active.forEach(c => { c.x = c.z = undefined; }); streets.setFleet(active);   // spawn spacing
    traffic.forEach((c, i) => {
      if (i >= trafficCount) { c.entity.enabled = c.shadow.enabled = false; return; }
      streets.place(c, state, 40, 320); c.entity.enabled = c.shadow.enabled = true;
    });
  }
  function driveDistrict(dt, t) {
    const active = traffic.slice(0, trafficCount);
    streets.update(active, dt, t, state);
    for (const c of active) {
      if (c.theftHeld) continue;
      if (c.dynamic) {
        slide(c, dt);
        c.stopped = Math.hypot(c.vx, c.vz) < .4 ? (c.stopped || 0) + dt : 0;
        if (raster.solid(raster.at(c.x, c.z))) { c.vx = c.vz = 0; c.w = 0; }
      }
      const H1 = here(), d = Math.hypot(c.x - H1.x, c.z - H1.z);
      if (c.recycle || d > 420 || (c.dynamic && c.stopped > 6 && d > (c.wrecked ? 150 : 40))) { c.recycle = false; fixTraffic(c); streets.place(c, here(), 160, 380); }
    }
  }
  function slide(c, dt) {
    const f = [Math.sin(c.heading), Math.cos(c.heading)], sd = [f[1], -f[0]];
    let cf = c.vx * f[0] + c.vz * f[1], cl = c.vx * sd[0] + c.vz * sd[1];
    cf -= Math.sign(cf) * Math.min(Math.abs(cf), 4.5 * dt); cl -= Math.sign(cl) * Math.min(Math.abs(cl), 8 * dt);
    c.vx = f[0] * cf + sd[0] * cl; c.vz = f[1] * cf + sd[1] * cl;
    c.w -= Math.sign(c.w) * Math.min(Math.abs(c.w), .9 * dt);
    c.x += c.vx * dt; c.z += c.vz * dt; c.heading += c.w * dt; c.speed = Math.max(0, cf);
    c.wheelTravel += Math.max(0, cf) * dt;
  }
  let trafficCount = Number(byId('traffic').value);

  // ---- state
  const state = { mode: 'garage', place: 'garage', view: 'chase', ...initialVehicle({ x: GX, z: GZ, heading: 0 }) };
  let phase2 = null, activities = null;   // activities: grove-activities-page.mjs (Claude activity slice)   // on foot, police, map, buildings (grove-phase2.mjs), installed once everything it uses exists
  // v110.43 elevation: the ground height in the free-roam district (0 in the garage room and on the endless I-95); things
  // on the ground sit on it and tilt with its slope (pitch along the heading, roll across it)
  const gy = (x, z) => state.place === 'roam' ? terrain.at(x, z) : 0;
  function onGround(e, x, z, heading, y0 = .018) {
    e.setPosition(x, gy(x, z) + y0, z); e.setEulerAngles(0, heading * degrees, 0);
    if (state.place === 'roam') e.rotateLocal(-Math.atan(terrain.grade(x, z, heading)) * degrees, 0, -Math.atan(terrain.bank(x, z, heading)) * degrees);
  }
  // parked in your bay (or being turned to face the ramp): showroom orbit camera, bay panel, no driving controls
  const inBay = () => state.place === 'garage' && (state.mode === 'garage' || state.mode === 'leaving');
  let lastParked = null;
  let lastFoot = null;
  const syncParked = () => { const p = inBay(); if (p !== lastParked) { lastParked = p; document.body.classList.toggle('in-bay', p); }
    const f = state.mode === 'onfoot'; if (f !== lastFoot) { lastFoot = f; document.body.classList.toggle('on-foot', f);
      for (const [k, car, foot] of [['handbrake', 'Drift', 'Run'], ['gas', 'Gas', 'Walk'], ['lift', 'Lift', 'Jump'], ['boost', 'Boost', 'Punch']]) { const b = document.querySelector(`.touch-pedals [data-drive="${k}"]`); if (b) b.textContent = f ? foot : car; } } };   // v110.45: touch controls on foot too
  // up on the jets the car clears whatever is lower than it (walls, cars' paths, roofs it is above, the bay) and drives
  // on air; anything taller still stops it, and outside the map stays closed at any height
  const AIR = { ...SURFACE[S.ROAD], name: 'air' }, ROOF = { ...SURFACE[S.PAVE], name: 'roof' };
  const jetSurfaceAt = (x, z) => {
    const c = raster.codeAt(x, z), j = state.jet;
    if (world.props.hit(x, z, j ? j.alt : 0)) return POST;
    if (!j || j.alt <= 0 || c === S.OUT) return SURFACE[c];
    const top = jetFloor(x, z);
    if (j.alt >= top - .05) return j.alt > top + .1 ? AIR : top > .6 ? ROOF : SURFACE[c];
    return SURFACE[c];
  };
  const WALL = SURFACE[S.BUILDING], FLOOR = { ...SURFACE[S.PAVE], name: 'concrete' };
  const garageSurface = (x, z) => showroom.solidAt(x, z) ? WALL : FLOOR;
  // v110.47 (QA): thin solids as exact shapes against the car's rectangle, in their height band (grove-colliders box())
  const obstacle = (x, z, h, B, L) => { const alt = state.jet ? state.jet.alt : 0; return world.props.box(x, z, h, B, L, alt, alt + (player.bounds?.max?.[1] || 1.35)); };
  const vehicle = () => Object.assign(player, { world: { surfaceAt: state.place === 'highway' ? highwaySurface : state.place === 'garage' ? garageSurface : hasJets() ? jetSurfaceAt : surfaceAt,
    obstacle: state.place === 'roam' ? obstacle : state.place === 'highway' && state.jet ? (x, z, h, B, L) => highwayObstacle(x, z, h, B, L, state.jet.alt, state.jet.alt + (player.bounds?.max?.[1] || 1.35)) : null } });
  const RUN_KEY = 'tokyo-slipstream-grove-i95-run', GARAGE_HINT = byId('startHint').textContent;
  const run = { score: 0, combo: 0, comboT: 0, best: 0, distance: 0, startZ: 0 };
  try { const saved = JSON.parse(localStorage.getItem(RUN_KEY) || 'null'); if (saved && Number.isFinite(saved.best)) { run.best = saved.best; run.last = saved.last; } } catch {}
  const lap = { idx: 0, on: false, checkpoints: 0, last: null, best: null, current: null };
  const T = design.track, trackLen = []; { let a = 0; T.center.forEach((p, i) => { if (i) a += Math.hypot(p[0] - T.center[i - 1][0], p[1] - T.center[i - 1][1]); trackLen.push(a); }); }

  // ---- input
  const keys = new Map(), touches = new Map();
  const stick = { id: null, x: 0, y: 0 }, joystick = byId('driveStick');
  const free = { enabled: false, yaw: 0, pitch: 0, position: new pc.Vec3() };
  const mouseLook = { yaw: 0, pitch: 0, drag: null, releasedAt: 0 };
  const orbit = { yaw: .6, pitch: .22, dist: 7.5, drag: null, lastInput: 0 };
  let lookDrag = null;
  let auto = null;      // test autopilot input (localhost debug hook)
  const isPressed = k => { for (const a of keys.values()) if (a === k) return true; for (const a of touches.values()) if (a === k) return true; return false; };
  const driveKeys = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'reverse', ArrowDown: 'reverse', Space: 'lift', ShiftLeft: 'handbrake', ShiftRight: 'handbrake', KeyA: 'left', ArrowLeft: 'arrowLeft', KeyD: 'right', ArrowRight: 'arrowRight', KeyQ: 'lookLeft', KeyE: 'lookRight', KeyB: 'boost' };
  const freeKeys = { KeyW: 'freeForward', KeyS: 'freeBack', KeyA: 'freeLeft', KeyD: 'freeRight', KeyQ: 'freeDown', KeyE: 'freeUp', ArrowDown: 'freeDown', ArrowUp: 'freeUp', ShiftLeft: 'freeFast', ShiftRight: 'freeFast' };
  const input = () => auto || {
    steer: clamp(Number(isPressed('right') || (!jetArrows() && isPressed('arrowRight'))) - Number(isPressed('left') || (!jetArrows() && isPressed('arrowLeft'))) + stick.x, -1, 1),
    gas: isPressed('gas') ? 1 : Math.max(0, stick.y), handbrake: isPressed('handbrake') || (!hasJets() && isPressed('lift')),
    reverse: isPressed('reverse') ? 1 : Math.max(0, -stick.y), boostReq: isPressed('boost')
  };
  // the Roadster's jets (v109): Space lifts; Q/E (and the arrows while lifting or up) roll
  const hasJets = () => player?.carId === 'roadster';
  const jetArrows = () => hasJets() && (isPressed('lift') || airborne(state));
  const clearInput = () => {
    keys.clear(); touches.clear(); stick.id = null; setStick(0, 0);
    lookDrag = mouseLook.drag = orbit.drag = null;
  };
  const help = byId('helpModal'), bigMap = byId('bigMap');
  const overlayOpen = () => !help.hidden || !bigMap.hidden;
  let pointerLocked = false, releasingPointer = false, paused = false;
  const inPlay = () => state.mode === 'driving' || state.mode === 'onfoot' || state.mode === 'leaving' || free.enabled;
  let activeMenuState;
  const syncGameMenu = () => {
    const next = paused ? 'paused' : inPlay() ? 'active' : 'idle';
    if (next !== activeMenuState) {
      activeMenuState = next;
      document.body.classList.toggle('game-active', next === 'active');
      document.body.classList.toggle('game-paused', next === 'paused');
    }
  };
  function clearOverlayInput() {
    clearInput();
    if (document.pointerLockElement === canvas) {
      releasingPointer = true;
      document.exitPointerLock();
    }
  }
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (pointerLocked && !locked && !releasingPointer) setPaused(true);
    pointerLocked = locked;
    if (!locked) releasingPointer = false;
  });
  for (const panel of [help, bigMap]) panel.addEventListener('game-overlay-open', clearOverlayInput);
  function setStick(x, y) { stick.x = x; stick.y = y; joystick.style.setProperty('--stick-x', x * 28 + 'px'); joystick.style.setProperty('--stick-y', y * -28 + 'px'); }

  // ---- tuning sliders (same as the Bayshore run)
  {
    const T2 = handlingTuning, clampS = v => clamp(v, -1, 1);
    const sensFromS = s => 10 * Math.pow(10, s), sFromSens = v => clampS(Math.log10(v / 10));
    const rampFromS = s => s >= 0 ? -3 + 4 * s : -3 + 6 * s, sFromRamp = r => clampS(r >= -3 ? (r + 3) / 4 : (r + 3) / 6);
    const fmt = d => (d < 1 ? d.toFixed(2) : d.toFixed(1)).replace(/\.?0+$/, '');
    const sens = byId('steeringSlider'), ramp = byId('steerRampSlider'), brake = byId('brakeSlider'), drift = byId('driftSlider'), spin = byId('spinSlider');
    const word = v => v < .05 ? 'OFF' : v < .3 ? 'LOW' : v < .45 ? 'MILD' : v < .56 ? 'DEFAULT' : v < .8 ? 'LOOSE' : 'WILD';
    const show = () => {
      const d = T2.steeringSensitivity / 10, r = sFromRamp(T2.steerRamp);
      byId('steeringSettingValue').value = fmt(d) + '× · ' + (d < .3 ? 'VERY LOW' : d < .75 ? 'LOW' : d < 1.35 ? 'DEFAULT' : d < 3.5 ? 'HIGH' : 'EXTREME');
      byId('steerRampValue').value = fmt(Math.pow(10, -r)) + '× · ' + (r < -.6 ? 'EXTREME' : r < -.15 ? 'SNAPPIER' : r < .15 ? 'DEFAULT' : r < .6 ? 'SMOOTH' : 'GRADUAL');
      byId('driftSettingValue').value = Math.round(T2.driftSensitivity * 100) + '% · ' + word(T2.driftSensitivity);
      byId('spinSettingValue').value = Math.round(T2.spinSensitivity * 100) + '% · ' + word(T2.spinSensitivity);
      byId('brakeSettingValue').value = Math.round(T2.brakeForce * 100) + '% · ' + (T2.brakeForce < .8 ? 'SOFT' : T2.brakeForce > 1.6 ? 'RACE' : 'STOCK');
    };
    sens.value = String(sFromSens(T2.steeringSensitivity)); ramp.value = String(sFromRamp(T2.steerRamp)); brake.value = String(T2.brakeForce);
    drift.value = String(T2.driftSensitivity); spin.value = String(T2.spinSensitivity);
    sens.addEventListener('input', () => { T2.steeringSensitivity = sensFromS(clampS(sens.valueAsNumber)); show(); saveHandlingTuning(); });
    ramp.addEventListener('input', () => { T2.steerRamp = rampFromS(clampS(ramp.valueAsNumber)); show(); saveHandlingTuning(); });
    drift.addEventListener('input', () => { T2.driftSensitivity = drift.valueAsNumber; show(); saveHandlingTuning(); });
    spin.addEventListener('input', () => { T2.spinSensitivity = spin.valueAsNumber; show(); saveHandlingTuning(); });
    brake.addEventListener('input', () => { T2.brakeForce = brake.valueAsNumber; show(); saveHandlingTuning(); });
    show();
  }
  const drivingBar = document.querySelector('.driving');
  const syncDrivingHeight = () => document.body.style.setProperty('--driving-height', drivingBar.offsetHeight + 'px');
  new ResizeObserver(syncDrivingHeight).observe(drivingBar); syncDrivingHeight();
  function resize() {
    const scale = Number(byId('resolution').value) * window.devicePixelRatio;
    app.setCanvasResolution(pc.RESOLUTION_FIXED, Math.max(1, Math.round(canvas.clientWidth * scale)), Math.max(1, Math.round(canvas.clientHeight * scale)));
  }

  // ---- garage UI: live car swap
  const carSel = byId('carSelect'), paintSel = byId('paintSelect'), special = byId('editionToggle');
  const fillCars = () => { carSel.innerHTML = Object.entries(GARAGE).filter(([id]) => canUseCar(id)).map(([id, e]) => `<option value="${id}">${e.name}</option>`).join(''); carSel.value = player.choice.id; };
  paintSel.innerHTML = Object.keys(PAINTS).map(k => `<option value="${k}">${k[0].toUpperCase() + k.slice(1)}</option>`).join('');
  // the car's saved customization (garage-tune.mjs): looks are part of the build (choice), upgrades are applied live
  let mods = garageMods(player.choice.id); if (!mods.paint) mods.paint = player.choice.paint;
  function applyTune() {
    if (!('basePerf' in player)) player.basePerf = player.perf ?? null;
    const t = mods.tune, cls = CLASS_OF[player.carId] || 'road';
    player.perf = tunedPerf(player.basePerf, t);
    player.suspTune = suspOverrides(CHASSIS[cls] || CHASSIS.road, t.susp); player.susp = null;   // rebuilt with the new springs next frame
    player.rideDrop = rideDrop(t.susp);
  }
  const visualOf = (id, m, special) => ({ id, paint: m.paint, special: !!special && id !== 'rennsport', rims: m.rims, trim: m.trim, brakes: m.tune.brakes >= 2 ? 2 : m.tune.brakes });
  let savedAt = 0, devSelection = false;
  function commitMods(patch, rebuild = true) {
    if (state.place !== 'garage' || !canUseCar(player.choice.id)) return;
    const price = dev.allCars ? 0 : Object.entries(patch.tune || {}).reduce((sum, [part, stage]) => sum + upgradeCost(mods, part, stage), 0);   // v110.72: each stage is paid for once
    if (price && !career.charge(price)) { showBanner('Upgrade costs ' + dollars(price), '', 2.5); return; }
    const tune = { ...mods.tune, ...(patch.tune || {}) }; mods = { ...mods, ...patch, tune, owned: Object.fromEntries(Object.keys(tune).map(k => [k, Math.max(tune[k], mods.owned?.[k] || 0)])) };
    if (dev.allCars) devMods.set(player.choice.id, mods);
    else { saveMods(storage, player.choice.id, mods); savedAt = performance.now(); }
    const next = visualOf(player.choice.id, mods, player.choice.special);
    if (rebuild && JSON.stringify(next) !== JSON.stringify(player.choice)) swapCar(next); else { applyTune(); syncGarageUI(); }
  }
  function syncGarageUI() {
    const c = player.choice; fillCars(); special.checked = c.special;
    if (!PAINTS[c.paint]) { if (!paintSel.querySelector('option[value="custom"]')) paintSel.insertAdjacentHTML('beforeend', '<option value="custom">Custom</option>'); paintSel.value = 'custom'; }
    else paintSel.value = c.paint;
    const edition = globalThis.VehicleModels?.editions?.[c.id];
    special.closest('label').hidden = c.id === 'rennsport' || !edition || GARAGE[c.id].noEdition;
    if (edition) byId('editionName').textContent = GARAGE[c.id].editionName || edition.name;
    paintSel.closest('label').hidden = c.id === 'rennsport' || c.special;
    byId('garageSummary').textContent = GARAGE[c.id].name.split(' ').slice(0, 2).join(' ');
    bay.sync();
  }
  function swapCar(choice, remember = true) {
    devSelection = dev.allCars;
    if (remember && !dev.allCars) try { localStorage.setItem(CAR_KEY, JSON.stringify({ id: choice.id, paint: choice.paint, special: choice.special })); } catch {}
    const cockpit = state.view === 'cockpit';
    // Cars are kept (hidden) rather than destroyed: the vehicle builder shares wheel meshes between builds, so a
    // destroyed car would take meshes the next one still uses. Re-picking a car shows the kept one instantly.
    player.cabin.setView(false);
    app.scene.layers.remove(player.cabin.layer);
    player.root.enabled = false;
    const key = JSON.stringify(choice);
    player = playerCache.get(key) || buildPlayer(app, atmosphere.layer, choice);
    playerCache.set(key, player); garagePlayer = player;
    if (!app.scene.layers.layerList.includes(player.cabin.layer)) app.scene.layers.insertOpaque(player.cabin.layer, app.scene.layers.layerList.length);
    player.root.enabled = true; player.repair?.(); if (player.rider) player.rider.away = false;
    setCameraLayers();
    player.cabin.setView(cockpit && state.mode !== 'garage');
    playerShadow.setLocalScale(player.width * 1.3, 1, player.length * .58);
    const wasStarted = !!audio.started;
    audio.close(); audio = buildAudio(engineFor(player.carId, player.special));
    if (wasStarted) { audio.start(); audio.started = true; }
    state.damage = 0; state.alignment = 0; state.enginePower = 1; state.damageGrip = 1;
    applyTune();
    syncGarageUI();
    swaps++;
  }
  let swaps = 0;
  // v110.44 cars you take on foot (grove-phase2.mjs): a traffic-style rig driven with the same physics; no cockpit
  // interior (the cockpit view sits at the driver's seat of its body). setPlayer swaps without rebuilding.
  let garagePlayer = player;
  const stubLayer = new pc.Layer({ name: 'No cockpit' }); app.scene.layers.insertOpaque(stubLayer, app.scene.layers.layerList.length);
  function setPlayer(next) {
    if (next === player) return;
    const cockpit = state.view === 'cockpit';
    player.cabin.setView(false);
    if (player.cabin.layer !== stubLayer) app.scene.layers.remove(player.cabin.layer);
    player = next; if (!player.stolen && !player.loaner) garagePlayer = player;
    if (player.cabin.layer !== stubLayer && !app.scene.layers.layerList.includes(player.cabin.layer)) app.scene.layers.insertOpaque(player.cabin.layer, app.scene.layers.layerList.length);
    player.root.enabled = true; setCameraLayers();
    player.cabin.setView(cockpit && state.mode === 'driving');
    playerShadow.setLocalScale(player.width * 1.3, 1, player.length * .58);
    const wasStarted = !!audio.started; audio.close(); audio = buildAudio(engineFor(player.stolen ? (player.style.type === 'sport' ? 'supra' : player.style.type === 'truck' || player.style.type === 'pickup' ? 'raptor' : 'civic') : player.carId, player.special));
    if (wasStarted) { audio.start(); audio.started = true; }
    Object.assign(state, { damage: 0, alignment: 0, enginePower: 1, damageGrip: 1 }); player.susp = null;
  }
  const stolenRigs = new Map();
  function stolenCar(style) {
    const cached = stolenRigs.get(style);
    if (cached) { cached.repair(); cached.choice = garagePlayer.choice; cached.susp = null; cached.root.enabled = true; return cached; }
    const r = trafficRig(app, style), t = style.type, sporty = t === 'sport', heavy = ['truck', 'bus', 'van', 'pickup'].includes(t);
    const stats = { mass: heavy ? 2600 : t === 'suv' ? 2100 : sporty ? 1550 : 1450, power: heavy ? 260000 : sporty ? 380000 : t === 'suv' ? 250000 : t === 'kei' ? 60000 : 150000,
      traction: sporty ? 10 : 8.5, brake: heavy ? 9 : 11, top: heavy ? 150 : sporty ? 280 : t === 'kei' ? 140 : 200 };
    const axles = r.wheels.map(w => w.center[2]);
    Object.assign(r, { stolen: true, carId: t, choice: garagePlayer.choice, entry: { name: t }, special: false, bike: false,
      width: style.width, length: style.length, mass: stats.mass, perf: perfOf(stats), wheelbase: Math.max(...axles) - Math.min(...axles), lockMax: heavy ? .5 : .6,
      cabin: { layer: stubLayer, setView() {}, update() {}, eye: new pc.Vec3(.37, (style.height || 1.45) * .78, .05), lookDrop: .06 }, dent: r.hurt, repair: r.recycle });
    stolenRigs.set(style, r);
    return r;
  }
  // a different car: its own saved paint, wheels, trim and upgrades
  function pickCar(id, remember = true) { if (!canUseCar(id) || !GARAGE[id]) return; mods = garageMods(id); if (!mods.paint) mods.paint = player.choice.paint; swapCar(visualOf(id, mods, false), remember); }
  // v110.47: a car is built when the choice settles (arrowing through the list fired a full rebuild per step)
  let pickT = 0; const pickSoon = id => { clearTimeout(pickT); pickT = setTimeout(() => { if (state.place === 'garage' && state.mode === 'garage' && id !== player.choice.id) pickCar(id); }, 220); };
  carSel.addEventListener('change', () => pickSoon(carSel.value));
  paintSel.addEventListener('change', () => { if (paintSel.value !== 'custom') commitMods({ paint: paintSel.value }); });
  special.addEventListener('change', () => { if (state.place === 'garage' && canUseCar(player.choice.id)) swapCar(visualOf(player.choice.id, mods, special.checked)); });

  // ---- your bay (v110.42): the 3D car on the turntable is the preview; every change is built and saved at once
  const bay = (() => {
    const el = byId('bayPanel'), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const chips = (name, list, cur) => list.map(([v, label, sw]) => `<button type="button" data-${name}="${v}" aria-pressed="${String(v) === String(cur)}"${sw ? ` style="--sw:${sw}"` : ''}>${sw ? '<i></i>' : ''}${esc(label)}</button>`).join('');
    const bar = (label, v, max, txt) => `<div class="bay-stat"><span>${label}</span><b style="--v:${Math.max(4, Math.min(100, v / max * 100)).toFixed(1)}%"><i></i></b><em>${txt}</em></div>`;
    function render() {
      const c = player.choice, e = GARAGE[c.id], D = player.damageState?.(), PF = player.perf, B = player.basePerf ?? null;
      const top = (PF ? PF.top * 1.03 : 80) * 3.6, kw = (PF ? PF.power : 1) * 478 / 1640 * (e.mass || 1640) | 0;
      const bad = D ? Object.values(D.panels || {}).filter(p => p.state && p.state !== 'ok').length : 0, eng = D ? Math.round((D.engine ?? 1) * 100) : 100;
      const damaged = bad > 0 || eng < 100 || (D?.susp || []).some(v => v < 1);
      const paintable = c.id !== 'rennsport' && !c.special, looks = !e.bike;
      const forSale = Object.entries(GARAGE).filter(([id, item]) => !canUseCar(id) && (!item.secret || batUnlocked()));
      const left = dev.allCars ? [] : upgradesLeft(mods, k => e.bike && k === 'susp'), goal = (kind, g) => g ? `<span>${kind}: ${esc(g.name)} · ${dollars(g.price)} · ${g.need ? dollars(g.need) + ' to go' : 'you can buy this now'}</span>` : '';
      const goals = goal('Next upgrade', nextGoal(career.cash, left)) + goal('Next car', nextGoal(career.cash, forSale.map(([id, item]) => ({ name: item.name, price: carPrice(id, item) }))));
      const stages = k => UPGRADES[k].map((u, i) => { const cost = dev.allCars ? 0 : upgradeCost(mods, k, i); return [i, u.name + (cost ? ' · ' + dollars(cost) : !dev.allCars && i && i !== mods.tune[k] ? ' · owned' : '')]; });
      const inventory = forSale.map(([id, item]) => `<option value="${id}">${esc(item.name)} · ${dollars(carPrice(id, item))}</option>`).join('');
      el.innerHTML = `<header><small>YOUR CAR · BALANCE ${dollars(career.cash)}</small><b>${esc(e.name)}</b><span class="bay-saved" ${!dev.allCars && savedAt && performance.now() - savedAt < 2500 ? '' : 'hidden'}>Saved ✓</span></header>
        ${goals ? `<div class="bay-goals">${goals}</div>` : ''}
        <label class="bay-row"><span>Car</span><select data-car aria-label="Car">${carSel.innerHTML}</select></label>
        ${paintable ? `<div class="bay-row"><span>Paint</span><div class="bay-chips swatches">${chips('paint', Object.entries(PAINTS).map(([k, v]) => [k, k[0].toUpperCase() + k.slice(1), v]), c.paint)}<label class="bay-custom" style="--sw:${paintHex(c.paint)}"><i></i>Custom<input type="color" data-custom value="${/^#/.test(paintHex(c.paint)) ? paintHex(c.paint) : '#c8d3d2'}" aria-label="Custom paint"></label></div></div>` : `<p class="bay-note">${c.id === 'rennsport' ? 'Rennsport: its race livery stays on.' : 'Special edition: its own finish.'}</p>`}
        <div class="bay-row"><span>Wheels</span><div class="bay-chips swatches">${chips('rims', Object.entries(RIMS).map(([k, r]) => [k, r.name, r.colors ? r.colors.spokeFace : '#454b52']), c.rims)}</div></div>
        ${looks ? `<div class="bay-row"><span>Trim</span><div class="bay-chips">${chips('trim', Object.entries(TRIMS).map(([k, t]) => [k, t.name]), c.trim)}</div></div>` : ''}
        ${Object.keys(UPGRADES).filter(k => !(e.bike && k === 'susp')).map(k => `<div class="bay-row"><span>${UPGRADE_LABEL[k]}</span><div class="bay-chips seg">${chips('up-' + k, stages(k), mods.tune[k])}</div></div><p class="bay-effect">${esc(UPGRADE_LABEL[k])}: ${esc(UPGRADES[k].map((u, i) => i ? u.name + ' ' + upgradeEffect(k, i) : '').filter(Boolean).join(' · '))}</p>`).join('')}
        ${inventory ? `<label class="bay-row"><span>For sale</span><select data-inventory aria-label="Car for sale">${inventory}</select></label><div class="bay-repair"><span>Each upgrade stage is paid for once. Refitting a part you own is free.</span><button type="button" data-buy>Buy car</button></div>` : ''}
        <div class="bay-stats">${bar('Power', kw, 1300, kw + ' kW')}${bar('Top speed', top, 560, Math.round(top) + ' km/h')}${bar('Grip', PF ? PF.grip : 1, 1.6, '×' + (PF ? PF.grip : 1).toFixed(2))}${bar('Braking', PF ? PF.brake : 1, 1.5, '×' + (PF ? PF.brake : 1).toFixed(2))}</div>
        <div class="bay-repair ${damaged ? 'bad' : ''}"><span>${damaged ? `Damage: ${bad} panel${bad === 1 ? '' : 's'} · engine ${eng}%` : 'No damage'}</span><button type="button" data-repair ${damaged ? '' : 'disabled'}>Repair · free</button></div>
        <p class="bay-note">${esc(modsSummary(mods))} · ${dev.allCars ? 'temporary dev setup' : 'saved for this car'}</p>`;
      el.querySelector('[data-car]').value = c.id;
    }
    el.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if ('buy' in b.dataset) {
        const id = el.querySelector('[data-inventory]').value, item = GARAGE[id];
        if (!item || (item.secret && !batUnlocked())) return;
        const price = carPrice(id, item);
        if (career.buyCar(id, price)) { pickCar(id); showBanner('Car purchased', item.name, 2.5); }
        else showBanner('Car costs ' + dollars(price), '', 2.5);
      } else if (b.dataset.paint) commitMods({ paint: b.dataset.paint });
      else if (b.dataset.rims) commitMods({ rims: b.dataset.rims });
      else if (b.dataset.trim) commitMods({ trim: b.dataset.trim });
      else if ('repair' in b.dataset) { player.repair?.(); effects.end('engine'); Object.assign(state, { damage: 0, alignment: 0, enginePower: 1, damageGrip: 1 }); savedAt = 0; render(); damageHud(player.damageState?.() || { panels: {}, susp: [1], engine: 1 }); }
      else for (const k of Object.keys(UPGRADES)) if (b.dataset['up-' + k] !== undefined || b.getAttribute('data-up-' + k) !== null) commitMods({ tune: { [k]: Number(b.getAttribute('data-up-' + k)) } });
    });
    el.addEventListener('change', ev => {
      if (ev.target.matches('[data-car]')) pickSoon(ev.target.value);
      else if (ev.target.matches('[data-custom]')) commitMods({ paint: ev.target.value.toLowerCase() });
    });
    return { sync() { if (!el.hidden) render(); }, show(on) { el.hidden = !on; if (on) render(); }, render };
  })();
  function restoreCareerCar() {
    if (dev.allCars || (!devSelection && !devMods.size && career.owns(player.choice.id))) return;
    devMods.clear();
    savedAt = 0;
    const saved = chosenCar();
    if (!career.owns(saved.id)) { pickCar(STARTER_CAR, false); return; }
    mods = storedMods(saved.id); if (!mods.paint) mods.paint = saved.paint;
    swapCar(saved, false);
  }
  applyTune();
  let typed = '';
  addEventListener('keydown', e => {
    if (e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-9);
    if (typed === 'batbatbat' && !batUnlocked()) { try { sessionStorage.setItem(BAT_KEY, '1'); } catch {} fillCars(); byId('stateTitle').textContent = 'Batmobile unlocked'; }
  });
  syncGarageUI();

  // ---- places
  const fade = byId('fade');
  function flash() { fade.style.transition = 'none'; fade.style.opacity = '1'; requestAnimationFrame(() => { fade.style.transition = ''; fade.style.opacity = '0'; }); }
  function place(name) {
    if (paused) setPaused(false);
    if (free.enabled) toggleFree();
    if (!bigMap.hidden) phase2?.toggleMap(false);
    lap.on = false;
    lap.current = null;
    state.place = name;
    world.setVisible(name === 'roam'); highway.setVisible(name === 'highway'); showroom.setVisible(name === 'garage');
    if (phase2) phase2.interiorRoot.enabled = name === 'interior';
    // the residents' garage is indoors: no sun shadows (cascade acne blotched the paint at some showroom angles)
    sun.light.castShadows = name !== 'garage';
    state.jet = null; showFlightUI(false);
    for (const c of traffic) { c.entity.enabled = false; c.shadow.enabled = false; c.dynamic = false; }
    for (const w of walkers) { w.e.enabled = false; w.rig.root.enabled = false; if (w.rag) { ragdolls.release(w.slot); w.rag = null; w.slot = null; w.w = null; } }
    for (const c of parked) { c.entity.enabled = c.shadow.enabled = false; c.slot = null; }
    signals.root.enabled = name === 'roam';
    effects.clear(); dust.clear(); byId('banner').hidden = true; bannerT = 0;
    document.body.classList.toggle('in-garage', name === 'garage');      // in the room (driving or parked); in-bay: parked
    byId('minimap').hidden = name !== 'roam';
    byId('placeName').textContent = name === 'garage' ? 'Garage' : name === 'highway' ? 'I-95 North' : name === 'interior' ? (phase2?.inside?.name || 'Inside') : 'The Grove';
    app.scene.fog.end = name === 'highway' ? 900 : 640;
    chaseYaw = null;
    flash();
  }
  function setPose(x, z, heading, speed = 0) {
    Object.assign(state, initialVehicle({ x, z, heading }), { speed, contactGrace: 0, damage: state.damage || 0, alignment: state.alignment || 0, jet: null });
    showFlightUI(false);
  }
  function buyStarter() {
    const price = carPrice(STARTER_CAR, GARAGE[STARTER_CAR]);
    if (career.buyCar(STARTER_CAR, price)) {
      enterGarage();
      showBanner('Your first car', GARAGE[STARTER_CAR].name, 3);
    } else showBanner('Civic Type R costs ' + dollars(price), '', 2.5);
  }
  function enterGarage() {
    if (!career.garage || !career.owns(STARTER_CAR)) return;
    clearThrown();
    phase2?.onGarage();
    restoreCareerCar();   // Bayshore shares the saved selection, which may not be owned in The Grove
    if (player.rider) { player.rider.away = false; player.rider.enabled = true; state.bikeDown = false; }   // v110.64
    player.root.enabled = true;
    playerShadow.enabled = true;                                   // your own car back, police called off
    place('garage'); state.mode = 'garage';
    setPose(GX, GZ, 0);
    // the garage repairs the car: panels back on, dents out, debris cleared, engine and suspension restored
    player.repair?.(); effects.end('engine'); state.damage = 0; state.alignment = 0; state.enginePower = 1; state.damageGrip = 1; damageHud(player.damageState?.() || { panels: {}, susp: [1], engine: 1 });
    player.cabin.setView(false);
    byId('startPanel').hidden = false; byId('stateTitle').textContent = 'Garage'; byId('startHint').textContent = GARAGE_HINT;
    byId('start').textContent = 'Drive out'; byId('start').disabled = false;
    byId('runHud').hidden = true; byId('banner').hidden = true;
    clearInput(); bayMove = null; bay.show(true);
  }
  // v110.42 drive-in: through the street door and down the ramp tunnel into the room, under your own control; stop on
  // the turntable in your bay to park (the bay opens), or turn round and drive back up the ramp to leave
  function enterGarageDriving(speed = 4) {
    place('garage'); state.mode = 'driving';
    setPose(GX, GZ + showroom.R + 5.2, Math.PI, Math.min(Math.abs(speed), 5));
    byId('startPanel').hidden = true; byId('runHud').hidden = true; bay.show(false);
    player.cabin.setView(state.view === 'cockpit');
    garageCooldown = 2; showBanner('Park on the turntable', '', 2.5);
  }
  // parked: the car eases onto the centre of the turntable, then the bay opens
  let bayMove = null;
  function parkInBay() {
    state.mode = 'garage'; bayMove = { x: state.x, z: state.z, t: 0 }; state.speed = 0; state.vLat = 0; state.yawRate = 0;
    restoreCareerCar();
    player.cabin.setView(false); clearInput();
    byId('startPanel').hidden = false; byId('stateTitle').textContent = 'Garage'; byId('startHint').textContent = GARAGE_HINT;
    byId('start').textContent = 'Drive out'; bay.show(true); byId('banner').hidden = true; bannerT = 0;
    orbit.yaw = state.heading + Math.PI * .8; orbit.lastInput = performance.now();
  }
  // Drive out (button): the turntable turns the car to face the ramp, then it is yours to drive up and out
  function leaveBay() {
    if (state.mode !== 'garage') return;
    state.mode = 'leaving'; bayMove = null; bay.show(false); byId('startPanel').hidden = true;
    audio.start(); audio.started = true;
  }
  function driveOut(speed = 0) {
    place('roam'); bay.show(false);
    const e = design.garage.exit;
    setPose(e.x, e.z, e.heading, Math.min(speed, 6));
    state.mode = 'driving';
    seedDistrict(); assignParking(true);
    byId('startPanel').hidden = true;
    player.cabin.setView(state.view === 'cockpit');
    audio.start(); audio.started = true;
    garageCooldown = 2.5;
  }
  function enterHighway() {
    const speed = Math.max(22, Math.abs(state.speed));
    place('highway');
    setPose(LANES[2], 40, 0, speed);
    Object.assign(run, { score: 0, combo: 0, comboT: 0, distance: 0, startZ: 40, nearMisses: 0 }); HW_SHIFT = 0;
    seedTraffic(true);
    byId('runHud').hidden = false;
  }
  // ---- Roadster jets (v109): updated every frame the Roadster is driven, on the ground or up
  function jetStep(dt, thrust = false) {
    const roll = Number(isPressed('lookRight') || (jetArrows() && isPressed('arrowRight'))) - Number(isPressed('lookLeft') || (jetArrows() && isPressed('arrowLeft'))) + (airborne(state) ? stick.x * 0 : 0);
    const wasUp = airborne(state);
    if (dev.infiniteBoost && state.jet) state.jet.fuel = 100;
    const j = updateJets(state, { lift: isPressed('lift') || auto?.lift, roll: auto?.roll ?? roll, thrust }, dt, { floorAt: state.place === 'roam' ? jetFloor : () => 0 });
    if (airborne(state) !== wasUp) showFlightUI(airborne(state));   // no mode switch: it keeps driving, so held keys stay held
    if (j?.landed) { audio.sfx?.('thump', Math.min(1, j.landed / 12)); j.landed = 0; }   // v110.47: a free-fall landing thumps
    return j;
  }
  function showFlightUI(on) {
    document.body.classList.toggle('flying', !!on); if (on) document.body.classList.remove('can-lift');
    const fh = byId('flightHud'); if (fh) fh.hidden = !on;
  }
  function rebaseHighway() {
    state.z -= PERIOD; run.startZ -= PERIOD; HW_SHIFT++;
    for (const c of traffic) if (c.z !== undefined) c.z -= PERIOD;
    effects.clear(); dust.clear();
  }
  // v110.47: the endless run is a mode of its own: taking the exit ends it and you are back in the garage
  function returnToGrove() {
    const note = endRun(); byId('runHud').hidden = true; enterGarage(); byId('startHint').textContent = note;
  }
  // started from the garage (Endless I-95 button): a fresh run, no police (they stay in The Grove)
  function startEndless() {
    if (state.place !== 'garage') return;
    bay.show(false); phase2?.police.clear(); for (const u of phase2?.police.units || []) u.leaving = true;
    state.mode = 'driving'; byId('startPanel').hidden = true;
    state.speed = 22; enterHighway();
    player.cabin.setView(state.view === 'cockpit');
    audio.start(); audio.started = true;
  }
  let garageCooldown = 0, highwayCooldown = 0, doorOpen = 0;

  // ---- I-95 traffic
  function seedCar(c, z, lane) {
    Object.assign(c, { x: LANES[lane], z, heading: 0, lane, speed: 20 + (3 - lane) * 2.2 + Math.random() * 4, dynamic: false, w: 0, vx: 0, vz: 0, passed: null, stunned: 0, braking: false });
    c.cruise = c.speed;
  }
  function seedTraffic(fresh) {
    traffic.forEach((c, i) => {
      if (i >= trafficCount) { c.entity.enabled = c.shadow.enabled = false; return; }
      seedCar(c, state.z + 60 + i * (900 / Math.max(1, trafficCount)) + Math.random() * 20 - (fresh ? 0 : 0), i % 4);
      c.entity.enabled = c.shadow.enabled = true;
    });
  }
  function driveTraffic(dt) {
    const active = traffic.slice(0, trafficCount);
    for (const c of active) {
      if (c.dynamic) {
        // knocked loose: slides and spins to a stop (then stays as a wreck until recycled)
        const f = [Math.sin(c.heading), Math.cos(c.heading)], sd = [f[1], -f[0]];
        let cf = c.vx * f[0] + c.vz * f[1], cl = c.vx * sd[0] + c.vz * sd[1];
        cf -= Math.sign(cf) * Math.min(Math.abs(cf), 4.5 * dt); cl -= Math.sign(cl) * Math.min(Math.abs(cl), 8 * dt);
        c.vx = f[0] * cf + sd[0] * cl; c.vz = f[1] * cf + sd[1] * cl;
        c.w -= Math.sign(c.w) * Math.min(Math.abs(c.w), .9 * dt);
        c.x += c.vx * dt; c.z += c.vz * dt; c.heading += c.w * dt; c.speed = Math.max(0, cf);
        c.x = clamp(c.x, HX - SHOULDER + 1, HX + SHOULDER - 1);
        c.wheelTravel += Math.max(0, cf) * dt;
        continue;
      }
      let target = c.cruise;
      for (const o of active) {
        if (o === c) continue;
        const ahead = o.z - c.z, side = Math.abs(o.x - c.x);
        if (ahead > 0 && ahead < 60 && side < 2.6) target = Math.min(target, (o.dynamic ? 0 : o.speed) + (ahead - c.length / 2 - o.length / 2 - 4) / 1.4);
      }
      const pa = state.z - c.z;
      if (pa > 0 && pa < 50 && Math.abs(state.x - c.x) < 2.4) target = Math.min(target, Math.max(0, state.speed) + (pa - c.length / 2 - 6) / 1.4);
      target = Math.max(0, target);
      if (c.stunned > 0) { c.stunned -= dt; target = Math.min(target, c.speed); }
      c.braking = target < c.speed - .2;
      c.speed += clamp(target - c.speed, -7.5 * dt, 2.2 * dt);
      c.z += c.speed * dt; c.x += (LANES[c.lane] - c.x) * Math.min(1, dt * 2); c.heading = 0;
      c.wheelTravel += c.speed * dt;
    }
    // recycle: far behind -> ahead, far ahead (player slower) -> behind
    for (const c of active) {
      const rel = c.z - state.z;
      if (rel < -160 || rel > 900) {
        const ahead = rel < 0, lane = Math.floor(Math.random() * 4);
        seedCar(c, state.z + (ahead ? 560 + Math.random() * 300 : -140 - Math.random() * 20), lane);
        if (!ahead) c.speed = c.cruise = Math.max(c.cruise, state.speed * .9);
        if (active.some(o => o !== c && Math.abs(o.z - c.z) < 14 && Math.abs(o.x - c.x) < 2)) c.z += 30;
      }
    }
    // near misses: passing a car with a small gap at speed
    for (const c of active) {
      if (c.dynamic) continue;
      const rel = state.z - c.z, sideGap = Math.abs(state.x - c.x) - player.width - c.width;
      const was = c.passed;
      c.passed = rel > 0;
      if (was === false && rel > 0 && sideGap < 1.3 && sideGap > -.2 && state.speed > 22 && state.speed - c.speed > 5 && !state.touching) {
        run.combo = Math.min(20, run.combo + 1); run.comboT = 4; run.nearMisses = (run.nearMisses || 0) + 1;
        const pts = Math.round((100 + (1.1 - sideGap) * 200) * run.combo);
        run.score += pts; showNearMiss(`NEAR MISS  +${pts}` + (run.combo > 1 ? `  ×${run.combo}` : ''));
      }
    }
    if (state.contacts > (run.lastContacts ?? 0)) { run.combo = 0; run.comboT = 0; }
    run.lastContacts = state.contacts;
    run.comboT = Math.max(0, run.comboT - dt); if (!run.comboT) run.combo = 0;
    run.distance = Math.max(run.distance, state.z - run.startZ);
    run.score += Math.max(0, state.speed - 20) * dt * .5;
  }
  let nearMissT = 0;
  function showNearMiss(text) { const el = byId('nearMiss'); el.textContent = text; el.style.opacity = '1'; nearMissT = 1.1; }
  let bannerT = 0;
  // what the damage system reports: banners for the big moments, the damage card for the state of the car
  const PANEL_NAMES = { bumperF: 'Front bumper', bumperR: 'Rear bumper', hood: 'Hood', lidR: 'Rear lid', fenderFL: 'Front-left fender', fenderFR: 'Front-right fender', fenderRL: 'Rear-left fender', fenderRR: 'Rear-right fender', doorL: 'Left door', doorR: 'Right door' };
  function announceDamage(ev) {
    for (const e of ev) {
      if (e.kind === 'explode') { audio.sfx?.('explode', 1); wasDestroyed = true; scare(state.x, state.z, 12); }          // v110.43 sounds (once)
      else if (e.kind === 'panel' && e.to === 'off') audio.sfx?.('panel', 1);
      // only what you need to act on (no running commentary on panels)
      if (e.kind === 'explode') showBanner('Wrecked', 'R: recover · G: garage', 4);
      else if (e.kind === 'stall') showBanner('Engine dead', 'R: recover · G: garage', 3);
    }
  }
  let lastDamageKey = '', wasDestroyed = false;
  function damageHud(D) {
    const el = byId('damageHud'); if (!el) return;
    const off = Object.values(D.panels).filter(p => p.state === 'off').length, worst = Math.min(...D.susp);
    // a short warning only when it matters: the engine going, dead, on fire, wrecked
    void off; void worst;
    const show = D.destroyed || D.burning || D.stalled || D.engine < .4;
    const status = D.destroyed ? 'WRECKED' : D.burning ? 'ON FIRE' : D.stalled ? 'ENGINE DEAD' : 'ENGINE FAILING';
    const key = [show, status].join();
    if (key === lastDamageKey) return; lastDamageKey = key;
    el.hidden = !show; if (!show) return;
    el.className = D.destroyed || D.burning || D.stalled ? 'bad' : 'warn';
    el.innerHTML = `<b>${status}</b>`;
  }
  function showBanner(title, sub, secs = 0) { const b = byId('banner'); b.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ''}`; b.hidden = false; bannerT = secs; }

  // ---- in the garage room: park on the turntable, or leave up the ramp
  let bayArmed = true;
  function garageTriggers(dt) {
    garageCooldown = Math.max(0, garageCooldown - dt);
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) byId('banner').hidden = true; }
    const dc = Math.hypot(state.x - GX, state.z - GZ);
    if (dc > 3) bayArmed = true;
    if (bayArmed && dc < 1.4 && Math.abs(state.speed) < 1.2) { parkInBay(); return; }
    // up the ramp: the leading end of the car (nose, or tail when reversing) reaches the daylight at the top
    const vz = state.speed * Math.cos(state.heading), lead = state.z - GZ + Math.abs(Math.cos(state.heading)) * player.length / 2;
    if (vz > .3 && lead > showroom.R + 5.4) driveOut(Math.abs(state.speed));
  }
  // ---- roam: markers, garage door, I-95 north end, dirt-loop laps
  const hw0 = data.layout.highway[0], hwN = headingOf(data.layout.highway[1], data.layout.highway[0]);
  function roamTriggers(dt) {
    garageCooldown = Math.max(0, garageCooldown - dt); highwayCooldown = Math.max(0, highwayCooldown - dt);
    // v110.47: the endless I-95 run is its own mode, started from the garage (not a road out of The Grove)
    void hw0; void hwN;
    // the garage door: drive in slowly, facing it
    const G = design.garage, tx = G.door.x - Math.sin(G.door.heading) * 3, tz = G.door.z - Math.cos(G.door.heading) * 3, dd = Math.hypot(state.x - tx, state.z - tz);
    const toDoor = headingOf([state.x, state.z], [G.door.x, G.door.z]);
    // the roll-up door opens for a car coming at it, and rolls down again behind
    const facing = Math.cos(toDoor - state.heading);
    const doorWas = doorOpen;
    doorOpen = clamp(doorOpen + dt * (career.garage && career.owns(STARTER_CAR) && !player.stolen && !phase2.police.wanted && !career.loot && dd < 20 && facing > .2 && Math.abs(state.speed) < 22 ? .9 : -.6), 0, 1);
    if (doorWas === 0 && doorOpen > 0) audio.sfx?.('door', 1);
    world.garageDoor?.setOpen?.(doorOpen * doorOpen * (3 - 2 * doorOpen));
    if (career.garage && !player.stolen && !phase2.police.wanted && !career.loot && !garageCooldown && dd < 3.2 && Math.abs(state.speed) < 9 && facing > .5 && doorOpen > .6) { enterGarageDriving(state.speed); return; }
    // banners
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) byId('banner').hidden = true; return; }
    const shown = null, b = byId('banner');   // v110.47: no place-name pop-ups (the map names places)
    if (shown) { b.innerHTML = shown[1] ? `${shown[0]}<small>${shown[1]}</small>` : shown[0]; b.hidden = false; } else b.hidden = true;
  }
  function trackLaps(dt) {
    // nearest centre point near the last one
    const C = T.center, n = C.length;
    let best = lap.idx, bd = Infinity;
    const scan = lap.on ? 20 : n;
    for (let k = -scan; k <= scan; k++) { const i = ((lap.idx + k) % n + n) % n, d = (C[i][0] - state.x) ** 2 + (C[i][1] - state.z) ** 2; if (d < bd) { bd = d; best = i; } }
    const onTrack = Math.sqrt(bd) < T.width / 2 + 4;
    const prev = lap.idx; lap.idx = best;
    if (lap.on && lap.current !== null) lap.current += dt;
    if (!onTrack) { if (Math.sqrt(bd) > 40) lap.on = false; return; }
    if (!lap.on) { lap.on = true; lap.current = null; lap.checkpoints = 0; return; }
    const q = i => Math.floor(trackLen[i] / trackLen[n - 1] * 4);
    if (q(best) === lap.checkpoints + 1 && q(prev) === lap.checkpoints) lap.checkpoints++;
    if (prev > n * .8 && best < n * .2) {                       // crossed the start line forwards
      if (lap.current !== null && lap.checkpoints >= 3) {
        const t = lap.current; lap.last = t; lap.best = lap.best === null ? t : Math.min(lap.best, t); lap.laps = (lap.laps || 0) + 1;
        showBanner('Regatta Park dirt loop', `Lap ${t.toFixed(2)} s · best ${lap.best.toFixed(2)} s`, 3);
      }
      lap.current = 0; lap.checkpoints = 0;
    } else if (prev < n * .2 && best > n * .8) { lap.current = null; lap.checkpoints = 0; }   // backwards over the line
  }

  // ---- minimap
  const mini = byId('minimap'), mctx = mini.getContext('2d');
  const arrows = (() => {
    const g = new Geometry();
    g.polygon([[-.95, 0, -.58], [0, 0, 1.1], [.95, 0, -.58], [0, 0, -.03]], '#ffd374');
    const markerMesh = g.mesh(app.graphicsDevice);
    const markerMaterial = material(0, false);
    return Array.from({ length: 16 }, () => {
      const e = attach(app, 'Chop Shop route arrow', [[markerMesh, markerMaterial]], world.root);
      e.enabled = false;
      return e;
    });
  })();
  let arrowRoute = null;
  function updateRouteArrows() {
    const points = state.place === 'roam' && phase2.chopWaypoint() ? phase2.route : null;
    if (points === arrowRoute) return;
    arrowRoute = points;
    let next = 7, count = 0;
    for (let i = 1; points && i < points.length && count < arrows.length; i++) {
      const a = points[i - 1], b = points[i], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (!len) continue;
      while (next < len && count < arrows.length) {
        const x = a[0] + dx * next / len, z = a[1] + dz * next / len;
        const paved = [S.ROAD, S.PAVE, S.KERB, S.GRASS].includes(raster.at(x, z));
        if (paved && !raster.solidAt(x, z)) {
          const arrow = arrows[count++];
          arrow.setPosition(x, terrain.at(x, z) + (world.relief?.heightAt(x, z) || 0) + .13, z);
          arrow.setEulerAngles(0, Math.atan2(dx, dz) * degrees, 0);
          arrow.enabled = true;
        }
        next += 8;
      }
      next -= len;
    }
    for (let i = count; i < arrows.length; i++) arrows[i].enabled = false;
  }
  function drawMinimap() {
    const F = phase2 ? phase2.focus() : state, W = mini.width, m = world.minimap, span = 520 / m.step, [px, py] = m.toMap(F.x, F.z);
    mctx.save(); mctx.clearRect(0, 0, W, W);
    mctx.beginPath(); mctx.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2); mctx.clip();
    mctx.fillStyle = '#18302a'; mctx.fillRect(0, 0, W, W);
    mctx.drawImage(m.canvas, px - span / 2, py - span / 2, span, span, 0, 0, W, W);
    const k = W / span;
    for (const mk of design.markers) { if (/coming soon/i.test(mk.text || "")) continue;
      const [mx, my] = m.toMap(mk.x, mk.z), x = (mx - px) * k + W / 2, y = (my - py) * k + W / 2;
      const col = { boat: '#3fb3ff', sail: '#5ff0d2', plane: '#ffd374', race: '#ff5f7a', dirt: '#e09a52', garage: '#ffd374' }[mk.kind] || '#fff';
      mctx.fillStyle = col; mctx.strokeStyle = '#000'; mctx.lineWidth = 2;
      const cx = clamp(x, 10, W - 10), cy = clamp(y, 10, W - 10);
      mctx.beginPath(); mctx.arc(cx, cy, 7, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
    }
    // v110.44: the waypoint route and the police on the minimap
    if (phase2) { const toScreen = (x, z) => { const [mx, my] = m.toMap(x, z); return [(mx - px) * k + W / 2, (my - py) * k + W / 2]; }; activities?.drawMinimap(mctx, toScreen); phase2.drawRoute(mctx, toScreen, 6); phase2.drawUnits(mctx, toScreen); }
    mctx.translate(W / 2, W / 2);
    mctx.rotate(compassHeading(m.toMap, F.x, F.z, F.heading));
    mctx.fillStyle = '#ffffff'; mctx.strokeStyle = '#0b1a14'; mctx.lineWidth = 3;
    mctx.beginPath(); mctx.moveTo(22, 0); mctx.lineTo(-14, 13); mctx.lineTo(-7, 0); mctx.lineTo(-14, -13); mctx.closePath(); mctx.stroke(); mctx.fill();
    mctx.restore();
    mctx.fillStyle = 'rgba(255,255,255,.85)'; mctx.font = 'bold 22px system-ui'; mctx.textAlign = 'center'; mctx.fillText('N', W / 2, 26);
  }

  // ---- camera
  let camDist = 7.9, chaseYaw = null, lastChaseAt = 0, viewRoll = 0, chaseDistance = 7.9, cockpitFov = 76, cockpitLookYaw = 0;
  let chaseElevation = .25;
  bindChaseView((distance, elevation) => { chaseDistance = distance; chaseElevation = elevation; });
  const v1 = new pc.Vec3(), v2 = new pc.Vec3();
  const qa = new pc.Quat(), qb = new pc.Quat();
  // v110.43 bike wheelie / stoppie pose: pitched about the rear tyre (front up) or the front tyre (rear up); rig pitch + is nose down
  const wheelieTilt = () => player.bike ? state.wheelie || 0 : 0;
  const wheelieLift = () => { const t = wheelieTilt(); if (!t) return 0; const ws = player.wheels, zr = Math.min(...ws.map(w => w.center[2])), zf = Math.max(...ws.map(w => w.center[2]));
    return t > 0 ? -zr * Math.sin(t) : zf * Math.sin(-t); };
  /* v110.64 the bike tips over under gravity with a small bounce, and leans on its side stand when you get off */
  const tip = { a: 0, v: 0, on: false };
  function bikeRoll(dt) {
    const bike = player.bike, parked = bike && !state.bikeDown && player.rider?.away && Math.abs(state.speed) < .3;
    if (player.stand) player.stand.enabled = !!parked;
    if (!bike) { tip.on = false; return state.roll; }
    if (!state.bikeDown && !parked && !tip.on) { tip.a = state.roll; return state.roll; }
    if (state.bikeDown) {
      tip.on = true; tip.v += 9 * Math.sin(Math.max(.12, tip.a)) * dt; tip.a += tip.v * dt;
      if (tip.a > 1.42) { tip.a = 1.42; tip.v = tip.v > .6 ? -tip.v * .25 : 0; }
    } else {
      tip.v = 0; const to = parked ? -player.standLean : state.roll; tip.a += (to - tip.a) * (1 - Math.exp(-9 * dt));
      tip.on = parked || Math.abs(to - tip.a) > .004;
    }
    return tip.a;
  }
  function placeScene(dt) {
    const showPlayerCar = state.place !== 'interior' && (state.mode !== 'onfoot' || phase2?.lastCar?.obj === player);
    player.root.enabled = playerShadow.enabled = showPlayerCar;
    if (state.jet && (state.jet.alt > 0 || Math.abs(state.jet.roll) > .001)) {
      // up on the jets: height and the jets' roll about the car's length (the rig's own body roll stays off)
      qa.setFromEulerAngles(0, state.heading * degrees, 0); qb.setFromEulerAngles(0, 0, state.jet.roll * degrees); qa.mul(qb);
      const g0 = gy(state.x, state.z);
      player.root.setPosition(state.x, g0 + .018 + state.jet.alt, state.z); player.root.setRotation(qa);
      playerShadow.setPosition(state.x, g0 + .012 + state.jet.floor, state.z); playerShadow.setEulerAngles(0, state.heading * degrees, 0);
      const sh = Math.max(.3, 1 - (state.jet.alt - state.jet.floor) / 14); playerShadow.setLocalScale(sh, 1, sh);
    } else {
      onGround(player.root, state.x, state.z, state.heading); onGround(playerShadow, state.x, state.z, state.heading, .012); playerShadow.setLocalScale(1, 1, 1);
    }
    player.setBrake?.(state.mode === 'driving' && (isPressed('handbrake') || (isPressed('reverse') && state.speed > .5)));
    player.setTreads?.(state.wheelTravel || 0);
    const up = airborne(state);
    // v110.39: independent-wheel suspension over the ground relief (raised sidewalks and kerbs), weight transfer, landings
    const sus = rigSuspension(player, state, dt, { heightAt: state.place === 'roam' ? world.relief?.heightAt : null, base: state.jet ? state.jet.alt - (state.jet.floor || 0) : 0, flying: up });
    poseRig(player, sus ? { steer: state.wheelAngle, roll: sus.roll, pitch: sus.pitch, heave: sus.heave, travel: sus.travel,
      spin: player.wheels.map(w => ((w.front ? state.wheelTravel : (state.rearTravel ?? state.wheelTravel)) / w.radius) % (Math.PI * 2)) } : { steer: state.wheelAngle, roll: up ? 0 : bikeRoll(dt), pitch: up ? 0 : state.pitch - wheelieTilt(), heave: up ? 0 : state.suspension + wheelieLift(),
      spin: player.wheels.map(w => ((w.front ? state.wheelTravel : (state.rearTravel ?? state.wheelTravel)) / w.radius) % (Math.PI * 2)) });
    player.ride?.(dt, { speed: state.speed, lean: state.roll || 0 });   // v110.71: the rider's body, arms and head
    if (inBay() && !free.enabled) {
      // showroom orbit: slow auto-turn until dragged (kept inside the room)
      if (!orbit.drag && performance.now() - orbit.lastInput > 2500) orbit.yaw += dt * .25;
      const d = Math.max(orbit.dist, player.length * 1.15);
      camera.camera.nearClip = .1; camera.camera.fov = 52;
      camera.setPosition(state.x + Math.sin(orbit.yaw) * Math.cos(orbit.pitch) * d, clamp(.4 + Math.sin(orbit.pitch) * d, .3, showroom.H - .35), state.z + Math.cos(orbit.yaw) * Math.cos(orbit.pitch) * d);
      camera.lookAt(state.x, .75, state.z);
      atmosphere.sky.setPosition(camera.getPosition());
      return;
    }
    camera.camera.nearClip = state.view === 'cockpit' ? .05 : .3;
    if (state.mode === 'onfoot' && !free.enabled) phase2.placeCamera(dt);
    else if (free.enabled) {
      camera.setPosition(free.position);
      const d = Math.cos(free.pitch);
      camera.lookAt(free.position.x + Math.sin(free.yaw) * d, free.position.y + Math.sin(free.pitch), free.position.z + Math.cos(free.yaw) * d);
    } else if (state.view === 'cockpit') {
      camera.camera.fov = cockpitFov;
      player.cabin.update({ ...state, speed: Math.abs(state.speed), gas: isPressed('gas'), brake: isPressed('reverse') });
      v1.copy(player.cabin.eye); player.body.getWorldTransform().transformPoint(v1, v1); camera.setPosition(v1);
      v2.set(player.cabin.eye.x, player.cabin.eye.y - (player.cabin.lookDrop ?? .06), 38); player.body.getWorldTransform().transformPoint(v2, v2); camera.lookAt(v2);
      viewRoll += (state.roll * (player.cabin.viewRollShare ?? .6) - viewRoll) * (1 - Math.exp(-4 * Math.min(dt, .05)));
      camera.rotateLocal(0, 0, -viewRoll * degrees);
      if (!mouseLook.drag && performance.now() - (mouseLook.movedAt || 0) > 1400) { const k = Math.exp(-2.5 * Math.min(dt, .05)); mouseLook.yaw *= k; mouseLook.pitch *= k; }   // v110.48: eyes back on the road
      if (mouseLook.yaw || mouseLook.pitch) { camera.rotateLocal(0, mouseLook.yaw * degrees, 0); camera.rotateLocal(mouseLook.pitch * degrees, 0, 0); }
      // Q / E: look out of the side windows, eased in and out like the route game (v109 feel)
      const lookTarget = jetArrows() ? 0 : (Number(isPressed('lookLeft')) - Number(isPressed('lookRight'))) * 75;   // up on the jets Q/E roll instead
      cockpitLookYaw += (lookTarget - cockpitLookYaw) * (1 - Math.exp(-3 * Math.min(dt, .05)));
      if (Math.abs(cockpitLookYaw) > .05) camera.rotateLocal(0, cockpitLookYaw, 0); else cockpitLookYaw = lookTarget ? cockpitLookYaw : 0;
    } else {
      camera.camera.fov = 58;
      const now = performance.now(), cdt = Math.min(.1, (now - (lastChaseAt || now)) / 1000); lastChaseAt = now;
      if (chaseYaw === null || cdt === 0) chaseYaw = state.heading;
      const dYaw = Math.atan2(Math.sin(state.heading - chaseYaw), Math.cos(state.heading - chaseYaw));
      chaseYaw = Math.abs(dYaw) > 1.2 ? state.heading - Math.sign(dYaw) * 1.2 : chaseYaw + dYaw * (1 - Math.exp(-3.5 * cdt));
      if (!mouseLook.drag && performance.now() - (mouseLook.movedAt || 0) > 1400) { const k = Math.exp(-2.5 * cdt); mouseLook.yaw = Math.atan2(Math.sin(mouseLook.yaw), Math.cos(mouseLook.yaw)) * k; mouseLook.pitch *= k; }   // v110.48: back behind the car
      const yaw = chaseYaw + mouseLook.yaw, R = chaseDistance, elev = clamp(chaseElevation - mouseLook.pitch, -1.45, 1.5);
      // keep the camera out of buildings: pull it in to the first wall between the car and the camera
      let Rc = R;
      if (state.place === 'roam' || state.place === 'garage') for (let d = 1.2; d <= R; d += .4) {
        const x = state.x - Math.sin(yaw) * Math.cos(elev) * d, z = state.z - Math.cos(yaw) * Math.cos(elev) * d;
        if (state.place === 'garage' ? showroom.solidAt(x, z) : raster.at(x, z) === S.BUILDING) { Rc = Math.max(1.2, d - .9); break; }
      }
      camDist += (Rc - camDist) * (Rc < camDist ? 1 : 1 - Math.exp(-2.5 * cdt));
      const fy = state.jet ? state.jet.alt : 0, fp = 0;   // the camera rises with the car on its jets
      const back = camDist;
      const gc = gy(state.x, state.z);                       // the ground under the car (hills)
      v1.set(state.x - Math.sin(yaw) * Math.cos(elev + fp) * back, gc + Math.max(.3, fy + 1.17 + Math.sin(elev - fp * 0) * back - Math.sin(fp) * back), state.z - Math.cos(yaw) * Math.cos(elev + fp) * back);
      if (fy > 0) v1.y = Math.max(v1.y, gy(v1.x, v1.z) + heightMap.at(v1.x, v1.z) + 1.5);   // never inside a roof
      v1.y = Math.max(v1.y, gy(v1.x, v1.z) + .35);                                        // never under a hill
      if (state.place === 'garage') v1.y = Math.min(v1.y, showroom.H - .3);              // under the garage ceiling
      camera.setPosition(v1);
      const ahead = 12.5 * Math.max(0, Math.cos(mouseLook.yaw)) * Math.max(0, Math.cos(mouseLook.pitch * 1.6));
      camera.lookAt(state.x + Math.sin(yaw) * ahead, gc + fy + 1.17 + Math.sin(fp) * ahead, state.z + Math.cos(yaw) * ahead + (elev > 1.45 ? .001 : 0));

    }
    atmosphere.sky.setPosition(camera.getPosition());
    if (state.place !== 'garage') {
      for (let i = 0; i < traffic.length; i++) {
        const c = traffic[i], vis = i < trafficCount;
        c.entity.enabled = c.shadow.enabled = vis; if (!vis) continue;
        onGround(c.entity, c.x, c.z, c.heading); onGround(c.shadow, c.x, c.z, c.heading, .012);
        if ((c.health ?? 1) < .45 && state.place === 'roam' && (c.wrecked || c.speed < .5)) effects.emit('wreck' + c.index, c.x + Math.sin(c.heading) * c.length * .38, c.z + Math.cos(c.heading) * c.length * .38, c.heading, .8, c.wrecked ? .7 : .35, dt);   // smoke from the engine bay
        c.rig.lod?.(Math.hypot(c.x - camera.getPosition().x, c.z - camera.getPosition().z));
        poseRig(c.rig, { spin: c.rig.wheels.map(w => (c.wheelTravel / w.radius) % (Math.PI * 2)) });
        c.rig.setBrake?.(c.wrecked ? Math.floor(performance.now() / 420) % 2 === 0 : !!c.braking || !!c.dynamic);   // a wreck flashes its hazards
      }
    }
  }

  // ---- keyboard, touch, mouse
  function changeCamera() {
    if (inBay()) return;
    state.view = state.view === 'chase' ? 'cockpit' : 'chase';
    byId('camera').textContent = (state.view === 'chase' ? 'Chase' : 'Cockpit') + ' · C';
    player.cabin.setView(state.view === 'cockpit');
  }
  function toggleFree() {
    clearInput(); free.enabled = !free.enabled;
    document.body.classList.toggle('freecam', free.enabled);
    byId('freeCamera').setAttribute('aria-pressed', String(free.enabled)); byId('freeCameraHint').hidden = !free.enabled;
    if (free.enabled) { free.position.copy(camera.getPosition()); const f = camera.forward; free.yaw = Math.atan2(f.x, f.z); free.pitch = Math.asin(clamp(f.y, -1, 1)); player.cabin.setView(false); camera.camera.fov = 60; }
    else player.cabin.setView(state.view === 'cockpit' && !inBay());
  }
  function setPaused(p) {
    if (p === paused || (p && !inPlay())) return;
    paused = p;
    byId('pauseMenu').hidden = !p;
    syncGameMenu();
    if (p) {
      clearOverlayInput();
      if (!overlayOpen()) byId('resumeDrive').focus({ preventScroll: true });
    } else canvas.focus({ preventScroll: true });
  }
  function interact() { if (!thrown && !free.enabled) phase2.interact(); }
  function reset() {
    // Recovery sets the car upright. The Grove keeps damage until a garage repair.
    if (records.current?.type === 'precision') { const borrowed = records.current.loaner; finishPrecision(records.fail('Car recovered')); if (borrowed) return; }
    if (state.mode === 'onfoot' || phase2.police.wanted) return;
    if (free.enabled) toggleFree();
    clearThrown();
    if (player.rider) { player.rider.away = false; player.rider.enabled = true; }
    state.bikeDown = false;
    lap.on = false;
    lap.current = null;
    if (state.place === 'roam') {
      const clear = (x, z, hh) => { const fx = Math.sin(hh), fz = Math.cos(hh); for (const [lx, lz] of [[0, 0], [1.1, 2.6], [-1.1, 2.6], [1.1, -2.6], [-1.1, -2.6], [0, 2.6], [0, -2.6]]) { const c = raster.at(x + fz * lx + fx * lz, z - fx * lx + fz * lz); if (c !== S.ROAD && c !== S.RUNWAY) return false; } return true; };
      let spot = null;
      for (let r = 0; r <= 40 && !spot; r += 2) for (let k = 0; k < Math.max(1, Math.round(r * 1.5)) && !spot; k++) { const a = k / Math.max(1, Math.round(r * 1.5)) * Math.PI * 2, x = state.x + Math.sin(a) * r, z = state.z + Math.cos(a) * r;
        for (const hh of [state.heading, state.heading + Math.PI / 2, state.heading - Math.PI / 2]) if (clear(x, z, hh) && !traffic.slice(0, trafficCount).some(c => Math.hypot(c.x - x, c.z - z) < 6)) { spot = [x, z, hh]; break; } }
      if (spot) setPose(spot[0], spot[1], spot[2], 0); else { const e = design.garage.exit; setPose(e.x, e.z, e.heading); garageCooldown = 2.5; }
    }
    else if (state.place === 'highway') setPose(LANES[2], state.z, 0, 0);
    effects.clear(); dust.clear(); chaseYaw = null;
    if (state.place !== 'roam') player.repair?.();
  }
  // Garage button / G: straight to the Grand Bay garage from anywhere (free roam or the endless I-95), same car and
  // paint, no reload. Leaving I-95 this way ends the run and keeps its result (best is saved across visits).
  function tryGarage() {
    if (records.current?.type === 'precision') { const borrowed = records.current.loaner; finishPrecision(records.fail('Returned to the office')); if (borrowed) return; }
    if (phase2.police.wanted || career.loot) { showBanner('Garage unavailable', 'Lose the police and stash any bank cash at the office', 3); return; }
    if (!career.garage || !career.owns(STARTER_CAR)) {
      const p = phase2.services.garage;
      phase2.setWaypoint([p.x, p.z]);
      showBanner('Garage Office', 'Walk up to the office marker to buy a garage or car', 3);
      return;
    }
    if (state.place === 'garage') { if (state.mode === 'driving' || state.mode === 'leaving') enterGarage(); return; }
    if (state.mode !== 'driving' && state.mode !== 'onfoot') return;
    let note = null;
    if (state.place === 'highway') note = endRun();
    enterGarage();
    if (note) byId('startHint').textContent = note;
  }
  function endRun() {
    run.best = Math.max(run.best, run.score); run.last = run.score;
    try { localStorage.setItem(RUN_KEY, JSON.stringify({ best: run.best, last: run.last })); } catch {}
    return `I-95 run ended: ${Math.round(run.score).toLocaleString('en-US')} pts · best ${Math.round(run.best).toLocaleString('en-US')}. Pick a car, then drive out.`;
  }
  /* Bayshore Precision, paid: Claude's course and scoring (grove-activities*.mjs) with Codex's loaner, pay and records.
   * A run in the borrowed Civic or your own car pays; a stolen car can practise. One record and one payment per run. */
  let loaner, passSamples = new WeakMap();
  function beginPrecision() {
    if (!activities?.course || state.place !== 'roam' || state.mode !== 'onfoot' || phase2.inside || records.current || phase2.police.wanted || career.loot) {
      showBanner('Bayshore Precision', 'Start on foot once your current activity is over', 3);
      return;
    }
    const office = phase2.services.garage, person = phase2.person;
    if (Math.hypot(person.x - office.x, person.z - office.z) > 7) {
      phase2.setWaypoint([office.x, office.z]);
      showBanner('Bayshore Precision', 'Check in at the Garage Office on foot', 3);
      return;
    }
    phase2.prepareLoaner();
    if (!loaner) {
      loaner = buildPlayer(app, atmosphere.layer, visualOf(STARTER_CAR, { ...storedMods(STARTER_CAR), paint:'silver', tune:{} }, false));
      loaner.loaner = true;
    }
    setPlayer(loaner);
    loaner.repair?.();
    if (paused) setPaused(false);
    const start = activities.course.start;
    setPose(start.x, start.z, start.heading);      // stopped in the start box: the countdown starts by itself
    state.mode = 'driving';
    loaner.cabin.setView(state.view === 'cockpit');
    seedDistrict();
    assignParking(true);
    clearInput();
    records.startPrecision('bayshore-precision', { loaner: true });
    activities.prepare(true);
    showBanner('Bayshore Precision', 'Wait for the countdown. Time and clean driving affect your pay.', 4);
  }
  function precisionEvent(e) {
    if (e.kind === 'go') {
      passSamples = new WeakMap();
      if (!records.current && !player.stolen) records.startPrecision('bayshore-precision');
    } else if (records.current?.type !== 'precision') return;
    else if (e.kind === 'result') finishPrecision(records.finishPrecision(e.result, activities.par(e.result.tier), activities.par('rookie')));
    else if (e.kind === 'void') finishPrecision(records.fail(e.why));
  }
  function finishPrecision(result) {
    if (!result) return;
    if (result.payout) career.earn(result.payout);
    activities.cancelRun();                        // ends a run stopped from outside the course; a finished one keeps its result
    if (player.loaner) {
      phase2.spawnFoot(undefined, true);
      setPlayer(garagePlayer);
      phase2.restoreLoaner();
      phase2.setWaypoint(null);
    }
    const medal = result.medal ? result.medal[0].toUpperCase() + result.medal.slice(1) + ' · ' : '';
    showBanner(result.status === 'complete' ? medal + 'Precision run complete' : 'Precision run ended', result.payout ? dollars(result.payout) + ' earned' : result.reason + ' · no pay', 4);
  }
  function stepActivity(dt) {
    const current = records.current;
    if (!current) return;
    records.advance(dt);
    if (current.type !== 'precision') return;
    const stop = state.place !== 'roam' ? 'Left the Grove' : player.damageState?.().destroyed ? 'Car wrecked'
      : current.elapsed > ATTEMPT_LIMIT ? 'Time limit reached'
      : current.loaner && phase2.police.wanted ? 'Police pursuit'
      : current.loaner && (state.mode !== 'driving' || !player.loaner) ? 'Loaner run interrupted' : null;
    if (stop) { finishPrecision(records.fail(stop)); return; }
    if (!activities.running) return;
    const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
    for (const car of traffic) {
      if (!car.entity.enabled || car.dynamic || car.speed < 3) continue;
      const dx = car.x - state.x, dz = car.z - state.z;
      const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      const sample = passSamples.get(car) || { ahead: -Infinity, counted: false };
      const gap = side - player.width - car.width;
      if (!sample.counted && sample.ahead > 0 && sample.ahead < 12 && ahead <= 0 && ahead > -4 && gap >= .25 && gap <= 1.2 &&
          Math.abs(state.speed) >= 10 && Math.cos(state.heading - car.heading) > .85) {
        current.passes++;
        sample.counted = true;
      }
      sample.ahead = ahead;
      passSamples.set(car, sample);
    }
  }
  addEventListener('keydown', e => {
    if (e.code === 'Escape') {
      if (e.repeat) return;
      if (!bigMap.hidden && help.hidden) phase2.toggleMap(false);
      setPaused(true);
      return;
    }
    if (overlayOpen()) {
      if (help.hidden && !e.repeat && e.code === 'Tab') {
        e.preventDefault();
        phase2.toggleMap(false);
      }
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('select, input')) return;
    if (paused) {
      if (e.code === 'KeyP' && !e.repeat) setPaused(false);
      return;
    }
    if (e.code === 'KeyF' && !e.repeat && state.place !== 'garage') { e.preventDefault(); toggleFree(); return; }
    // v110.48: E gets you in and out (and through doors); only up on the Roadster's jets does E still roll it
    if (e.code === 'KeyE' && !free.enabled && !(state.mode === 'driving' && hasJets() && (airborne(state) || state.jet?.lift))) {
      e.preventDefault(); if (!e.repeat && (state.place === 'roam' || state.place === 'interior')) { audio.start(); audio.started = true; interact(); } return; }
    const action = (free.enabled ? freeKeys : driveKeys)[e.code];
    // while driving, Space is the game's (jets / handbrake) even if a button kept focus after a click; in menus it presses the button
    if (action) { if (e.code === 'Space' && e.target.closest?.('button, a') && state.mode !== 'driving') return; e.preventDefault(); if (free.enabled || state.mode === 'driving' || state.mode === 'onfoot') keys.set(e.code, action); }
    if (e.repeat) return;
    audio.start(); audio.started = true;
    if (e.code === 'KeyC') changeCamera();
    if (e.code === 'KeyM') { audio.toggleMute(); showSound(); }
    if (e.code === 'KeyP') setPaused(true);
    if (e.code === 'KeyR') reset();
    if (e.code === 'KeyG') tryGarage();
    if (e.code === 'Enter' && !free.enabled && !e.target.closest?.('button, a')) {
      if (state.place === 'garage') driveOut();
      else if (state.place === 'roam' || state.place === 'interior') interact();
    }
    if (e.code === 'Tab' && state.place === 'roam') { e.preventDefault(); phase2.toggleMap(); }
    if (e.code === 'KeyV' && state.mode === 'onfoot') phase2.punch();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', clearInput);
  const touchControls = document.querySelector('.touch');
  const readStick = t => { const r = joystick.getBoundingClientRect(), rad = r.width * .36, x = (t.clientX - r.left - r.width / 2) / rad, y = (r.top + r.height / 2 - t.clientY) / rad, l = Math.hypot(x, y), s = clamp((l - .08) / .92, 0, 1); setStick(l ? x / l * s : 0, l ? y / l * s : 0); };
  touchControls.addEventListener('touchstart', e => {
    const b = e.target.closest('[data-drive]'); if (paused || overlayOpen() || (!b && !joystick.contains(e.target)) || (state.mode !== 'driving' && state.mode !== 'onfoot')) return;
    e.preventDefault();
    if (b && b.dataset.drive === 'use') { interact(); return; }
    for (const t of e.changedTouches) { if (b) touches.set(t.identifier, b.dataset.drive); else if (stick.id === null) { stick.id = t.identifier; readStick(t); } }
  }, { passive: false });
  for (const type of ['touchmove', 'touchend', 'touchcancel']) addEventListener(type, e => {
    const live = new Set(Array.from(e.touches, t => t.identifier));
    if (stick.id !== null) { if (!live.has(stick.id)) { stick.id = null; setStick(0, 0); } else if (type === 'touchmove') { const t = Array.from(e.changedTouches).find(f => f.identifier === stick.id); if (t) readStick(t); } }
    for (const id of touches.keys()) if (!live.has(id)) touches.delete(id);
  }, { capture: true, passive: true });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  const zoomBy = k => { if (inBay()) orbit.dist = clamp(orbit.dist * k, 4.5, 12); else if (state.view === 'cockpit') cockpitFov = clamp(cockpitFov * k, 42, 98); else chaseDistance = clamp(chaseDistance * k, 4.5, 16); };
  canvas.addEventListener('wheel', e => { if (e.deltaY === 0) return; e.preventDefault(); zoomBy(Math.exp(clamp(e.deltaY * .0015, -.25, .25))); }, { passive: false });
  // two-finger pinch on the view: cockpit field of view, chase distance, showroom orbit (as in the route game)
  let pinch = null;
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) canvas.addEventListener(type, e => {
    if (free.enabled || e.targetTouches.length !== 2 || type === 'touchcancel') { pinch = null; return; }
    const [a, b] = Array.from(e.targetTouches).sort((l, r) => l.identifier - r.identifier), dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (type === 'touchmove' && dist >= 8 && pinch?.dist >= 8 && pinch.a === a.identifier && pinch.b === b.identifier && pinch.view === state.view + state.place) { e.preventDefault(); zoomBy(pinch.dist / dist); }
    pinch = { a: a.identifier, b: b.identifier, dist, view: state.view + state.place };
  }, { passive: false });
  canvas.addEventListener('pointerdown', e => {
    if (paused || overlayOpen()) return;
    if (inBay() && e.button === 0) { orbit.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; orbit.lastInput = performance.now(); try { canvas.setPointerCapture(e.pointerId); } catch {} return; }
    if (e.button === 2 && !free.enabled) { mouseLook.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); return; }
    if (free.enabled && e.button === 0) { lookDrag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch {} }
    else if (e.button === 0 && e.pointerType === 'mouse' && state.mode === 'onfoot') phase2.punch();   // v110.47: click to punch on foot
  });
  // v110.48: the mouse looks round all the time (no button): movement over the game turns the view; a click locks the
  // pointer so it can keep turning (Esc gives the cursor back). Driving, the view eases back behind the car once the
  // mouse rests; on foot it stays where you put it (you walk the way the camera faces).
  const mouseLookOn = () => !paused && !overlayOpen() && !free.enabled && !inBay() && (state.mode === 'driving' || state.mode === 'onfoot');
  const locked = () => document.pointerLockElement === canvas;
  canvas.addEventListener('click', e => { if (e.button === 0 && mouseLookOn() && !locked() && matchMedia('(pointer: fine)').matches) { try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch {} } });
  addEventListener('mousemove', e => {
    if (!mouseLookOn() || mouseLook.drag || (!locked() && e.target !== canvas)) return;
    const dx = e.movementX || 0, dy = e.movementY || 0; if (!dx && !dy) return;
    mouseLook.yaw -= dx * .0035 * lookSensitivity(); mouseLook.pitch = clamp(mouseLook.pitch - dy * .003 * lookSensitivity() * lookY(), -1.2, 1.2); mouseLook.movedAt = performance.now();
  });
  addEventListener('pointermove', e => {
    if (orbit.drag?.id === e.pointerId) { orbit.yaw -= (e.clientX - orbit.drag.x) * .008 * lookSensitivity(); orbit.pitch = clamp(orbit.pitch + (e.clientY - orbit.drag.y) * .005 * lookSensitivity() * lookY(), .02, 1.1); orbit.drag.x = e.clientX; orbit.drag.y = e.clientY; orbit.lastInput = performance.now(); return; }
    if (mouseLook.drag?.id === e.pointerId) {
      if (!(e.buttons & 2)) { mouseLook.drag = null; mouseLook.releasedAt = performance.now(); return; }
      mouseLook.yaw -= (e.clientX - mouseLook.drag.x) * .0035 * lookSensitivity(); mouseLook.pitch = clamp(mouseLook.pitch - (e.clientY - mouseLook.drag.y) * .003 * lookSensitivity() * lookY(), -1.7, 1.5);
      mouseLook.drag.x = e.clientX; mouseLook.drag.y = e.clientY; return;
    }
    if (lookDrag?.id === e.pointerId) { free.yaw -= (e.clientX - lookDrag.x) * .005 * lookSensitivity(); free.pitch = clamp(free.pitch - (e.clientY - lookDrag.y) * .005 * lookSensitivity() * lookY(), -1.45, 1.45); lookDrag.x = e.clientX; lookDrag.y = e.clientY; }
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(type, e => {
    if (orbit.drag?.id === e.pointerId) orbit.drag = null;
    if (lookDrag?.id === e.pointerId) lookDrag = null;
    if (mouseLook.drag?.id === e.pointerId) { mouseLook.drag = null; mouseLook.releasedAt = performance.now(); }
  }, { capture: true });
  function moveFree(dt) {
    const f = Number(isPressed('freeForward')) - Number(isPressed('freeBack')) + stick.y, s = Number(isPressed('freeRight')) - Number(isPressed('freeLeft')) + stick.x;
    const v = Number(isPressed('freeUp')) - Number(isPressed('freeDown')), step = (isPressed('freeFast') ? 90 : 26) * dt / Math.max(1, Math.hypot(f, s, v));
    free.position.x += (f * Math.sin(free.yaw) - s * Math.cos(free.yaw)) * step; free.position.z += (f * Math.cos(free.yaw) + s * Math.sin(free.yaw)) * step;
    free.position.y = clamp(free.position.y + v * step, .25, 400);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearInput(); setPaused(true); } });

  byId('start').addEventListener('click', () => state.mode === 'garage' ? leaveBay() : driveOut());
  byId('skipOut').addEventListener('click', () => { if (state.mode === 'garage' || state.mode === 'leaving' || state.place === 'garage') driveOut(); });
  byId('endless')?.addEventListener('click', startEndless);
  const soundButton = byId('sound');
  const showSound = () => { soundButton.textContent = (audio.muted ? 'Sound off' : 'Sound on') + ' · M'; soundButton.setAttribute('aria-pressed', String(!audio.muted));
    const q = byId('qSound'); if (q) { q.textContent = audio.muted ? '🔇' : '🔊'; q.setAttribute('aria-pressed', String(!audio.muted)); } };
  soundButton.addEventListener('click', () => { audio.start(); audio.started = true; audio.toggleMute(); showSound(); }); showSound();
  byId('camera').addEventListener('click', changeCamera);
  byId('freeCamera').addEventListener('click', toggleFree);
  byId('pause').addEventListener('click', () => setPaused(true));
  byId('resumeDrive').addEventListener('click', () => setPaused(false));
  byId('reset').addEventListener('click', reset);
  byId('garageButton').addEventListener('click', tryGarage);
  byId('garageAccess').addEventListener('click', () => {
    setPaused(false);
    tryGarage();
  });
  const openMap = () => { if (help.hidden && state.place === 'roam') phase2.toggleMap(); };
  byId('mapButton')?.addEventListener('click', openMap);
  const minimap = byId('minimap');
  minimap.addEventListener('click', openMap);
  minimap.addEventListener('keydown', event => {
    if (event.code !== 'Space' && event.code !== 'Enter') return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) openMap();
  });
  byId('traffic').addEventListener('change', e => { trafficCount = Number(e.target.value); if (state.place === 'highway') seedTraffic(false); else if (state.place === 'roam') seedDistrict(); });
  byId('resolution').addEventListener('change', resize);
  // v110.47: the game frame goes fullscreen (fullscreen.mjs); quick buttons at the top: fullscreen, garage, sound
  bindFullscreenButtons(['fullscreen', 'startFullscreen', 'qFull'], () => setPaused(true));
  byId('qGarage')?.addEventListener('click', tryGarage);
  byId('qSound')?.addEventListener('click', () => { audio.start(); audio.started = true; audio.toggleMute(); showSound(); });
  new ResizeObserver(resize).observe(canvas); addEventListener('resize', resize);
  // portrait phones: the touch stick and pedals sit over the lower screen. The 3D view is drawn only above them
  // (the camera viewport stops at the top of the controls), so the dashboard and gauges are not covered.
  const touchBox = document.querySelector('.touch');
  let viewCut = 0;
  const fitViewport = () => {
    const shown = touchBox && getComputedStyle(touchBox).display !== 'none' && !inBay() && !free.enabled;
    const portrait = innerHeight > innerWidth * 1.15;
    let cut = 0;
    if (shown && portrait) { const top = touchBox.getBoundingClientRect().top; cut = Math.max(0, Math.min(.45, (canvas.getBoundingClientRect().bottom - top) / Math.max(1, canvas.clientHeight))); }
    if (player?.cabin) player.cabin.bottomCut = viewCut;   // the Ninja's v109 rider view sits on the 3D viewport's bottom edge
    if (Math.abs(cut - viewCut) > .005) { viewCut = cut; camera.camera.rect = new pc.Vec4(0, cut, 1, 1 - cut); document.body.classList.toggle('view-cut', cut > 0); }
  };
  addEventListener('resize', fitViewport); setInterval(fitViewport, 400);

  // ---- frame loop
  const frameTimes = []; let lastFrame = 0, lastHud = 0, lastMini = 0, lastBig = 0, warmCabin = 3;
  const wheelAt = (lx, lz) => [state.x + lx * Math.cos(state.heading) + lz * Math.sin(state.heading), state.z - lx * Math.sin(state.heading) + lz * Math.cos(state.heading)];
  app.on('update', dtRaw => {
    const now = performance.now(), dt = Math.min(.05, dtRaw);
    if (lastFrame) { frameTimes.push(now - lastFrame); if (frameTimes.length > 180) frameTimes.shift(); }
    lastFrame = now;
    syncGameMenu();
    if (paused || overlayOpen()) { audio.update(state, 0, false, false); audio.siren?.(Infinity); return; }
    if (free.enabled) moveFree(dt);
    else if (state.mode === 'driving') {
      const active = state.place === 'garage' ? [] : state.place === 'roam' ? traffic.slice(0, trafficCount).concat(phase2.unitsForPhysics()) : traffic.slice(0, trafficCount);
      if (state.place === 'highway') driveTraffic(dt);
      else if (state.place === 'roam') driveDistrict(dt, now / 1000);
      const sceneryNear = state.place === 'roam' ? parked.filter(c => c.slot && !c.taken && Math.abs(c.x - state.x) < 30 && Math.abs(c.z - state.z) < 30).concat(phase2.abandoned ? [phase2.abandoned] : []) : [];
      const inp = thrown ? { steer: 0, gas: 0, reverse: 0, handbrake: false } : { ...input() }, rocket = hasJets() && state.place !== 'garage';   // nobody on the bike
      inp.boost = boostStep(state, inp.boostReq && inp.gas > 0 && !inp.handbrake && state.place !== 'garage', dt, rocket); inp.rocket = rocket;
      state.grade = state.place === 'roam' && !airborne(state) ? terrain.grade(state.x, state.z, state.heading) : 0;   // hills
      advanceVehicle(state, inp, vehicle(), active, dt, sceneryNear);
      if (hasJets() && state.place !== 'garage') jetStep(dt, inp.boost); else if (state.jet) state.jet = null;
      if (state.place === 'roam') roamTriggers(dt);
      if (state.place === 'roam') {
        trackLaps(dtRaw);
        if (now - lastParkAt > 1000) { lastParkAt = now; assignParking(false); }
      }
      else if (state.place === 'highway') {
        const e = exitOf(state.z), into = state.z - e.z0;
        if (e.type.open && into > EXIT_LEN - 70 && state.x - HX < -EDGE - .6) returnToGrove();
        // (closed exits: no 'coming soon' pop-up)
        if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) byId('banner').hidden = true; }
        if (state.z > REBASE_AT) rebaseHighway();
        highway.update(state.z);
      }
      else if (state.place === 'garage') garageTriggers(dt);
    } else if (state.mode === 'onfoot') {
      // v110.44 on foot (grove-phase2.mjs): the district keeps living round you
      if (state.place === 'roam') { driveDistrict(dt, now / 1000); if (now - lastParkAt > 1000) { lastParkAt = now; assignParking(false); } }
      // v110.47 the car you bailed out of rolls on until it stops (or hits something)
      const lc = phase2.lastCar;
      if (lc && lc.obj === player && Math.abs(state.speed) > .05 && state.place === 'roam') {
        advanceVehicle(state, { steer: 0, gas: 0, reverse: 0, handbrake: false }, vehicle(), traffic.slice(0, trafficCount).concat(phase2.unitsForPhysics()), dt, []);
        if (Math.abs(state.speed) < .4) { state.speed = 0; state.vLat = 0; state.yawRate = 0; }
        lc.x = state.x; lc.z = state.z; lc.heading = state.heading;
      }
      phase2.updateFoot(dt);
      if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) byId('banner').hidden = true; }
    } else if (state.place === 'garage' && state.mode === 'garage' && bayMove) {
      // parking: ease onto the centre of the turntable
      bayMove.t = Math.min(1, bayMove.t + dt / .7); const k = bayMove.t * bayMove.t * (3 - 2 * bayMove.t);
      state.x = bayMove.x + (GX - bayMove.x) * k; state.z = bayMove.z + (GZ - bayMove.z) * k;
      showroom.table.setEulerAngles(0, 0, 0); if (bayMove.t >= 1) bayMove = null;
    } else if (state.place === 'garage' && state.mode === 'leaving') {
      // the turntable turns the car to face the ramp, then it is yours
      const d = Math.atan2(Math.sin(-state.heading), Math.cos(-state.heading)), step = Math.sign(d) * Math.min(Math.abs(d), 1.5 * dt);
      state.heading += step; showroom.table.setEulerAngles(0, (state.heading) * degrees, 0);
      if (Math.abs(d) < .01) { state.heading = 0; state.mode = 'driving'; bayArmed = false; chaseYaw = null; player.cabin.setView(state.view === 'cockpit'); showroom.table.setEulerAngles(0, 0, 0);
        showBanner('Drive up the ramp', '', 2); }
    }
    if (!free.enabled) stepActivity(dtRaw);
    syncParked();
    if (thrown) updateThrown(dt);
    // v110.45 shader warm-up: the cockpit (cabin, gauges, mirror feeds) is drawn for one frame while you are in the
    // first frames on the road (under the fade), so the one-off shader compile is not a hitch when you first switch views
    if (warmCabin > 0 && state.place === 'roam' && state.mode === 'driving' && state.view !== 'cockpit') { warmCabin--; player.cabin.setView(warmCabin === 1); if (!warmCabin) player.cabin.setView(false); }
    if (state.place === 'roam' && (state.mode === 'driving' || state.mode === 'onfoot')) { phase2.updatePolice(dt); phase2.updateRoute(dt);
      if (phase2.police.wanted > 0 && phase2.police.units.length) { const f = phase2.focus(); scare(f.x, f.z, 3); } }
    else audio.siren?.(Infinity);   // no siren outside The Grove (garage, I-95, paused on foot)
    updateRouteArrows();
    activities?.update(dt);   // Claude activity slice
    if (state.mode === 'driving') {
      if (state.place === 'roam') phase2.updateDrivePrompt();
      else byId('prompt').hidden = true;
    }
    if (now - lastBig > 250) { lastBig = now; phase2.drawBig(); syncWallet(); }
    const drivingAudio = state.mode === 'driving' && !free.enabled && !thrown;
    const pedals = drivingAudio ? input() : null;
    audio.update(state, pedals?.gas ?? 0, drivingAudio, drivingAudio && state.view === 'cockpit', !!pedals?.handbrake);
    // crash dents
    while (state.impacts?.length) {
      const hit = state.impacts.shift(), dx = hit.x - state.x, dz = hit.z - state.z, h = state.heading;
      if (dev.invincible) continue;                                   // developer: no damage
      const lx = dx * Math.cos(h) - dz * Math.sin(h), lz = dx * Math.sin(h) + dz * Math.cos(h);
      // v110.41: local panel damage (vehicle-damage-rig.mjs): scrapes, dents, loose and torn-off panels, the engine
      const vel = [Math.sin(h) * state.speed + Math.cos(h) * (state.vLat || 0), 0, Math.cos(h) * state.speed - Math.sin(h) * (state.vLat || 0)];
      // v110.45 the Ninja: a hard hit throws the rider off (a ragdoll); the bike falls over; you get up on foot beside it
      if (player.bike && hit.j > 12000 && state.place === 'roam' && !thrown) { throwRider(vel); continue; }
      const ev = player.hitPanels ? player.hitPanels(lx, lz, hit.j, vel) : (player.dent?.(lx, lz, hit.j), []);
      announceDamage(ev);
      if (!player.hitPanels) state.damage = Math.min(1, (state.damage || 0) + Math.min(1, hit.j / 22000) * .25);
    }
    // v110.43 traffic damage: a dent where it was hit, smoke once badly hurt, a hard enough hit leaves a wreck (hazards on)
    while (state.trafficHits?.length) {
      const h = state.trafficHits.shift(), c = h.car; if (!c?.rig?.hurt) continue;
      const hh = c.heading, dx = h.x - c.x, dz = h.z - c.z, lx = dx * Math.cos(hh) - dz * Math.sin(hh), lz = dx * Math.sin(hh) + dz * Math.cos(hh);
      // v110.73: light contacts never add up to a wreck, and only a serious crash the player caused can add a star
      const contact = trafficContact(h, c); c.health = (c.health ?? 1) - contact.damage; c.rig.hurt(lx, lz, h.j);
      if (contact.crime) phase2.crime(contact.crime, c);
      if (c.health <= 0 && !c.wrecked) { c.wrecked = true; if (c.majorHit) phase2.crime('wreck', c); scare(c.x, c.z); }
    }
    // damage over time: loose panels rattle, debris flies and settles, smoke and fire; what the physics feels
    if (player.updateDamage) {
      const hd = state.heading;
      player.updateDamage(dt, { speed: Math.abs(state.speed), groundAt: (x, z) => gy(x, z) + (world.relief ? world.relief.heightAt(x, z) : 0), solid: (x, z) => !!SURFACE[raster.at(x, z)]?.solid,
        onSmoke: (ez, k) => { effects.emit('engine', state.x + Math.sin(hd) * ez, state.z + Math.cos(hd) * ez, hd, .9, Math.min(1, .35 + k), dt); } });
      const fx = player.damageEffects(); state.enginePower = fx.power; state.damageGrip = fx.grip; state.alignment = Math.max(-.04, Math.min(.04, fx.pull));
      const D = player.damageState(); if (!(D.smoke > 0 || D.burning || D.destroyed)) effects.end('engine');
      if (D.destroyed && !wasDestroyed) audio.sfx?.('explode', 1); wasDestroyed = !!D.destroyed;   // a fire burning out to the explosion
      damageHud(D);
    }
    // tyres: rubber on tarmac when sliding; ruts and dust on dirt and grass whenever rolling
    {
      const v = Math.hypot(state.speed, state.vLat || 0), driving = state.mode === 'driving' && state.place !== 'garage';
      const loose = (state.surfaceLoose || 0) > .4, soft = (state.surfaceDrag || 0) > 1;
      const sliding = driving && (state.sliding || 0) > 0 && v > 2;
      // a bike leaves one mark (its rear tyre, on the centreline), a car two
      const bike = !!player.bike, rearZ = bike ? Math.min(...player.wheels.map(w => w.center[2])) : -1.082;
      if (bike) { effects.end('pR'); dust.end('dR'); }
      for (const [k, lx] of bike ? [['L', 0]] : [['L', .86], ['R', -.86]]) {
        const [x, z] = wheelAt(lx, rearZ);
        if (sliding && !loose && !soft) effects.emit('p' + k, x, z, state.heading, bike ? .16 : .3, Math.min(1, state.sliding / 3), dt); else effects.end('p' + k);
        if (driving && (loose || soft) && v > 3) dust.emit('d' + k, x, z, state.heading, .34, loose ? Math.min(1, v / 20 + (state.sliding || 0) / 2) : Math.min(.4, v / 40), dt); else dust.end('d' + k);
      }
      effects.update(dt); dust.update(dt);
    }
    if (nearMissT > 0) { nearMissT -= dt; if (nearMissT <= 0) byId('nearMiss').style.opacity = '0'; }
    if (state.place === 'roam') { world.update(camera, now * .001); signals.update(now / 1000, here().x, here().z); updateWalkers(dt, now / 1000); }
    else world.water.setParameter('phase', now * .001);
    atmosphere.material.setParameter('phase', now * .001);
    placeScene(dt);
    { // the Roadster's thrusters (lift, turn, thrust plumes), animated every frame
      const live = player.carId === 'roadster' ? (player.thrusters ??= buildThrusters(app, player)) : null;
      if (lastThrusters && lastThrusters !== live) lastThrusters.update(null, dt, false); lastThrusters = live;
      live?.update(state.jet, Math.min(.05, dt), state.mode === 'driving' && state.place !== 'garage' && !free.enabled, { x: state.x, z: state.z, heading: state.heading });
    }
    if ((dev.hitboxes || overlay.on) && state.place === 'roam') overlay.draw({ state, player, cars: traffic.slice(0, trafficCount), parked: parked.filter(c => c.slot), force: dev.hitboxes });
    { // the v109 HUD: speed, gear, revs, boost (or the Roadster's jet tank)
      const on = state.mode === 'driving' && !free.enabled; hud109.setDriving(on);
      if (on) { const kmh = Math.abs(state.speed) * 3.6, g = audio.gauge ? audio.gauge(kmh) : { gear: 1, rev: 0 }, j = state.jet, rocket = hasJets();
        hud109.update({ kmh, reverse: state.speed < -.15, gear: g.gear, rev: g.rev, boost: rocket ? (j ? j.fuel : 100) : state.boostTank ?? 100, lit: !!state.boostLit, label: rocket ? 'THRUST' : 'OVERBOOST',
          text: rocket ? (j && j.thrust ? 'COLD-GAS THRUST' : j && j.lift ? 'LIFT JETS' : j && j.turn ? 'TURN JETS' : airborne(state) ? 'DESCENDING / JETS OFF' : 'B THRUST / SPACE LIFT / Q E ROLL') : '' }); }
    }
    if (state.place === 'roam' && now - lastMini > 100) { lastMini = now; drawMinimap(); }
    if (now - lastHud > 250) {
      lastHud = now;
      const sorted = [...frameTimes].sort((a, b) => a - b), avg = sorted.reduce((s, x) => s + x, 0) / (sorted.length || 1);
      const p95 = sorted[Math.max(0, Math.ceil(sorted.length * .95) - 1)];
      byId('stats').textContent = [(avg ? Math.round(1000 / avg) + ' FPS' : 'Sampling FPS') + ' · p95 ' + (p95 ? p95.toFixed(1) : '—') + ' ms',
        'Draws ' + app.stats.drawCallCount + ' · CPU ' + (app.stats.cpuUpdateTime + app.stats.cpuRenderTime).toFixed(1) + ' ms',
        'Map ' + world.triangles.toLocaleString('en-US') + ' tris · built ' + Math.round(loadMs) + ' ms',
        'Place ' + state.place + ' · ' + (state.surface || '—'), 'Raster ' + canvas.width + ' × ' + canvas.height].join('\n');
      byId('speed').value = (state.speed < -.15 ? 'R ' : '') + Math.round(Math.abs(state.speed) * 3.6);
      byId('surface').textContent = state.place === 'garage' ? '' : ' · ' + (state.surface || '');
      const hud = byId('runHud');
      if (state.place === 'highway') {
        hud.hidden = false;
        const e = exitOf(state.z + 200), toExit = Math.max(0, Math.round(e.z0 - state.z));
        hud.innerHTML = `I-95 RUN<br><b>${Math.round(run.score).toLocaleString('en-US')}</b> pts${run.combo > 1 ? ` · combo ×${run.combo}` : ''}<br>${(run.distance / 1000).toFixed(2)} km` +
          `<br>Next exit: ${e.type.title}${e.type.open ? '' : ' (soon)'} · ${toExit} m`;
      } else if (state.place === 'roam' && (lap.on || lap.best !== null)) {
        hud.hidden = !lap.on && state.surface !== 'dirt';
        const cur = lap.current !== null && lap.on ? lap.current.toFixed(1) + ' s' : 'cross the line';
        hud.innerHTML = `DIRT LOOP<br>Lap <b>${cur}</b><br>Last ${lap.last ? lap.last.toFixed(2) + ' s' : '—'} · Best ${lap.best ? lap.best.toFixed(2) + ' s' : '—'}`;
      } else hud.hidden = true;
      const fh = byId('flightHud');
      if (fh && hasJets() && state.mode === 'driving' && state.place !== 'garage') {
        const j = state.jet || { alt: 0, fuel: 100, floor: 0 }, touch = getComputedStyle(document.querySelector('.touch')).display !== 'none';
        fh.hidden = false; document.body.classList.add('can-lift');
        fh.innerHTML = `ROCKET · ALT <b>${(j.alt).toFixed(1)}</b> m${j.floor > .6 ? ' (roof)' : ''}<br>JETS <b>${Math.round(j.fuel)}%</b>${j.fuel < 15 ? ' <b class="warn">LOW</b>' : ''}` +
          `<br><small>${touch ? 'Hold Lift to rise · Boost: thrust · Drift button: drift' : 'Hold Space to rise · Q/E roll · B thrust · Shift drift'}</small>`;
      } else if (fh) { fh.hidden = true; document.body.classList.remove('can-lift'); }
    }
  });

  if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') {
    globalThis.__groveDebug = {
      app, camera, state, data, design, raster, world, terrain, career, records, beginPrecision, get activities() { return activities; }, get loaner() { return loaner; }, get phase2() { return phase2; }, setPlayer, get garagePlayer() { return garagePlayer; }, traffic, lap, run, roadGraph, parked, HX, walkers, slots, get player() { return player; }, get swaps() { return swaps; },
      get trafficCount() { return trafficCount; },
      setAuto(v) { auto = v; }, input: () => input(), hitWalker, overlay, mouseLook,
      freeCam(x, y, z, yaw, pitch) { if (!free.enabled) byId('freeCamera').click(); free.position.set(x, y, z); free.yaw = yaw; free.pitch = pitch; }, ragdolls, heightMap, jetFloor, driveOut, enterGarage, enterHighway, enterGarageDriving, leaveBay, commitMods, pickCar, get mods() { return mods; }, get showroom() { return showroom; }, get doorOpen() { return doorOpen; }, returnToGrove, startEndless, swapCar, setPose,
      teleport(x, z, h, speed = 0) { setPose(x, z, h, speed); chaseYaw = null; },
      setView(v) { if (state.view !== v) changeCamera(); },
      look(x, y, z, tx, ty, tz) { if (!free.enabled) toggleFree(); free.position.set(x, y, z); const dx = tx - x, dy = ty - y, dz = tz - z; free.yaw = Math.atan2(dx, dz); free.pitch = Math.atan2(dy, Math.hypot(dx, dz)); },
      unlook() { if (free.enabled) toggleFree(); },
      fps() { const s = [...frameTimes].sort((a, b) => a - b); return { avg: 1000 / (s.reduce((a, b) => a + b, 0) / (s.length || 1)), p95: s[Math.ceil(s.length * .95) - 1], worst: s.at(-1), n: s.length }; },
      resetFrames() { frameTimes.length = 0; }
    };
  }
  phase2 = installPhase2({ pc, app, camera, state, raster, S, SURFACE, terrain, world, design, roadGraph, traffic, parked, walkers, styles, trafficRig, poseRig,
    showBanner, byId, gy, onGround, isPressed, stick, mouseLook, clearInput, getPlayer: () => player, setPlayer, stolenCar, place, seedDistrict, assignParking,
    effects, degrees, Geometry, attach, material, buildings: data.buildings, career, activities: records, buyStarter, resetPlayerPose: setPose, audioSfx: (k, v) => audio.sfx?.(k, v), audioSiren: (d, n, c) => audio.siren?.(d, n, c), bailOut: () => bailOut(), punchWalker, garage: () => enterGarage(), garageCar: () => garagePlayer });
  const wallet = byId('careerWallet'), guide = byId('careerGuide');
  const precisionButton = byId('precisionActivity');
  precisionButton.addEventListener('click', () => { beginPrecision(); precisionButton.blur(); });
  const cancelActivity = byId('cancelActivity');
  cancelActivity.addEventListener('click', () => {
    if (records.current?.type === 'precision') finishPrecision(records.fail('Attempt ended'));
    else if (records.current?.type === 'chop') phase2.untrackChop();
  });
  // the tracker (grove-activities-page.mjs) shows live progress; this shows the paid attempt, its End button, and the
  // pay for a while afterwards
  let shownResult = null, resultUntil = 0;
  function updateActivityHud() {
    const current = records.current, hud = byId('activityHud'), title = byId('activityTitle'), detail = byId('activityDetail'), now = performance.now();
    if (records.result !== shownResult) { shownResult = records.result; resultUntil = now + 20000; }
    const result = shownResult && now < resultUntil ? shownResult : null;
    hud.hidden = !current && !result;
    cancelActivity.hidden = !current;
    const cancelLabel = current?.type === 'chop' ? 'Stop tracking' : 'End attempt';
    if (cancelActivity.textContent !== cancelLabel) cancelActivity.textContent = cancelLabel;
    let head = '', text = '';
    if (current?.type === 'precision') {
      head = current.loaner ? 'Paid run · borrowed Civic' : 'Paid run';
      text = current.passes + ' clean ' + (current.passes === 1 ? 'pass' : 'passes');
    } else if (current) head = 'Chop Shop run';
    else if (result) {
      head = result.reason;
      text = result.type === 'precision' && result.payout ? dollars(result.payout) + ' · ' + dollars(result.time) + ' pace · ' + dollars(result.clean) + ' clean · ' + dollars(result.flow) + ' passing' :
        result.payout ? dollars(result.payout) + ' · ' + dollars(result.damage) + ' damage deduction' : 'No payout. You can try again.';
    }
    if (title.textContent !== head) title.textContent = head;
    if (detail.textContent !== text) detail.textContent = text;
  }
  function syncWallet() {
    updateActivityHud();
    const balance = dollars(career.cash);
    if (wallet.textContent !== balance) wallet.textContent = balance;
    const pending = byId('careerLoot');
    const text = career.loot ? dollars(career.loot) + ' to stash' : '';
    if (pending.textContent !== text) pending.textContent = text;
    pending.hidden = !text;
    guide.hidden = state.place !== 'roam' || records.current?.type === 'precision';
  }
  guide.addEventListener('click', event => {
    const button = event.target.closest('[data-career]');
    const point = button && phase2.services[button.dataset.career];
    if (!point || state.place !== 'roam') return;
    phase2.setWaypoint([point.x, point.z]);
    showBanner(point.name, 'Waypoint set', 2);
    button.blur();
  });
  for (const key of ['bank', 'chop']) if (!phase2.services[key]) guide.querySelector('[data-career="' + key + '"]').hidden = true;
  // Claude (activity slice): Bayshore Precision, Chop Shop hot spots / routes / objective tracker, garage and shop dressing
  activities = await installActivities({ onPrecision: precisionEvent, pc, app, world, raster, S, terrain, design, state, phase2, career, slots, byId, showBanner, Geometry, attach, material,
    getPlayer: () => player, airborne, showroom, GX, GZ });
  precisionButton.hidden = !activities?.course;
  installDevMenu({ hasPolice: true, onChange: () => {
    phase2.setNoPolice(dev.noPolice);
    if (state.place === 'garage' && state.mode === 'garage') restoreCareerCar();
    syncGarageUI();
  } });
  phase2.setNoPolice(dev.noPolice);
  resize();
  if (career.garage && career.owns(STARTER_CAR)) {
    enterGarage();
    if (career.given === 'new') showBanner('Your Civic Type R is ready', dollars(career.cash) + ' to spend: fit one upgrade, or drive straight out', 7);
    else if (career.given) showBanner('Garage ready', 'Your save now includes a garage and a Civic Type R. Your money is unchanged.', 7);
  } else {
    phase2.spawnFoot();
    byId('startPanel').hidden = true;
    showBanner('The Grove', 'Start with a ride. Sell a stolen car or visit Bayline Bank.', 5);
  }
  syncWallet();
  app.start();
}

boot().catch(error => {
  console.error(error);
  byId('stats').textContent = 'Renderer unavailable';
  byId('start').hidden = true;
  byId('failure').hidden = false;
  byId('failure').textContent = 'The open world needs WebGL 2: ' + (error?.message || error);
});
