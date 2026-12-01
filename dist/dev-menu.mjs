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
export function installDevMenu({ onUnlockCars = () => {}, onChange = () => {}, onOpen = () => {}, addMoney = null, hasPolice = false } = {}) {
  const callbacks = { onUnlockCars, onChange, onOpen, addMoney, hasPolice };
  if (installed) {
    installed.cb = callbacks;
    if (dev.allCars) onUnlockCars();
    return installed;
  }

  const api = installed = { cb: callbacks };
  let buf = '';
  const style = document.createElement('style');
  style.textContent = `
#devMenu, #devGate { box-sizing:border-box; width:min(440px,calc(100% - 32px)); max-height:calc(100% - 32px); margin:auto; overflow:auto; background:#0c0f20; color:#ebe6dc; border:1px solid #3d4892; border-radius:6px; padding:20px 22px; box-shadow:0 20px 60px #000a; font:600 13px var(--font,system-ui); }
#devMenu::backdrop, #devGate::backdrop { background:#050610b3; }
#devMenu h3, #devGate h3 { margin:0 0 12px; color:#ff9d6c; font:800 italic 16px var(--display,system-ui); letter-spacing:1.6px; }
#devMenu label, #devGate label { display:flex; align-items:center; gap:8px; margin:0 0 10px; color:#a7afe0; }
#devMenu input[type=checkbox] { accent-color:#ff9d6c; }
#devMenu select, #devMenu input[type=number], #devGate input { box-sizing:border-box; min-width:0; background:#141934; color:#fff; border:1px solid #373f70; border-radius:3px; padding:8px; font:600 13px ui-monospace,monospace; }
#devMenu select { margin-left:auto; }
#devMenu .row, #devGate .row { display:flex; flex-wrap:wrap; gap:10px; }
#devMenu button, #devGate button { background:#ff9d6c; color:#120c08; border:0; border-radius:3px; padding:9px 14px; font:800 11px var(--font,system-ui); letter-spacing:1.4px; text-transform:uppercase; cursor:pointer; }
#devMenu button[data-a=close] { background:#222849; color:#ebe6dc; }
#devMenu form { border-top:1px solid #373f70; margin:12px 0; padding-top:12px; }
#devMenu input[type=number] { flex:1 1 110px; width:100%; }
#devGate input { width:100%; }
#devMenu output, #devGate .msg { display:block; min-height:18px; margin:8px 0; color:#a7afe0; font-size:11px; }
`;
  document.head.appendChild(style);

  function dialog(id, contents) {
    document.getElementById(id)?.remove();
    const box = document.createElement('dialog');
    box.id = id;
    box.setAttribute('aria-label', 'Developer mode');
    box.innerHTML = `<h3>DEVELOPER MODE</h3>${contents}`;
    box.addEventListener('cancel', event => { event.preventDefault(); box.remove(); });
    box.addEventListener('keydown', event => event.stopPropagation());
    box.addEventListener('keyup', event => event.stopPropagation());
    (document.fullscreenElement || document.body).appendChild(box);
    box.showModal();
    return box;
  }

  function panel() {
    const p = dialog('devMenu', `
      <label><input type="checkbox" data-k="infiniteBoost"> Infinite boost (jets)</label>
      <label><input type="checkbox" data-k="invincible"> Invincible (no damage)</label>
      <label><input type="checkbox" data-k="noclip"> No-clip</label>
      <label><input type="checkbox" data-k="hitboxes"> Hitboxes (collision overlay)</label>
      <label>Power <select data-k="power"><option value="1">×1</option><option value="2">×2</option><option value="4">×4</option></select></label>
      <label><input type="checkbox" data-k="allCars"> ${api.cb.hasPolice ? 'Unlock Everything' : 'Unlock all cars'}</label>
      ${api.cb.hasPolice ? '<label><input type="checkbox" data-k="noPolice"> No Police</label>' : ''}
      ${api.cb.addMoney ? `<form><label for="devAmount">Amount to add ($)</label><div class="row"><input id="devAmount" type="number" min="1" step="1" value="10000" required><button type="submit">Add Money</button></div><output role="status"></output></form>` : ''}
      <div class="row"><button type="button" data-a="reset">Reset</button><button type="button" data-a="close">Close · Esc</button></div>`);
    for (const el of p.querySelectorAll('[data-k]')) {
      const k = el.dataset.k;
      if (el.type === 'checkbox') el.checked = !!dev[k]; else el.value = String(dev[k]);
      el.addEventListener('change', () => {
        dev[k] = el.type === 'checkbox' ? el.checked : Number(el.value);
        save(); sync();
        if (k === 'allCars' && dev.allCars) api.cb.onUnlockCars();
        api.cb.onChange(dev);
      });
    }
    const form = p.querySelector('form');
    if (form) form.addEventListener('submit', event => {
      event.preventDefault();
      const amount = form.querySelector('input').valueAsNumber;
      const balance = api.cb.addMoney(amount);
      form.querySelector('output').textContent = Number.isSafeInteger(balance)
        ? 'Added $' + amount.toLocaleString('en-US') + ' · Balance $' + balance.toLocaleString('en-US')
        : 'Enter a whole dollar amount that fits in your balance.';
    });
    p.querySelector('[data-a=close]').onclick = () => p.remove();
    p.querySelector('[data-a=reset]').onclick = () => {
      Object.assign(dev, { infiniteBoost: false, invincible: false, noclip: false, power: 1, allCars: false, hitboxes: false, noPolice: false });
      save(); sync(); api.cb.onChange(dev); panel();
    };
  }

  function gate() {
    const g = dialog('devGate', `<form><label for="devPassword">PASSWORD</label><input id="devPassword" type="password" autocomplete="off" autofocus><div class="msg" role="status"></div><button type="submit">Unlock</button></form>`);
    const f = g.querySelector('form'), inp = g.querySelector('input'), msg = g.querySelector('.msg');
    f.onsubmit = async e => {
      e.preventDefault();
      const matches = (await sha256(inp.value)) === DEV_HASH;
      if (!g.isConnected) return;
      if (!matches) { msg.textContent = 'Wrong password.'; inp.select(); return; }
      try { sessionStorage.setItem(UNLOCK, '1'); } catch {}
      g.remove(); panel();
    };
  }

  api.open = () => {
    if (document.getElementById('devMenu') || document.getElementById('devGate')) return;
    api.cb.onOpen();
    if (unlocked()) panel(); else gate();
  };
  addEventListener('keydown', e => {
    if (e.target.closest?.('input, select, textarea, [contenteditable]') || e.repeat || e.key.length !== 1) return;
    buf = (buf + e.key.toLowerCase()).slice(-15);
    if (buf === 'devdevdevdevdev') { buf = ''; api.open(); }
  });
  if (dev.allCars) onUnlockCars();
  return api;
}
