import { installLookSensitivity } from './camera-look.mjs';
import { compassHeading } from './grove-workshop.mjs';
import { bikeCockpit } from './playcanvas-bikecockpit.mjs';
import { f1Cockpit } from './f1-cockpit.mjs';
import { buildTracks, trackSurface, TRACKS, KERB } from './f1-tracks.mjs';
import { lapTimer, loadLaps, ghostAt, LAP_KEY } from './f1-lap.mjs';   // v110.100
import { speedProfile, brakingZones, makeField, aiStep, standings, drawCircuitMap, RACE_LAPS } from './f1-race.mjs';
import { modeUI, landingGrade, approachGuide, buoyMarks, buoyStep, buildWake, buildBuoys } from './grove-craft-ui.mjs';
import { buildRobot, ROBOT_TOP } from './grove-robot.mjs';
import { buildPark, parkSurface, PARK_SPAWN, COASTER, MINE, rideStep, dinoStep, DINO_TIME } from './grove-park.mjs';
import { BOATS, buildBoat, boatStep, fishPress, fishTick, WATER_Y, WIND, sailState } from './grove-boats.mjs';
import { AIRCRAFT, buildAircraft, planeStep, flightClass } from './grove-aircraft.mjs';
import { craftAudio } from './grove-craft-audio.mjs';
import { sorted, navLights, buildCockpit } from './grove-aircraft-dress.mjs';   // v110.101
import { loadExt, EXT_PACKS, SHAPED_CUTS, carve, hingeSurface, surfDebug, debugRed } from './grove-aircraft-ext.mjs';   // v110.112
import { WAKEBOARD, ROPE, buildDolphin, dolphinPose, buildWakeboarder, towTarget, wakeStep } from './grove-water-fun.mjs';
import { buildHeightMap } from './grove-flight.mjs';
import { updateJets, airborne, JETS } from './roadster-jets.mjs';
import { dev, installDevMenu } from './dev-menu.mjs';
import { boostStep } from './boost.mjs';
import { rigSuspension, CHASSIS, CLASS_OF } from './vehicle-suspension.mjs';
import { buildTerrain } from './grove-terrain.mjs';
import { installPhase2 } from './grove-phase2.mjs';
import { installActivities } from './grove-activities-page.mjs';   // Bayshore Precision
import { bindFullscreenButtons } from './fullscreen.mjs';
import { bindChaseView, bindDrawDistance } from './settings109.mjs';
import { ACTIONS, PLAYER_LOOK, makeLook, buildHumanRig, humanGeometry, outfitOf, personMaterial } from './grove-people.mjs';
import { UPGRADES, UPGRADE_LABEL, RIMS, TRIMS, loadMods, saveMods, tunedPerf, suspOverrides, rideDrop, caliperColors, trimRecolor, modsSummary, upgradeEffect } from './garage-tune.mjs';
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
import { trafficDamage } from './grove-contact.mjs';
import { signalLamp, signalStand } from './grove-fixtures.mjs';
import { farBlock, roadLamp, roadPalm, truss } from './grove-roadside.mjs';
import { buildAudio, engineFor } from './playcanvas-audio.mjs';
import { GARAGE, PAINTS, buildCar, modelTrafficStyle, poseRig, trafficRig, performance as perfOf, categoryOf, CATEGORIES, variantOf, surface as carSurface } from './playcanvas-vehicles.mjs';
import { TRAFFIC_COLORS } from './playcanvas-traffic.mjs';
import { buildBoxTruck } from './playcanvas-truck.mjs';
import { furnishGarage, GARAGE_BENCH } from './grove-interiors.mjs';
import { buildDesign, headingOf } from './grove-design.mjs';
import { S, SURFACE, buildRaster, reachable, snapMarkers, ROAD_ONLY } from './grove-raster.mjs';
import { buildGroveWorld } from './playcanvas-grove.mjs';
import { HIGHWAY, exitEdge, highwayCode, exitCuts, DIVIDER, END_WALL, CLOSED_EXIT } from './highway-exit.mjs';
import { makeOpenWorld } from './open-world.mjs';            // v110.113 Open Roads (?world=open)
import { buildOpenRender } from './open-world-render.mjs';
import { makeOpenTraffic } from './open-traffic.mjs';   // v110.114
import { makeGroveExpansion, groveAuthored } from './grove-expansion.mjs';   // v110.115 the Grove expansion
import { buildExpansionRender } from './grove-expansion-render.mjs';
import { buildRoadGraph, makeTraffic, parkingSlots, walkways, walkPose, signal, poseOn, STOP_LINE } from './grove-traffic.mjs';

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
const CAR_KEY = 'slipstream-playcanvas-car';
function chosenCar() {
  let c = {};
  try { c = JSON.parse(localStorage.getItem(CAR_KEY) || '{}') || {}; } catch {}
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
  if (car.bike) return { ...car, choice, cabin: bikeView(app, car), wheelbase: GARAGE[choice.id]?.wheelbase ?? Math.abs(car.wheels[0].center[2] - car.wheels[1].center[2]) };
  if (car.carId === 'f1' || car.eye) { const ax = car.wheels.map(w => w.center[2]); return { ...car, choice, cabin: f1Cockpit(app, car), wheelbase: Math.max(...ax) - Math.min(...ax) }; }   // v110.84: one seat, no road-car cabin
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
const VERGE = 200;
const HX = 0, LANE = 3.6, LANES = [1.5, .5, -.5, -1.5].map(n => HX + n * LANE), EDGE = HIGHWAY.edge, SHOULDER = HIGHWAY.shoulder, PERIOD = HIGHWAY.period, EXIT_AT = HIGHWAY.exitAt, EXIT_LEN = HIGHWAY.exitLength;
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
  // v110.82: exactly the walls that are drawn (highway-exit.mjs)
  const e = exitOf(z), c = highwayCode(x - HX, z - e.z0, e.type.open);
  return c === 'wall' ? HSOLID : c === 'road' ? HROAD : HSHOULDER;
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
    // the exit side follows the wall: one straight-sided piece between each change of the outline
    const cuts = exitCuts(z, z + 50);
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1], b = cuts[i], xa = HX - exitEdge(a + .01 - EXIT_AT) - .6, xb = HX - exitEdge(b - .01 - EXIT_AT) - .6, up = [0, 1, 0];
      const paved = [[xa, .02, a], [xb, .02, b], [HX - EDGE, .02, b], [HX - EDGE, .02, a]];
      road.polygon(paved, '#c9c9c4', [up, up, up, up], null, paved.map(p => [p[0] * .25, p[2] * .25]));
      lit.polygon([[HX - VERGE, .01, a], [HX - VERGE, .01, b], [xb, .01, b], [xa, .01, a]], '#5d7a4a', [up, up, up, up]);
    }
    // verges out to VERGE (past the farthest roadside building, 75-145 m out plus half its width), so every building
    // stands on ground; each tile is exactly one PERIOD long, so the ground is continuous where tiles repeat
    strip(HX + SHOULDER + .6, HX + VERGE, z, z + 50, .01, '#5d7a4a');
  }
  // lane lines: dashed between lanes, solid edges, gore stripes at the exit
  for (let z = 0; z < L; z += 12) for (const k of [-1, 0, 1]) strip(HX + k * LANE - .07, HX + k * LANE + .07, z, z + 4, .03, '#f2f2ee');
  for (const x of [HX - EDGE + .3, HX + EDGE - .3]) for (let z = 0; z < L; z += 50) strip(x - .09, x + .09, z, z + 50, .03, x > HX ? '#e7c24a' : '#f2f2ee');
  for (let z = EXIT_AT - 60; z < EXIT_AT + 40; z += 5) strip(HX - EDGE - 1.6, HX - EDGE - .4, z, z + 2, .031, '#f2f2ee');
  // jersey barriers and light poles
  const barrier = (x, z0, z1) => lit.box(x, 0, (z0 + z1) / 2, .5, .85, z1 - z0, '#bdbcb5', '#cfcec7');
  for (let z = 0; z < L; z += 50) {
    barrier(HX + SHOULDER + HIGHWAY.wall / 2, z, z + 50);
    // the exit side, along the same edge the car stops at
    const cuts = exitCuts(z, z + 50);
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1], b = cuts[i], xa = HX - exitEdge(a + .01 - EXIT_AT), xb = HX - exitEdge(b - .01 - EXIT_AT), w = HIGHWAY.wall, top = .85;
      if (Math.abs(xa - xb) < .01) { barrier(xa - w / 2, a, b); continue; }
      // the slanted piece along the taper: its road side, its back and its top
      for (const [q, n] of [[[[xa, 0, a], [xb, 0, b], [xb, top, b], [xa, top, a]], [1, 0, 0]], [[[xb - w, 0, b], [xa - w, 0, a], [xa - w, top, a], [xb - w, top, b]], [-1, 0, 0]], [[[xa - w, top, a], [xb - w, top, b], [xb, top, b], [xa, top, a]], [0, 1, 0]]])
        lit.polygon(q, n[1] ? '#cfcec7' : '#bdbcb5', [n, n, n, n]);
    }
  }
  // the divider after the gore, and the wall at the end of the exit lane
  for (const [x0, x1, z0, z1, h] of [DIVIDER, END_WALL]) lit.box(HX + (x0 + x1) / 2, 0, EXIT_AT + (z0 + z1) / 2, x1 - x0, h, z1 - z0, '#bdbcb5', '#cfcec7');
  // the exit lane's outer edge line, following the taper
  for (let z = -HIGHWAY.taper; z < EXIT_LEN - 9; z += 6) {
    const xa = HX - exitEdge(z) + .45, xb = HX - exitEdge(z + 6) + .45, up = [0, 1, 0];
    lit.polygon([[xa - .09, .031, EXIT_AT + z], [xb - .09, .031, EXIT_AT + z + 6], [xb + .09, .031, EXIT_AT + z + 6], [xa + .09, .031, EXIT_AT + z]], '#f2f2ee', [up, up, up, up]);
  }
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
    if (!ex.open) {   // v110.82: a barricade right across the exit lane, the same size as what the car hits
      const [x0, x1, z0, z1, h] = CLOSED_EXIT, n = 10, w = (x1 - x0) / n;
      for (let k = 0; k < n; k++) frame.box(HX + x0 + (k + .5) * w, 0, EXIT_AT + (z0 + z1) / 2, w, h, z1 - z0, k % 2 ? '#e8742a' : '#f4f4f0');
    }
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
    if (!a.cross) continue;   // v110.82: the place grove-traffic.mjs found for it (none on short streets)
    const at = poseOn(a.e, a.e.L - a.cross, a.end ? 1 : -1, 0), H = at.heading, fx = Math.sin(H), fz = Math.cos(H), rx = -Math.cos(H), rz = Math.sin(H), cx = at.x, cz = at.z;
    { // the stop line, on the side that drives into the junction
      const v0 = a.e.oneway ? -a.w / 2 + .3 : .25, v1 = a.w / 2 - .3, L = (u, v) => [cx + fx * u + rx * v, .085, cz + fz * u + rz * v];
      zebra.polygon([L(-STOP_LINE - .2, v0), L(-STOP_LINE - .2, v1), L(-STOP_LINE + .2, v1), L(-STOP_LINE + .2, v0)], '#eeeee8', Array(4).fill([0, 1, 0]));
    }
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
  const jetFloor = (x, z) => { if (xOwn(x, z)) return xWater(x, z) ? .5 : xTop(x, z); const c = raster.codeAt(x, z); return c === S.WATER ? .5 : heightMap.at(x, z) * (raster.solid(c) || c === S.TREE ? 1 : 0); };
  const reach = reachable(raster, design.garage.exit.x, design.garage.exit.z, ROAD_ONLY);
  snapMarkers(raster, design.markers, reach);
  const terrain = buildTerrain(raster);                        // v110.43 elevation (grove-terrain.mjs)
  const roadGraph = buildRoadGraph(data, raster);
  const world = buildGroveWorld(app, data, design, raster, terrain, roadGraph.lights);
  /* v110.115 the Grove expansion (grove-expansion.mjs): generated Miami beyond the map's three street connections, in
   * free roam. The roam origin (OX, OZ) is 0 near the Grove; it moves only far out (originStep), when every Grove
   * system pauses (homeRoam). Below, the roam's ground, slope, relief, surface, solids and heights answer from the
   * expansion where it owns the ground (and everywhere while the origin is moved), from the authored map elsewhere. */
  const expansion = makeGroveExpansion({ seed: 1, authored: groveAuthored({ data, design, raster, terrain }), links: design.links });
  let OX = 0, OZ = 0, originShifts = 0;
  const xOwn = (x, z) => OX !== 0 || OZ !== 0 || expansion.owns(x, z);
  const xGround = (x, z) => xOwn(x, z) ? expansion.groundAt(x + OX, z + OZ) : terrain.at(x, z);
  // slope along the heading (bank: across it, rising to the right of travel), as grove-terrain's grade and bank
  const xSlope = (x, z, h, bank = false) => { if (!xOwn(x, z)) return bank ? terrain.bank(x, z, h) : terrain.grade(x, z, h);
    const ux = bank ? -Math.cos(h) : Math.sin(h), uz = bank ? Math.sin(h) : Math.cos(h); return (xGround(x + ux, z + uz) - xGround(x - ux, z - uz)) / 2; };
  const xRelief = (x, z) => xOwn(x, z) ? expansion.reliefAt(x + OX, z + OZ) : world.relief.heightAt(x, z);
  const xTop = (x, z) => xOwn(x, z) ? expansion.topAt(x + OX, z + OZ) - expansion.groundAt(x + OX, z + OZ) : heightMap.at(x, z);   // how tall what stands here is
  const xWater = (x, z) => xOwn(x, z) ? expansion.waterAt(x + OX, z + OZ) : raster.at(x, z) === S.WATER;
  const painted = (() => { const own = [...data.outline, ...data.layout.airport.siteRing, ...data.layout.highway]; return { x0: Math.floor(Math.min(...own.map(p => p[0])) - 40), z0: Math.floor(Math.min(...own.map(p => p[1])) - 40), x1: Math.ceil(Math.max(...own.map(p => p[0])) + 40), z1: Math.ceil(Math.max(...own.map(p => p[1])) + 40) }; })();
  // the Grove's own systems (its traffic, walkers, signals, triggers) run only while the car is on or near its map
  const homeRoam = () => state.place === 'roam' && !OX && !OZ && state.x > painted.x0 - 400 && state.x < painted.x1 + 400 && state.z > painted.z0 - 400 && state.z < painted.z1 + 400;
  const expR = buildExpansionRender(app, expansion, { mats: world.mats, painted, runway: data.layout.airport.extension, tri: globalThis.VehicleModels.triangulate });
  // its own small pool of traffic on the lattice: the last 8 of the 40 cars (the district keeps the first 32)
  const XPOOL_AT = 32, expCars = makeOpenTraffic({ edgesIn: (x0, z0, x1, z1) => expansion.cachedIn(x0, z0, x1, z1).roads, roadsAt: expansion.roadsAt }, 11);
  const textCanvas = world.textCanvas;
  const highway = buildHighway(app, textCanvas);
  // v110.84: the F1 circuits, each a place of its own (f1-tracks.mjs)
  /* v110.101: the owner took the F1 circuits out for now. The code and its tests stay: set CIRCUITS to true to bring back
   * the Modes card, the three circuits, practice and the race. Saved best laps are left in storage. */
  const CIRCUITS = false;
  if (!CIRCUITS) byId('playTracks')?.remove();
  const tracks = CIRCUITS ? buildTracks(app, { pc, Geometry, attach, material, asphaltMaterial }) : {};
  const trackSurf = Object.fromEntries(Object.entries(tracks).map(([k, t]) => [k, trackSurface(t.track, SURFACE, S)]));
  const park = buildPark(app, { pc, Geometry, attach, material }), parkSurf = parkSurface(SURFACE, S);   // v110.97
  /* v110.100: laps are validated (f1-lap.mjs); the old timer's records are dropped. The best lap's trace is the ghost. */
  const store = (() => { try { return localStorage; } catch { return null; } })();
  const laps = loadLaps(store, Object.fromEntries(Object.entries(tracks).map(([k, t]) => [k, t.track])));
  const GHOST_KEY = id => 'slipstream-f1-ghost-' + id;
  const ghostOf = id => { try { const g = JSON.parse(store?.getItem(GHOST_KEY(id)) || 'null'); return g && laps[id] && Math.abs(g.time - laps[id]) < .01 ? g : null; } catch { return null; } };
  const f1lap = { timer: null, last: null, ghost: null, bestSplits: null };
  // braking boards (150 / 100 / 50 m: three, two and one bars) before each big stop, on the outside of the corner
  const profiles = {};
  for (const [id, T] of Object.entries(tracks)) {
    const tr = T.track, prof = profiles[id] = speedProfile(tr), g = new Geometry();
    for (const z of brakingZones(tr, prof)) { let d = tr.head[(z.apex + 20) % tr.n] - tr.head[z.apex]; d = Math.atan2(Math.sin(d), Math.cos(d)); const side = d > 0 ? -1 : 1;
      z.boards.forEach((i, k) => { const h = tr.head[i], lx = Math.cos(h), lz = -Math.sin(h), off = side * (tr.hw + KERB + 1.6), x = tr.c[i][0] + lx * off, zz = tr.c[i][1] + lz * off, fx = Math.sin(h), fz = Math.cos(h);
        const y0 = tr.heightAt(x, zz) - .1; g.box(x, y0, zz, .12, 1.7, .12, '#2a2d31'); g.box(x - fx * .05, y0 + 1.7, zz - fz * .05, Math.abs(fz) * 1.3 + .06, 1.1, Math.abs(fx) * 1.3 + .06, '#f2f2ee');
        for (let b = 0; b < 3 - k; b++) g.box(x - fx * .09, y0 + 1.85 + b * .3, zz - fz * .09, Math.abs(fz) * 1.0 + .04, .14, Math.abs(fx) * 1.0 + .04, '#101214'); }); }
    attach(app, 'Braking boards ' + id, [[g.mesh(app.graphicsDevice), material(.2)]], T.root);
  }
  // the ghost: a see-through blue F1 shape on the best lap's line
  const ghost = (() => { const g = new Geometry(); g.box(0, .12, .2, .9, .45, 4.6, '#5ab0ff'); g.box(0, .1, 2.6, 1.8, .08, .45, '#5ab0ff'); g.box(0, .75, -2.2, 1.0, .1, .45, '#5ab0ff'); g.box(0, .5, -.3, .5, .35, .9, '#5ab0ff');
    for (const [x, z] of [[.85, 1.75], [-.85, 1.75], [.85, -1.85], [-.85, -1.85]]) g.box(x, 0, z, .4, .68, .68, '#5ab0ff');
    const m = new pc.StandardMaterial(); m.diffuse.set(.35, .7, 1); m.emissive.set(.1, .3, .6); m.opacity = .38; m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; m.update();
    const e = attach(app, 'Ghost', [[g.mesh(app.graphicsDevice), m]], app.root); e.enabled = false; return e; })();
  // the race: AI cars in the garage's F1 shape, in five team colours (built on the first race)
  const AI_PAINTS = ['#1e5bc6', '#e8e8e8', '#ff8a00', '#0a7a5a', '#d6c21a'];
  let aiCars = null, race = null;
  const mapCanvas = (() => { const c = document.createElement('canvas'); c.id = 'f1Map'; c.width = 180; c.height = 180; c.hidden = true; document.body.appendChild(c); return c; })();
  // v110.88: boats at Dinner Key Marina (grove-boats.mjs)
  const marinaAt = design.markers.find(m => m.id === 'marina'), boatMeshes = new Map(), fish = { state: 'idle' };
  // v110.96: three launch points: Dinner Key Marina (every boat), the US Sailing Center (the sailboats and the coach boat) and
  // Coral Reef Yacht Club (every boat). The boat goes in at whichever one you are at.
  const ports = [['marina', null], ['sailing', ['Sailboats', 'Coach boat']], ['yachtclub', null]].map(([id, groups]) => { const m = design.markers.find(q => q.id === id); return m && { m, groups }; }).filter(Boolean);
  let boatCar = null, marinaHinted = false, portAt = marinaAt;
  const nearPort = () => homeRoam() ? ports.find(p => Math.hypot(state.x - p.m.x, state.z - p.m.z) < 32) || null : null;
  const nearMarina = () => !!nearPort();
  const wet = (x, z) => raster.at(x, z) === S.WATER;
  function boatEntity(id) {
    if (!boatMeshes.has(id)) { const made = buildBoat(Geometry, BOATS[id]); const e = attach(app, 'Boat ' + id, [[made.geometry.mesh(app.graphicsDevice), material(.3)]], app.root); e.render.castShadows = true; e.enabled = false; e.eye = made.eye;
      if (made.sail) { e.sail = attach(app, 'Sail ' + id, [[made.sail.mesh(app.graphicsDevice), material(.3)]], e); e.sail.setLocalPosition(...made.sailAt); e.sail.render.castShadows = true; }   // v110.100
      boatMeshes.set(id, e); }
    return boatMeshes.get(id);
  }
  function launchBoat(id) {
    const spec = BOATS[id]; if (!spec || !portAt) return; const marinaAt = portAt;
    const clearAt = (x, z) => { for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; if (!wet(x + Math.cos(a) * (spec.L / 2 + 3), z + Math.sin(a) * (spec.L / 2 + 3))) return false; } return wet(x, z); };
    let spot = null;
    for (let r = 8; r < 260 && !spot; r += 3) for (let k = 0; k < 32 && !spot; k++) { const a = k / 32 * Math.PI * 2, x = marinaAt.x + Math.cos(a) * r, z = marinaAt.z + Math.sin(a) * r; if (clearAt(x, z)) spot = [x, z]; }
    if (!spot) { showBanner('Marina', 'No open water nearby', 2.5); return; }
    boatCar = { x: state.x, z: state.z, heading: state.heading };
    const heading = Math.atan2(spot[0] - marinaAt.x, spot[1] - marinaAt.z);
    state.boat = { id, spec, e: boatEntity(id), b: { x: spot[0], z: spot[1], heading, u: 0, v: 0, yaw: 0, plane: 0, t: 0 } };
    state.boat.e.enabled = true; fish.state = 'idle'; cam.yaw = null; if (craft.kind !== 'boat') craft.start('boat');
    Object.assign(state, { x: spot[0], z: spot[1], heading, speed: 0 }); chaseYaw = null;
    player.cabin.setView(false);   // v110.100: aircraft and boats have their own views (C: chase / pilot)
    showBanner(spec.name, 'Space (stopped): fish · E: back to your car', 3.5);
  }
  function leaveBoat() {
    if (!state.boat) return; state.boat.e.enabled = false; state.boat = null; fish.state = 'idle'; craft.stop(); endTow();
    if (boatCar) setPose(boatCar.x, boatCar.z, boatCar.heading, 0); chaseYaw = null; showBanner(wakeEnd || 'Marina', 'Back in your car', 2); wakeEnd = null; dolphins.hide();
    wake.hide(); endBuoys(); player.cabin.setView(state.view === 'cockpit');
  }
  const wake = buildWake(app, { pc, Geometry, attach });
  let buoys = null;
  function startBuoys() {
    const B = state.boat; if (!B) return; endBuoys();
    const marks = buoyMarks({ x: B.b.x, z: B.b.z }, WIND.from, wet);
    if (marks.length < 3) { showBanner('Buoy course', 'Not enough open water here', 2.5); return; }
    buoys = { marks, i: 0, t: 0, done: false, root: buildBuoys(app, { pc, Geometry, attach, material }, marks, WATER_Y) };
    showBanner('Buoy course', 'Round the orange mark upwind (zig-zag: you cannot sail straight into the wind), then the next, then back through the gate', 6);
  }
  function endBuoys() { if (buoys) { buoys.root.destroy(); buoys = null; } }
  function boatDrive(dt, inp) {
    if (state.boat.wake) return wakeDrive(dt, inp);
    const B = state.boat, hit = boatStep(B.b, B.spec, inp, dt, wet);
    dolphins.step(dt, B);
    if (buoys && !buoys.done) { const e = buoyStep(buoys, B.b.x, B.b.z, dt); if (e?.type === 'mark') { showBanner(`Mark ${e.n} of ${e.of - 1}`, e.n === e.of - 1 ? 'Now back through the start gate' : 'On to the next mark', 2); audio.sfx?.('thump', .3); }
      if (e?.type === 'finish') showBanner('Course complete', fmtLap(e.time) + ' · E: back to your car', 6); }
    if (B.spec.type === 'sail') { const st = sailState(B.b); if (st.irons !== B.irons) { B.irons = st.irons; if (st.irons) showBanner('In irons', 'Too close to the wind: steer away from it to fill the sail', 2.5); } }
    state.x = B.b.x; state.z = B.b.z; state.heading = B.b.heading; state.speed = B.b.u; state.surface = 'water';
    if (hit > 2.5) audio.sfx?.('thump', Math.min(1, hit / 10));
    if (Math.abs(B.b.u) < 1.2) { const m = fishTick(fish, dt); if (m) showBanner('Fishing', m, 2); } else if (fish.state !== 'idle') { fish.state = 'idle'; showBanner('Fishing', 'Line in: the boat is moving', 1.5); }
  }
  /* v110.96: dolphins beside a moving boat: a pod of three every so often, for about fifteen seconds */
  const dolphins = (() => {
    let made = null, wait = 8 + Math.random() * 10, on = 0, t = 0;
    const make = () => made ||= [0, 1, 2].map(i => { const e = attach(app, 'Dolphin ' + i, [[buildDolphin(Geometry).mesh(app.graphicsDevice), material(.4)]], app.root); e.enabled = false; return e; });
    const hide = () => { if (made) for (const e of made) e.enabled = false; on = 0; };
    return { hide, step(dt, B) {
      const moving = Math.abs(B.b.u) > 3;
      if (on <= 0) { if (moving) wait -= dt; if (wait <= 0) { on = 15; t = 0; wait = 25 + Math.random() * 30; showBanner('Dolphins!', 'A pod is riding your bow wave', 2.5); } else { hide(); return; } }
      on -= dt; t += dt; if (!moving && on > 2) on = 2;
      const b = B.b, f = [Math.sin(b.heading), Math.cos(b.heading)], r = [Math.cos(b.heading), -Math.sin(b.heading)];
      make().forEach((e, i) => { const p = dolphinPose(t, i, B.spec.L), x = b.x + f[0] * p.z + r[0] * p.x, z = b.z + f[1] * p.z + r[1] * p.x;
        e.enabled = wet(x, z) && p.y > -.6; e.setPosition(x, WATER_Y + p.y, z); e.setEulerAngles(-p.pitch * degrees, b.heading * degrees, 0); });
      if (on <= 0) hide(); } };
  })();
  /* v110.96: car-towed wakeboarding. E beside open water hooks a rider to the car on a rope; E again lets go and you ride on */
  let wakeEnd = null, towHinted = false;
  const tow = { rider: null, rope: null, on: false, side: 1, x: 0, z: 0, heading: 0 };
  const riderEntity = () => tow.rider ||= (() => { const e = attach(app, 'Wakeboarder', [[buildWakeboarder(Geometry).mesh(app.graphicsDevice), material(.35)]], app.root); e.enabled = false; return e; })();
  const ropeEntity = () => tow.rope ||= (() => { const g = new Geometry(); g.beam([0, 0, -.5], [0, 0, .5], .02, '#e8b020', 6); const e = attach(app, 'Tow rope', [[g.mesh(app.graphicsDevice), material(.2)]], app.root); e.enabled = false; return e; })();
  const waterSide = () => { if (!homeRoam() || state.boat || state.plane || state.mode !== 'driving' || player.bike) return 0;
    for (const side of [1, -1]) { const [x, z] = towTarget(state, side); if (wet(x, z) && wet(...towTarget(state, side, ROPE * 1.3))) return side; } return 0; };
  function startTow(side) {
    tow.on = true; tow.side = side; [tow.x, tow.z] = towTarget(state, side); tow.heading = state.heading;
    riderEntity().enabled = true; ropeEntity().enabled = true; showBanner('Wakeboarding', 'Drive along the shore · E lets go of the rope', 4);
  }
  function endTow(msg) { tow.on = false; if (tow.rider) tow.rider.enabled = false; if (tow.rope) tow.rope.enabled = false; if (msg) showBanner('Wakeboarding', msg, 2.5); }
  const vT = new pc.Vec3();
  function towStep(dt) {
    const [tx, tz] = towTarget(state, tow.side), k = Math.min(1, dt * 2.5);
    tow.x += (tx - tow.x) * k; tow.z += (tz - tow.z) * k; tow.heading = Math.atan2(state.x - tow.x, state.z - tow.z);
    if (!wet(tow.x, tow.z)) return endTow('Wiped out on the shore');
    tow.rider.setPosition(tow.x, WATER_Y + .02, tow.z); tow.rider.setEulerAngles(0, tow.heading * degrees, Math.sin(performance.now() / 700) * 6);
    const hx = state.x - Math.sin(state.heading) * 2.2, hz = state.z - Math.cos(state.heading) * 2.2, hy = gy(state.x, state.z) + .6, ry = WATER_Y + 1.0;
    tow.rope.setPosition((hx + tow.x) / 2, (hy + ry) / 2, (hz + tow.z) / 2); vT.set(hx, hy, hz); tow.rope.lookAt(vT);
    tow.rope.setLocalScale(1, 1, Math.hypot(hx - tow.x, hy - ry, hz - tow.z));
  }
  function letGo() {
    const u = Math.abs(state.speed || 0); if (u < 4) { endTow('Too slow to ride on'); return; }
    if (tow.rope) tow.rope.enabled = false; tow.on = false;
    boatCar = { x: state.x, z: state.z, heading: state.heading };
    state.boat = { id: 'wakeboard', wake: true, spec: WAKEBOARD, e: tow.rider, b: { x: tow.x, z: tow.z, heading: tow.heading, u: u * 1.05, v: 0, yaw: 0, plane: 0, t: 0 } };
    Object.assign(state, { x: tow.x, z: tow.z, heading: tow.heading, speed: u }); chaseYaw = null;
    player.cabin.setView(false);   // v110.100: aircraft and boats have their own views (C: chase / pilot)
    showBanner('Rope off', 'Ride on · A/D carve · Space hop', 3);
  }
  function wakeDrive(dt, inp) {
    const B = state.boat, b = B.b, r = wakeStep(b, { steer: inp.steer, hop: isPressed('lift') }, dt, wet);
    state.x = b.x; state.z = b.z; state.heading = b.heading; state.speed = b.u; state.surface = 'water';
    if (r) { wakeEnd = r === 'shore' ? 'Ran onto the shore' : 'Sank to a stop'; leaveBoat(); }
  }
  function poseBoat() {
    if (state.boat.wake) { const b = state.boat.b; state.boat.e.setPosition(b.x, WATER_Y + .02 + (b.hop || 0), b.z); state.boat.e.setEulerAngles(0, b.heading * degrees, Math.sin(b.t * 1.4) * 8); return; }
    const B = state.boat, b = B.b, bob = Math.sin(b.t * 1.3) * .045 * (1 - b.plane * .6), lift = b.plane * Math.min(.25, B.spec.L * .012);
    B.e.setPosition(b.x, WATER_Y + bob + lift, b.z);
    B.e.setEulerAngles(-(b.plane * (1 - b.plane) * 9 + b.plane * 2.5) + Math.sin(b.t * 1.1) * 1.2, b.heading * degrees, -b.yaw * 14 + Math.sin(b.t * .9) * 1.5 + (b.heel || 0) * 14);   // v110.100: a sailboat heels with the wind
    wake.update(B, WATER_Y, b.t);
    if (B.e.sail) { const st = sailState(b), want = st.side * (.1 + (b.sheet ?? .5) * 1.3) * (st.irons ? .3 : 1); B.boom = (B.boom ?? want) + (want - (B.boom ?? want)) * .08; B.e.sail.setLocalEulerAngles(0, B.boom * degrees, st.irons ? Math.sin(b.t * 9) * 4 : 0); }   // the boom swings to leeward; in irons the sail flogs
  }
  // v110.89: aircraft at Miami International (grove-aircraft.mjs)
  const airportAt = design.markers.find(m => m.id === 'airport'), planeMeshes = new Map(), qa1 = new pc.Quat(), qa2 = new pc.Quat(), qa3 = new pc.Quat();
  const runway = [...data.layout.airport.runways].sort((a, b) => Math.hypot(b.to[0] - b.from[0], b.to[1] - b.from[1]) - Math.hypot(a.to[0] - a.from[0], a.to[1] - a.from[1]))[0];
  let planeCar = null, airportHinted = false;
  const nearAirport = () => !!airportAt && homeRoam() && Math.hypot(state.x - airportAt.x, state.z - airportAt.z) < 45;
  /* v110.100: what an aircraft touches: the terrain; buildings and posts (a roof is never a landing); grass drags */
  const planeWorld = { ground: () => 0, top:   // p.y is the height above the local terrain (posePlane adds the terrain)
    (x, z) => xOwn(x, z) ? xTop(x, z) : Math.max(heightMap.at(x, z), world.props.hit(x, z, 0) ? 4 : 0),
    rough: (x, z) => { if (xOwn(x, z)) return expansion.surfaceAt(x + OX, z + OZ) === SURFACE[S.ROAD] ? 1 : 3; const c = raster.at(x, z); return c === S.RUNWAY || c === S.ROAD ? 1 : 3; } };
  let challenge = null, flightAssist = true;
  const RW = { from: runway.from, to: runway.to };
  const craft = craftAudio();   // v110.95: jet, propeller and outboard sounds (the car engine goes quiet meanwhile)
  function planeEntity(id) {
    if (!planeMeshes.has(id)) { const made = buildAircraft(sorted(Geometry), AIRCRAFT[id]); navLights(made.geometry, AIRCRAFT[id]);
      // v110.107: the shaped aircraft's moving surfaces are cut out of their own paint (carve, grove-aircraft-ext.mjs)
      const moving = [];
      for (const c of SHAPED_CUTS[id] || []) for (const [kind, g] of made.geometry.parts()) {
        if (kind !== 'paint') continue;
        const r = carve({ pos: g.positions, nrm: g.normals, uv: g.colors, k: 4, idx: g.indices }, c.box, c.hinge); if (!r.cut.idx.length) continue;
        g.positions = r.body.pos; g.normals = r.body.nrm; g.colors = r.body.uv; g.indices = r.body.idx;
        const s = new Geometry(); s.positions = r.cut.pos; s.normals = r.cut.nrm; s.colors = r.cut.uv; s.indices = r.cut.idx;
        moving.push({ ...hingeSurface(s.positions, c.pivot, c.axis, c.kind, c.name.endsWith('R')), geo: s, kind });
      }
      const meshes = G => G.parts().map(([kind, g]) => [g.mesh(app.graphicsDevice), carSurface(kind)]);
      const e = attach(app, 'Aircraft ' + id, meshes(made.geometry), app.root); e.render.castShadows = true; e.enabled = false;
      const red = surfDebug() && debugRed(pc);
      e.surfs = moving.map(s => { const c = attach(app, 'Surface ' + id, [[s.geo.mesh(app.graphicsDevice), red || carSurface(s.kind)]], e); c.setLocalPosition(...s.pivot); c.render.castShadows = true; return { g: s.g, axis: new pc.Vec3(...s.axis), ent: c }; });
      e.cockpit = attach(app, 'Cockpit ' + id, [[buildCockpit(Geometry, AIRCRAFT[id]).mesh(app.graphicsDevice), material(.25)]], e); e.cockpit.enabled = false;
      // v110.95: the landing gear hangs from its top, so scaling it down folds it into the aircraft
      if (made.gear.indices?.length) { e.gear = attach(app, 'Gear ' + id, meshes(made.gear), e); e.gear.setLocalPosition(0, made.gearH, 0); e.gear.render.castShadows = true; }
      // v110.100: the propeller turns: blades while it idles, a faint disc once it spins up
      if (made.prop) { e.prop = attach(app, 'Propeller ' + id, meshes(made.prop), e); e.prop.setLocalPosition(...made.propAt);
        const dm = new pc.StandardMaterial(); dm.diffuse.set(.15, .16, .18); dm.opacity = .22; dm.blendType = pc.BLEND_NORMAL; dm.depthWrite = false; dm.cull = pc.CULLFACE_NONE; dm.update();
        const dg = new Geometry(); const n = 24, pts = Array.from({ length: n }, (_, k) => [Math.cos(k / n * Math.PI * 2) * made.propR, Math.sin(k / n * Math.PI * 2) * made.propR, 0]); dg.polygon(pts, '#202326', pts.map(() => [0, 0, 1]));
        e.disc = attach(app, 'Propeller disc ' + id, [[dg.mesh(app.graphicsDevice), dm]], e); e.disc.setLocalPosition(...made.propAt); e.propA = 0; }
      e.fixedGear = !!made.fixedGear; e.kinds = made.geometry.parts().map(([k]) => k); applyExt(e, id); planeMeshes.set(id, e); }
    return planeMeshes.get(id);
  }
  /* v110.103: an imported model (grove-aircraft-ext.mjs) replaces the shaped body, glass and wheels once it has loaded; the lamps stay.
   * Until then, or if the files are missing, the shaped model flies. */
  const extModels = {};
  function applyExt(e, id) {
    const X = extModels[id]; if (!X || e.ext) return; e.ext = true;
    // assigning meshInstances destroys the old ones (and their meshes), so hold the lamps' meshes and make new instances of them
    const lamps = e.render.meshInstances.filter((_, i) => e.kinds[i] === 'light').map(mi => { mi.mesh.incRefCount(); return [mi.mesh, mi.material]; });
    e.render.meshInstances = [...lamps, ...X.meshes].map(([m, s]) => new pc.MeshInstance(m, s)); e.render.castShadows = true;
    // v110.105: the moving surfaces, the gear doors (shut when the gear is up) and the burner flames are children of the aircraft; posePlane drives them
    const child = (name, pair, at) => { const c = attach(app, name, [pair], e); c.setLocalPosition(...at); c.render.castShadows = true; return c; };
    e.surfs = X.surfs.map(s => ({ g: s.g, axis: new pc.Vec3(...s.axis), ent: child('Surface', [s.mesh, s.mat], s.pivot) }));
    if (X.doors) e.doors = child('Gear doors', X.doors, [0, 0, 0]);
    e.flames = X.flames.map(n => { const c = attach(app, 'Flame', [X.flame], e); c.setLocalPosition(n.x, n.y, n.z); c.setLocalEulerAngles(-90, 0, 0); c.enabled = false; return { ent: c, r: n.r }; });
    if (e.gear) { e.gear.render.meshInstances = [new pc.MeshInstance(...(X.gearMesh || [X.gear.mesh(app.graphicsDevice), material(.25)]))]; e.gear.setLocalPosition(0, X.top, 0); e.gear.render.castShadows = true; }
  }
  for (const id of Object.keys(EXT_PACKS)) loadExt(pc, app.graphicsDevice, Geometry, './models/', id).then(X => { extModels[id] = X; const e = planeMeshes.get(id); if (e) applyExt(e, id); }, err => console.warn(id + ' model not loaded, the shaped one stays:', err.message));
  function launchPlane(id, chal = challenge ? 'again' : null) {
    if (!AIRCRAFT[id]) return;
    challenge = chal ? { phase: 'takeoff', best: challenge?.best ?? null } : null;
    if (!state.plane) planeCar = { x: state.x, z: state.z, heading: state.heading };
    if (state.plane) state.plane.e.enabled = false;
    const dx = runway.to[0] - runway.from[0], dz = runway.to[1] - runway.from[1], l = Math.hypot(dx, dz), heading = Math.atan2(dx, dz), x = runway.from[0] + dx / l * 25, z = runway.from[1] + dz / l * 25;
    state.plane = { id, spec: AIRCRAFT[id], e: planeEntity(id), gearT: 1, p: { x, y: 0, z, heading, pitch: 0, roll: 0, v: 0, throttle: 0, onGround: true, assist: flightAssist, flap: .5, gearDown: true } };
    joy.pitch = joy.roll = joy.yaw = 0; aimReset();
    const sound = AIRCRAFT[id].type === 'cessna' ? 'prop' : AIRCRAFT[id].type === 'suit' ? 'suit' : 'jet'; if (craft.kind !== sound) craft.start(sound);
    state.plane.e.enabled = true; viewForFlight(true); Object.assign(state, { x, z, heading, speed: 0 }); chaseYaw = null; cam.yaw = null;
    player.cabin.setView(false);   // v110.100: aircraft and boats have their own views (C: chase / pilot)
    showBanner(challenge ? 'Takeoff and landing' : AIRCRAFT[id].name, challenge ? 'Take off, climb past 500 ft, then land back on this runway' : (id === 'cessna' ? 'Mouse steers (click to capture) · S pull / W push · A/D bank · Shift/Ctrl throttle · V flaps · B brakes · L assist' : 'W/S throttle · Space pull / Shift push · A/D roll · Z/X rudder · V flaps · B brakes · L assist'), 6);
  }
  function leavePlane(force = false) {
    if (!state.plane) return false;
    if (force) challenge = null;
    if (!force && (!state.plane.p.onGround || state.plane.p.v > 5)) { showBanner('Flying', 'Land and stop first', 1.5); return false; }
    state.plane.e.enabled = false; state.plane = null; state.jet = null; aimReset(); craft.stop(); viewForFlight(false);
    if (planeCar) setPose(planeCar.x, planeCar.z, planeCar.heading, 0); chaseYaw = null; showBanner('Miami International', 'Back in your car', 2); challenge = null; player.cabin.setView(state.view === 'cockpit'); return true;
  }
  /* v110.101: flying controls. The stick moves like a stick: Space / Down arrow pull (nose up), Shift / Up arrow push,
   * A / D (or the side arrows) roll, Z / X rudder and nosewheel, W / S throttle, B wheel brakes, V flaps (up, take-off,
   * full), K gear, comma / full stop pitch trim, L assist. A held key moves the stick over a moment and it springs back.
   * The touch stick is the stick (pull down for nose up); a gamepad's left stick, right stick x and triggers work too. */
  const joy = { pitch: 0, roll: 0, yaw: 0 }, held = new Set();
  addEventListener('keydown', e => { held.add(e.code); }, true); addEventListener('keyup', e => { held.delete(e.code); }, true); addEventListener('blur', () => held.clear());
  function flightInput(dt) {
    const k = c => (held.has(c) ? 1 : 0), cs = state.plane?.spec.type === 'cessna', roll = clamp(k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), -1, 1);
    // v110.102 (Cessna only): S pulls the nose up, W pushes it down (a little less firmly), A / D bank, Shift / Ctrl move the throttle
    const want = cs ? { pitch: .7 * clamp(k('KeyS') + k('ArrowDown'), 0, 1) - .42 * clamp(k('KeyW') + k('ArrowUp'), 0, 1), roll: .65 * roll, yaw: k('KeyX') - k('KeyZ') }
      : { pitch: clamp(k('Space') + k('ArrowDown') - k('ShiftLeft') - k('ShiftRight') - k('ArrowUp'), -1, 1), roll, yaw: k('KeyX') - k('KeyZ') };
    if (!cs && isPressed('lift')) want.pitch = 1;
    for (const a of ['pitch', 'roll', 'yaw']) { const rate = want[a] ? 2.8 : 5; joy[a] += clamp(want[a] - joy[a], -rate * dt, rate * dt); }
    const out = { pitch: joy.pitch, roll: joy.roll, yaw: joy.yaw + (cs ? .25 * joy.roll : 0), gas: cs ? k('ShiftLeft') || k('ShiftRight') || (isPressed('gas') && !k('KeyW') && !k('ArrowUp') ? 1 : 0) : k('KeyW') || (isPressed('gas') && !k('ArrowUp') ? 1 : 0), reverse: cs ? k('ControlLeft') || k('ControlRight') || (isPressed('reverse') && !k('KeyS') && !k('ArrowDown') ? 1 : 0) : k('KeyS') || (isPressed('reverse') && !k('ArrowDown') ? 1 : 0), brake: k('KeyB') || isPressed('handbrake') && !k('ShiftLeft') && !k('ShiftRight') ? 1 : 0, trim: k('Period') - k('Comma') };
    if (stick.id !== null) { out.roll = stick.x; out.pitch = -stick.y; }
    const pad = navigator.getGamepads?.()?.find(g => g && g.connected);
    if (pad) { const dz = v => Math.abs(v || 0) < .08 ? 0 : v; out.roll = dz(pad.axes[0]) || out.roll; out.pitch = dz(pad.axes[1]) || out.pitch; out.yaw = dz(pad.axes[2]) || out.yaw; out.gas = (pad.buttons[7]?.value > .1 ? 1 : 0) || out.gas; out.reverse = (pad.buttons[6]?.value > .1 ? 1 : 0) || out.reverse; }
    if (cs) cessnaAim(dt, state.plane.p, want, out);
    out.steer = clamp(out.yaw + out.roll, -1, 1);
    return out;
  }
  /* v110.102 (Cessna only): the mouse moves an aim point and the aircraft banks and pulls toward it (the Atoll Aces way: the
   * mouse is not the stick). A / D or S / W take their own axis back at once. Once the aim is reached, or A / D is let go,
   * the bank is held (aim.hold, radians, + right wing down) until you change it. Airborne only; on the ground A / D steer. */
  const aim = { on: false, h: 0, p: 0, at: 0, dx: 0, dy: 0, hold: 0, gamma: 0, gl: false }, wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));
  const aimReset = () => { Object.assign(aim, { on: false, dx: 0, dy: 0, hold: 0, gamma: 0, gl: false }); if (aimDot) aimDot.hidden = true; };
  let aimDot = null;
  function cessnaAim(dt, p, want, out) {
    const bank = -p.roll, keys = want.roll || want.pitch;
    if ((aim.dx || aim.dy) && !p.onGround && !keys && p.assist !== false) {
      if (!aim.on) { aim.on = true; aim.h = p.heading; aim.p = p.pitch; }
      aim.h = p.heading + clamp(wrapPi(aim.h - aim.dx * .003 * lookSensitivity() - p.heading), -1.1, 1.1); aim.p = clamp(aim.p - aim.dy * .003 * lookSensitivity() * lookY(), p.pitch - .8, p.pitch + .8);
    }
    aim.dx = aim.dy = 0;
    if (keys || p.onGround || p.assist === false) aim.on = false;
    if (want.pitch || p.onGround) aim.gl = false;   // W / S or the ground end a held climb
    if (want.roll && p.assist !== false && out.roll * bank > 0 && Math.abs(bank) > 1) out.roll = 0;   // under the assist a held key stops short of a 57 degree bank
    if (want.roll) aim.hold = bank;                                          // the frame the key lets go is the bank it keeps (the touch stick and a pad are as before)
    if (aim.on) {
      const eh = wrapPi(aim.h - p.heading), ep = aim.p - p.pitch;
      aim.hold = -clamp(eh * 2.2, -.6, .6);                              // bank toward the aim (p.roll is the other way round)
      aim.gl = true;
      if (Math.abs(eh) < .03 && Math.abs(ep) < .04 && performance.now() - aim.at > 400) { aim.on = false; aim.hold = bank; }
    }
    if (!p.onGround && p.assist !== false) out.hold = aim.hold;
    aim.gamma = clamp(aim.p - (p.alpha || 0), -.35, .35);   // the assist flies the climb or descent that holds the nose on the aim's pitch, like the bank
    if (!p.onGround && p.assist !== false && aim.gl && !out.pitch) out.gamma = aim.gamma;
    aimMarker(aim.on && !p.onGround, p);
  }
  const aimAt = new pc.Vec3();
  function aimMarker(show, p) {
    if (!show) { if (aimDot) aimDot.hidden = true; return; }
    if (!aimDot) { aimDot = document.createElement('i'); aimDot.style.cssText = 'position:fixed;width:14px;height:14px;margin:-7px 0 0 -7px;border:2px solid #fff;border-radius:50%;box-shadow:0 0 6px #000;pointer-events:none;z-index:5'; document.body.append(aimDot); }
    const c = Math.cos(aim.p), s = camera.camera.worldToScreen(aimAt.set(p.x + Math.sin(aim.h) * c * 400, gy(p.x, p.z) + p.y + Math.sin(aim.p) * 400, p.z + Math.cos(aim.h) * c * 400)), r = canvas.getBoundingClientRect();
    aimDot.hidden = s.z < 0; aimDot.style.left = r.left + s.x + 'px'; aimDot.style.top = r.top + s.y + 'px';
  }
  function cycleFlaps() { const p = state.plane?.p; if (!p) return; p.flap = p.flap >= 1 ? 0 : p.flap >= .5 ? 1 : .5; showBanner('Flaps', p.flap === 0 ? 'Up' : p.flap < 1 ? 'Take-off' : 'Landing', 1.2); }
  function toggleGear() { const P = state.plane; if (!P || P.spec.type === 'cessna' || P.spec.type === 'suit') { if (P) showBanner('Gear', 'Fixed gear', 1.2); return; } if (P.p.onGround) return; P.manualGear = true; P.p.gearDown = P.p.gearDown === false; showBanner('Gear', P.p.gearDown ? 'Down' : 'Up', 1.2); }
  function planeDrive(dt, inp) {
    const P = state.plane, p = P.p, suit = P.spec.type === 'suit';
    const pin = auto || flightInput(dt);
    // the gear: automatic (down when low and slow) until you use K
    if (!P.manualGear && !p.onGround) p.gearDown = p.y < 25 || (p.y < 90 && p.v < P.spec.rotate * 1.5 && p.sink > .5);
    if (!P.manualGear && !p.onGround && p.sink < -1 && p.y > 8) p.gearDown = false;
    const r = planeStep(p, P.spec, suit ? { gas: pin.gas, reverse: pin.reverse, steer: pin.roll, up: pin.pitch > .3, down: pin.pitch < -.3 } : pin, dt, planeWorld);
    if (r?.hit) { audio.sfx?.('thump', Math.min(1, r.speed / 10)); if (r.hit === 'crash') { showBanner('Crashed', 'Taxied into a building · back to the runway', 2.5); launchPlane(P.id); return; } showBanner('Stopped', 'Something is in the way · turn away from it', 1.5); }
    if (r?.landed) flightLanded(r.landed);
    if (challenge && challenge.phase === 'takeoff' && !p.onGround) challenge.phase = 'climb';
    if (challenge && challenge.phase === 'climb' && p.y > 152) { challenge.phase = 'land'; showBanner('Now land', 'Line up with the runway · the HUD guides you down', 4); }
    const wetHit = p.onGround && xWater(p.x, p.z) && p.v > 1;
    if (r?.crash || wetHit) { state.lastCrash = { why: r?.crash || 'the water', x: p.x + OX, z: p.z + OZ, y: p.y }; audio.sfx?.('thump', 1); showBanner('Crashed', 'Into ' + (r?.crash || 'the water') + ' · back to the runway', 2.5); launchPlane(P.id); return; }
    state.x = p.x; state.z = p.z; state.heading = p.heading; state.speed = p.v; state.surface = p.onGround ? 'runway' : 'air';
    state.jet = { alt: p.y, floor: 0, roll: 0, fuel: 100, lift: false, plane: true };
    P.gearT = suit ? 0 : p.gearPos ?? 1;
    if (p.scrape && !P.scraped) { P.scraped = true; audio.sfx?.('thump', .8); showBanner('Tail strike', 'Rotate more gently', 2); } else if (!p.scrape) P.scraped = false;
    if (P.e.gear) { P.e.gear.enabled = P.gearT > .03; P.e.gear.setLocalScale(1, Math.max(.03, P.gearT), 1); }
  }
  function flightLanded(l) {
    const P = state.plane; if (!P) return; const g = approachGuide(RW, P.p.x, P.p.z, 0), opp = approachGuide({ from: RW.to, to: RW.from }, P.p.x, P.p.z, 0);
    const use = Math.abs(Math.atan2(Math.sin(P.p.heading - g.heading), Math.cos(P.p.heading - g.heading))) < Math.PI / 2 ? g : opp;
    const angle = Math.atan2(Math.sin(P.p.heading - use.heading), Math.cos(P.p.heading - use.heading)), mark = landingGrade({ side: use.side, angle, speed: l.speed, sink: l.sink, onRunway: use.onRunway }, P.spec);
    audio.sfx?.('thump', Math.min(1, l.sink / 4));
    if (!challenge || challenge.phase !== 'land') { showBanner('Touchdown', mark.notes.slice(-1)[0], 2); return; }
    challenge.phase = 'done'; challenge.best = Math.max(challenge.best ?? 0, mark.score);
    showBanner(`${mark.grade} · ${mark.score}/100`, mark.notes.join(' · ') + ` · best ${challenge.best}`, 7);
  }
  function posePlane() {
    const P = state.plane, p = P.p;
    P.e.setPosition(p.x, gy(p.x, p.z) + p.y, p.z);
    qa1.setFromEulerAngles(0, p.heading * degrees, 0); qa2.setFromEulerAngles(-p.pitch * degrees, 0, 0); qa3.setFromEulerAngles(0, 0, -p.roll * degrees);
    qa1.mul(qa2).mul(qa3); P.e.setRotation(qa1);
    const inside = P.e.cockpit?.enabled, q = qa2, t = performance.now() / 1000, burn = Math.max(0, (p.throttle - .75) * 4);   // the pilot's view hides the outside parts
    for (const s of P.e.surfs || []) { s.ent.enabled = !inside; if (!inside) s.ent.setLocalRotation(q.setFromAxisAngle(s.axis, ((s.g.de * (p.surf?.de || 0)) + (s.g.da * (p.surf?.da || 0)) + (s.g.dr * (p.surf?.dr || 0))) * degrees)); }
    if (P.e.doors) P.e.doors.enabled = !inside && P.gearT < .5;
    for (const n of P.e.flames || []) { n.ent.enabled = !inside && burn > 0; n.ent.setLocalScale(n.r * .85, n.r * (3 + 7 * burn) * (1 + .1 * Math.sin(t * 70 + n.r * 9)), n.r * .85); }
    if (P.e.prop) { const rpm = .15 + p.throttle * .85; P.e.propA = (P.e.propA + rpm * 40 * (1 / 60)) % (Math.PI * 2); const fast = rpm > .3; P.e.prop.enabled = !fast; P.e.disc.enabled = fast; P.e.prop.setLocalEulerAngles(0, 0, P.e.propA * degrees); }
  }
  function openHangar() {
    const list = byId('marinaList'); if (!list) return;
    const groups = {}; for (const [id, s] of Object.entries(AIRCRAFT)) (groups[s.group] ||= []).push([id, s]);
    list.innerHTML = '<span class="mode-head">MIAMI INTERNATIONAL · PICK AN AIRCRAFT</span>' + Object.entries(groups).map(([g, items]) => `<div class="mode-card mode-tracks" role="group" aria-label="${g}"><b>${g}</b><span class="mode-row wrap">${items.map(([id, s]) => `<button type="button" data-plane="${id}">${s.name}</button>`).join('')}</span></div>`).join('') +
      `<div class="mode-card mode-tracks" role="group" aria-label="Takeoff and landing challenge"><b>Takeoff and landing challenge</b><small>Take off, climb past 150 m, land back on the runway: graded on alignment, speed and smoothness</small><span class="mode-row wrap">${['cessna', 'b727', 'f16'].map(id => `<button type="button" data-plane="${id}" data-challenge="1">${AIRCRAFT[id].name.replace(/ \(.*\)/, '')}</button>`).join('')}</span></div>`;
    list.hidden = false; setPaused(true);
  }
  function openMarina() {
    const list = byId('marinaList'); if (!list) return;
    const port = nearPort() || ports[0]; portAt = port.m;
    const groups = {}; for (const [id, s] of Object.entries(BOATS)) if (!port.groups || port.groups.includes(s.group)) (groups[s.group] ||= []).push([id, s]);
    list.innerHTML = `<span class="mode-head">${String(port.m.name || 'Marina').toUpperCase()} · PICK A BOAT</span>` + Object.entries(groups).map(([g, items]) => `<div class="mode-card mode-tracks" role="group" aria-label="${g}"><b>${g}</b><span class="mode-row wrap">${items.map(([id, s]) => `<button type="button" data-boat="${id}">${s.name}</button>`).join('')}</span></div>`).join('') +
      `<div class="mode-card mode-tracks" role="group" aria-label="Buoy course"><b>Buoy course</b><small>Learn to sail: an upwind mark, a reach, and back through the start</small><span class="mode-row wrap">${['laser', 'c420', 'melges24'].map(id => `<button type="button" data-boat="${id}" data-course="1">${BOATS[id].name}</button>`).join('')}</span></div>`;
    list.hidden = false; setPaused(true);
  }
  const showroom = buildShowroom(app, textCanvas);
  // v110.113 Open Roads (?world=open): the garage ramp leads out into an endless generated world, roads in every
  // direction forever (open-world.mjs: the generator; open-world-render.mjs: streamed round the car). Built the first
  // time you drive out.
  const OPEN_WORLD = new URLSearchParams(location.search).get('world') === 'open';
  let open = null, openGen = null, openCars = null;
  const openWorld = () => { if (!open) { openGen = makeOpenWorld(1); open = buildOpenRender(app, openGen, { textCanvas }); openCars = makeOpenTraffic(openGen); } return open; };
  // v110.114: the district's traffic cars, driven on the generated roads (open-traffic.mjs); hidden ones wait for a spot
  const openActive = () => traffic.slice(0, trafficCount).filter(c => !c.hidden);
  if (OPEN_WORLD) { document.body.classList.add('open-roads'); document.title = 'Slipstream — Open Roads Beta';
    const act = document.querySelector('nav .nav-active'), link = byId('navOpen'); if (act) act.textContent = 'OPEN ROADS'; if (link) { link.textContent = 'THE GROVE'; link.href = './grove.html'; } }
  const loadMs = performance.now() - t0;
  // the drive surface: the raster plus the props it cannot hold (posts, poles, gantry legs: grove-colliders.mjs)
  const POST = { name: 'post', grip: 0, solid: true };
  const surfaceAt = (x, z) => {
    if (xOwn(x, z)) return !OX && !OZ && world.props.hit(x, z, state.jet?.alt || 0) ? POST : expansion.surfaceAt(x + OX, z + OZ);
    if (world.props.hit(x, z, state.jet?.alt || 0)) return POST;
    const surface = SURFACE[raster.codeAt(x, z)];
    const shop = world.workshop;
    if (!shop || surface.solid) return surface;
    const dx = x - shop.x, dz = z - shop.z, fx = Math.sin(shop.heading), fz = Math.cos(shop.heading);
    const side = Math.abs(dx * fz - dz * fx), along = dx * fx + dz * fz;
    const apron = Math.hypot(shop.approach[0] - shop.x, shop.approach[1] - shop.z);
    return ((side < 6 && along >= -6 && along <= 6) || (side < 3.4 && along > 6 && along < apron)) ? SURFACE[S.ROAD] : surface;
  };   // v110.47: exact building / wall edges
  // district street life
  const streets = makeTraffic(roadGraph);
  const slots = parkingSlots(data, raster, Math.random, world.relief.bays, world.stalls), walks = walkways(data, raster);
  const signals = buildSignals(app, roadGraph.lights, world.props, terrain);
  const overlay = makeCollisionOverlay(app, { raster, props: world.props, relief: world.relief, solidCode: c => !!SURFACE[c]?.solid, groundAt: (x, z) => gy(x, z) });
  const walkers = buildWalkers(app, 24);

  // ---- player (rebuilt live in the garage)
  let player = buildPlayer(app, atmosphere.layer, chosenCar());
  const hud109 = installHud109(); let lastThrusters = null; const ui = modeUI(); let lastMap = 0;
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
  const ragdolls = buildRagdollPool(app, 5), wallsAt = { solid: (x, z) => xOwn(x, z) ? false : raster.solidAt(x, z) || world.props.hit(x, z, 0), groundAt: (x, z) => gy(x, z) + xRelief(x, z) };
  function hitWalker(w, vx, vz, heading) {
    if (w.rag) { ragdolls.release(w.slot); w.rag = null; }
    w.rag = makeRagdoll(w.x, w.z, heading, gy(w.x, w.z)); scare(w.x, w.z); strike(w.rag, vx, vz, player.bike ? 1.05 : .82);
    w.knocked = Math.hypot(vx, vz) < 7;   // v110.47: a slow knock (under 25 km/h): they get up again and run
    w.slot = ragdolls.take(w, w.outfit); w.e.enabled = false; w.rig.root.enabled = false;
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
        // knocked down by a slow bump: after lying still a moment they get up where they lie and run off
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
      // v110.44 panic (an explosion, a wreck, someone hit): run away along the path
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
      // an offset off the path (getting up where they fell) that eases back onto it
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
  function fixTraffic(c) { c.rig.recycle?.(); c.health = 1; c.wrecked = false; c.dynamic = false; effects.end('wreck' + c.index); }
  function seedDistrict() {
    traffic.forEach(fixTraffic);
    const active = traffic.slice(0, Math.min(trafficCount, XPOOL_AT)); active.forEach(c => { c.x = c.z = undefined; }); streets.setFleet(active);   // spawn spacing
    traffic.forEach((c, i) => {
      if (i >= trafficCount) { c.entity.enabled = c.shadow.enabled = false; return; }
      streets.place(c, state, 40, 320); c.entity.enabled = c.shadow.enabled = true;
    });
  }
  function driveDistrict(dt, t) {
    const active = traffic.slice(0, Math.min(trafficCount, XPOOL_AT));
    streets.update(active, dt, t, state);
    for (const c of active) {
      if (c.dynamic) {
        slide(c, dt);
        c.stopped = Math.hypot(c.vx, c.vz) < .4 ? (c.stopped || 0) + dt : 0;
        if (raster.solid(raster.at(c.x, c.z))) { c.vx = c.vz = 0; c.w = 0; }
      }
      const H1 = here(), d = Math.hypot(c.x - H1.x, c.z - H1.z);
      if (xOwn(H1.x, H1.z)) continue;   // v110.115: on expansion land there are no district streets round the player to put a car on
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
  let phase2 = null, activities = null;   // activities: grove-activities-page.mjs (Claude activity slice)   // on foot, map, buildings (grove-phase2.mjs), installed once everything it uses exists
  // v110.43 elevation: the ground height in the free-roam district (0 in the garage room and on the endless I-95); things
  // on the ground sit on it and tilt with its slope (pitch along the heading, roll across it)
  const gy = (x, z) => state.place === 'roam' ? xGround(x, z) : state.place === 'open' ? open.heightAt(x, z) : state.place === 'track' ? tracks[state.track]?.track.heightAt(x, z) || 0 : 0;   // v110.100: Spa's hills
  function onGround(e, x, z, heading, y0 = .018) {
    e.setPosition(x, gy(x, z) + y0, z); e.setEulerAngles(0, heading * degrees, 0);
    if (state.place === 'roam') e.rotateLocal(-Math.atan(xSlope(x, z, heading)) * degrees, 0, -Math.atan(xSlope(x, z, heading, true)) * degrees);
    else if (state.place === 'track' && tracks[state.track]?.track.elev) { const t = tracks[state.track].track; e.rotateLocal(-Math.atan(t.grade(x, z, heading)) * degrees, 0, -Math.atan(t.bank(x, z, heading)) * degrees); }
    else if (state.place === 'open' && open) e.rotateLocal(-Math.atan(open.grade(x, z, heading)) * degrees, 0, -Math.atan(open.bank(x, z, heading)) * degrees);
  }
  // parked in your bay (or being turned to face the ramp): showroom orbit camera, bay panel, no driving controls
  const inBay = () => state.place === 'garage' && (state.mode === 'garage' || state.mode === 'leaving');
  let lastParked = null;
  let lastFoot = null;
  const syncParked = () => { const p = inBay(); if (p !== lastParked) { lastParked = p; document.body.classList.toggle('in-bay', p); }
    const f = state.mode === 'onfoot'; if (f !== lastFoot) { lastFoot = f; document.body.classList.toggle('on-foot', f);
      for (const [k, car, foot] of [['handbrake', 'Drift', 'Run'], ['gas', 'Gas', 'Walk'], ['lift', 'Lift', 'Jump']]) { const b = document.querySelector(`.touch-pedals [data-drive="${k}"]`); if (b) b.textContent = f ? foot : car; } } };   // v110.45: touch controls on foot too
  // up on the jets the car clears whatever is lower than it (walls, cars' paths, roofs it is above, the bay) and drives
  // on air; anything taller still stops it, and outside the map stays closed at any height
  const AIR = { ...SURFACE[S.ROAD], name: 'air' }, ROOF = { ...SURFACE[S.PAVE], name: 'roof' };
  const jetSurfaceAt = (x, z) => {
    const c = raster.codeAt(x, z), j = state.jet;
    if (xOwn(x, z)) return j && j.alt > 0 && j.alt > jetFloor(x, z) + .1 ? AIR : surfaceAt(x, z);
    if (world.props.hit(x, z, j ? j.alt : 0)) return POST;
    if (!j || j.alt <= 0 || c === S.OUT) return SURFACE[c];
    const top = jetFloor(x, z);
    if (j.alt >= top - .05) return j.alt > top + .1 ? AIR : top > .6 ? ROOF : SURFACE[c];
    return SURFACE[c];
  };
  const WALL = SURFACE[S.BUILDING], FLOOR = { ...SURFACE[S.PAVE], name: 'concrete' };
  const garageSurface = (x, z) => showroom.solidAt(x, z) ? WALL : FLOOR;
  // v110.47 (QA): thin solids as exact shapes against the car's rectangle, in their height band (grove-colliders box())
  const obstacle = (x, z, h, B, L) => { const alt = state.jet ? state.jet.alt : 0;
    const a = !OX && !OZ ? world.props.box(x, z, h, B, L, alt, alt + (player.bounds?.max?.[1] || 1.35)) : null;
    const b = expansion.obstacle(x + OX, z + OZ, h, B, L, alt > 0 ? expansion.groundAt(x + OX, z + OZ) + alt : -1e9);   // v110.115
    if (b) { b.cx -= OX; b.cz -= OZ; }
    return a && b ? (a.pen >= b.pen ? a : b) : a || b; };
  const vehicle = () => Object.assign(player, { world: { surfaceAt: state.place === 'open' ? open.surfaceAt : state.place === 'park' ? parkSurf : state.place === 'track' ? trackSurf[state.track] : state.place === 'highway' ? highwaySurface : state.place === 'garage' ? garageSurface : hasJets() ? jetSurfaceAt : surfaceAt,
    obstacle: state.place === 'open' ? (x, z, h, B, L) => { const alt = state.jet ? state.jet.alt : 0; return open.obstacle(x, z, h, B, L, alt, alt + (player.bounds?.max?.[1] || 1.35)); } : state.place === 'roam' ? obstacle : state.place === 'highway' && state.jet ? (x, z, h, B, L) => highwayObstacle(x, z, h, B, L, state.jet.alt, state.jet.alt + (player.bounds?.max?.[1] || 1.35)) : null } });
  const RUN_KEY = 'tokyo-slipstream-grove-i95-run', GARAGE_HINT = byId('startHint').textContent;
  const OPEN_HINT = 'Pick a car, then drive up the ramp: Open Roads goes on forever in every direction. G brings you back here.';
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
  const driveKeys = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'reverse', ArrowDown: 'reverse', Space: 'lift', ShiftLeft: 'handbrake', ShiftRight: 'handbrake', KeyA: 'left', ArrowLeft: 'arrowLeft', KeyD: 'right', ArrowRight: 'arrowRight', KeyQ: 'lookLeft', KeyE: 'lookRight', ControlLeft: 'boost', ControlRight: 'boost' };   // v110.84: boost is Ctrl (was B)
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
  // the car's saved customization (garage-tune.mjs): looks are part of the build (choice), upgrades are applied live
  let mods = storedMods(player.choice.id); if (!mods.paint) mods.paint = player.choice.paint;
  function applyTune() {
    if (!('basePerf' in player)) player.basePerf = player.perf ?? null;
    const t = mods.tune, cls = CLASS_OF[player.carId] || 'road';
    player.perf = tunedPerf(player.basePerf, t);
    player.suspTune = suspOverrides(CHASSIS[cls] || CHASSIS.road, t.susp); player.susp = null;   // rebuilt with the new springs next frame
    player.rideDrop = rideDrop(t.susp);
  }
  const visualOf = (id, m, special) => ({ id, paint: m.paint, special: !!special && id !== 'rennsport', rims: m.rims, trim: m.trim, brakes: m.tune.brakes >= 2 ? 2 : m.tune.brakes });
  let savedAt = 0;
  function commitMods(patch, rebuild = true) {
    if (state.place !== 'garage') return;
    mods = { ...mods, ...patch, tune: { ...mods.tune, ...(patch.tune || {}) } };   // v110.80: every part is free
    saveMods(storage, player.choice.id, mods); savedAt = performance.now();
    const next = visualOf(player.choice.id, mods, player.choice.special);
    if (rebuild && JSON.stringify(next) !== JSON.stringify(player.choice)) swapCar(next); else { applyTune(); bay.sync(); }
  }
  function swapCar(choice, remember = true) {
    if (remember) try { localStorage.setItem(CAR_KEY, JSON.stringify({ id: choice.id, paint: choice.paint, special: choice.special })); } catch {}
    const cockpit = state.view === 'cockpit';
    // The last few cars are kept, hidden, so going back to one is instant. v110.80: older ones are removed (KEEP_CARS)
    player.cabin.setView(false);
    app.scene.layers.remove(player.cabin.layer);
    player.root.enabled = false;
    const key = JSON.stringify(choice);
    player = playerCache.get(key) || buildPlayer(app, atmosphere.layer, choice);
    playerCache.delete(key); playerCache.set(key, player); garagePlayer = player;   // the newest is last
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
    bay.sync();
    swaps++;
    trimCars();
  }
  /* v110.80: with the whole garage open, keeping every car, edition and paint built in a visit used gigabytes. Keeps the
   * newest KEEP_CARS. The bike stays: its rider's view has a page layer of its own. */
  const KEEP_CARS = 4;
  function trimCars() {
    const old = [...playerCache].filter(([, p]) => p !== player && !p.bike);
    for (const [key, p] of old.slice(0, Math.max(0, old.length - (KEEP_CARS - 1)))) {
      playerCache.delete(key);
      p.repair?.(); p.thrusters?.destroy(); p.cabin.destroy?.(); p.root.destroy();
    }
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
    player = next; garagePlayer = player;
    if (player.cabin.layer !== stubLayer && !app.scene.layers.layerList.includes(player.cabin.layer)) app.scene.layers.insertOpaque(player.cabin.layer, app.scene.layers.layerList.length);
    player.root.enabled = true; setCameraLayers();
    player.cabin.setView(cockpit && state.mode === 'driving');
    playerShadow.setLocalScale(player.width * 1.3, 1, player.length * .58);
    const wasStarted = !!audio.started; audio.close(); audio = buildAudio(engineFor(player.carId, player.special));
    if (wasStarted) { audio.start(); audio.started = true; }
    Object.assign(state, { damage: 0, alignment: 0, enginePower: 1, damageGrip: 1 }); player.susp = null;
  }
  // a different car: its own saved paint, wheels, trim and upgrades
  function pickCar(id, remember = true) { if (!GARAGE[id]) return; mods = storedMods(id); if (!mods.paint) mods.paint = GARAGE[id].paint || player.choice.paint; swapCar(visualOf(id, mods, false), remember); }
  // v110.47: a car is built when the choice settles (arrowing through the list fired a full rebuild per step)
  let pickT = 0; const pickSoon = id => { clearTimeout(pickT); pickT = setTimeout(() => { if (state.place === 'garage' && state.mode === 'garage' && id !== player.choice.id) pickCar(id); }, 220); };

  // ---- your bay (v110.42): the 3D car on the turntable is the preview; every change is built and saved at once
  let bayTab = null;   // v110.84: the garage tab being looked at (null: the current car's)
  const bay = (() => {
    const el = byId('bayPanel'), access = byId('garageAccess'), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const chips = (name, list, cur) => list.map(([v, label, sw]) => `<button type="button" data-${name}="${v}" aria-pressed="${String(v) === String(cur)}"${sw ? ` style="--sw:${sw}"` : ''}>${sw ? '<i></i>' : ''}${esc(label)}</button>`).join('');
    const bar = (label, v, max, txt) => `<div class="bay-stat"><span>${label}</span><b style="--v:${Math.max(4, Math.min(100, v / max * 100)).toFixed(1)}%"><i></i></b><em>${txt}</em></div>`;
    function render() {
      const c = player.choice, e = GARAGE[c.id], D = player.damageState?.(), PF = player.perf, B = player.basePerf ?? null;
      const top = (PF ? PF.top * 1.03 : 80) * 3.6, kw = (PF ? PF.power : 1) * 478 / 1640 * (e.mass || 1640) | 0;
      const bad = D ? Object.values(D.panels || {}).filter(p => p.state && p.state !== 'ok').length : 0, eng = D ? Math.round((D.engine ?? 1) * 100) : 100;
      const damaged = bad > 0 || eng < 100 || (D?.susp || []).some(v => v < 1);
      const paintable = c.id !== 'rennsport' && !c.special, looks = !e.bike;
      const edition = globalThis.VehicleModels?.editions?.[c.id];
      // v110.84: tabs for cars, trucks, SUVs and bikes; the Rennsport is the 911's special edition (a tick, not a list entry)
      const tab = bayTab || categoryOf(c.id), listId = GARAGE[c.id].editionOf || c.id;
      const roster = Object.entries(GARAGE).filter(([id, item]) => !item.editionOf && categoryOf(id) === tab).map(([id, item]) => `<option value="${id}">${esc(item.name)}</option>`).join('');
      const tabs = CATEGORIES.map(([k, label]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${k === tab}">${label}</button>`).join('');
      // v110.92: an entry with editionOf is its base vehicle's special edition (the Rennsport, the OneWheel, the pizza Vespa...)
      const variant = variantOf(listId), hasEdition = !!variant || (edition && !e.noEdition);
      const editionLabel = c.id === 'rennsport' || c.id === 'porsche' ? 'Rennsport' : variant ? GARAGE[listId].editionName || GARAGE[variant].name : e.editionName || edition?.name;
      const stages = k => UPGRADES[k].map((u, i) => [i, u.name]);
      el.innerHTML = `<header><small>YOUR CAR</small><b>${esc(e.name)}</b><span class="bay-saved" ${savedAt && performance.now() - savedAt < 2500 ? '' : 'hidden'}>Saved ✓</span></header>
        <div class="bay-columns"><div>
        <div class="bay-tabs" role="tablist" aria-label="Vehicle type">${tabs}</div>
        <label class="bay-row"><span>Car</span><select id="carSelect" data-car aria-label="Car">${categoryOf(c.id) === tab ? '' : '<option value="" selected>Choose…</option>'}${roster}</select></label>
        ${hasEdition ? `<label class="bay-row"><span>${esc(editionLabel)}</span><input type="checkbox" data-edition ${c.special || GARAGE[c.id].editionOf ? 'checked' : ''}></label>` : ''}
        ${paintable ? `<div class="bay-row"><span>Paint</span><div class="bay-chips swatches">${chips('paint', Object.entries(PAINTS).map(([k, v]) => [k, k[0].toUpperCase() + k.slice(1), v]), c.paint)}<label class="bay-custom" style="--sw:${paintHex(c.paint)}"><i></i>Custom<input type="color" data-custom value="${/^#/.test(paintHex(c.paint)) ? paintHex(c.paint) : '#c8d3d2'}" aria-label="Custom paint"></label></div></div>` : `<p class="bay-note">${c.id === 'rennsport' ? 'Rennsport: its race livery stays on.' : 'Special edition: its own finish.'}</p>`}
        <div class="bay-row"><span>Wheels</span><div class="bay-chips swatches">${chips('rims', Object.entries(RIMS).map(([k, r]) => [k, r.name, r.colors ? r.colors.spokeFace : '#454b52']), c.rims)}</div></div>
        ${looks ? `<div class="bay-row"><span>Trim</span><div class="bay-chips">${chips('trim', Object.entries(TRIMS).map(([k, t]) => [k, t.name]), c.trim)}</div></div>` : ''}
        </div><div>
        ${Object.keys(UPGRADES).filter(k => !(e.bike && k === 'susp')).map(k => `<div class="bay-row"><span>${UPGRADE_LABEL[k]}</span><div class="bay-chips seg">${chips('up-' + k, stages(k), mods.tune[k])}</div></div><p class="bay-effect">${esc(UPGRADE_LABEL[k])}: ${esc(UPGRADES[k].map((u, i) => i ? u.name + ' ' + upgradeEffect(k, i) : '').filter(Boolean).join(' · '))}</p>`).join('')}
        <div class="bay-stats">${bar('Power', kw, 1300, kw + ' kW')}${bar('Top speed', top, 560, Math.round(top) + ' km/h')}${bar('Grip', PF ? PF.grip : 1, 1.6, '×' + (PF ? PF.grip : 1).toFixed(2))}${bar('Braking', PF ? PF.brake : 1, 1.5, '×' + (PF ? PF.brake : 1).toFixed(2))}</div>
        <div class="bay-repair ${damaged ? 'bad' : ''}"><span>${damaged ? `Damage: ${bad} panel${bad === 1 ? '' : 's'} · engine ${eng}%` : 'No damage'}</span><button type="button" data-repair ${damaged ? '' : 'disabled'}>Repair · free</button></div>
        <p class="bay-note">${esc(modsSummary(mods))} · saved for this car</p></div></div>`;
      if (categoryOf(c.id) === tab) el.querySelector('[data-car]').value = listId;
      byId('garageSummary').textContent = e.name.toUpperCase();
    }
    el.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.tab) { bayTab = b.dataset.tab; render(); return; }
      if (b.dataset.paint) commitMods({ paint: b.dataset.paint });
      else if (b.dataset.rims) commitMods({ rims: b.dataset.rims });
      else if (b.dataset.trim) commitMods({ trim: b.dataset.trim });
      else if ('repair' in b.dataset) { player.repair?.(); effects.end('engine'); Object.assign(state, { damage: 0, alignment: 0, enginePower: 1, damageGrip: 1 }); savedAt = 0; render(); damageHud(player.damageState?.() || { panels: {}, susp: [1], engine: 1 }); }
      else for (const k of Object.keys(UPGRADES)) if (b.dataset['up-' + k] !== undefined || b.getAttribute('data-up-' + k) !== null) commitMods({ tune: { [k]: Number(b.getAttribute('data-up-' + k)) } });
    });
    el.addEventListener('change', ev => {
      if (ev.target.matches('[data-car]')) { if (!ev.target.value) return; bayTab = null; pickSoon(ev.target.value); if (GARAGE[ev.target.value]) showBanner(GARAGE[ev.target.value].name, 'Getting it ready', 3); }
      else if (ev.target.matches('[data-edition]') && state.mode === 'garage' && state.place === 'garage') {
        const id = player.choice.id, base = GARAGE[id].editionOf || id, variant = variantOf(base);
        if (variant) pickSoon(ev.target.checked ? variant : base);
        else swapCar(visualOf(id, mods, ev.target.checked));
      }
      else if (ev.target.matches('[data-custom]')) commitMods({ paint: ev.target.value.toLowerCase() });
    });
    return { sync() { if (!el.hidden) render(); }, show(on) { el.hidden = !on; access.hidden = on; if (on) render(); } };
  })();
  applyTune();
  bay.sync();

  // ---- places
  const fade = byId('fade');
  function flash() { fade.style.transition = 'none'; fade.style.opacity = '1'; requestAnimationFrame(() => { fade.style.transition = ''; fade.style.opacity = '0'; }); }
  /* v110.100: one way out of every vehicle mode. Any change of place (a circuit, the park, I-95, the garage, free roam) first
   * puts away the boat, aircraft, tow, robot, ride and dinosaur run, stops their sounds, drops held keys and the touch stick,
   * and clears their HUD, so the road car you had is the one that appears. */
  function endCraft(name = state.place) {
    if (state.boat) { state.boat.e.enabled = false; state.boat = null; }
    if (state.plane) { state.plane.e.enabled = false; state.plane = null; }
    fish.state = 'idle'; craft.stop(); if (tow.on) endTow(); dolphins.hide(); wakeEnd = null; cam.yaw = null;
    if (bot.t > 0 || bot.dir) robotFolded();
    if (state.ride) endRide(true); if (state.dino) stopDino();
    state.jet = null; showFlightUI(false); clearInput(); chaseYaw = null;
    const hud = byId('flightHud'); if (hud) hud.hidden = true; document.body.classList.remove('on-water', 'in-air');
    player.root.enabled = playerShadow.enabled = true; wake.hide(); endBuoys(); challenge = null; viewForFlight(false); player.cabin.setView(state.view === 'cockpit' && name !== 'garage');
  }
  let groundFog = null;   // the weather's own fog, put back after flying; in the air it is only pushed further out
  function viewForFlight(on) {
    const fog = app.scene.fog; camera.camera.farClip = on ? 6000 : 1100; if (world) world.viewRadius = on ? 2200 : 0;
    if (on) { groundFog ||= { start: fog.start, end: fog.end }; fog.start = groundFog.start * 5; fog.end = groundFog.end * 6.5; }
    else if (groundFog) { fog.start = groundFog.start; fog.end = groundFog.end; groundFog = null; }
  }
  function place(name) {
    if (paused) setPaused(false);
    endCraft(name);
    if (free.enabled) toggleFree();
    if (!bigMap.hidden) phase2?.toggleMap(false);
    lap.on = false;
    lap.current = null;
    state.place = name;
    world.setVisible(name === 'roam'); expR.root.enabled = name === 'roam'; if (name === 'roam') for (const c of traffic.slice(XPOOL_AT)) { c.ow = null; c.hidden = true; c.dynamic = false; }
    highway.setVisible(name === 'highway'); showroom.setVisible(name === 'garage'); open?.setVisible(name === 'open');
    for (const [k, t] of Object.entries(tracks)) t.setVisible(name === 'track' && state.track === k);   // v110.84
    park.setVisible(name === 'park');   // v110.97 (rides and the dinosaur run end in endCraft)
    if (name !== 'track') { endRace(); f1lap.timer = null; } ghost.enabled = false; mapCanvas.hidden = name !== 'track';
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
    byId('minimap').hidden = name !== 'roam' && name !== 'open';
    byId('placeName').textContent = name === 'open' ? 'Open Roads' : name === 'track' ? (TRACKS[state.track]?.name || 'Circuit') : name === 'garage' ? 'Garage' : name === 'highway' ? 'I-95 North' : name === 'interior' ? (phase2?.inside?.name || 'Inside') : 'The Grove';
    app.scene.fog.end = name === 'highway' ? 900 : name === 'track' ? 1100 : name === 'open' ? 900 : 640;
    chaseYaw = null;
    flash();
  }
  function setPose(x, z, heading, speed = 0) {
    Object.assign(state, initialVehicle({ x, z, heading }), { speed, contactGrace: 0, damage: state.damage || 0, alignment: state.alignment || 0, jet: null });
    showFlightUI(false);
  }
  function enterGarage() {
    clearThrown();
    phase2?.onGarage();
    if (player.rider) { player.rider.away = false; player.rider.enabled = true; state.bikeDown = false; }   // v110.64
    player.root.enabled = true;
    playerShadow.enabled = true;
    place('garage'); state.mode = 'garage';
    setPose(GX, GZ, 0);
    // the garage repairs the car: panels back on, dents out, debris cleared, engine and suspension restored
    player.repair?.(); effects.end('engine'); state.damage = 0; state.alignment = 0; state.enginePower = 1; state.damageGrip = 1; damageHud(player.damageState?.() || { panels: {}, susp: [1], engine: 1 });
    player.cabin.setView(false);
    byId('startPanel').hidden = false; byId('stateTitle').textContent = 'Garage'; byId('startHint').textContent = OPEN_WORLD ? OPEN_HINT : GARAGE_HINT;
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
    player.cabin.setView(false); clearInput();
    byId('startPanel').hidden = false; byId('stateTitle').textContent = 'Garage'; byId('startHint').textContent = OPEN_WORLD ? OPEN_HINT : GARAGE_HINT;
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
    if (OPEN_WORLD) { enterOpen(speed); return; }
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
  // v110.113: out of the garage onto the drive, facing the road; the world round it is built before the first frame
  function enterOpen(speed = 0) {
    const o = openWorld(); o.home();
    place('open'); bay.show(false);
    const sp = o.spawn; setPose(sp.x, sp.z, sp.heading, Math.min(speed, 6)); state.mode = 'driving';
    for (const c of traffic) { c.ow = null; c.hidden = true; c.dynamic = false; }
    o.prime(sp.x, sp.z, 6000);
    byId('startPanel').hidden = true; player.cabin.setView(state.view === 'cockpit');
    audio.start(); audio.started = true; garageCooldown = 2.5;
  }
  // each frame out there: stream the world round the car, move the origin when it is far out, the garage door
  function openStep(dt) {
    const shift = open.update(state.x, state.z);
    if (shift) { state.x -= shift[0]; state.z -= shift[1]; effects.clear(); dust.clear(); for (const c of traffic) if (c.dynamic) { c.x -= shift[0]; c.z -= shift[1]; } }
    garageCooldown = Math.max(0, garageCooldown - dt);
    const d = open.garageDoor(), inX = d.x - Math.sin(d.heading) * 1.5, inZ = d.z - Math.cos(d.heading) * 1.5, dd = Math.hypot(state.x - inX, state.z - inZ);
    // in through the door: rolling forward (not backing out), slowly, facing it
    if (!garageCooldown && dd < 3.4 && state.speed > .3 && state.speed < 9 && Math.cos(headingOf([state.x, state.z], [inX, inZ]) - state.heading) > .5) { enterGarageDriving(state.speed); return; }
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) byId('banner').hidden = true; }
  }
  /* v110.115: far out in the expansion (over 6 km from the Grove) the roam origin moves with the car in 1 km steps, so
   * the numbers the GPU sees stay small; every top-level entity moves with it (the car, the camera, the Grove, the
   * expansion, its cars), and the Grove's own systems pause (homeRoam) until the origin is back at 0 within 4.5 km. */
  function originStep() {
    const wx = state.x + OX, wz = state.z + OZ, far = Math.hypot(wx, wz), snap = v => Math.round(v / 1000) * 1000;
    let nx = OX, nz = OZ;
    if (OX || OZ) { if (far < 4500) nx = nz = 0; else if (Math.abs(state.x) > 2500 || Math.abs(state.z) > 2500) { nx = snap(wx); nz = snap(wz); } }
    else if (far > 6000) { nx = snap(wx); nz = snap(wz); }
    if (nx === OX && nz === OZ) return;
    const dx = nx - OX, dz = nz - OZ; OX = nx; OZ = nz; originShifts++;
    for (const e of app.root.children) { const p = e.getLocalPosition(); e.setLocalPosition(p.x - dx, p.y, p.z - dz); }
    state.x -= dx; state.z -= dz;
    if (state.plane) { state.plane.p.x -= dx; state.plane.p.z -= dz; }
    if (state.boat) { state.boat.b.x -= dx; state.boat.b.z -= dz; }
    if (planeCar) { planeCar.x -= dx; planeCar.z -= dz; }
    for (const c of traffic.slice(XPOOL_AT)) if (c.x != null) { c.x -= dx; c.z -= dz; }
    effects.clear(); dust.clear();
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
    const j = updateJets(state, { lift: isPressed('lift') || auto?.lift, roll: auto?.roll ?? roll, thrust }, dt, { floorAt: state.place === 'roam' ? jetFloor : state.place === 'open' ? (x, z) => open.heightAt(x, z) : () => 0 });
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
  // a fresh run, from the garage or straight from free roam
  function startEndless() {
    if (state.place === 'highway' || state.place === 'interior') return;
    activities?.cancelRun(); phase2?.onGarage(); clearThrown(); player.root.enabled = true; bay.show(false);
    state.mode = 'driving'; byId('startPanel').hidden = true;
    state.speed = 22; enterHighway();
    player.cabin.setView(state.view === 'cockpit');
    audio.start(); audio.started = true;
  }
  /* v110.84: an F1 circuit, in the car you have, from anywhere. Laps are timed from the start line; the best lap is kept */
  function startTrack(id, racing = false) {
    if (state.place === 'interior' || !tracks[id]) return;
    if (state.place === 'highway') endRun();
    activities?.cancelRun(); phase2?.onGarage(); clearThrown(); player.root.enabled = true; playerShadow.enabled = true; bay.show(false);
    state.mode = 'driving'; byId('startPanel').hidden = true;
    endRace(); state.track = id; place('track');
    const tr = tracks[id].track, sp = tr.spawn(racing ? AI_PAINTS.length : 0); setPose(sp.x, sp.z, sp.heading, 0);
    f1lap.ghost = ghostOf(id); f1lap.timer = lapTimer(tr, f1lap.ghost); f1lap.last = null; f1lap.bestSplits = f1lap.ghost?.splits || null;
    if (racing) startRace(id);
    player.cabin.setView(state.view === 'cockpit'); clearInput();
    audio.start(); audio.started = true;
    showBanner(TRACKS[id].name, racing ? `${RACE_LAPS}-lap race against ${AI_PAINTS.length} · lights out in 3 s` : 'Practice · cross the line to start a timed lap · Esc for modes', 3);
  }
  /* a lap counts only when it is complete, in order and on the circuit (f1-lap.mjs); a reset voids it */
  function trackStep(dt) {
    const T = tracks[state.track]; if (!T) return; T.update(state.x, state.z);
    const L = f1lap.timer; if (!L) return;
    if (race && race.t < 0) return raceStep(dt, null);
    const e = L.step(dt, state.x, state.z, state.heading);
    if (e?.type === 'invalid') showBanner('Lap invalid', e.reason, 2.5);
    if (e?.type === 'sector') { const b = f1lap.bestSplits?.[e.sector - 1]; showBanner(`Sector ${e.sector}`, fmtLap(e.split) + (b ? `  (${e.split - b >= 0 ? '+' : '−'}${Math.abs(e.split - b).toFixed(2)})` : ''), 1.8); }
    if (e?.type === 'lap') {
      if (e.invalid) { f1lap.last = null; showBanner('Lap not counted', e.reason || 'invalid', 2.5); }
      else { const time = e.time, best = laps[state.track]; f1lap.last = time;
        if (!best || time < best) { laps[state.track] = time; f1lap.ghost = { time, splits: e.splits, trace: e.trace }; f1lap.bestSplits = e.splits; L.st.best = f1lap.ghost;
          try { store?.setItem(LAP_KEY, JSON.stringify(laps)); store?.setItem(GHOST_KEY(state.track), JSON.stringify(f1lap.ghost)); } catch {}
          showBanner('Personal best', fmtLap(time), 3); } else showBanner('Lap', fmtLap(time) + `  (+${(time - best).toFixed(2)})`, 2.5); } }
    // the ghost runs the best lap alongside the current one (not in a race)
    const g = L.st.running && f1lap.ghost && !race ? ghostAt(f1lap.ghost.trace, L.st.t) : null;
    ghost.enabled = !!g; if (g) { ghost.setPosition(g[0], gy(g[0], g[1]) + .02, g[1]); ghost.setEulerAngles(0, g[2] * degrees, 0); }
    if (race) raceStep(dt, e);
  }
  function startRace(id) {
    aiCars ||= AI_PAINTS.map(paint => { const c = buildCar(app, { id: 'f1', paint, detail: 1 }); c.root.enabled = false; return c; });
    const tr = tracks[id].track; race = { id, t: -3, field: makeField(tr, aiCars.length), done: null, myLaps: -1, me: { id: 'me', lane: 0, laps: -1, s: 0, v: 0 } };
    race.field.forEach((a, k) => { a.obj = aiCars[k]; a.width = aiCars[k].width || 1; a.length = aiCars[k].length || 5.6; aiStep(a, tr, profiles[id], 0, [], false); a.obj.root.enabled = true; });
  }
  function endRace() { if (!race) return; for (const a of race.field) a.obj.root.enabled = false; race = null; }
  /* me in the AI's terms: s counts from the start of the race (one lap length per line crossing) */
  function me() {
    const tr = tracks[race.id].track, L = f1lap.timer?.st, q = tr.nearest(state.x, state.z), m = race.me;
    m.laps = race.myLaps; m.v = Math.abs(state.speed); m.done = race.done; m.x = state.x; m.z = state.z;
    m.s = L?.running ? (race.myLaps + 1) * tr.L + L.prog : (q ? q.s : 0);
    if (q) { const c = tr.c[q.i], h = tr.head[q.i]; m.lane = -(state.x - c[0]) * Math.cos(h) + (state.z - c[1]) * Math.sin(h); }
    return m;
  }
  const position = () => race ? standings([...race.field, me()]).indexOf(race.me) + 1 : null;
  function raceStep(dt, e) {
    const tr = tracks[race.id].track, prof = profiles[race.id], before = race.t; race.t += dt;
    if (race.t < 0) { state.speed = 0; state.vLat = 0; state.yawRate = 0; const n = Math.ceil(-race.t); if (Math.ceil(-before) !== n) { showBanner(String(n), 'Lights', .9); audio.sfx?.('thump', .3); } }
    else if (before < 0) { showBanner('GO!', '', 1); audio.sfx?.('thump', .8); }
    const field = [...race.field, me()];
    for (const a of race.field) { aiStep(a, tr, prof, race.t >= 0 ? dt : 0, field, race.t >= 0); if (a.laps >= RACE_LAPS && a.done == null) a.done = race.t;
      onGround(a.obj.root, a.x, a.z, a.heading); poseRig(a.obj, { spin: a.obj.wheels.map(w => (a.s / w.radius) % (Math.PI * 2)) }); }
    if (e?.type === 'lap' || e?.type === 'start') race.myLaps++;
    if (race.myLaps >= RACE_LAPS && race.done == null) { race.done = race.t; const pos = position();
      showBanner(pos === 1 ? 'You win!' : `Finished P${pos}`, `${RACE_LAPS} laps in ${fmtLap(race.t)} · Esc for modes`, 6); }
  }
  // the AI cars are solid to you (you bounce off them like parked cars; they hold back behind you)
  const raceScenery = () => race ? race.field.map(a => ({ x: a.x, z: a.z, heading: a.heading, width: a.width, length: a.length })) : [];
  const fmtLap = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0');
  /* v110.98: the Bumblebee transformation (grove-robot.mjs): T in the Camaro's or the Beetle's Bumblebee edition */
  const robots = {}, bot = { dir: 0, t: 0, w: 0, hinted: false };
  const bumblebee = () => !!player.choice?.special && ['camaro', 'beetle'].includes(player.carId) && !player.bike;
  const robotOf = id => robots[id] ||= buildRobot(app, { pc, Geometry, attach, material }, { base: globalThis.VehicleModels?.editions?.[id]?.base || '#f2b21a' });
  const robotFolded = () => { bot.dir = 0; bot.t = 0; for (const r of Object.values(robots)) r.root.enabled = false; };
  function transform() {
    if (!bumblebee() || state.mode !== 'driving' || state.boat || state.plane || state.ride || tow.on || state.place !== 'roam') return;
    if (Math.abs(state.speed || 0) > 3) { showBanner('Transform', 'Stop first', 1.2); return; }
    bot.dir = bot.dir ? 0 : 1; audio.sfx?.('thump', .6);
    showBanner(bot.dir ? 'Transforming' : 'Back to the car', bot.dir ? 'Walk with W/A/S/D · T to fold back into the car' : '', 2);
  }
  function robotStep(dt) {
    if (!bumblebee() || state.boat || state.plane || state.ride || state.place !== 'roam' || state.mode !== 'driving') { if (bot.t > 0 || bot.dir) robotFolded(); return; }
    if (!bot.hinted && state.place === 'roam' && Math.abs(state.speed || 0) < 1) { bot.hinted = true; showBanner('Bumblebee', 'Press T to transform', 3); }
    if (!bot.dir && bot.t <= 0) return;
    bot.t = Math.max(0, Math.min(1, bot.t + (bot.dir ? 1 : -1) * dt / 1.4));
    if (bot.t > 0 && bot.t < 1) state.speed *= Math.max(0, 1 - dt * 6);                     // standing still while it changes
    else if (bot.dir) state.speed = Math.max(-3, Math.min(ROBOT_TOP, state.speed));          // a walking pace
    const r = robotOf(player.carId), prev = Math.sin(bot.w); bot.w += (state.speed || 0) * dt / 1.25;
    if (bot.t >= 1 && Math.sign(Math.sin(bot.w)) !== Math.sign(prev) && Math.abs(state.speed) > .5) audio.sfx?.('thump', .3);
    r.root.enabled = bot.t > .05; onGround(r.root, state.x, state.z, state.heading, 0); r.pose(bot.t, bot.w, Math.min(1, Math.abs(state.speed || 0) / 4));
  }
  /* v110.97: the park (grove-park.mjs): the rollercoaster and minecart rides, and the dinosaur run */
  const RIDES = { coaster: { spec: COASTER, rail: park.coaster, cars: park.coasterCars, gap: 2.6, spawn: PARK_SPAWN.coaster },
    mine: { spec: MINE, rail: park.mine, cars: park.mineCars, gap: 2.0, spawn: PARK_SPAWN.mine } };
  const parkTrains = () => { for (const [k, R] of Object.entries(RIDES)) if (state.ride?.kind !== k) park.poseCars(R.cars, R.rail, R.spec.station[0] + 12, R.gap); };
  parkTrains();
  function startPark(what) {
    if (state.place === 'interior') return;
    if (state.place === 'highway') endRun();
    activities?.cancelRun(); phase2?.onGarage(); clearThrown(); player.root.enabled = true; playerShadow.enabled = true; bay.show(false);
    state.mode = 'driving'; byId('startPanel').hidden = true; place('park');
    const sp = what === 'dino' ? PARK_SPAWN.jungle : RIDES[what]?.spawn || PARK_SPAWN.plaza; setPose(sp.x, sp.z, sp.heading, 0);
    player.cabin.setView(state.view === 'cockpit'); clearInput(); audio.start(); audio.started = true;
    if (RIDES[what]) startRide(what); else if (what === 'dino') startDino(); else showBanner('The park', 'E by a station to ride · E at the jungle gate for the dinosaur run', 4);
  }
  function startRide(kind) {
    if (state.dino) stopDino(); if (state.ride) endRide(true);
    const R = RIDES[kind]; state.ride = { kind, ...R, r: { s: R.spec.station[0] + 12, v: 0, gone: false } }; state.speed = 0;
    showBanner(R.spec.name, 'Sit back · C changes the view · Esc for modes', 3.5);
  }
  function endRide(quiet = false) {
    const R = state.ride; if (!R) return; state.ride = null; parkTrains();
    if (!quiet) { setPose(R.spawn.x, R.spawn.z, R.spawn.heading, 0); showBanner(R.spec.name, 'E by the station to ride again', 3); }
  }
  function rideDrive(dt) {
    const R = state.ride, done = rideStep(R.r, R.rail, R.spec, dt); park.poseCars(R.cars, R.rail, R.r.s, R.gap);
    const q = R.rail.at(R.r.s); state.x = q.p[0]; state.z = q.p[2]; state.heading = Math.atan2(q.T[0], q.T[2]); state.speed = R.r.v; state.surface = 'ride';
    if (done) endRide();
  }
  /* v110.100: the aircraft and boat camera. Chase: behind and above, at a distance from the craft's size (a Cessna, a 727
   * and a Laser all fill about the same share of the view); it follows the heading smoothly and the nose's pitch a little.
   * Pilot / helm: at the pilot's eye over the nose (an exterior seat: no road-car cockpit layer). */
  const cam = { yaw: null, pitch: 0 }, cv1 = new pc.Vec3();
  const EYE = { cessna: [.12, .74], airliner: [.45, .5], suit: [-.2, 1.4], batwing: [.15, .85] };
  function craftCamera(dt) {
    const P = state.plane, B = state.boat, k = 1 - Math.exp(-3 * dt);
    let x, y, z, h, pitch = 0, roll = 0, L, span, H;
    if (P) { const p = P.p; x = p.x; z = p.z; y = gy(x, z) + p.y; h = p.heading; pitch = p.pitch; roll = p.roll; L = P.spec.L; span = P.spec.span; H = P.spec.H; }
    else { const b = B.b; x = b.x; z = b.z; y = WATER_Y; h = b.heading; L = B.spec.L; span = B.spec.B; H = B.wake ? 1.8 : B.spec.mast ? 2.2 : 2.6; }
    const f = [Math.sin(h) * Math.cos(pitch), Math.sin(pitch), Math.cos(h) * Math.cos(pitch)];
    if (state.craftView === 'pilot') {
      camera.camera.fov = 70; camera.camera.nearClip = .1;
      const [ez, ey] = P ? (EYE[P.spec.type] || EYE[flightClass(P.spec)] || [.3, .68]) : [0, 0];
      const up = [-Math.sin(pitch) * Math.sin(h), Math.cos(pitch), -Math.sin(pitch) * Math.cos(h)];
      if (P) cv1.set(x + f[0] * L * ez + up[0] * H * ey, y + f[1] * L * ez + up[1] * H * ey, z + f[2] * L * ez + up[2] * H * ey);
      if (P && P.e.cockpit && P.spec.type !== 'suit') { P.e.cockpit.setLocalPosition(0, H * ey, L * ez); }
      else { const e = B.e.eye || [0, 1.8, 0], sx = B.spec.type === 'sail' ? sailState(B.b).side * .55 : e[0], r = [Math.cos(h), -Math.sin(h)];   // the helm; a dinghy sailor sits out on the windward side
        cv1.set(x + r[0] * sx + Math.sin(h) * e[2], y + e[1], z + r[1] * sx + Math.cos(h) * e[2]); }
      camera.setPosition(cv1);
      camera.lookAt(cv1.x + f[0] * 60, cv1.y + f[1] * 60 - 2, cv1.z + f[2] * 60); camera.rotateLocal(0, 0, -roll * degrees);
      if (P) camera.camera.nearClip = .08;
      if (mouseLook.yaw || mouseLook.pitch) { camera.rotateLocal(0, mouseLook.yaw * degrees, 0); camera.rotateLocal(mouseLook.pitch * degrees, 0, 0); }
      return;
    }
    const size = Math.max(L, span * .85), dist = (size * 1.55 + 5) * chaseDistance / 7.9, rise = H * .45 + size * .3;
    if (cam.yaw === null) cam.yaw = h; let dy = Math.atan2(Math.sin(h - cam.yaw), Math.cos(h - cam.yaw)); cam.yaw += dy * k; cam.pitch += (pitch * .6 - cam.pitch) * k;
    const yaw = cam.yaw + mouseLook.yaw, el = cam.pitch - mouseLook.pitch * .8;
    cv1.set(x - Math.sin(yaw) * Math.cos(el) * dist, y + rise - Math.sin(el) * dist, z - Math.cos(yaw) * Math.cos(el) * dist);
    cv1.y = Math.max(cv1.y, gy(cv1.x, cv1.z) + (state.place === 'roam' ? xTop(cv1.x, cv1.z) : 0) + 1.2, P ? -1e9 : WATER_Y + 1);
    camera.camera.fov = 58; camera.camera.nearClip = .3; camera.setPosition(cv1); camera.lookAt(x + f[0] * size * .3, y + H * .35 + f[1] * size * .3, z + f[2] * size * .3);
  }
  const rv1 = new pc.Vec3();
  function rideCamera() {
    const R = state.ride, q = R.rail.at(R.r.s), X = q.T, U = q.U, first = state.view === 'cockpit';
    const eye = first ? q.p.map((v, k) => v + U[k] * (R.spec.seat + .45) - X[k] * .5) : q.p.map((v, k) => v - X[k] * 10 + U[k] * 4.5);
    const look = first ? q.p.map((v, k) => v + X[k] * 12 + U[k] * (R.spec.seat - .4)) : q.p.map((v, k) => v + X[k] * 6 + U[k] * 1.2);
    camera.setPosition(eye[0], eye[1], eye[2]); rv1.set(U[0], U[1], U[2]); camera.lookAt(look[0], look[1], look[2], rv1.x, rv1.y, rv1.z);
  }
  function startDino() {
    const sp = PARK_SPAWN.jungle; setPose(sp.x, sp.z, sp.heading, 0);
    state.dino = { x: sp.x - Math.sin(sp.heading) * 50, z: sp.z - Math.cos(sp.heading) * 50, heading: sp.heading, v: 0, t: 0, phase: 0, end: 0, result: null };
    park.dino.enabled = true; showBanner('RUN!', 'A T. rex is coming · stay ahead for ' + DINO_TIME + ' s', 3); audio.sfx?.('thump', 1);
  }
  function stopDino() { state.dino = null; park.dino.enabled = false; }
  function dinoUpdate(dt) {
    const d = state.dino;
    if (!d.result) { d.result = dinoStep(d, state, dt);
      if (d.result === 'caught') { showBanner('Caught!', `The T. rex got you after ${d.t.toFixed(1)} s · E at the gate to run again`, 4); audio.sfx?.('thump', 1); state.speed = 0; }
      if (d.result === 'escaped') showBanner('You escaped', `${DINO_TIME} s ahead of the T. rex`, 4); }
    else if ((d.end += dt) > 4) { stopDino(); return; }
    const prev = Math.sin(d.phase); d.phase += (d.result ? 0 : d.v) * dt / 2.4;
    if (Math.sign(Math.sin(d.phase)) !== Math.sign(prev)) audio.sfx?.('thump', Math.max(.15, 1 - Math.hypot(state.x - d.x, state.z - d.z) / 80));
    park.dino.setPosition(d.x, 0, d.z); park.dino.setEulerAngles(0, d.heading * degrees, 0);
    park.legs.forEach((l, i) => l.setLocalEulerAngles(Math.sin(d.phase + i * Math.PI) * 30, 0, 0));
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
    doorOpen = clamp(doorOpen + dt * (dd < 20 && facing > .2 && Math.abs(state.speed) < 22 ? .9 : -.6), 0, 1);
    if (doorWas === 0 && doorOpen > 0) audio.sfx?.('door', 1);
    world.garageDoor?.setOpen?.(doorOpen * doorOpen * (3 - 2 * doorOpen));
    if (!garageCooldown && dd < 3.2 && Math.abs(state.speed) < 9 && facing > .5 && doorOpen > .6) { enterGarageDriving(state.speed); return; }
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
  function drawMinimap() {
    const F = phase2 ? phase2.focus() : state, W = mini.width, m = world.minimap, span = 520 / m.step, [px, py] = m.toMap(F.x, F.z);
    mctx.save(); mctx.clearRect(0, 0, W, W);
    mctx.beginPath(); mctx.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2); mctx.clip();
    if (state.place === 'open' && open) {   // v110.113: the generated roads round the car, north up
      open.drawMap(mctx, W, state.x, state.z, 1040);
      { const k = W / 1040; mctx.fillStyle = '#ffffff'; for (const c of openActive()) { const X = W / 2 - (c.x - state.x) * k, Y = W / 2 - (c.z - state.z) * k; mctx.fillRect(X - 2.5, Y - 2.5, 5, 5); } }
      mctx.translate(W / 2, W / 2); mctx.rotate(compassHeading((X, Z) => [-X, -Z], state.x, state.z, state.heading));
      mctx.fillStyle = '#ffffff'; mctx.strokeStyle = '#0b1a14'; mctx.lineWidth = 3;
      mctx.beginPath(); mctx.moveTo(22, 0); mctx.lineTo(-14, 13); mctx.lineTo(-7, 0); mctx.lineTo(-14, -13); mctx.closePath(); mctx.stroke(); mctx.fill();
      mctx.restore(); mctx.fillStyle = 'rgba(255,255,255,.85)'; mctx.font = 'bold 22px system-ui'; mctx.textAlign = 'center'; mctx.fillText('N', W / 2, 26); return;
    }
    mctx.fillStyle = '#18302a'; mctx.fillRect(0, 0, W, W);
    if (!OX && !OZ) mctx.drawImage(m.canvas, px - span / 2, py - span / 2, span, span, 0, 0, W, W);
    const k = W / span;
    { // v110.115: the expansion's streets (world coordinates; the Grove's map transform is linear, so it holds beyond its picture)
      const [qx, qy] = m.toMap(F.x + OX, F.z + OZ), toS = (x, z) => { const [a, b] = m.toMap(x, z); return [(a - qx) * k + W / 2, (b - qy) * k + W / 2]; };
      expR.drawMap(mctx, toS, F.x + OX, F.z + OZ, 400, W / 520);
      mctx.fillStyle = '#ffffff'; for (const c of traffic.slice(XPOOL_AT)) if (!c.hidden && c.ow && c.x != null) { const [u, v] = toS(c.x + OX, c.z + OZ); mctx.fillRect(u - 2.5, v - 2.5, 5, 5); }
    }
    if (OX || OZ) { mctx.translate(W / 2, W / 2); mctx.rotate(compassHeading(m.toMap, F.x + OX, F.z + OZ, F.heading)); mctx.fillStyle = '#ffffff'; mctx.strokeStyle = '#0b1a14'; mctx.lineWidth = 3; mctx.beginPath(); mctx.moveTo(22, 0); mctx.lineTo(-14, 13); mctx.lineTo(-7, 0); mctx.lineTo(-14, -13); mctx.closePath(); mctx.stroke(); mctx.fill(); mctx.restore(); return; }
    for (const mk of design.markers) { if (/coming soon/i.test(mk.text || "")) continue;
      const [mx, my] = m.toMap(mk.x, mk.z), x = (mx - px) * k + W / 2, y = (my - py) * k + W / 2;
      const col = { boat: '#3fb3ff', sail: '#5ff0d2', plane: '#ffd374', race: '#ff5f7a', dirt: '#e09a52', garage: '#ffd374' }[mk.kind] || '#fff';
      mctx.fillStyle = col; mctx.strokeStyle = '#000'; mctx.lineWidth = 2;
      const cx = clamp(x, 10, W - 10), cy = clamp(y, 10, W - 10);
      mctx.beginPath(); mctx.arc(cx, cy, 7, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
    }
    // v110.44: the waypoint route on the minimap
    if (phase2) { const toScreen = (x, z) => { const [mx, my] = m.toMap(x, z); return [(mx - px) * k + W / 2, (my - py) * k + W / 2]; }; activities?.drawMinimap(mctx, toScreen); phase2.drawRoute(mctx, toScreen, 6); }
    mctx.translate(W / 2, W / 2);
    mctx.rotate(compassHeading(m.toMap, F.x, F.z, F.heading));
    mctx.fillStyle = '#ffffff'; mctx.strokeStyle = '#0b1a14'; mctx.lineWidth = 3;
    mctx.beginPath(); mctx.moveTo(22, 0); mctx.lineTo(-14, 13); mctx.lineTo(-7, 0); mctx.lineTo(-14, -13); mctx.closePath(); mctx.stroke(); mctx.fill();
    mctx.restore();
    mctx.fillStyle = 'rgba(255,255,255,.85)'; mctx.font = 'bold 22px system-ui'; mctx.textAlign = 'center'; mctx.fillText('N', W / 2, 26);
  }

  // ---- camera
  const PIVOT_Y = .75;   // v110.84: the chase camera's fixed point, the middle of the car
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
    player.root.enabled = playerShadow.enabled = showPlayerCar && !state.boat && !state.plane && !state.ride && !(bot.t > .15);
    if (state.boat) poseBoat();
    if (state.plane) posePlane();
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
    const sus = rigSuspension(player, state, dt, { heightAt: state.place === 'roam' ? xRelief : null, base: state.jet ? state.jet.alt - (state.jet.floor || 0) : 0, flying: up });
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
    } else if (state.view === 'cockpit' && !state.plane && !state.boat) {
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
      const fy = state.jet ? state.jet.alt : 0;   // the camera rises with the car on its jets
      const back = camDist;
      const gc = gy(state.x, state.z);                       // the ground under the car (hills)
      // v110.84: the camera turns round one fixed point, the middle of the car (the owner: "rotate around a fixed point")
      const pivotY = gc + fy + PIVOT_Y;
      v1.set(state.x - Math.sin(yaw) * Math.cos(elev) * back, Math.max(gc + .3, pivotY + .45 + Math.sin(elev) * back), state.z - Math.cos(yaw) * Math.cos(elev) * back);
      if (fy > 0) v1.y = Math.max(v1.y, gy(v1.x, v1.z) + (state.place === 'roam' ? xTop(v1.x, v1.z) : heightMap.at(v1.x, v1.z)) + 1.5);   // never inside a roof
      v1.y = Math.max(v1.y, gy(v1.x, v1.z) + .35);                                        // never under a hill
      if (state.place === 'garage') v1.y = Math.min(v1.y, showroom.H - .3);              // under the garage ceiling
      camera.setPosition(v1);
      camera.lookAt(state.x, pivotY + (elev > 1.45 ? 0 : .45), state.z + (elev > 1.45 ? .001 : 0));

    }
    if (state.ride && !free.enabled) rideCamera();   // v110.97: on the rails
    if ((state.plane || state.boat) && !free.enabled && state.mode === 'driving') craftCamera(dt);   // v110.100
    if (state.plane?.e.cockpit) { const inside = state.craftView === 'pilot' && !free.enabled && state.plane.spec.type !== 'suit'; state.plane.e.cockpit.enabled = inside; state.plane.e.render.enabled = !inside; if (state.plane.e.prop) state.plane.e.prop.enabled = state.plane.e.prop.enabled && !inside; if (state.plane.e.gear && inside) state.plane.e.gear.enabled = false; }   // v110.101: the pilot sits in the cockpit
    if (bot.t > 0 && !free.enabled && state.mode === 'driving') {   // v110.98: the robot's own camera: from its head, or higher and further back
      const k = bot.t * bot.t * (3 - 2 * bot.t), h = state.heading, g0 = gy(state.x, state.z), c0 = camera.getPosition(), first = state.view === 'cockpit';
      const eye = first ? [state.x + Math.sin(h) * .45, g0 + 3.78, state.z + Math.cos(h) * .45] : [state.x - Math.sin(h) * 9.5, g0 + 5.6, state.z - Math.cos(h) * 9.5];
      camera.setPosition(c0.x + (eye[0] - c0.x) * k, c0.y + (eye[1] - c0.y) * k, c0.z + (eye[2] - c0.z) * k);
      camera.lookAt(state.x + Math.sin(h) * (first ? 20 : 2), g0 + (first ? 2.6 : 2.8), state.z + Math.cos(h) * (first ? 20 : 2));
    }
    atmosphere.sky.setPosition(camera.getPosition());
    if (state.place === 'park' || state.place === 'track') { for (const c of traffic) c.entity.enabled = c.shadow.enabled = false; }   // v110.97: the district's traffic stays in the district
    else if (state.place !== 'garage') {
      for (let i = 0; i < traffic.length; i++) {
        const xp = state.place === 'roam' && i >= XPOOL_AT, c = traffic[i], vis = state.place === 'roam' ? (xp ? trafficCount > 0 && !c.hidden && !!c.ow : i < Math.min(trafficCount, XPOOL_AT) && homeRoam()) : i < trafficCount && !(state.place === 'open' && c.hidden);
        c.entity.enabled = c.shadow.enabled = vis; if (!vis) continue;
        if ((state.place === 'open' || xp) && c.y != null) { for (const [e, y0] of [[c.entity, .018], [c.shadow, .03]]) { e.setPosition(c.x, c.y + y0, c.z); e.setEulerAngles(0, c.heading * degrees, 0); e.rotateLocal(-Math.atan(c.grade || 0) * degrees, 0, 0); } }
        else { onGround(c.entity, c.x, c.z, c.heading); onGround(c.shadow, c.x, c.z, c.heading, .012); }
        if ((c.health ?? 1) < .45 && state.place === 'roam' && (c.wrecked || c.speed < .5)) effects.emit('wreck' + c.index, c.x + Math.sin(c.heading) * c.length * .38, c.z + Math.cos(c.heading) * c.length * .38, c.heading, .8, c.wrecked ? .7 : .35, dt);   // smoke from the engine bay
        c.rig.lod?.(Math.hypot(c.x - camera.getPosition().x, c.z - camera.getPosition().z));
        poseRig(c.rig, { spin: c.rig.wheels.map(w => (c.wheelTravel / w.radius) % (Math.PI * 2)) });
        c.rig.setBrake?.(c.wrecked ? Math.floor(performance.now() / 420) % 2 === 0 : !!c.braking || !!c.dynamic);   // a wreck flashes its hazards
      }
    }
  }

  // ---- keyboard, touch, mouse
  function toggleAssist() { flightAssist = !flightAssist; if (state.plane) state.plane.p.assist = flightAssist; showBanner('Level assist ' + (flightAssist ? 'on' : 'off'), flightAssist ? 'Let go and the nose and wings come back level' : 'The aircraft holds its attitude (trim)', 2); }
  function changeCamera() {
    if (inBay()) return;
    if (state.plane || state.boat) { state.craftView = state.craftView === 'pilot' ? 'chase' : 'pilot'; byId('camera').textContent = (state.craftView === 'pilot' ? (state.plane ? 'Pilot' : 'Helm') : 'Chase') + ' · C'; return; }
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
    if (!p && byId('marinaList')) byId('marinaList').hidden = true;   // v110.88
    syncGameMenu();
    if (p) {
      clearOverlayInput();
      if (!overlayOpen()) byId('resumeDrive').focus({ preventScroll: true });
    } else canvas.focus({ preventScroll: true });
  }
  function interact() {
    if (thrown || free.enabled) return;
    if (state.place === 'open') return;   // v110.113: getting out is a Grove thing for now
    if (tow.on) return letGo();   // v110.96: let go of the wakeboard rope
    if (state.place === 'park' && state.mode === 'driving' && !state.ride) {   // v110.97: the park's stations and the jungle gate
      for (const [k, R] of Object.entries(RIDES)) if (Math.hypot(state.x - R.spawn.x, state.z - R.spawn.z) < 18) return startRide(k);
      if (!state.dino && Math.hypot(state.x - PARK_SPAWN.jungle.x, state.z - PARK_SPAWN.jungle.z) < 25) return startDino();
    }
    if (state.boat) return leaveBoat();   // v110.88
    if (state.plane) return leavePlane();   // v110.89
    if (nearAirport() && state.mode === 'driving') return openHangar();
    if (nearMarina() && state.mode === 'driving') return openMarina();
    { const side = waterSide(); if (side && Math.abs(state.speed || 0) < 6) return startTow(side); }
    phase2.interact();
  }
  function reset() {
    // Recovery sets the car upright. The Grove keeps damage until a garage repair.
    if (tow.on) endTow();
    if (bot.t > 0 || bot.dir) robotFolded();
    if (state.ride) { endRide(); return; }
    if (state.dino) { stopDino(); const sp = PARK_SPAWN.jungle; setPose(sp.x, sp.z, sp.heading, 0); return; }
    if (state.boat?.wake) { leaveBoat(); return; }
    if (state.boat) { Object.assign(state.boat.b, { u: 0, v: 0, yaw: 0 }); return; }   // v110.88: a boat just stops
    if (state.plane) { launchPlane(state.plane.id); return; }   // v110.89: back to the runway
    activities?.cancelRun();
    if (state.mode === 'onfoot') return;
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
    else if (state.place === 'open') { const n = open.nearestRoad(state.x, state.z, 400); if (n) { const h = Math.cos(n.heading - state.heading) < 0 ? n.heading + Math.PI : n.heading, off = n.hw * .45;
      setPose(n.x - Math.cos(h) * off, n.z + Math.sin(h) * off, h, 0); } }
    else if (state.place === 'track') { const t = tracks[state.track].track, q = t.nearest(state.x, state.z); if (q) setPose(t.c[q.i][0], t.c[q.i][1], t.head[q.i], 0); if (f1lap.timer?.reset()) showBanner('Lap void', 'A reset does not count', 2); }
    effects.clear(); dust.clear(); chaseYaw = null;
    if (state.place !== 'roam') player.repair?.();
  }
  // Garage button / G: straight to the Grand Bay garage from anywhere (free roam or the endless I-95), same car and
  // paint, no reload. Leaving I-95 this way ends the run and keeps its result (best is saved across visits).
  function tryGarage() {
    activities?.cancelRun();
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
  /* v110.80: the activities are free play. Each starts at once in the car you have, from anywhere outside a building, and
   * Leave (or G, the garage) ends it. Nothing is paid, and best times and scores are kept as before. */
  function startAt(x, z, heading) {
    if (state.place === 'interior' || thrown) return false;
    if (free.enabled) toggleFree();
    if (state.place === 'highway') endRun();
    activities?.cancelRun(); phase2.onGarage();
    place('roam'); bay.show(false);
    player.root.enabled = true; playerShadow.enabled = true;
    setPose(x, z, heading); state.mode = 'driving';
    byId('startPanel').hidden = true; byId('runHud').hidden = true;
    seedDistrict(); assignParking(true);
    player.cabin.setView(state.view === 'cockpit'); clearInput();
    audio.start(); audio.started = true; garageCooldown = 2.5;
    return true;
  }
  function beginPrecision() {
    const s = activities?.course?.start; if (!s) return;
    if (player.bike) { showBanner('Cars only', 'Pick a car in the garage to run Bayshore Precision', 3); return; }
    if (startAt(s.x, s.z, s.heading)) activities.prepare();   // stopped in the start box: the countdown starts by itself
  }
  function beginLoop() {
    const C = T.center, n = C.length, a = C[n - 12], b = C[n - 10];   // just before the line, facing it
    if (startAt(a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1]))) showBanner('Regatta Park dirt loop', 'Drift and set a lap time. The clock starts at the line.', 4);
  }
  const inActivity = () => state.place === 'highway' || state.place === 'track' || state.place === 'park' || (state.place === 'roam' && (!!activities?.active || lap.on));
  function leaveActivity() {
    if (!inActivity()) return;
    const was = state.place === 'park' ? 'The park' : state.place === 'track' ? TRACKS[state.track]?.name || 'Circuit' : state.place === 'highway' ? 'Endless I-95' : activities?.active ? 'Bayshore Precision' : 'Dirt loop';
    const e = design.garage.exit;
    if (startAt(e.x, e.z, e.heading)) showBanner('Free roam', was + ' ended', 2.5);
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
    // v110.84: Ctrl is the boost, so a drive key still counts while it is held (Ctrl+W can still close the tab in a window:
    // the browser keeps that one; in full screen the page locks the keys, and leaving the page asks first while you drive)
    if ((e.ctrlKey && !driveKeys[e.code]) || e.altKey || e.metaKey || e.target.closest?.('select, input')) return;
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
    if (e.code === 'Space' && state.boat && Math.abs(state.boat.b.u) < 1.2) { const m = fishPress(fish); if (m) showBanner('Fishing', m, 2.5); }   // v110.88
    if (e.code === 'KeyG') tryGarage();
    if (e.code === 'KeyT' && !e.repeat && !free.enabled) transform();   // v110.98
    if (e.code === 'KeyL' && state.plane) toggleAssist();   // v110.100
    if (e.code === 'KeyV' && state.plane && !e.repeat) cycleFlaps();   // v110.101
    if (e.code === 'KeyK' && state.plane && !e.repeat) toggleGear();
    if (e.code === 'Enter' && !free.enabled && !e.target.closest?.('button, a')) {
      if (state.place === 'garage') driveOut();
      else if (state.place === 'roam' || state.place === 'interior') interact();
    }
    if (e.code === 'Tab' && state.place === 'roam') { e.preventDefault(); phase2.toggleMap(); }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  // v110.84: Ctrl is the boost, and Ctrl+W would close the tab: while you drive, leaving the page asks first
  addEventListener('beforeunload', e => { if (state.mode === 'driving' && !paused) { e.preventDefault(); e.returnValue = ''; } });
  addEventListener('blur', clearInput);
  const touchControls = document.querySelector('.touch');
  const readStick = t => { const r = joystick.getBoundingClientRect(), rad = r.width * .36, x = (t.clientX - r.left - r.width / 2) / rad, y = (r.top + r.height / 2 - t.clientY) / rad, l = Math.hypot(x, y), s = clamp((l - .08) / .92, 0, 1); setStick(l ? x / l * s : 0, l ? y / l * s : 0); };
  touchControls.addEventListener('touchstart', e => {
    const b = e.target.closest('[data-drive]'); if (paused || overlayOpen() || (!b && !joystick.contains(e.target)) || (state.mode !== 'driving' && state.mode !== 'onfoot')) return;
    e.preventDefault();
    if (b && b.dataset.drive === 'use') { interact(); return; }
    if (b && b.dataset.drive === 'fish') { if (state.boat && Math.abs(state.boat.b.u) < 1.2) { const m = fishPress(fish); if (m) showBanner('Fishing', m, 2.5); } else if (state.boat) showBanner('Fishing', 'Stop the boat first', 1.5); return; }   // v110.100
    if (b && b.dataset.drive === 'boost' && state.plane) { toggleAssist(); return; }
    if (b && b.dataset.drive === 'lift' && state.plane) { cycleFlaps(); return; }   // v110.101: Flaps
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
    if (state.plane?.spec.type === 'cessna') { aim.dx += dx; aim.dy += dy; aim.at = performance.now(); return; }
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
  byId('garageAccess').addEventListener('click', () => { setPaused(false); tryGarage(); });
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
  byId('traffic').addEventListener('change', e => { trafficCount = Number(e.target.value); if (state.place === 'open') for (const c of traffic) { c.ow = null; c.hidden = true; } if (state.place === 'highway') seedTraffic(false); else if (state.place === 'roam') seedDistrict(); });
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
  const frameTimes = [], expMs = []; let lastFrame = 0, lastHud = 0, lastMini = 0, lastBig = 0, warmCabin = 3;
  const wheelAt = (lx, lz) => [state.x + lx * Math.cos(state.heading) + lz * Math.sin(state.heading), state.z - lx * Math.sin(state.heading) + lz * Math.cos(state.heading)];
  app.on('update', dtRaw => {
    const now = performance.now(), dt = Math.min(.05, dtRaw);
    if (lastFrame) { frameTimes.push(now - lastFrame); if (frameTimes.length > 180) frameTimes.shift(); }
    lastFrame = now;
    syncGameMenu();
    if (paused || overlayOpen()) { audio.update(state, 0, false, false); return; }
    if (free.enabled) moveFree(dt);
    else if (state.mode === 'driving') {
      const active = state.place === 'roam' ? [...(homeRoam() ? traffic.slice(0, Math.min(trafficCount, XPOOL_AT)) : []), ...(trafficCount ? traffic.slice(XPOOL_AT).filter(c => !c.hidden && c.ow) : [])] : state.place === 'highway' ? traffic.slice(0, trafficCount) : state.place === 'open' ? openActive() : [];   // v110.97: no district traffic on the circuits or in the park
      if (state.place === 'highway') driveTraffic(dt);
      else if (state.place === 'roam') { if (homeRoam()) driveDistrict(dt, now / 1000); if (trafficCount) expCars.step(traffic.slice(XPOOL_AT), dt, { x: state.x + OX, z: state.z + OZ, heading: state.heading, speed: state.speed }, [OX, OZ]); }
      else if (state.place === 'open') { const [ox, oz] = open.origin; openCars.step(traffic.slice(0, trafficCount), dt, { x: state.x + ox, z: state.z + oz, heading: state.heading, speed: state.speed }, open.origin); }
      const sceneryNear = homeRoam() ? parked.filter(c => c.slot && !c.taken && Math.abs(c.x - state.x) < 30 && Math.abs(c.z - state.z) < 30) : state.place === 'track' ? raceScenery() : [];
      const inp = thrown ? { steer: 0, gas: 0, reverse: 0, handbrake: false } : { ...input() }, rocket = hasJets() && state.place !== 'garage';   // nobody on the bike
      inp.boost = boostStep(state, inp.boostReq && inp.gas > 0 && !inp.handbrake && state.place !== 'garage' && state.place !== 'track', dt, rocket); inp.rocket = rocket;
      state.grade = state.place === 'roam' && !airborne(state) ? xSlope(state.x, state.z, state.heading) : state.place === 'open' && !airborne(state) ? open.grade(state.x, state.z, state.heading) : state.place === 'track' && tracks[state.track]?.track.elev ? tracks[state.track].track.grade(state.x, state.z, state.heading) : 0;   // hills (and Spa's)
      if (state.ride) rideDrive(dt); else if (state.plane) planeDrive(dt, inp); else if (state.boat) boatDrive(dt, inp); else advanceVehicle(state, inp, vehicle(), active, dt, sceneryNear);
      if (state.dino) dinoUpdate(dt);
      robotStep(dt);
      if (tow.on) { if (state.place !== 'roam' || state.mode !== 'driving') endTow(); else towStep(dt); }
      if (hasJets() && state.place !== 'garage' && !state.plane) jetStep(dt, inp.boost); else if (state.jet && !state.plane) state.jet = null;
      if (homeRoam()) roamTriggers(dt);
      if (state.place === 'roam') originStep();
      if (!state.plane && nearAirport() !== airportHinted) { airportHinted = !airportHinted; if (airportHinted) showBanner('Miami International', 'Press E to pick an aircraft', 3); }
      if (!state.boat && nearMarina() !== marinaHinted) { marinaHinted = !marinaHinted; if (marinaHinted) showBanner(nearPort()?.m.name || 'Marina', 'Press E to pick a boat', 3); }
      if (!tow.on && !state.boat && now - (towHinted || 0) > 1500) { towHinted = now; const near = !!waterSide() && Math.abs(state.speed || 0) < 6; if (near && !tow.hint) showBanner('Open water', 'Press E to tow a wakeboarder', 3); tow.hint = near; }
      if (homeRoam()) {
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
      else if (state.place === 'open') openStep(dt);
      else if (state.place === 'track') { trackStep(dt); if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) byId('banner').hidden = true; } }
      else if (state.place === 'garage') garageTriggers(dt);
    } else if (state.mode === 'onfoot') {
      // v110.44 on foot (grove-phase2.mjs): the district keeps living round you
      if (homeRoam()) { driveDistrict(dt, now / 1000); if (now - lastParkAt > 1000) { lastParkAt = now; assignParking(false); } }
      // v110.47 the car you bailed out of rolls on until it stops (or hits something)
      const lc = phase2.lastCar;
      if (lc && lc.obj === player && Math.abs(state.speed) > .05 && state.place === 'roam') {
        advanceVehicle(state, { steer: 0, gas: 0, reverse: 0, handbrake: false }, vehicle(), traffic.slice(0, trafficCount), dt, []);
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
    syncParked();
    if (thrown) updateThrown(dt);
    // v110.45 shader warm-up: the cockpit (cabin, gauges, mirror feeds) is drawn for one frame while you are in the
    // first frames on the road (under the fade), so the one-off shader compile is not a hitch when you first switch views
    if (warmCabin > 0 && state.place === 'roam' && state.mode === 'driving' && state.view !== 'cockpit') { warmCabin--; player.cabin.setView(warmCabin === 1); if (!warmCabin) player.cabin.setView(false); }
    if (homeRoam() && (state.mode === 'driving' || state.mode === 'onfoot')) { phase2.updateBoarding(dt); phase2.updateRoute(dt); }
    activities?.update(dt);   // Claude activity slice
    if (state.mode === 'driving') {
      if (homeRoam()) phase2.updateDrivePrompt();
      else byId('prompt').hidden = true;
    }
    if (now - lastBig > 250) { lastBig = now; phase2.drawBig(); syncActivities(); }
    const drivingAudio = state.mode === 'driving' && !free.enabled && !thrown;
    const pedals = drivingAudio ? input() : null;
    const crafting = !!(state.plane || state.boat);   // v110.95: flying or sailing: the craft's own sound, the car engine quiet
    audio.update(state, crafting ? 0 : pedals?.gas ?? 0, drivingAudio && !crafting, drivingAudio && !crafting && state.view === 'cockpit', !!pedals?.handbrake);
    if (state.plane) { const p = state.plane.p; craft.update(p.spool ?? p.throttle, p.v / state.plane.spec.top, audio.muted || !drivingAudio); craft.horn(!!(p.warn || p.stalled) && !audio.muted && drivingAudio); }
    else if (state.boat) craft.update(pedals?.gas ?? 0, Math.abs(state.boat.b.u) / state.boat.spec.top, audio.muted || !drivingAudio);
    // crash dents
    while (state.impacts?.length) {
      const hit = state.impacts.shift(), dx = hit.x - state.x, dz = hit.z - state.z, h = state.heading;
      if (dev.invincible || player.indestructible) continue;          // developer: no damage; Penelope's Bronco cannot be hurt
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
      // v110.73: light contacts never add up to a wreck
      c.health = (c.health ?? 1) - trafficDamage(h); c.rig.hurt(lx, lz, h.j);
      if (c.health <= 0 && !c.wrecked) { c.wrecked = true; scare(c.x, c.z); }
    }
    // damage over time: loose panels rattle, debris flies and settles, smoke and fire; what the physics feels
    if (player.updateDamage) {
      const hd = state.heading;
      player.updateDamage(dt, { speed: Math.abs(state.speed), groundAt: (x, z) => gy(x, z) + (state.place === 'roam' ? xRelief(x, z) : world.relief ? world.relief.heightAt(x, z) : 0), solid: (x, z) => !(state.place === 'roam' && xOwn(x, z)) && !!SURFACE[raster.at(x, z)]?.solid,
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
    if (homeRoam()) { world.update(camera, now * .001); signals.update(now / 1000, here().x, here().z); updateWalkers(dt, now / 1000); }
    if (state.place === 'roam') { const t0 = performance.now(); expR.update(state.x + OX, state.z + OZ, 4, !!state.plane && !state.plane.p.onGround); expR.sea(!!(OX || OZ), state.x + OX, state.z + OZ); expMs.push(performance.now() - t0); if (expMs.length > 180) expMs.shift(); }
    else world.water.setParameter('phase', now * .001);
    atmosphere.material.setParameter('phase', now * .001);
    placeScene(dt);
    { // the Roadster's thrusters (lift, turn, thrust plumes), animated every frame
      const live = player.carId === 'roadster' ? (player.thrusters ??= buildThrusters(app, player)) : null;
      if (lastThrusters && lastThrusters !== live) lastThrusters.update(null, dt, false); lastThrusters = live;
      live?.update(state.jet, Math.min(.05, dt), state.mode === 'driving' && state.place !== 'garage' && !free.enabled, { x: state.x, z: state.z, heading: state.heading });
    }
    if ((dev.hitboxes || overlay.on) && homeRoam()) overlay.draw({ state, player, cars: traffic.slice(0, trafficCount), parked: parked.filter(c => c.slot), force: dev.hitboxes });
    { // the v109 HUD: speed, gear, revs, boost (or the Roadster's jet tank)
      const on = state.mode === 'driving' && !free.enabled; hud109.setDriving(on);
      ui.apply(state.plane ? (state.plane.spec.type === 'cessna' ? 'cessna' : 'plane') : state.boat ? (state.boat.wake ? 'wake' : state.boat.spec.type === 'sail' ? 'sail' : 'boat') : state.place === 'track' && state.mode === 'driving' ? 'f1' : 'car');
      if (on && state.plane) { const p = state.plane.p; hud109.update({ value: Math.round(p.v * 1.944), unit: 'KN', gearText: p.onGround ? 'G' : state.plane.gearT > .5 ? '▼' : '▲', rev: p.spool ?? p.throttle, boost: p.throttle * 100, label: 'THROTTLE', text: `ALT ${Math.round(p.y * 3.281)} FT · ${p.onGround ? 'ON THE GROUND' : p.stalled ? 'STALL' : p.warn ? 'STALL WARNING' : 'FLYING'} · ASSIST ${p.assist === false ? 'OFF' : 'ON'}` }); }
      else if (on && state.boat) { const b = state.boat.b, sail = state.boat.spec.type === 'sail', st = sail ? sailState(b) : null;
        hud109.update({ value: Math.round(Math.abs(b.u) * (state.boat.wake ? 3.6 : 1.944)), unit: state.boat.wake ? 'KM/H' : 'KN', gearText: b.u < -.2 ? 'R' : sail ? '⛵' : 'F', rev: Math.min(1, Math.abs(b.u) / state.boat.spec.top), boost: sail ? st.drive * 100 : Math.min(100, Math.abs(b.u) / state.boat.spec.top * 100), label: sail ? 'SAIL DRIVE' : 'SPEED', text: sail ? `${st.point.toUpperCase()} · ${st.trim.toUpperCase()}` : fish.state !== 'idle' ? 'LINE OUT' : Math.abs(b.u) < 1.2 ? 'STOPPED · FISH WITH SPACE' : 'UNDER WAY' }); }
      else if (on && state.place === 'track') { const kmh = Math.abs(state.speed) * 3.6, g = audio.gauge ? audio.gauge(kmh) : { gear: 1, rev: 0 }, L = f1lap.timer?.st, d = f1lap.timer?.delta();
        hud109.update({ kmh, reverse: state.speed < -.15, gear: g.gear, rev: g.rev, boost: L?.running ? Math.min(100, L.prog / tracks[state.track].track.L * 100) : 0, label: race ? `P${position()} · LAP ${Math.max(1, Math.min(RACE_LAPS, race.myLaps + 1))}/${RACE_LAPS}` : 'LAP', text: !L?.running ? 'CROSS THE LINE TO START' : !L.valid ? 'INVALID LAP · ' + (L.reason || '').toUpperCase() : d != null ? `DELTA ${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)} S` : 'TIMED LAP' }); }
      else if (on) { const kmh = Math.abs(state.speed) * 3.6, g = audio.gauge ? audio.gauge(kmh) : { gear: 1, rev: 0 }, j = state.jet, rocket = hasJets();
        hud109.update({ kmh, reverse: state.speed < -.15, gear: g.gear, rev: g.rev, boost: rocket ? (j ? j.fuel : 100) : state.boostTank ?? 100, lit: !!state.boostLit, label: rocket ? 'THRUST' : 'OVERBOOST',
          text: rocket ? (j && j.thrust ? 'COLD-GAS THRUST' : j && j.lift ? 'LIFT JETS' : j && j.turn ? 'TURN JETS' : airborne(state) ? 'DESCENDING / JETS OFF' : 'B THRUST / SPACE LIFT / Q E ROLL') : '' }); }
    }
    if ((state.place === 'roam' || state.place === 'open') && now - lastMini > 100) { lastMini = now; drawMinimap(); }
    if (state.place === 'track' && now - lastMap > 120 && !mapCanvas.hidden) { lastMap = now; const g = ghost.enabled ? ghost.getPosition() : null;   // v110.100: the circuit map
      drawCircuitMap(mapCanvas, tracks[state.track].track, [g && { x: g.x, z: g.z, col: '#5ab0ff', r: 3.5 }, ...(race ? race.field.map(a => ({ x: a.x, z: a.z, col: '#f2f2ee', r: 3.5 })) : []), { x: state.x, z: state.z, col: '#d4ff3a', r: 5, ring: true }]); }
    if (now - lastHud > 250) {
      lastHud = now;
      byId('speed').value = (state.speed < -.15 ? 'R ' : '') + Math.round(Math.abs(state.speed) * 3.6);
      byId('surface').textContent = state.place === 'garage' ? '' : ' · ' + (state.surface || '');
      const hud = byId('runHud');
      if (state.place === 'highway') {
        hud.hidden = false;
        const e = exitOf(state.z + 200), toExit = Math.max(0, Math.round(e.z0 - state.z));
        hud.innerHTML = `I-95 RUN<br><b>${Math.round(run.score).toLocaleString('en-US')}</b> pts${run.combo > 1 ? ` · combo ×${run.combo}` : ''}<br>${(run.distance / 1000).toFixed(2)} km` +
          `<br>Next exit: ${e.type.title}${e.type.open ? '' : ' (soon)'} · ${toExit} m`;
      } else if (state.plane) {
        const p = state.plane.p; hud.hidden = false;
        let guide = '';
        if (challenge) { const g = approachGuide(RW, p.x, p.z, p.y), o = approachGuide({ from: RW.to, to: RW.from }, p.x, p.z, p.y), u = g.toGo > o.toGo && o.toGo > -200 ? o : g;
          guide = challenge.phase === 'takeoff' ? '<br><b>CHALLENGE</b> · take off' : challenge.phase === 'climb' ? `<br><b>CHALLENGE</b> · climb past 150 m (${Math.round(p.y)})` : challenge.phase === 'land'
            ? `<br><b>LAND</b> · runway ${u.toGo > 0 ? (u.toGo / 1000).toFixed(1) + ' km' : 'below'} · ${Math.abs(u.side) < 4 ? 'on the centre line' : Math.round(Math.abs(u.side)) + ' m ' + (u.side > 0 ? 'left' : 'right')} · ${u.toGo > 0 ? (Math.abs(u.slopeErr) < 8 ? 'on the glide path' : Math.round(Math.abs(u.slopeErr)) + ' m ' + (u.slopeErr > 0 ? 'high' : 'low')) : ''}` : '<br>Challenge done · E (stopped) to exit, or pick it again'; }
        const arrow = state.plane.spec.type === 'suit', hdg = String(Math.round(((-p.heading * degrees) % 360 + 360) % 360)).padStart(3, '0');
        hud.innerHTML = `${state.plane.spec.name.toUpperCase()}<br>IAS <b>${Math.round(p.v * 1.944)}</b> kn · ALT <b>${Math.round(p.y * 3.281)}</b> ft · V/S ${Math.round(-(p.sink || 0) * 196.85 / 10) * 10} fpm` +
          `<br>HDG ${hdg}° · pitch ${Math.round(p.pitch * degrees)}° · bank ${Math.round(Math.abs(p.roll) * degrees)}°${p.roll < -.02 ? ' R' : p.roll > .02 ? ' L' : ''}` +
          (arrow ? '' : `<br>Flaps ${p.flap === 0 ? 'up' : p.flap < 1 ? 'T/O' : 'LDG'} · ${state.plane.spec.type === 'cessna' ? 'fixed gear' : 'gear ' + (state.plane.gearT > .97 ? 'down' : state.plane.gearT < .03 ? 'up' : '…')} · trim ${((p.trim || 0) * 100).toFixed(0)} · α ${Math.round((p.alpha || 0) * degrees)}° · ${(p.nz ?? 1).toFixed(1)} g`) +
          `${p.stalled ? '<br><b class="warn">STALL · lower the nose, add power</b>' : p.warn ? '<br><b class="warn">STALL WARNING</b>' : ''}${guide}`;
      } else if (state.boat && !state.boat.wake) {
        const B = state.boat, b = B.b; hud.hidden = false; const arrow = (rel, txt) => `<i class="arrow" style="transform:rotate(${(-rel * degrees).toFixed(0)}deg)">↑</i>${txt}`;
        let rows = `${B.spec.name.toUpperCase()}<br><b>${(Math.abs(b.u) * 1.944).toFixed(1)}</b> kn`;
        if (B.spec.type === 'sail') { const st = sailState(b), rel = Math.atan2(Math.sin(WIND.from - b.heading + Math.PI), Math.cos(WIND.from - b.heading + Math.PI));
          rows += ` · ${st.tack}<br>${arrow(rel, ` wind ${(WIND.speed * 1.944).toFixed(0)} kn from ${st.side > 0 ? 'the left' : 'the right'}, ${Math.round(st.deg)}° off the bow`)}<br>${st.irons ? '<b class="warn">' + st.point + '</b>' : st.point} · sail ${st.trim}`; }
        else rows += fish.state === 'cast' ? ' · line out' : fish.state === 'bite' ? ' · <b class="warn">FISH ON</b>' : Math.abs(b.u) < 1.2 ? ' · stopped: Space / Fish to cast' : '';
        if (buoys) { if (buoys.done) rows += '<br>Course complete'; else { const m = buoys.marks[buoys.i], rel = Math.atan2(Math.sin(Math.atan2(m[0] - b.x, m[1] - b.z) - b.heading), Math.cos(Math.atan2(m[0] - b.x, m[1] - b.z) - b.heading));
          rows += `<br>${arrow(rel, ` ${buoys.i === buoys.marks.length - 1 ? 'Finish gate' : 'Mark ' + (buoys.i + 1)} · ${Math.round(Math.hypot(m[0] - b.x, m[1] - b.z))} m · ${fmtLap(buoys.t)}`)}`; } }
        hud.innerHTML = rows;
      } else if (state.ride) {
        hud.hidden = false; hud.innerHTML = `${state.ride.spec.name.toUpperCase()}<br><b>${Math.round(state.ride.r.v * 3.6)}</b> km/h · ${Math.round(state.ride.rail.at(state.ride.r.s).p[1])} m up`;
      } else if (state.dino) {
        const d = state.dino; hud.hidden = false; hud.innerHTML = `DINOSAUR RUN<br><b>${Math.max(0, DINO_TIME - d.t).toFixed(0)}</b> s to go · T. rex <b>${Math.round(Math.hypot(state.x - d.x, state.z - d.z))}</b> m behind`;
      } else if (state.place === 'track') {
        hud.hidden = false; const best = laps[state.track], L = f1lap.timer?.st, d = f1lap.timer?.delta(), bs = f1lap.bestSplits;
        const secs = [0, 1, 2].map(k => { const v = L?.running ? L.splits[k] : null; if (v == null) return `S${k + 1} <span class="dim">—</span>`; const b = bs?.[k]; return `S${k + 1} <b class="${b == null ? '' : v <= b ? 'pb' : 'slow'}">${v.toFixed(2)}</b>`; }).join(' · ');
        const pos = position();
        hud.innerHTML = `${(TRACKS[state.track]?.name || '').toUpperCase()}${race ? ` · RACE · <b>P${pos}</b>/${race.field.length + 1} · LAP ${Math.max(1, Math.min(RACE_LAPS, race.myLaps + 1))}/${RACE_LAPS}` : ' · PRACTICE'}` +
          `<br>Lap <b>${L?.running ? fmtLap(L.t) : 'cross the line'}</b>${L?.running && !L.valid ? ' <b class="warn">INVALID</b>' : ''}${d != null && L?.valid ? ` · <b class="${d <= 0 ? 'pb' : 'slow'}">${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(2)}</b>` : ''}` +
          `<br>${secs}<br>Last ${f1lap.last ? fmtLap(f1lap.last) : '—'} · Best ${best ? fmtLap(best) : '—'}`;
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
      app, camera, state, data, design, raster, world, terrain, beginPrecision, beginLoop, leaveActivity, inActivity, get activities() { return activities; }, get phase2() { return phase2; }, setPlayer, get garagePlayer() { return garagePlayer; }, traffic, lap, run, roadGraph, parked, HX, walkers, slots, get player() { return player; }, get swaps() { return swaps; }, get builtCars() { return playerCache.size; },
      get trafficCount() { return trafficCount; },
      setAuto(v) { auto = v; }, get open() { return open; }, get openCars() { return openCars; }, pickCar, input: () => input(), hitWalker, overlay, mouseLook, aim, extModels,
      freeCam(x, y, z, yaw, pitch) { if (!free.enabled) byId('freeCamera').click(); free.position.set(x, y, z); free.yaw = yaw; free.pitch = pitch; }, ragdolls, heightMap, jetFloor, driveOut, enterGarage, enterHighway, enterGarageDriving, leaveBay, commitMods, pickCar, get mods() { return mods; }, get showroom() { return showroom; }, get doorOpen() { return doorOpen; }, returnToGrove, startEndless, swapCar, setPose,
      startTrack, get tracks() { return tracks; }, get race() { return race; }, get challenge() { return challenge; }, get buoys() { return buoys; }, startBuoys, toggleAssist, changeCamera, ui, startPark, startRide, park, get ride() { return state.ride; }, transform, bot, f1lap, launchPlane, leavePlane, openHangar, get airport() { return airportAt; }, launchBoat, leaveBoat, cycleFlaps, toggleGear, openMarina, get marina() { return marinaAt; }, fish, get ports() { return ports; }, setPort(i) { portAt = ports[i].m; }, startTow, letGo, tow, waterSide,
      teleport(x, z, h, speed = 0) { setPose(x, z, h, speed); chaseYaw = null; },
      setView(v) { if (state.view !== v) changeCamera(); },
      look(x, y, z, tx, ty, tz) { if (!free.enabled) toggleFree(); free.position.set(x, y, z); const dx = tx - x, dy = ty - y, dz = tz - z; free.yaw = Math.atan2(dx, dz); free.pitch = Math.atan2(dy, Math.hypot(dx, dz)); },
      unlook() { if (free.enabled) toggleFree(); },
      expansion, get expR() { return expR; }, get origin() { return [OX, OZ]; }, originStep,
      expStats() { const st = expR.stats(), ms = [...expMs].sort((a, b) => a - b); return { ...st, gen: expansion.stats(), originShifts, streamMs: { median: ms[ms.length >> 1], worst: ms.at(-1) }, cars: traffic.slice(XPOOL_AT).filter(c => !c.hidden && c.ow).length }; },
      fps() { const s = [...frameTimes].sort((a, b) => a - b); return { avg: 1000 / (s.reduce((a, b) => a + b, 0) / (s.length || 1)), p95: s[Math.ceil(s.length * .95) - 1], worst: s.at(-1), n: s.length }; },
      resetFrames() { frameTimes.length = 0; }
    };
  }
  phase2 = installPhase2({ pc, app, camera, state, raster, S, SURFACE, terrain, world, design, roadGraph, traffic, parked, walkers,
    showBanner, byId, gy, onGround, isPressed, stick, mouseLook, clearInput, getPlayer: () => player, setPlayer, place, seedDistrict, assignParking,
    degrees, Geometry, attach, material, buildings: data.buildings, resetPlayerPose: setPose, audioSfx: (k, v) => audio.sfx?.(k, v), garage: () => enterGarage() });
  // v110.84: the modes are cards in the pause menu (Esc, or MODES at the top right); the old row of buttons is gone
  const leaveButton = byId('leaveActivity');
  function syncActivities() {
    leaveButton.hidden = !inActivity();
    for (const id of ['playRoam', 'playPrecision', 'playLoop', 'playEndless', 'playTracks']) byId(id)?.removeAttribute('aria-current');
    const now = !inActivity() ? 'playRoam' : state.place === 'park' ? 'playPark' : state.place === 'track' ? 'playTracks' : state.place === 'highway' ? 'playEndless' : activities?.active ? 'playPrecision' : 'playLoop';
    if (state.place === 'roam' || state.place === 'highway' || state.place === 'track' || state.place === 'park') byId(now)?.setAttribute('aria-current', 'true');
  }
  const toRoam = () => { if (inActivity()) leaveActivity(); };
  for (const [id, go] of [['playRoam', toRoam], ['playGarage', () => tryGarage()], ['playPrecision', () => { toRoam(); beginPrecision(); }], ['playLoop', () => { toRoam(); beginLoop(); }], ['playEndless', () => { toRoam(); startEndless(); }], ['leaveActivity', leaveActivity]])
    byId(id).addEventListener('click', event => { event.currentTarget.blur(); if (paused) setPaused(false); else if (overlayOpen()) return; go(); syncActivities(); });
  byId('marinaList')?.addEventListener('click', ev => { const b = ev.target.closest('[data-boat], [data-plane]'); if (!b) return; b.blur(); setPaused(false); if (b.dataset.boat) { launchBoat(b.dataset.boat); if (b.dataset.course) startBuoys(); } else launchPlane(b.dataset.plane, b.dataset.challenge ? 'new' : null); });
  for (const b of document.querySelectorAll('[data-park]')) b.addEventListener('click', event => { event.currentTarget.blur(); if (paused) setPaused(false); startPark(b.dataset.park); syncActivities(); });   // v110.97
  for (const b of document.querySelectorAll('[data-track], [data-race]')) b.addEventListener('click', event => { event.currentTarget.blur(); if (paused) setPaused(false); startTrack(b.dataset.track || b.dataset.race, !!b.dataset.race); syncActivities(); });
  byId('qModes')?.addEventListener('click', event => { event.currentTarget.blur(); if (paused) setPaused(false); else { setPaused(true); syncActivities(); } });
  // Bayshore Precision, its panel and map layers, and the dressing round the garage and workshop
  activities = await installActivities({ pc, app, world, raster, S, terrain, design, state, phase2, slots, byId, showBanner, Geometry, attach, material,
    getPlayer: () => player, airborne, showroom, GX, GZ });
  byId('playPrecision').hidden = !activities?.course;
  installDevMenu({ onOpen: () => { clearOverlayInput(); setPaused(true); } });
  resize();
  // v110.113 Open Roads starts in the garage, as it always did: pick a car, drive up the ramp
  if (OPEN_WORLD) { enterGarage(); for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { audio.start(); audio.started = true; }, { once: true, capture: true }); }
  // v110.80: straight into free roam, in the car chosen last. The sound waits for the first key, click or tap.
  else { const e = design.garage.exit;
    place('roam'); bay.show(false);
    setPose(e.x, e.z, e.heading); state.mode = 'driving';
    seedDistrict(); assignParking(true);
    byId('startPanel').hidden = true; player.cabin.setView(state.view === 'cockpit'); garageCooldown = 2.5;
    for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { audio.start(); audio.started = true; }, { once: true, capture: true });
    showBanner('Free roam', 'Every car is in your garage: press G or Garage to switch', 7); }
  syncActivities();
  app.start();
}

boot().catch(error => {
  console.error(error);
  byId('start').hidden = true;
  byId('failure').hidden = false;
  byId('failure').textContent = 'The open world needs WebGL 2: ' + (error?.message || error);
});
