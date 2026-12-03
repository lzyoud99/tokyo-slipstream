/* v110.95: sounds for the aircraft and boats (the car engine goes quiet while you fly or sail).
 *  - jet: a broadband roar (filtered noise) that opens up with the throttle, and a turbine whine that rises with it
 *  - prop: a piston engine's buzz (a sawtooth at the firing rate through a low-pass) and the propeller's thrum
 *  - boat: an outboard's burble (a low sawtooth with a slow wobble) and the hiss of the hull on the water
 *  - suit: a softer jet roar for the flying suit
 * Its own small audio graph; start() needs a user gesture (opening the hangar or marina list is one). */
export function craftAudio() {
  let ctx = null, n = null, kind = null;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  function noise() {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; return s;
  }
  function start(k) {
    stop(); if (!AC) return; kind = k;
    try { ctx = new AC(); } catch { ctx = null; return; }
    const out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
    const roar = noise(), roarF = ctx.createBiquadFilter(), roarG = ctx.createGain();
    roarF.type = k === 'boat' ? 'lowpass' : 'bandpass'; roarF.frequency.value = 400; roarF.Q.value = k === 'boat' ? .7 : .6;
    roar.connect(roarF).connect(roarG).connect(out); roar.start();
    const tone = ctx.createOscillator(), toneF = ctx.createBiquadFilter(), toneG = ctx.createGain();
    tone.type = k === 'jet' || k === 'suit' ? 'triangle' : 'sawtooth'; tone.frequency.value = 60;
    toneF.type = 'lowpass'; toneF.frequency.value = k === 'jet' || k === 'suit' ? 9000 : 700;
    tone.connect(toneF).connect(toneG).connect(out); tone.start();
    // a slow wobble on the engine tone: the outboard's burble, the propeller's beat
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = k === 'boat' ? 7 : 14; lfoG.gain.value = 0;
    lfo.connect(lfoG).connect(toneG.gain); lfo.start();
    n = { out, roarF, roarG, tone, toneG, lfo, lfoG };
  }
  /* throttle 0..1, speed 0..1 (share of top speed), muted */
  function update(throttle, speed, muted) {
    if (!ctx || !n) return;
    const t = ctx.currentTime, set = (p, v, tc = .12) => p.setTargetAtTime(v, t, tc), th = Math.max(0, Math.min(1, throttle)), sp = Math.max(0, Math.min(1, speed));
    set(n.out.gain, muted ? 0 : 1, .05);
    if (kind === 'jet') {
      set(n.roarF.frequency, 250 + th * 1400 + sp * 400); set(n.roarG.gain, .05 + th * .28);
      set(n.tone.frequency, 1800 + th * 4200, .4); set(n.toneG.gain, .006 + th * .02); set(n.lfoG.gain, 0);
    } else if (kind === 'suit') {
      set(n.roarF.frequency, 500 + th * 1600); set(n.roarG.gain, .03 + th * .18);
      set(n.tone.frequency, 2600 + th * 3000, .3); set(n.toneG.gain, .004 + th * .012); set(n.lfoG.gain, 0);
    } else if (kind === 'prop') {
      const rpm = 800 + th * 1900, fire = rpm / 60 * 2;   // a flat-four: two firings a turn
      set(n.tone.frequency, fire); set(n.toneG.gain, .05 + th * .08); set(n.lfo.frequency, rpm / 60); set(n.lfoG.gain, .03 + th * .04);
      set(n.roarF.frequency, 300 + th * 500); set(n.roarG.gain, .02 + sp * .06);
    } else {   // boat
      const rpm = 700 + th * 4800;
      set(n.tone.frequency, rpm / 60 * 2.4); set(n.toneG.gain, .04 + th * .08); set(n.lfo.frequency, 5 + th * 9); set(n.lfoG.gain, .02 + th * .03);
      set(n.roarF.frequency, 500 + sp * 1800); set(n.roarG.gain, .01 + sp * .12);
    }
  }
  /* v110.101: the stall warning horn */
  function horn(on) {
    if (!ctx || !n) return;
    if (!n.horn) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 480; g.gain.value = 0; o.connect(g).connect(ctx.destination); o.start(); n.horn = g; }
    n.horn.gain.setTargetAtTime(on ? .035 : 0, ctx.currentTime, .02);
  }
  function stop() { if (ctx) { try { ctx.close(); } catch {} } ctx = null; n = null; kind = null; }
  return { start, update, stop, horn, get kind() { return kind; } };
}
