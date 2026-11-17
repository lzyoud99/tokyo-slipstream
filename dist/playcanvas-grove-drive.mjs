import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach, material } from './playcanvas-world.mjs';
import { advanceVehicle, handlingTuning, initialVehicle, saveHandlingTuning } from './playcanvas-physics.mjs';
import { buildCabin } from './playcanvas-cabin.mjs';
import { aimSun, asphaltMaterial, buildAtmosphere, contactMaterial } from './playcanvas-atmosphere.mjs';
import { buildEffects } from './playcanvas-effects.mjs';
import { buildAudio, engineFor } from './playcanvas-audio.mjs';
import { GARAGE, PAINTS, buildCar, modelTrafficStyle, poseRig, trafficRig } from './playcanvas-vehicles.mjs';
import { TRAFFIC_COLORS } from './playcanvas-traffic.mjs';
import { buildBoxTruck } from './playcanvas-truck.mjs';
import { buildDesign, headingOf } from './grove-design.mjs';
import { S, SURFACE, buildRaster, reachable, snapMarkers, ROAD_ONLY } from './grove-raster.mjs';
import { buildGroveWorld } from './playcanvas-grove.mjs';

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
  return { id: GARAGE[c.id] ? c.id : 'rennsport', paint: PAINTS[c.paint] ? c.paint : 'silver', special: !!c.special };
}

function bikeView(app, bike) {
  const layer = new pc.Layer({ name: 'Bike helmet view' });
  app.scene.layers.insertOpaque(layer, app.scene.layers.layerList.length);
  const seat = bike.seat || { y: .82, z: -.25 };
  return { layer, triangles: 0, root: null, eye: new pc.Vec3(0, seat.y + .4, seat.z + .12), setView(cockpit) { bike.rider.enabled = !cockpit; }, update() {} };
}
function buildPlayer(app, skyLayer, choice) {
  const car = buildCar(app, { ...choice, detail: 2 });
  if (car.bike) return { ...car, choice, cabin: bikeView(app, car), wheelbase: Math.abs(car.wheels[0].center[2] - car.wheels[1].center[2]) };
  const cabin = buildCabin(app, car.body, skyLayer, { cockpitShell: car.cockpitShell, cockpitOuter: car.cockpitOuter, mirrorGlass: car.mirrorGlass,
    fit: car.carId === 'rennsport' ? null : car.fit, openTop: car.openTop,
    v109: car.carId === 'rennsport' ? null : { model: car.carId, special: !!car.special } });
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
const HX = 9000, LANE = 3.6, LANES = [1.5, .5, -.5, -1.5].map(n => HX + n * LANE), EDGE = 7.6, SHOULDER = 10.1, PERIOD = 1500, EXIT_AT = 1100, EXIT_LEN = 210;
const EXITS = [
  { id: 'grove', title: 'Coconut Grove', sub: 'Exit 1A · Grand Ave · Bayshore', open: true },
  { id: 'gp', title: 'Miami GP', sub: 'Hard Rock Stadium · Coming soon', open: false },
  { id: 'wpb', title: 'West Palm Beach', sub: 'Coming soon', open: false }
];
const exitOf = z => { const k = Math.floor(z / PERIOD); return { k, type: EXITS[((k % 3) + 3) % 3], z0: k * PERIOD + EXIT_AT }; };
function highwaySurface(x, z) {
  const dx = x - HX, e = exitOf(z), into = z - e.z0;
  // right side (-X) gets an exit lane between z0 - 60 (taper) and z0 + EXIT_LEN
  let right = -SHOULDER;
  if (into > -60 && into < EXIT_LEN) right = -(SHOULDER + 3.6 * clamp((into + 60) / 60, 0, 1));
  if (dx > SHOULDER || dx < right) return HSOLID;
  if (!e.type.open && into > 40 && into < 46 && dx < -EDGE - .3) return HSOLID;              // barrels across a closed exit
  if (into >= EXIT_LEN - 4 && dx < -EDGE - .3) return HSOLID;                                // exit lane end
  return Math.abs(dx) < EDGE ? HROAD : HSHOULDER;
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
    strip(HX - 60, HX - SHOULDER - wide - .6, z, z + 50, .01, '#5d7a4a');
    strip(HX + SHOULDER + .6, HX + 60, z, z + 50, .01, '#5d7a4a');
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
  barrier(HX - EDGE - .45, EXIT_AT + 40, EXIT_AT + EXIT_LEN);           // exit lane separator after the gore
  lit.box(HX - SHOULDER - 1.8, 0, EXIT_AT + EXIT_LEN - 2, 4.4, .9, .5, '#bdbcb5');   // exit lane end wall
  for (let z = 20; z < L; z += 60) {
    const x = HX + SHOULDER + .35;
    lit.beam([x, .85, z], [x, 10, z], .12, '#8a9096', 6);
    lit.beam([x, 10, z], [x - 3, 10.3, z], .08, '#8a9096', 5);
    glow.box(x - 3.2, 10.05, z, .5, .15, .9, '#fff3d0');
  }
  // palms and low Miami buildings beyond the verges
  const rnd = (() => { let v = 7; return () => ((v = (Math.imul(v, 1664525) + 1013904223) >>> 0) / 4294967296); })();
  for (let z = 10; z < L; z += 34) for (const side of [-1, 1]) {
    const x = HX + side * (17 + rnd() * 12), H = 7 + rnd() * 3;
    lit.beam([x, 0, z], [x, H, z], .2, '#8f7a5c', 5);
    for (let f = 0; f < 6; f++) { const a = f / 6 * Math.PI * 2, dx = Math.cos(a) * 3, dz = Math.sin(a) * 3;
      lit.polygon([[x, H, z], [x + dx - dz * .15, H - 1.2, z + dz + dx * .15], [x + dx + dz * .15, H - 1.2, z + dz - dx * .15]], f % 2 ? '#2f7a36' : '#3f8c3c');
      lit.polygon([[x, H, z], [x + dx + dz * .15, H - 1.2, z + dz - dx * .15], [x + dx - dz * .15, H - 1.2, z + dz + dx * .15]], '#25602c'); }
  }
  for (let z = 0; z < L; z += 70 + rnd() * 50) for (const side of [-1, 1]) {
    const w = 16 + rnd() * 26, d = 14 + rnd() * 30, h = 6 + rnd() * (rnd() < .2 ? 40 : 14), x = HX + side * (75 + rnd() * 70);
    lit.box(x, 0, z, w, h, d, ['#e9e4d8', '#d8dcd6', '#f0e2cc', '#cfd6dc', '#e6d4c4'][Math.floor(rnd() * 5)], '#9a9a94');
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
      frame.box(HX - (dz > -100 ? 2 : 0), 7.25, EXIT_AT + dz, 2 * SHOULDER + (dz > -100 ? 4.8 : 1), .45, .45, '#6c7378');
    }
    if (!ex.open) for (let k = 0; k < 4; k++) frame.beam([HX - EDGE - 1 - k * .85, 0, EXIT_AT + 42], [HX - EDGE - 1 - k * .85, 1, EXIT_AT + 42], .32, k % 2 ? '#e8742a' : '#f4f4f0', 8);
    attach(app, 'Exit frame ' + ex.id, [[frame.mesh(device), material(.2)]], group);
    const colour = ex.open ? '#0f6b3a' : '#5a5f66';
    const t1 = tex(textCanvas([(ex.open ? 'EXIT 1A  ' : 'EXIT  ') + ex.title, ex.open ? ex.sub + ' · 1/4 mile' : ex.sub], { w: 640, h: 180, bg: colour }));
    const t2 = tex(textCanvas([ex.title + (ex.open ? '  ↘' : ''), ex.open ? 'Return to the Grove' : 'CLOSED · ' + ex.sub], { w: 640, h: 180, bg: ex.open ? colour : '#b05a18' }));
    const t3 = tex(textCanvas(['I-95 NORTH', 'Endless'], { w: 512, h: 180, bg: '#0f6b3a' }));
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
        for (let j = k - 1; j <= k + 2; j++) if (EXITS[((j % 3) + 3) % 3] === g.ex) { g.group.setPosition(0, 0, j * PERIOD); break; }
      }
    },
    setVisible(v) { root.enabled = v; }
  };
}

/* ------------------------------------------------------------------ the garage showroom (off-map room) */
const GX = -9000, GZ = -9000;
function buildShowroom(app, textCanvas) {
  const device = app.graphicsDevice, root = new pc.Entity('Garage showroom'); app.root.addChild(root);
  const g = new Geometry(), glow = new Geometry(), floor = new Geometry();
  const R = 13, H = 6.2;
  floor.polygon([[GX - R, 0, GZ - R], [GX - R, 0, GZ + R], [GX + R, 0, GZ + R], [GX + R, 0, GZ - R]], '#1c1f24');
  // walls (inward facing), ceiling and light bars
  const wall = (a, b, col) => { g.polygon([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], H, b[1]], [a[0], H, a[1]]], col); g.polygon([[a[0], H, a[1]], [b[0], H, b[1]], [b[0], 0, b[1]], [a[0], 0, a[1]]], col); };
  wall([GX - R, GZ - R], [GX + R, GZ - R], '#2b3038'); wall([GX + R, GZ - R], [GX + R, GZ + R], '#2b3038');
  wall([GX + R, GZ + R], [GX - R, GZ + R], '#2b3038'); wall([GX - R, GZ + R], [GX - R, GZ - R], '#2b3038');
  g.polygon([[GX - R, H, GZ - R], [GX + R, H, GZ - R], [GX + R, H, GZ + R], [GX - R, H, GZ + R]], '#202329');
  for (let k = -2; k <= 2; k++) glow.box(GX + k * 4.4, H - .12, GZ, .35, .1, 2 * R - 2, '#f6f3ea');
  for (const s of [-1, 1]) glow.box(GX + s * (R - .1), .08, GZ, .12, .1, 2 * R - .4, '#ffd374');
  // turntable
  const N = 48, tt = new Geometry();
  for (let i = 0; i < N; i++) { const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
    tt.polygon([[GX, .03, GZ], [GX + Math.cos(a1) * 4, .03, GZ + Math.sin(a1) * 4], [GX + Math.cos(a0) * 4, .03, GZ + Math.sin(a0) * 4]], '#3a3f47');
    glow.polygon([[GX + Math.cos(a0) * 4, .035, GZ + Math.sin(a0) * 4], [GX + Math.cos(a1) * 4, .035, GZ + Math.sin(a1) * 4], [GX + Math.cos(a1) * 4.12, .035, GZ + Math.sin(a1) * 4.12], [GX + Math.cos(a0) * 4.12, .035, GZ + Math.sin(a0) * 4.12]], '#ffd374'); }
  // a tool bench, tyre racks and the roll-up door with daylight behind it
  g.box(GX + 9, 0, GZ - 11.5, 5, .95, 1.2, '#4a2f2a', '#8b8f94'); g.box(GX + 9, .95, GZ - 12.2, 5, 1.6, .2, '#38404a');
  for (let k = 0; k < 6; k++) g.beam([GX - 11.6, .55 + (k % 2) * .9, GZ - 9 + Math.floor(k / 2) * 1.1], [GX - 11.0, .55 + (k % 2) * .9, GZ - 9 + Math.floor(k / 2) * 1.1], .34, '#141416', 12);
  glow.polygon([[GX - 3.5, .02, GZ + R - .05], [GX + 3.5, .02, GZ + R - .05], [GX + 3.5, 3.8, GZ + R - .05], [GX - 3.5, 3.8, GZ + R - .05]], '#e9e2cf');
  const m = material(.62);
  attach(app, 'Showroom', [[floor.mesh(device), m], [g.mesh(device), material(.2)], [glow.mesh(device), material(0, false)]], root);
  const table = attach(app, 'Turntable', [[tt.mesh(device), material(.5)]], root);
  const t = new pc.Texture(device, { format: pc.PIXELFORMAT_RGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR });
  t.setSource(textCanvas(['GROVE AT GRAND BAY', 'Private garage · 2669 S Bayshore Dr'], { w: 1024, h: 200, bg: '#111418', border: '#ffd374', fg: '#ffd374', font: 'bold 84px system-ui, sans-serif', sub: '44px system-ui, sans-serif' }));
  const sm = new pc.StandardMaterial(); sm.useLighting = false; sm.diffuse.set(0, 0, 0); sm.emissiveMap = t; sm.emissive.set(1, 1, 1); sm.update();
  const sg = new Geometry(); sg.polygon([[GX - 6, 3.4, GZ - R + .06], [GX + 6, 3.4, GZ - R + .06], [GX + 6, 5.75, GZ - R + .06], [GX - 6, 5.75, GZ - R + .06]], '#ffffff', [[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]]);
  attach(app, 'Showroom sign', [[sg.mesh(device, [0, 1, 1, 1, 1, 0, 0, 0]), sm]], root);
  const light = new pc.Entity('Showroom light'); light.addComponent('light', { type: 'omni', color: new pc.Color(1, .96, .9), intensity: 1.4, range: 22, castShadows: false });
  light.setPosition(GX, 5, GZ); root.addChild(light);
  return { root, table, setVisible(v) { root.enabled = v; } };
}

async function boot() {
  const canvas = byId('scene');
  const app = new pc.Application(canvas, { graphicsDeviceOptions: { antialias: true, alpha: false, powerPreference: 'high-performance' } });
  const device = app.graphicsDevice;
  app.scene.ambientLight = new pc.Color(.37, .30, .39);
  app.scene.fog.type = pc.FOG_LINEAR; app.scene.fog.color = new pc.Color(.80, .52, .47); app.scene.fog.start = 160; app.scene.fog.end = 640;
  const camera = new pc.Entity('Drive camera');
  camera.addComponent('camera', { clearColor: new pc.Color(.83, .53, .46), nearClip: .3, farClip: 1100, fov: 58 });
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
  const reach = reachable(raster, design.garage.exit.x, design.garage.exit.z, ROAD_ONLY);
  snapMarkers(raster, design.markers, reach);
  const world = buildGroveWorld(app, data, design, raster);
  const textCanvas = world.textCanvas;
  const highway = buildHighway(app, textCanvas);
  const showroom = buildShowroom(app, textCanvas);
  const loadMs = performance.now() - t0;
  const surfaceAt = (x, z) => SURFACE[raster.at(x, z)];

  // ---- player (rebuilt live in the garage)
  let player = buildPlayer(app, atmosphere.layer, chosenCar());
  const playerCache = new Map([[JSON.stringify(player.choice), player]]);
  const setCameraLayers = () => { camera.camera.layers = [atmosphere.layer.id, pc.LAYERID_WORLD, player.cabin.layer.id]; };
  setCameraLayers();
  const contactGeometry = new Geometry();
  contactGeometry.polygon(Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), 0, -Math.sin(i * Math.PI / 8)]), '#17111e');
  const contactMesh = contactGeometry.mesh(device), shadowMaterial = contactMaterial();
  shadowMaterial.blendType = pc.BLEND_NORMAL; shadowMaterial.depthWrite = false;
  const shadow = (name, w, l) => { const e = attach(app, name, [[contactMesh, shadowMaterial]]); e.setLocalScale(w * 1.3, 1, l * .58); return e; };
  const playerShadow = shadow('Player contact shadow', player.width, player.length);
  const effects = buildEffects(app);
  const dust = buildEffects(app, { name: 'Dirt', mark: [.17, .11, .055], markOpacity: .5, smoke: [.66, .53, .38], glow: [.3, .22, .13] });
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
  let trafficCount = Number(byId('traffic').value);

  // ---- state
  const state = { mode: 'garage', place: 'garage', view: 'chase', ...initialVehicle({ x: GX, z: GZ, heading: 0 }) };
  const vehicle = () => Object.assign(player, { world: { surfaceAt: state.place === 'highway' ? highwaySurface : surfaceAt } });
  const run = { score: 0, combo: 0, comboT: 0, best: 0, distance: 0, startZ: 0 };
  const lap = { idx: 0, on: false, start: 0, checkpoints: 0, last: null, best: null, current: null };
  const T = design.track, trackLen = []; { let a = 0; T.center.forEach((p, i) => { if (i) a += Math.hypot(p[0] - T.center[i - 1][0], p[1] - T.center[i - 1][1]); trackLen.push(a); }); }

  // ---- input
  const keys = new Map(), touches = new Map();
  const stick = { id: null, x: 0, y: 0 }, joystick = byId('driveStick');
  const free = { enabled: false, yaw: 0, pitch: 0, position: new pc.Vec3() };
  const mouseLook = { yaw: 0, pitch: 0, drag: null, releasedAt: 0 };
  const orbit = { yaw: .6, pitch: .22, dist: 7.5, drag: null, lastInput: 0 };
  let auto = null;      // test autopilot input (localhost debug hook)
  const isPressed = k => { for (const a of keys.values()) if (a === k) return true; for (const a of touches.values()) if (a === k) return true; return false; };
  const driveKeys = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'reverse', ArrowDown: 'reverse', Space: 'handbrake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyQ: 'lookLeft', KeyE: 'lookRight' };
  const freeKeys = { KeyW: 'freeForward', KeyS: 'freeBack', KeyA: 'freeLeft', KeyD: 'freeRight', KeyQ: 'freeDown', KeyE: 'freeUp', ArrowDown: 'freeDown', ArrowUp: 'freeUp', ShiftLeft: 'freeFast', ShiftRight: 'freeFast' };
  const input = () => auto || {
    steer: clamp(Number(isPressed('right')) - Number(isPressed('left')) + stick.x, -1, 1),
    gas: isPressed('gas') ? 1 : Math.max(0, stick.y), handbrake: isPressed('handbrake'),
    reverse: isPressed('reverse') ? 1 : Math.max(0, -stick.y)
  };
  const clearInput = () => { keys.clear(); touches.clear(); stick.id = null; setStick(0, 0); };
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
  const fillCars = () => { carSel.innerHTML = Object.entries(GARAGE).filter(([, e]) => !e.secret || batUnlocked()).map(([id, e]) => `<option value="${id}">${e.name}</option>`).join(''); carSel.value = player.choice.id; };
  paintSel.innerHTML = Object.keys(PAINTS).map(k => `<option value="${k}">${k[0].toUpperCase() + k.slice(1)}</option>`).join('');
  function syncGarageUI() {
    const c = player.choice; fillCars(); paintSel.value = c.paint; special.checked = c.special;
    const edition = globalThis.VehicleModels?.editions?.[c.id];
    special.closest('label').hidden = c.id === 'rennsport' || !edition || GARAGE[c.id].noEdition;
    if (edition) byId('editionName').textContent = GARAGE[c.id].editionName || edition.name;
    paintSel.closest('label').hidden = c.id === 'rennsport' || c.special;
  }
  function swapCar(choice) {
    try { localStorage.setItem(CAR_KEY, JSON.stringify(choice)); } catch {}
    const cockpit = state.view === 'cockpit';
    // Cars are kept (hidden) rather than destroyed: the vehicle builder shares wheel meshes between builds, so a
    // destroyed car would take meshes the next one still uses. Re-picking a car shows the kept one instantly.
    player.cabin.setView(false);
    app.scene.layers.remove(player.cabin.layer);
    player.root.enabled = false;
    const key = JSON.stringify(choice);
    player = playerCache.get(key) || buildPlayer(app, atmosphere.layer, choice);
    playerCache.set(key, player);
    if (!app.scene.layers.layerList.includes(player.cabin.layer)) app.scene.layers.insertOpaque(player.cabin.layer, app.scene.layers.layerList.length);
    player.root.enabled = true; player.repair?.();
    setCameraLayers();
    player.cabin.setView(cockpit && state.mode !== 'garage');
    playerShadow.setLocalScale(player.width * 1.3, 1, player.length * .58);
    const wasStarted = !!audio.started;
    audio.close(); audio = buildAudio(engineFor(player.carId, player.special));
    if (wasStarted) { audio.start(); audio.started = true; }
    state.damage = 0; state.alignment = 0;
    syncGarageUI();
    swaps++;
  }
  let swaps = 0;
  const readChoice = () => ({ id: carSel.value, paint: paintSel.value, special: special.checked && carSel.value !== 'rennsport' });
  carSel.addEventListener('change', () => swapCar({ ...readChoice(), special: false }));
  paintSel.addEventListener('change', () => swapCar(readChoice()));
  special.addEventListener('change', () => swapCar(readChoice()));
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
    state.place = name;
    world.setVisible(name === 'roam'); highway.setVisible(name === 'highway'); showroom.setVisible(name === 'garage');
    for (const c of traffic) { c.entity.enabled = false; c.shadow.enabled = false; }
    effects.clear(); dust.clear(); byId('banner').hidden = true; bannerT = 0;
    document.body.classList.toggle('in-garage', name === 'garage');
    byId('minimap').hidden = name !== 'roam';
    byId('placeName').textContent = name === 'garage' ? 'Grove at Grand Bay · Garage' : name === 'highway' ? 'I-95 North · Endless' : 'Coconut Grove';
    app.scene.fog.end = name === 'highway' ? 900 : 640;
    chaseYaw = null;
    flash();
  }
  function setPose(x, z, heading, speed = 0) {
    Object.assign(state, initialVehicle({ x, z, heading }), { speed, contactGrace: 0, damage: state.damage || 0, alignment: state.alignment || 0 });
  }
  function enterGarage() {
    place('garage'); state.mode = 'garage';
    setPose(GX, GZ, 0);
    player.cabin.setView(false);
    byId('startPanel').hidden = false; byId('stateTitle').textContent = 'Garage · Grove at Grand Bay';
    byId('start').textContent = 'Drive out'; byId('start').disabled = false;
    byId('runHud').hidden = true; byId('banner').hidden = true;
    clearInput();
  }
  function driveOut() {
    place('roam');
    const e = design.garage.exit;
    setPose(e.x, e.z, e.heading, 0);
    state.mode = 'driving';
    byId('startPanel').hidden = true;
    player.cabin.setView(state.view === 'cockpit');
    audio.start(); audio.started = true;
    garageCooldown = 2.5;
  }
  function enterHighway() {
    const speed = Math.max(22, Math.abs(state.speed));
    place('highway');
    setPose(LANES[2], 40, 0, speed);
    Object.assign(run, { score: 0, combo: 0, comboT: 0, distance: 0, startZ: 40, nearMisses: 0 });
    seedTraffic(true);
    byId('runHud').hidden = false;
  }
  function returnToGrove() {
    const speed = Math.min(Math.abs(state.speed), 26);
    run.best = Math.max(run.best, run.score);
    place('roam');
    const hw = data.layout.highway, h = headingOf(hw[0], hw[1]), d = 80;
    const ux = Math.sin(h), uz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);   // right of travel is (-cos h, sin h)
    setPose(hw[0][0] + ux * d + rx * 5.5, hw[0][1] + uz * d + rz * 5.5, h, speed);
    highwayCooldown = 4;
    byId('runHud').hidden = true;
    showBanner('Back in Coconut Grove', `I-95 run: ${Math.round(run.score).toLocaleString('en-US')} pts · best ${Math.round(run.best).toLocaleString('en-US')}`, 4);
  }
  let garageCooldown = 0, highwayCooldown = 0;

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
  function showBanner(title, sub, secs = 0) { const b = byId('banner'); b.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ''}`; b.hidden = false; bannerT = secs; }

  // ---- roam: markers, garage door, I-95 north end, dirt-loop laps
  const hw0 = data.layout.highway[0], hwN = headingOf(data.layout.highway[1], data.layout.highway[0]);
  function roamTriggers(dt) {
    garageCooldown = Math.max(0, garageCooldown - dt); highwayCooldown = Math.max(0, highwayCooldown - dt);
    // I-95 north end -> the endless run
    const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
    if (!highwayCooldown && Math.hypot(state.x - hw0[0], state.z - hw0[1]) < 46 && fx * Math.sin(hwN) + fz * Math.cos(hwN) > .3) { enterHighway(); return; }
    // the garage door: drive in slowly, facing it
    const G = design.garage, dd = Math.hypot(state.x - G.entry.x, state.z - G.entry.z);
    const toDoor = headingOf([state.x, state.z], [G.door.x, G.door.z]);
    if (!garageCooldown && dd < 3.2 && Math.abs(state.speed) < 9 && Math.cos(toDoor - state.heading) > .5) { enterGarage(); return; }
    // banners
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) byId('banner').hidden = true; return; }
    let shown = null;
    if (dd < 22) shown = ['Garage · Grove at Grand Bay', 'Drive into the door, or press G'];
    for (const m of design.markers) if (m.radius && Math.hypot(state.x - m.x, state.z - m.z) < m.radius + 18) shown = [m.name, m.text];
    if (state.surface === 'dirt' && lap.on) shown = null;
    const b = byId('banner');
    if (shown) { b.innerHTML = `${shown[0]}<small>${shown[1]}</small>`; b.hidden = false; } else b.hidden = true;
  }
  function trackLaps(now) {
    // nearest centre point near the last one
    const C = T.center, n = C.length;
    let best = lap.idx, bd = Infinity;
    const scan = lap.on ? 20 : n;
    for (let k = -scan; k <= scan; k++) { const i = ((lap.idx + k) % n + n) % n, d = (C[i][0] - state.x) ** 2 + (C[i][1] - state.z) ** 2; if (d < bd) { bd = d; best = i; } }
    const onTrack = Math.sqrt(bd) < T.width / 2 + 4;
    const prev = lap.idx; lap.idx = best;
    if (!onTrack) { if (Math.sqrt(bd) > 40) lap.on = false; return; }
    if (!lap.on) { lap.on = true; lap.current = null; lap.checkpoints = 0; return; }
    const q = i => Math.floor(trackLen[i] / trackLen[n - 1] * 4);
    if (q(best) === lap.checkpoints + 1 && q(prev) === lap.checkpoints) lap.checkpoints++;
    if (prev > n * .8 && best < n * .2) {                       // crossed the start line forwards
      if (lap.current !== null && lap.checkpoints >= 3) {
        const t = (now - lap.start) / 1000; lap.last = t; lap.best = lap.best === null ? t : Math.min(lap.best, t); lap.laps = (lap.laps || 0) + 1;
        showBanner('Regatta Park dirt loop', `Lap ${t.toFixed(2)} s · best ${lap.best.toFixed(2)} s`, 3);
      }
      lap.start = now; lap.current = 0; lap.checkpoints = 0;
    } else if (prev < n * .2 && best > n * .8) { lap.current = null; lap.checkpoints = 0; }   // backwards over the line
  }

  // ---- minimap
  const mini = byId('minimap'), mctx = mini.getContext('2d');
  function drawMinimap() {
    const W = mini.width, m = world.minimap, span = 520 / m.step, [px, py] = m.toMap(state.x, state.z);
    mctx.save(); mctx.clearRect(0, 0, W, W);
    mctx.beginPath(); mctx.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2); mctx.clip();
    mctx.fillStyle = '#18302a'; mctx.fillRect(0, 0, W, W);
    mctx.drawImage(m.canvas, px - span / 2, py - span / 2, span, span, 0, 0, W, W);
    const k = W / span;
    for (const mk of design.markers) {
      const [mx, my] = m.toMap(mk.x, mk.z), x = (mx - px) * k + W / 2, y = (my - py) * k + W / 2;
      const col = { boat: '#3fb3ff', sail: '#5ff0d2', plane: '#ffd374', race: '#ff5f7a', dirt: '#e09a52', garage: '#ffd374' }[mk.kind] || '#fff';
      mctx.fillStyle = col; mctx.strokeStyle = '#000'; mctx.lineWidth = 2;
      const cx = clamp(x, 10, W - 10), cy = clamp(y, 10, W - 10);
      mctx.beginPath(); mctx.arc(cx, cy, 7, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
    }
    // player arrow (north up: heading h points along (sin h, cos h) in world = (-sin h, -cos h) on the map)
    mctx.translate(W / 2, W / 2); mctx.rotate(Math.atan2(-Math.sin(state.heading), -Math.cos(state.heading)) + Math.PI / 2);
    mctx.fillStyle = '#ffffff'; mctx.strokeStyle = '#0b1a14'; mctx.lineWidth = 3;
    mctx.beginPath(); mctx.moveTo(14, 0); mctx.lineTo(-9, 9); mctx.lineTo(-4, 0); mctx.lineTo(-9, -9); mctx.closePath(); mctx.stroke(); mctx.fill();
    mctx.restore();
    mctx.fillStyle = 'rgba(255,255,255,.85)'; mctx.font = 'bold 22px system-ui'; mctx.textAlign = 'center'; mctx.fillText('N', W / 2, 26);
  }

  // ---- camera
  let camDist = 7.9, chaseYaw = null, lastChaseAt = 0, viewRoll = 0, chaseDistance = 7.9, cockpitFov = 76;
  const v1 = new pc.Vec3(), v2 = new pc.Vec3();
  function placeScene(dt) {
    player.root.setPosition(state.x, .018, state.z); player.root.setEulerAngles(0, state.heading * degrees, 0);
    playerShadow.setPosition(state.x, .012, state.z); playerShadow.setEulerAngles(0, state.heading * degrees, 0);
    player.setBrake?.(state.mode === 'driving' && (isPressed('handbrake') || (isPressed('reverse') && state.speed > .5)));
    player.setTreads?.(state.wheelTravel || 0);
    poseRig(player, { steer: state.wheelAngle, roll: state.roll, pitch: state.pitch, heave: state.suspension,
      spin: player.wheels.map(w => ((w.front ? state.wheelTravel : (state.rearTravel ?? state.wheelTravel)) / w.radius) % (Math.PI * 2)) });
    if (state.place === 'garage' && !free.enabled) {
      // showroom orbit: slow auto-turn until dragged
      if (!orbit.drag && performance.now() - orbit.lastInput > 2500) orbit.yaw += dt * .25;
      const d = Math.max(orbit.dist, player.length * 1.15);
      camera.camera.nearClip = .1; camera.camera.fov = 52;
      camera.setPosition(GX + Math.sin(orbit.yaw) * Math.cos(orbit.pitch) * d, .4 + Math.sin(orbit.pitch) * d, GZ + Math.cos(orbit.yaw) * Math.cos(orbit.pitch) * d);
      camera.lookAt(GX, .75, GZ);
      atmosphere.sky.setPosition(camera.getPosition());
      return;
    }
    camera.camera.nearClip = state.view === 'cockpit' ? .05 : .3;
    if (free.enabled) {
      camera.setPosition(free.position);
      const d = Math.cos(free.pitch);
      camera.lookAt(free.position.x + Math.sin(free.yaw) * d, free.position.y + Math.sin(free.pitch), free.position.z + Math.cos(free.yaw) * d);
    } else if (state.view === 'cockpit') {
      camera.camera.fov = cockpitFov;
      player.cabin.update({ ...state, speed: Math.abs(state.speed), gas: isPressed('gas'), brake: isPressed('reverse') });
      v1.copy(player.cabin.eye); player.body.getWorldTransform().transformPoint(v1, v1); camera.setPosition(v1);
      v2.set(player.cabin.eye.x, player.cabin.eye.y - .06, 38); player.body.getWorldTransform().transformPoint(v2, v2); camera.lookAt(v2);
      viewRoll += (state.roll * .6 - viewRoll) * (1 - Math.exp(-4 * Math.min(dt, .05)));
      camera.rotateLocal(0, 0, -viewRoll * degrees);
      if (mouseLook.yaw || mouseLook.pitch) { camera.rotateLocal(0, mouseLook.yaw * degrees, 0); camera.rotateLocal(mouseLook.pitch * degrees, 0, 0); }
      const look = (Number(isPressed('lookLeft')) - Number(isPressed('lookRight'))) * 75;
      if (look) camera.rotateLocal(0, look, 0);
    } else {
      camera.camera.fov = 58;
      const now = performance.now(), cdt = Math.min(.1, (now - (lastChaseAt || now)) / 1000); lastChaseAt = now;
      if (chaseYaw === null || cdt === 0) chaseYaw = state.heading;
      const dYaw = Math.atan2(Math.sin(state.heading - chaseYaw), Math.cos(state.heading - chaseYaw));
      chaseYaw = Math.abs(dYaw) > 1.2 ? state.heading - Math.sign(dYaw) * 1.2 : chaseYaw + dYaw * (1 - Math.exp(-3.5 * cdt));
      const yaw = chaseYaw + mouseLook.yaw, R = chaseDistance, elev = clamp(.25 + mouseLook.pitch, -1.45, 1.5);
      // keep the camera out of buildings: pull it in to the first wall between the car and the camera
      let Rc = R;
      if (state.place === 'roam') for (let d = 1.2; d <= R; d += .4) {
        const x = state.x - Math.sin(yaw) * Math.cos(elev) * d, z = state.z - Math.cos(yaw) * Math.cos(elev) * d;
        if (raster.at(x, z) === S.BUILDING) { Rc = Math.max(1.2, d - .9); break; }
      }
      camDist += (Rc - camDist) * (Rc < camDist ? 1 : 1 - Math.exp(-2.5 * cdt));
      v1.set(state.x - Math.sin(yaw) * Math.cos(elev) * camDist, Math.max(.3, 1.17 + Math.sin(elev) * camDist), state.z - Math.cos(yaw) * Math.cos(elev) * camDist);
      camera.setPosition(v1);
      const ahead = 12.5 * Math.max(0, Math.cos(mouseLook.yaw)) * Math.max(0, Math.cos(mouseLook.pitch * 1.6));
      camera.lookAt(state.x + Math.sin(yaw) * ahead, 1.17, state.z + Math.cos(yaw) * ahead + (elev > 1.45 ? .001 : 0));
    }
    atmosphere.sky.setPosition(camera.getPosition());
    if (state.place === 'highway') {
      for (let i = 0; i < traffic.length; i++) {
        const c = traffic[i], vis = i < trafficCount;
        c.entity.enabled = c.shadow.enabled = vis; if (!vis) continue;
        c.entity.setPosition(c.x, .018, c.z); c.entity.setEulerAngles(0, c.heading * degrees, 0);
        c.shadow.setPosition(c.x, .012, c.z); c.shadow.setEulerAngles(0, c.heading * degrees, 0);
        c.rig.lod?.(Math.hypot(c.x - camera.getPosition().x, c.z - camera.getPosition().z));
        poseRig(c.rig, { spin: c.rig.wheels.map(w => (c.wheelTravel / w.radius) % (Math.PI * 2)) });
        c.rig.setBrake?.(!!c.braking || !!c.dynamic);
      }
    }
  }

  // ---- keyboard, touch, mouse
  function changeCamera() {
    if (state.place === 'garage') return;
    state.view = state.view === 'chase' ? 'cockpit' : 'chase';
    byId('camera').textContent = (state.view === 'chase' ? 'Chase' : 'Cockpit') + ' · C';
    player.cabin.setView(state.view === 'cockpit');
  }
  function toggleFree() {
    clearInput(); free.enabled = !free.enabled;
    document.body.classList.toggle('freecam', free.enabled);
    byId('freeCamera').setAttribute('aria-pressed', String(free.enabled)); byId('freeCameraHint').hidden = !free.enabled;
    if (free.enabled) { free.position.copy(camera.getPosition()); const f = camera.forward; free.yaw = Math.atan2(f.x, f.z); free.pitch = Math.asin(clamp(f.y, -1, 1)); player.cabin.setView(false); camera.camera.fov = 60; }
    else player.cabin.setView(state.view === 'cockpit' && state.place !== 'garage');
  }
  function setPaused(p) { if (state.mode === 'garage') return; state.mode = p ? 'paused' : 'driving'; byId('pause').textContent = p ? 'Resume · P' : 'Pause · P'; if (p) clearInput(); }
  function reset() {
    if (state.place === 'roam') { const e = design.garage.exit; setPose(e.x, e.z, e.heading); garageCooldown = 2.5; }
    else if (state.place === 'highway') setPose(LANES[2], state.z, 0, 0);
    effects.clear(); dust.clear(); chaseYaw = null; player.repair?.();
  }
  function tryGarage() { if (state.place === 'roam' && Math.hypot(state.x - design.garage.entry.x, state.z - design.garage.entry.z) < 30) enterGarage(); else if (state.place === 'roam') showBanner('Garage', 'Drive back to Grove at Grand Bay (the yellow marker on the map) to change cars', 3); }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('select, input')) return;
    if (e.code === 'KeyF' && !e.repeat && state.place !== 'garage') { e.preventDefault(); toggleFree(); return; }
    const action = (free.enabled ? freeKeys : driveKeys)[e.code];
    if (action) { if (e.code === 'Space' && e.target.closest?.('button, a')) return; e.preventDefault(); if (free.enabled || state.mode === 'driving') keys.set(e.code, action); }
    if (e.repeat) return;
    audio.start(); audio.started = true;
    if (e.code === 'KeyC') changeCamera();
    if (e.code === 'KeyM') { audio.toggleMute(); showSound(); }
    if (e.code === 'KeyP') setPaused(state.mode === 'driving');
    if (e.code === 'KeyR') reset();
    if (e.code === 'KeyG') tryGarage();
    if (e.code === 'Enter' && state.mode === 'garage') driveOut();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', clearInput);
  const touchControls = document.querySelector('.touch');
  const readStick = t => { const r = joystick.getBoundingClientRect(), rad = r.width * .36, x = (t.clientX - r.left - r.width / 2) / rad, y = (r.top + r.height / 2 - t.clientY) / rad, l = Math.hypot(x, y), s = clamp((l - .08) / .92, 0, 1); setStick(l ? x / l * s : 0, l ? y / l * s : 0); };
  touchControls.addEventListener('touchstart', e => {
    const b = e.target.closest('[data-drive]'); if ((!b && !joystick.contains(e.target)) || state.mode !== 'driving') return;
    e.preventDefault();
    for (const t of e.changedTouches) { if (b) touches.set(t.identifier, b.dataset.drive); else if (stick.id === null) { stick.id = t.identifier; readStick(t); } }
  }, { passive: false });
  for (const type of ['touchmove', 'touchend', 'touchcancel']) addEventListener(type, e => {
    const live = new Set(Array.from(e.touches, t => t.identifier));
    if (stick.id !== null) { if (!live.has(stick.id)) { stick.id = null; setStick(0, 0); } else if (type === 'touchmove') { const t = Array.from(e.changedTouches).find(f => f.identifier === stick.id); if (t) readStick(t); } }
    for (const id of touches.keys()) if (!live.has(id)) touches.delete(id);
  }, { capture: true, passive: true });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { if (e.deltaY === 0) return; e.preventDefault(); const k = Math.exp(clamp(e.deltaY * .0015, -.25, .25));
    if (state.place === 'garage') orbit.dist = clamp(orbit.dist * k, 4.5, 12); else if (state.view === 'cockpit') cockpitFov = clamp(cockpitFov * k, 42, 98); else chaseDistance = clamp(chaseDistance * k, 4.5, 16); }, { passive: false });
  let lookDrag = null;
  canvas.addEventListener('pointerdown', e => {
    if (state.place === 'garage' && e.button === 0) { orbit.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; orbit.lastInput = performance.now(); try { canvas.setPointerCapture(e.pointerId); } catch {} return; }
    if (e.button === 2 && !free.enabled) { mouseLook.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); return; }
    if (free.enabled && e.button === 0) { lookDrag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch {} }
  });
  addEventListener('pointermove', e => {
    if (orbit.drag?.id === e.pointerId) { orbit.yaw -= (e.clientX - orbit.drag.x) * .008; orbit.pitch = clamp(orbit.pitch + (e.clientY - orbit.drag.y) * .005, .02, 1.1); orbit.drag.x = e.clientX; orbit.drag.y = e.clientY; orbit.lastInput = performance.now(); return; }
    if (mouseLook.drag?.id === e.pointerId) {
      if (!(e.buttons & 2)) { mouseLook.drag = null; mouseLook.releasedAt = performance.now(); return; }
      mouseLook.yaw -= (e.clientX - mouseLook.drag.x) * .006; mouseLook.pitch = clamp(mouseLook.pitch - (e.clientY - mouseLook.drag.y) * .005, -1.7, 1.5);
      mouseLook.drag.x = e.clientX; mouseLook.drag.y = e.clientY; return;
    }
    if (lookDrag?.id === e.pointerId) { free.yaw -= (e.clientX - lookDrag.x) * .005; free.pitch = clamp(free.pitch - (e.clientY - lookDrag.y) * .005, -1.45, 1.45); lookDrag.x = e.clientX; lookDrag.y = e.clientY; }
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
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearInput(); if (state.mode === 'driving') setPaused(true); } });

  byId('start').addEventListener('click', () => driveOut());
  const soundButton = byId('sound');
  const showSound = () => { soundButton.textContent = (audio.muted ? 'Sound off' : 'Sound on') + ' · M'; soundButton.setAttribute('aria-pressed', String(!audio.muted)); };
  soundButton.addEventListener('click', () => { audio.start(); audio.started = true; audio.toggleMute(); showSound(); }); showSound();
  byId('camera').addEventListener('click', changeCamera);
  byId('freeCamera').addEventListener('click', toggleFree);
  byId('pause').addEventListener('click', () => setPaused(state.mode === 'driving'));
  byId('reset').addEventListener('click', reset);
  byId('garageButton').addEventListener('click', tryGarage);
  byId('traffic').addEventListener('change', e => { trafficCount = Number(e.target.value); if (state.place === 'highway') seedTraffic(false); });
  byId('resolution').addEventListener('change', resize);
  const fullscreen = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch {} };
  byId('fullscreen').addEventListener('click', fullscreen); byId('startFullscreen').addEventListener('click', fullscreen);
  document.addEventListener('fullscreenchange', resize);
  new ResizeObserver(resize).observe(canvas); addEventListener('resize', resize);

  // ---- frame loop
  const frameTimes = []; let lastFrame = 0, lastHud = 0, lastMini = 0;
  const wheelAt = (lx, lz) => [state.x + lx * Math.cos(state.heading) + lz * Math.sin(state.heading), state.z - lx * Math.sin(state.heading) + lz * Math.cos(state.heading)];
  app.on('update', dtRaw => {
    const now = performance.now(), dt = Math.min(.05, dtRaw);
    if (lastFrame) { frameTimes.push(now - lastFrame); if (frameTimes.length > 180) frameTimes.shift(); }
    lastFrame = now;
    if (free.enabled) moveFree(dt);
    else if (state.mode === 'driving') {
      const active = state.place === 'highway' ? traffic.slice(0, trafficCount) : [];
      if (state.place === 'highway') driveTraffic(dt);
      advanceVehicle(state, input(), vehicle(), active, dt, []);
      if (state.place === 'roam') { roamTriggers(dt); trackLaps(now); }
      else if (state.place === 'highway') {
        const e = exitOf(state.z), into = state.z - e.z0;
        if (e.type.open && into > EXIT_LEN - 70 && state.x - HX < -EDGE - .6) returnToGrove();
        else if (!e.type.open && into > 0 && into < 40 && state.x - HX < -EDGE - .6 && bannerT <= 0) showBanner(e.type.title + ' · Coming soon', 'This exit opens in a future update', 2.5);
        if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) byId('banner').hidden = true; }
        highway.update(state.z);
      }
    } else if (state.place === 'garage') {
      showroom.table.setEulerAngles(0, 0, 0);
    }
    audio.update(state, input().gas || 0, state.mode === 'driving' && !free.enabled, state.view === 'cockpit', !!input().handbrake);
    // crash dents
    while (state.impacts?.length) {
      const hit = state.impacts.shift(), dx = hit.x - state.x, dz = hit.z - state.z, h = state.heading;
      player.dent?.(dx * Math.cos(h) - dz * Math.sin(h), dx * Math.sin(h) + dz * Math.cos(h), hit.j);
      state.damage = Math.min(1, (state.damage || 0) + Math.min(1, hit.j / 22000) * .25);
    }
    // tyres: rubber on tarmac when sliding; ruts and dust on dirt and grass whenever rolling
    {
      const v = Math.hypot(state.speed, state.vLat || 0), driving = state.mode === 'driving' && state.place !== 'garage';
      const loose = (state.surfaceLoose || 0) > .4, soft = (state.surfaceDrag || 0) > 1;
      const sliding = driving && (state.sliding || 0) > 0 && v > 2;
      for (const [k, lx] of [['L', .86], ['R', -.86]]) {
        const [x, z] = wheelAt(lx, -1.082);
        if (sliding && !loose && !soft) effects.emit('p' + k, x, z, state.heading, .3, Math.min(1, state.sliding / 3), dt); else effects.end('p' + k);
        if (driving && (loose || soft) && v > 3) dust.emit('d' + k, x, z, state.heading, .34, loose ? Math.min(1, v / 20 + (state.sliding || 0) / 2) : Math.min(.4, v / 40), dt); else dust.end('d' + k);
      }
      effects.update(dt); dust.update(dt);
    }
    if (nearMissT > 0) { nearMissT -= dt; if (nearMissT <= 0) byId('nearMiss').style.opacity = '0'; }
    if (state.place === 'roam') world.update(camera, now * .001);
    else world.water.setParameter('phase', now * .001);
    atmosphere.material.setParameter('phase', now * .001);
    placeScene(dt);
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
        const cur = lap.current !== null && lap.on ? ((now - lap.start) / 1000).toFixed(1) + ' s' : 'cross the line';
        hud.innerHTML = `DIRT LOOP<br>Lap <b>${cur}</b><br>Last ${lap.last ? lap.last.toFixed(2) + ' s' : '—'} · Best ${lap.best ? lap.best.toFixed(2) + ' s' : '—'}`;
      } else hud.hidden = true;
    }
  });

  if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') {
    globalThis.__groveDebug = {
      app, camera, state, data, design, raster, world, traffic, lap, run, get player() { return player; }, get swaps() { return swaps; },
      get trafficCount() { return trafficCount; },
      setAuto(v) { auto = v; }, driveOut, enterGarage, enterHighway, returnToGrove, swapCar, setPose,
      teleport(x, z, h, speed = 0) { setPose(x, z, h, speed); chaseYaw = null; },
      setView(v) { if (state.view !== v) changeCamera(); },
      look(x, y, z, tx, ty, tz) { if (!free.enabled) toggleFree(); free.position.set(x, y, z); const dx = tx - x, dy = ty - y, dz = tz - z; free.yaw = Math.atan2(dx, dz); free.pitch = Math.atan2(dy, Math.hypot(dx, dz)); },
      unlook() { if (free.enabled) toggleFree(); },
      fps() { const s = [...frameTimes].sort((a, b) => a - b); return { avg: 1000 / (s.reduce((a, b) => a + b, 0) / (s.length || 1)), p95: s[Math.ceil(s.length * .95) - 1], worst: s.at(-1), n: s.length }; },
      resetFrames() { frameTimes.length = 0; }
    };
  }
  resize();
  enterGarage();
  app.start();
}

boot().catch(error => {
  console.error(error);
  byId('stats').textContent = 'Renderer unavailable';
  byId('start').hidden = true;
  byId('failure').hidden = false;
  byId('failure').textContent = 'The open world needs WebGL 2: ' + (error?.message || error);
});
