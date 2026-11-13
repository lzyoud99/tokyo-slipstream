import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach, buildWorld, laneCenters, lap, material, roadEdge, roadPose, startDistance, wrap } from './playcanvas-world.mjs';
import { buildCabin } from './playcanvas-cabin.mjs';
import { aimSun, buildAtmosphere, contactMaterial } from './playcanvas-atmosphere.mjs';
import { buildRennsport, poseRig, trafficRig, trafficStyle } from './playcanvas-vehicles.mjs';

const degrees = 180 / Math.PI;
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const byId = id => document.getElementById(id);

function vehicleMesh(app, id, paint, detail, gloss) {
  const source = globalThis.VehicleModels;
  const model = source.get(id, paint, false, detail);
  const body = new Geometry(), lights = new Geometry(), glass = new Geometry();
  for (const face of source.faces(model)) {
    if (!face.triangles.length) continue;
    const target = face.material === 'head' || face.material === 'tail' ? lights : face.material === 'glass' ? glass : body;
    const tint = source.material(model, face);
    target.polygon(face.points, tint, face.vertexNormals, face.triangles);
    if (face.twoSided) {
      target.polygon(face.points, tint, face.vertexNormals.map(n => n.map(value => -value)), face.triangles);
    }
  }
  const device = app.graphicsDevice;
  if (id === 'blk_truck') {
    const back = -model.bounds.max[2];
    for (const x of [-.88, 0, .88]) {
      body.box(x, .58, back - .022, .026, 2.58, .028, '#716c71');
      body.box(x + .14, .96, back - .038, .12, .052, .033, '#514e54');
    }
    body.box(0, .31, back - .055, 2.13, .137, .14, '#3e373f');
    body.box(0, .354, back - .137, .39, .112, .018, '#cbc2ab');
  }
  const meshes = [
    [body.mesh(device), material(gloss)], [glass.mesh(device), material(.83)],
    [lights.mesh(device), material(0, false)]
  ];
  const triangles = (body.indices.length + glass.indices.length + lights.indices.length) / 3;
  return { meshes, triangles, width: model.bounds.max[0], length: model.bounds.max[2] * 2 };
}

// Player: GT3 R Rennsport rig (body on a CG pivot, four wheel assemblies). The cabin rides on the body.
function buildPlayer(app, skyLayer) {
  const car = buildRennsport(app);
  const cabin = buildCabin(app, car.body, skyLayer);
  return { ...car, shell: car.body, cabin };
}

const trafficStyles = [
  ['truck', '#bebcc1'], ['hatch', '#c9a04c'], ['suv', '#688b84'], ['sedan', '#617389'],
  ['van', '#b3ac9e'], ['sport', '#af4e5b'], ['bus', '#9b8f83'], ['pickup', '#736777'],
  ['kei', '#9b9b74'], ['sedan', '#bfbcb5'], ['suv', '#785653'], ['hatch', '#78949c']
];

const driveKeys = {
  KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', Space: 'brake',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right'
};

function boot() {
  const canvas = byId('scene');
  const app = new pc.Application(canvas, {
    graphicsDeviceOptions: { antialias: true, alpha: false, powerPreference: 'high-performance' }
  });
  const device = app.graphicsDevice;
  if (device.gpuProfiler) device.gpuProfiler.enabled = true;
  app.scene.ambientLight = new pc.Color(.37, .30, .39);
  app.scene.fog.type = pc.FOG_LINEAR;
  app.scene.fog.color = new pc.Color(.80, .52, .47);
  app.scene.fog.start = 130;
  app.scene.fog.end = 580;

  const camera = new pc.Entity('Drive camera');
  camera.addComponent('camera', { clearColor: new pc.Color(.83, .53, .46), nearClip: .075, farClip: 620, fov: 58 });
  app.root.addChild(camera);
  const sun = new pc.Entity('Sun');
  sun.addComponent('light', { type: 'directional', color: new pc.Color(1, .79, .65), intensity: 1.33 });
  app.root.addChild(sun);
  const atmosphere = buildAtmosphere(app, attach, Geometry);   // sets ambient, fog and sky for the time of day
  aimSun(sun);
  camera.camera.clearColor = atmosphere.clearColor;
  const world = buildWorld(app);
  const player = buildPlayer(app, atmosphere.layer);
  camera.camera.layers = [atmosphere.layer.id, pc.LAYERID_WORLD, player.cabin.layer.id];
  const styles = trafficStyles.map(([type, paint]) => trafficStyle(app, type, paint));
  const contactGeometry = new Geometry();
  const contact = Array.from({ length: 16 }, (_, i) => {
    const a = i * Math.PI / 8;
    return [Math.cos(a), 0, -Math.sin(a)];
  });
  contactGeometry.polygon(contact, '#17111e');
  const contactMesh = contactGeometry.mesh(device), shadowMaterial = contactMaterial();
  shadowMaterial.blendType = pc.BLEND_NORMAL;
  shadowMaterial.depthWrite = false;
  function shadow(name, width, length) {
    const entity = attach(app, name, [[contactMesh, shadowMaterial]]);
    entity.setLocalScale(width * 1.30, 1, length * .58);
    return entity;
  }
  const playerShadow = shadow('Player contact shadow', player.width, player.length);

  const state = {
    mode: 'ready', view: 'chase', distance: startDistance, lateral: laneCenters[2],
    speed: 0, lateralVelocity: 0, steering: 0, cooldown: 0, contacts: 0, traveled: 0
  };
  const traffic = Array.from({ length: 42 }, (_, i) => {
    const lane = (i + 2) % laneCenters.length;
    const direction = lane < 2 ? -1 : 1;
    const style = styles[i % styles.length];
    const rig = trafficRig(app, style);
    return {
      rig, entity: rig.root, shadow: shadow('Traffic contact shadow', style.width, style.length),
      style, lane: laneCenters[lane], direction, speed: (direction > 0 ? 15 : 18) + (i % 4) * 1.7,
      start: wrap(startDistance + (direction > 0 ? 41 : 64) + i * 43)
    };
  });
  const keys = new Map(), touches = new Map();
  const frameTimes = [];
  const cpuTimes = [];
  let lastFrame = 0, lastHud = 0, inputAt = null, inputDelay = null, inputSamples = 0;
  let trafficCount = Number(byId('traffic').value);
  let pendingVisibilityChange = true;
  let frameDt = 0, lastHeading = null, lastLateral = 0;

  function resize() {
    const scale = Number(byId('resolution').value) * window.devicePixelRatio;
    // AppBase honors these explicit dimensions in RESOLUTION_FIXED mode.
    app.setCanvasResolution(pc.RESOLUTION_FIXED,
      Math.max(1, Math.round(canvas.clientWidth * scale)), Math.max(1, Math.round(canvas.clientHeight * scale)));
  }

  function clearInput() {
    keys.clear();
    touches.clear();
    inputAt = null;
  }

  function setMode(mode) {
    state.mode = mode;
    byId('startPanel').hidden = mode === 'driving';
    byId('stateTitle').textContent = mode === 'paused' ? 'Drive paused' : 'Drive Bayshore';
    byId('start').textContent = mode === 'paused' ? 'Resume drive' : 'Start drive';
    byId('pause').textContent = mode === 'paused' ? 'Resume · P' : 'Pause · P';
    if (mode !== 'driving') clearInput();
  }

  function reset() {
    Object.assign(state, { distance: startDistance, lateral: laneCenters[2], speed: 0, lateralVelocity: 0, steering: 0, cooldown: 0, contacts: 0, traveled: 0 });
    for (const car of traffic) car.distance = car.start;
    pendingVisibilityChange = true;
  }

  function changeCamera() {
    state.view = state.view === 'chase' ? 'cockpit' : 'chase';
    byId('camera').textContent = (state.view === 'chase' ? 'Chase' : 'Cockpit') + ' · C';
    for (const instance of player.shell.render.meshInstances) instance.visible = state.view === 'chase';
    for (const wheel of player.wheels) wheel.mount.enabled = state.view === 'chase';
    player.cabin.root.enabled = state.view === 'cockpit';
    camera.camera.fov = state.view === 'cockpit' ? 65 : 58;
  }

  const isPressed = key => {
    for (const action of keys.values()) if (action === key) return true;
    for (const action of touches.values()) if (action === key) return true;
    return false;
  };

  function place(entity, pose, facing = 0) {
    entity.setPosition(pose.x, .018, pose.z);
    entity.setEulerAngles(0, (pose.heading + facing) * degrees, 0);
  }

  function placeShadow(entity, pose) {
    entity.setPosition(pose.x, .012, pose.z);
    entity.setEulerAngles(0, pose.heading * degrees, 0);
  }

  function simulate(dt) {
    if (inputAt !== null) {
      inputDelay = Math.max(0, performance.now() - inputAt);
      inputSamples++;
      inputAt = null;
    }
    const steering = Number(isPressed('right')) - Number(isPressed('left'));
    const power = isPressed('gas') ? 12.5 : 0;
    const braking = isPressed('brake') ? 21 : 0;
    const drag = .65 + state.speed * .031;
    state.speed = clamp(state.speed + (power - braking - drag) * dt, 0, 59);
    const targetVelocity = steering * Math.min(5.7, state.speed * .49);
    state.lateralVelocity += (targetVelocity - state.lateralVelocity) * (1 - Math.exp(-8.5 * dt));
    state.steering += (steering - state.steering) * (1 - Math.exp(-7.5 * dt));
    const limit = roadEdge - player.width - .17;
    state.lateral = clamp(state.lateral + state.lateralVelocity * dt, -limit, limit);
    if (Math.abs(state.lateral) === limit && state.lateral * state.lateralVelocity > 0) state.lateralVelocity = 0;
    state.distance = wrap(state.distance + state.speed * dt);
    state.traveled += state.speed * dt;
    state.cooldown = Math.max(0, state.cooldown - dt);

    for (let i = 0; i < trafficCount; i++) {
      const car = traffic[i];
      car.distance = wrap(car.distance + dt * car.speed * car.direction);
      const dz = Math.abs(wrap(car.distance - state.distance + lap / 2) - lap / 2);
      if (state.cooldown === 0 && dz < (player.length + car.style.length) / 2 &&
          Math.abs(car.lane - state.lateral) < player.width + car.style.width) {
        state.speed *= .44;
        state.cooldown = .9;
        state.contacts++;
      }
    }
  }

  const chaseOffset = new pc.Vec3(), cockpitOffset = new pc.Vec3(), lookOffset = new pc.Vec3();
  function placeScene() {
    const p = roadPose(state.distance, state.lateral);
    place(player.root, p, -state.lateralVelocity * .026);
    placeShadow(playerShadow, p);
    if (state.view === 'cockpit') player.cabin.update(state);
    if (state.view === 'cockpit') {
      cockpitOffset.copy(player.cabin.eye);
      player.shell.getWorldTransform().transformPoint(cockpitOffset, cockpitOffset);
      camera.setPosition(cockpitOffset);
      lookOffset.set(player.cabin.eye.x, player.cabin.eye.y - .06, 38);
      player.shell.getWorldTransform().transformPoint(lookOffset, lookOffset);
      camera.lookAt(lookOffset);
    } else {
      chaseOffset.set(p.x - Math.sin(p.heading) * 7.65, 3.15, p.z - Math.cos(p.heading) * 7.65);
      camera.setPosition(chaseOffset);
      const target = roadPose(state.distance + 12.5, state.lateral * .77);
      camera.lookAt(target.x, 1.17, target.z);
    }
    const eye = camera.getPosition();
    atmosphere.sky.setPosition(eye.x, eye.y, eye.z);
    for (let i = 0; i < traffic.length; i++) {
      const car = traffic[i];
      const visible = i < trafficCount;
      if (pendingVisibilityChange) car.entity.enabled = car.shadow.enabled = visible;
      if (!visible) continue;
      const pose = roadPose(car.distance, car.lane);
      place(car.entity, pose, car.direction > 0 ? 0 : Math.PI);
      car.spin = ((car.spin || 0) + (state.mode === 'driving' ? frameDt : 0) * car.speed / car.style.wheels[0].geometry.R) % (Math.PI * 2);
      poseRig(car.rig, { spin: car.spin });
      placeShadow(car.shadow, pose);
    }
    pendingVisibilityChange = false;
  }

  function updateHud(now) {
    if (now - lastHud < 250) return;
    lastHud = now;
    const sorted = [...frameTimes].sort((a, b) => a - b);
    const avg = sorted.reduce((sum, item) => sum + item, 0) / (sorted.length || 1);
    const p95 = sorted[Math.max(0, Math.ceil(sorted.length * .95) - 1)];
    const ms = n => Number.isFinite(n) ? n.toFixed(1) + ' ms' : 'N/A';
    let sceneTriangles = world.triangles + (state.view === 'chase' ? player.triangles : player.cabin.triangles) + 14;
    for (let i = 0; i < trafficCount; i++) sceneTriangles += traffic[i].style.triangles + 14;
    const stats = app.stats;
    const cpuAvg = cpuTimes.reduce((sum, item) => sum + item, 0) / (cpuTimes.length || 1);
    byId('stats').textContent = [
      (avg ? Math.round(1000 / avg) + ' FPS' : 'Sampling FPS') + ' · p95 ' + ms(p95),
      'Frame worst ' + ms(sorted.at(-1)) + ' · CPU work ' + (avg ? Math.round(cpuAvg / avg * 100) + '%' : '—'),
      'CPU update ' + ms(stats.cpuUpdateTime) + ' / render ' + ms(stats.cpuRenderTime),
      'GPU frame  ' + ms(stats.gpuFrameTime),
      'Input → sim ' + (inputDelay === null ? '—' : ms(inputDelay)) + ' · RTT offline',
      'Scene tris ' + sceneTriangles.toLocaleString('en-US') + ' · draws ' + stats.drawCallCount,
      'Raster ' + canvas.width + ' × ' + canvas.height,
      'Traffic ' + trafficCount + ' · contacts ' + state.contacts,
      'System CPU / GPU % N/A'
    ].join('\n');
    byId('speed').value = String(Math.round(state.speed * 3.6));
  }

  function noteInput(event) {
    if (inputAt === null) inputAt = event.timeStamp;
  }

  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.target.closest?.('select')) return;
    const action = driveKeys[event.code];
    if (action) {
      if (event.code === 'Space' && event.target.closest?.('button, a')) return;
      event.preventDefault();
      if (state.mode === 'driving') {
        keys.set(event.code, action);
        if (!event.repeat) noteInput(event);
      }
    }
    if (event.repeat) return;
    if (event.code === 'KeyC') changeCamera();
    if (event.code === 'KeyP') setMode(state.mode === 'driving' ? 'paused' : 'driving');
    if (event.code === 'KeyR') reset();
  });
  window.addEventListener('keyup', event => {
    if (keys.delete(event.code)) noteInput(event);
  });
  for (const button of document.querySelectorAll('[data-drive]')) {
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      if (state.mode !== 'driving') return;
      button.setPointerCapture(event.pointerId);
      touches.set(event.pointerId, button.dataset.drive);
      noteInput(event);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, event => {
        if (touches.delete(event.pointerId)) noteInput(event);
      });
    }
  }
  window.addEventListener('blur', clearInput);
  for (const button of document.querySelectorAll('.controls button, #start')) {
    button.addEventListener('click', event => {
      if (event.detail > 0 && state.mode === 'driving') canvas.focus({ preventScroll: true });
    });
  }
  document.addEventListener('visibilitychange', () => {
    lastFrame = 0;
    frameTimes.length = 0;
    cpuTimes.length = 0;
    if (document.hidden && state.mode === 'driving') setMode('paused');
  });

  byId('start').addEventListener('click', () => setMode('driving'));
  byId('camera').addEventListener('click', changeCamera);
  byId('pause').addEventListener('click', () => setMode(state.mode === 'driving' ? 'paused' : 'driving'));
  byId('reset').addEventListener('click', reset);
  byId('traffic').addEventListener('change', event => {
    trafficCount = Number(event.target.value);
    pendingVisibilityChange = true;
  });
  byId('resolution').addEventListener('change', resize);
  const fullscreen = byId('fullscreen');
  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      fullscreen.textContent = 'Fullscreen unavailable';
    }
  });
  document.addEventListener('fullscreenchange', () => {
    fullscreen.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
    resize();
  });
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resize);

  reset();
  resize();
  placeScene();
  app.on('update', dt => {
    const now = performance.now();
    if (lastFrame) {
      frameTimes.push(now - lastFrame);
      cpuTimes.push(app.stats.cpuUpdateTime + app.stats.cpuRenderTime);
      if (frameTimes.length > 180) {
        frameTimes.shift();
        cpuTimes.shift();
      }
    }
    lastFrame = now;
    frameDt = Math.min(.05, dt);
    if (state.mode === 'driving') simulate(frameDt);
    {
      // Placeholder rig motion from the prototype's state (Codex drives poseRig from the real model later).
      const heading = roadPose(state.distance, state.lateral).heading;
      const yawRate = lastHeading === null ? 0 : Math.atan2(Math.sin(heading - lastHeading), Math.cos(heading - lastHeading)) / Math.max(frameDt, 1e-3);
      lastHeading = heading;
      const lateralAccel = state.mode === 'driving' ? state.speed * yawRate + (state.lateralVelocity - lastLateral) / Math.max(frameDt, 1e-3) : 0;
      lastLateral = state.lateralVelocity;
      player.animate(state.mode === 'driving' ? frameDt : 1e-3, { speed: state.speed, steering: state.steering, lateralAccel });
    }
    world.water.setParameter('phase', now * .001);
    atmosphere.material.setParameter('phase', now * .001);
    placeScene();
    updateHud(now);
  });
  if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') {
    globalThis.__bayshoreBench = () => ({
      ...state, lap, trafficCount, inputSamples, frameTimes: [...frameTimes],
      drawCalls: app.stats.drawCallCount, gpuMs: app.stats.gpuFrameTime,
      playerScreenX: camera.camera.worldToScreen(player.shell.getPosition()).x
    });
  }
  app.start();
}

try {
  boot();
} catch (error) {
  console.error(error);
  byId('stats').textContent = 'Renderer unavailable';
  byId('start').hidden = true;
  byId('failure').hidden = false;
  byId('failure').textContent = 'The 3D test requires WebGL 2. You can still open the legacy renderer.';
}
