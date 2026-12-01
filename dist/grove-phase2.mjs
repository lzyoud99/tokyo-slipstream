/* Phase 2 (v110.44) on the page: on foot, cars, the police, prompts, the map and waypoints, enterable buildings.
 *
 *  Enter (or the touch "Out / In" button): out of the car when it is (nearly) stopped; on foot, into your car, or take
 *    any parked car or stopped traffic car you are standing at (that is a crime: the police come). The car you leave
 *    stays where you parked it, solid; walk back to it and press Enter.
 *  On foot: W/S/A/D (or the stick) walk relative to the camera, Shift (or Gas) runs, Space (or Lift) jumps; the right
 *    mouse button / a drag looks round; R and G work as when driving (G: back to the garage, in your own car).
 *  Police: grove-police.mjs. Stars on the HUD; sirens and red/blue bars; BUSTED puts you back in the garage.
 *  Map: Tab (or the Map button) opens the whole district; click to set a waypoint (again to clear it). The route along
 *    the streets is drawn on both maps, a beam marks the spot, and it clears when you arrive.
 *  Buildings: CocoWalk, Monty's Raw Bar and Miami City Hall have a lit door you can walk into (an interior off the map).
 *
 * ctx (from playcanvas-grove-drive.mjs): see installPhase2's destructuring. */
import { stepPerson, personBlocked, routeOn, PERSON } from './grove-onfoot.mjs';
import { buildHumanRig, PLAYER_LOOK } from './grove-people.mjs';
import { furnish } from './grove-interiors.mjs';
import { makePolice, policeStatus, REASON } from './grove-police.mjs';
import { driverDoes, makeTakeover, pressTakeover, seatClear, stepTakeover } from './grove-takeover.mjs';
import { BANK_TAKE, GARAGE_COST, STARTER_CAR, chopPayout, dollars } from './grove-career.mjs';
import { buyZoneContains } from './grove-chop-shop.mjs';

export function installPhase2(ctx) {
  const { pc, app, camera, state, raster, S, SURFACE, terrain, world, design, roadGraph, traffic, parked, walkers, styles, trafficRig, poseRig,
    showBanner, byId, gy, onGround, isPressed, stick, mouseLook, clearInput, getPlayer, setPlayer, stolenCar, place, seedDistrict, assignParking,
    effects, degrees, Geometry, attach, material, audioSfx, audioSiren, bailOut, punchWalker, garage, career, activities, buyStarter, resetPlayerPose } = ctx;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const person = { x: 0, z: 0, heading: 0, y: 0, vx: 0, vz: 0, speed: 0 };
  // v110.46: you on foot are a full person (grove-people.mjs): the walk / run cycle follows your speed, legs tuck in a jump
  const human = buildHumanRig(pc, app, { Geometry, attach, material }, PLAYER_LOOK);
  const rig = {
    pose(p, ground = 0, dt) {
      // stepping out: the body starts nearer the seat and moves to where you already stand
      let ox = 0, oz = 0; if (stepOut) { stepOut.t += dt; const k = Math.max(0, 1 - stepOut.t / .38); ox = stepOut.x * k * k; oz = stepOut.z * k * k; if (!k) stepOut = null; }
      human.root.setPosition(p.x + ox, p.y + .005, p.z + oz); human.root.setEulerAngles(0, p.heading * 180 / Math.PI, 0); human.pose(p.phase || 0, p.speed || 0, { air: p.y > ground + .08, punch: p.punch, dt }); },
    setVisible(v) { human.root.enabled = v; boarding = null; stepOut = null; human.play(null); },
    play: name => human.play(name),
    blendFrom: from => human.blendFrom(from),
    get rising() { return human.acting === 'rise'; }
  };
  let boarding = null, stepOut = null;
  /* Getting in (v110.63): you drive at once; for a third of a second your body ducks towards the door. It is only drawn
   * (not in the cockpit view, not on a bike, and it stops as soon as the car moves off). */
  function board() {
    const P = getPlayer();
    if (P.bike || state.view === 'cockpit' || !human.root.enabled) { rig.setVisible(false); return; }
    const at = human.root.getPosition(), dx = state.x - at.x, dz = state.z - at.z, d = Math.hypot(dx, dz) || 1, go = Math.min(.45, Math.max(0, d - (P.width || .95) * .6));
    rig.setVisible(true);
    boarding = { t: 0, x: at.x, y: at.y, z: at.z, dx: dx / d * go, dz: dz / d * go, yaw: Math.atan2(dx, dz) * 180 / Math.PI };
    human.play('enter');
  }
  function updateBoarding(dt) {
    if (!boarding) return;
    boarding.t += dt; const u = Math.min(1, boarding.t / .34), k = u * u * (3 - 2 * u);
    if (u >= 1 || state.mode !== 'driving' || state.place !== 'roam' || state.view === 'cockpit' || Math.abs(state.speed) > 1.5) { rig.setVisible(false); return; }
    human.root.setPosition(boarding.x + boarding.dx * k, boarding.y, boarding.z + boarding.dz * k); human.root.setEulerAngles(0, boarding.yaw, 0);
    human.pose(0, .6 * (1 - u), { dt });
  }
  rig.setVisible(false);
  const police = makePolice();
  let lastCar = null;            // { obj, x, z, heading } the car you got out of (it stays, solid)
  let inside = null;             // the building you are in
  let footCam = { yaw: 0, dist: 4.6 };
  let punchQueued = false, punchSide = 'L';
  let theft = null, retryAfter = 0;
  const defender = buildHumanRig(pc, app, { Geometry, attach, material }, { ...PLAYER_LOOK, top: '#9f4c36', bottom: '#333942', hairStyle: 'buzz' }, world.root);
  defender.setVisible(false);
  const ignition = byId('hotwire'), ignitionMarker = byId('hotwireMarker'), ignitionZone = byId('hotwireZone'), ignitionStatus = byId('hotwireStatus');

  // ---------- doors into buildings: from each landmark's footprint to the first open cell toward the street
  const DOOR_NAMES = ['CocoWalk', "Monty's Raw Bar", 'Miami City Hall'];
  const doors = [];
  const bankAnchor = [99, -193];
  const bank = dataBank();
  function dataBank() {
    const buildings = ctx.buildings.filter(b => !b.skip && b.p.length > 3).map(b => {
      const x = b.p.reduce((v, p) => v + p[0], 0) / b.p.length, z = b.p.reduce((v, p) => v + p[1], 0) / b.p.length;
      return { x, z, name: 'Bayline Bank' };
    });
    return buildings.filter(b => raster.at(b.x, b.z) === S.BUILDING).sort((a, b) =>
      Math.hypot(a.x - bankAnchor[0], a.z - bankAnchor[1]) - Math.hypot(b.x - bankAnchor[0], b.z - bankAnchor[1]))[0];
  }
  for (const name of [...DOOR_NAMES, 'Bayline Bank']) {
    const lm = name === 'Bayline Bank' ? bank : design.landmarks.find(l => l.name === name); if (!lm) continue;
    let best = null;
    for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2; let inBuilding = false;
      for (let d = 0; d < 90; d += .5) { const x = lm.x + Math.sin(a) * d, z = lm.z + Math.cos(a) * d, c = raster.at(x, z);
        if (c === S.BUILDING) inBuilding = true;
        else if (inBuilding && (c === S.PAVE || c === S.ROAD || c === S.GRASS || c === S.KERB)) { if (!best || d < best.d) best = { d, x, z, heading: a + Math.PI }; break; } } }
    if (best) doors.push({ name, x: best.x + Math.sin(best.heading + Math.PI) * .8, z: best.z + Math.cos(best.heading + Math.PI) * .8, heading: best.heading });
  }
  const garageExit = design.garage.exit;
  const garageOffice = { name: 'Garage Office', x: garageExit.x + 2.7, z: garageExit.z + 4.5 };
  const chopShop = world.chopShop;
  const bankDoor = doors.find(d => d.name === 'Bayline Bank');
  const services = { chop: chopShop, bank: bankDoor, garage: garageOffice };
  const near = (a, b, range) => !!b && Math.hypot(a.x - b.x, a.z - b.z) < range;
  // a lit door frame and a sign at each (on the hills)
  const doorRoot = new pc.Entity('Doors'); world.root.addChild(doorRoot);
  { const g = new Geometry(), lit = new Geometry();
    for (const d of doors) { const cx = Math.cos(d.heading), cz = -Math.sin(d.heading), fx = Math.sin(d.heading), fz = Math.cos(d.heading), y0 = gy0(d.x, d.z);
      const P = (u, y, v = 0) => [d.x + cx * u + fx * v, y0 + y, d.z + cz * u + fz * v];
      for (const u of [-.8, .8]) g.beam(P(u, 0), P(u, 2.3), .06, '#2c2f33', 6);
      g.beam(P(-.8, 2.3), P(.8, 2.3), .06, '#2c2f33', 6);
      lit.polygon([P(-.75, .02, -.05), P(.75, .02, -.05), P(.75, 2.25, -.05), P(-.75, 2.25, -.05)], '#ffd9a0', Array(4).fill([-fx, 0, -fz]));
      lit.polygon([P(-.75, 2.25, -.05), P(.75, 2.25, -.05), P(.75, .02, -.05), P(-.75, .02, -.05)], '#ffd9a0', Array(4).fill([fx, 0, fz])); }
    for (const [p, color] of [[garageOffice, '#7bdffa']]) {
      const { x, z } = p, y = gy0(x, z) + .12, s = p === chopShop ? 3 : .9;
      for (const k of [-1, 1]) {
        lit.beam([x - s, y, z + k * s], [x + s, y, z + k * s], .045, color, 4);
        lit.beam([x + k * s, y, z - s], [x + k * s, y, z + s], .045, color, 4);
      }
    }
    if (g.indices.length) attach(app, 'Door frames', [[g.mesh(app.graphicsDevice), material(.3)], [lit.mesh(app.graphicsDevice), material(0, false)]], doorRoot); }
  function gy0(x, z) { return terrain.at(x, z); }

  // ---------- the interiors (off the map, like the garage room): one room per building, each furnished as that place.
  // CocoWalk: a shop (shelves, racks, a till); Monty's Raw Bar: a bar (blue walls, a long bar with stools, booths, a
  // neon fish); Miami City Hall: a marble lobby (columns, a reception desk, flags, benches). A lit doorway leads out.
  const IX = 0, IZ = 400, IW = 9, ID = 7, IH = 3.4;
  const interior = new pc.Entity('Interior'); app.root.addChild(interior); interior.enabled = false;
  const THEMES = {
    'CocoWalk': { floor: '#d9d4ca', wall: '#f2f0ea', wall2: '#e4e0d6', ceil: '#f7f6f2', light: [1, .97, .92] },
    "Monty's Raw Bar": { floor: '#7c5a3c', wall: '#2d6f8f', wall2: '#275f7b', ceil: '#6b4a30', light: [1, .86, .66] },
    'Bayline Bank': { floor: '#c0cfce', wall: '#dce9e5', wall2: '#829c99', ceil: '#e9f5ed', light: [.83, 1, .95] },
    'Miami City Hall': { floor: '#e8e3d9', wall: '#efe9dc', wall2: '#e2dac9', ceil: '#f4efe4', light: [1, .95, .86] }
  };
  const rooms = {};
  for (const [name, T] of Object.entries(THEMES)) {
    const root = new pc.Entity('Interior ' + name); interior.addChild(root); root.enabled = false;
    const g = new Geometry(), glow = new Geometry(), glass = new Geometry(), rects = [], circles = [];
    const Q = (pts, c, n) => g.polygon(pts, c, Array(pts.length).fill(n));
    Q([[IX - IW, 0, IZ - ID], [IX - IW, 0, IZ + ID], [IX + IW, 0, IZ + ID], [IX + IW, 0, IZ - ID]], T.floor, [0, 1, 0]);
    Q([[IX - IW, IH, IZ - ID], [IX + IW, IH, IZ - ID], [IX + IW, IH, IZ + ID], [IX - IW, IH, IZ + ID]], T.ceil, [0, -1, 0]);
    const wall = (a2, b2, col) => { const n = [b2[1] - a2[1], 0, a2[0] - b2[0]], l = Math.hypot(n[0], n[2]); g.polygon([[a2[0], 0, a2[1]], [b2[0], 0, b2[1]], [b2[0], IH, b2[1]], [a2[0], IH, a2[1]]], col, Array(4).fill([-n[0] / l, 0, -n[2] / l])); };
    wall([IX - IW, IZ - ID], [IX + IW, IZ - ID], T.wall); wall([IX + IW, IZ - ID], [IX + IW, IZ + ID], T.wall2); wall([IX + IW, IZ + ID], [IX - IW, IZ + ID], T.wall); wall([IX - IW, IZ + ID], [IX - IW, IZ - ID], T.wall2);
    // the finishes and furniture (grove-interiors.mjs); what is solid is kept here, in the room's own coordinates
    furnish(name, { g, glow, glass, T, IW, ID, IH, at: (x, z) => [IX + x, IZ + z],
      solid: (x, z, w, d) => rects.push([x, z, w / 2, d / 2]), round: (x, z, r) => circles.push([x, z, r]) });
    for (const x of [-6, -2, 2, 6]) glow.box(IX + x, IH - .08, IZ, .5, .06, .5, '#fff3d6');
    glow.polygon([[IX - .8, .02, IZ + ID - .03], [IX + .8, .02, IZ + ID - .03], [IX + .8, 2.25, IZ + ID - .03], [IX - .8, 2.25, IZ + ID - .03]], '#cfe9ff', Array(4).fill([0, 0, -1]));   // the way out
    // the sun also reaches these surfaces (the walls cast no shadow), so they reflect less, or pale rooms wash out
    const surface = new pc.StandardMaterial(); surface.diffuseVertexColor = true; surface.diffuse.set(.72, .72, .74); surface.useSkybox = false; surface.gloss = .3; surface.specular.set(.06, .06, .06); surface.update();
    const parts = [[g.mesh(app.graphicsDevice), surface], [glow.mesh(app.graphicsDevice), material(0, false)]];
    if (glass.positions.length) {
      const pane = new pc.StandardMaterial(); pane.diffuseVertexColor = true; pane.opacity = .28; pane.blendType = pc.BLEND_NORMAL; pane.depthWrite = false; pane.gloss = .9; pane.specular.set(.4, .4, .4); pane.useSkybox = false; pane.update();
      parts.push([glass.mesh(app.graphicsDevice), pane]);
    }
    attach(app, 'Room ' + name, parts, root);
    for (const x of [-4, 4]) { const l = new pc.Entity('Interior light'); l.addComponent('light', { type: 'omni', color: new pc.Color(...T.light), intensity: .85, range: 12, castShadows: false }); l.setPosition(IX + x, IH - .4, IZ); root.addChild(l); }
    rooms[name] = { root, rects, circles };
  }
  const interiorSolid = (x, z) => {
    if (Math.abs(x - IX) > IW - .2 || Math.abs(z - IZ) > ID - .2) return true;
    const R = rooms[inside?.name]; if (!R) return false;
    const lx = x - IX, lz = z - IZ;
    return R.rects.some(([cx, cz, hw, hd]) => Math.abs(lx - cx) < hw + .05 && Math.abs(lz - cz) < hd + .05) || R.circles.some(([cx, cz, r]) => Math.hypot(lx - cx, lz - cz) < r);
  };

  // ---------- police cars: traffic-style sedans in black and white with a light bar
  const policeStyle = styles.find(s => s.type === 'sedan') || styles[0];
  const policePool = [];
  function newUnit() {
    let u = policePool.find(q => !q.inUse);
    if (!u) {
      const r = trafficRig(app, policeStyle);
      const bar = new Geometry(); bar.box(-.35, 0, 0, .55, .12, .22, '#ff2a2a', '#ff2a2a'); bar.box(.35, 0, 0, .55, .12, .22, '#2a6bff', '#2a6bff');
      const red = new pc.StandardMaterial(), blue = new pc.StandardMaterial(); for (const m of [red, blue]) { m.useLighting = false; m.diffuse.set(0, 0, 0); m.emissiveVertexColor = true; m.update(); }
      const be = attach(app, 'Light bar', [[bar.mesh(app.graphicsDevice), red]], r.bodyPivot); be.setLocalPosition(0, (policeStyle.height || 1.45) * .6 + .05, -.2);
      u = { rig: r, entity: r.root, bar: be, barMat: red, width: policeStyle.width, length: policeStyle.length, external: true, police: true, x: 0, z: 0, heading: 0, speed: 0, index: 900 + policePool.length };
      policePool.push(u);
    }
    u.inUse = true; u.rig.root.enabled = true; return u;
  }
  const spawnAt = (near, minD, maxD) => {
    for (let k = 0; k < 60; k++) { const e = roadGraph.edges[Math.floor(Math.random() * roadGraph.edges.length)]; if (e.dead || e.L < 20) continue;
      const m = e.pts[Math.floor(e.pts.length / 2)], d = Math.hypot(m[0] - near.x, m[1] - near.z);
      if (d >= minD && d <= maxD) return { x: m[0], z: m[1], heading: Math.atan2(near.x - m[0], near.z - m[1]) }; }
    return null; };

  // ---------- HUD: prompt, stars, map
  const prompt = byId('prompt'), wanted = byId('wanted'), bigMap = byId('bigMap');
  const closeMap = byId('closeMap');
  const setPrompt = t => { if (prompt.textContent !== t) prompt.textContent = t; prompt.hidden = !t; };
  let waypoint = null, route = null, routeAt = 0, beam = null, arrivalRadius = 18;
  // v110.47: no light column at the waypoint (nothing like it exists); the route is drawn on the map and minimap
  beam = { enabled: false, setPosition() {} };
  function setWaypoint(p, radius = 18) {
    waypoint = p; route = null; routeAt = 0; beam.enabled = !!p;
    arrivalRadius = radius;
    if (p) beam.setPosition(p[0], gy0(p[0], p[1]), p[1]);
  }
  const focus = () => state.mode === 'onfoot' ? person : state;
  const chopWaypoint = () => !!chopShop && waypoint?.[0] === chopShop.x && waypoint?.[1] === chopShop.z;
  function drawRoute(g, toScreen, lw) {
    if (!route) return;
    g.save(); g.strokeStyle = chopWaypoint() ? '#ffd374' : '#ff5fa2'; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
    route.forEach((p, i) => { const [x, y] = toScreen(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.restore();
  }
  function drawUnits(g, toScreen) { for (const u of police.units) { const [x, y] = toScreen(u.x, u.z); g.fillStyle = Math.floor(performance.now() / 250) % 2 ? '#ff3b3b' : '#3b7bff'; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); } }
  // the big map: the whole district scaled to the overlay; click to set or clear the waypoint
  const mm = world.minimap, bctx = bigMap?.getContext('2d');
  function drawBig() {
    if (!bigMap || bigMap.hidden) return;
    const W = bigMap.width, H = bigMap.height, sc = Math.min(W / mm.canvas.width, H / mm.canvas.height), ox = (W - mm.canvas.width * sc) / 2, oy = (H - mm.canvas.height * sc) / 2;
    const toScreen = (x, z) => { const [mx, my] = mm.toMap(x, z); return [ox + mx * sc, oy + my * sc]; };
    bctx.fillStyle = '#0b1220'; bctx.fillRect(0, 0, W, H); bctx.drawImage(mm.canvas, ox, oy, mm.canvas.width * sc, mm.canvas.height * sc);
    drawRoute(bctx, toScreen, 4); drawUnits(bctx, toScreen);
    bctx.font = 'bold 13px system-ui'; bctx.textAlign = 'center';
    for (const l of [...design.landmarks, ...Object.values(services).filter(Boolean)]) { const [x, y] = toScreen(l.x, l.z); bctx.fillStyle = 'rgba(10,14,30,.75)'; const w = bctx.measureText(l.name).width + 10; bctx.fillRect(x - w / 2, y - 18, w, 17); bctx.fillStyle = '#e9f4ff'; bctx.fillText(l.name, x, y - 5); }
    for (const d of doors) { const [x, y] = toScreen(d.x, d.z); bctx.fillStyle = '#ffd9a0'; bctx.fillRect(x - 4, y - 4, 8, 8); }
    if (waypoint) { const [x, y] = toScreen(...waypoint); bctx.fillStyle = '#ff5fa2'; bctx.beginPath(); bctx.arc(x, y, 9, 0, Math.PI * 2); bctx.fill(); }
    const f = focus(), [px, py] = toScreen(f.x, f.z); bctx.fillStyle = '#ffffff'; bctx.strokeStyle = '#000'; bctx.lineWidth = 2; bctx.beginPath(); bctx.arc(px, py, 7, 0, Math.PI * 2); bctx.fill(); bctx.stroke();
    bctx.fillStyle = '#c8cdf0'; bctx.font = '600 13px system-ui'; bctx.textAlign = 'left'; bctx.fillText('Click: set a waypoint (click it again to clear) · Tab / Esc: close', 16, H - 16);
    bigMap._toWorld = (sx, sy) => { const mx = (sx - ox) / sc, my = (sy - oy) / sc; return [raster.x0 + raster.W * raster.cell - mx * mm.step, raster.z0 + raster.H * raster.cell - my * mm.step]; };
    bigMap._toScreen = toScreen;
  }
  function toggleMap(on = bigMap.hidden) {
    bigMap.hidden = closeMap.hidden = !on;
    document.body.classList.toggle('map-open', on);
    if (on) {
      bigMap.dispatchEvent(new Event('game-overlay-open'));
      const r = bigMap.getBoundingClientRect();
      bigMap.width = Math.round(r.width * devicePixelRatio);
      bigMap.height = Math.round(r.height * devicePixelRatio);
      drawBig();
    }
  }
  closeMap.addEventListener('click', () => toggleMap(false));
  bigMap?.addEventListener('click', e => {
    const r = bigMap.getBoundingClientRect(), sx = (e.clientX - r.left) * bigMap.width / r.width, sy = (e.clientY - r.top) * bigMap.height / r.height, p = bigMap._toWorld(sx, sy);
    if (waypoint) { const [wx, wy] = bigMap._toScreen(...waypoint); if (Math.hypot(wx - sx, wy - sy) < 24) { setWaypoint(null); drawBig(); return; } }
    setWaypoint(p); updateRoute(0); drawBig();
  });

  // ---------- getting out, getting in, taking cars
  const leftOf = (h, d) => [Math.cos(h) * d, -Math.sin(h) * d];
  const free = (x, z) => !raster.solidAt(x, z) && !world.props.hit(x, z, 0);
  const exitFootprint = {
    solid: (x, z) => raster.solidAt(x, z),
    circle: (x, z, r) => world.props.circle(x, z, r, 0, PERSON.height)
  };
  // v110.64 nobody on the bike: changing the camera view must not bring the rider back
  const dismount = P => { if (P.rider) { P.rider.away = true; P.rider.enabled = false; } };
  function exitCar() {
    if (state.place !== 'roam' || state.mode !== 'driving' || (state.jet?.alt || 0) > .2) return;
    // v110.48: out at once, at any speed (no ragdoll wait): at speed you jump out with some of the car's momentum and
    // the empty car rolls on by itself (the page coasts it with no input: your keys now move you, not it)
    const P = getPlayer(), fast = Math.abs(state.speed) > 3; let spot = null, doorSide = 'L';
    for (const side of [1, -1]) {
      const [lx, lz] = leftOf(state.heading, side * (P.width + .75));
      if (personBlocked(state.x + lx, state.z + lz, exitFootprint)) continue;
      spot = [state.x + lx, state.z + lz];
      doorSide = side > 0 ? 'L' : 'R';
      break;
    }
    if (!spot) { showBanner('No room to open the door', '', 1.2); return; }
    const sp = state.speed, fx = Math.sin(state.heading), fz = Math.cos(state.heading);
    if (!fast) { state.speed = 0; state.vLat = 0; state.yawRate = 0; }
    else if (P.bike) { state.bikeDown = true; state.speed *= .5; }   // the riderless bike goes down and slides
    lastCar = { obj: P, x: state.x, z: state.z, heading: state.heading, width: P.width, length: P.length };
    const carry = fast ? Math.min(6, Math.abs(sp) * .35) * Math.sign(sp) : 0;
    Object.assign(person, { x: spot[0], z: spot[1], heading: state.heading, y: undefined, vx: fx * carry, vz: fz * carry, vy: fast ? 1.2 : 0 });
    dismount(P);
    footCam.yaw = state.heading; mouseLook.yaw = 0; mouseLook.pitch = 0; state.mode = 'onfoot'; P.cabin.setView(false); P.setBrake?.(false); clearInput();
    if (!P.bike) P.openDoor?.(doorSide, fast ? 2 : 1.1);   // the door swings open as you get out (shuts behind you)
    if (fast) audioSfx?.('thump', .5);
    rig.setVisible(true); setPrompt('');
    if (!fast && !P.bike) { const dx = state.x - spot[0], dz = state.z - spot[1], d = Math.hypot(dx, dz) || 1; stepOut = { t: 0, x: dx / d * .45, z: dz / d * .45 }; rig.play('exit'); }
  }
  // thrown off the bike (the page's ragdoll has settled): on foot where the body lies, the bike where it fell
  function ejectTo(x, z, heading, from = null) {
    const P = getPlayer(); lastCar = { obj: P, x: state.x, z: state.z, heading: state.heading, width: P.width, length: P.length };
    Object.assign(person, { x, z, heading, y: undefined, vx: 0, vz: 0, vy: 0 }); footCam.yaw = heading;
    dismount(P);
    state.mode = 'onfoot'; P.cabin.setView(false); clearInput(); rig.setVisible(true); setPrompt('');
    rig.play('rise'); if (from) rig.blendFrom(from);           // you get up from how you fell
  }
  const upright = P => { if (P.rider) { P.rider.away = false; P.rider.enabled = true; } state.bikeDown = false; };
  function enterOwn() {
    if (!lastCar) return;
    upright(lastCar.obj);
    if (getPlayer() !== lastCar.obj) setPlayer(lastCar.obj);
    lastCar.obj.openDoor?.(doorNearest(lastCar), .9);
    Object.assign(state, { x: lastCar.x, z: lastCar.z, heading: lastCar.heading, speed: 0, vLat: 0, yawRate: 0 });
    lastCar = null; state.mode = 'driving'; board(); clearInput(); setPrompt(''); mouseLook.yaw = mouseLook.pitch = 0;
    getPlayer().cabin.setView(state.view === 'cockpit');
  }
  function takeCar(c, kind) {
    // a parked car, or a stopped traffic car (its driver gets out and runs off): yours now
    const car = stolenCar(c.style), mine = lastCar;
    if (kind === 'traffic') { c.recycle = true; } else { if (c.slot) c.slot.taken = true; c.slot = null; c.entity.enabled = c.shadow.enabled = false; c.taken = true; }
    // your own car stays where you left it
    if (mine && mine.obj !== getPlayer()) mine.obj.root.enabled = true;
    setPlayer(car);
    car.openDoor?.(doorNearest(c), .9);
    Object.assign(state, { x: c.x, z: c.z, heading: c.heading, speed: 0, vLat: 0, yawRate: 0, damage: 0, alignment: 0, enginePower: 1, damageGrip: 1 });
    abandoned = mine && mine.obj.stolen ? null : mine;   // your garage car waits where you parked it
    if (mine && mine.obj.stolen && mine.obj !== car) mine.obj.root.enabled = false;
    lastCar = null; state.mode = 'driving'; board(); clearInput(); setPrompt(''); mouseLook.yaw = mouseLook.pitch = 0;
    if (chopShop) setWaypoint([chopShop.x, chopShop.z]);
    activities.chopStage('Lose any pursuit and deliver the car to the Chop Shop bay');
    showBanner(kind === 'traffic' ? 'Engine running' : 'Engine started', 'Follow the arrows to the Chop Shop', 3);
  }
  let abandoned = null;   // your own car, parked where you took another one
  // which door you are standing at: the car's left (+x in its frame) or right
  const doorNearest = c => { const dx = person.x - c.x, dz = person.z - c.z; return dx * Math.cos(c.heading) - dz * Math.sin(c.heading) >= 0 ? 'L' : 'R'; };
  function nearestCar() {
    let best = null;
    const consider = (o, kind) => { const dx = person.x - o.x, dz = person.z - o.z, h = o.heading, lx = dx * Math.cos(h) - dz * Math.sin(h), lz = dx * Math.sin(h) + dz * Math.cos(h);
      const gap = Math.max(Math.abs(lx) - (o.width || 1), Math.abs(lz) - o.length / 2, 0); if (gap < 1.4 && (!best || gap < best.gap)) best = { o, kind, gap }; };
    if (lastCar) consider(lastCar, 'own');
    if (abandoned) consider(abandoned, 'abandoned');
    for (const c of parked) if (c.slot && !c.taken) consider(c, 'parked');
    for (const c of traffic) if (c.entity.enabled && !c.dynamic && (c.speed || 0) < 1) consider(c, 'traffic');
    return best;
  }
  let loanerParking;
  function prepareLoaner() {
    loanerParking = { lastCar, abandoned };
    if (abandoned) abandoned.obj.root.enabled = false;
    getPlayer().root.enabled = false;
    rig.setVisible(false);                                     // v110.64: you are in the loaner, not still at the office
    lastCar = abandoned = null;
  }
  function restoreLoaner() {
    if (!loanerParking) return;
    ({ lastCar, abandoned } = loanerParking);
    if (lastCar) lastCar.obj.root.enabled = true;
    if (abandoned) abandoned.obj.root.enabled = true;
    loanerParking = null;
  }
  function spawnFoot(spot = garageOffice, preservePolice = false) {
    endPulled();
    cancelTheft();
    getPlayer().root.enabled = false;
    if (lastCar) lastCar.obj.root.enabled = false;
    if (abandoned) abandoned.obj.root.enabled = false;
    lastCar = abandoned = inside = null;
    if (!preservePolice) { police.clear(); police.events.length = 0; }
    place('roam');
    resetPlayerPose(spot.x, spot.z, garageExit.heading);
    Object.assign(person, { x: spot.x, z: spot.z, heading: garageExit.heading, y: undefined, vx: 0, vz: 0, vy: 0, speed: 0, punch: null });
    footCam.yaw = person.heading;
    mouseLook.yaw = mouseLook.pitch = 0;
    state.mode = 'onfoot';
    rig.setVisible(true);
    if (wanted) wanted.hidden = true;
    clearInput();
    setPrompt('');
    seedDistrict();
    assignParking(true);
  }
  const atCounter = () => inside?.name === 'Bayline Bank' && Math.abs(person.x - IX) < 4.8 && Math.abs(person.z - (IZ - ID + 3.4)) < 1.7;
  const inBay = (x, z) => chopShop && buyZoneContains(chopShop, x, z, 7.8, 7.5);
  const atChopCounter = () => near(person, chopShop?.counter, 1.8);
  const sale = () => lastCar?.obj.stolen && inBay(lastCar.x, lastCar.z) && Math.abs(state.speed) < .4;
  function updateDrivePrompt() {
    const msg = inBay(state.x, state.z) && getPlayer().stolen ?
      (police.wanted ? 'Lose the police before selling' : 'Stop, get out, and go to the counter') : '';
    setPrompt(msg);
  }
  function visitChopCounter() {
    if (police.wanted) { showBanner('Lose the police first', '', 2); return; }
    if (!sale()) { showBanner('Drop-off bay', 'Park a stolen car between the yellow lines', 3); return; }
    const type = lastCar.obj.style.type;
    const payout = career.sell(type, state.damage);
    activities.finishChop(payout, chopPayout(type, 0));
    spawnFoot({ x: person.x, z: person.z });
    showBanner('Car sold', dollars(payout) + ' added to your balance', 3);
  }
  function garageOffer() {
    if (police.wanted) return 'Lose the police first';
    if (career.loot) return 'E · Stash ' + dollars(career.loot);
    if (!career.garage) return 'E · Buy garage · ' + dollars(GARAGE_COST);
    if (!career.owns(STARTER_CAR)) return 'E · Buy Civic Type R · $1,200';
    return 'E · Go to your garage';
  }
  function visitGarageOffice() {
    if (police.wanted) { showBanner('Lose the police first', '', 2); return; }
    if (career.loot) { showBanner('Cash stashed', dollars(career.stash()) + ' added to your balance', 3); return; }
    if (!career.garage) {
      showBanner(career.buyGarage() ? 'Garage purchased' : 'Garage costs ' + dollars(GARAGE_COST), '', 2.5); return;
    }
    if (!career.owns(STARTER_CAR)) { buyStarter(); return; }
    garage();
  }
  function interact() {
    if (state.mode === 'driving') { exitCar(); return; }
    if (state.mode !== 'onfoot') return;
    if (inside) {
      if (atCounter() && career.rob()) {
        leaveBuilding();
        police.crime('bank');
        showBanner('Bank alarm', 'Lose the police and stash ' + dollars(BANK_TAKE) + ' at the Garage Office', 6);
      } else if (Math.hypot(person.x - IX, person.z - (IZ + ID - .6)) < 2) leaveBuilding();
      return;
    }
    if (pulled && !pulled.T.entered && pressTakeover(pulled.T, { atDoor: atPulledCar() })) return;
    if (theft) {
      if (!nearTheftCar()) { cancelTheft('Left the vehicle'); return; }
      if (theft.stage === 'ready') { theft.stage = 'ignite'; theft.time = 0; ignitionStatus.textContent = '0 / 3'; ignition.hidden = false; return; }
      if (theft.stage === 'ignite') tapIgnition();
      return;
    }
    if (atChopCounter()) { visitChopCounter(); return; }
    if (near(person, garageOffice, 2.5)) { visitGarageOffice(); return; }
    const d = nearDoor(); if (d) { enterBuilding(d); return; }
    const n = nearestCar(); if (!n) return;
    if (n.kind === 'own') enterOwn();
    else if (n.kind === 'abandoned') { lastCar = abandoned; abandoned = null; enterOwn(); }
    else if (n.kind === 'traffic') pullDriver(n.o);
    else startTheft(n.o);
  }
  /* v110.73: a running car with its driver in it (the rules are in grove-takeover.mjs) */
  let pulled = null;             // { car, o: the driver, T }
  const atPulledCar = () => state.mode === 'onfoot' && !inside && nearestCar()?.o === pulled?.car;
  /* a free place beside the car for someone to stand, not on top of you */
  function doorSpot(car) {
    const spots = [1, -1].flatMap(side => [.6, -1.5].map(v => {
      const [x, z] = leftOf(car.heading, side * (car.width + .8));
      return [car.x + x + Math.sin(car.heading) * v, car.z + z + Math.cos(car.heading) * v];
    })).filter(p => free(...p) && !world.props.circle(...p, PERSON.radius));
    spots.sort((a, b) => Math.hypot(person.x - a[0], person.z - a[1]) - Math.hypot(person.x - b[0], person.z - b[1]));
    return spots.find(p => Math.hypot(person.x - p[0], person.z - p[1]) > .72) || null;
  }
  function pullDriver(car) {
    const spot = doorSpot(car);
    if (!spot) { showBanner('Door blocked', 'Approach from the other side', 2); return; }
    endPulled();
    pulled = { car, T: makeTakeover(), o: { x: spot[0], z: spot[1], heading: car.heading }, down: false };
    car.theftHeld = true; car.speed = 0;
    activities.startChop(); activities.chopStage('Get in: the engine is running');
    police.crime('steal', car);
    defender.setVisible(true); defender.play('exit'); audioSfx?.('thump', .4);
  }
  /* the end of it: the driver is gone, and a car nobody took drives on */
  function endPulled() {
    if (!pulled) return;
    if (!pulled.T.entered) pulled.car.theftHeld = false;
    pulled = null; defender.setVisible(false); defender.play(null);
  }
  /* each frame, on foot or driving */
  function updatePulled(dt) {
    if (!pulled) return;
    const { car, o, T } = pulled, onFoot = state.mode === 'onfoot' && !inside;
    if (!T.entered && !car.entity.enabled) { activities.fail('Lost access to the vehicle'); endPulled(); return; }
    const toCar = Math.hypot(car.x - o.x, car.z - o.z);
    const got = stepTakeover(T, dt, { near: onFoot && near(person, car, Math.max(6, car.length / 2 + 3)), atDoor: !T.entered && atPulledCar(), driverBack: toCar < car.width + 1.1 });
    if (got === 'left') activities.fail('Left the vehicle');
    else if (got === 'again') { activities.startChop(); activities.chopStage('Get in: the engine is running'); }
    else if (got === 'enter') { car.theftHeld = false; takeCar(car, 'traffic'); }
    else if (got) { endPulled(); return; }
    const does = driverDoes(T), away = onFoot ? person : state, dx = away.x - o.x, dz = away.z - o.z, gap = Math.hypot(dx, dz), from = Math.atan2(-dx, -dz);
    if (does === 'down' && !pulled.down) { pulled.down = true; const was = defender.snapshot(); defender.play('rise'); defender.blendFrom(was, .25); }
    const back = Math.atan2(car.x - o.x, car.z - o.z), step = does === 'flee' ? { fwd: 1, run: true, yaw: from } : does === 'return' ? { fwd: 1, yaw: back } : does === 'watch' && gap < 2.6 ? { fwd: .6, yaw: from } : { fwd: 0, yaw: o.heading };
    stepPerson(o, step, dt, { ...env, cars: T.entered ? [] : [car], people: [] });
    if (does === 'watch' && gap >= 2.6) o.heading = Math.atan2(dx, dz);
    if (T.entered && gap > 70) { endPulled(); return; }
    defender.root.setPosition(o.x, o.y ?? 0, o.z); defender.root.setEulerAngles(0, o.heading * degrees, 0);
    defender.pose(o.phase, o.speed, { dt });
  }
  const nearTheftCar = () => theft && near(person, theft.car, Math.max(6, theft.car.length / 2 + 3));
  function cancelTheft(reason) {
    if (reason && theft) activities.fail(reason);
    theft = null;
    ignition.hidden = true;
    if (!pulled) defender.setVisible(false);
  }
  /* a parked car with its engine off: its owner stops you, then comes the ignition challenge */
  function startTheft(car) {
    if (performance.now() < retryAfter) return;
    const spot = doorSpot(car), kind = 'parked';
    if (!spot) { showBanner('Door blocked', 'Approach from the other side', 2); return; }
    endPulled();
    const opponent = { x: spot[0], z: spot[1], heading: car.heading };
    theft = { car, kind, opponent, stage: 'fight', hp: 3, hits: 0, cooldown: .9, swing: 0, stun: 0, time: 0, steps: 0, alarm: false };
    activities.startChop();
    if (Math.random() < .65) police.crime('steal', car);
    defender.setVisible(true);
    showBanner('The owner is fighting back', 'Face them and punch. Back away when they swing.', 4);
  }
  function hitDefender(fx, fz) {
    if (theft?.stage !== 'fight') return false;
    const o = theft.opponent, dx = o.x - person.x, dz = o.z - person.z, reach = Math.hypot(dx, dz);
    if (reach > 1.85 || (dx * fx + dz * fz) / Math.max(.1, reach) < .24) return true;
    theft.hp--;
    theft.swing = 0;
    theft.stun = .34;
    theft.cooldown = .48;
    o.vx = fx * 1.5; o.vz = fz * 1.5;
    audioSfx?.('thump', .48);
    if (!theft.hp) {
      theft.stage = 'ready';
      activities.chopStage('Return to the car and complete the timing test');
      showBanner('Owner backed off', 'Return to the car and press E to hotwire it', 3);
    }
    return true;
  }
  const ignitionCenter = () => [.64, .35, .73][theft.steps];
  const needle = () => 1 - Math.abs((theft.time % 1.65) / .825 - 1);
  function tapIgnition() {
    if (Math.abs(needle() - ignitionCenter()) > .115) {
      theft.steps = Math.max(0, theft.steps - 1);
      theft.time = 0;
      if (!theft.alarm) { theft.alarm = true; police.crime('steal', theft.car); }
      ignitionStatus.textContent = 'Missed · tap inside the mark';
      return;
    }
    theft.steps++;
    theft.time = 0;
    if (theft.steps < 3) { ignitionStatus.textContent = theft.steps + ' / 3'; return; }
    const { car, kind, alarm } = theft;
    if (!alarm && !police.wanted) police.crime('steal', car);
    cancelTheft();
    takeCar(car, kind);
  }
  function updateTheft(dt) {
    if (!theft) return;
    if (!nearTheftCar() || !theft.car.slot) {
      cancelTheft('Lost access to the vehicle'); return;
    }
    const t = theft, o = t.opponent, dx = person.x - o.x, dz = person.z - o.z;
    const distance = Math.hypot(dx, dz), face = Math.atan2(dx, dz);
    if (t.stage === 'ignite') {
      t.time += dt;
      ignitionMarker.style.left = (needle() * 100) + '%';
      ignitionZone.style.left = ((ignitionCenter() - .115) * 100) + '%';
      if (distance > 3) defender.setVisible(false);
    }
    if (t.stage !== 'fight') {
      stepPerson(o, { fwd: 1, run: true, yaw: face + Math.PI }, dt, { ...env, cars: [t.car], people: [] });
      if (distance > 7) defender.setVisible(false);
      defender.root.setPosition(o.x, o.y, o.z); defender.root.setEulerAngles(0, o.heading * degrees, 0);
      defender.pose(o.phase, o.speed, { dt });
      return;
    }
    t.stun = Math.max(0, t.stun - dt);
    t.cooldown -= dt;
    if (!t.swing && !t.stun && t.cooldown <= 0 && distance < 1.48) t.swing = .01;
    if (t.swing) {
      const was = t.swing;
      t.swing += dt / .6;
      if (was < .60 && t.swing >= .60 && distance < 1.52) {
        person.vx += Math.sin(face) * 2.6; person.vz += Math.cos(face) * 2.6;
        audioSfx?.('thump', .5);
        t.hits++;
        if (t.hits >= 3) {
          retryAfter = performance.now() + 3500;
          cancelTheft('The owner fought you off');
          showBanner('The owner fought you off', 'Wait a few seconds, then try again', 3);
          return;
        }
      }
      if (t.swing > 1) { t.swing = 0; t.cooldown = .7; }
    }
    stepPerson(o, { fwd: !t.stun && !t.swing && distance > 1.04 ? .75 : 0, yaw: face }, dt, { ...env, cars: [t.car], people: [{ x: person.x, z: person.z }] });
    o.heading = face;
    defender.root.setPosition(o.x, o.y, o.z); defender.root.setEulerAngles(0, face * degrees, 0);
    defender.pose(o.phase, o.speed, { dt, punch: t.swing ? { t: t.swing, side: 'R' } : null });
  }
  byId('hotwireTap').addEventListener('click', event => { if (theft?.stage === 'ignite') interact(); event.currentTarget.blur(); });
  const nearDoor = () => doors.find(d => Math.hypot(person.x - d.x, person.z - d.z) < 2.2);
  function enterBuilding(d) {
    inside = d; for (const [n, R] of Object.entries(rooms)) R.root.enabled = n === d.name; place('interior');
    Object.assign(person, { x: IX, z: IZ + ID - 1.6, heading: Math.PI, y: 0, vx: 0, vz: 0, vy: 0 }); footCam.yaw = Math.PI;
    showBanner(d.name, '', 2);
  }
  function leaveBuilding() {
    const d = inside; inside = null; place('roam'); seedDistrict(); assignParking(true);
    Object.assign(person, { x: d.x - Math.sin(d.heading) * 1.2, z: d.z - Math.cos(d.heading) * 1.2, heading: d.heading, y: undefined, vx: 0, vz: 0 }); footCam.yaw = d.heading;
  }

  // ---------- each frame on foot
  const env = {
    solid: (x, z) => inside ? interiorSolid(x, z) : (raster.solidAt(x, z) || !!world.props.hit(x, z, 0)),
    circle: (x, z, r) => { if (inside) return false; const a = Math.max(0, (person.y ?? 0) - (person.ground ?? person.y ?? 0)); return !!world.props.circle(x, z, r, a, a + 1.75); },   // v110.47: fences, posts exactly
    groundAt: (x, z) => inside ? 0 : gy(x, z) + (world.relief ? world.relief.heightAt(x, z) : 0),
    cars: []
  };
  /* does a car's oriented box (half width, full length), grown by `grow`, cover a point? */
  function carTouches(c, x, z, grow) {
    const dx = x - c.x, dz = z - c.z, h = c.heading, side = dx * Math.cos(h) - dz * Math.sin(h), along = dx * Math.sin(h) + dz * Math.cos(h);
    return Math.abs(side) < (c.width || 1) + grow && Math.abs(along) < (c.length || 4.5) / 2 + grow;
  }
  /* whoever a punch is meant for: the nearest person ahead within `reach` (the driver you are fighting comes first) */
  function punchTarget(reach) {
    const fx = Math.sin(person.heading), fz = Math.cos(person.heading); let best = null, bd = reach;
    if (theft?.stage === 'fight') { const o = theft.opponent; if (Math.hypot(o.x - person.x, o.z - person.z) < reach + .4) return o; }
    for (const w of walkers) { if (!w.e.enabled && !w.rig?.root.enabled || w.rag) continue; const dx = w.x - person.x, dz = w.z - person.z, d = Math.hypot(dx, dz);
      if (d < bd && (dx * fx + dz * fz) / (d || 1) > .35) { best = w; bd = d; } }
    return best;
  }
  function updateFoot(dt) {
    const still = rig.rising;                                  // getting up: no walking, jumping or punching yet
    if (still) { person.vx = person.vz = 0; punchQueued = false; }
    const fwd = still ? 0 : Number(isPressed('gas')) - Number(isPressed('reverse')) + stick.y, side = still ? 0 : Number(isPressed('right') || isPressed('arrowRight')) - Number(isPressed('left') || isPressed('arrowLeft')) + stick.x;
    env.cars = inside ? [] : [...(lastCar ? [lastCar] : []), ...(abandoned ? [abandoned] : []), ...parked.filter(c => c.slot && !c.taken && Math.abs(c.x - person.x) < 20 && Math.abs(c.z - person.z) < 20),
      ...traffic.filter(c => c.entity.enabled && Math.abs(c.x - person.x) < 20 && Math.abs(c.z - person.z) < 20), ...police.units];
    env.people = inside ? [] : walkers.filter(w => !w.rag && (w.e.enabled || w.rig?.root.enabled) && Math.abs(w.x - person.x) < 3 && Math.abs(w.z - person.z) < 3);   // v110.48: you bump into people
    stepPerson(person, { fwd, side, run: isPressed('handbrake') || Math.hypot(stick.x, stick.y) > .92, jump: !still && isPressed('lift'), yaw: footCam.yaw + mouseLook.yaw }, dt, env);
    // traffic hitting you: knocked down (a short stumble) and the driver brakes
    person.hitWait = Math.max(0, (person.hitWait || 0) - dt);
    for (const c of inside || person.hitWait ? [] : traffic) if (c.entity.enabled && (c.speed || 0) > 4 && carTouches(c, person.x, person.z, .42)) { person.hitWait = 1; const k = Math.atan2(person.x - c.x, person.z - c.z); person.vx = Math.sin(k) * 5; person.vz = Math.cos(k) * 5; person.vy = 2.5; showBanner('Watch the traffic', '', 1.2); }
    // v110.47 melee: B / V / a click (Punch on touch) throws a punch, left and right in turn; it lands on whoever is
    // within arm's reach in front of you (grove-drive punchWalker: staggered, then knocked down; assault is a crime)
    const wantPunch = !still && (punchQueued || isPressed('boost'));
    if (!person.punch || person.punch.t < .4) punchQueued = false;   // a press late in a punch is kept for the next one
    if (person.punch) {
      const t0 = person.punch.t, slow = Math.exp(-9 * dt); person.punch.t += dt / .36; person.vx *= slow; person.vz *= slow;   // the same at any frame rate
      // turn to the target and step in to arm's reach before the punch lands (normal movement still blocks at walls and people)
      const aim = t0 < .45 ? person.punch.aim : null;
      if (aim) { const dx = aim.x - person.x, dz = aim.z - person.z, d = Math.hypot(dx, dz) || 1, turn = Math.atan2(dx, dz) - person.heading;
        person.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-18 * dt));
        if (d > 1.05) { const k = 1 - Math.exp(-14 * dt); person.vx += (dx / d * 3.4 - person.vx) * k; person.vz += (dz / d * 3.4 - person.vz) * k; } }
      if (t0 < .45 && person.punch.t >= .45) {
        const fx = Math.sin(person.heading), fz = Math.cos(person.heading); let best = null, bd = 1.5;
        for (const w of walkers) { if (!w.e.enabled && !w.rig?.root.enabled || w.rag) continue; const dx = w.x - person.x, dz = w.z - person.z, d = Math.hypot(dx, dz);
          if (d < bd && (dx * fx + dz * fz) / (d || 1) > .45) { best = w; bd = d; } }
        if (hitDefender(fx, fz)) { /* the active driver owns this punch */ }
        else if (best) { const d = Math.hypot(best.x - person.x, best.z - person.z) || 1; punchWalker?.(best, (best.x - person.x) / d, (best.z - person.z) / d, person.speed > 3.5); }
        else audioSfx?.('swing', .4);
      }
      if (person.punch.t >= 1) person.punch = null;
    } else if (wantPunch && person.y <= person.ground + .05 && !inside) { punchQueued = false; person.punch = { t: 0, side: (punchSide = punchSide === 'R' ? 'L' : 'R'), aim: punchTarget(2.1) }; }
    updateTheft(dt);
    rig.pose(person, person.ground, dt);
    // what Enter would do here
    let t = '';
    if (atCounter()) t = career.loot ? 'Stash the cash first' : career.bankWait ? 'Bank closed after alarm' : 'E · Take ' + dollars(BANK_TAKE);
    else if (inside) t = Math.hypot(person.x - IX, person.z - (IZ + ID - .6)) < 2 ? 'E: go back outside' : '';
    else if (pulled && !pulled.T.entered && atPulledCar()) t = pulled.T.want ? 'Getting in…' : seatClear(pulled.T) ? 'E · Get in (engine running)' : 'E · Get in when the seat is clear';
    else if (theft?.stage === 'fight') t = 'Owner · ' + theft.hp + ' hits left · B / Punch';
    else if (theft?.stage === 'ready') t = 'E · Hotwire';
    else if (theft?.stage === 'ignite') t = '';
    else if (atChopCounter()) t = sale() && !police.wanted ? 'E · Sell for ' + dollars(chopPayout(lastCar.obj.style.type, state.damage)) : 'E · Chop Shop counter';
    else if (near(person, garageOffice, 2.5)) t = garageOffer();
    else { const d = nearDoor(); if (d) t = 'E: go into ' + d.name; else { const n = nearestCar(); if (n) t = n.kind === 'own' || n.kind === 'abandoned' ? 'E: get in' : n.kind === 'traffic' ? 'E · Pull the driver out' : 'E · Steal this parked car'; } }
    setPrompt(t);
  }
  // third-person camera behind the person (drag / right mouse looks round); kept out of walls
  const v = new pc.Vec3();
  function placeCamera(dt) {
    const want = person.speed > .4 ? person.heading : footCam.yaw;
    if (person.speed > .4 && !mouseLook.drag && performance.now() - (mouseLook.movedAt || 0) > 2500) footCam.yaw += Math.atan2(Math.sin(want - footCam.yaw), Math.cos(want - footCam.yaw)) * Math.min(1, dt * 2.5);
    const yaw = footCam.yaw + mouseLook.yaw, el = clamp(.32 - mouseLook.pitch, -.3, 1.3), base = (person.y ?? 0) + 1.55;
    let d = footCam.dist; for (let s = .6; s <= footCam.dist; s += .3) { if (env.solid(person.x - Math.sin(yaw) * s, person.z - Math.cos(yaw) * s)) { d = Math.max(.6, s - .4); break; } }
    v.set(person.x - Math.sin(yaw) * Math.cos(el) * d, base + Math.sin(el) * d, person.z - Math.cos(yaw) * Math.cos(el) * d);
    v.y = Math.max(v.y, env.groundAt(v.x, v.z) + .3); if (inside) v.y = Math.min(v.y, IH - .2);
    camera.setPosition(v); camera.camera.fov = 60; camera.camera.nearClip = .1;
    camera.lookAt(person.x + Math.sin(yaw) * 2, base, person.z + Math.cos(yaw) * 2);
  }

  // ---------- police each frame (driving or on foot)
    function updatePolice(dt) {
    updateBoarding(dt);
    updatePulled(dt);
    const f = state.mode === 'onfoot' ? { x: person.x, z: person.z, speed: person.speed, heading: person.heading, onFoot: true } : { x: state.x, z: state.z, speed: state.speed, heading: state.heading, onFoot: false };
    if (state.place !== 'roam' || inside) { for (const u of police.units) u.rig.root.enabled = false; audioSiren?.(Infinity); return; }
    police.update(dt, f, { solid: (x, z) => raster.solid(raster.at(x, z)), spawnAt }, newUnit);
    for (const u of policePool) if (u.inUse && !police.units.includes(u)) { u.inUse = false; u.rig.root.enabled = false; }
    const blink = Math.floor(performance.now() / 180) % 2;
    for (const u of police.units) {
      u.rig.root.enabled = true; onGround(u.rig.root, u.x, u.z, u.heading);
      u.wheelTravel = (u.wheelTravel || 0) + u.speed * dt; poseRig(u.rig, { spin: u.rig.wheels.map(w => (u.wheelTravel / w.radius) % (Math.PI * 2)) });
      u.bar.setLocalScale(blink ? 1 : -1, 1, 1);
    }
    // the siren: continuous (wail far off, yelp close), louder as they near; silent once they leave
    let nd = Infinity, nu = 0; for (const u of police.units) if (!u.leaving) { nu++; nd = Math.min(nd, Math.hypot(u.x - f.x, u.z - f.z)); }
    audioSiren?.(nd < 400 ? nd : Infinity, nu, state.mode === 'driving' && state.view === 'cockpit');
    for (const e of police.events.splice(0)) {
      if (e.kind === 'wanted') showBanner('★'.repeat(e.stars), REASON[e.why] || '', 3);
      else if (e.kind === 'escaped') showBanner('Lost them', '', 2);
      else if (e.kind === 'busted') {
        const lost = career.loot;
        career.bust();
        if (activities.current?.type === 'chop') activities.fail('Busted');
        spawnFoot();
        showBanner('Busted', lost ? 'Lost ' + dollars(lost) + ' in unstashed cash' : 'Your saved cash and cars are safe', 4);
      }
    }
    if (wanted) {   // v110.73: the stars, why, and whether they can see you
      const stars = police.wanted ? '★'.repeat(police.wanted) + '☆'.repeat(5 - police.wanted) : '', info = stars ? policeStatus(police) : '', all = stars + '|' + police.why + '|' + info;
      if (wanted.dataset.shown !== all) {
        wanted.dataset.shown = all; wanted.hidden = !stars; wanted.replaceChildren(stars);
        for (const line of [police.why, info]) if (stars && line) { const small = document.createElement('small'); small.textContent = line; wanted.append(small); }
      }
    }
  }

  // waypoint route upkeep (every 2 s, and arrival)
  function updateRoute(dt) {
    if (!waypoint) return;
    const f = focus();
    if (Math.hypot(f.x - waypoint[0], f.z - waypoint[1]) < (chopWaypoint() ? 6 : arrivalRadius)) { setWaypoint(null); showBanner('Arrived', '', 1.5); return; }
    routeAt -= dt;
    if (routeAt <= 0) {
      route = routeOn(roadGraph, [f.x, f.z], chopWaypoint() ? chopShop.approach : waypoint);
      if (route && chopWaypoint()) route.push(waypoint);
      routeAt = 2;
    }
    beam.setPosition(waypoint[0], gy0(waypoint[0], waypoint[1]), waypoint[1]);
  }

  return {
    person, police, doors, setNoPolice(disabled) {
      police.setDisabled(disabled);
      if (!disabled) return;
      for (const u of policePool) { u.inUse = false; u.rig.root.enabled = false; }
      audioSiren?.(Infinity);
      if (wanted) { wanted.hidden = true; delete wanted.dataset.shown; wanted.replaceChildren(); }
    }, get lastCar() { return lastCar; }, get abandoned() { return abandoned; }, get inside() { return inside; },
    punch() { if (state.mode === 'onfoot') punchQueued = true; },
    services, get theft() { return theft; }, chopWaypoint, spawnFoot, prepareLoaner, restoreLoaner, updateDrivePrompt, interact, exitCar, ejectTo, updateFoot, placeCamera, updatePolice, updateRoute, toggleMap, drawBig, setWaypoint, get waypoint() { return waypoint; }, get route() { return route; },
    untrackChop() { cancelTheft(); setWaypoint(null); activities.fail('Chop Shop objective stopped'); },
    focus, drawRoute, drawUnits, interiorRoot: interior, crime: (k, who) => police.crime(k, who), forget: who => police.forget(who), get pulled() { return pulled; },
    // the garage resets: your own car back (a stolen one is left behind and goes)
    onGarage() { if (activities.current?.type === 'chop') activities.fail('Returned to the garage'); cancelTheft(); rig.setVisible(false); inside = null; setPrompt(''); police.clear(); for (const u of police.units) u.leaving = true;
      if (lastCar && !lastCar.obj.stolen && getPlayer() !== lastCar.obj) setPlayer(lastCar.obj);
      if (abandoned && getPlayer().stolen) { const s = getPlayer(); setPlayer(abandoned.obj); s.root.enabled = false; }
      else if (getPlayer().stolen) { const s = getPlayer(); setPlayer(garageCarRef()); s.root.enabled = false; }
      lastCar = null; abandoned = null; upright(getPlayer()); },
    unitsForPhysics: () => police.units,
    get onFoot() { return state.mode === 'onfoot'; }
  };
  function garageCarRef() { return ctx.garageCar(); }
}
