/* Car sound, synthesised with Web Audio (no files):
 *  - flat-six engine: firing frequency rpm/60*3, a sawtooth plus a sub-octave square through a low-pass
 *    that opens with throttle, with a little intake noise; pitch and timbre follow the physics' rpm/gear
 *  - tyre squeal: band-passed noise whose level follows the slide
 *  - wind: low-passed noise rising with speed squared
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
    const saw = ctx.createOscillator(); saw.type = 'sawtooth';
    const sub = ctx.createOscillator(); sub.type = 'square';
    const eFilter = ctx.createBiquadFilter(); eFilter.type = 'lowpass'; eFilter.Q.value = 4;
    const eGain = ctx.createGain(); eGain.gain.value = 0;
    const subGain = ctx.createGain(); subGain.gain.value = .5;
    saw.connect(eFilter); sub.connect(subGain); subGain.connect(eFilter); eFilter.connect(eGain); eGain.connect(comp);
    const noise = noiseBuffer(ctx);
    const intake = ctx.createBufferSource(); intake.buffer = noise; intake.loop = true;
    const iFilter = ctx.createBiquadFilter(); iFilter.type = 'bandpass'; iFilter.Q.value = 1.2;
    const iGain = ctx.createGain(); iGain.gain.value = 0;
    intake.connect(iFilter); iFilter.connect(iGain); iGain.connect(comp);
    // tyres
    const squeal = ctx.createBufferSource(); squeal.buffer = noise; squeal.loop = true;
    const sFilter = ctx.createBiquadFilter(); sFilter.type = 'bandpass'; sFilter.frequency.value = 1300; sFilter.Q.value = 9;
    const sGain = ctx.createGain(); sGain.gain.value = 0;
    squeal.connect(sFilter); sFilter.connect(sGain); sGain.connect(comp);
    // wind
    const wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true;
    const wFilter = ctx.createBiquadFilter(); wFilter.type = 'lowpass'; wFilter.frequency.value = 700;
    const wGain = ctx.createGain(); wGain.gain.value = 0;
    wind.connect(wFilter); wFilter.connect(wGain); wGain.connect(comp);
    for (const s of [saw, sub, intake, squeal, wind]) s.start();
    nodes = { master, saw, sub, eFilter, eGain, iFilter, iGain, sFilter, sGain, wGain, wFilter, noise, comp };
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
  function update(state, gas, driving) {
    if (!ctx || !nodes) return;
    const t = ctx.currentTime, set = (p, v, tc = .05) => p.setTargetAtTime(v, t, tc);
    const rpm = Math.max(900, state.rpm || 900), f = rpm / 60 * 3;           // flat-six firing frequency
    const load = driving ? (gas ? 1 : .25) : 0;
    set(nodes.saw.frequency, f, .03); set(nodes.sub.frequency, f / 2, .03);
    set(nodes.eFilter.frequency, 300 + load * 1800 + rpm * .18, .05);
    set(nodes.eGain.gain, driving ? .12 + load * .2 : .06, .08);
    set(nodes.iFilter.frequency, f * 2.5, .05); set(nodes.iGain.gain, driving ? load * .05 : 0, .08);
    const v = Math.hypot(state.speed || 0, state.vLat || 0);
    const slide = driving ? Math.min(1, (state.sliding || 0) / 2) * Math.min(1, v / 8) : 0;
    set(nodes.sGain.gain, slide * .32, .04); set(nodes.sFilter.frequency, 1100 + slide * 500, .1);
    set(nodes.wGain.gain, driving ? Math.min(.35, (v / 70) ** 2 * .35) : 0, .2); set(nodes.wFilter.frequency, 400 + v * 12, .2);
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
