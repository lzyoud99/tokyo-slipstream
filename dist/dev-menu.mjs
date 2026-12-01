import { devFlags } from './playcanvas-physics.mjs';

/* Claude: the developer menu (v109's, simplified to what matters while testing). Type "devdevdevdevdev" anywhere
 * (not in a text field); the first time this session it asks for the developer password, checked against its
 * SHA-256 hash (the password itself is not in the code). Settings last for the browser session.
 *   Infinite boost   the Roadster's jet tank never runs down
 *   Invincible       no damage: no dents, no power loss, no bent steering
 *   No-clip          drive through traffic, walls and buildings (the edge of the map stays closed)
 *   No Police        disables wanted stars and pursuits in The Grove
 *   Hitboxes         the collision overlay (collision-overlay.mjs): every collider around the car
 *   Power            x1 / x2 / x4 engine power (top speed raised with it)
 *   Unlock all cars  every car in the garage, the secret one included
 * Pages read `dev` (and the physics reads devFlags) every frame. */
const DEV_HASH = '531d0717cf3012e092c4c6258004f677cae3fa5b80483dd849f33bf94d581d49';
const KEY = 'tokyo-slipstream-dev', UNLOCK = 'tokyo-slipstream-dev-unlocked';
const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
export const dev = Object.assign({ infiniteBoost: false, invincible: false, noclip: false, power: 1, allCars: false, hitboxes: false, noPolice: false }, load());
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(dev)); } catch {} };
const sync = () => { devFlags.noclip = dev.noclip; devFlags.power = dev.power; };
sync();

async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const unlocked = () => { try { return sessionStorage.getItem(UNLOCK) === '1'; } catch { return false; } };

let installed = null;
export function installDevMenu({ onUnlockCars = () => {}, onChange = () => {}, hasPolice = false } = {}) {
  if (installed) { installed.cb = { onUnlockCars, onChange, hasPolice }; if (dev.allCars) onUnlockCars(); return installed; }   // once per page
  const api = installed = { cb: { onUnlockCars, onChange, hasPolice } };
  let buf = '';
  const style = document.createElement('style');
  style.textContent = `#devMenu{position:fixed;right:1rem;top:5.5rem;z-index:10000;width:15.5rem;padding:.7rem .85rem;border-radius:.6rem;background:rgba(10,14,22,.94);color:#ebe6dc;font:600 .85rem system-ui,sans-serif;box-shadow:0 8px 30px #0008}
#devMenu h3{margin:0 0 .5rem;font-size:.8rem;letter-spacing:.12em;color:#ffd374}#devMenu label{display:flex;align-items:center;gap:.5rem;margin:.35rem 0;font-weight:500}
#devMenu select{margin-left:auto}#devMenu .row{display:flex;gap:.4rem;margin-top:.55rem}#devMenu button{flex:1;padding:.3rem;border-radius:.35rem;border:0;background:#2b3442;color:#fff;font:inherit;cursor:pointer}
#devGate{position:fixed;inset:0;z-index:10001;display:flex;align-items:center;justify-content:center;background:#05061099}#devGate form{padding:1rem;border-radius:.6rem;background:#111723;color:#ebe6dc;font:600 .9rem system-ui,sans-serif;display:grid;gap:.5rem;width:16rem}
#devGate input{padding:.4rem;border-radius:.35rem;border:1px solid #445;background:#0b0f17;color:#fff}#devGate .msg{color:#ff8b7b;font-weight:500;min-height:1em}`;
  document.head.appendChild(style);
  function panel() {
    document.getElementById('devMenu')?.remove();
    const p = document.createElement('div'); p.id = 'devMenu'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Developer menu');
    p.innerHTML = `<h3>DEVELOPER</h3>
      <label><input type="checkbox" data-k="infiniteBoost"> Infinite boost (jets)</label>
      <label><input type="checkbox" data-k="invincible"> Invincible (no damage)</label>
      <label><input type="checkbox" data-k="noclip"> No-clip</label>
      <label><input type="checkbox" data-k="hitboxes"> Hitboxes (collision overlay)</label>
      <label>Power <select data-k="power"><option value="1">×1</option><option value="2">×2</option><option value="4">×4</option></select></label>
      <label><input type="checkbox" data-k="allCars"> ${api.cb.hasPolice ? 'Unlock Everything' : 'Unlock all cars'}</label>
      ${api.cb.hasPolice ? '<label><input type="checkbox" data-k="noPolice"> No Police</label>' : ''}
      <div class="row"><button type="button" data-a="reset">Reset</button><button type="button" data-a="close">Close · Esc</button></div>`;
    for (const el of p.querySelectorAll('[data-k]')) {
      const k = el.dataset.k;
      if (el.type === 'checkbox') el.checked = !!dev[k]; else el.value = String(dev[k]);
      el.addEventListener('change', () => { dev[k] = el.type === 'checkbox' ? el.checked : Number(el.value); save(); sync(); if (k === 'allCars' && dev.allCars) api.cb.onUnlockCars(); api.cb.onChange(dev); el.blur(); });
    }
    p.querySelector('[data-a=close]').onclick = () => p.remove();
    p.querySelector('[data-a=reset]').onclick = () => { Object.assign(dev, { infiniteBoost: false, invincible: false, noclip: false, power: 1, allCars: false, hitboxes: false, noPolice: false }); save(); sync(); api.cb.onChange(dev); panel(); };
    document.body.appendChild(p);
  }
  function gate() {
    const g = document.createElement('div'); g.id = 'devGate';
    g.innerHTML = `<form><span>Developer password</span><input type="password" autocomplete="off"><span class="msg"></span><button type="submit">Unlock</button></form>`;
    const f = g.querySelector('form'), inp = g.querySelector('input'), msg = g.querySelector('.msg');
    f.onsubmit = async e => { e.preventDefault(); if ((await sha256(inp.value)) !== DEV_HASH) { msg.textContent = 'Wrong password.'; inp.select(); return; }
      try { sessionStorage.setItem(UNLOCK, '1'); } catch {} g.remove(); panel(); };
    g.addEventListener('keydown', e => { if (e.key === 'Escape') g.remove(); e.stopPropagation(); });
    document.body.appendChild(g); inp.focus();
  }
  addEventListener('keydown', e => {
    if (e.key === 'Escape') document.getElementById('devMenu')?.remove();
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.key.length !== 1) return;
    buf = (buf + e.key.toLowerCase()).slice(-15);
    if (buf === 'devdevdevdevdev') { buf = ''; unlocked() ? panel() : gate(); }
  });
  if (dev.allCars) onUnlockCars();
  api.open = () => (unlocked() ? panel() : gate());
  return api;
}
