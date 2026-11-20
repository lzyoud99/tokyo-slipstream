/* Claude: the v109 driving HUD on the PlayCanvas pages: a big italic speed with the gear and a skewed rev bar
 * (bottom left), the OVERBOOST / THRUST meter with its status line (bottom right). Barlow / Barlow Condensed, navy
 * and sunset pink as in v109 (style.css). Pages call update() every frame; the element sits above the control bar. */
export function installHud109({ unit = 'KM/H' } = {}) {
  const el = document.createElement('div'); el.id = 'hud109'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="h-speed"><span class="h-label">GROUND SPEED</span><div class="h-line"><strong>000</strong><div><b class="h-gear">1</b><span>${unit}</span></div></div><div class="h-rev">${'<i></i>'.repeat(20)}</div></div>
    <div class="h-boost"><span class="h-label"><i></i><em>OVERBOOST</em><b>100%</b></span><div class="h-track"><i></i></div><small>READY WHEN YOU ARE</small></div>`;
  document.body.appendChild(el);
  // v109's screen treatment over the 3D view: the dark vignette at the edges and a fine film grain (style.css .vignette / .grain)
  const scene = document.getElementById('scene');
  for (const cls of ['v109-vignette', 'v109-grain']) { const d = document.createElement('div'); d.className = cls; d.setAttribute('aria-hidden', 'true'); scene?.after(d) ?? document.body.prepend(d); }
  const $ = s => el.querySelector(s), speed = $('strong'), gear = $('.h-gear'), revs = [...el.querySelectorAll('.h-rev i')];
  const name = $('.h-boost em'), pct = $('.h-boost b'), fill = $('.h-track i'), status = $('.h-boost small');
  let last = '';
  return {
    el,
    update({ kmh = 0, reverse = false, gear: g = 1, rev = 0, boost = 100, lit = false, label = 'OVERBOOST', text = '' }) {
      const key = [Math.round(kmh), reverse, g, Math.round(rev * 20), Math.round(boost), lit, label, text].join();
      if (key === last) return; last = key;
      speed.textContent = String(Math.round(kmh)).padStart(3, '0');
      gear.textContent = reverse ? 'R' : String(g);
      revs.forEach((r, i) => r.classList.toggle('lit', kmh > 0 && i < rev * 20));
      name.textContent = label; pct.textContent = Math.round(boost) + '%'; fill.style.width = boost + '%';
      status.textContent = text || (lit ? 'FULL SEND / HOLD YOUR LINE' : boost < 1 ? 'EMPTY / RELEASE BOOST TO REFILL' : boost < 99 ? 'RECHARGING / STAY IN THE FLOW' : 'READY WHEN YOU ARE');
      document.body.classList.toggle('boosting', lit);
    }
  };
}
