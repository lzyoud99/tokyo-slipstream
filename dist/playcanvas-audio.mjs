/* Car sound, synthesised with Web Audio (no files):
 *  - flat-six: shaped exhaust pulses, crank harmonics and intake resonance
 *  - tyres: rolling noise, sustained squeal and scrub when grip breaks
 *  - wind: speed-dependent noise, attenuated in the cockpit
 *  - impacts: a thump plus a crunch, scaled by the collision impulse
 * Starts on the first user gesture (browsers block audio before that). M toggles mute. */
import { buildEngine109 } from './playcanvas-engine109.mjs';
import { volume109 } from './settings109.mjs';

/* Claude: the engine is the v109 engine, verbatim (playcanvas-engine109.mjs). This module keeps the tyre,
 * wind and impact layers. `car` = { model, special } in v109 terms (the Rennsport is porsche + special). */
export function engineFor(id, special) {
  const sound = { c6z06: 'mustang', g35: 'gtr', delorean: 'gtr', beetle: 'miata', camaro: 'corvette' }[id];   // v110.81: borrowed engine sounds
  if (sound) return { model: sound, special: false };
  if (id === 'gt40') return { model: 'corvette', special: false };   // v110.74: a naturally aspirated V8, not recorded from this car
  return id === 'rennsport' ? { model: 'porsche', special: true } : { model: id, special: !!special };
}

export function buildAudio(car = { model: 'porsche', special: true }) {
  let ctx = null, nodes = null, muted = false, engine109 = null, lastT = 0;
  try { muted = localStorage.getItem('slipstream-playcanvas-muted') === '1'; } catch {}

  function noiseBuffer(c) {
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function start() {
    if (ctx) {
      const context = ctx;
      if (context.state === 'suspended') context.resume().catch(error => {
        if (context.state !== 'closed') console.warn('Could not resume audio', error);
      });
      return;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const master = ctx.createGain(); master.gain.value = muted ? 0 : .55 * volume109.fx; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.connect(master);
    // engine: the v109 AudioWorklet engine and its own signal chain (into the master)
    const engineOut = ctx.createGain(); engineOut.gain.value = muted ? 0 : volume109.engine; engineOut.connect(ctx.destination);
    engine109 = buildEngine109(ctx, engineOut, car.model, car.special);
    const noise = noiseBuffer(ctx);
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
    // Claude: gravel / dirt under the tyres: a low crunch with a crackle that grows with speed and sliding
    const gravel = ctx.createBufferSource(); gravel.buffer = noise; gravel.loop = true;
    const gFilter = ctx.createBiquadFilter(); gFilter.type = 'bandpass'; gFilter.frequency.value = 420; gFilter.Q.value = .7;
    const gGain = ctx.createGain(); gGain.gain.value = 0;
    const crackle = ctx.createGain(); crackle.gain.value = .5;
    const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 23; const lfoGain = ctx.createGain(); lfoGain.gain.value = .5;
    lfo.connect(lfoGain); lfoGain.connect(crackle.gain); lfo.start();
    gravel.connect(gFilter); gFilter.connect(crackle); crackle.connect(gGain); gGain.connect(comp);
    for (const source of [squeal, scrub, wind, gravel]) source.start(0, Math.random() * noise.duration);
    nodes = { master, engineOut, gGain, gFilter, lfo,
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
  /* v110.43 one-shot effects: 'panel' (a body panel tearing off: a metallic clang and scrape), 'explode' (a deep boom and
   * a rumble), 'thump' (a kerb or a hard landing bottoming the springs), 'door' (the garage roll-up door rumbling) */
  function sfx(kind, strength = 1) {
    if (!ctx || !nodes || muted) return;
    const t = ctx.currentTime, k = Math.max(.05, Math.min(1, strength));
    const tone = (type, f0, f1, dur, gain) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(nodes.comp); o.start(t); o.stop(t + dur + .05); };
    const hiss = (type, f, q, dur, gain, attack = 0) => { const n = ctx.createBufferSource(); n.buffer = nodes.noise; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const g = ctx.createGain(); g.gain.setValueAtTime(attack ? .001 : gain, t); if (attack) g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.001, t + dur);
      n.connect(fl); fl.connect(g); g.connect(nodes.comp); n.start(t, Math.random()); n.stop(t + dur + .05); };
    if (kind === 'panel') { tone('triangle', 520, 380, .45, .22 * k); tone('square', 1310, 900, .18, .05 * k); hiss('bandpass', 2400, 3, .7, .25 * k); }
    else if (kind === 'explode') { tone('sine', 70, 24, 1.6, 1); hiss('lowpass', 380, .7, 2.4, .9); hiss('bandpass', 1500, .8, .5, .5); }
    else if (kind === 'thump') { tone('sine', 120, 55, .18, .5 * k); hiss('lowpass', 600, .7, .12, .2 * k); }
    else if (kind === 'siren') { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(720, t); o.frequency.linearRampToValueAtTime(980, t + .34); o.frequency.linearRampToValueAtTime(720, t + .68);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.2; const g = ctx.createGain(); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(.09 * k, t + .05); g.gain.linearRampToValueAtTime(.001, t + .7);
      o.connect(f); f.connect(g); g.connect(nodes.comp); o.start(t); o.stop(t + .72); }
    else if (kind === 'swing') { hiss('bandpass', 1100, 1.4, .18, .12 * k, .05); }
    else if (kind === 'door') { hiss('bandpass', 180, 1.2, 2.2, .16, .3); tone('sawtooth', 52, 48, 2.2, .03); }
  }
  /* v110.47 the police siren: a continuous electronic siren through a horn speaker (square wave, horn resonance, the
   * high end cut off with distance). Wail: a slow rise and fall 650-1500 Hz (about 4 s a cycle); within 70 m it switches
   * to the fast yelp. Two cars or more: a second siren slightly out of step. dist: the nearest unit (Infinity: off). */
  let sirens = null;
  function siren(dist = Infinity, units = 1, cockpit = false) {
    if (!ctx || !nodes) return;
    const t = ctx.currentTime;
    if (!sirens) {
      const voice = (phase, base) => {
        const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = base;
        const lfo = ctx.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = .26; const depth = ctx.createGain(); depth.gain.value = 425;
        lfo.connect(depth); depth.connect(o.frequency);
        const horn = ctx.createBiquadFilter(); horn.type = 'peaking'; horn.frequency.value = 1150; horn.Q.value = .9; horn.gain.value = 7;
        const air = ctx.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = 3200; air.Q.value = .5;
        const g = ctx.createGain(); g.gain.value = 0;
        o.connect(horn); horn.connect(air); air.connect(g); g.connect(nodes.comp);
        o.start(t); lfo.start(t + phase); return { o, lfo, depth, air, g };
      };
      sirens = [voice(0, 1075), voice(1.3, 1040)];
    }
    const on = !muted && Number.isFinite(dist), near = Math.max(8, dist);
    const level = on ? .1 * Math.min(1, (28 / near) ** 1.1) * (cockpit ? .55 : 1) : 0;
    const yelp = on && dist < 70;
    sirens.forEach((v, i) => {
      v.g.gain.setTargetAtTime(i === 0 || units > 1 ? level * (i ? .6 : 1) : 0, t, .15);
      v.lfo.frequency.setTargetAtTime(yelp ? (i ? 3.1 : 3.4) : (i ? .24 : .26), t, .2);
      v.depth.gain.setTargetAtTime(yelp ? 330 : 425, t, .2);
      v.air.frequency.setTargetAtTime(Math.max(700, 4200 - near * 9) * (cockpit ? .6 : 1), t, .2);
    });
  }
  let lastContacts = 0, lastEvent = null;
  let mixKey = '';
  function syncMix() {
    if (!nodes) return;
    const engine = muted ? 0 : volume109.engine, fx = muted ? 0 : .55 * volume109.fx;
    const key = engine + ':' + fx;
    if (key === mixKey) return;
    mixKey = key;
    nodes.master.gain.setTargetAtTime(fx, ctx.currentTime, .05);
    nodes.engineOut.gain.setTargetAtTime(engine, ctx.currentTime, .015);
  }
  function update(state, throttle, driving, cockpit, brake = false) {
    if (!ctx || !nodes) return;
    const t = ctx.currentTime, set = (p, v, tc = .05) => p.setTargetAtTime(v, t, tc);
    syncMix();
    const now = performance.now() / 1000, dt = lastT ? now - lastT : 0; lastT = now;
    const j = state.jet;   // v110.37: boost spools the turbo (and lights the Batmobile turbine); the Roadster's jets hiss
    engine109?.update(Math.abs(state.speed || 0) * 3.6, throttle > .05, !!brake, dt, driving, { boost: driving && !!state.boostLit, thrust: driving && !!(j && (j.lift || j.turn || j.thrust)) });
    const v = Math.hypot(state.speed || 0, state.vLat || 0);
    const slide = driving ? Math.min(1, (state.sliding || 0) / 2) * Math.min(1, v / 8) : 0;
    const chirp = Math.sin(t * 48) * Math.sin(t * 31);
    const loose = driving ? state.surfaceLoose || 0 : 0, rough = driving && (state.surfaceDrag || 0) > 1 ? 1 : 0;
    set(nodes.gGain.gain, loose * (Math.min(.34, v * .014) + slide * .3) + rough * Math.min(.12, v * .006), .06);
    set(nodes.gFilter.frequency, 300 + Math.min(v, 40) * 14 + slide * 200, .08);
    nodes.lfo.frequency.setTargetAtTime(9 + Math.min(v, 40) * 1.4, t, .1);
    // on dirt the tyres hiss and crunch instead of squealing
    set(nodes.sGain.gain, slide ** 1.35 * (.36 + .065 * chirp) * (1 - .8 * loose), .035);
    set(nodes.sFilter.frequency, 790 + slide * 490 + Math.min(v, 45) * 10 + 100 * chirp, .05);
    set(nodes.rGain.gain, driving ? Math.min(.085, v * .0016) + slide * .22 : 0, .065);
    set(nodes.rFilter.frequency, (180 + Math.min(v, 70) * 7 + slide * 290) * (cockpit ? .75 : 1), .11);
    set(nodes.wGain.gain, driving ? Math.min(.28, (v / 70) ** 2 * .28) * (cockpit ? .6 : 1) : 0, .2);
    set(nodes.wFilter.frequency, (380 + v * 12) * (cockpit ? .7 : 1), .2);
    if ((state.contacts || 0) > lastContacts) impact(Math.min(1, (state.lastImpact || 3000) / 15000));
    // the springs bottoming (a kerb taken fast, a landing) thump through the body
    if (driving && state.suspEvent && state.suspEvent !== lastEvent) sfx('thump', state.suspEvent === 'landed' ? .9 : Math.min(1, v / 15));
    lastEvent = state.suspEvent;
    lastContacts = state.contacts || 0;
  }
  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('slipstream-playcanvas-muted', muted ? '1' : '0'); } catch {}
    syncMix();
    return muted;
  }
  function suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); }
  // Claude: release the audio context (a live car swap builds a new engine)
  function close() {
    if (ctx && ctx.state !== 'closed') ctx.close().catch(error => console.warn('Could not close audio', error));
    ctx = nodes = engine109 = sirens = null;
    mixKey = '';
  }
  /* gear and revs for the v109 HUD (from the v109 gearbox when the engine runs; estimated otherwise) */
  function gauge(kmh) {
    if (engine109) return { gear: engine109.electric ? 'D' : engine109.gear, rev: Math.min(1, engine109.rev) };
    const g = Math.min(7, 1 + Math.floor(kmh / 48)); return { gear: g, rev: Math.min(1, .25 + (kmh - (g - 1) * 48) / 48 * .7) };
  }
  return { start, update, toggleMute, suspend, close, gauge, sfx, siren, get muted() { return muted; } };
}
