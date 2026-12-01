/* Rain, storm and snow over the 3D view (a 2D layer, as in v109). v110.79: rain in three depths, with small splashes
 * low in the view; soft snowflakes, the near ones larger and out of focus; and forked lightning in the sky. Lightning
 * lights the view once and fades (no flicker), and with the system's reduced-motion setting on there is no flash or
 * bolt at all. Clear, Night and Fog draw nothing. One canvas at device pixels (capped at 1.5x), on its own frame. */
import { onWeather } from './playcanvas-atmosphere.mjs';
export function installWeatherFx(host, speedKmh = () => 0) {
  const cv = document.createElement('canvas'); cv.className = 'weather-fx'; cv.setAttribute('aria-hidden', 'true');
  Object.assign(cv.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
  host.appendChild(cv);
  const flash = document.createElement('div'); flash.className = 'weather-flash'; flash.setAttribute('aria-hidden', 'true');
  Object.assign(flash.style, { position: 'absolute', inset: '0', pointerEvents: 'none', background: '#e8eeff', opacity: '0' });
  host.appendChild(flash);
  const ctx = cv.getContext('2d');
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  // one soft flake, stamped at each size (a gradient per flake per frame would be far slower)
  const flake = document.createElement('canvas'); flake.width = flake.height = 32;
  { const f = flake.getContext('2d'), g = f.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#ffffff'); g.addColorStop(.35, '#f7faffd9'); g.addColorStop(1, '#f4f7ff00'); f.fillStyle = g; f.fillRect(0, 0, 32, 32); }
  let kind = null, drops = [], splashes = [], bolt = null, last = 0, nextBolt = 4, boltT = -1;
  const LAYERS = [{ z: .35, w: .6, a: .2 }, { z: .65, w: .95, a: .3 }, { z: 1, w: 1.5, a: .4 }];
  const reset = () => {
    const n = kind === 'storm' ? 420 : kind === 'rain' ? 240 : kind === 'snow' ? 260 : 0;
    drops = Array.from({ length: n }, (_, i) => ({ x: Math.random(), y: Math.random(), z: .3 + Math.random() * .7, s: Math.random(), layer: i % 3 }));
    splashes = []; bolt = null; boltT = -1; flash.style.opacity = '0';
  };
  onWeather(k => { kind = ['rain', 'storm', 'snow'].includes(k) ? k : null; reset(); cv.style.display = kind ? 'block' : 'none'; });
  // a main channel that wanders down the sky, and shorter branches off it (0 to 1 across and down the view)
  function makeBolt() {
    const paths = [], run = (x, y, end, step, depth) => {
      const path = [[x, y]];
      while (y < end) {
        y += step * (.5 + Math.random()); x += (Math.random() - .5) * step * 1.5; path.push([x, y]);
        if (depth < 2 && Math.random() < .2) run(x, y, Math.min(end, y + .06 + Math.random() * .08), step * .6, depth + 1);
      }
      paths.push({ path, depth });
    };
    run(.12 + Math.random() * .76, 0, .3 + Math.random() * .1, .028, 0);
    return paths;
  }
  function drawBolt(W, H, dpr, alpha) {
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const { path, depth } of bolt) for (const [w, color, k] of [[9, '#9fb8ff', .16], [2.2, '#f6f8ff', .95]]) {
      ctx.globalAlpha = alpha * k / (1 + depth * .6); ctx.strokeStyle = color; ctx.lineWidth = w * dpr / (1 + depth);
      ctx.beginPath(); path.forEach(([x, y], i) => i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function frame(t) {
    requestAnimationFrame(frame);
    if (!kind || document.hidden) return;
    const dt = Math.min(.05, last ? (t - last) / 1000 : 0); last = t;
    const dpr = Math.min(1.5, devicePixelRatio || 1), W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
    if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    ctx.clearRect(0, 0, W, H);
    const v = Math.min(1, speedKmh() / 220);
    if (kind === 'snow') {
      for (const d of drops) {
        // flakes fall and drift; at speed they stream out from the centre towards you
        const out = v * 1.6 * d.z;
        d.y += dt * (.06 + .08 * d.z) * (1 + out * 2); d.x += dt * (Math.sin(t * .0012 + d.s * 9) * .02 + (d.x - .5) * out);
        if (d.y > 1.05 || d.x < -.05 || d.x > 1.05) { d.y = -.05 + Math.random() * .3 * v; d.x = .5 + (Math.random() - .5) * (1 - v * .6); }
        const near = d.z > .92, r = (near ? 7 + d.s * 4 : 1.6 + d.z * 3.4) * dpr;
        ctx.globalAlpha = near ? .28 : .4 + .5 * d.z; ctx.drawImage(flake, d.x * W - r, d.y * H - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
      return;
    }
    const heavy = kind === 'storm', lean = .18 + v * .55, len = (heavy ? 34 : 26) * dpr;
    if (heavy && !calm?.matches) {
      nextBolt -= dt;
      if (nextBolt <= 0) { boltT = 0; bolt = makeBolt(); nextBolt = 8 + Math.random() * 10; }
      if (boltT >= 0) {                                // rises for .12 s, then fades once: never a strobe
        boltT += dt; const k = boltT < .12 ? boltT / .12 : Math.max(0, 1 - (boltT - .12) / .9);
        flash.style.opacity = (.3 * k).toFixed(3); drawBolt(W, H, dpr, k);
        if (boltT > .12 && k <= 0) { boltT = -1; bolt = null; }
      }
    } else if (boltT >= 0) { boltT = -1; bolt = null; flash.style.opacity = '0'; }
    for (const d of drops) {
      const z = LAYERS[d.layer].z;
      d.y += dt * (1.5 + 1.6 * z) * (heavy ? 1.25 : 1); d.x -= dt * lean * (heavy ? 1.3 : 1) * (.6 + .4 * z);
      if (d.y > 1.02) { d.y = -Math.random() * .2; d.x = Math.random() * 1.3; }
      if (d.x < -.1) d.x += 1.2;
    }
    ctx.strokeStyle = heavy ? '#c9d4e8' : '#d6deec'; ctx.lineCap = 'round';
    LAYERS.forEach((layer, n) => {
      ctx.globalAlpha = layer.a * (heavy ? 1.15 : 1); ctx.lineWidth = Math.max(.7, dpr * layer.w); ctx.beginPath();
      for (const d of drops) if (d.layer === n) { const x = d.x * W, y = d.y * H, l = len * (.45 + layer.z); ctx.moveTo(x, y); ctx.lineTo(x + lean * l * .55, y - l); }
      ctx.stroke();
    });
    // small rings that open and fade, only in the lowest fifth of the view
    for (let want = heavy ? 2 : 1; want > 0 && splashes.length < 40; want--) splashes.push({ x: Math.random(), y: .8 + Math.random() * .2, t: 0 });
    splashes = splashes.filter(p => (p.t += dt * 4) < 1);
    ctx.lineWidth = Math.max(.7, dpr * .8);
    for (const p of splashes) { const r = (1 + p.t * 5) * dpr * (p.y * 3 - 2); ctx.globalAlpha = .28 * (1 - p.t); ctx.beginPath(); ctx.ellipse(p.x * W, p.y * H, r, r * .35, 0, 0, 6.283); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
  return { canvas: cv };
}
