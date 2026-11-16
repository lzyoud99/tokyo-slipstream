import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach, material } from './playcanvas-world.mjs';
import { palette } from './playcanvas-atmosphere.mjs';

/* Interior surfaces: lit by the sun through the glass plus a soft fill (window bounce light), so dark
 * carbon and alcantara still read. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cabinCache = new Map();
function cabinMaterial(gloss) {
  if (cabinCache.has(gloss)) return cabinCache.get(gloss);
  const m = new pc.StandardMaterial();
  m.diffuseVertexColor = true; m.useSkybox = false; m.gloss = Math.max(gloss, .78); m.specular.set(.55, .56, .58);   // gloss black: sharp highlights
  m.emissiveVertexColor = true; m.emissive.set(.07, .075, .08);   // low fill so blacks stay deep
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
  c.strokeStyle = '#506167'; c.lineWidth = 3; c.stroke();
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * .76 + i / 20 * Math.PI * 1.48, o = r * .87, n = r * (i % 5 === 0 ? .68 : .78);
    c.strokeStyle = i > 17 ? '#ba6359' : '#a3b3ad'; c.lineWidth = i % 5 === 0 ? 3 : 1.5;
    c.beginPath(); c.moveTo(Math.cos(a) * n, Math.sin(a) * n); c.lineTo(Math.cos(a) * o, Math.sin(a) * o); c.stroke();
  }
  const a = Math.PI * .76 + Math.max(0, Math.min(1, value / max)) * Math.PI * 1.48;
  c.strokeStyle = '#ee765b'; c.lineWidth = major ? 4.5 : 3.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-Math.cos(a) * r * .12, -Math.sin(a) * r * .12); c.lineTo(Math.cos(a) * r * .7, Math.sin(a) * r * .7); c.stroke();
  c.fillStyle = '#26343b'; c.beginPath(); c.arc(0, 0, r * .09, 0, TAU); c.fill();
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
  m.emissive.set(.1, .1, .11); m.emissiveVertexColor = true; m.update();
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
  m.emissive.set(.07, .075, .08); m.emissiveVertexColor = true; m.update();
  return alcMat = m;
}

export function buildCabin(app, body, skyLayer, options = {}) {
  const device = app.graphicsDevice;
  const layer = new pc.Layer({ name: 'Rennsport interior' });
  app.scene.layers.insertOpaque(layer, app.scene.layers.layerList.length);
  const root = new pc.Entity('Rennsport cockpit');
  body.addChild(root);
  /* Fit to the car: the cabin is modelled for the Rennsport (half width 1.08 m, dash line / windscreen base at
   * y 0.969, z 0.752). Other cars scale it across and up to their own width and dash height and slide it to
   * their windscreen. Live feeds, their cameras and the body's inner shell are in body space (unscaled). */
  const fit = options.fit, sx = fit ? clamp(fit.halfW / 1.08, .8, 1.3) : 1, sy = fit ? clamp(fit.wsY / .9693, .85, 1.9) : 1;
  const dz = fit ? clamp(fit.wsZ - .7525, -1.2, 1.2) : 0;
  root.setLocalScale(sx, sy, 1); root.setLocalPosition(0, 0, dz);
  const toBody = ([x, y, z]) => [x * sx, y * sy, z + dz];
  const fixed = new pc.Entity('Cockpit (body space)');
  body.addChild(fixed);
  const g = new Geometry(), cf = new Geometry(), alc = new Geometry(), lit = new Geometry();   // misc / carbon / alcantara / self-lit
  const D = 1; // driver side (+X)

  /* ---------------- Road 911 GT3 RS interior (reference photo): dark alcantara and carbon, red stitching. */
  const ALC = '#141618', ALC2 = '#1c1f22', CF = '#0f1113', CFL = '#24272b', STITCH = '#348fe9', ALU = '#a8b2b6', BLACK = '#0d161b', TRIM = '#bac3c7', ACCENT = '#348fe9';
  // Dash: long soft alcantara top from door to door, front face toward the cabin.
  alc.loft([.40, .50, .64, .82], [[.76, .74, .46, .80], [.76, .74, .46, .88], [.75, .72, .48, .905], [.72, .68, .52, .87]], ALC, ALC2);
  for (const z of [.405, .41]) g.beam([-.74, .795, z], [.74, .795, z], .006, STITCH, 3);       // stitched seam along the dash
  // Instrument hood over the cluster in front of the driver (curved cowl).
  for (let i = 0; i < 10; i++) {
    const a0 = Math.PI * (i / 10), a1 = Math.PI * ((i + 1) / 10), R = .23;
    const p = (an, z) => [.36 + Math.cos(an) * R, .84 + Math.sin(an) * .085, z];
    alc.polygon([p(a0, .47), p(a1, .47), p(a1, .64), p(a0, .64)], ALC);
    alc.polygon([p(a0, .64), p(a1, .64), p(a1, .47), p(a0, .47)], ALC);
  }
  g.box(.36, .79, .44, .47, .02, .09, BLACK);                                                  // hood shelf
  // Carbon trim strip across the passenger side of the dash, with the switch row beneath it.
  cf.box(-.30, .71, .392, .82, .025, .02, CFL, '#4a4f55');
  for (let i = 0; i < 6; i++) g.box(-.20 + i * .055, .672, .392, .04, .022, .02, '#2e3236', '#5b6168');
  // Air vents: driver's outer vent and a pair under the screen, with horizontal slats.
  const vent = (x, y, z, w, h) => { g.box(x, y, z + .005, w, h, .02, BLACK); for (let k = 1; k < 5; k++) g.box(x, y + h * k / 5, z - .004, w * .94, .006, .012, '#7f8d94'); };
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
  alc.loft([.02, .10], [[.05, .028, .605, .68], [.05, .028, .605, .68]], ALC, ALC);              // boot
  g.beam([0, .66, .06], [0, .74, .05], .012, BLACK, 8);
  g.ellipsoid(0, .765, .05, .032, .04, .036, '#2b2e32', 12, 6, true);                         // selector knob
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
  g.box(0, .20, -.05, 1.46, .03, 2.0, '#1d1f22');
  g.box(.36, .225, .30, .5, .01, .5, '#26292c'); g.box(-.36, .225, .30, .5, .01, .5, '#26292c');
  cf.box(0, .21, -1.05, 1.3, .55, .04, CF);
  // Steering column shroud.
  g.beam([.36, .72, .55], [.36, .76, .36], .045, BLACK, 10);
  // Doors: alcantara cards with red stitch lines, carbon pull handle, armrest, window switches, speaker.
  for (const s2 of [-1, 1]) {
    const x = s2 * .71;
    alc.box(x, .36, .10, .05, .64, 1.0, ALC, ALC2);
    alc.box(x - s2 * .03, .66, -.02, .06, .05, .44, ALC2);                                      // armrest
    g.beam([x - s2 * .03, .815, .34], [x - s2 * .03, .815, -.34], .006, STITCH, 3);
    g.beam([x - s2 * .03, .74, .34], [x - s2 * .03, .60, -.30], .006, STITCH, 3);
    // carbon pull handle: a curved loop
    const hp = []; for (let k = 0; k <= 6; k++) { const t = k / 6; hp.push([x - s2 * (.035 + Math.sin(t * Math.PI) * .03), .70 + t * .12, .18 - t * .05]); }
    for (let k = 1; k < hp.length; k++) cf.beam(hp[k - 1], hp[k], .012, CFL, 6);
    for (let k = 0; k < 2; k++) g.box(x - s2 * .03, .71, .05 + k * .05, .012, .012, .03, '#3a3f45');
    g.box(x - s2 * .026, .44, .40, .02, .16, .16, '#1a1c1f');                                  // speaker grille
  }
  // Sport bucket seats (driver and passenger): shell, bolsters, alcantara centre with red stitching, belts.
  for (const sx of [.36, -.36]) {
    g.loft([-.70, -.58, -.46], [[.24, .21, .24, .42], [.26, .23, .26, 1.04], [.24, .2, .32, 1.08]], '#0e1012', '#16191c',
      (x, y, z) => [x + sx, y, z - (y - .3) * .18]);
    alc.box(sx, .26, -.30, .48, .14, .54, '#17191c', ALC);
    alc.box(sx, .336, -.30, .16, .006, .46, '#1f4a66', '#2a5f80');                                 // blue centre insert
    g.box(sx, .78, -.585, .17, .44, .01, '#1f4a66', '#2a5f80');                                  // blue backrest insert
    for (const b2 of [-1, 1]) alc.box(sx + b2 * .2, .38, -.30, .07, .1, .5, '#1f2225', ALC2);   // cushion bolsters
    g.beam([sx - .09, .41, -.06], [sx - .09, .41, -.54], .006, STITCH, 3); g.beam([sx + .09, .41, -.06], [sx + .09, .41, -.54], .006, STITCH, 3);
    const bx = sx + (sx > 0 ? .22 : -.22);
    g.beam([bx, 1.0, -.66], [sx - Math.sign(sx) * .12, .45, -.22], .018, ACCENT, 4);        // 3-point belts in the Rennsport blue
    g.box(sx - Math.sign(sx) * .12, .43, -.24, .05, .03, .03, '#b9bec3');                           // buckle
  }
  // Roof lining, A-pillar trim, sun visors.
  alc.box(0, 1.185, -.28, 1.18, .012, 1.12, '#55585d');                                         // roof lining
  for (const s2 of [-1, 1]) {
    alc.beam([s2 * .66, .88, .80], [s2 * .58, 1.17, .32], .035, ALC, 6);
    alc.box(s2 * .33, 1.16, .30, .34, .02, .16, ALC2);
  }
  // Rear-view mirror on the windscreen: mount and housing (its glass shows the live rear feed).
  g.beam([0, 1.19, .40], [0, 1.15, .44], .012, BLACK, 6);

  // Steering wheel (round, alcantara rim, three spokes, crest hub, drive-mode dial, paddles).
  const wheel = new pc.Entity('GT3 RS wheel');
  {
    const w = new Geometry(), lit = new Geometry(), R = .175, r0 = .017;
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
    planarUV(w, 14);
    const e = attach(app, 'GT3 RS wheel', [[w.mesh(device), alcantaraMaterial(device)], [lit.mesh(device), material(0, false)]], wheel);
    e.render.layers = [layer.id];
  }
  // Codex: the wheel turns about its tilted steering column. Claude: the column lives in body space (uniform
  // scale), so the wheel never shears in a cockpit fitted to another car.
  const steeringColumn = new pc.Entity('Steering column');
  fixed.addChild(steeringColumn);
  steeringColumn.setLocalPosition(...toBody([.36, .735, .29])); steeringColumn.setLocalScale(sx, sx, sx);
  steeringColumn.setLocalEulerAngles(-22, 0, 0);
  steeringColumn.addChild(wheel);
  // Instrument cluster (curved, behind the wheel) and central touchscreen, both live.
  const disp = canvasTexture(device, 'GT3 RS cluster', 760, 260);
  const dispEntity = attach(app, 'Instrument cluster', [[panelMesh(device, .40, .137, false, true), screenMaterial(disp.tex)]], root);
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
  const info = canvasTexture(device, 'GT3 RS touchscreen', 620, 230);
  const infoEntity = attach(app, 'Touchscreen', [[panelMesh(device, .31, .115, false, true), screenMaterial(info.tex)]], root);
  infoEntity.setLocalPosition(-.06, .836, .389); infoEntity.setLocalEulerAngles(0, 180, 0);
  infoEntity.render.layers = [layer.id];
  g.box(-.06, .772, .402, .33, .132, .016, BLACK);                                              // screen bezel
  paintInfotainment(info.ctx, 620, 230); info.tex.upload();

  // ---- RS details: red fabric door-pull straps, silver vent surrounds, backlit switch icons, lit selector.
  for (const s2 of [-1, 1]) {
    const x = s2 * .675;
    g.box(x, .58, .26, .012, .025, .16, ACCENT, '#5aa6f0');                                   // pull strap
    g.box(x, .565, .19, .014, .045, .02, '#8a9096');
  }
  for (const [vx, vy, vw, vh] of [[.64, .70, .12, .08], [-.14, .62, .12, .05], [.02, .62, .12, .05], [-.64, .70, .12, .08]]) {
    g.box(vx, vy - .006, .388, vw + .014, .006, .012, '#b9bec3'); g.box(vx, vy + vh, .388, vw + .014, .006, .012, '#b9bec3');
  }
  for (let i = 0; i < 6; i++) lit.box(-.20 + i * .055, .681, .380, .012, .004, .002, ['#ffffff', '#ffb02e', '#ffffff', '#ffffff', '#3ac06a', '#ffffff'][i]);
  lit.box(0, .772, .052, .022, .006, .004, '#f2c94c');                                           // selector position light
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) lit.box(-.075 + i * .05, .6365, .31 - j * .05, .016, .002, .004, i + j ? '#cfe3ea' : '#ff8a7a');
  lit.ellipsoid(-.02, .975, .632, .002, .028, .001, '#f2c94c', 4, 2);                            // chrono hand

  // ---- Reference-photo details (v110.18).
  for (const s2 of [-1, 1]) {
    const xi = s2 * .683;                                                                         // door card inner face
    g.box(xi, .43, .03, .006, .2, .6, '#1f4a66', '#2a5f80');                                     // door insert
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
  // ambient lighting in the Rennsport blue: under the dash lip and along both door cards
  lit.box(0, .742, .392, 1.3, .004, .004, '#4da3ff');
  for (const s2 of [-1, 1]) lit.box(s2 * .682, .6, .05, .003, .004, .62, '#4da3ff');
  // console: brushed silver surround around the selector, cupholder, hazard switch
  for (const [x, z, w2, d2] of [[0, -.012, .15, .012], [0, .132, .15, .012], [-.069, .06, .012, .156], [.069, .06, .012, .156]])
    g.box(x, .607, z, w2, .006, d2, '#b9bec3', '#dfe3e6');
  g.ellipsoid(0, .604, -.20, .042, .003, .042, '#0b0c0e', 18, 2);
  for (let i = 0; i < 18; i++) { const a0 = i / 18 * Math.PI * 2, a1 = (i + 1) / 18 * Math.PI * 2;
    g.beam([Math.cos(a0) * .045, .606, -.2 + Math.sin(a0) * .045], [Math.cos(a1) * .045, .606, -.2 + Math.sin(a1) * .045], .004, '#a7adb3', 3); }
  g.box(-.06, .70, .395, .03, .018, .012, '#2b2e32'); lit.box(-.06, .70, .388, .014, .009, .002, '#ff3b30');
  // pedal grips and the RS footrest studs
  for (const [x, w2, h2] of [[.31, .11, .13], [.45, .06, .16]])
    for (let k = -2; k <= 2; k++) g.box(x, .28 + k * h2 / 6, .553, w2 * .82, .009, .004, '#141618');
  for (let k = 0; k < 3; k++) g.ellipsoid(.18, .2 + k * .045, .548, .008, .008, .004, '#1a1c1f', 8, 2);
  // overhead console: map lights and SOS
  g.box(0, 1.172, .33, .2, .026, .13, '#202327', '#2a2d31');
  for (const x of [-.06, .06]) { g.box(x, 1.158, .33, .05, .004, .05, '#d9dde1'); }
  lit.box(0, 1.158, .37, .022, .003, .014, '#ff3b30');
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
  inner.diffuse.set(.035, .037, .04); inner.emissive.set(.025, .027, .03); inner.gloss = .82; inner.specular.set(.5, .52, .55);   // gloss-black shell trim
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
    feeds.push({ camera, panelEntity });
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
    const MW = .27, MH = .072, pos = [0, 1.115, .435];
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
    housing.beam([0, 1.19, .41], [0, 1.13, .46], .012, '#141b20', 6);                 // stalk to the roof
    const he = attach(app, 'Rear-view mirror housing', [[housing.mesh(device), cabinMaterial(.5)]], root);
    he.render.layers = [layer.id];
  }

  root.enabled = false; fixed.enabled = false;
  let lastPaint = 0, rpm = 900, gear = 1, frame = 0, tyreHeat = [72, 72, 72, 72], lapTime = 0, lapClock = 0, odometer = 0;
  const eye = new pc.Vec3(...toBody([.36, 1.075, -.30]));
  return {
    root, layer, eye,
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
      wheel.setLocalEulerAngles(0, 0, turn * 10 * 180 / Math.PI);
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
        paintDisplay(disp.ctx, 760, 260, { rpm, gear, kmh: Math.round(Math.abs(v)), lap: lapTime, tyres: tyreHeat.map(Math.round), dist: odometer });
        disp.tex.upload();
        paintInfotainment(info.ctx, 620, 230, { gear, kmh: Math.round(Math.abs(v)) }); info.tex.upload();
      }
    }
  };
}
