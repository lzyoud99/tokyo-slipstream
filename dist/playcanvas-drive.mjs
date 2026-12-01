import { installLookSensitivity } from './camera-look.mjs';
import { bikeCockpit } from './playcanvas-bikecockpit.mjs';
import { updateJets, airborne } from './roadster-jets.mjs';
import { dev, installDevMenu } from './dev-menu.mjs';
import { boostStep } from './boost.mjs';
import { rigSuspension } from './vehicle-suspension.mjs';
import { installHud109 } from './hud109.mjs';
import { bindFullscreenButtons } from './fullscreen.mjs';
import { bindChaseView, bindDrawDistance } from './settings109.mjs';
import { buildThrusters } from './roadster-thrusters.mjs';
import * as pc from './vendor/playcanvas-2.24.1.min.mjs';
import { Geometry, attach, buildWorld } from './playcanvas-world.mjs';
import { laneCenters, nearestRoad, roadPose, startDistance } from './playcanvas-route.mjs';
import { advanceVehicle, handlingTuning, initialVehicle, saveHandlingTuning, trafficPose } from './playcanvas-physics.mjs';
import { buildCabin } from './playcanvas-cabin.mjs';
import { aimSun, buildAtmosphere, contactMaterial } from './playcanvas-atmosphere.mjs';

import { buildEffects } from './playcanvas-effects.mjs';
import { buildAudio, engineFor } from './playcanvas-audio.mjs';
import { GARAGE, PAINTS, buildCar, modelTrafficStyle, poseRig, trafficRig, trafficStyle } from './playcanvas-vehicles.mjs';
import { TRAFFIC_COLORS } from './playcanvas-traffic.mjs';
import { buildBoxTruck } from './playcanvas-truck.mjs';

const degrees = 180 / Math.PI;
const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const byId = id => document.getElementById(id);

/* Claude: the garage. The chosen car (any v109 car, its paint and special edition) is kept in localStorage;
 * changing it reloads the page so the car, cockpit and physics are rebuilt cleanly. */
const CAR_KEY = 'slipstream-playcanvas-car', BAT_KEY = 'slipstream-bat';
// The Batmobile stays hidden until "bat" is typed three times in a row (as in v109); the unlock lasts for
// this browser session (sessionStorage) so the reload that switches cars keeps it.
const batUnlocked = () => { try { return sessionStorage.getItem(BAT_KEY) === '1'; } catch { return false; } };
function chosenCar() {
  let c = {};
  try { c = JSON.parse(localStorage.getItem(CAR_KEY) || '{}') || {}; } catch {}
  if (GARAGE[c.id]?.secret && !batUnlocked()) c.id = 'rennsport';
  return { id: GARAGE[c.id] ? c.id : 'rennsport', paint: PAINTS[c.paint] ? c.paint : 'silver', special: !!c.special };
}
function garageUI(choice) {
  const car = byId('carSelect'), paint = byId('paintSelect'), special = byId('editionToggle');
  if (!car) return;
  const fill = () => { car.innerHTML = Object.entries(GARAGE).filter(([, e]) => !e.secret || batUnlocked())
    .map(([id, e]) => `<option value="${id}">${e.name}</option>`).join(''); car.value = choice.id; };
  fill();
  // developer menu (type devdevdevdevdev): unlocking all cars lists the secret one too
  installDevMenu({ onUnlockCars: () => { try { sessionStorage.setItem(BAT_KEY, '1'); } catch {} fill(); } });
  let typed = '';
  addEventListener('keydown', event => {
    if (event.key.length !== 1) return;
    typed = (typed + event.key.toLowerCase()).slice(-9);
    if (typed === 'batbatbat' && !batUnlocked()) {
      try { sessionStorage.setItem(BAT_KEY, '1'); } catch {}
      fill(); byId('stateTitle').textContent = 'Batmobile unlocked';
    }
  });
  paint.innerHTML = Object.keys(PAINTS).map(k => `<option value="${k}">${k[0].toUpperCase() + k.slice(1)}</option>`).join('');
  car.value = choice.id; paint.value = choice.paint; special.checked = choice.special;
  const edition = globalThis.VehicleModels?.editions?.[choice.id];
  special.closest('label').hidden = choice.id === 'rennsport' || !edition || GARAGE[choice.id].noEdition;
  if (edition) byId('editionName').textContent = GARAGE[choice.id].editionName || edition.name;
  paint.closest('label').hidden = choice.id === 'rennsport' || choice.special;
  const save = () => {
    try { localStorage.setItem(CAR_KEY, JSON.stringify({ id: car.value, paint: paint.value, special: special.checked })); } catch {}
    location.reload();
  };
  car.addEventListener('change', save); paint.addEventListener('change', save); special.addEventListener('change', save);
}

/* Claude: first person on a bike is the rider's helmet view: no cabin, the bike's tank, bars and screen
 * below; the rider model hides while you are in it. Same interface as the car cabin. */
function bikeView(app, bike) { return bikeCockpit(app, bike); }   // playcanvas-bikecockpit.mjs

function buildPlayer(app, skyLayer) {
  const choice = chosenCar();
  garageUI(choice);
  const car = buildCar(app, { ...choice, detail: 2 });
  if (car.bike) return { ...car, cabin: bikeView(app, car), wheelbase: Math.abs(car.wheels[0].center[2] - car.wheels[1].center[2]) };
  const cabin = buildCabin(app, car.body, skyLayer, { cockpitShell: car.cockpitShell, cockpitOuter: car.cockpitOuter, mirrorGlass: car.mirrorGlass,
    fit: car.carId === 'rennsport' ? null : car.fit, openTop: car.openTop,
    v109: car.carId === 'rennsport' ? null : { model: car.carId, special: !!car.special } });   // Claude: each car's own v109 interior   // Claude: enlarged mirror glass for the live feeds; cockpit fitted to the car
  const baseView = cabin.setView.bind(cabin); cabin.setView = on => { baseView(on); car.setCockpitGlass?.(on); };   // v110.47: clear door glass from inside
  const axles = car.wheels.map(wheel => wheel.center[2]);
  return { ...car, cabin, wheelbase: Math.max(...axles) - Math.min(...axles) };
}

// v109 Bayshore lineup and colour mix (names from the legacy TRAFFIC_COLORS table).
// Claude: realistic traffic. Street cars are the detailed VehicleModels models; 'sport' traffic is drawn from
// the garage (standard paint); the box truck is the detailed model in playcanvas-truck.mjs.
const trafficStyles = [
  ['truck', 'crimson'], ['hatch', 'mustard'], ['suv', 'teal'], ['sedan', 'navy'],
  ['van', 'pearl'], ['sport', 'crimson', 'supra'], ['bus', 'beige'], ['pickup', 'graphite'],
  ['kei', 'mint'], ['sedan', 'silver'], ['suv', 'maroon'], ['hatch', 'sky'],
  ['sedan', 'graphite'], ['sport', 'orange', 'corvette'], ['suv', 'pearl'], ['sport', 'navy', 'amg'],
  ['van', 'sand'], ['truck', 'navy'], ['sedan', 'crimson'], ['sport', 'silver', 'gtr'], ['hatch', 'forest']
];
function makeTrafficStyle(app, [type, paint, modelId]) {
  if (type === 'truck') {                                   // detailed box truck (playcanvas-truck.mjs)
    const c = TRAFFIC_COLORS[paint] || paint, stripe = ['#2f7f8f', '#b8323c', '#2c3e5e'][paint.length % 3];
    return modelTrafficStyle(app, type, c, 'box_truck', { near: buildBoxTruck(c, 1, stripe), far: buildBoxTruck(c, 0, stripe) });
  }
  return modelTrafficStyle(app, type, TRAFFIC_COLORS[paint] || paint, modelId);
}

const driveKeys = {
  // Shift drifts (handbrake) on every car; Space lifts the Roadster on its jets (v109) and is the handbrake on the rest
  KeyW: 'gas', ArrowUp: 'gas', KeyS: 'reverse', ArrowDown: 'reverse', Space: 'lift', ShiftLeft: 'handbrake', ShiftRight: 'handbrake',
  KeyA: 'left', ArrowLeft: 'arrowLeft', KeyD: 'right', ArrowRight: 'arrowRight',
  KeyQ: 'lookLeft', KeyE: 'lookRight', KeyB: 'boost'   // B: boost (v109 overboost; the Roadster's cold-gas thrust)
};
const freeKeys = {
  KeyW: 'freeForward', KeyS: 'freeBack', KeyA: 'freeLeft', KeyD: 'freeRight',
  KeyQ: 'freeDown', KeyE: 'freeUp', ArrowDown: 'freeDown', ArrowUp: 'freeUp',
  ShiftLeft: 'freeFast', ShiftRight: 'freeFast'
};

function boot() {
  const { scale: lookSensitivity, vertical: lookY } = installLookSensitivity();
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
  camera.addComponent('camera', { clearColor: new pc.Color(.83, .53, .46), nearClip: .075, farClip: 900, fov: 58 });
  bindDrawDistance(camera.camera);
  app.root.addChild(camera);
  const sun = new pc.Entity('Sun');
  sun.addComponent('light', { type: 'directional', color: new pc.Color(1, .79, .65), intensity: 1.33 });

  app.root.addChild(sun);
  const atmosphere = buildAtmosphere(app, attach, Geometry);
  aimSun(sun);
  camera.camera.clearColor = atmosphere.clearColor;
  const world = buildWorld(app);
  const player = buildPlayer(app, atmosphere.layer);
  camera.camera.layers = [atmosphere.layer.id, pc.LAYERID_WORLD, player.cabin.layer.id];
  const styles = trafficStyles.map(spec => makeTrafficStyle(app, spec));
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
  const effects = buildEffects(app, { camera });
  const audio = buildAudio(engineFor(player.carId, player.special));
  const hud109 = installHud109(); let lastThrusters = null;   // Claude: each car's own v109 engine (verbatim)
  const playerShadow = shadow('Player contact shadow', player.width, player.length);

  const state = {
    mode: 'ready', view: 'chase', ...initialVehicle(roadPose(startDistance, laneCenters[2]))
  };
  const traffic = Array.from({ length: 42 }, (_, i) => {
    const lane = (i + 2) % laneCenters.length;
    const direction = lane < 2 ? -1 : 1;
    const style = styles[i % styles.length];
    const slot = Math.floor(i / laneCenters.length);
    const rig = trafficRig(app, style);
    return {
      rig, entity: rig.root, shadow: shadow('Traffic contact shadow', style.width, style.length),
      style, width: style.width, length: style.length, lane: laneCenters[lane], direction,
      speed: (direction > 0 ? 16 : 19) + (lane % 2) * 2,
      start: startDistance + (i % 2 === 0 ? 42 : 67) + (slot % 2 ? -1 : 1) * Math.ceil(slot / 2) * 103
    };
  });
  const keys = new Map(), touches = new Map(), pointers = new Map();
  let pinch = null;
  const free = { enabled: false, yaw: 0, pitch: 0, position: new pc.Vec3() };
  const stick = { id: null, x: 0, y: 0 };
  const joystick = byId('driveStick');
  let lookDrag = null;
  // Right mouse button held + move: change the view angle in chase and cockpit views. The view eases back
  // to straight ahead about a second after the button is released.
  const mouseLook = { yaw: 0, pitch: 0, drag: null, releasedAt: 0 };
  let cockpitLookYaw = 0;
  const frameTimes = [];
  const cpuTimes = [];
  let lastFrame = 0, lastHud = 0, inputAt = null, inputDelay = null, inputSamples = 0;
  let trafficCount = Number(byId('traffic').value);
  let activeTraffic = traffic.slice(0, trafficCount);
  // v109 tuning sliders, same ranges, mappings and readouts as the legacy game; values are shared with it.
  {
    const T = handlingTuning, clampS = v => Math.max(-1, Math.min(1, v));
    const sensFromS = s => 10 * Math.pow(10, s), sFromSens = v => clampS(Math.log10(v / 10));
    const rampFromS = s => s >= 0 ? -3 + 4 * s : -3 + 6 * s, sFromRamp = r => clampS(r >= -3 ? (r + 3) / 4 : (r + 3) / 6);
    const fmt = d => (d < 1 ? d.toFixed(2) : d.toFixed(1)).replace(/\.?0+$/, '');
    const sens = byId('steeringSlider'), ramp = byId('steerRampSlider'), brake = byId('brakeSlider');
    const drift = byId('driftSlider'), spin = byId('spinSlider');
    const word = v => v < .05 ? 'OFF' : v < .3 ? 'LOW' : v < .45 ? 'MILD' : v < .56 ? 'DEFAULT' : v < .8 ? 'LOOSE' : 'WILD';
    const show = () => {
      const d = T.steeringSensitivity / 10, r = sFromRamp(T.steerRamp);
      byId('steeringSettingValue').value = fmt(d) + '× · ' + (d < .3 ? 'VERY LOW' : d < .75 ? 'LOW' : d < 1.35 ? 'DEFAULT' : d < 3.5 ? 'HIGH' : 'EXTREME');
      byId('steerRampValue').value = fmt(Math.pow(10, -r)) + '× · ' + (r < -.6 ? 'EXTREME' : r < -.15 ? 'SNAPPIER' : r < .15 ? 'DEFAULT' : r < .6 ? 'SMOOTH' : 'GRADUAL');
      byId('driftSettingValue').value = Math.round(T.driftSensitivity * 100) + '% · ' + word(T.driftSensitivity);
      byId('spinSettingValue').value = Math.round(T.spinSensitivity * 100) + '% · ' + word(T.spinSensitivity);
      byId('brakeSettingValue').value = Math.round(T.brakeForce * 100) + '% · ' + (T.brakeForce < .8 ? 'SOFT' : T.brakeForce > 1.6 ? 'RACE' : 'STOCK');
    };
    sens.value = String(sFromSens(T.steeringSensitivity)); ramp.value = String(sFromRamp(T.steerRamp)); brake.value = String(T.brakeForce);
    sens.addEventListener('input', () => { T.steeringSensitivity = sensFromS(clampS(sens.valueAsNumber)); show(); saveHandlingTuning(); });
    ramp.addEventListener('input', () => { T.steerRamp = rampFromS(clampS(ramp.valueAsNumber)); show(); saveHandlingTuning(); });
    drift.value = String(T.driftSensitivity); spin.value = String(T.spinSensitivity);
    drift.addEventListener('input', () => { T.driftSensitivity = drift.valueAsNumber; show(); saveHandlingTuning(); });
    spin.addEventListener('input', () => { T.spinSensitivity = spin.valueAsNumber; show(); saveHandlingTuning(); });
    brake.addEventListener('input', () => { T.brakeForce = brake.valueAsNumber; show(); saveHandlingTuning(); });
    show();
  }
  const drivingBar = document.querySelector('.driving');
  const syncDrivingHeight = () => {
    document.body.style.setProperty('--driving-height', drivingBar.offsetHeight + 'px');
  };
  new ResizeObserver(syncDrivingHeight).observe(drivingBar);
  syncDrivingHeight();

  function resize() {
    const scale = Number(byId('resolution').value) * window.devicePixelRatio;
    // AppBase honors these explicit dimensions in RESOLUTION_FIXED mode.
    app.setCanvasResolution(pc.RESOLUTION_FIXED,
      Math.max(1, Math.round(canvas.clientWidth * scale)), Math.max(1, Math.round(canvas.clientHeight * scale)));
  }

  function clearInput() {
    pinch = null;
    keys.clear();
    touches.clear();
    pointers.clear();
    stick.id = null;
    setStick(0, 0);
    lookDrag = null;
    mouseLook.drag = null;
    inputAt = null;
  }
  const help = byId('helpModal');
  help.addEventListener('game-overlay-open', clearInput);

  function setMode(mode) {
    state.mode = mode;
    document.body.classList.toggle('game-active', mode === 'driving' || (free.enabled && mode !== 'paused'));
    document.body.classList.toggle('game-paused', mode === 'paused');
    byId('startPanel').hidden = mode === 'driving' || (free.enabled && mode !== 'paused');
    byId('stateTitle').textContent = mode === 'paused' ? 'Streets on hold' : 'Drive Bayshore';
    byId('start').textContent = mode === 'paused' ? 'Resume drive' : 'Start drive';
    byId('pause').textContent = 'Pause · Esc';
    if (mode !== 'driving') clearInput();
    if (mode === 'paused' && help.hidden) byId('start').focus({ preventScroll: true });
  }
  const pause = () => { if (state.mode === 'driving' || (free.enabled && state.mode !== 'paused')) setMode('paused'); };

  function reset() {
    chaseYaw = null;   // Claude: snap the trailing chase camera
    if (free.enabled) toggleFreeCamera();
    Object.assign(state, initialVehicle(roadPose(startDistance, laneCenters[2])), { contactGrace: 0 });
    for (const car of traffic) {
      car.distance = car.start;
      car.dynamic = false; car.recover = false; car.stoppedFor = 0; car.stunned = 0; car.sliding = 0; car.w = 0;
      if (car.cruise !== undefined) car.speed = car.cruise;
      car.wheelTravel = 0;
      trafficPose(car);
    }
    world.update(startDistance, true);
    effects.clear();
    player.repair?.();   // reset repairs the car (initialVehicle clears damage and alignment)
  }

  function changeCamera() {
    if (free.enabled) { toggleFreeCamera(); return; }
    pinch = null;
    keys.delete('KeyQ');
    keys.delete('KeyE');
    state.view = state.view === 'chase' ? 'cockpit' : 'chase';
    byId('camera').textContent = (state.view === 'chase' ? 'Chase' : 'Cockpit') + ' · C';
    // The shell stays visible from inside (its inner faces form the pillars, roof and doors); the cabin swaps
    // in the window-cut shell and enables the interior and the live mirror feeds.
    player.cabin.setView(state.view === 'cockpit');
    camera.camera.fov = state.view === 'cockpit' ? cockpitFov : 58;
  }

  function toggleFreeCamera() {
    clearInput();
    free.enabled = !free.enabled;
    setMode(state.mode);
    document.body.classList.toggle('freecam', free.enabled);
    byId('freeCamera').setAttribute('aria-pressed', String(free.enabled));
    byId('freeCameraHint').hidden = !free.enabled;
    const pedals = document.querySelector('.touch-pedals');
    pedals.querySelector('[data-drive=gas]').textContent = free.enabled ? '↑ Up' : 'Gas';
    pedals.querySelector('[data-drive=reverse]').textContent = free.enabled ? '↓ Down' : 'Brake / R';
    joystick.setAttribute('aria-label', free.enabled ? 'Free camera movement joystick' : 'Driving joystick');
    if (free.enabled) {
      free.position.copy(camera.getPosition());
      const direction = camera.forward;
      free.yaw = Math.atan2(direction.x, direction.z);
      free.pitch = Math.asin(Math.max(-1, Math.min(1, direction.y)));
      player.cabin.setView(false);
      camera.camera.fov = 60;
    } else {
      player.cabin.setView(state.view === 'cockpit');
      camera.camera.fov = state.view === 'cockpit' ? cockpitFov : 58;
    }
  }

  function setStick(x, y) {
    stick.x = x;
    stick.y = y;
    joystick.style.setProperty('--stick-x', x * 28 + 'px');
    joystick.style.setProperty('--stick-y', y * -28 + 'px');
  }

  function readStick(touch) {
    const rect = joystick.getBoundingClientRect();
    const radius = rect.width * .36;
    const x = (touch.clientX - rect.left - rect.width / 2) / radius;
    const y = (rect.top + rect.height / 2 - touch.clientY) / radius;
    const length = Math.hypot(x, y);
    const strength = Math.max(0, Math.min(1, (length - .08) / .92));
    setStick(length ? x / length * strength : 0, length ? y / length * strength : 0);
  }

  const isPressed = key => {
    for (const action of keys.values()) if (action === key) return true;
    for (const action of touches.values()) if (action === key) return true;
    for (const action of pointers.values()) if (action === key) return true;
    return false;
  };

  function place(entity, pose, facing = 0) {
    const j = pose === state ? state.jet : null;
    entity.setPosition(pose.x, .018 + (j ? j.alt : 0), pose.z);
    entity.setEulerAngles(0, (pose.heading + facing) * degrees, j ? j.roll * degrees : 0);   // up on the jets: height and roll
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
    const route = nearestRoad(state.x, state.z);
    for (const car of activeTraffic) {
      const offset = car.distance - route.distance;
      if (Math.abs(offset) > 560) {
        car.distance -= Math.sign(offset) * 1120;
        // A recycled car (wreck or not) re-enters as ordinary traffic in its lane.
        car.dynamic = false; car.recover = false; car.stoppedFor = 0; car.stunned = 0; car.sliding = 0; car.w = 0;
        if (car.cruise !== undefined) car.speed = car.cruise;
        trafficPose(car);
      }
    }
    const jets = player.carId === 'roadster'; document.body.classList.toggle('has-jets', jets);
    const jetArrows = jets && (isPressed('lift') || airborne(state));
    const gasIn = isPressed('gas') ? 1 : Math.max(0, stick.y), hbIn = isPressed('handbrake') || (!jets && isPressed('lift'));
    const lit = boostStep(state, isPressed('boost') && gasIn > 0 && !hbIn, dt, jets);
    advanceVehicle(state, {
      boost: lit, rocket: jets,
      steer: Math.max(-1, Math.min(1, Number(isPressed('right') || (!jetArrows && isPressed('arrowRight'))) - Number(isPressed('left') || (!jetArrows && isPressed('arrowLeft'))) + stick.x)),
      gas: isPressed('gas') ? 1 : Math.max(0, stick.y),
      brake: isPressed('brake'), handbrake: isPressed('handbrake') || (!jets && isPressed('lift')),
      reverse: isPressed('reverse') ? 1 : Math.max(0, -stick.y)
    }, player, activeTraffic, dt, world.obstacles(route.distance));
    // the Roadster's jets: Space lifts, Q/E (and the arrows while up) roll; it passes over traffic when high enough
    if (jets && dev.infiniteBoost && state.jet) state.jet.fuel = 100;
    if (jets) updateJets(state, { lift: isPressed('lift'), thrust: lit, roll: Number(isPressed('lookRight') || (jetArrows && isPressed('arrowRight'))) - Number(isPressed('lookLeft') || (jetArrows && isPressed('arrowLeft'))) }, dt);
    else state.jet = null;
  }

  const chaseOffset = new pc.Vec3(), cockpitOffset = new pc.Vec3(), lookOffset = new pc.Vec3();
  const occlusionTarget = new pc.Vec3();
  let chaseDistance = 7.9, cockpitFov = 76;
  let chaseElevation = .25;
  bindChaseView((distance, elevation) => { chaseDistance = distance; chaseElevation = elevation; });
  function zoomCamera(scale) {
    if (state.view === 'cockpit') {
      cockpitFov = Math.max(42, Math.min(98, cockpitFov * scale));
      camera.camera.fov = cockpitFov;
    } else {
      chaseDistance = Math.max(4.5, Math.min(16, chaseDistance * scale));
    }
  }
  let viewRoll = 0, lastRollAt = 0, chaseYaw = null, lastChaseAt = 0;   // Claude: chaseYaw trails the heading (v109 feel)
  function moveFreeCamera(dt) {
    const forward = Number(isPressed('freeForward')) - Number(isPressed('freeBack')) + stick.y;
    const sideways = Number(isPressed('freeRight')) - Number(isPressed('freeLeft')) + stick.x;
    const vertical = Number(isPressed('freeUp') || isPressed('gas')) - Number(isPressed('freeDown') || isPressed('reverse'));
    const step = (isPressed('freeFast') ? 66 : 24) * dt / Math.max(1, Math.hypot(forward, sideways, vertical));
    const sin = Math.sin(free.yaw), cos = Math.cos(free.yaw);
    free.position.x += (forward * sin - sideways * cos) * step;
    free.position.z += (forward * cos + sideways * sin) * step;
    free.position.y = Math.max(.25, Math.min(250, free.position.y + vertical * step));
  }
  function placeScene(dt = 0) {
    const cockpitActive = state.view === 'cockpit' && !free.enabled;
    const lookDirection = player.carId === 'roadster' && (isPressed('lift') || airborne(state)) ? 0 : Number(isPressed('lookLeft')) - Number(isPressed('lookRight'));   // Q/E roll the jets instead
    const lookTarget = cockpitActive && !mouseLook.drag ? lookDirection * 75 : 0;
    cockpitLookYaw += (lookTarget - cockpitLookYaw) * (1 - Math.exp(-3 * Math.min(dt, .05)));
    if (!mouseLook.drag && (mouseLook.yaw || mouseLook.pitch) && performance.now() - mouseLook.releasedAt > 900) {
      mouseLook.yaw = Math.atan2(Math.sin(mouseLook.yaw), Math.cos(mouseLook.yaw)) * .9; mouseLook.pitch *= .9;
      if (Math.abs(mouseLook.yaw) < .002 && Math.abs(mouseLook.pitch) < .002) mouseLook.yaw = mouseLook.pitch = 0;
    }
    // Depth precision: a 0.3 m near plane outside the car (facades and glass stop flickering); close inside.
    camera.camera.nearClip = state.view === 'cockpit' ? .05 : .3;
    const p = state;
    place(player.root, p);
    player.setBrake?.(state.mode === 'driving' && (isPressed('handbrake') || (isPressed('reverse') && state.speed > .5) || isPressed('brake')));
    placeShadow(playerShadow, p);
    player.setTreads?.(state.wheelTravel || 0);   // Claude: RaptorTrax tread belts
    const sus = rigSuspension(player, state, dt, { base: state.jet ? state.jet.alt : 0, flying: airborne(state) });   // v110.39 suspension
    poseRig(player, sus ? { steer: state.wheelAngle, roll: sus.roll, pitch: sus.pitch, heave: sus.heave, travel: sus.travel,
      spin: player.wheels.map(wheel => ((wheel.front ? state.wheelTravel : (state.rearTravel ?? state.wheelTravel)) / wheel.radius) % (Math.PI * 2)) } : {
      steer: state.wheelAngle, roll: airborne(state) ? 0 : state.roll, pitch: state.pitch, heave: state.suspension,
      spin: player.wheels.map(wheel => ((wheel.front ? state.wheelTravel : (state.rearTravel ?? state.wheelTravel)) / wheel.radius) % (Math.PI * 2))   // locked rears stop
    });
    player.ride?.(dt, { speed: state.speed, lean: state.roll || 0 });
    if (free.enabled) {
      camera.setPosition(free.position);
      const distance = Math.cos(free.pitch);
      camera.lookAt(free.position.x + Math.sin(free.yaw) * distance, free.position.y + Math.sin(free.pitch),
        free.position.z + Math.cos(free.yaw) * distance);
    } else if (state.view === 'cockpit') {
      player.cabin.update({ ...state, speed: Math.abs(state.speed), gas: isPressed('gas'), brake: isPressed('brake') || isPressed('handbrake') });
      cockpitOffset.copy(player.cabin.eye);
      player.body.getWorldTransform().transformPoint(cockpitOffset, cockpitOffset);
      camera.setPosition(cockpitOffset);
      lookOffset.set(player.cabin.eye.x, player.cabin.eye.y - (player.cabin.lookDrop ?? .06), 38);
      player.body.getWorldTransform().transformPoint(lookOffset, lookOffset);
      camera.lookAt(lookOffset);
      // v109 first-person tilt: the view rolls with 60% of the body roll, smoothed (rate 4).
      const nowRoll = performance.now(), rollDt = Math.min(.05, (nowRoll - (lastRollAt || nowRoll)) / 1000); lastRollAt = nowRoll;
      viewRoll += (state.roll * (player.cabin.viewRollShare ?? .6) - viewRoll) * (1 - Math.exp(-4 * rollDt));
      camera.rotateLocal(0, 0, -viewRoll * 180 / Math.PI);
      // Right-drag looks around the cabin (head turn up to 150 degrees each way, up and down).
      if (mouseLook.yaw || mouseLook.pitch) { camera.rotateLocal(0, mouseLook.yaw * 180 / Math.PI, 0); camera.rotateLocal(mouseLook.pitch * 180 / Math.PI, 0, 0); }   // full turn, up and down
      if (Math.abs(cockpitLookYaw) > .01) camera.rotateLocal(0, cockpitLookYaw, 0);
    } else {
      // Right-drag orbits the chase camera all the way round the car, from below to straight overhead.
      // Claude: the camera trails the car's heading (rate 3.5) instead of being locked to it, so the car visibly
      // turns in and leans into corners as in v109, where the view stays with the road. Snaps after a reset.
      const nowC = performance.now(), cdt = Math.min(.1, (nowC - (lastChaseAt || nowC)) / 1000); lastChaseAt = nowC;
      if (chaseYaw === null || cdt === 0) chaseYaw = p.heading;
      const dYaw = Math.atan2(Math.sin(p.heading - chaseYaw), Math.cos(p.heading - chaseYaw));
      chaseYaw = Math.abs(dYaw) > 1.2 ? p.heading - Math.sign(dYaw) * 1.2 : chaseYaw + dYaw * (1 - Math.exp(-3.5 * cdt));
      const yaw = chaseYaw + mouseLook.yaw, R = chaseDistance, elev = Math.max(-1.45, Math.min(1.5, chaseElevation - mouseLook.pitch));
      const jy = state.jet ? state.jet.alt : 0;                 // the camera rises with the Roadster on its jets
      const height = Math.max(.3, jy + 1.17 + Math.sin(elev) * R);
      chaseOffset.set(p.x - Math.sin(yaw) * Math.cos(elev) * R, height, p.z - Math.cos(yaw) * Math.cos(elev) * R);
      camera.setPosition(chaseOffset);
      // Look past the car in the direction of view; when looking back at it or from above, aim at the car.
      const ahead = 12.5 * Math.max(0, Math.cos(mouseLook.yaw)) * Math.max(0, Math.cos(mouseLook.pitch * 1.6));
      const target = { x: p.x + Math.sin(yaw) * ahead, z: p.z + Math.cos(yaw) * ahead };
      if (elev > 1.45) camera.lookAt(target.x, jy + 1.17, target.z + .001); else camera.lookAt(target.x, jy + 1.17, target.z);
    }
    const eye = camera.getPosition();
    if (state.view === 'chase' && !free.enabled) {
      occlusionTarget.set(p.x, .75 + (p.suspension || 0), p.z);
      world.updateBuildingVisibility(eye, occlusionTarget);
    } else {
      world.updateBuildingVisibility();
    }
    atmosphere.sky.setPosition(eye.x, eye.y, eye.z);
    for (let i = 0; i < traffic.length; i++) {
      const car = traffic[i];
      const visible = i < trafficCount;
      car.entity.enabled = car.shadow.enabled = visible;
      if (!visible) continue;
      const pose = car;
      place(car.entity, pose);
      car.rig.lod?.(Math.hypot(pose.x - camera.getPosition().x, pose.z - camera.getPosition().z));   // wheel detail by distance (visual)
      poseRig(car.rig, { spin: car.rig.wheels.map(wheel => (car.wheelTravel / wheel.radius) % (Math.PI * 2)) });
      placeShadow(car.shadow, pose);
      car.rig.setBrake?.(!!car.braking || !!car.dynamic);
    }

  }

  function updateHud(now) {
    if (now - lastHud < 250) return;
    lastHud = now;
    const sorted = [...frameTimes].sort((a, b) => a - b);
    const avg = sorted.reduce((sum, item) => sum + item, 0) / (sorted.length || 1);
    const p95 = sorted[Math.max(0, Math.ceil(sorted.length * .95) - 1)];
    const ms = n => Number.isFinite(n) ? n.toFixed(1) + ' ms' : 'N/A';
    let sceneTriangles = world.triangles + (state.view === 'chase' ? player.triangles : player.cabin.triangles) + 14;
    for (let i = 0; i < trafficCount; i++) sceneTriangles += traffic[i].rig.triangles + 14;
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
    byId('speed').value = (state.speed < -.15 ? 'R ' : '') + String(Math.round(Math.abs(state.speed) * 3.6));
  }

  function noteInput(event) {
    if (inputAt === null) inputAt = event.timeStamp;
  }

  window.addEventListener('keydown', event => {
    if (event.code === 'Escape') { if (!event.repeat) pause(); return; }
    if (!help.hidden || event.ctrlKey || event.altKey || event.metaKey || event.target.closest?.('select, input')) return;
    if (state.mode === 'paused') {
      if (event.code === 'KeyP' && !event.repeat) setMode('driving');
      return;
    }
    if (event.code === 'KeyF' && !event.repeat) {
      event.preventDefault();
      toggleFreeCamera();
      return;
    }
    const action = (free.enabled ? freeKeys : driveKeys)[event.code];
    if (!free.enabled && state.mode === 'ready' && action === 'gas' && !event.repeat) setMode('driving');
    if (!free.enabled && state.view !== 'cockpit' && (action === 'lookLeft' || action === 'lookRight')) return;
    if (action) {
      if (event.code === 'Space' && event.target.closest?.('button, a') && state.mode !== 'driving') return;   // driving: Space is the game's
      event.preventDefault();
      if (free.enabled || state.mode === 'driving') {
        keys.set(event.code, action);
        if (!event.repeat) noteInput(event);
      }
    }
    if (event.repeat) return;
    if (event.code === 'KeyC') changeCamera();
    if (event.code === 'KeyM') { audio.start(); audio.toggleMute(); showSound(); }
    audio.start();
    if (event.code === 'KeyP') setMode(state.mode === 'driving' ? 'paused' : 'driving');
    if (event.code === 'KeyR') reset();
  });
  window.addEventListener('keyup', event => {
    if (keys.delete(event.code)) noteInput(event);
  });
  const touchControls = document.querySelector('.touch');
  touchControls.addEventListener('touchstart', event => {
    const button = event.target.closest('[data-drive]');
    if (!help.hidden || (!button && !joystick.contains(event.target)) || (!free.enabled && state.mode !== 'driving')) return;
    event.preventDefault();
    for (const touch of event.changedTouches) {
      if (button) touches.set(touch.identifier, button.dataset.drive);
      else if (stick.id === null) {
        stick.id = touch.identifier;
        readStick(touch);
      }
    }
    noteInput(event);
  }, { passive: false });

  // A finger can leave the button or be canceled by the browser. Use the
  // document's remaining touches instead of depending on button capture.
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
    window.addEventListener(type, event => {
      if (!touches.size && stick.id === null) return;
      const live = new Set(Array.from(event.touches, touch => touch.identifier));
      if (stick.id !== null) {
        const canceled = type === 'touchcancel' && Array.from(event.changedTouches).some(touch => touch.identifier === stick.id);
        if (!live.has(stick.id) || canceled) {
          stick.id = null;
          setStick(0, 0);
          noteInput(event);
        } else if (type === 'touchmove') {
          const touch = Array.from(event.changedTouches).find(finger => finger.identifier === stick.id);
          if (touch) readStick(touch);
        }
      }
      for (const id of touches.keys()) {
        if (!live.has(id) && touches.delete(id)) noteInput(event);
      }
      if (type === 'touchcancel') {
        for (const touch of event.changedTouches) {
          if (touches.delete(touch.identifier)) noteInput(event);
        }
      }
    }, { capture: true, passive: true });
  }

  for (const button of touchControls.querySelectorAll('[data-drive]')) {
    button.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch' || event.button !== 0) return;
      event.preventDefault();
      if (!free.enabled && state.mode !== 'driving') return;
      try { button.setPointerCapture(event.pointerId); } catch {}
      pointers.set(event.pointerId, button.dataset.drive);
      noteInput(event);
    });
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointermove', 'pointerout']) {
    window.addEventListener(type, event => {
      if (event.pointerType === 'touch') return;
      if (type === 'pointermove' && event.buttons !== 0) return;
      if (type === 'pointerout' && event.relatedTarget) return;
      if (pointers.delete(event.pointerId)) noteInput(event);
    }, { capture: true });
  }
  window.addEventListener('blur', clearInput);
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('wheel', event => {
    if (free.enabled || event.deltaY === 0) return;
    event.preventDefault();
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1);
    zoomCamera(Math.exp(Math.max(-.25, Math.min(.25, pixels * .0015))));
  }, { passive: false });
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
    canvas.addEventListener(type, event => {
      if (free.enabled || event.targetTouches.length !== 2 || type === 'touchcancel') {
        pinch = null;
        return;
      }
      const [a, b] = Array.from(event.targetTouches).sort((left, right) => left.identifier - right.identifier);
      const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (type === 'touchmove' && distance >= 8 && pinch?.distance >= 8 &&
          pinch.a === a.identifier && pinch.b === b.identifier && pinch.view === state.view) {
        event.preventDefault();
        zoomCamera(pinch.distance / distance);
      }
      pinch = { a: a.identifier, b: b.identifier, distance, view: state.view };
    }, { passive: false });
  }
  canvas.addEventListener('pointerdown', event => {
    if (!help.hidden) return;
    if (event.button === 2 && !free.enabled) {
      mouseLook.drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      try { canvas.setPointerCapture(event.pointerId); } catch {}
      event.preventDefault();
      return;
    }
    if (!free.enabled || lookDrag || event.button !== 0) return;
    lookDrag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    try { canvas.setPointerCapture(event.pointerId); } catch {}
  });
  window.addEventListener('pointermove', event => {
    if (mouseLook.drag && mouseLook.drag.id === event.pointerId) {
      if (!(event.buttons & 2)) { mouseLook.drag = null; mouseLook.releasedAt = performance.now(); return; }
      // Move the mouse the way you want the view to turn: right turns the view right, up looks up.
      mouseLook.yaw -= (event.clientX - mouseLook.drag.x) * .006 * lookSensitivity();   // unlimited: keep turning to go all the way round
      mouseLook.pitch = Math.max(-1.7, Math.min(1.5, mouseLook.pitch - (event.clientY - mouseLook.drag.y) * .005 * lookSensitivity() * lookY()));
      mouseLook.drag.x = event.clientX; mouseLook.drag.y = event.clientY;
      return;
    }
    if (!lookDrag || lookDrag.id !== event.pointerId) return;
    if (event.pointerType === 'mouse' && !event.buttons) { lookDrag = null; return; }
    free.yaw -= (event.clientX - lookDrag.x) * .005 * lookSensitivity();
    free.pitch = Math.max(-1.45, Math.min(1.45, free.pitch - (event.clientY - lookDrag.y) * .005 * lookSensitivity() * lookY()));
    lookDrag.x = event.clientX;
    lookDrag.y = event.clientY;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    window.addEventListener(type, event => {
      if (lookDrag?.id === event.pointerId) lookDrag = null;
      if (mouseLook.drag?.id === event.pointerId) { mouseLook.drag = null; mouseLook.releasedAt = performance.now(); }
    }, { capture: true });
  }
  window.addEventListener('pagehide', clearInput);
  screen.orientation?.addEventListener('change', clearInput);
  for (const button of document.querySelectorAll('.controls button, #start')) {
    button.addEventListener('click', event => {
      if (event.detail > 0 && state.mode === 'driving') canvas.focus({ preventScroll: true });
    });
  }
  document.addEventListener('visibilitychange', () => {
    lastFrame = 0;
    frameTimes.length = 0;
    cpuTimes.length = 0;
    if (document.hidden) {
      clearInput();
      if (state.mode === 'driving') setMode('paused');
    }
  });

  byId('start').addEventListener('click', () => { audio.start(); setMode('driving'); });
  const soundButton = byId('sound');
  const showSound = () => { soundButton.textContent = (audio.muted ? 'Sound off' : 'Sound on') + ' · M'; soundButton.setAttribute('aria-pressed', String(!audio.muted));
    const q = byId('qSound'); if (q) { q.textContent = audio.muted ? '🔇' : '🔊'; q.setAttribute('aria-pressed', String(!audio.muted)); } };
  soundButton.addEventListener('click', () => { audio.start(); audio.toggleMute(); showSound(); });
  showSound();
  byId('camera').addEventListener('click', changeCamera);
  byId('freeCamera').addEventListener('click', toggleFreeCamera);
  byId('pause').addEventListener('click', () => setMode(state.mode === 'driving' ? 'paused' : 'driving'));
  byId('reset').addEventListener('click', reset);
  byId('traffic').addEventListener('change', event => {
    trafficCount = Number(event.target.value);
    activeTraffic = traffic.slice(0, trafficCount);
  });
  byId('resolution').addEventListener('change', resize);
  bindFullscreenButtons(['fullscreen', 'startFullscreen', 'qFull'], pause);
  byId('qSound')?.addEventListener('click', () => { audio.start(); audio.toggleMute(); showSound(); });
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resize);

  reset();
  resize();
  placeScene();
  let warmCabin = 3;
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
    if (!help.hidden || state.mode === 'paused') { audio.update(state, 0, false, false); return; }
    if (free.enabled) moveFreeCamera(Math.min(.05, dt));
    else if (state.mode === 'driving') simulate(Math.min(.05, dt));
    // v110.47 (QA, as the Grove page since v110.45): the cockpit (cabin, gauges, mirror feeds) is drawn for one frame
    // in the first frames of a drive, so its one-off shader compile is not a hitch when you first switch to it
    if (warmCabin > 0 && state.mode === 'driving' && state.view !== 'cockpit') { warmCabin--; player.cabin.setView(warmCabin === 1); if (!warmCabin) player.cabin.setView(false); }
    { // the Roadster's thrusters (lift, turn, thrust plumes), animated every frame
      const live = player.carId === 'roadster' ? (player.thrusters ??= buildThrusters(app, player)) : null;
      if (lastThrusters && lastThrusters !== live) lastThrusters.update(null, dt, false); lastThrusters = live;
      live?.update(state.jet, Math.min(.05, dt), state.mode === 'driving' && !free.enabled, { x: state.x, z: state.z, heading: state.heading });
    }
    { // the v109 HUD: speed, gear, revs, boost (or the Roadster's jet tank)
      const on = state.mode === 'driving' && !free.enabled; hud109.setDriving(on);
      if (on) { const kmh = Math.abs(state.speed) * 3.6, g = audio.gauge(kmh), j = state.jet, rocket = player.carId === 'roadster';
        hud109.update({ kmh, reverse: state.speed < -.15, gear: g.gear, rev: g.rev, boost: rocket ? (j ? j.fuel : 100) : state.boostTank ?? 100, lit: !!state.boostLit, label: rocket ? 'THRUST' : 'OVERBOOST',
          text: rocket ? (j && j.thrust ? 'COLD-GAS THRUST' : j && j.lift ? 'LIFT JETS' : j && j.turn ? 'TURN JETS' : airborne(state) ? 'DESCENDING / JETS OFF' : 'B THRUST / SPACE LIFT / Q E ROLL') : '' }); }
    }
    audio.update(state, isPressed('gas') ? 1 : Math.max(0, stick.y), state.mode === 'driving' && !free.enabled,
      state.view === 'cockpit' && !free.enabled, isPressed('brake') || isPressed('handbrake') || (isPressed('reverse') && state.speed > .5));
    // Crash damage: dents where the car was hit; heavy damage costs power, front hits bend the steering.
    while (state.impacts?.length) {
      const hit = state.impacts.shift(), dx = hit.x - state.x, dz = hit.z - state.z, h = state.heading;
      const lx = dx * Math.cos(h) - dz * Math.sin(h), lz = dx * Math.sin(h) + dz * Math.cos(h);
      if (dev.invincible) continue;                                   // developer: no damage
      // v110.41: local panel damage (vehicle-damage-rig.mjs); older rigs (bikes) keep the whole-body dent
      if (player.hitPanels) { const hh = state.heading; player.hitPanels(lx, lz, hit.j, [Math.sin(hh) * state.speed, 0, Math.cos(hh) * state.speed]); continue; }
      player.dent?.(lx, lz, hit.j);
      const k = Math.min(1, hit.j / 22000);
      state.damage = Math.min(1, (state.damage || 0) + k * .25);
      if (lz > 1.2) state.alignment = Math.max(-.035, Math.min(.035, (state.alignment || 0) + Math.sign(lx) * k * .012));
    }
    if (player.updateDamage) {
      const hd = state.heading;
      player.updateDamage(Math.min(.05, dt), { speed: Math.abs(state.speed), onSmoke: (ez, k) => effects.emit('engine', state.x + Math.sin(hd) * ez, state.z + Math.cos(hd) * ez, hd, .9, Math.min(1, .35 + k), Math.min(.05, dt)) });
      const fx = player.damageEffects(), D = player.damageState(); state.enginePower = fx.power; state.damageGrip = fx.grip; state.alignment = Math.max(-.04, Math.min(.04, fx.pull));
      if (!(D.smoke > 0 || D.burning || D.destroyed)) effects.end('engine');
      const el = document.getElementById('damageHud');
      if (el) { const off = Object.values(D.panels).filter(p => p.state === 'off').length, show = D.engine < .97 || off || D.destroyed || Object.values(D.panels).some(p => p.state !== 'ok');
        el.hidden = !show; if (show) { el.className = D.destroyed || D.burning || D.stalled ? 'bad' : D.engine < .5 ? 'warn' : '';
          const txt = `<b>${D.destroyed ? 'DESTROYED · R TO RESET' : D.burning ? 'ON FIRE' : D.stalled ? 'ENGINE DEAD · R TO RESET' : D.engine < .7 ? 'ENGINE DAMAGED' : 'BODY DAMAGE'}</b><span>ENGINE ${Math.round(D.engine * 100)}% · ${off} PANELS OFF</span>`; if (el.innerHTML !== txt) el.innerHTML = txt; } }
    }
    // Tyre effects: skid marks and smoke from sliding rear wheels (player and knocked traffic).
    {
      const fdt = Math.min(.05, dt), wheelAt = (b, lx, lz) => [b.x + lx * Math.cos(b.heading) + lz * Math.sin(b.heading), b.z - lx * Math.sin(b.heading) + lz * Math.cos(b.heading)];
      const sliding = state.mode === 'driving' && (state.sliding || 0) > 0 && Math.hypot(state.speed, state.vLat || 0) > 2;
      // a bike leaves one mark (its rear tyre, on the centreline), a car two
      const bike = !!player.bike, rearZ = bike ? Math.min(...player.wheels.map(w => w.center[2])) : -1.082;
      for (const [k, lx] of bike ? [['pL', 0]] : [['pL', .86], ['pR', -.86]]) {
        if (!sliding) { effects.end(k); continue; }
        const [x, z] = wheelAt(state, lx, rearZ);
        effects.emit(k, x, z, state.heading, bike ? .16 : .3, Math.min(1, state.sliding / 3), fdt);
      }
      if (bike) effects.end('pR');
      for (const car of activeTraffic) {
        for (const [side, lx] of [['L', car.width * .8], ['R', -car.width * .8]]) {
          const k = 't' + car.index + side;
          if (!car.dynamic || !car.sliding) { effects.end(k); continue; }
          const [x, z] = wheelAt(car, lx, -car.length * .3);
          effects.emit(k, x, z, car.heading, .24, .6, fdt);
        }
      }
      effects.update(fdt);
    }
    const streamFrom = free.enabled ? free.position : state;
    world.update(nearestRoad(streamFrom.x, streamFrom.z).distance);
    world.water.setParameter('phase', now * .001);
    atmosphere.material.setParameter('phase', now * .001);
    placeScene(dt);
    updateHud(now);
  });
  if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') {
    globalThis.__bayshoreDebug = { app, player, camera, traffic, state, free, effects };   // localhost-only inspection hook
    globalThis.__bayshoreBench = () => ({
      ...state, ...nearestRoad(state.x, state.z), trafficCount, inputSamples, frameTimes: [...frameTimes],
      freeCamera: free.enabled, cameraX: camera.getPosition().x, cameraY: camera.getPosition().y,
      cameraZ: camera.getPosition().z, cameraYaw: free.yaw, cameraFov: camera.camera.fov,
      drawCalls: app.stats.drawCallCount, gpuMs: app.stats.gpuFrameTime,
      playerScreenX: camera.camera.worldToScreen(player.root.getPosition()).x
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
