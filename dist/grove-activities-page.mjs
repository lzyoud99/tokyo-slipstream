/* Claude (Coconut Grove gameplay slice): the activities on the Grove page. Installed once by playcanvas-grove-drive.mjs
 * after phase 2 (one call, one per-frame update, one minimap draw); everything else stays in here:
 *  - loads dist/grove-activities.json (built by tools/grove/build-activities.mjs) and dresses the world
 *    (grove-activities-world.mjs);
 *  - Bayshore Precision: stop in the start box, pick a tier (1 / 2 / 3 or the buttons), 3-2-1, run, results, best per
 *    tier (localStorage key slipstream-grove-activities-v1);
 *  - Chop Shop: hot-spot parking slots (added to the page's slot list, filled by its parking pool), the objective
 *    tracker (what to do next) and delivery outcomes (why it failed), escape routes on the maps;
 *  - a "Precision" button in the waypoint guide and the course / hot spots / routes on both maps.
 * It reads phase 2 and the career and never pays anyone itself: each run event goes to ctx.onPrecision, and the page
 * pays for and records the run (grove-activity-records.mjs). The only shared state it touches is
 * phase2.police.busted, which it clears after reporting a bust (nothing else reads it). */
import { courseFromJson, makePrecisionRun, loadBest, chopObjective, makeChopTracker, inStartBox, checkEntry, TIERS, TIER_IDS } from './grove-activities.mjs';
import { buildActivityWorld } from './grove-activities-world.mjs';
import { chopPayout } from './grove-career.mjs';
import { buyZoneContains } from './grove-chop-shop.mjs';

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
  const { state, phase2, career, slots, byId, showBanner, getPlayer, raster, S, world } = ctx;
  let J;
  try { J = await (await fetch('./grove-activities.json')).json(); } catch (e) { console.warn('activities: no data', e); return { update() {}, drawMinimap() {} }; }
  const course = courseFromJson(J), shop = world.chopShop;
  course.medals = J.precision.medals;
  // the live Chop Shop may sit elsewhere than the data's (it is placed by the world): end every route at its door
  if (shop) for (const e of J.chop.escapes) if (e.pts) { const last = e.pts.at(-1); if (Math.hypot(last[0] - shop.x, last[1] - shop.z) > 6) e.pts.push(shop.approach, [shop.x, shop.z]); }
  const built = buildActivityWorld(ctx, course, J.chop);
  // hot-spot parking: fixed slots the page's parking pool fills (always cars waiting there)
  for (const h of J.chop.hotspots) for (const s of h.slots) slots.push({ x: s.x, z: s.z, heading: s.heading, kerb: false, hotspot: h.id });
  // the waypoint guide: a Precision button (the page's handler sets the waypoint from phase2.services)
  phase2.services.precision = { name: 'Bayshore Precision', x: course.start.x, z: course.start.z };
  const guide = byId('careerGuide');
  if (guide && !guide.querySelector('[data-career="precision"]')) { const b = document.createElement('button'); b.type = 'button'; b.dataset.career = 'precision'; b.textContent = 'Precision'; guide.appendChild(b); }
  // the tracker panel
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const panel = document.createElement('section'); panel.id = 'activityTracker'; panel.setAttribute('aria-live', 'polite'); panel.hidden = true;
  (byId('careerHud') || byId('gameShell')).appendChild(panel);
  panel.addEventListener('click', e => { const b = e.target.closest('[data-tier]'); if (b) { setTier(b.dataset.tier); b.blur(); } });

  const store = (() => { try { return localStorage; } catch { return { getItem: () => null, setItem() {} }; } })();
  const best = loadBest(store);
  let tierId = (() => { try { const t = store.getItem('slipstream-grove-precision-tier'); return TIERS[t] ? t : 'rookie'; } catch { return 'rookie'; } })();
  let run = makePrecisionRun(course, tierId), runShownT = 0, lastResult = null, flash = null;
  function setTier(t) {
    if (t === 'master' && getPlayer()?.loaner) { showBanner('Master', 'Needs your own garage car', 2); return; }
    if (!TIERS[t] || (run.stage !== 'idle' && run.stage !== 'armed' && run.stage !== 'done' && run.stage !== 'void')) return;
    tierId = t; try { store.setItem('slipstream-grove-precision-tier', t); } catch {}
    run = makePrecisionRun(course, tierId); lastResult = null; render(true);
  }
  addEventListener('keydown', e => {
    if (e.repeat || state.place !== 'roam' || state.mode !== 'driving') return;
    const k = { Digit1: 'rookie', Digit2: 'pro', Digit3: 'master' }[e.code];
    if (k && Math.hypot(state.x - course.start.x, state.z - course.start.z) < 40) setTier(k);
  });

  const chop = makeChopTracker();
  let prevCash = career.cash, prevHolding = null, chopFlash = null;
  const onRoad = (x, z) => { const c = raster.codeAt ? raster.codeAt(x, z) : raster.at(x, z); return c === S.ROAD || c === S.KERB; };
  const nearestHotspot = (x, z) => { let b = null; for (const h of J.chop.hotspots) { const d = Math.hypot(h.at[0] - x, h.at[1] - z); if (!b || d < b.d) b = { h, d }; } return b; };
  const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return (m ? m + ':' + (s < 10 ? '0' : '') : '') + s.toFixed(2) + (m ? '' : ' s'); };

  function sample() {
    const P = getPlayer();
    return { x: state.x, z: state.z, speed: state.speed, heading: state.heading, contacts: state.contacts || 0, onRoad: onRoad(state.x, state.z),
      airborne: !!(state.jet && (state.jet.alt > .4 || state.jet.lift)) || (ctx.airborne ? ctx.airborne(state) : false), wanted: phase2.police.wanted, bike: !!P?.bike, ownCar: !P?.stolen && !P?.loaner,
      place: state.place, mode: state.mode };
  }
  function chopSnapshot() {
    const P = getPlayer(), lc = phase2.lastCar, F = phase2.focus(), t = phase2.theft;
    const inStolen = state.mode === 'driving' && !!P?.stolen;
    const stolenParked = state.mode === 'onfoot' && lc?.obj?.stolen ? { dist: Math.hypot(phase2.person.x - lc.x, phase2.person.z - lc.z), inBay: !!shop && buyZoneContains(shop, lc.x, lc.z, 7.8, 7.5) } : null;
    const hs = nearestHotspot(F.x, F.z), type = (inStolen ? P : lc?.obj)?.style?.type;
    const busted = !!phase2.police.busted; if (busted) phase2.police.busted = false;
    let destroyed = false; try { destroyed = (inStolen || stolenParked) && !!(inStolen ? P : lc.obj).damageState?.().destroyed; } catch {}
    const holding = inStolen || !!stolenParked;
    let sold = 0; if (prevHolding && !holding && career.cash > prevCash) sold = career.cash - prevCash;
    prevCash = career.cash; prevHolding = holding;
    const shopDist = shop ? Math.hypot(F.x - shop.x, F.z - shop.z) : Infinity;
    const route = chop.hotspot ? J.chop.escapes.find(e => e.from === chop.hotspot && (phase2.police.wanted ? e.style === 'cover' || e.style === 'shortcut' : e.style === 'fast')) : null;
    return { place: state.place, mode: state.mode, inStolen, stolenParked, theft: t ? { stage: t.stage, hits: t.hits, steps: t.steps, alarm: t.alarm } : null,
      wanted: phase2.police.wanted, inBay: inStolen && !!shop && buyZoneContains(shop, state.x, state.z, 7.8, 7.5), speed: state.speed,
      nearCounter: !!shop?.counter && Math.hypot(phase2.person.x - shop.counter.x, phase2.person.z - shop.counter.z) < 1.8, shopDist,
      hotspotName: hs?.h.name, hotspotDist: hs?.d, hotspotNear: hs && hs.d < 90 ? hs.h.id : null,
      damage: state.damage, payout: type ? chopPayout(type, state.damage) : null, fullPayout: type ? chopPayout(type, 0) : null,
      route: route?.name, carRef: inStolen ? P : lc?.obj?.stolen ? lc.obj : null, destroyed, busted, sold };
  }

  /* ------------------------------------------------------------------------------- each frame */
  let uiT = 0, panelKey = '';
  function update(dt) {
    if (state.place !== 'roam' && state.place !== 'garage') { panel.hidden = true; return; }
    // precision
    const s = sample();
    for (const e of run.update(s, dt)) { onRunEvent(e); ctx.onPrecision?.(e); }   // the page pays for and records the run
    if ((run.stage === 'done' || run.stage === 'void') && (runShownT += dt) > 12 && !inStartBox(course, s)) { run = makePrecisionRun(course, tierId); runShownT = 0; }
    if (run.stage === 'idle' && runShownT) runShownT = 0;
    // chop shop
    const snap = chopSnapshot();
    for (const e of chop.update(snap, dt)) onChopEvent(e, snap);
    if (flash) flash.t -= dt; if (chopFlash) chopFlash.t -= dt;
    if ((uiT -= dt) <= 0) { uiT = .1; render(false, s, snap); }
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
  function onChopEvent(e) {
    if (e.kind === 'fail') { chopFlash = { title: 'Delivery failed · ' + e.why, detail: e.detail, tone: 'bad', t: 9 }; showBanner('Delivery failed', e.why, 3); }
    else if (e.kind === 'warn') { chopFlash = { title: e.why, detail: e.detail, tone: 'warn', t: 6 }; }
    else if (e.kind === 'delivered') chopFlash = { title: `Delivered · $${e.payout.toLocaleString('en-US')}`, detail: `In ${fmt(e.t)}. Damage lowers the payout; a clean car pays the most.`, tone: 'good', t: 8 };
  }

  /* ------------------------------------------------------------------------------- the panel */
  function render(force, s = sample(), snap = null) {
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
    } else if (snap && (snap.theft || snap.inStolen || snap.stolenParked || chopFlash?.t > 0) && state.place === 'roam') {
      const o = chopObjective(snap);
      if (chopFlash?.t > 0 && !(snap.theft || snap.inStolen || snap.stolenParked)) { tone = chopFlash.tone; html = `<div class="at-kind">Chop Shop</div><div class="at-title">${chopFlash.title}</div><div class="at-detail">${chopFlash.detail}</div>`; }
      else if (o) { tone = o.tone || (chopFlash?.t > 0 ? chopFlash.tone : '');
        html = `<div class="at-kind">Chop Shop${chop.had ? ' · ' + fmt(chop.t) : ''}</div><div class="at-title">${o.title}</div><div class="at-detail">${o.detail}</div>${chopFlash?.t > 0 ? `<div class="at-detail" style="color:#ff9e5e">${chopFlash.title}: ${chopFlash.detail}</div>` : ''}`; }
    } else if (state.place === 'roam' && state.mode === 'driving' && nearStart < 120) {
      const why = checkEntry(s, T), inBox = inStartBox(course, s);
      html = `<div class="at-kind">Bayshore Precision</div><div class="at-title">${inBox ? (why ? why : 'Stop to start') : 'Stop in the start box'}</div>
        <div class="at-detail">${inBox ? 'Come to a stop inside the white box: the countdown starts.' : `${Math.round(nearStart)} m · the white box on the Bayshore carriageway, facing up the road.`} ~900 m: Launch & Brake, Tigertail Corners, Clean Line.</div>${tiers()}${bestLine()}`;
    } else if (state.place === 'roam' && state.mode === 'onfoot' && snap && !phase2.inside) {
      const o = chopObjective(snap); if (o) html = `<div class="at-kind">Chop Shop</div><div class="at-title">${o.title}</div><div class="at-detail">${o.detail}</div>`;
    }
    const key = html + tone;
    if (!force && key === panelKey) return; panelKey = key;
    panel.className = tone; panel.innerHTML = html; panel.hidden = !html;
  }

  /* ------------------------------------------------------------------------------- the maps */
  const COL = { fast: '#ff8a3d', cover: '#5fd0ff', shortcut: '#c08bff', decoy: '#b8c0d0' };
  function drawPath(g, toScreen, pts, color, lw, dash) { g.save(); g.strokeStyle = color; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; if (dash) g.setLineDash(dash); g.beginPath();
    pts.forEach((p, i) => { const [x, y] = toScreen(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.restore(); }
  function drawLayers(g, toScreen, k, big) {
    const holding = chop.had;
    // escape routes while delivering (from the hot spot it started at, or all of them on the big map)
    if (holding || big) for (const e of J.chop.escapes) { if (!e.pts || (holding && chop.hotspot && e.from !== chop.hotspot) || (!holding && !big)) continue;
      drawPath(g, toScreen, e.pts, COL[e.style] || '#fff', (big ? 3 : 4) * k, holding ? null : [6 * k, 6 * k]);
      if (big && holding) { const m = e.pts[Math.floor(e.pts.length / 2)], [x, y] = toScreen(m[0], m[1]); g.font = 'bold 10px system-ui'; g.fillStyle = COL[e.style]; g.textAlign = 'left'; g.fillText(e.name, x + 6, y); } }
    // the course (always on the big map; on the minimap while it runs or near its start)
    if (big || run.stage === 'running' || run.stage === 'armed' || Math.hypot(state.x - course.start.x, state.z - course.start.z) < 250) {
      drawPath(g, toScreen, course.path.pts, '#ffd374', (big ? 3 : 5) * k, run.stage === 'running' ? null : [8 * k, 5 * k]);
      if (run.stage === 'running') { const nx = course.gates[run.next]; if (nx) { const [x, y] = toScreen(nx.x, nx.z); g.fillStyle = '#ffd374'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7 * k, 0, Math.PI * 2); g.fill(); g.stroke(); } }
      const [sx, sy] = toScreen(course.start.x, course.start.z); g.fillStyle = '#16181a'; g.strokeStyle = '#ffd374'; g.lineWidth = 3; g.fillRect(sx - 7 * k, sy - 7 * k, 14 * k, 14 * k); g.strokeRect(sx - 7 * k, sy - 7 * k, 14 * k, 14 * k);
    }
    // hot spots
    for (const h of J.chop.hotspots) { const [x, y] = toScreen(h.at[0], h.at[1]); g.fillStyle = '#ff9a2e'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7 * k, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#000'; g.font = `bold ${9 * k}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', x, y + .5); g.textBaseline = 'alphabetic';
    }
  }
  // the big map: drawn after phase 2's own layers (its drawBig sets bigMap._toScreen)
  const bigMap = byId('bigMap'), drawBig0 = phase2.drawBig;
  phase2.drawBig = () => { drawBig0(); if (!bigMap || bigMap.hidden || !bigMap._toScreen) return; const g = bigMap.getContext('2d'); drawLayers(g, bigMap._toScreen, 1, true);
    g.fillStyle = '#c8cdf0'; g.font = '600 12px system-ui'; g.textAlign = 'right'; g.fillText('■ Bayshore Precision start · ● P car hot spots · escape routes: orange fast, blue cover, purple shortcut', bigMap.width - 16, bigMap.height - 16); };

  window.__groveActivities = { course, data: J, get run() { return run; }, chop, setTier, best, built, render: () => render(true) };
  render(true);
  /* for the paid run (playcanvas-grove-drive.mjs): a fresh run (a borrowed car cannot enter Master, so it runs Rookie
   * this once), the silver time pay is measured against, and ending a run that was stopped from outside */
  function prepare(borrowed = false) { run = makePrecisionRun(course, borrowed && tierId === 'master' ? (tierId = 'rookie') : tierId); lastResult = null; runShownT = 0; render(true); }
  function cancelRun() { if (run.stage === 'done' || run.stage === 'void') return; run = makePrecisionRun(course, tierId); runShownT = 0; render(true); }
  return { update, drawMinimap: (g, toScreen) => drawLayers(g, toScreen, 1, false), course, data: J, prepare, cancelRun,
    par: t => course.medals[t].silver, get running() { return run.stage === 'running'; } };
}
