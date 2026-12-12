import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach, material } from './playcanvas-world.mjs';
import { palette } from './playcanvas-atmosphere.mjs';
import { makeCockpit109 } from './playcanvas-cockpit109.mjs';
import { buildHands } from './playcanvas-hands.mjs';
import { dashDetails, seat, ventRect } from './cabin-details.mjs';
import { CARS, makeGearbox } from './playcanvas-engine109.mjs';

/* Interior surfaces: lit by the sun through the glass plus a soft fill (window bounce light), so dark
 * carbon and alcantara still read. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cabinCache = new Map();
function cabinMaterial(gloss) {
  if (cabinCache.has(gloss)) return cabinCache.get(gloss);
  const m = new pc.StandardMaterial();
  m.diffuseVertexColor = true; m.useSkybox = false; m.gloss = Math.max(gloss, .78); m.specular.set(.55, .56, .58);   // gloss black: sharp highlights
  m.emissiveVertexColor = true; m.emissive.set(.15, .155, .165);   // light from the windows (v110.66: a bit more)
  m.update(); cabinCache.set(gloss, m); return m;
}

/* Porsche 911 GT3 R Rennsport cockpit, built inside the real exterior shell.
 *
 * In cockpit view the body shell stays visible: its inner surfaces are drawn a second time in dark trim
 * (front faces culled), so the pillars, roof, doors and window openings are exactly the exterior's, and the
 * glass is swapped for a clear material. The dash, race wheel, column display, centre switch panel, seat,
 * harness, roll cage and door cards are modelled inside it. Left-hand drive: the driver sits at +X.
 *
 * Coordinates are the car's model space (metres, +Z forward, +Y up, ground at 0), parented to the body so
 * the cabin rolls and pitches with it. Exterior mirror feeds sit in the mirror housings' glass (z 0.488);
 * the rear-view screen is mounted to the roof at the top of the windscreen.
 */

const CARBON = '#1d2126', CARBON2 = '#262b31', ALCANTARA = '#24272b', CAGE = '#d8d9d4', SEAT = '#16191c', RED = '#c4232f';

function screenMaterial(texture) {
  const surface = new pc.ShaderMaterial({
    uniqueName: 'Rennsport screen',
    attributes: { aPosition: pc.SEMANTIC_POSITION, aUv: pc.SEMANTIC_TEXCOORD0 },
    vertexGLSL: [
      'attribute vec3 aPosition; attribute vec2 aUv;',
      'uniform mat4 matrix_model; uniform mat4 matrix_viewProjection;',
      'varying vec2 uv;',
      'void main() { uv=aUv; gl_Position=matrix_viewProjection*matrix_model*vec4(aPosition,1.0); }'
    ].join('\n'),
    fragmentGLSL: [
      'varying vec2 uv; uniform sampler2D screen; uniform float gain;',
      'void main() { gl_FragColor=vec4(texture2D(screen,uv).rgb*gain,1.0); }'
    ].join('\n')
  });
  surface.setParameter('screen', texture);
  surface.setParameter('gain', 1);
  return surface;
}

/* A flat rectangle in its own local space (x right, y up, facing +Z toward the viewer), uvs flippable. */
// Canvas textures have v=0 at the top; render-target textures at the bottom. Mirrors flip u.
function panelMesh(device, w, h, flipU = false, flipV = false) {
  const g = new Geometry();
  g.polygon([[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]], '#ffffff', [[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]]);
  const u0 = flipU ? 1 : 0, u1 = flipU ? 0 : 1, v0 = flipV ? 1 : 0, v1 = flipV ? 0 : 1;
  return g.mesh(device, [u0, v0, u1, v0, u1, v1, u0, v1]);
}

/* A flat panel shaped like the real mirror glass, facing +Z: an ellipse (door mirrors) or a rounded
 * rectangle (interior mirror). UVs span the shape's bounds, so the live feed fills the whole glass. */
function shapedPanel(device, w, h, shape, flipU = true) {
  const pts = [], N = 40;
  if (shape === 'ellipse') for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; pts.push([Math.cos(a) * w / 2, Math.sin(a) * h / 2]); }
  else {
    const r = Math.min(h / 2, w * .2), q = 8;
    for (const [cx, cy, a0] of [[w / 2 - r, -h / 2 + r, -Math.PI / 2], [w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, Math.PI / 2], [-w / 2 + r, -h / 2 + r, Math.PI]])
      for (let k = 0; k <= q; k++) { const a = a0 + k / q * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  }
  const g = new Geometry(), uv = [];
  g.polygon(pts.map(([x, y]) => [x, y, 0]), '#ffffff', pts.map(() => [0, 0, 1]));
  for (const [x, y] of pts) { const u = x / w + .5; uv.push(flipU ? 1 - u : u, y / h + .5); }
  return g.mesh(device, uv);
}
function canvasTexture(device, name, w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const tex = new pc.Texture(device, { name, format: pc.PIXELFORMAT_RGBA8, mipmaps: false, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR });
  tex.setSource(canvas);
  return { canvas, ctx: canvas.getContext('2d'), tex };
}

/* Instrument cluster in the v109 style: five round analog gauges in the hood (TEMP, OIL, the big
 * speed/RPM dial, WATER, FUEL), dark faces, pale ticks, orange needles. */
export const CLUSTER_DIALS = [[118, 140, 58], [244, 128, 62], [380, 128, 98], [516, 128, 62], [642, 140, 58]];   // canvas x, y, r
function paintGauge(c, x, y, r, value, max, label, unit, major) {
  const TAU = Math.PI * 2;
  c.save(); c.translate(x, y);
  const gr = c.createRadialGradient(0, -r * .3, r * .1, 0, 0, r); gr.addColorStop(0, '#0d1c24'); gr.addColorStop(1, '#050d12');
  c.fillStyle = gr; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
  const edge = c.createLinearGradient(0, -r, 0, r); edge.addColorStop(0, '#c3cfd3'); edge.addColorStop(.5, '#3d4b51'); edge.addColorStop(1, '#8b999e');
  c.strokeStyle = edge; c.lineWidth = Math.max(2.5, r * .05); c.stroke();
  const A0 = Math.PI * .76, SPAN = Math.PI * 1.48, frac = Math.max(0, Math.min(1, value / max));   // v110.79
  c.strokeStyle = '#8f2f2b'; c.lineWidth = r * .07; c.beginPath(); c.arc(0, 0, r * .84, A0 + SPAN * .87, A0 + SPAN); c.stroke();
  c.strokeStyle = '#2f7f93'; c.lineWidth = r * .035; c.beginPath(); c.arc(0, 0, r * .92, A0, A0 + SPAN * frac); c.stroke();
  for (let i = 0; i <= 20; i++) {
    const a = A0 + i / 20 * SPAN, o = r * .87, n = r * (i % 5 === 0 ? .70 : .79);
    c.strokeStyle = i > 17 ? '#ff8d80' : '#c4d1cc'; c.lineWidth = i % 5 === 0 ? 3 : 1.3;
    c.beginPath(); c.moveTo(Math.cos(a) * n, Math.sin(a) * n); c.lineTo(Math.cos(a) * o, Math.sin(a) * o); c.stroke();
  }
  const a = A0 + frac * SPAN;
  c.strokeStyle = '#ee765b'; c.lineWidth = major ? 4.5 : 3.5; c.lineCap = 'round'; c.shadowColor = '#ff6a45'; c.shadowBlur = r * .12;
  c.beginPath(); c.moveTo(-Math.cos(a) * r * .14, -Math.sin(a) * r * .14); c.lineTo(Math.cos(a) * r * .74, Math.sin(a) * r * .74); c.stroke(); c.shadowBlur = 0;
  c.fillStyle = '#26343b'; c.beginPath(); c.arc(0, 0, r * .1, 0, TAU); c.fill(); c.strokeStyle = '#74838a'; c.lineWidth = 1.2; c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#bdcfc4';
  c.font = `${Math.round(r * .19)}px Arial, sans-serif`; c.fillText(label, 0, -r * .33);
  if (major) {
    c.fillStyle = '#e4e8d8'; c.font = `600 ${Math.round(r * .46)}px "Barlow Condensed", Arial, sans-serif`; c.fillText(String(Math.round(value)), 0, r * .32);
    c.fillStyle = '#8da798'; c.font = `${Math.round(r * .15)}px Arial, sans-serif`; c.fillText(unit, 0, r * .6);
  } else { c.font = `${Math.round(r * .2)}px Arial, sans-serif`; c.fillText(unit, 0, r * .4); }
  c.restore();
}
function paintDisplay(c, w, h, s) {
  const bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#16242b'); bg.addColorStop(1, '#0b151a');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  const water = Math.min(110, 60 + (s.dist || 0) * 40 + s.rpm / 400), fuel = Math.max(4, 63 - (s.dist || 0) * 6);
  const [d0, d1, d2, d3, d4] = CLUSTER_DIALS;
  paintGauge(c, d0[0], d0[1], d0[2], s.tyres[0], 140, 'TEMP', '°C');
  paintGauge(c, d1[0], d1[1], d1[2], 2 + s.rpm / 2200, 7, 'OIL', 'BAR');
  // big centre dial: needle on RPM, speed in the middle, gear beside it
  paintGauge(c, d2[0], d2[1], d2[2], s.rpm / 1000, 10, 'RPM x1000', 'KM/H', false);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#e4e8d8'; c.font = '600 46px "Barlow Condensed", Arial, sans-serif'; c.fillText(String(s.kmh), d2[0], d2[1] + 30);
  c.fillStyle = '#8da798'; c.font = '13px Arial, sans-serif'; c.fillText('KM/H', d2[0], d2[1] + 60);
  c.fillStyle = '#ee765b'; c.font = 'bold 22px Arial, sans-serif'; c.fillText(s.gear === 0 ? 'N' : s.gear < 0 ? 'R' : String(s.gear), d2[0] + 50, d2[1] + 4);
  paintGauge(c, d3[0], d3[1], d3[2], water, 130, 'WATER', '°C');
  paintGauge(c, d4[0], d4[1], d4[2], fuel, 64, 'FUEL', 'L');
}

/* Centre screen in the v109 style: a teal route card with the destination, road and gear. */
function paintInfotainment(c, w, h, s = { gear: 1, kmh: 0 }) {
  const bg = c.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#173843'); bg.addColorStop(1, '#0f2830');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  c.textAlign = 'left'; c.textBaseline = 'middle';
  c.fillStyle = '#8fb0ba'; c.font = '17px Arial, sans-serif'; c.fillText('DRIVE  /  DAY RUN', 34, 38);
  c.fillStyle = '#f2f6f4'; c.font = 'bold 38px Arial, sans-serif'; c.fillText('↑ BRICKELL', 34, 88);
  c.fillStyle = '#a9c2c9'; c.font = '17px Arial, sans-serif'; c.fillText('SOUTH BAYSHORE DRIVE', 34, 134);
  c.fillStyle = '#d9e4e6'; c.font = '18px Arial, sans-serif';
  c.fillText('GEAR ' + (s.gear === 0 ? 'N' : s.gear < 0 ? 'R' : s.gear) + '     ' + s.kmh + ' KM/H', 34, 180);
  c.strokeStyle = '#2f5a66'; c.lineWidth = 2; c.strokeRect(6, 6, w - 12, h - 12);
  // small route line on the right
  c.strokeStyle = '#ff5fa2'; c.lineWidth = 4; c.beginPath(); c.moveTo(430, 190); c.lineTo(480, 150); c.lineTo(520, 160); c.lineTo(580, 60); c.stroke();
  c.fillStyle = '#f2f6f4'; c.beginPath(); c.arc(480, 150, 6, 0, Math.PI * 2); c.fill();
}

/* Planar UVs from position and normal (dominant axis), in metres x scale: lets plain box/loft geometry
 * carry the carbon weave and alcantara grain textures. */
function planarUV(geo, scale) {
  const uv = [], P = geo.positions, N = geo.normals;
  for (let i = 0; i < P.length; i += 3) {
    const ax = Math.abs(N[i]), ay = Math.abs(N[i + 1]), az = Math.abs(N[i + 2]);
    if (ax >= ay && ax >= az) uv.push(P[i + 2] * scale, P[i + 1] * scale);
    else if (ay >= az) uv.push(P[i] * scale, P[i + 2] * scale);
    else uv.push(P[i] * scale, P[i + 1] * scale);
  }
  geo.uvs = uv;
}
function canvasTex(device, name, size, paint) {
  const c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d'), size);
  const t = new pc.Texture(device, { name, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
    magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT, anisotropy: 4 });
  t.setSource(c); return t;
}
let carbonMat = null, alcMat = null;
// 2x2 twill carbon weave, clear-coated (multiplies the vertex colour).
function carbonMaterial(device) {
  if (carbonMat) return carbonMat;
  const tex = canvasTex(device, 'Carbon weave', 128, (c, n) => {
    const t = n / 8;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const horiz = ((x + y) >> 1) % 2 === 0;
      const g = c.createLinearGradient(x * t, y * t, horiz ? x * t : (x + 1) * t, horiz ? (y + 1) * t : y * t);
      g.addColorStop(0, '#b4b8be'); g.addColorStop(.5, '#e2e5ea'); g.addColorStop(1, '#a6abb1');
      c.fillStyle = g; c.fillRect(x * t, y * t, t, t);
    }
  });
  const m = new pc.StandardMaterial();
  m.diffuseMap = tex; m.diffuseVertexColor = true; m.useSkybox = false;
  m.gloss = .82; m.specular.set(.35, .35, .38); m.clearCoat = .6; m.clearCoatGloss = .9;
  m.emissive.set(.17, .172, .185); m.emissiveVertexColor = true; m.update();
  return carbonMat = m;
}
// Alcantara: soft matte suede with a fine fibre grain.
function alcantaraMaterial(device) {
  if (alcMat) return alcMat;
  const tex = canvasTex(device, 'Alcantara', 128, (c, n) => {
    c.fillStyle = '#d8d8d8'; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 2600; i++) { const v = 170 + Math.random() * 85 | 0; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(Math.random() * n, Math.random() * n, 1 + Math.random() * 2, 1); }
  });
  const m = new pc.StandardMaterial();
  m.diffuseMap = tex; m.diffuseVertexColor = true; m.useSkybox = false;
  m.gloss = .8; m.specular.set(.5, .52, .55);
  m.emissive.set(.15, .155, .165); m.emissiveVertexColor = true; m.update();
  return alcMat = m;
}

/* ---------------- v109 interiors (Claude): each car's own cockpit from the legacy game.
 * The v109 cockpit code runs verbatim in a sandbox (playcanvas-cockpit109.mjs); it gives the car's palette and
 * wheel / vent / shifter styles for the 3D cabin, and its painted cluster and centre stack are cropped, live,
 * onto the 3D screens at their own aspect ratio (never stretched). Bespoke v109 cockpits (911, Mustang,
 * Corvette, AMG, Revuelto, Tesla) have no INTERIORS entry: their palettes below are read off their painters. */
const VW = 1600, VH = 900;                                          // v109 virtual screen the painters draw on
const CROPS = {                                                     // [x, y, w, h] on that screen
  custom: [[358, 452, 532, 226], [1010, 530, 350, 250]], default: [[300, 345, 648, 215], [1045, 520, 280, 192]],
  mustang: [[355, 432, 522, 226], [935, 555, 320, 235]], amg: [[355, 430, 522, 230], [960, 492, 340, 135]],
  corvette: [[355, 432, 522, 226], [890, 535, 330, 165]], revuelto: [[350, 425, 532, 212], [925, 632, 195, 215]],
  tesla: [null, [885, 530, 365, 235]], bronco: [[0, 0, 640, 240], [0, 0, 480, 300]]
};
const BESPOKE = {
  // v110.112 Penelope's Bronco (from the interior photos): a black dash and doors, cognac leather seats, the blue digital cluster
  bronco: { dash: ['#45423f', '#1b1c1e'], hood: ['#3a3836', '#17181a'], pillar: '#2a2725', door: '#1a1b1d', trim: '#7b7470', accent: '#3f8fe8', console: '#141517', wheel: '#17181a', spoke: '#8b9095', hub: '#232528', stitch: '#c98f6b', seat: '#6e3122', seatTrim: '#7d3a28', style: { wheel: 'three', vents: 'rect', shifter: 'auto' } },
  porsche: { dash: ['#40505b', '#1d303d'], hood: ['#53616a', '#283b48'], pillar: '#1d2b32', door: '#0a151d', trim: '#7d8d92', accent: '#b1c2bd', console: '#0a1722', wheel: '#02070b', spoke: '#50646b', hub: '#182935', stitch: '#a0a89b', seat: '#182935', seatTrim: '#3a4a52', style: { wheel: 'three', vents: 'rect', shifter: 'auto' } },
  mustang: { dash: ['#4b5158', '#232c34'], hood: ['#4b5158', '#232c34'], pillar: '#232b31', door: '#0b151d', trim: '#95b1b5', accent: '#9cdae6', console: '#17232d', wheel: '#323c44', spoke: '#8b999d', hub: '#24303a', stitch: '#a3acaf', seat: '#17212b', seatTrim: '#9faeae', style: { wheel: 'flat', vents: 'round', shifter: 'auto' } },
  corvette: { dash: ['#4b5158', '#232c34'], hood: ['#4b5158', '#232c34'], pillar: '#232b31', door: '#9b3d30', trim: '#b7bec1', accent: '#65b9ef', console: '#15222b', wheel: '#323c44', spoke: '#8b999d', hub: '#24303a', stitch: '#e8a483', seat: '#9b3d30', seatTrim: '#bf5740', style: { wheel: 'square', vents: 'rect', shifter: 'auto' } },
  amg: { dash: ['#5b676e', '#18232b'], hood: ['#5b676e', '#18232b'], pillar: '#232b31', door: '#0b151d', trim: '#c1cbcc', accent: '#85c5d8', console: '#111c25', wheel: '#323c44', spoke: '#8b999d', hub: '#24303a', stitch: '#a3acaf', seat: '#17212b', seatTrim: '#5f737b', style: { wheel: 'flat', vents: 'turbine', shifter: 'auto' } },
  revuelto: { dash: ['#5a646a', '#1a252c'], hood: ['#2d3a43', '#2d3a43'], pillar: '#232b31', door: '#0b151d', trim: '#8c9b9d', accent: '#c0dd82', console: '#25313a', wheel: '#323c44', spoke: '#8b999d', hub: '#24303a', stitch: '#c0dd82', seat: '#17212b', seatTrim: '#5a646a', style: { wheel: 'square', vents: 'rect', shifter: 'auto' } },
  roadster: { dash: ['#697178', '#2f363d'], hood: ['#2f363d', '#2f363d'], pillar: '#30373e', door: '#17212b', trim: '#a3acb0', accent: '#af394b', console: '#080f17', wheel: '#131e29', spoke: '#a8b2b5', hub: '#28333e', stitch: '#a8444b', seat: '#17212b', seatTrim: '#a8444b', style: { wheel: 'yoke', vents: 'slim', shifter: 'none' } }
};
function v109Kit(v) {
  const model = v.model, special = !!v.special, car = CARS[model] || CARS.porsche, gearbox = makeGearbox(model);
  const screen = document.createElement('canvas'); screen.width = VW; screen.height = VH;
  const S = { ctx: screen.getContext('2d'), W: VW, H: VH, speed: 0, engineRPM: car.idle, throttle: 0, boost: 100, gearIndex: 0, units: 'kmh',
    topSpeed: car.stockTop, simTime: 0, frontWheelAngle: 0, driveSide: 'left', model, paint: 'silver',
    paints: { silver: ['#c8d3d2', '#849797', '#455a61'] }, currentCar: () => car, specialEdition: () => special,
    VehicleModels: globalThis.VehicleModels, $: () => ({ textContent: String(gearbox.gearIndex + 1) }), aeroMode: 'road', rocketAltitude: 0,
    attachment: '', lookYaw: 0, isBike: () => false, isRoadster: () => model === 'roadster', traffic: [], playerX: 0,
    clamp: (n, a, b) => Math.max(a, Math.min(b, n)), lerp: (a, b, t) => a + (b - a) * t, steering: 0, shiftTime: 0, mode: 'playing',
    boosting: false, liftJets: false, turnJets: 0, weather: 'day', lookPitch: 0, elapsed: 0, world: 0, distance: 0, score: 0, combo: 1, passes: 0 };
  const K = makeCockpit109(S);
  let id = model; try { id = K.cockpitIdentity(); } catch {}
  const IN = K.INTERIORS[id] || K.INTERIORS[model] || BESPOKE[model] || BESPOKE.porsche;
  const style = K.COCKPITS[id] || K.COCKPITS[model] || IN.style || { wheel: 'three', vents: 'rect', shifter: 'auto' };
  const fam = K.INTERIORS[id] || K.INTERIORS[model] ? 'custom' : model === 'roadster' ? 'tesla'
    : ['mustang', 'corvette', 'amg', 'revuelto'].includes(model) ? model : model === 'bronco' ? 'bronco' : 'default';
  const [clusterCrop, centerCrop] = CROPS[fam];
  const crop = r => { if (!r) return null; const c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; return { r, c, ctx: c.getContext('2d') }; };
  const kit = { id, IN, style, fam, model, cluster: id === 'jesko' ? null : crop(clusterCrop), center: crop(centerCrop), gearbox, K, S };
  // Jesko: the SmartCluster screen turns with the wheel (v109 cpWheel, jesko branch, verbatim calls).
  if (id === 'jesko') { const c = document.createElement('canvas'); c.width = 300; c.height = 150; kit.wheelScreen = { c, ctx: c.getContext('2d') }; }
  kit.paint = (state, dt) => {
    gearbox.update(Math.abs(state.speed) * 3.6, !!state.gas, !!state.brake, dt);
    Object.assign(S, { speed: Math.abs(state.speed) * 3.6, engineRPM: gearbox.engineRPM, throttle: gearbox.throttle, gearIndex: gearbox.gearIndex,
      shiftTime: gearbox.shiftTime, simTime: S.simTime + dt, frontWheelAngle: state.wheelAngle || 0, ctx: screen.getContext('2d') });
    if (model === 'bronco') { broncoScreens(kit, state, K); return; }
    S.ctx.clearRect(0, 0, VW, VH);
    try { K.drawCockpit(); } catch (e) { if (!kit.warned) { kit.warned = true; console.warn('v109 cockpit painter', e); } }
    for (const t of [kit.cluster, kit.center]) if (t) { t.ctx.clearRect(0, 0, t.r[2], t.r[3]); t.ctx.drawImage(screen, t.r[0], t.r[1], t.r[2], t.r[3], 0, 0, t.r[2], t.r[3]); }
    if (kit.wheelScreen) {
      const { c, ctx } = kit.wheelScreen, r = 400; ctx.fillStyle = '#05080b'; ctx.fillRect(0, 0, 300, 150);
      ctx.save(); ctx.translate(150, r * .78 + 3); S.ctx = ctx;
      K.cpGlass(-r * .36, -r * .78, r * .72, r * .36, 5, '#0b1218'); K.cpSweep(0, -r * .47, r * .2, K.rpmRatio(), IN.accent, r * .035, { start: Math.PI, span: Math.PI });
      K.cpText(K.dispSpeed(), 0, -r * .5, r * .15, '#f4f6f2'); K.cpText(K.SPU() + ' · ' + (gearbox.gearIndex + 1), 0, -r * .44, r * .055, '#9aa3a8');
      ctx.restore();
    }
  };
  return kit;
}
/* v110.112: Penelope's own screens, after the photos: the round speedometer with a blue band beside the digital panel, P R N D M under it,
 * and the wide centre screen showing the map. */
function broncoScreens(kit, state, K) {
  const { gearbox } = kit, kmh = Math.abs(state.speed) * 3.6, mph = K.SPU() === 'MPH', v = K.dispSpeed(), max = mph ? 140 : 240, step = mph ? 20 : 40;
  const text = (g, t, x, y, px, col, align = 'center', w = 600) => { g.font = w + ' ' + px + 'px Barlow, Arial, sans-serif'; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, x, y); };
  const g = kit.cluster.ctx, cx = 128, cy = 118, ang = n => Math.PI * (.80 + 1.10 * n / max);
  g.fillStyle = '#05070a'; g.fillRect(0, 0, 640, 240);
  g.lineWidth = 12; g.strokeStyle = '#17345a'; g.beginPath(); g.arc(cx, cy, 100, ang(0), ang(max)); g.stroke();
  g.strokeStyle = '#3f9bff'; g.beginPath(); g.arc(cx, cy, 100, ang(0), ang(Math.min(max, v))); g.stroke();
  for (let n = 0; n <= max; n += step) { const a = ang(n); text(g, n, cx + Math.cos(a) * 74, cy + Math.sin(a) * 74, 17, '#e8eef4'); }
  { const a = ang(Math.min(max, v)); g.lineWidth = 5; g.strokeStyle = '#ffffff'; g.beginPath(); g.moveTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30); g.lineTo(cx + Math.cos(a) * 96, cy + Math.sin(a) * 96); g.stroke(); }
  text(g, K.SPU(), cx, cy + 4, 17, '#9fb2c4'); text(g, 'C', 78, 212, 15, '#9fb2c4'); text(g, 'H', 178, 212, 15, '#ff5a4a'); g.fillStyle = '#e8eef4'; g.fillRect(92, 209, 36, 6);
  const bg = g.createLinearGradient(0, 14, 0, 190); bg.addColorStop(0, '#0d2a5c'); bg.addColorStop(1, '#071430'); g.fillStyle = bg; g.fillRect(262, 14, 364, 172);
  g.fillStyle = '#6f93a6'; g.fillRect(296, 62, 44, 84); g.fillStyle = '#10161c'; g.fillRect(300, 78, 36, 54); g.fillRect(288, 66, 8, 22); g.fillRect(340, 66, 8, 22); g.fillRect(288, 120, 8, 22); g.fillRect(340, 120, 8, 22);   // the truck from above
  text(g, v, 440, 70, 72, '#ffffff', 'center', 700); text(g, K.SPU(), 440, 122, 19, '#a9c2de');
  const rpm = Math.max(0, Math.min(1, gearbox.engineRPM / 7000)); g.fillStyle = '#17345a'; g.fillRect(560, 34, 22, 132); g.fillStyle = rpm > .88 ? '#ff4a3a' : '#3f9bff'; g.fillRect(560, 34 + 132 * (1 - rpm), 22, 132 * rpm); text(g, (gearbox.engineRPM / 1000).toFixed(1), 571, 176, 15, '#e8eef4');
  const sel = state.speed < -.3 ? 1 : kmh < .5 && !state.gas ? 0 : 3; [...'PRNDM'].forEach((c, i) => text(g, c, 356 + i * 42, 168, 24, i === sel ? '#ff3b30' : '#c9d2da', 'center', 700));
  // the centre screen: a north-up strip of map that slides with the truck, the instruction card, the app bar
  const m = kit.center.ctx, X = state.x || 0, Z = state.z || 0, mod = (a, b) => ((a % b) + b) % b;
  m.fillStyle = '#16402f'; m.fillRect(0, 0, 480, 300); m.fillStyle = '#1b4fa0'; for (const [px, pz, w, h] of [[40, 30, 70, 46], [250, 150, 90, 38], [360, 40, 54, 80]]) m.fillRect(mod(px - X * 1.2, 640) - 100, mod(pz + Z * 1.2, 420) - 60, w, h);
  m.strokeStyle = '#7f93a3'; for (let k = 0; k < 8; k++) { m.lineWidth = k % 3 ? 4 : 9; m.beginPath(); const q = mod(k * 80 - X * 1.2, 640) - 80; m.moveTo(q, 0); m.lineTo(q, 300); m.stroke(); const r = mod(k * 60 + Z * 1.2, 480) - 80; m.beginPath(); m.moveTo(0, r); m.lineTo(480, r); m.stroke(); }
  m.save(); m.translate(300, 150); m.rotate(Math.PI - (state.heading || 0)); m.fillStyle = '#4aa3ff'; m.strokeStyle = '#ffffff'; m.lineWidth = 3; m.beginPath(); m.moveTo(0, -18); m.lineTo(13, 14); m.lineTo(0, 7); m.lineTo(-13, 14); m.closePath(); m.fill(); m.stroke(); m.restore();
  m.fillStyle = '#0b1a2e'; m.fillRect(0, 0, 480, 34); text(m, 'PENELOPE', 14, 18, 19, '#ffffff', 'left', 700); text(m, '72°', 466, 18, 18, '#c9d8e8', 'right');
  m.fillStyle = 'rgba(10,30,56,.92)'; m.fillRect(12, 46, 168, 92); text(m, 'Coconut Grove', 24, 68, 19, '#ffffff', 'left'); m.fillStyle = '#2f7fe0'; m.fillRect(24, 90, 144, 34); text(m, 'Directions', 96, 108, 17, '#ffffff');
  m.fillStyle = '#0b1a2e'; m.fillRect(0, 256, 480, 44); ['Audio', 'CarPlay', 'Nav', 'Apps', 'Settings'].forEach((t, i) => { if (i === 1) { m.fillStyle = '#1f5fae'; m.fillRect(98, 256, 92, 44); } text(m, t, 48 + i * 96, 279, 16, '#dbe6f1'); });
}
const hex7 = c => (c || '#000000').slice(0, 7);
function shadeHex(hex, k) { const n = parseInt(hex7(hex).slice(1), 16); return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0')).join(''); }

export function buildCabin(app, body, skyLayer, options = {}) {
  const device = app.graphicsDevice;
  const layer = new pc.Layer({ name: 'Rennsport interior' });
  app.scene.layers.insertOpaque(layer, app.scene.layers.layerList.length);
  const root = new pc.Entity('Rennsport cockpit');
  body.addChild(root);
  /* Fit to the car WITHOUT scaling anything (nothing squashed or stretched): the cabin is modelled for the
   * Rennsport (half width 1.08 m, windscreen base at y 0.861, z 0.870 by cockpitFit). Other cars move it rigidly
   * up to their own dash line and along to their windscreen; on wider cars the door cards, pillars and sills
   * move out to their doors and only the plain dash, roof lining and floor panels widen to meet them. */
  const fit = options.fit, sx = 1, sy = 1;
  const kit = options.v109 ? v109Kit(options.v109) : null, IN = kit ? kit.IN : null, STY = kit ? kit.style : {};
  const who = kit ? kit.id : null;                                    // v109 cockpit identity (edition aware: divo, r34...)
  const ws = fit ? Math.min(fit.wsY, fit.roof - .3) : .8613;
  // per-cockpit seat tweaks: the MX-5's folded top, the Batmobile's slot canopy, the Divo's short raked windscreen
  const SEAT_FWD = { miata: .24, divo: .34, roadster: -.27 }, SEAT_UP = { batmobile: -.17, divo: -.05, corvette: -.05, revuelto: -.05 };   // v110.84: the Divo's seat was 11 cm higher (its roof filled the view); v110.99: the redrawn C8 and Revuelto too
  const dy = fit ? clamp(ws - .8613 + (SEAT_UP[who] || 0), -.2, 1.1) : 0, dz = fit ? clamp(fit.wsZ - .8699 + (SEAT_FWD[who] || 0), -1.2, 1.2) : 0;
  const dw = fit ? clamp(fit.halfW - 1.08, 0, .15) : 0;
  // keep the roof lining, visors, overhead console and mirror under the car's own roof
  const drop = fit ? Math.max(0, 1.2 + dy - (fit.roof - .03)) : 0, openTop = !!options.openTop;   // open tops: no roof lining
  root.setLocalPosition(0, dy, dz);
  // The car's windscreen in cabin coordinates: base (dash line) and top edge (header rail). Roof lining, visors,
  // mirror and A-pillar trims follow it, so nothing hangs outside a steeply raked screen (Divo).
  const wsTop = fit ? [fit.wsTopY - dy, fit.wsTopZ - dz] : [1.2, .32], wsBase = fit ? [ws - dy, fit.wsZ - dz] : [.88, .80];
  const liningFront = fit ? Math.min(.28, wsTop[1] - .02) : .28;
  const toBody = ([x, y, z]) => [x, y + dy, z + dz];
  /* Each car's own v109 interior: palette and styles (null = the Rennsport cabin, unchanged). */
  const P = IN ? { dash: hex7(IN.dash[1]), dashTop: hex7(IN.dash[0]), hood: hex7((IN.hood || IN.dash)[1]), pillar: hex7(IN.pillar), door: hex7(IN.door),
    trim: hex7(IN.trim), accent: hex7(IN.accent), console: hex7(IN.console), wheel: hex7(IN.wheel), spoke: hex7(IN.spoke), hub: hex7(IN.hub),
    stitch: hex7(IN.stitch), seatBase: hex7(IN.seat), insert: hex7(IN.seatTrim), insert2: shadeHex(IN.seatTrim, 1.15), roof: shadeHex(IN.pillar, 1.6),
    glow: hex7(IN.accent), bolster: shadeHex(IN.seat, .85), shell: shadeHex(IN.seat, .5) }
    : { dash: '#141618', dashTop: '#1c1f22', hood: '#141618', pillar: '#141618', door: '#141618', trim: '#bac3c7', accent: '#348fe9', console: '#0f1113',
      wheel: '#121b20', spoke: '#a8b2b6', hub: '#2a3b44', stitch: '#348fe9', seatBase: '#17191c', insert: '#1f4a66', insert2: '#2a5f80', roof: '#55585d',
      glow: '#4da3ff', bolster: '#1f2225', shell: '#0e1012' };
  const fixed = new pc.Entity('Cockpit (body space)');
  body.addChild(fixed);
  const g = new Geometry(), cf = new Geometry(), alc = new Geometry(), lit = new Geometry();   // misc / carbon / alcantara / self-lit
  const geos = [g, cf, alc, lit], mark = () => geos.map(q => q.positions.length);
  const outward = m0 => geos.forEach((q, i) => { for (let k = m0[i]; k < q.positions.length; k += 3) q.positions[k] += Math.sign(q.positions[k]) * dw; });
  const widen = m0 => geos.forEach((q, i) => { for (let k = m0[i]; k < q.positions.length; k += 3) q.positions[k] *= 1 + dw / .76; });
  const lower = m0 => geos.forEach((q, i) => { for (let k = m0[i]; k < q.positions.length; k += 3) q.positions[k + 1] -= drop; });
  const D = 1; // driver side (+X)

  /* ---------------- Road 911 GT3 RS interior (reference photo): dark alcantara and carbon, red stitching. */
  const ALC = P.dash, ALC2 = P.dashTop, CF = P.console, CFL = IN ? shadeHex(P.console, 1.5) : '#24272b', STITCH = P.stitch, ALU = '#a8b2b6', BLACK = '#0d161b', TRIM = P.trim, ACCENT = P.accent;
  // Dash: long soft alcantara top from door to door, front face toward the cabin.
  let m0 = mark();
  alc.loft([.40, .50, .64, .82], [[.76, .74, .46, .80], [.76, .74, .46, .88], [.75, .72, .48, .905], [.72, .68, .52, .87]], ALC, ALC2);
  for (const z of [.405, .41]) g.beam([-.74, .795, z], [.74, .795, z], .006, STITCH, 3);       // stitched seam along the dash
  widen(m0);
  const hooded = !kit || kit.cluster;                                // no binnacle where v109 had none (Tesla, Jesko)
  // Instrument hood over the cluster in front of the driver (curved cowl).
  if (hooded) {
    for (let i = 0; i < 10; i++) {
      const a0 = Math.PI * (i / 10), a1 = Math.PI * ((i + 1) / 10), R = .23;
      const p = (an, z) => [.36 + Math.cos(an) * R, .84 + Math.sin(an) * .085, z];
      alc.polygon([p(a0, .47), p(a1, .47), p(a1, .64), p(a0, .64)], P.hood);
      alc.polygon([p(a0, .64), p(a1, .64), p(a1, .47), p(a0, .47)], P.hood);
    }
    g.box(.36, .79, .44, .47, .02, .09, BLACK);                                                // hood shelf
  }
  // Carbon trim strip across the passenger side of the dash, with the switch row beneath it.
  if (!kit) {                                                         // Rennsport only: v109 screens use this space
    cf.box(-.30, .71, .392, .82, .025, .02, CFL, '#4a4f55');
    for (let i = 0; i < 6; i++) g.box(-.20 + i * .055, .672, .392, .04, .022, .02, '#2e3236', '#5b6168');
  }
  // Air vents: driver's outer vent and a pair under the screen, with horizontal slats.
  const ventStyle = kit ? STY.vents || 'rect' : 'rect';
  const vent = (x, y, z, w, h) => {
    if (ventStyle === 'round' || ventStyle === 'turbine') {                 // v109 cpVentRound / turbine
      const r = Math.min(w, h * 1.4) * .5, cy = y + h / 2;
      g.ellipsoid(x, cy, z - .002, r, r, .008, '#04080b', 20, 2);
      for (let i = 0; i < 20; i++) { const a0 = i / 20 * Math.PI * 2, a1 = (i + 1) / 20 * Math.PI * 2;
        g.beam([x + Math.cos(a0) * r, cy + Math.sin(a0) * r, z - .006], [x + Math.cos(a1) * r, cy + Math.sin(a1) * r, z - .006], r * .16, TRIM, 4); }
      const n = ventStyle === 'turbine' ? 10 : 6;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + .3; g.beam([x, cy, z - .008], [x + Math.cos(a) * r * .85, cy + Math.sin(a) * r * .85, z - .004], .006, shadeHex(TRIM, .6), 3); }
      g.ellipsoid(x, cy, z - .012, r * .22, r * .22, .006, TRIM, 10, 2);
    } else if (ventStyle === 'slim') {                                      // v109 slim slot with an accent line
      g.box(x, y + h * .35, z + .005, w * 1.25, h * .3, .02, '#020a11');
      lit.box(x, y + h * .5, z - .006, w * 1.2, .003, .003, ACCENT);
    } else {
      ventRect(g, x, y, z, w, h, '#b9bec3');   // v110.79 (cabin-details.mjs)
    }
  };
  vent(.64, .70, .40, .12, .08); vent(-.14, .62, .40, .12, .05); vent(.02, .62, .40, .12, .05);
  // Glovebox seam and passenger dash vent.
  g.box(-.42, .55, .398, .38, .004, .01, BLACK); vent(-.64, .70, .40, .12, .08);
  // Sport Chrono clock on the dash top.
  g.beam([-.02, .905, .66], [-.02, .975, .64], .045, BLACK, 16);
  g.ellipsoid(-.02, .975, .638, .042, .042, .006, '#e8eaec', 16, 3);
  // Centre console: tall tunnel with carbon sides, gear selector in an alcantara boot, buttons.
  cf.loft([-.40, .10, .44], [[.15, .13, .22, .58], [.15, .13, .22, .60], [.15, .12, .30, .64]], CF, ALC2);
  for (const sx of [-1, 1]) cf.box(sx * .151, .30, .02, .006, .26, .8, CFL);
  g.box(0, .601, .06, .19, .006, .22, '#1c1f22');                                              // trim plate
  const shifter = kit ? STY.shifter || 'auto' : 'auto';
  if (shifter === 'auto') {
    alc.loft([.02, .10], [[.05, .028, .605, .68], [.05, .028, .605, .68]], ALC, ALC);            // boot
    g.beam([0, .66, .06], [0, .74, .05], .012, BLACK, 8);
    g.ellipsoid(0, .765, .05, .032, .04, .036, '#2b2e32', 12, 6, true);                       // selector knob
  } else if (shifter === 'gated') {                                     // v109 gated manual: silver gate, lever, ball
    g.box(0, .604, .06, .11, .006, .15, TRIM, shadeHex(TRIM, 1.1));
    for (let i = 0; i < 3; i++) g.box(-.035 + i * .035, .608, .06, .012, .004, .1, '#11171a');
    g.box(0, .608, .06, .08, .004, .012, '#11171a');
    g.beam([.035, .61, .1], [.035, .72, .1], .009, '#d8dfe1', 8);
    g.ellipsoid(.035, .735, .1, .024, .024, .024, '#d8dfe1', 12, 6, true);
  } else if (shifter === 'ball' || shifter === 'wood') {                 // leather boot, lever and a ball knob
    g.ellipsoid(0, .61, .06, .055, .02, .05, '#14181b', 14, 4, true);
    alc.loft([.03, .09], [[.045, .03, .605, .64], [.03, .02, .605, .66]], '#1d2225', '#1d2225');
    g.beam([0, .64, .06], [0, .73, .07], .009, '#9aa3a7', 8);
    g.ellipsoid(0, .745, .07, .028, .028, .028, shifter === 'wood' ? '#94582f' : '#d8dfe1', 12, 6, true);
  } else if (shifter === 'rotary') {                                     // rotary drive selector
    g.ellipsoid(0, .615, .06, .04, .016, .04, '#2a3236', 16, 4, true);
    g.ellipsoid(0, .63, .06, .03, .01, .03, TRIM, 16, 3, true);
    lit.box(0, .642, .085, .004, .002, .012, ACCENT);
  } else if (shifter === 'toggles') {                                    // race toggle switches
    for (let i = 0; i < 5; i++) { const x = -.06 + i * .03; g.box(x, .605, .07, .018, .01, .03, '#0b1013'); g.beam([x, .61, .07], [x, .64, .06], .004, '#d8dfe1', 5); }
  }
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) g.box(-.075 + i * .05, .629, .31 - j * .05, .038, .014, .03, i + j ? '#34474f' : '#7a4a4a', i + j ? '#46606b' : '#a05a58');
  g.box(0, .601, -.12, .12, .006, .07, '#1b1d20');                                            // phone tray
  // Pedals (aluminium) and footrest.
  cf.box(.36, .40, .66, .34, .22, .03, CF);
  for (const [x, w, h] of [[.31, .11, .13], [.45, .06, .16]]) {
    g.beam([x, .56, .66], [x, .34, .58], .012, ALU, 5);
    g.box(x, .28, .565, w, h, .02, '#555b61', ALU);
  }
  g.box(.18, .24, .56, .10, .14, .02, '#555b61', ALU);
  // Floor and carpets, transmission tunnel base, rear bulkhead.
  m0 = mark();
  g.box(0, .20, -.05, 1.46, .03, 2.0, '#1d1f22');
  g.box(.36, .225, .30, .5, .01, .5, '#26292c'); g.box(-.36, .225, .30, .5, .01, .5, '#26292c');
  cf.box(0, .21, -1.05, 1.3, .55, .04, CF);
  widen(m0);
  // Steering column shroud.
  const wheelY = kit && kit.cluster ? .69 : .735;                     // v109 binnacles show above the rim
  if (!kit) g.beam([.36, .72, .55], [.36, .76, .36], .045, BLACK, 10);                    // column shroud (hidden behind v109 hubs)
  // Doors: alcantara cards with red stitch lines, carbon pull handle, armrest, window switches, speaker.
  m0 = mark();
  for (const s2 of [-1, 1]) {
    const x = s2 * .71;
    alc.box(x, .36, .10, .05, .64, 1.0, P.door, IN ? shadeHex(P.door, 1.2) : ALC2);
    alc.box(x - s2 * .03, .66, -.02, .06, .05, .44, ALC2);                                      // armrest
    g.beam([x - s2 * .03, .815, .34], [x - s2 * .03, .815, -.34], .006, STITCH, 3);
    g.beam([x - s2 * .03, .74, .34], [x - s2 * .03, .60, -.30], .006, STITCH, 3);
    // carbon pull handle: a curved loop
    const hp = []; for (let k = 0; k <= 6; k++) { const t = k / 6; hp.push([x - s2 * (.035 + Math.sin(t * Math.PI) * .03), .70 + t * .12, .18 - t * .05]); }
    for (let k = 1; k < hp.length; k++) cf.beam(hp[k - 1], hp[k], .012, CFL, 6);
    for (let k = 0; k < 2; k++) g.box(x - s2 * .03, .71, .05 + k * .05, .012, .012, .03, '#3a3f45');
    g.box(x - s2 * .026, .44, .40, .02, .16, .16, '#1a1c1f');                                  // speaker grille
  }
  outward(m0);
  // Sport bucket seats (driver and passenger): shell, bolsters, alcantara centre with red stitching, belts.
  for (const sx of [.36, -.36]) {
    seat(alc, g, sx, P);   // v110.79 (cabin-details.mjs)
    const bx = sx + (sx > 0 ? .22 : -.22);
    g.beam([bx, 1.0, -.66], [sx - Math.sign(sx) * .12, .475, -.22], .018, ACCENT, 4);        // 3-point belts in the Rennsport blue
    g.box(sx - Math.sign(sx) * .12, .455, -.24, .05, .03, .03, '#b9bec3');                           // buckle
  }
  dashDetails(alc, g, P);   // v110.79
  // Roof lining, A-pillar trim, sun visors.
  m0 = mark();
  if (!openTop) alc.box(0, 1.185, (liningFront - .84) / 2, 1.18, .012, liningFront + .84, P.roof);   // roof lining, back to the header rail
  widen(m0); lower(m0);
  m0 = mark();
  // v110.66: along the car's own windscreen edge (measured by cockpitFit), not at the Rennsport's fixed width
  const edge = fit?.pillar && !openTop ? fit.pillar.map(([x, y, z]) => [x - .012, y - dy - .012, z - dz - .03]) : null;
  if (!fit) for (const s2 of [-1, 1]) alc.beam([s2 * .66, .88, .80], [s2 * .58, 1.17 - drop, .32], .035, IN ? P.pillar : ALC, 6);
  outward(m0); m0 = mark();
  if (edge) for (const s2 of [-1, 1]) for (let k = 0; k + 1 < edge.length; k++) alc.beam([s2 * edge[k][0], edge[k][1], edge[k][2]], [s2 * edge[k + 1][0], edge[k + 1][1], edge[k + 1][2]], .03, shadeHex(P.pillar, 1.25), 8);
  // a deep shelf from the dash to a windscreen that starts well ahead of it
  if (fit && wsBase[1] > 1.0) { const z0 = .74, z1 = wsBase[1] - .03; alc.box(0, Math.min(.80, wsBase[0] - .055), (z0 + z1) / 2, 1.34, .02, z1 - z0, P.dashTop); }
  m0 = mark();
  if (!openTop && liningFront > .18) for (const s2 of [-1, 1]) alc.box(s2 * .33, 1.16, Math.min(.30, liningFront - .1), .34, .02, .16, IN ? P.pillar : ALC2);   // no visors under a far-back header (Divo)
  // Rear-view mirror on the windscreen: mount and housing (its glass shows the live rear feed).
  g.beam([0, 1.19, (fit ? Math.min(.435, wsTop[1] + .05) : .435) - .035], [0, 1.15, (fit ? Math.min(.435, wsTop[1] + .05) : .435) + .005], .012, BLACK, 6);
  lower(m0);

  // Steering wheel (round, alcantara rim, three spokes, crest hub, drive-mode dial, paddles).
  const wheel = new pc.Entity('GT3 RS wheel');
  let rimAt = a => [.175 * Math.cos(a), .175 * Math.sin(a)], handMost = 1.15;
  {
    const w = new Geometry(), lit = new Geometry(), R0 = .175, r0 = .017;
    if (!kit) {
      const R = R0;
    for (let i = 0; i < 48; i++) {
      const a0 = i / 48 * Math.PI * 2, a1 = (i + 1) / 48 * Math.PI * 2;
      for (let j = 0; j < 8; j++) {
        const b0 = j / 8 * Math.PI * 2, b1 = (j + 1) / 8 * Math.PI * 2;
        const P = (a, b) => [(R + r0 * Math.cos(b)) * Math.cos(a), (R + r0 * Math.cos(b)) * Math.sin(a), r0 * Math.sin(b)];
        w.polygon([P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)], '#121b20');
      }
    }
    // red stitching around the rim's inner edge
    for (let i = 0; i < 48; i++) { const a0 = i / 48 * Math.PI * 2, a1 = (i + 1) / 48 * Math.PI * 2; w.beam([(R - r0 * .9) * Math.cos(a0), (R - r0 * .9) * Math.sin(a0), -.004], [(R - r0 * .9) * Math.cos(a1), (R - r0 * .9) * Math.sin(a1), -.004], .0025, STITCH, 3); }
    // red 12 o'clock centre marker on the rim (RS)
    for (let i = -2; i < 2; i++) { const a0 = Math.PI / 2 + i * .035, a1 = a0 + .035; w.beam([R * Math.cos(a0), R * Math.sin(a0), 0], [R * Math.cos(a1), R * Math.sin(a1), 0], r0 * 1.08, ACCENT, 8); }
    // spokes: left and right with button pads, bottom vertical
    for (const sx of [-1, 1]) {
      w.beam([sx * .03, -.03, -.004], [sx * .17, -.03, -.004], .022, '#a8b2b6', 8);             // silver spoke
      w.box(sx * .12, -.035, -.006, .11, .05, .016, '#24333b', '#2e4049');
      for (let k = 0; k < 3; k++) w.box(sx * (.095 + k * .022), -.012, -.018, .016, .012, .006, '#3b4045', '#6d7379');
      w.ellipsoid(sx * .155, -.02, -.017, .012, .012, .006, '#3b4045', 10, 3);
      w.box(sx * .15, .02, .02, .05, .07, .006, ALU);                                           // shift paddles
    }
    w.box(0, -.11, -.004, .04, .13, .022, '#a8b2b6', '#c3cbcf');                               // bottom silver spoke
    w.ellipsoid(0, 0, -.022, .07, .06, .025, '#2a3b44', 20, 6, true);                            // slate hub
    w.box(0, .0, -.047, .05, .004, .003, TRIM);                                                 // hub trim line
        w.ellipsoid(.085, -.1, -.02, .022, .022, .012, '#2b2e32', 14, 4, true);                     // drive-mode dial
    lit.ellipsoid(.085, -.1, -.033, .017, .017, .002, '#c9cfd4', 14, 2);
    w.ellipsoid(-.085, -.1, -.02, .016, .016, .01, '#2b2e32', 12, 3, true);                     // Sport Response button
    lit.ellipsoid(-.085, -.1, -.031, .012, .012, .002, '#bac3c7', 12, 2);
    for (const sx of [-1, 1]) {
      w.ellipsoid(sx * .055, -.075, -.024, .01, .01, .006, '#2b2e32', 10, 3, true);
      lit.ellipsoid(sx * .055, -.075, -.031, .006, .006, .002, sx > 0 ? '#3a8fe0' : '#e8ecef', 8, 2);
      w.beam([sx * .075, -.052, -.02], [sx * .165, -.052, -.02], .003, ALU, 4);                  // silver spoke accent
    }
    w.box(0, -.15, -.018, .01, .07, .004, ALU);

    } else {
      /* v109 cockpitWheel styles in 3D: rim shape, spokes and colours from the car's v109 interior. */
      const st = STY.wheel || 'three', R = st === 'small' ? .155 : st === 'big' ? .185 : R0;
      const flatBottom = ['flat', 'dshape', 'jesko', 'big'].includes(st), yoke = st === 'yoke', square = st === 'square';
      const rim = a => { if (!square) return [R * Math.cos(a), R * Math.sin(a)];
        const c = Math.cos(a), si = Math.sin(a), n = 2 / 3.4; return [R * Math.sign(c) * Math.abs(c) ** n, R * .95 * Math.sign(si) * Math.abs(si) ** n]; };
      rimAt = rim; if (yoke) handMost = .55;                          // a yoke has no top to slide round
      const skip = a => { const d = Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2));   // 0 at the bottom
        if (flatBottom && Math.abs(d) < .46) return true;
        if (yoke) { const t = Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2)); return Math.abs(t) < .95; }
        return false; };
      const woodAt = a => st === 'wood' && Math.sin(a) > .16;
      for (let i = 0; i < 64; i++) {
        const a0 = i / 64 * Math.PI * 2, a1 = (i + 1) / 64 * Math.PI * 2;
        if (skip((a0 + a1) / 2)) continue;
        const [x0, y0] = rim(a0), [x1, y1] = rim(a1);
        w.beam([x0, y0, 0], [x1, y1, 0], r0 * (st === 'small' ? .85 : 1), woodAt((a0 + a1) / 2) ? '#7a4420' : P.wheel, 8);   // beam() takes a radius
        if (!woodAt((a0 + a1) / 2) && Math.sin((a0 + a1) / 2) < 0) w.beam([x0 * .925, y0 * .925, -.008], [x1 * .925, y1 * .925, -.008], .0014, P.stitch, 3);   // stitching (lower half)
      }
      if (flatBottom) { const [xa, ya] = rim(-Math.PI / 2 - .46), [xb, yb] = rim(-Math.PI / 2 + .46); w.beam([xa, ya, 0], [xb, yb, 0], r0, P.wheel, 8); }
      if (yoke) { for (const sx of [-1, 1]) { const [xa, ya] = rim(Math.PI / 2 + sx * .95); w.beam([xa, ya, 0], [sx * R * .35, ya + .01, 0], r0 * .9, P.wheel, 8); } }
      // accent marker at 12 o'clock (v109 draws IN.accent there)
      if (!yoke) for (let i = -2; i < 2; i++) { const a0 = Math.PI / 2 + i * .04, [x0, y0] = rim(a0), [x1, y1] = rim(a0 + .04); w.beam([x0, y0, 0], [x1, y1, 0], r0 * 1.06, st === 'wood' ? '#e8eef0' : P.accent, 8); }
      // spokes (angles from v109, y up): two / four / three
      const spokes = st === 'two' || st === 'jesko' ? [0, Math.PI] : st === 'four' ? [-.12, -.88, -.38, -.62].map(k => k * Math.PI)
        : st === 'wood' || st === 'small' ? [-.12, -.88, -.5].map(k => k * Math.PI) : yoke ? [0, Math.PI, -Math.PI / 2] : [-.08, -.92, -.5].map(k => k * Math.PI);
      for (const a of spokes) {
        const [ex, ey] = rim(a);
        w.beam([Math.cos(a) * .05, Math.sin(a) * .05, -.006], [ex * .92, ey * .92, -.004], st === 'jesko' ? .02 : .011, st === 'wood' ? '#c9d1d5' : P.spoke, 8);
        if (st === 'drilled' || st === 'wood') for (const k of [.43, .61, .78]) w.ellipsoid(Math.cos(a) * R * k, Math.sin(a) * R * k, -.018, .005, .005, .003, '#11191d', 8, 2);
      }
      w.ellipsoid(0, 0, -.022, .06, .052, .024, P.hub, 20, 6, true);                              // hub
      for (let i = 0; i < 24; i++) { const a0 = i / 24 * Math.PI * 2, a1 = (i + 1) / 24 * Math.PI * 2;
        w.beam([Math.cos(a0) * .061, Math.sin(a0) * .053, -.03], [Math.cos(a1) * .061, Math.sin(a1) * .053, -.03], .002, P.trim, 3); }
      if (st !== 'wood' && st !== 'drilled' && !yoke) for (const sx of [-1, 1]) w.box(sx * .126, .0, .022, .025, .042, .006, st === 'big' ? '#ff7a1a' : P.trim);   // paddles
    }
    planarUV(w, 14);
    const e = attach(app, 'GT3 RS wheel', [[w.mesh(device), alcantaraMaterial(device)], ...(lit.positions.length ? [[lit.mesh(device), material(0, false)]] : [])], wheel);
    e.render.layers = [layer.id];
  }
  // Codex: the wheel turns about its tilted steering column. Claude: the column lives in body space (uniform
  // scale), so the wheel never shears in a cockpit fitted to another car.
  const steeringColumn = new pc.Entity('Steering column');
  fixed.addChild(steeringColumn);
  steeringColumn.setLocalPosition(...toBody([.36, wheelY, .29])); 
  steeringColumn.setLocalEulerAngles(-22, 0, 0);
  steeringColumn.addChild(wheel);
  const hands = buildHands(app, steeringColumn, layer, rimAt, { most: handMost, trim: P.trim });
  // Instrument cluster (curved, behind the wheel) and central touchscreen, both live.
  let disp = null, info = null, dispEntity = null, kitTex = null;
  if (!kit) {
  // Instrument cluster (curved, behind the wheel) and central touchscreen, both live.
  disp = canvasTexture(device, 'GT3 RS cluster', 760, 260);
  dispEntity = attach(app, 'Instrument cluster', [[panelMesh(device, .40, .137, false, true), screenMaterial(disp.tex)]], root);
  dispEntity.setLocalPosition(.36, .866, .41); dispEntity.setLocalEulerAngles(-18, 180, 0);   // in the cowl's open edge, facing the driver
  dispEntity.render.layers = [layer.id];
  {
    // 3D gauge pods: each dial sits at the back of a short tube with a chrome bezel (v109 cluster in 3D).
    const pod = new Geometry(), PW = .40, PH = .137;
    for (const [px, py, pr] of CLUSTER_DIALS) {
      const cx = (px / 760 - .5) * PW, cy = (.5 - py / 260) * PH, r = pr / 760 * PW * 1.04, N = 28;
      for (let i = 0; i < N; i++) {
        const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
        const P = (a, rr, z) => [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, z];
        const top = Math.sin((a0 + a1) / 2) > 0, depth = top ? .022 : .012;        // deeper visor over the top
        pod.polygon([P(a0, r, 0), P(a1, r, 0), P(a1, r, depth), P(a0, r, depth)], '#0d171c');      // tube wall (inside)
        pod.polygon([P(a0, r, depth), P(a1, r, depth), P(a1, r * 1.12, depth), P(a0, r * 1.12, depth)], TRIM);   // chrome bezel
        pod.polygon([P(a0, r * 1.12, depth), P(a1, r * 1.12, depth), P(a1, r * 1.12, 0), P(a0, r * 1.12, 0)], '#26363e');
      }
    }
    const pe = attach(app, 'Gauge pods', [[pod.mesh(device), cabinMaterial(.6)]], dispEntity);
    pe.render.layers = [layer.id];
  }
  info = canvasTexture(device, 'GT3 RS touchscreen', 620, 230);
  const infoEntity = attach(app, 'Touchscreen', [[panelMesh(device, .31, .115, false, true), screenMaterial(info.tex)]], root);
  infoEntity.setLocalPosition(-.06, .836, .389); infoEntity.setLocalEulerAngles(0, 180, 0);
  infoEntity.render.layers = [layer.id];
  g.box(-.06, .772, .402, .33, .132, .016, BLACK);                                              // screen bezel
  paintInfotainment(info.ctx, 620, 230); info.tex.upload();
  } else {
    /* v109 screens: the car's own cluster and centre stack, cropped live from its v109 cockpit painting.
     * Each panel keeps the crop's aspect ratio (nothing stretched) and is sized to sit fully inside the
     * binnacle / the dash face (nothing cut off). */
    const texOf = (name, canvas) => { const t = new pc.Texture(device, { name, format: pc.PIXELFORMAT_RGBA8, mipmaps: false,
      minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR }); t.setSource(canvas); return t; };
    kitTex = [];
    if (kit.cluster) {
      const cw = .38, ch = cw * kit.cluster.r[3] / kit.cluster.r[2], tex = texOf('v109 cluster', kit.cluster.c);
      const e = attach(app, 'v109 cluster', [[panelMesh(device, cw, ch, false, true), screenMaterial(tex)]], root);
      e.setLocalPosition(.36, .925 - ch / 2 * Math.cos(18 * Math.PI / 180) - .006, .41); e.setLocalEulerAngles(-18, 180, 0); e.render.layers = [layer.id];
      kitTex.push(tex);
    }
    if (kit.center) {
      const rw = kit.center.r[2], rh = kit.center.r[3], land = rw >= rh;
      const pw = land ? .31 : .25 * rw / rh, ph = land ? .31 * rh / rw : .25;
      const py = Math.max(.62 + ph / 2, Math.min(.836, .90 - ph / 2)), tex = texOf('v109 centre', kit.center.c);
      const e = attach(app, 'v109 centre stack', [[panelMesh(device, pw, ph, false, true), screenMaterial(tex)]], root);
      e.setLocalPosition(-.06, py, .389); e.setLocalEulerAngles(0, 180, 0); e.render.layers = [layer.id];
      g.box(-.06, py - ph / 2 - .008, .402, pw + .02, ph + .016, .016, BLACK);                      // bezel
      kitTex.push(tex);
    }
    if (kit.wheelScreen) {
      const tex = texOf('Jesko SmartCluster', kit.wheelScreen.c);
      const e = attach(app, 'Jesko wheel screen', [[panelMesh(device, .126, .063, false, true), screenMaterial(tex)]], wheel);
      e.setLocalPosition(0, .118, -.034); e.setLocalEulerAngles(0, 180, 0); e.render.layers = [layer.id];
      kitTex.push(tex);
    }
  }

  // ---- RS details: red fabric door-pull straps, silver vent surrounds, backlit switch icons, lit selector.
  m0 = mark();
  for (const s2 of [-1, 1]) {
    const x = s2 * .675;
    g.box(x, .58, .26, .012, .025, .16, ACCENT, IN ? shadeHex(ACCENT, 1.2) : '#5aa6f0');      // pull strap
    g.box(x, .565, .19, .014, .045, .02, '#8a9096');
  }
  outward(m0);
  if (!kit) for (let i = 0; i < 6; i++) lit.box(-.20 + i * .055, .681, .380, .012, .004, .002, ['#ffffff', '#ffb02e', '#ffffff', '#ffffff', '#3ac06a', '#ffffff'][i]);
  if (shifter === 'auto') lit.box(0, .772, .052, .022, .006, .004, '#f2c94c');                 // selector position light
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) lit.box(-.075 + i * .05, .6365, .31 - j * .05, .016, .002, .004, i + j ? '#cfe3ea' : '#ff8a7a');
  lit.ellipsoid(-.02, .975, .632, .002, .028, .001, '#f2c94c', 4, 2);                            // chrono hand

  // ---- Reference-photo details (v110.18).
  m0 = mark();
  for (const s2 of [-1, 1]) {
    const xi = s2 * .683;                                                                         // door card inner face
    g.box(xi, .43, .03, .006, .2, .6, P.insert, P.insert2);                                      // door insert
    g.beam([xi - s2 * .004, .535, .33], [xi - s2 * .004, .535, -.27], .004, STITCH, 3);            // stitched edge
    g.beam([xi - s2 * .004, .325, .33], [xi - s2 * .004, .325, -.27], .004, STITCH, 3);
    // map pocket with a net across it
    g.box(xi - s2 * .025, .21, .12, .05, .006, .44, BLACK); g.box(xi - s2 * .05, .26, .12, .006, .1, .44, '#1a1c1f');
    for (let k = 0; k <= 10; k++) g.beam([xi - s2 * .045, .215, -.10 + k * .044], [xi - s2 * .045, .305, -.10 + k * .044 + .02], .003, '#2a2d31', 3);
    for (let k = 0; k < 3; k++) g.beam([xi - s2 * .046, .23 + k * .03, -.1], [xi - s2 * .046, .23 + k * .03, .34], .003, '#2a2d31', 3);
    g.box(xi - s2 * .046, .31, .12, .006, .012, .46, '#25282c');                                   // pocket lip
    // red interior door release next to the armrest, lit window switches
    g.box(xi - s2 * .01, .74, .30, .014, .03, .06, TRIM, '#d6dcdf');
    for (let k = 0; k < 2; k++) lit.box(s2 * .652, .716, .05 + k * .05, .004, .003, .016, '#e8ecef');
    // brushed sill plate
    g.box(s2 * .64, .232, .08, .07, .008, .82, '#9ca2a8', '#c3c8cd');
    lit.box(s2 * .64, .237, .08, .004, .002, .4, '#d8dde2');
  }
  outward(m0);
  // ambient lighting in the Rennsport blue: under the dash lip and along both door cards
  lit.box(0, kit ? .605 : .742, .392, 1.3, .004, .004, P.glow);
  m0 = mark();
  for (const s2 of [-1, 1]) lit.box(s2 * .682, .6, .05, .003, .004, .62, P.glow);
  outward(m0);
  // console: brushed silver surround around the selector, cupholder, hazard switch
  for (const [x, z, w2, d2] of [[0, -.012, .15, .012], [0, .132, .15, .012], [-.069, .06, .012, .156], [.069, .06, .012, .156]])
    g.box(x, .607, z, w2, .006, d2, '#b9bec3', '#dfe3e6');
  g.ellipsoid(0, .604, -.20, .042, .003, .042, '#0b0c0e', 18, 2);
  for (let i = 0; i < 18; i++) { const a0 = i / 18 * Math.PI * 2, a1 = (i + 1) / 18 * Math.PI * 2;
    g.beam([Math.cos(a0) * .045, .606, -.2 + Math.sin(a0) * .045], [Math.cos(a1) * .045, .606, -.2 + Math.sin(a1) * .045], .004, '#a7adb3', 3); }
  if (!kit) { g.box(-.06, .70, .395, .03, .018, .012, '#2b2e32'); lit.box(-.06, .70, .388, .014, .009, .002, '#ff3b30'); }
  // pedal grips and the RS footrest studs
  for (const [x, w2, h2] of [[.31, .11, .13], [.45, .06, .16]])
    for (let k = -2; k <= 2; k++) g.box(x, .28 + k * h2 / 6, .553, w2 * .82, .009, .004, '#141618');
  for (let k = 0; k < 3; k++) g.ellipsoid(.18, .2 + k * .045, .548, .008, .008, .004, '#1a1c1f', 8, 2);
  // overhead console: map lights and SOS
  m0 = mark();
  if (!openTop) {
    const oz = Math.min(.33, liningFront - .1);
    g.box(0, 1.172, oz, .2, .026, .13, '#202327', '#2a2d31');
    for (const x of [-.06, .06]) { g.box(x, 1.158, oz, .05, .004, .05, '#d9dde1'); }
    lit.box(0, 1.158, oz + .04, .022, .003, .014, '#ff3b30');
  }
  lower(m0);
  // dash-top tweeters and A-pillar grab detail
  for (const s2 of [-1, 1]) {
    g.ellipsoid(s2 * .6, .815, .7, .045, .004, .03, '#1a1c1f', 14, 2);
    for (let k = -2; k <= 2; k++) g.box(s2 * .6 + k * .016, .819, .7, .004, .002, .04, '#33373c');
  }

  const shellMat = cabinMaterial(.35);
  planarUV(cf, 26); planarUV(alc, 18);
  const shape = attach(app, 'Rennsport interior', [[g.mesh(device), shellMat], [cf.mesh(device), shellMat],
    [alc.mesh(device), alcantaraMaterial(device)], [lit.mesh(device), material(0, false)]], root);
  shape.render.layers = [layer.id];

  // ----- Shell inner surfaces: the body meshes again with front faces culled, flat dark trim.
  const inner = new pc.StandardMaterial();
  { const c = new pc.Color().fromString(IN ? shadeHex(P.pillar, .95) : '#16181b'); inner.diffuse.set(c.r, c.g, c.b); inner.emissive.set(c.r * .22, c.g * .22, c.b * .22); } inner.gloss = .45; inner.specular.set(.12, .12, .13);   // soft pillar and roof trim (v110.66)
  inner.cull = pc.CULLFACE_FRONT; inner.useSkybox = false; inner.update();
  const innerShell = new pc.Entity('Shell interior');
  const isGlass = mi => mi.material && mi.material.gloss > .9 && mi.material.specular.r > .7;
  const shellMeshes = options.cockpitShell || body.render.meshInstances.filter(mi => !isGlass(mi)).map(mi => mi.mesh);
  innerShell.addComponent('render', { meshInstances: shellMeshes.map(mesh => new pc.MeshInstance(mesh, inner)), castShadows: false });
  fixed.addChild(innerShell);
  // Body glass goes clear in cockpit view.
  const clearGlass = new pc.StandardMaterial();
  clearGlass.diffuse.set(.1, .14, .16); clearGlass.opacity = .14; clearGlass.blendType = pc.BLEND_NORMAL;
  clearGlass.depthWrite = false; clearGlass.gloss = .95; clearGlass.specular.set(.5, .5, .5); clearGlass.useSkybox = false; clearGlass.update();
  const glassInstances = body.render.meshInstances.filter(mi => mi.material && mi.material.gloss > .9 && mi.material.specular.r > .7);
  const tinted = glassInstances.map(mi => mi.material);

  // ----- Live mirror feeds. Side mirrors: in the housings' glass (outer mirrors, z .488, facing rearward).
  const feeds = [];
  function feed(name, w, h, fov, camPos, camYaw, panelPos, panelSize, panelYaw = 0, shape = null) {
    const texture = new pc.Texture(device, { name, width: w, height: h, format: pc.PIXELFORMAT_RGBA8, mipmaps: false,
      minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
    const target = new pc.RenderTarget({ colorBuffer: texture, depth: true });
    const camera = new pc.Entity(name + ' camera');
    camera.addComponent('camera', { renderTarget: target, priority: -1, fov, nearClip: .1, farClip: 200,
      layers: [skyLayer.id, pc.LAYERID_WORLD], clearColor: new pc.Color(...palette.clear) });
    fixed.addChild(camera);
    camera.setLocalPosition(...camPos);
    camera.setLocalEulerAngles(0, camYaw, 0);              // camera looks along -Z: yaw 0 looks rearward
    const surf = screenMaterial(texture);
    surf.setParameter('gain', .92);
    const panelEntity = attach(app, name + ' glass', [[shape ? shapedPanel(device, panelSize[0], panelSize[1], shape) : panelMesh(device, panelSize[0], panelSize[1], true), surf]], fixed);
    panelEntity.setLocalPosition(...panelPos);
    panelEntity.setLocalEulerAngles(0, 180 + panelYaw, 0);  // faces the driver (-Z)
    panelEntity.render.layers = [layer.id];
    feeds.push({ camera, panelEntity, target, texture });
    return camera;
  }
  // Door mirrors: the live feed fills the real elliptical glass of each exterior housing (the model's
  // glass is an ellipse 0.143 x 0.06 m centred at x ±0.8655, y 0.99, on the housing's rear face at z ~0.4855).
  // The feed sits 0.6 mm proud of the glass, slightly oversized so no glass rim shows.
  const glassSpec = options.mirrorGlass && options.mirrorGlass.length === 2 ? options.mirrorGlass
    : [{ side: 1, center: [.8655, .99, .4855], w: .143, h: .06 }, { side: -1, center: [-.8655, .99, .4855], w: .143, h: .06 }];
  for (const m of glassSpec) {
    const [cx, cy, cz] = m.center, sd = Math.sign(cx);
    // just proud of the glass (which the importer lifts 5 mm rearward), a hair oversized so no glass rim shows
    feed(sd > 0 ? 'Left mirror' : 'Right mirror', 288, 120, 24, [cx + sd * .02, cy, cz - .02], -sd * 14,
      [cx, cy, cz - .0065], [m.w * 1.03, m.h * 1.04], sd * 6, 'ellipse');
  }
  // Interior mirror: a rounded mirror body on a stalk from the roof, the rear feed filling its whole face.
  {
    const MW = .27, MH = .072, pos = [0, 1.115 - drop, fit ? Math.min(.435, wsTop[1] + .05) : .435];
    // The digital camera sits behind the rear wing, which otherwise blocks the upper half of the feed.
    feed('Rear view', 324, 86, 26, toBody([0, 1.12, -2.65]), 0, toBody(pos), [MW * sx, MH * sy], 0, 'rounded');
    const housing = new Geometry(), N = 24;
    // a shallow rounded shell behind the glass (rim 6 mm, depth 3 cm, tapering toward the windscreen)
    const ring = (w, h, z) => { const r = Math.min(h / 2, w * .2), pts = [];
      for (const [cx, cy, a0] of [[w / 2 - r, -h / 2 + r, -Math.PI / 2], [w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, Math.PI / 2], [-w / 2 + r, -h / 2 + r, Math.PI]])
        for (let k = 0; k <= 5; k++) { const a = a0 + k / 5 * Math.PI / 2; pts.push([pos[0] + cx + Math.cos(a) * r, pos[1] + cy + Math.sin(a) * r, z]); }
      return pts; };
    const r0 = ring(MW + .012, MH + .012, pos[2] - .002), r1 = ring(MW + .004, MH + .002, pos[2] + .03);
    for (let i = 0; i < r0.length; i++) { const j = (i + 1) % r0.length; housing.polygon([r0[i], r0[j], r1[j], r1[i]], '#141b20'); housing.polygon([r1[i], r1[j], r0[j], r0[i]], '#141b20'); }
    const rg = ring(MW - .001, MH - .001, pos[2] - .002);                              // front frame around the glass
    for (let i = 0; i < r0.length; i++) { const j = (i + 1) % r0.length; housing.polygon([rg[i], rg[j], r0[j], r0[i]], '#1b2328'); housing.polygon([r0[i], r0[j], rg[j], rg[i]], '#1b2328'); }
    housing.polygon(r1, '#141b20'); housing.polygon(r1.slice().reverse(), '#141b20');
    housing.beam([0, 1.19 - drop, pos[2] - .025], [0, 1.13 - drop, pos[2] + .025], .012, '#141b20', 6);                 // stalk to the roof
    const he = attach(app, 'Rear-view mirror housing', [[housing.mesh(device), cabinMaterial(.5)]], root);
    he.render.layers = [layer.id];
  }

  root.enabled = false; fixed.enabled = false;
  let lastPaint = 0, rpm = 900, gear = 1, frame = 0, tyreHeat = [72, 72, 72, 72], lapTime = 0, lapClock = 0, odometer = 0;
  // per-cockpit eye tweaks [down/up, forward] (cabin units): low-roofed cars (Revuelto, the Batmobile's slot canopy)
  // sit the driver's eye a little lower and closer to the windscreen so more road shows under the roof at 76 degrees
  // [down/up, forward, inboard]; the Batmobile's driver also sits 9 cm inboard, clear of its thick driver-side pillar
  const EYE = { divo: [-.05, .06, 0], revuelto: [-.05, .14, 0], batmobile: [-.07, .08, .09], gt40: [-.06, .10, 0] }, ey = EYE[who] || [0, 0, 0];
  const eye = new pc.Vec3(...toBody([.36 - ey[2], 1.075 + ey[0], -.30 + ey[1]]));
  return {
    root, layer, eye,
    /* v110.80: what removing the car's entities does not free (its shapes go with them) */
    destroy() {
      for (const f of feeds) { f.camera.camera.enabled = false; f.camera.camera.renderTarget = null; f.target.destroy(); f.texture.destroy(); }
      for (const tex of [disp?.tex, info?.tex, ...(kitTex || [])]) tex?.destroy();
      if (app.scene.layers.layerList.includes(layer)) app.scene.layers.remove(layer);
    },
    triangles: g.indices.length / 3 + 600,
    setView(cockpit) {
      root.enabled = cockpit; fixed.enabled = cockpit;
      if (options.cockpitOuter) {
        // Swap the full exterior for the window-cut, single-sided shell while inside.
        body.render.enabled = !cockpit;
        options.cockpitOuter.enabled = cockpit;
      } else glassInstances.forEach((mi, i) => { mi.material = cockpit ? clearGlass : tinted[i]; });
    },
    update(state) {
      // Mirrors refresh on alternate frames (each re-renders the world and its shadow cascades).
      frame++;
      feeds.forEach(f => { f.camera.camera.enabled = frame % 2 === 0; });
      // The steering wheel turns with the road wheels' actual angle at a fixed 10:1 ratio (0.42 rad = 240 deg).
      const turn = Number.isFinite(state.wheelTurn) ? state.wheelTurn : (state.steering || 0) * .2;
      wheel.setLocalEulerAngles(0, 0, turn * 10 * 180 / Math.PI); hands.update(turn * 10);
      // Display: a plausible gear/rpm from road speed (the driving model can feed real values later).
      const v = state.speed * 3.6, ratios = [0, 18, 34, 52, 72, 95, 125, 400];
      gear = 1; while (gear < 7 && v > ratios[gear] * 1.05) gear++;
      rpm = Math.max(1200, Math.min(9200, 3200 + (v - ratios[gear - 1]) / Math.max(1, ratios[gear] - ratios[gear - 1]) * 5800));
      if (Number.isFinite(state.gear)) { gear = state.gear; rpm = state.rpm; }        // the physics' gearbox
      // tyre temperatures: warm with speed, hot after slides, cool slowly
      tyreHeat = tyreHeat.map((t, i) => t + ((72 + v * .05 + (state.sliding || 0) * (i > 1 ? 18 : 8)) - t) * Math.min(1, .016 * (state.sliding ? 2 : .4)));
      const now = performance.now();
      if (now - lastPaint > 90) {
        lastPaint = now;
        const dtp = (now - (lapClock || now)) / 1000; lapTime += dtp; lapClock = now;
        odometer += Math.abs(state.speed) * dtp / 1000;                                   // km, for the range readout
        if (kit) { kit.paint(state, Math.min(.2, dtp)); kitTex.forEach(t => t.upload()); }      // v109 painters, live
        else {
          paintDisplay(disp.ctx, 760, 260, { rpm, gear, kmh: Math.round(Math.abs(v)), lap: lapTime, tyres: tyreHeat.map(Math.round), dist: odometer });
          disp.tex.upload();
          paintInfotainment(info.ctx, 620, 230, { gear, kmh: Math.round(Math.abs(v)) }); info.tex.upload();
        }
      }
    }
  };
}
