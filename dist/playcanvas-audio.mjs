/* Car sound, synthesised with Web Audio (no files):
 *  - flat-six: shaped exhaust pulses, crank harmonics and intake resonance
 *  - tyres: rolling noise, sustained squeal and scrub when grip breaks
 *  - wind: speed-dependent noise, attenuated in the cockpit
 *  - impacts: a thump plus a crunch, scaled by the collision impulse
 * Starts on the first user gesture (browsers block audio before that). M toggles mute. */
/* Claude: per-car engines, from the v109 profiles (game.js ENGINES): cylinders (firing rate), redline,
 * darkness (lp), level (tone), rasp, turbo whistle, supercharger whine (sc x scRatio), lope (cross-plane V8
 * burble), pitch. The physics' rpm (Rennsport range, 9000 red) is mapped onto each engine's own range. */
export const ENGINES = {
  rennsport: { n: 6, lp: .46, tone: 1.05, rasp: .4, red: 9000 },
  porsche: { n: 6, lp: .30, tone: .95, rasp: .15, turbo: .85, red: 7200 },
  mustang: { n: 8, lp: .20, tone: 1.12, rasp: .25, sc: .036, scRatio: 9, red: 7500, lope: 1 },
  corvette: { n: 8, lp: .23, tone: 1.08, rasp: .2, red: 6600, lope: 1 },
  c8r: { n: 8, lp: .42, tone: 1.02, rasp: .35, red: 8500 },
  amg: { n: 8, lp: .19, tone: .95, rasp: .2, turbo: .85, red: 7000, lope: .6 },
  revuelto: { n: 12, lp: .50, tone: 1.0, rasp: .25, red: 9500 },
  gtr: { n: 6, lp: .32, tone: .92, rasp: .15, turbo: .95, red: 7100 },
  supra: { n: 6, lp: .35, tone: .92, rasp: .12, turbo: .8, red: 7000 },
  civic: { n: 4, lp: .36, tone: .80, rasp: .15, turbo: .6, red: 7000 },
  rsq8: { n: 8, lp: .17, tone: .86, rasp: .12, turbo: .8, red: 6800, lope: .5 },
  g63: { n: 8, lp: .22, tone: 1.15, rasp: .4, turbo: .7, red: 6500, lope: .7 },
  raptorTrax: { n: 8, lp: .14, tone: 1.05, rasp: .38, red: 6000, lope: 1.4, pitch: .82 },
  raptor: { n: 8, lp: .19, tone: 1.1, rasp: .25, sc: .034, scRatio: 9, red: 7000, lope: 1 },
  chiron: { n: 16, lp: .26, tone: .9, rasp: .15, turbo: 1.25, red: 6700 },
  jesko: { n: 8, lp: .40, tone: 1.0, rasp: .3, turbo: .38, red: 8500 },
  zonda: { n: 12, lp: .55, tone: 1.1, rasp: .35, red: 8000 },
  miata: { n: 4, lp: .33, tone: .78, rasp: .12, red: 7500 },
  miataLS: { n: 8, lp: .21, tone: 1.05, rasp: .25, turbo: 1.1, red: 6800, lope: .6 },
  hellcat: { n: 8, lp: .19, tone: 1.15, rasp: .3, sc: .05, scRatio: 9, red: 6500, lope: 1 },
  toretto: { n: 8, lp: .17, tone: 1.2, rasp: .35, sc: .07, scRatio: 4.2, red: 6500, lope: 1.8, pitch: .9 },
  batmobile: { n: 8, lp: .13, tone: 1.25, rasp: .3, red: 6500, lope: 1.3, pitch: .68 },
  ninja: { n: 4, lp: .50, tone: .9, rasp: .3, sc: .03, scRatio: 9.5, red: 14000 },
  roadster: { electric: true, red: 18000 }
};
export function engineFor(id, special) {
  if (id === 'hellcat' && special) return ENGINES.toretto;
  if (id === 'raptor' && special) return ENGINES.raptorTrax;
  if (id === 'miata' && special) return ENGINES.miataLS;
  if (id === 'corvette' && special) return ENGINES.c8r;
  return ENGINES[id] || ENGINES.rennsport;
}

export function buildAudio(engine = ENGINES.rennsport) {
  let ctx = null, nodes = null, muted = false;
  try { muted = localStorage.getItem('slipstream-playcanvas-muted') === '1'; } catch {}

  function noiseBuffer(c) {
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const master = ctx.createGain(); master.gain.value = muted ? 0 : .55; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.connect(master);
    // engine
    const exhaust = ctx.createOscillator();
    exhaust.setPeriodicWave(ctx.createPeriodicWave(
      new Float32Array(11), new Float32Array([0, 1, .49, .42, .21, .17, .12, .08, .05, .033, .025])
    ));
    const crank = ctx.createOscillator();
    crank.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(5), new Float32Array([0, .32, .64, 0, .19])));
    const eFilter = ctx.createBiquadFilter(); eFilter.type = 'lowpass'; eFilter.Q.value = .7;
    const eGain = ctx.createGain(); eGain.gain.value = 0;
    const crankGain = ctx.createGain(); crankGain.gain.value = .23;
    exhaust.connect(eFilter); crank.connect(crankGain); crankGain.connect(eFilter); eFilter.connect(eGain); eGain.connect(comp);
    const noise = noiseBuffer(ctx);
    const intake = ctx.createBufferSource(); intake.buffer = noise; intake.loop = true;
    const iFilter = ctx.createBiquadFilter(); iFilter.type = 'bandpass'; iFilter.Q.value = 1.2;
    const iGain = ctx.createGain(); iGain.gain.value = 0;
    intake.connect(iFilter); iFilter.connect(iGain); iGain.connect(comp);
    // tyres
    const squeal = ctx.createBufferSource(); squeal.buffer = noise; squeal.loop = true;
    const sFilter = ctx.createBiquadFilter(); sFilter.type = 'bandpass'; sFilter.frequency.value = 1300; sFilter.Q.value = 4.5;
    const sGain = ctx.createGain(); sGain.gain.value = 0;
    squeal.connect(sFilter); sFilter.connect(sGain); sGain.connect(comp);
    const scrub = ctx.createBufferSource(); scrub.buffer = noise; scrub.loop = true;
    const rFilter = ctx.createBiquadFilter(); rFilter.type = 'bandpass'; rFilter.Q.value = .75;
    const rGain = ctx.createGain(); rGain.gain.value = 0;
    scrub.connect(rFilter); rFilter.connect(rGain); rGain.connect(comp);
    // wind
    const wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true;
    const wFilter = ctx.createBiquadFilter(); wFilter.type = 'lowpass'; wFilter.frequency.value = 700;
    const wGain = ctx.createGain(); wGain.gain.value = 0;
    wind.connect(wFilter); wFilter.connect(wGain); wGain.connect(comp);
    // Claude: per-engine layers: rasp (crackly exhaust edge), turbo whistle, supercharger whine,
    // lope (sub-harmonic burble of a cross-plane V8) and an electric motor whine.
    const rasp = ctx.createBufferSource(); rasp.buffer = noise; rasp.loop = true;
    const raspF = ctx.createBiquadFilter(); raspF.type = 'bandpass'; raspF.Q.value = 2.2;
    const raspG = ctx.createGain(); raspG.gain.value = 0;
    rasp.connect(raspF); raspF.connect(raspG); raspG.connect(comp);
    const tone = (type) => { const o = ctx.createOscillator(); o.type = type; const g = ctx.createGain(); g.gain.value = 0; o.connect(g); g.connect(comp); o.start(); return [o, g]; };
    const [turbo, turboG] = tone('sine'), [sc, scG] = tone('triangle'), [lope, lopeG] = tone('sine'), [motor, motorG] = tone('sawtooth');
    const motorF = ctx.createBiquadFilter(); motorF.type = 'lowpass'; motorF.frequency.value = 2400;
    motorG.disconnect(); motorG.connect(motorF); motorF.connect(comp);
    rasp.start(0, Math.random() * noise.duration);
    exhaust.start(); crank.start();
    for (const source of [intake, squeal, scrub, wind]) source.start(0, Math.random() * noise.duration);
    nodes = { master, exhaust, crank, crankGain, eFilter, eGain, iFilter, iGain, raspF, raspG, turbo, turboG, sc, scG, lope, lopeG, motor, motorG,
      sFilter, sGain, rFilter, rGain, wGain, wFilter, noise, comp };
  }
  function impact(strength) {
    if (!ctx || !nodes || muted || strength <= 0) return;
    const t = ctx.currentTime, k = Math.min(1, strength);
    const thump = ctx.createOscillator(); thump.type = 'sine';
    thump.frequency.setValueAtTime(90, t); thump.frequency.exponentialRampToValueAtTime(38, t + .25);
    const tg = ctx.createGain(); tg.gain.setValueAtTime(.9 * k, t); tg.gain.exponentialRampToValueAtTime(.001, t + .35);
    thump.connect(tg); tg.connect(nodes.comp); thump.start(t); thump.stop(t + .4);
    const crunch = ctx.createBufferSource(); crunch.buffer = nodes.noise;
    const cf = ctx.createBiquadFilter(); cf.type = 'highpass'; cf.frequency.value = 900;
    const cg = ctx.createGain(); cg.gain.setValueAtTime(.55 * k, t); cg.gain.exponentialRampToValueAtTime(.001, t + .22 + .3 * k);
    crunch.connect(cf); cf.connect(cg); cg.connect(nodes.comp); crunch.start(t, Math.random()); crunch.stop(t + .6);
  }
  const clamp01 = x => Math.max(0, Math.min(1, x));
  let lastContacts = 0;
  function update(state, throttle, driving, cockpit) {
    if (!ctx || !nodes) return;
    const t = ctx.currentTime, set = (p, v, tc = .05) => p.setTargetAtTime(v, t, tc);
    const E = engine, physRpm = Math.max(900, state.rpm || 900), frac = clamp01((physRpm - 900) / 8200);
    const red = E.red || 9000, idle = E.n && E.n <= 4 && red > 10000 ? 1300 : 850;
    const rpm = idle + frac * (red - idle), f = rpm / 60 * (E.n || 6) / 2 * (E.pitch || 1);   // four-stroke firing rate
    const load = driving ? .12 + .88 * throttle : 0, level = E.electric ? 0 : (E.tone || 1);
    const idlePulse = Math.max(0, 1 - frac * 5) * Math.sin(t * 26) * (1 + (E.lope || 0));
    const dark = .55 + (E.lp ?? .4) * 1.4;                                                  // lp: lower = deeper
    set(nodes.exhaust.frequency, f * (1 + .013 * idlePulse), .029);
    set(nodes.crank.frequency, rpm / 60 * (E.pitch || 1), .035);
    set(nodes.crankGain.gain, (.27 - .12 * load) * level, .08);
    set(nodes.eFilter.frequency, (360 + load * 2400 + rpm * .14 * (9000 / red)) * dark * (cockpit ? .64 : 1));
    set(nodes.eGain.gain, (driving ? .085 + load * .24 : .045) * (1 + .09 * idlePulse) * level, .07);
    set(nodes.iFilter.frequency, 560 + f * 2.2);
    set(nodes.iGain.gain, load ** 1.5 * (cockpit ? .15 : .095) * level, .08);
    set(nodes.raspF.frequency, 1400 + f * 3, .05);
    set(nodes.raspG.gain, (E.rasp || 0) * load ** 2 * frac * .12 * level, .05);
    set(nodes.turbo.frequency, 2600 + frac * 5200, .2);                                       // spools with revs and load
    set(nodes.turboG.gain, (E.turbo || 0) * load ** 2 * frac ** 1.5 * .035, .25);
    set(nodes.sc.frequency, rpm / 60 * (E.scRatio || 9) * 2, .05);
    set(nodes.scG.gain, (E.sc || 0) * frac * (.4 + .6 * load) * .9, .08);
    set(nodes.lope.frequency, f / 2, .03);
    set(nodes.lopeG.gain, (E.lope || 0) * (driving ? .05 : .03) * (1 - frac * .7) * level, .08);
    const v0 = Math.abs(state.speed || 0);
    set(nodes.motor.frequency, 90 + v0 * 38, .05);                                            // electric: motor whine with speed
    set(nodes.motorG.gain, E.electric ? (driving ? .02 + .05 * load : .01) * Math.min(1, .2 + v0 / 30) : 0, .08);
    const v = Math.hypot(state.speed || 0, state.vLat || 0);
    const slide = driving ? Math.min(1, (state.sliding || 0) / 2) * Math.min(1, v / 8) : 0;
    const chirp = Math.sin(t * 48) * Math.sin(t * 31);
    set(nodes.sGain.gain, slide ** 1.35 * (.36 + .065 * chirp), .035);
    set(nodes.sFilter.frequency, 790 + slide * 490 + Math.min(v, 45) * 10 + 100 * chirp, .05);
    set(nodes.rGain.gain, driving ? Math.min(.085, v * .0016) + slide * .22 : 0, .065);
    set(nodes.rFilter.frequency, (180 + Math.min(v, 70) * 7 + slide * 290) * (cockpit ? .75 : 1), .11);
    set(nodes.wGain.gain, driving ? Math.min(.28, (v / 70) ** 2 * .28) * (cockpit ? .6 : 1) : 0, .2);
    set(nodes.wFilter.frequency, (380 + v * 12) * (cockpit ? .7 : 1), .2);
    if ((state.contacts || 0) > lastContacts) impact(Math.min(1, (state.lastImpact || 3000) / 15000));
    lastContacts = state.contacts || 0;
  }
  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('slipstream-playcanvas-muted', muted ? '1' : '0'); } catch {}
    if (nodes) nodes.master.gain.setTargetAtTime(muted ? 0 : .55, ctx.currentTime, .05);
    return muted;
  }
  function suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); }
  return { start, update, toggleMute, suspend, get muted() { return muted; } };
}
