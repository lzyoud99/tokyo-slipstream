/* Car sound, synthesised with Web Audio (no files):
 *  - flat-six: shaped exhaust pulses, crank harmonics and intake resonance
 *  - tyres: rolling noise, sustained squeal and scrub when grip breaks
 *  - wind: speed-dependent noise, attenuated in the cockpit
 *  - impacts: a thump plus a crunch, scaled by the collision impulse
 * Starts on the first user gesture (browsers block audio before that). M toggles mute. */
export function buildAudio() {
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
    exhaust.start(); crank.start();
    for (const source of [intake, squeal, scrub, wind]) source.start(0, Math.random() * noise.duration);
    nodes = { master, exhaust, crank, crankGain, eFilter, eGain, iFilter, iGain,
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
  let lastContacts = 0;
  function update(state, throttle, driving, cockpit) {
    if (!ctx || !nodes) return;
    const t = ctx.currentTime, set = (p, v, tc = .05) => p.setTargetAtTime(v, t, tc);
    const rpm = Math.max(900, state.rpm || 900), f = rpm / 60 * 3;
    const load = driving ? .12 + .88 * throttle : 0;
    const idlePulse = Math.max(0, 1 - (rpm - 900) / 1500) * Math.sin(t * 26);
    set(nodes.exhaust.frequency, f * (1 + .013 * idlePulse), .029);
    set(nodes.crank.frequency, rpm / 60, .035);
    set(nodes.crankGain.gain, .27 - .12 * load, .08);
    set(nodes.eFilter.frequency, (360 + load * 2400 + rpm * .14) * (cockpit ? .64 : 1));
    set(nodes.eGain.gain, (driving ? .085 + load * .24 : .045) * (1 + .09 * idlePulse), .07);
    set(nodes.iFilter.frequency, 560 + f * 2.2);
    set(nodes.iGain.gain, load ** 1.5 * (cockpit ? .15 : .095), .08);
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
