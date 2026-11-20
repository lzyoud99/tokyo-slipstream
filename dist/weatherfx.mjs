/* Claude: rain, storm and snow over the 3D view (v109 drew its weather as a 2D layer over the road, so does this).
 * Rain: slanted streaks that lean further with speed; Storm: a heavier downpour and lightning (a white flash and
 * an after-glow); Snow: drifting flakes that stream towards you at speed. Clear, Night and Fog draw nothing. One
 * canvas over the game view, drawn on its own animation frame at device pixels (capped at 1.5x for cost). */
import { onWeather } from './playcanvas-atmosphere.mjs';
export function installWeatherFx(host, speedKmh = () => 0) {
  const cv = document.createElement('canvas'); cv.className = 'weather-fx'; cv.setAttribute('aria-hidden', 'true');
  Object.assign(cv.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
  host.appendChild(cv);
  const flash = document.createElement('div'); flash.className = 'weather-flash'; flash.setAttribute('aria-hidden', 'true');
  Object.assign(flash.style, { position: 'absolute', inset: '0', pointerEvents: 'none', background: '#e8eeff', opacity: '0' });
  host.appendChild(flash);
  const ctx = cv.getContext('2d');
  let kind = null, drops = [], last = 0, nextBolt = 4, boltT = -1;
  const reset = () => {
    const n = kind === 'storm' ? 420 : kind === 'rain' ? 240 : kind === 'snow' ? 260 : 0;
    drops = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), z: .3 + Math.random() * .7, s: Math.random() }));
  };
  onWeather(k => { kind = ['rain', 'storm', 'snow'].includes(k) ? k : null; reset(); cv.style.display = kind ? 'block' : 'none'; if (!kind) flash.style.opacity = '0'; });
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
      ctx.fillStyle = '#f4f7ff';
      for (const d of drops) {
        // flakes fall and drift; at speed they stream out from the centre towards you
        const out = v * 1.6 * d.z;
        d.y += dt * (.06 + .08 * d.z) * (1 + out * 2); d.x += dt * (Math.sin(t * .0012 + d.s * 9) * .02 + (d.x - .5) * out);
        if (d.y > 1.05 || d.x < -.05 || d.x > 1.05) { d.y = -.05 + Math.random() * .3 * v; d.x = .5 + (Math.random() - .5) * (1 - v * .6); }
        const r = (1 + d.z * 2.4) * dpr; ctx.globalAlpha = .45 + .45 * d.z; ctx.beginPath(); ctx.arc(d.x * W, d.y * H, r, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else {
      const heavy = kind === 'storm', lean = .18 + v * .55, len = (heavy ? 34 : 26) * dpr;
      ctx.strokeStyle = heavy ? '#c9d4e8' : '#d6deec'; ctx.lineWidth = Math.max(1, dpr * .9); ctx.beginPath();
      for (const d of drops) {
        d.y += dt * (1.6 + 1.4 * d.z) * (heavy ? 1.25 : 1); d.x -= dt * lean * (heavy ? 1.3 : 1);
        if (d.y > 1.02) { d.y = -Math.random() * .2; d.x = Math.random() * 1.3; }
        if (d.x < -.1) d.x += 1.2;
        const x = d.x * W, y = d.y * H, l = len * (.5 + d.z);
        ctx.moveTo(x, y); ctx.lineTo(x + lean * l * .55, y - l);
      }
      ctx.globalAlpha = heavy ? .42 : .34; ctx.stroke(); ctx.globalAlpha = 1;
      if (heavy) {                                   // lightning: a bright flash, a flicker, then an after-glow
        nextBolt -= dt;
        if (nextBolt <= 0) { boltT = 0; nextBolt = 5 + Math.random() * 9; }
        if (boltT >= 0) {
          boltT += dt; const a = boltT < .08 ? .75 : boltT < .14 ? .1 : boltT < .22 ? .55 : Math.max(0, .55 - (boltT - .22) * 1.4);
          flash.style.opacity = a.toFixed(3); if (a <= 0) boltT = -1;
        }
      }
    }
  }
  requestAnimationFrame(frame);
  return { canvas: cv };
}
