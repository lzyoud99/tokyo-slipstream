/* Claude: the v109 page shell on the PlayCanvas pages (index.html / style.css): the menu strip (GARAGE, TUNING,
 * TRAFFIC, SETTINGS, AUDIO / VIDEO tabs that open one panel at a time, each with a one-line summary), the HOW TO
 * PLAY modal, the Miami clock in the top bar, and the WEATHER selector (v109's list: Sunset, Clear night, Clear
 * day, Rain, Storm, Dense fog, Snow) with its readout over the road (icon, name, temperature). The weather applies
 * live: lighting and sky (playcanvas-atmosphere.mjs), rain / snow / lightning over the view (weatherfx.mjs) and
 * v109's grip (playcanvas-physics.mjs weatherFlags). The games keep their own controls (same ids as before). */
import { WEATHERS, onWeather, setWeather, weather } from './playcanvas-atmosphere.mjs';
import { weatherFlags } from './playcanvas-physics.mjs';
import { installWeatherFx } from './weatherfx.mjs';
import { buildSoundtrack } from './music109.mjs';
import { display109, installSettings109, volume109 } from './settings109.mjs';
const $ = id => document.getElementById(id);

export function installUi109({ speedKmh = () => 0 } = {}) {
  installSettings109();
  const drivingSpeed = () => speedKmh() / (display109.units === 'mph' ? .621371 : 1);
  installMusic(drivingSpeed);
  // menu tabs (v109 game.js): one panel open at a time
  const tabs = [...document.querySelectorAll('.menu-tab')];
  for (const tab of tabs) tab.addEventListener('click', () => {
    const open = tab.getAttribute('aria-expanded') !== 'true';
    for (const o of tabs) { o.setAttribute('aria-expanded', 'false'); $(o.dataset.panel).hidden = true; }
    if (open) { tab.setAttribute('aria-expanded', 'true'); const p = $(tab.dataset.panel); p.hidden = false; requestAnimationFrame(() => p.scrollIntoView({ block: 'nearest', behavior: 'smooth' })); }
  });
  const sel = el => el && (el.selectedOptions?.[0]?.textContent || el.value || '');
  const summaries = () => {
    const set = (id, t) => { const e = $(id); if (e) e.textContent = t; };
    set('garageSummary', (sel($('carSelect')) || '').toUpperCase());
    set('tuningSummary', 'STEER ' + ($('steeringSettingValue')?.textContent || '').toUpperCase());
    set('trafficSummary', sel($('traffic')).toUpperCase());
    set('settingsSummary', WEATHERS[weather]?.label.toUpperCase() || '');
    set('graphicsSummary', ($('camera')?.textContent || '').replace(/ · C$/, '').toUpperCase() + ' · ' + sel($('resolution')));
  };
  document.querySelectorAll('#garageSettings input, #garageSettings select, #garageSettings button:not(.menu-tab)').forEach(el => {
    for (const ev of ['input', 'change', 'click']) el.addEventListener(ev, () => setTimeout(summaries));
  });
  addEventListener('keyup', () => setTimeout(summaries)); setTimeout(summaries, 600); setInterval(summaries, 2000);

  // HOW TO PLAY
  const help = $('helpModal');
  const openHelp = () => {
    help.hidden = false;
    help.dispatchEvent(new Event('game-overlay-open'));
    $('closeHelp')?.focus({ preventScroll: true });
  };
  const closeHelp = () => { help.hidden = true; $('helpBtn')?.focus({ preventScroll: true }); };
  $('helpBtn')?.addEventListener('click', openHelp); $('closeHelp')?.addEventListener('click', closeHelp); $('gotIt')?.addEventListener('click', closeHelp);
  help?.addEventListener('click', e => { if (e.target === help) closeHelp(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && help && !help.hidden) closeHelp(); });

  // the Miami clock (v109 header)
  const clock = () => { const t = $('tokyoTime'); if (t) t.textContent = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'America/New_York' }).format(new Date()); };
  clock(); setInterval(clock, 30000);

  // weather: selector, readout, overlay, grip
  const ws = $('weatherSelect');
  if (ws) { ws.value = weather; ws.addEventListener('change', () => { setWeather(ws.value); ws.blur(); }); }
  installWeatherFx($('gameShell') || document.body, drivingSpeed);
  onWeather((key, w) => {
    if (ws && ws.value !== key) ws.value = key;
    const set = (id, t) => { const e = $(id); if (e) e.textContent = t; };
    set('weatherIcon', w.icon); set('weatherLabel', w.label.toUpperCase()); set('weatherTemp', w.temperature);
    weatherFlags.grip = w.grip;
    document.body.dataset.weather = key;
    summaries();
  });
}

function installMusic(speedKmh) {
  const toggle = $('musicBtn'), style = $('musicStyle'), track = $('musicTrack');
  let playing = true, audio = null, soundtrack = null;
  try {
    playing = localStorage.getItem('tokyo-slipstream-music') !== 'off';
    style.value = localStorage.getItem('tokyo-slipstream-music-style') === 'heavy' ? 'heavy' : 'calm';
  } catch {}
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
  const sync = () => { toggle.setAttribute('aria-pressed', String(playing)); toggle.textContent = playing ? 'Music on · N' : 'Music off · N'; };
  sync();
  function start(event) {
    if (!event.isTrusted || !playing) return;
    if (!audio) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Context) return;
      audio = new Context();
      soundtrack = buildSoundtrack(audio, audio.destination, song => { track.value = song.name + ' · ' + song.artist; });
      soundtrack.setStyle(style.value);
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  }
  function toggleMusic(event) {
    playing = !playing;
    save('tokyo-slipstream-music', playing ? 'on' : 'off');
    sync();
    start(event);
  }
  toggle.addEventListener('click', toggleMusic);
  $('skipTrackBtn').addEventListener('click', e => { start(e); soundtrack?.next(); });
  style.addEventListener('change', () => {
    save('tokyo-slipstream-music-style', style.value);
    soundtrack?.setStyle(style.value);
  });
  addEventListener('pointerdown', start, { passive: true });
  addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input, select, textarea')) return;
    if (e.code === 'KeyN') toggleMusic(e);
    else {
      if (e.code === 'BracketRight') soundtrack?.next();
      if (['KeyW', 'ArrowUp', 'Enter', 'Space'].includes(e.code)) start(e);
    }
  });
  setInterval(() => {
    if (!soundtrack || audio.state !== 'running') return;
    const body = document.body;
    const audible = playing && !document.hidden && $('sound').getAttribute('aria-pressed') === 'true';
    const level = body.classList.contains('game-active') ? .62 : body.classList.contains('game-paused') ? .2 : .45;
    soundtrack.update(audible ? level * volume109.music : 0, speedKmh());
  }, 40);
}
