const VOLUME_KEY = 'tokyo-slipstream-volume';
const UNITS_KEY = 'tokyo-slipstream-units';
const DISTANCE_KEY = 'slipstream-3d-draw-distance';

export const volume109 = { engine: 1, fx: 1, music: 1 };
export const display109 = { units: 'kmh', distance: 1 };
try {
  const saved = JSON.parse(localStorage.getItem(VOLUME_KEY) || '{}');
  for (const name of Object.keys(volume109)) {
    if (Number.isFinite(saved[name])) volume109[name] = Math.max(0, Math.min(1, saved[name]));
  }
  display109.units = localStorage.getItem(UNITS_KEY) === 'mph' ? 'mph' : 'kmh';
  const distance = Number(localStorage.getItem(DISTANCE_KEY));
  if (distance >= .65 && distance <= 1.5) display109.distance = distance;
} catch {}

function save(key, value) { try { localStorage.setItem(key, value); } catch {} }

export function installSettings109() {
  const units = document.getElementById('speedUnits');
  units.value = display109.units;
  function setUnits(value) {
    units.value = display109.units = value;
    save(UNITS_KEY, value);
  }
  units.addEventListener('change', () => setUnits(units.value));
  addEventListener('keydown', e => {
    if (e.code !== 'KeyU' || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.('input, select, textarea')) return;
    setUnits(display109.units === 'kmh' ? 'mph' : 'kmh');
  });
  const range = document.getElementById('drawDistance');
  const distanceOut = document.getElementById('drawDistanceValue');
  range.value = Math.round(display109.distance * 100);
  distanceOut.value = range.value + '%';
  range.addEventListener('input', () => {
    display109.distance = range.valueAsNumber / 100;
    distanceOut.value = range.value + '%';
    save(DISTANCE_KEY, display109.distance);
    document.dispatchEvent(new Event('slipstream-draw-distance'));
  });
  for (const [key, id] of Object.entries({ engine: 'volEngine', fx: 'volFx', music: 'volMusic' })) {
    const slider = document.getElementById(id);
    const output = document.getElementById(id + 'Value');
    slider.value = Math.round(volume109[key] * 100);
    output.value = slider.value + '%';
    slider.addEventListener('input', () => {
      volume109[key] = slider.valueAsNumber / 100;
      output.value = slider.value + '%';
      save(VOLUME_KEY, JSON.stringify(volume109));
    });
  }
}

export function bindDrawDistance(camera) {
  const stock = camera.farClip;
  const sync = () => { camera.farClip = stock * display109.distance; };
  sync();
  document.addEventListener('slipstream-draw-distance', sync);
}

const chaseViews = { normal: [7.9, .25], far: [11.5, .41], low: [5.7, .12], bird: [13.5, 1.18] };
export function bindChaseView(onChange) {
  const select = document.getElementById('chasePreset');
  const key = 'slipstream-3d-chase-view';
  try {
    const saved = localStorage.getItem(key);
    if (Object.hasOwn(chaseViews, saved)) select.value = saved;
  } catch {}
  const sync = () => onChange(...chaseViews[select.value]);
  sync();
  select.addEventListener('change', () => { sync(); save(key, select.value); });
}
