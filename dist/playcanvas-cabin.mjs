import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach, material } from './playcanvas-world.mjs';
import { palette } from './playcanvas-atmosphere.mjs';

/* Interior surfaces: lit by the sun through the glass plus a soft fill (window bounce light), so dark
 * carbon and alcantara still read. */
const cabinCache = new Map();
function cabinMaterial(gloss) {
  if (cabinCache.has(gloss)) return cabinCache.get(gloss);
  const m = new pc.StandardMaterial();
  m.diffuseVertexColor = true; m.useSkybox = false; m.gloss = gloss; m.specular.set(.22, .22, .22);
  m.emissiveVertexColor = true; m.emissive.set(.3, .32, .35);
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

function canvasTexture(device, name, w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const tex = new pc.Texture(device, { name, format: pc.PIXELFORMAT_RGBA8, mipmaps: false, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR });
  tex.setSource(canvas);
  return { canvas, ctx: canvas.getContext('2d'), tex };
}

/* Dash display (reference layout): data grids left and right, a framed gear box in the centre, shift
 * lights across the top. Numbers only (no lettering). */
function paintDisplay(c, w, h, s) {
  c.fillStyle = '#06090c'; c.fillRect(0, 0, w, h);
  const shift = Math.max(0, Math.min(1, (s.rpm - 4500) / 4500));
  for (let i = 0; i < 18; i++) {
    const on = i / 18 < shift; c.fillStyle = on ? (i < 7 ? '#3ed16a' : i < 13 ? '#ffd23a' : '#ff3a3a') : '#161c22';
    c.fillRect(30 + i * 30, 8, 24, 12);
  }
  c.strokeStyle = '#d7dde2'; c.lineWidth = 3; c.strokeRect(240, 34, 120, 130);
  c.fillStyle = '#f5f7f8'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = 'bold 118px system-ui, sans-serif'; c.fillText(s.gear === 0 ? 'N' : s.gear < 0 ? 'R' : String(s.gear), 300, 102);
  c.font = 'bold 34px system-ui, sans-serif'; c.fillText(String(s.kmh), 300, 196);
  // left and right grids of boxed values
  c.font = 'bold 22px system-ui, sans-serif';
  const vals = [s.kmh, Math.round(s.rpm / 100) * 100, s.tyres[0], s.tyres[1], s.tyres[2], s.tyres[3]];
  for (let r = 0; r < 4; r++) for (const [x0, i0] of [[12, 0], [372, 3]]) {
    for (let k = 0; k < 2; k++) {
      const x = x0 + k * 108, y = 34 + r * 52;
      c.strokeStyle = r === 3 && k === 0 ? '#e9c23a' : '#4a5660'; c.lineWidth = 2; c.strokeRect(x, y, 100, 44);
      c.fillStyle = '#e8edf0'; c.fillText(String(vals[(i0 + r + k) % vals.length]), x + 50, y + 23);
    }
  }
  const d = s.delta; c.fillStyle = '#161c22'; c.fillRect(240, 220, 120, 12);
  c.fillStyle = d < 0 ? '#3ed16a' : '#ff4a4a'; c.fillRect(d < 0 ? 300 + d * 60 : 300, 220, Math.abs(d) * 60, 12);
}

export function buildCabin(app, body, skyLayer, options = {}) {
  const device = app.graphicsDevice;
  const layer = new pc.Layer({ name: 'Rennsport interior' });
  app.scene.layers.insertOpaque(layer, app.scene.layers.layerList.length);
  const root = new pc.Entity('Rennsport cockpit');
  body.addChild(root);
  const g = new Geometry();
  const D = 1; // driver side (+X)

  // ----- Dash: carbon slab under the windscreen base (screen base z .87, y .86) with a hooded binnacle.
  g.loft([.40, .52, .66, .80], [[.74, .72, .40, .80], [.74, .72, .42, .86], [.73, .70, .44, .87], [.70, .66, .46, .84]], CARBON, '#3b3f44'); // felt-covered top
  g.box(0, .58, .52, .40, .30, .08, CARBON);                   // centre stack backing
  // Footwell bulkhead and floor tub.
  g.box(0, .20, -.05, 1.46, .05, 2.0, CARBON);
  g.box(0, .25, .78, 1.40, .52, .05, CARBON);
  // Transmission tunnel.
  g.loft([-.95, .40], [[.14, .10, .24, .42], [.14, .10, .24, .48]], CARBON2, CARBON);
  // ----- Centre console (reference): a near-vertical carbon tower right of the wheel with a 4 x 6 grid of
  // backlit keys (blue, green and red borders), then rotaries (blue, red, green) and red push buttons.
  {
    const p = new Geometry(), lit = new Geometry();
    p.box(0, -.15, -.01, .16, .34, .024, '#141719', '#1e2226');
    const border = ['#3a7dff', '#3ed16a', '#ff4a3a', '#3a7dff'];
    for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) {
      const x = -.054 + c * .036, y = .0 - r * .03, col = border[(r + c) % 4];
      lit.box(x, y - .011, .004, .03, .022, .006, col);
      p.box(x, y - .009, .0075, .024, .016, .003, '#1d2834');
      lit.box(x, y - .004, .009, .012, .003, .001, '#cfe2f5');
    }
    for (const [x, y, c] of [[-.05, -.21, '#3a7dff'], [0, -.205, '#ff6a2a'], [.05, -.21, '#3a7dff'], [-.05, -.265, '#ff3a5a'], [.05, -.265, '#5fd06a']]) {
      lit.ellipsoid(x, y, .006, .016, .016, .006, c, 12, 3); p.ellipsoid(x, y, .012, .011, .011, .008, '#15181b', 10, 3);
    }
    const e = attach(app, 'Centre console', [[p.mesh(device), cabinMaterial(.45)], [lit.mesh(device), material(0, false)]], root);
    e.setLocalPosition(.10, .70, .44); e.setLocalEulerAngles(-16, 18, 0);   // top at dash height, faces the driver
    e.render.layers = [layer.id];
    g.box(.10, .30, .46, .17, .28, .14, CARBON2);                       // console base
  }
  // ----- Rear-view monitor: 16:9 screen on top of the dash, centre (reference photo 3).
  // ----- Steering column, race wheel (rectangular, flat top and bottom) with grips, keys, rotaries, paddles.
  g.beam([.36, .80, .56], [.36, .85, .28], .028, '#30363c', 8);
  const wheel = new pc.Entity('Race wheel');
  {
    // 992 GT3 R wheel (reference photos): carbon yoke, D-shaped grips with an open top, three large
    // rotary rings (red, green, blue) in a triangle, two columns of coloured round keys at the sides.
    const w = new Geometry(), lit = new Geometry();   // lit: backlit keys and rotary rings (unlit material)
    // Centre plate with chamfered corners (octagonal outline, extruded), carbon.
    {
      const o = [[-.12, -.05], [-.095, -.075], [.095, -.075], [.12, -.05], [.12, .035], [.10, .055], [-.10, .055], [-.12, .035]];
      const f = o.map(([x, y]) => [x, y, .016]), b = o.map(([x, y]) => [x, y, -.016]);
      w.polygon(f, CARBON2); w.polygon([...b].reverse(), CARBON);
      for (let i = 0; i < o.length; i++) { const j = (i + 1) % o.length; w.polygon([b[i], b[j], f[j], f[i]], CARBON); }
    }
    w.loft([-.012, .012], [[.07, .06, -.115, -.07], [.07, .06, -.11, -.07]], CARBON2, CARBON);   // lower chin
    for (const s2 of [-1, 1]) {
      // D-shaped grip: outer bow from the plate's top corner around to its lower corner.
      const pts = [];
      for (let i = 0; i <= 8; i++) { const t = -1.25 + i / 8 * 2.5; pts.push([s2 * (.118 + Math.cos(t) * .052), Math.sin(t) * .095 - .01, 0]); }
      for (let i = 1; i < pts.length; i++) w.beam(pts[i - 1], pts[i], .018, ALCANTARA, 12);
      for (const q of pts.slice(1, -1)) w.ellipsoid(q[0], q[1], q[2], .018, .018, .018, ALCANTARA, 10, 5, true);   // smooth joints
      w.box(s2 * .115, .0, -.03, .045, .07, .004, '#2c3137');              // shift paddles (carbon, behind the grips)
      // side key columns: round buttons, coloured as in the photos
      const cols = s2 < 0 ? ['#3aa0ff', '#5fd06a', '#ff4a3a', '#ff8a2a', '#b36ae0'] : ['#3aa0ff', '#5fd06a', '#ff4a3a', '#ff4a3a', '#b36ae0'];
      cols.forEach((c, i) => lit.ellipsoid(s2 * .095, .04 - i * .022, .018, .0085, .0085, .004, c, 10, 3));
    }
    // three rotary rings: coloured bezel, dark knob
    for (const [x, y, c] of [[-.042, .018, '#ff3a3a'], [.042, .018, '#3ed16a'], [.03, -.04, '#3a7dff']]) {
      lit.ellipsoid(x, y, .017, .022, .022, .004, c, 16, 3);
      w.ellipsoid(x, y, .021, .015, .015, .007, '#15181b', 12, 3);
    }
    w.ellipsoid(-.03, -.04, .019, .013, .013, .006, '#e8c23a', 10, 3);   // small yellow rotary
    w.box(0, .012, .019, .022, .026, .004, '#b8963c');                  // crest plate (blank, no lettering)
    const e = attach(app, 'Race wheel', [[w.mesh(device), cabinMaterial(.5)], [lit.mesh(device), material(0, false)]], wheel);
    e.render.layers = [layer.id];
  }
  root.addChild(wheel);
  wheel.setLocalPosition(.36, .86, .24);
  // ----- Main display on top of the dash behind the wheel: wide (~2.4:1), live.
  const disp = canvasTexture(device, 'Rennsport display', 600, 250);
  const dispEntity = attach(app, 'Dash display', [[panelMesh(device, .25, .104, false, true), screenMaterial(disp.tex)]], root);
  dispEntity.setLocalPosition(.36, 1.01, .56); dispEntity.setLocalEulerAngles(-8, 180, 0);
  dispEntity.render.layers = [layer.id];
  g.box(.36, .945, .588, .27, .13, .02, CARBON);                        // bezel (Geometry.box y = bottom)
  g.beam([.20, .86, .50], [.18, .94, .40], .03, '#111417', 8);           // driver air hose
  g.beam([.18, .94, .40], [.10, .95, .30], .03, '#111417', 8);
  // ----- Bucket seat, harness and roll cage.
  g.loft([-.70, -.58, -.46], [[.22, .2, .22, .40], [.24, .21, .24, 1.02], [.22, .19, .30, 1.06]], SEAT, SEAT,
    (x, y, z) => [x + D * .36, y, z - (y - .3) * .18]);
  g.box(.36, .26, -.30, .44, .14, .52, SEAT);
  for (const s of [-1, 1]) g.beam([.36 + s * .08, 1.0, -.62], [.36 + s * .07, .62, -.36], .018, RED, 5);
  g.beam([.36, .42, -.20], [.36, .62, -.36], .016, RED, 5);
  const cage = (a, b) => g.beam(a, b, .021, CAGE, 7);
  for (const s of [-1, 1]) {
    cage([s * .66, .30, -.86], [s * .58, 1.18, -.86]);                 // main hoop legs
    cage([s * .68, .40, .76], [s * .60, 1.17, .30]);                   // A-pillar bars, inside the A-pillars
    cage([s * .60, 1.17, .30], [s * .58, 1.18, -.86]);                 // roof rails
    cage([s * .67, .38, .62], [s * .68, .62, -.66]);                   // door bars
    cage([s * .68, .74, .60], [s * .67, .42, -.66]);
  }
  cage([-.58, 1.18, -.86], [.58, 1.18, -.86]);
  cage([-.62, .40, -.86], [.58, 1.18, -.86]);
  cage([-.62, 1.17, .30], [.62, 1.17, .30]);
  // Door cards: carbon panels with a red pull strap, a padded knee pad and a recessed handle.
  for (const s of [-1, 1]) {
    g.box(s * .71, .40, .18, .05, .60, .92, CARBON2, CARBON);
    g.box(s * .685, .66, .05, .012, .05, .30, RED);                         // pull strap
    g.box(s * .69, .74, .34, .02, .06, .12, '#3a3f45');                   // door release
    g.box(s * .69, .45, .40, .03, .14, .30, ALCANTARA);                    // knee pad
  }
  // Window net in the driver's window opening (black webbing on a frame).
  {
    const x = .70, z0 = -.18, z1 = .32, y0 = .98, y1 = 1.16;
    g.beam([x, y0, z0], [x, y0, z1], .007, '#111315', 4); g.beam([x, y1, z0], [x, y1, z1], .007, '#111315', 4);
    for (let z = z0; z <= z1 + 1e-6; z += .062) g.beam([x, y0, z], [x, y1, z], .003, '#15181b', 3);
    for (let y = y0 + .045; y < y1; y += .045) g.beam([x, y, z0], [x, y, z1], .003, '#15181b', 3);
  }
  // Roof lining and A-pillar trim.
  g.box(0, 1.185, -.28, 1.18, .012, 1.12, '#2b2e33');
  for (const s of [-1, 1]) g.beam([s * .66, .88, .80], [s * .58, 1.17, .32], .03, '#1c1f23', 6);
  // Pedal box: brake and throttle pads, the plate they hang from, and a left footrest.
  g.box(.36, .40, .66, .34, .22, .03, CARBON);
  for (const [x, w, h] of [[.31, .11, .13], [.44, .06, .16]]) {
    g.beam([x, .56, .66], [x, .34, .58], .012, '#8d949a', 5);
    g.box(x, .28, .565, w, h, .02, '#2a2e33', '#9aa0a5');
  }
  g.box(.18, .24, .56, .10, .14, .02, '#2a2e33', '#9aa0a5');             // footrest
  // Seat rails and mounts, lap belts and buckle.
  for (const s of [-1, 1]) {
    g.box(.36 + s * .17, .20, -.32, .03, .05, .58, '#7d848a');
    g.box(.36 + s * .17, .25, -.08, .05, .04, .05, '#5b6167'); g.box(.36 + s * .17, .25, -.56, .05, .04, .05, '#5b6167');
    g.beam([.36 + s * .2, .42, -.48], [.36 + s * .03, .46, -.18], .014, RED, 4);
  }
  g.box(.36, .44, -.19, .07, .05, .03, '#a7adb2');                       // harness buckle
  // Sequential selector on the tunnel (neutral/reverse knob) beside the console.
  g.beam([.12, .46, .14], [.13, .60, .10], .012, '#3a3f45', 6);
  g.ellipsoid(.13, .62, .10, .028, .03, .028, '#c4232f', 10, 5, true);
  // Fire extinguisher on the passenger floor with its bracket.
  g.beam([-.20, .32, -.40], [-.20, .32, .06], .055, '#c4232f', 12);
  g.ellipsoid(-.20, .32, .08, .055, .055, .03, '#a91f2a', 10, 4, true);
  g.beam([-.20, .32, .09], [-.20, .36, .16], .015, '#2a2e33', 5);
  for (const z of [-.30, -.04]) g.box(-.20, .24, z, .14, .04, .03, '#7d848a');
  // Passenger floor plate and the bare tub behind the seats.
  g.box(-.36, .21, -.10, .5, .02, 1.2, '#30353a');
  g.box(0, .21, -1.05, 1.3, .55, .04, CARBON);
  // Rear-view screen unit on the roof at the top of the windscreen.
  g.box(-.02, .9, .575, .175, .105, .02, '#101316');                  // rear-view monitor housing (box y = bottom)
  g.box(-.02, .85, .585, .03, .06, .03, CARBON);

  const shellMat = cabinMaterial(.35);
  const shape = attach(app, 'Rennsport interior', [[g.mesh(device), shellMat]], root);
  shape.render.layers = [layer.id];

  // ----- Shell inner surfaces: the body meshes again with front faces culled, flat dark trim.
  const inner = new pc.StandardMaterial();
  inner.diffuse.set(.11, .115, .125); inner.emissive.set(.05, .052, .056); inner.gloss = .2; inner.specular.set(.03, .03, .03);
  inner.cull = pc.CULLFACE_FRONT; inner.useSkybox = false; inner.update();
  const innerShell = new pc.Entity('Shell interior');
  const isGlass = mi => mi.material && mi.material.gloss > .9 && mi.material.specular.r > .7;
  const shellMeshes = options.cockpitShell || body.render.meshInstances.filter(mi => !isGlass(mi)).map(mi => mi.mesh);
  innerShell.addComponent('render', { meshInstances: shellMeshes.map(mesh => new pc.MeshInstance(mesh, inner)), castShadows: false });
  root.addChild(innerShell);
  // Body glass goes clear in cockpit view.
  const clearGlass = new pc.StandardMaterial();
  clearGlass.diffuse.set(.1, .14, .16); clearGlass.opacity = .14; clearGlass.blendType = pc.BLEND_NORMAL;
  clearGlass.depthWrite = false; clearGlass.gloss = .95; clearGlass.specular.set(.5, .5, .5); clearGlass.useSkybox = false; clearGlass.update();
  const glassInstances = body.render.meshInstances.filter(mi => mi.material && mi.material.gloss > .9 && mi.material.specular.r > .7);
  const tinted = glassInstances.map(mi => mi.material);

  // ----- Live mirror feeds. Side mirrors: in the housings' glass (outer mirrors, z .488, facing rearward).
  const feeds = [];
  function feed(name, w, h, fov, camPos, camYaw, panelPos, panelSize, panelYaw = 0) {
    const texture = new pc.Texture(device, { name, width: w, height: h, format: pc.PIXELFORMAT_RGBA8, mipmaps: false,
      minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
    const target = new pc.RenderTarget({ colorBuffer: texture, depth: true });
    const camera = new pc.Entity(name + ' camera');
    camera.addComponent('camera', { renderTarget: target, priority: -1, fov, nearClip: .1, farClip: 200,
      layers: [skyLayer.id, pc.LAYERID_WORLD], clearColor: new pc.Color(...palette.clear) });
    root.addChild(camera);
    camera.setLocalPosition(...camPos);
    camera.setLocalEulerAngles(0, camYaw, 0);              // camera looks along -Z: yaw 0 looks rearward
    const surf = screenMaterial(texture);
    surf.setParameter('gain', .92);
    const panelEntity = attach(app, name + ' glass', [[panelMesh(device, panelSize[0], panelSize[1], true), surf]], root);
    panelEntity.setLocalPosition(...panelPos);
    panelEntity.setLocalEulerAngles(0, 180 + panelYaw, 0);  // faces the driver (-Z)
    panelEntity.render.layers = [layer.id];
    feeds.push({ camera, panelEntity });
    return camera;
  }
  // Exterior mirrors (glass ~0.143 x 0.06 m at x ±0.794..0.937, y 0.96..1.02).
  feed('Left mirror', 192, 80, 26, [.88, .99, .47], -12, [.8655, .99, .4845], [.143, .06], 6);
  feed('Right mirror', 192, 80, 26, [-.88, .99, .47], 12, [-.8655, .99, .4845], [.143, .06], -6);
  // Rear-view screen (fed by a rear camera above the wing mount), mirrored like a mirror.
  feed('Rear view', 320, 180, 38, [0, 1.16, -2.0], 0, [-.02, .95, .561], [.16, .09]);

  root.enabled = false;
  let lastPaint = 0, rpm = 900, gear = 1, frame = 0, tyreHeat = [72, 72, 72, 72];
  const eye = new pc.Vec3(.36, 1.075, -.30);
  return {
    root, layer, eye,
    triangles: g.indices.length / 3 + 600,
    setView(cockpit) {
      root.enabled = cockpit;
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
      const steer = state.steering || 0;
      wheel.setLocalEulerAngles(-18, 0, -steer * 90);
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
        paintDisplay(disp.ctx, 600, 250, { rpm, gear, kmh: Math.round(v), delta: Math.sin(now * .0003) * .4, tyres: tyreHeat.map(Math.round) });
        disp.tex.upload();
      }
    }
  };
}
