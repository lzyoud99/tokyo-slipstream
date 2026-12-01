/* The activities on the Grove page, installed once by playcanvas-grove-drive.mjs after phase 2:
 *  - loads dist/grove-activities.json (built by tools/grove/build-activities.mjs) and dresses the world;
 *  - Bayshore Precision: stop in the start box, pick a tier (1 / 2 / 3 or the buttons), 3-2-1, run, results, best per
 *    tier (localStorage key slipstream-grove-activities-v1);
 *  - the course and the car parks on both maps.
 * v110.80: free play only. Nothing is paid, and the Chop Shop's objectives and routes are gone. */
import { courseFromJson, makePrecisionRun, loadBest, inStartBox, checkEntry, TIERS, TIER_IDS } from './grove-activities.mjs';
import { buildActivityWorld } from './grove-activities-world.mjs';

const CSS = `
#activityTracker { margin-top: 6px; width: 290px; max-width: 100%; padding: 8px 10px; border-radius: 3px; background: #0b0f27e0; border: 1px solid #323967; color: #e9f4ff; font: 600 11px/1.35 var(--font, system-ui); pointer-events: auto; }
#activityTracker[hidden] { display: none; }
#activityTracker .at-kind { font: 700 9px var(--font, system-ui); letter-spacing: 1.6px; color: #ffd374; text-transform: uppercase; }
#activityTracker .at-title { font: 800 13px var(--font, system-ui); letter-spacing: .6px; margin: 2px 0 3px; text-transform: uppercase; }
#activityTracker.warn { border-color: #ff8a3d; } #activityTracker.warn .at-title { color: #ff9e5e; }
#activityTracker.bad { border-color: #ff4a5a; } #activityTracker.bad .at-title { color: #ff6a78; }
#activityTracker.good { border-color: #7bfaba; } #activityTracker.good .at-title { color: #7bfaba; }
#activityTracker .at-detail { color: #c8d4ec; font-weight: 500; }
#activityTracker .at-clock { font: 800 22px var(--font, system-ui); letter-spacing: 1px; color: #fff; margin: 2px 0; font-variant-numeric: tabular-nums; }
#activityTracker .at-row { display: flex; justify-content: space-between; gap: 8px; color: #c8d4ec; font-weight: 500; }
#activityTracker .at-tiers { display: flex; gap: 4px; margin-top: 5px; }
#activityTracker .at-tiers button { flex: 1; padding: 4px 0; border-radius: 2px; border: 1px solid #3a4272; background: #151a3a; color: #e9f4ff; font: 700 10px var(--font, system-ui); letter-spacing: 1px; cursor: pointer; }
#activityTracker .at-tiers button[aria-pressed="true"] { border-color: #ffd374; color: #ffd374; }
#activityTracker .medal-gold { color: #ffd374; } #activityTracker .medal-silver { color: #d7dde8; } #activityTracker .medal-bronze { color: #e0a070; }
@media (max-width: 700px), (max-height: 450px) { #activityTracker { width: 230px; font-size: 9px; padding: 6px 8px; } #activityTracker .at-title { font-size: 11px; } #activityTracker .at-clock { font-size: 17px; } }
`;

export async function installActivities(ctx) {
  const { state, phase2, slots, byId, showBanner, getPlayer, raster, S, world } = ctx;
  let J;
  try { J = await (await fetch('./grove-activities.json')).json(); } catch (e) { console.warn('activities: no data', e); return { update() {}, drawMinimap() {} }; }
  const course = courseFromJson(J);
  course.medals = J.precision.medals;
  const built = buildActivityWorld(ctx, course, J.chop);
  // hot-spot parking: fixed slots the page's parking pool fills (always cars waiting there)
  for (const h of J.chop.hotspots) for (const s of h.slots) slots.push({ x: s.x, z: s.z, heading: s.heading, kerb: false, hotspot: h.id });
  phase2.services.precision = { name: 'Bayshore Precision', x: course.start.x, z: course.start.z };   // named on the map
  // the tracker panel
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const panel = document.createElement('section'); panel.id = 'activityTracker'; panel.setAttribute('aria-live', 'polite'); panel.hidden = true;
  (byId('playHud') || byId('gameShell')).appendChild(panel);
  panel.addEventListener('click', e => { const b = e.target.closest('[data-tier]'); if (b) { setTier(b.dataset.tier); b.blur(); } });

  const store = (() => { try { return localStorage; } catch { return { getItem: () => null, setItem() {} }; } })();
  const best = loadBest(store);
  let tierId = (() => { try { const t = store.getItem('slipstream-grove-precision-tier'); return TIERS[t] ? t : 'rookie'; } catch { return 'rookie'; } })();
  let run = makePrecisionRun(course, tierId), runShownT = 0, lastResult = null, flash = null;
  function setTier(t) {
    if (!TIERS[t] || (run.stage !== 'idle' && run.stage !== 'armed' && run.stage !== 'done' && run.stage !== 'void')) return;
    tierId = t; try { store.setItem('slipstream-grove-precision-tier', t); } catch {}
    run = makePrecisionRun(course, tierId); lastResult = null; render(true);
  }
  addEventListener('keydown', e => {
    if (e.repeat || state.place !== 'roam' || state.mode !== 'driving') return;
    const k = { Digit1: 'rookie', Digit2: 'pro', Digit3: 'master' }[e.code];
    if (k && Math.hypot(state.x - course.start.x, state.z - course.start.z) < 40) setTier(k);
  });

  const onRoad = (x, z) => { const c = raster.codeAt ? raster.codeAt(x, z) : raster.at(x, z); return c === S.ROAD || c === S.KERB; };
  const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return (m ? m + ':' + (s < 10 ? '0' : '') : '') + s.toFixed(2) + (m ? '' : ' s'); };

  function sample() {
    const P = getPlayer();
    return { x: state.x, z: state.z, speed: state.speed, heading: state.heading, contacts: state.contacts || 0, onRoad: onRoad(state.x, state.z),
      airborne: !!(state.jet && (state.jet.alt > .4 || state.jet.lift)) || (ctx.airborne ? ctx.airborne(state) : false), bike: !!P?.bike,
      place: state.place, mode: state.mode };
  }
  /* ------------------------------------------------------------------------------- each frame */
  let uiT = 0, panelKey = '';
  function update(dt) {
    if (state.place !== 'roam' && state.place !== 'garage') { panel.hidden = true; return; }
    // precision
    const s = sample();
    for (const e of run.update(s, dt)) onRunEvent(e);
    if ((run.stage === 'done' || run.stage === 'void') && (runShownT += dt) > 12 && !inStartBox(course, s)) { run = makePrecisionRun(course, tierId); runShownT = 0; }
    if (run.stage === 'idle' && runShownT) runShownT = 0;
    if (flash) flash.t -= dt;
    if ((uiT -= dt) <= 0) { uiT = .1; render(false, s); }
  }
  function onRunEvent(e) {
    if (e.kind === 'armed') showBanner('Bayshore Precision · ' + TIERS[tierId].name, 'Hold still · 1 / 2 / 3 changes the tier', 2);
    else if (e.kind === 'count') showBanner(String(e.n), '', .9);
    else if (e.kind === 'go') showBanner('GO', TIERS[tierId].name, 1);
    else if (e.kind === 'falsestart') showBanner('False start', e.why, 2.5);
    else if (e.kind === 'section') showBanner(e.name, e.brief, 3);
    else if (e.kind === 'trap') showBanner(`Trap ${Math.round(e.speed * 3.6)} km/h`, e.cost ? `+${e.cost.toFixed(1)} s over ${Math.round(e.limit * 3.6)} km/h` : `Under ${Math.round(e.limit * 3.6)} km/h · clean`, 2);
    else if (e.kind === 'miss') showBanner('Missed gate', `${e.gate.name} · +${e.cost} s`, 2);
    else if (e.kind === 'wide') showBanner('Wide', `${e.gate.name} · +${e.cost} s`, 1.5);
    else if (e.kind === 'contact') flash = { text: `Contact +${e.cost} s`, t: 1.2 };
    else if (e.kind === 'void') { showBanner('Run void', e.why, 4); lastResult = { void: e.why }; }
    else if (e.kind === 'finish') showBanner('Finish ' + fmt(e.t), 'Now stop in the box', 2);
    else if (e.kind === 'result') {
      const r = e.result, isBest = best.offer(tierId, r);
      lastResult = { ...r, isBest };
      showBanner(`${r.medal ? r.medal.toUpperCase() + ' · ' : ''}${fmt(r.score)}`, isBest ? 'New best · ' + TIERS[tierId].name : 'Best ' + fmt(best.get(tierId).score), 4);
    }
  }
  /* ------------------------------------------------------------------------------- the panel */
  function render(force, s = sample()) {
    let html = '', tone = '';
    const R = run, T = TIERS[tierId], nearStart = Math.hypot(state.x - course.start.x, state.z - course.start.z);
    const tiers = () => `<div class="at-tiers">${TIER_IDS.map((t, i) => `<button type="button" data-tier="${t}" aria-pressed="${t === tierId}">${i + 1} · ${TIERS[t].name}</button>`).join('')}</div>`;
    const bestLine = () => { const b = best.get(tierId), m = course.medals?.[tierId]; return `<div class="at-row"><span>Best ${b ? fmt(b.score) + (b.medal ? ` · <b class="medal-${b.medal}">${b.medal}</b>` : '') : '—'}</span><span>Gold ${m ? m.gold + ' s' : '—'}</span></div>`; };
    if (R.stage === 'running' || R.stage === 'stopping' || R.stage === 'armed') {
      const sec = course.sections[R.section], next = course.gates[R.next];
      html = `<div class="at-kind">Bayshore Precision · ${T.name}</div>
        <div class="at-title">${R.stage === 'armed' ? 'Get ready · ' + Math.max(1, Math.ceil(R.count)) : R.stage === 'stopping' ? 'Stop in the box' : (R.section + 1) + ' / 3 · ' + sec.name}</div>
        <div class="at-clock">${fmt(R.stage === 'stopping' ? R.finishT : R.t)}${R.penalties() ? ` <small style="font-size:12px;color:#ff9e5e">+${R.penalties().toFixed(1)} s</small>` : ''}</div>
        <div class="at-row"><span>${flash?.t > 0 ? `<b style="color:#ff9e5e">${flash.text}</b>` : next && R.stage === 'running' ? 'Next: ' + (next.kind === 'start' ? 'the start line' : next.name + (next.kind === 'trap' ? ' (trap)' : next.kind === 'apex' ? ' (apex)' : '')) : ''}</span><span>Contacts ${R.contacts}${T.maxContacts < Infinity ? ' / ' + T.maxContacts : ''}</span></div>`;
    } else if (lastResult && (R.stage === 'done' || R.stage === 'void')) {
      const r = lastResult;
      if (r.void) { tone = 'bad'; html = `<div class="at-kind">Bayshore Precision · ${T.name}</div><div class="at-title">Run void</div><div class="at-detail">${r.void} Drive back to the start box to try again.</div>`; }
      else { tone = r.medal ? 'good' : '';
        html = `<div class="at-kind">Bayshore Precision · ${T.name}${r.isBest ? ' · new best' : ''}</div>
          <div class="at-title">${r.medal ? `<span class="medal-${r.medal}">${r.medal}</span> · ` : ''}${fmt(r.score)}</div>
          <div class="at-row"><span>Time ${fmt(r.time)}</span><span>Penalties +${r.penalties.toFixed(1)}</span><span>Stop −${r.bonus.toFixed(1)}</span></div>
          <div class="at-row"><span>Trap ${Math.round((r.trapSpeed || 0) * 3.6)} km/h</span><span>Contacts ${r.contacts}</span><span>Off road ${r.offroad.toFixed(1)} s</span></div>
          <div class="at-detail">${r.clean ? 'Clean run.' : r.faults.slice(0, 3).map(f => `${f.what} +${f.cost.toFixed(1)}`).join(' · ')}</div>${bestLine()}`; }
    } else if (state.place === 'roam' && state.mode === 'driving' && nearStart < 120) {
      const why = checkEntry(s, T), inBox = inStartBox(course, s);
      html = `<div class="at-kind">Bayshore Precision</div><div class="at-title">${inBox ? (why ? why : 'Stop to start') : 'Stop in the start box'}</div>
        <div class="at-detail">${inBox ? 'Come to a stop inside the white box: the countdown starts.' : `${Math.round(nearStart)} m · the white box on the Bayshore carriageway, facing up the road.`} ~900 m: Launch & Brake, Tigertail Corners, Clean Line.</div>${tiers()}${bestLine()}`;
    }
    const key = html + tone;
    if (!force && key === panelKey) return; panelKey = key;
    panel.className = tone; panel.innerHTML = html; panel.hidden = !html;
  }

  /* ------------------------------------------------------------------------------- the maps */
  function drawPath(g, toScreen, pts, color, lw, dash) { g.save(); g.strokeStyle = color; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; if (dash) g.setLineDash(dash); g.beginPath();
    pts.forEach((p, i) => { const [x, y] = toScreen(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.restore(); }
  function drawLayers(g, toScreen, k, big) {
    // the course (always on the big map; on the minimap while it runs or near its start)
    if (big || run.stage === 'running' || run.stage === 'armed' || Math.hypot(state.x - course.start.x, state.z - course.start.z) < 250) {
      drawPath(g, toScreen, course.path.pts, '#ffd374', (big ? 3 : 5) * k, run.stage === 'running' ? null : [8 * k, 5 * k]);
      if (run.stage === 'running') { const nx = course.gates[run.next]; if (nx) { const [x, y] = toScreen(nx.x, nx.z); g.fillStyle = '#ffd374'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7 * k, 0, Math.PI * 2); g.fill(); g.stroke(); } }
      const [sx, sy] = toScreen(course.start.x, course.start.z); g.fillStyle = '#16181a'; g.strokeStyle = '#ffd374'; g.lineWidth = 3; g.fillRect(sx - 7 * k, sy - 7 * k, 14 * k, 14 * k); g.strokeRect(sx - 7 * k, sy - 7 * k, 14 * k, 14 * k);
    }
    // car parks
    for (const h of J.chop.hotspots) { const [x, y] = toScreen(h.at[0], h.at[1]); g.fillStyle = '#7fb2ff'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7 * k, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#000'; g.font = `bold ${9 * k}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', x, y + .5); g.textBaseline = 'alphabetic';
    }
  }
  // the big map: drawn after phase 2's own layers (its drawBig sets bigMap._toScreen)
  const bigMap = byId('bigMap'), drawBig0 = phase2.drawBig;
  phase2.drawBig = () => { drawBig0(); if (!bigMap || bigMap.hidden || !bigMap._toScreen) return; const g = bigMap.getContext('2d'); drawLayers(g, bigMap._toScreen, 1, true);
    g.fillStyle = '#c8cdf0'; g.font = '600 12px system-ui'; g.textAlign = 'right'; g.fillText('■ Bayshore Precision start · ● P car parks', bigMap.width - 16, bigMap.height - 16); };

  window.__groveActivities = { course, data: J, get run() { return run; }, setTier, best, built, render: () => render(true) };
  render(true);
  /* for the page: a fresh run, ending one from outside, and whether one is under way */
  function prepare() { run = makePrecisionRun(course, tierId); lastResult = null; runShownT = 0; render(true); }
  function cancelRun() { if (run.stage === 'done' || run.stage === 'void') return; run = makePrecisionRun(course, tierId); runShownT = 0; render(true); }
  return { update, drawMinimap: (g, toScreen) => drawLayers(g, toScreen, 1, false), course, data: J, prepare, cancelRun,
    get active() { return ['armed', 'running', 'stopping'].includes(run.stage); } };
}
