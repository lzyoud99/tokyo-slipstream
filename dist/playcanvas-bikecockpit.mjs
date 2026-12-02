import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach, material } from './playcanvas-world.mjs';
import { ninjaCockpit109 } from './ninja-cockpit109.mjs';

/* Claude: Ninja H2 first-person (the rider's helmet view). Built on the bike's leaning body, so the cockpit, the
 * bike and the camera lean together; the camera itself only rolls part of the lean (drivers apply viewRollShare),
 * which keeps the horizon readable through a corner.
 *   - TFT instrument cluster behind the screen: speed, gear, a sweeping rev bar with shift light, a lean readout;
 *   - top yoke and steering stem; clip-on bars that turn with the steering (about the raked steering axis), grips,
 *     bar-end weights, brake and clutch levers, switchgear, brake fluid reservoir;
 *   - gloved hands on the grips (palm, four fingers curled round the grip, thumb, knuckle guard) with forearms;
 *   - mirror glass on the bike's own mirrors (a sky-and-road gradient: they read as mirrors at a glance).
 * Same interface as the car cabin: { layer, eye, setView, update, lookDrop, viewRollShare }. */
export function bikeCockpit(app, bike) {
  const device = app.graphicsDevice;
  const layer = new pc.Layer({ name: 'Bike helmet view' });
  app.scene.layers.insertOpaque(layer, app.scene.layers.layerList.length);
  const seat = bike.seat || { y: .82, z: -.25 };
  const root = new pc.Entity('Ninja cockpit'); bike.body.addChild(root); root.enabled = false;
  let tris = 0;
  const lit = new Geometry(), gloss = new Geometry();
  // ---- top yoke and stem (fixed), cluster housing
  const head = [0, .935, .44];
  lit.box(0, .925, .44, .2, .028, .1, '#25292c', '#3a3f43');                                   // top yoke
  lit.box(0, .955, .43, .05, .012, .04, '#8d969c');                                             // stem nut
  for (const s of [-1, 1]) lit.beam([s * .085, .87, .46], [s * .085, .97, .43], .024, '#9aa2a8', 8);   // fork tops
  // TFT cluster: tilted towards the rider under the screen
  const cl = { z: .55, y: 1.0, w: .21, h: .115, tilt: 38 * Math.PI / 180 };
  const cs = Math.cos(cl.tilt), sn = Math.sin(cl.tilt);
  const P = (x, v) => [x, cl.y + v * cs, cl.z + v * sn];                                         // v along the tilted face
  lit.polygon([P(-cl.w / 2 - .02, -cl.h / 2 - .02), P(cl.w / 2 + .02, -cl.h / 2 - .02), P(cl.w / 2 + .02, cl.h / 2 + .02), P(-cl.w / 2 - .02, cl.h / 2 + .02)].map(p => [p[0], p[1], p[2] + .004]), '#141618');
  lit.box(0, cl.y - .07, cl.z + .03, cl.w + .05, .06, .07, '#1b1e20');                          // housing below
  tris += 40;
  // ---- the screen texture
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 280;
  const g2 = canvas.getContext('2d');
  const tex = new pc.Texture(device, { format: pc.PIXELFORMAT_RGBA8, mipmaps: false, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR });
  tex.setSource(canvas);
  const screenMat = new pc.StandardMaterial(); screenMat.useLighting = false; screenMat.diffuse.set(0, 0, 0); screenMat.emissiveMap = tex; screenMat.emissive.set(1, 1, 1); screenMat.update();
  const sg = new Geometry(), nrm = [0, sn, -cs];
  sg.polygon([P(-cl.w / 2, -cl.h / 2), P(cl.w / 2, -cl.h / 2), P(cl.w / 2, cl.h / 2), P(-cl.w / 2, cl.h / 2)], '#ffffff', [nrm, nrm, nrm, nrm]);
  const screen = attach(app, 'Ninja TFT', [[sg.mesh(device, [1, 1, 0, 1, 0, 0, 1, 0]), screenMat]], root);
  // ---- steering: bars, grips, levers, switchgear and hands turn about the raked steering axis
  const steerAxis = new pc.Entity('Ninja steering axis'); root.addChild(steerAxis);
  steerAxis.setLocalPosition(...head); steerAxis.setLocalEulerAngles(-24, 0, 0);               // 24 degrees of rake
  const bars = new pc.Entity('Ninja bars'); steerAxis.addChild(bars);
  const B = new Geometry(), Gl = new Geometry();
  // local frame of the bars: origin at the steering head (in the raked frame); grips slightly below and behind
  for (const s of [-1, 1]) {
    const inner = [s * .1, -.035, -.03], outer = [s * .31, -.06, -.07];
    B.beam(inner, outer, .0115, '#2a2d30', 8);                                                   // clip-on tube
    B.beam([s * .085, -.02, -.02], [s * .11, -.035, -.03], .02, '#30353a', 8);                  // clamp
    B.beam([s * .19, -.047, -.05], [s * .3, -.06, -.07], .017, '#161616', 10);                  // grip
    B.beam([s * .3, -.06, -.07], [s * .325, -.062, -.074], .02, '#9aa2a8', 10);                 // bar-end weight
    // lever: pivot at the perch, blade forward of the grip
    B.box(s * .17, -.05, -.02, .03, .03, .035, '#3a3f43', '#3a3f43');
    B.beam([s * .17, -.045, .0], [s * .29, -.055, .02], .007, s > 0 ? '#c9ced2' : '#a7adb2', 6);
    // switchgear cube with buttons
    B.box(s * .165, -.06, -.06, .05, .045, .05, '#1c1f22', '#24282b');
    for (const k of [0, 1]) B.box(s * .165 + s * .016, -.045 + k * .016, -.09, .012, .01, .006, k ? '#c8202f' : '#e8e8e8', k ? '#c8202f' : '#e8e8e8');
    tris += 120;
    // ---- glove: palm over the grip, four fingers curled round its front, thumb under, knuckle guard
    const gx = s * .245, gy = -.052, gz = -.06;
    Gl.box(gx, gy - .005, gz - .01, .095, .045, .05, '#202326', '#2c3034');                    // palm and back of the hand
    for (let f = 0; f < 4; f++) { const fx = gx - s * .033 + s * f * .022;
      Gl.beam([fx, gy + .018, gz + .012], [fx, gy + .006, gz + .036], .009, '#1b1e21', 6);       // proximal
      Gl.beam([fx, gy + .006, gz + .036], [fx, gy - .022, gz + .03], .008, '#1b1e21', 6); }      // curled round
    Gl.beam([gx + s * .03, gy - .01, gz - .02], [gx + s * .045, gy - .03, gz + .02], .01, '#1b1e21', 6);   // thumb
    Gl.box(gx, gy + .021, gz + .004, .08, .012, .03, '#5f666c', '#7a8288');                   // knuckle armour
    Gl.box(gx - s * .01, gy + .002, gz - .05, .07, .06, .04, '#2a2e32', '#3a4044');            // cuff
    Gl.beam([gx - s * .015, gy + .005, gz - .07], [s * .235, gy + .045, gz - .22], .036, '#2b3035', 8);   // forearm (jacket sleeve)
    tris += 150;
  }
  attach(app, 'Ninja bars mesh', [[B.mesh(device), material(.35)]], bars);
  attach(app, 'Ninja gloves', [[Gl.mesh(device), material(.15)]], bars);
  // reservoir (fixed to the right clip-on, turns with it)
  const res = new Geometry(); res.box(.13, .0, -.015, .045, .03, .03, '#3a3f43', '#c9ced2'); attach(app, 'Ninja reservoir', [[res.mesh(device), material(.4)]], bars);
  // ---- mirror glass on the bike's own mirror heads (found in the model: small parts out at the screen's sides)
  const mirrors = [];
  for (const p of bike.model?.parts || []) {
    const xs = p.v.map(v => v[0]), ys = p.v.map(v => v[1]), zs = p.v.map(v => v[2]), cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    if (Math.abs(cx) > .15 && Math.abs(cx) < .3 && Math.min(...ys) > .88 && Math.max(...ys) < 1.02 && Math.max(...zs) - Math.min(...zs) < .12) mirrors.push([cx, (Math.min(...ys) + Math.max(...ys)) / 2, Math.min(...zs)]);
  }
  const mc = document.createElement('canvas'); mc.width = 64; mc.height = 32; const mg = mc.getContext('2d');
  const grd = mg.createLinearGradient(0, 0, 0, 32); grd.addColorStop(0, '#bcd6ea'); grd.addColorStop(.55, '#8fa9bc'); grd.addColorStop(.6, '#4a4f55'); grd.addColorStop(1, '#2d3135'); mg.fillStyle = grd; mg.fillRect(0, 0, 64, 32);
  const mt = new pc.Texture(device, { format: pc.PIXELFORMAT_RGBA8, mipmaps: false }); mt.setSource(mc);
  const mm = new pc.StandardMaterial(); mm.useLighting = false; mm.diffuse.set(0, 0, 0); mm.emissiveMap = mt; mm.emissive.set(.85, .85, .85); mm.update();
  const used = [];
  for (const m of mirrors) { if (used.some(u => Math.sign(u[0]) === Math.sign(m[0]))) continue; used.push(m);
    const mgeo = new Geometry(), w = .085, h = .045, z = m[2] - .004, n2 = [0, 0, -1];
    mgeo.polygon([[m[0] + w / 2, m[1] - h / 2, z], [m[0] - w / 2, m[1] - h / 2, z], [m[0] - w / 2, m[1] + h / 2, z], [m[0] + w / 2, m[1] + h / 2, z]], '#ffffff', [n2, n2, n2, n2]);
    attach(app, 'Ninja mirror glass', [[mgeo.mesh(device, [1, 1, 0, 1, 0, 0, 1, 0]), mm]], root); }
  attach(app, 'Ninja cockpit', [[lit.mesh(device), material(.25)], ...(gloss.indices.length ? [[gloss.mesh(device), material(.6)]] : [])], root);
  // ---- eye: tucked in behind the screen, high enough to see the road over it and low enough for the cluster
  const eye = new pc.Vec3(...(bike.eyeAt || [0, seat.y + .5, seat.z + .19]));
  // ---- the dash display
  let last = 0;
  const draw = st => {
    const W = canvas.width, H = canvas.height, kmh = Math.abs(st.speed || 0) * 3.6, rpm = st.rpm || 1200, gear = st.gear;
    g2.fillStyle = '#050607'; g2.fillRect(0, 0, W, H);
    // rev bar: 0-14,000 rpm sweeping left to right, white then amber then red; shift light at 13,000
    const frac = Math.min(1, rpm / 14000);
    for (let i = 0; i < 40; i++) { const f = i / 40, on = f < frac, x = 24 + i * 11.6, hgt = 14 + f * 26;
      g2.fillStyle = on ? (f > .86 ? '#ff3b30' : f > .7 ? '#ffb020' : '#e8f4ff') : '#1d2226'; g2.fillRect(x, 64 - hgt, 9, hgt); }
    g2.fillStyle = rpm > 13000 ? '#ff3b30' : '#1d2226'; g2.beginPath(); g2.arc(W - 30, 26, 14, 0, Math.PI * 2); g2.fill();
    g2.fillStyle = '#8fa0ab'; g2.font = '600 18px system-ui, sans-serif'; g2.textAlign = 'left';
    for (let k = 0; k <= 14; k += 2) g2.fillText(String(k), 24 + k / 14 * 452 - 4, 86);
    // speed, gear, lean
    g2.fillStyle = '#ffffff'; g2.font = '800 112px system-ui, sans-serif'; g2.textAlign = 'right'; g2.fillText(String(Math.round(kmh)), 330, 210);
    g2.fillStyle = '#8fa0ab'; g2.font = '700 26px system-ui, sans-serif'; g2.fillText('km/h', 412, 210);
    g2.textAlign = 'center'; g2.fillStyle = '#ffd24a'; g2.font = '800 90px system-ui, sans-serif'; g2.fillText(gear === -1 ? 'R' : gear <= 0 ? 'N' : String(gear), 462, 182);
    g2.fillStyle = '#8fa0ab'; g2.font = '600 22px system-ui, sans-serif'; g2.textAlign = 'left';
    g2.fillText('LEAN ' + Math.round(Math.abs(st.lean || 0) * 180 / Math.PI) + '°', 24, 258); g2.fillText('H2', 250, 258);
    g2.fillText((st.rpm ? Math.round(rpm / 100) * 100 : 0).toLocaleString('en-US') + ' rpm', 330, 258);
    tex.upload();
  };
  const overlay = ninjaCockpit109(app.graphicsDevice.canvas);
  return {
    layer, triangles: tris, root, eye,
    lookDrop: 9.5,            // v110.84: about 14 degrees down: the road ahead over the bike's own screen, bars and gloves
    viewRollShare: .32,       // the camera rolls a third of the lean (helmet held level), the bike leans fully
    /* v110.84 (owner: "the FPV for the bike is just 2d and plastered onto the screen"; "get rid of the hands in FPV or
     * put the full person model into it"): the view is from the rider's own helmet in 3D. The bike and the rider's own
     * body, arms and gloves are drawn as they are from outside; only the rider's head is hidden. The 2D v109 overlay and
     * the separate floating cockpit hands are not used. */
    setView(cockpit) {
      bike.rider.enabled = !bike.rider.away; root.enabled = false;   // away: off the bike (v110.64)
      for (const r of bike.bodyPivot.findComponents('render')) r.enabled = true;
      const head = bike.riderBones?.head; if (head?.render) head.render.enabled = !cockpit;
      overlay.show(false);
    },
    bottomCut: 0,
    update(st) {
      bars.setLocalEulerAngles(0, (st.wheelTurn !== undefined ? -st.wheelTurn : st.wheelAngle || 0) * 57.2958, 0);
      if (false) overlay.update({ rpmFrac: (st.rpm || 1200) / 14000, gear: st.gear === -1 ? 'R' : st.gear <= 0 ? 'N' : st.gear ?? 1, kmh: Math.abs(st.speed || 0) * 3.6, paint: bike.paint || '#c4ef6a', pitch: st.bikePitch || 0 }, this.bottomCut || 0);
    }
  };
}
