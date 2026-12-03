/* Claude: the v109 driving HUD (index.html .bottom-hud), driven from the PlayCanvas pages: big italic speed (#speed),
 * gear box (#gear), the skewed rev bar (#revBar), the OVERBOOST / THRUST meter (#boostName, #boostPercent,
 * #boostFill, #boostStatus). setDriving() switches the v109 game shell between its lobby and playing states
 * (.game.playing hides the hero and shows the speed, as in v109). */
import { display109 } from './settings109.mjs';
export function installHud109() {
  const $ = id => document.getElementById(id), shell = $('gameShell');
  const speed = $('speed'), unit = $('speedUnit'), gear = $('gear'), revs = [...document.querySelectorAll('#revBar i')];
  const name = $('boostName'), pct = $('boostPercent'), fill = $('boostFill'), status = $('boostStatus');
  let last = '', driving = null;
  return {
    setDriving(on) {
      if (on === driving) return; driving = on;
      shell?.classList.toggle('playing', on); document.body.classList.toggle('is-driving', on);
      if (!on) { shell?.classList.remove('boosting'); document.body.classList.remove('boosting'); }
    },
    update({ kmh = 0, reverse = false, gear: g = 1, rev = 0, boost = 100, lit = false, label = 'OVERBOOST', text = '', value = null, unit: unitText = null, gearText = null }) {   // v110.100: value / unit / gearText for aircraft and boats
      const mph = display109.units === 'mph';
      const velocity = value ?? Math.round(kmh * (mph ? .621371 : 1));
      const key = [velocity, mph, reverse, g, Math.round(rev * 20), Math.round(boost), lit, label, text, unitText, gearText].join();
      if (key === last) return; last = key;
      if (speed) speed.textContent = String(velocity).padStart(3, '0');
      if (unit) unit.textContent = unitText || (mph ? 'MPH' : 'KM/H');
      if (gear) gear.textContent = gearText ?? (reverse ? 'R' : String(g));
      revs.forEach((r, i) => r.classList.toggle('lit', (kmh > 0 || value > 0 || rev > 0) && i < rev * 20));
      if (name) name.textContent = label;
      if (pct) pct.textContent = Math.round(boost) + '%';
      if (fill) fill.style.width = boost + '%';
      if (status) status.textContent = text || (lit ? 'FULL SEND / HOLD YOUR LINE' : boost < 1 ? 'EMPTY / RELEASE BOOST TO REFILL' : boost < 99 ? 'RECHARGING / STAY IN THE FLOW' : 'READY WHEN YOU ARE');
      shell?.classList.toggle('boosting', lit); document.body.classList.toggle('boosting', lit);
    }
  };
}
