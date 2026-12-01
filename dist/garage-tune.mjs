/* Garage customization (v110.42): paint, wheels, trim and mechanical upgrades, saved per car.
 * Pure: no PlayCanvas. The page rebuilds the car for the looks (paint, rims, trim, race calipers) and applies the
 * mechanical upgrades to the car's performance and suspension in place (no rebuild).
 *
 *   mods = { paint, rims, trim, tune: { engine 0-3, brakes 0-2, tyres 0-2, susp 0-2 }, owned: the same parts, the highest
 *          stage paid for (v110.72: a stage is paid for once and can be refitted free) }
 *   perf = playcanvas-vehicles performance(): { power, top (m/s), resist, grip, brake, mass, electric } or null (the
 *          Rennsport's own tune: power 1, top 80 / 1.03 m/s, resist 1, grip 1, brake 1)                       */
export const MODS_KEY = 'slipstream-grove-mods';
export const STAGE_PRICE = 250;

export const UPGRADES = {
  engine: [{ name: 'Stock' }, { name: 'Stage 1', power: 1.1, top: 1.03 }, { name: 'Stage 2', power: 1.2, top: 1.06 }, { name: 'Stage 3', power: 1.32, top: 1.09 }],
  brakes: [{ name: 'Stock' }, { name: 'Sport', brake: 1.12 }, { name: 'Race', brake: 1.25 }],
  tyres: [{ name: 'Street' }, { name: 'Sport', grip: 1.05 }, { name: 'Semi-slick', grip: 1.1 }],
  // stiffer springs and bars, a lower body, a little more grip from the flatter platform
  susp: [{ name: 'Stock' }, { name: 'Sport', hz: 1.22, arb: 1.35, zeta: 1.1, drop: .018, grip: 1.02 }, { name: 'Track', hz: 1.45, arb: 1.7, zeta: 1.2, drop: .034, grip: 1.04 }]
};
export const UPGRADE_LABEL = { engine: 'Engine', brakes: 'Brakes', tyres: 'Tyres', susp: 'Suspension' };

// wheel finishes (playcanvas-vehicles wheelGeometry colours); stock keeps the car's own
export const RIMS = {
  stock: { name: 'Stock', colors: null },
  black: { name: 'Gloss black', colors: { spoke: '#121316', spokeFace: '#1d1f23', lip: '#2a2d31', barrel: '#121316' } },
  chrome: { name: 'Chrome', colors: { spoke: '#aeb5bb', spokeFace: '#e3e7ea', lip: '#f1f3f5', barrel: '#7d848a' } },
  gold: { name: 'Gold', colors: { spoke: '#8a6a24', spokeFace: '#c9a24a', lip: '#d8b860', barrel: '#5c4818' } },
  bronze: { name: 'Bronze', colors: { spoke: '#5b4630', spokeFace: '#86694a', lip: '#9a7b58', barrel: '#3c2f21' } },
  white: { name: 'White', colors: { spoke: '#c9cdd0', spokeFace: '#eceef0', lip: '#f5f6f7', barrel: '#9ea3a7' } }
};
// trim: what happens to the window surrounds, mirror caps and rear wing (grilles and intakes stay black)
export const TRIMS = { stock: { name: 'Stock (black)' }, chrome: { name: 'Chrome' }, body: { name: 'Body colour' }, gold: { name: 'Gold accents' } };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const HEX = /^#[0-9a-f]{6}$/i;
export const STOCK_TUNE = { engine: 0, brakes: 0, tyres: 0, susp: 0 };

/* sanitize whatever came out of storage */
export function cleanMods(m = {}, paints = {}) {
  const t = m.tune || {}, own = m.owned || {}, stage = (k, v) => clamp(Math.round(Number(v) || 0), 0, UPGRADES[k].length - 1);
  return {
    paint: paints[m.paint] || HEX.test(m.paint || '') ? m.paint : null,
    rims: RIMS[m.rims] ? m.rims : 'stock',
    trim: TRIMS[m.trim] ? m.trim : 'stock',
    tune: Object.fromEntries(Object.keys(UPGRADES).map(k => [k, stage(k, t[k])])),
    owned: Object.fromEntries(Object.keys(UPGRADES).map(k => [k, Math.max(stage(k, t[k]), stage(k, own[k]))]))   // what is fitted is owned
  };
}
/* what fitting `stage` of `part` costs: only the stages above the highest one already paid for */
export const upgradeCost = (mods, part, stage) => Math.max(0, stage - Math.max(mods.owned?.[part] || 0, mods.tune?.[part] || 0)) * STAGE_PRICE;
/* the stages worth buying next: the first unpaid stage of each part */
export function upgradesLeft(mods, skip = () => false) {
  return Object.keys(UPGRADES).filter(k => !skip(k)).map(k => ({ k, stage: Math.max(mods.owned?.[k] || 0, mods.tune?.[k] || 0) + 1 }))
    .filter(q => q.stage < UPGRADES[q.k].length).map(q => ({ ...q, name: UPGRADES[q.k][q.stage].name + ' ' + UPGRADE_LABEL[q.k].toLowerCase(), price: upgradeCost(mods, q.k, q.stage) }));
}
/* what a stage does, against the stock part, in a few words */
export function upgradeEffect(part, stage) {
  const u = UPGRADES[part][stage], pc = v => '+' + Math.round((v - 1) * 100) + '%', list = [];
  if (u.power) list.push(pc(u.power) + ' power'); if (u.top) list.push(pc(u.top) + ' top speed'); if (u.brake) list.push(pc(u.brake) + ' braking'); if (u.grip) list.push(pc(u.grip) + ' grip'); if (u.hz) list.push('less body roll');
  return list.join(', ') || 'Standard part';
}
export function loadAllMods(storage) { try { return JSON.parse(storage?.getItem(MODS_KEY) || '{}') || {}; } catch { return {}; } }
export function loadMods(storage, id, paints) { return cleanMods(loadAllMods(storage)[id], paints); }
export function saveMods(storage, id, mods) {
  try { const all = loadAllMods(storage); all[id] = mods; storage?.setItem(MODS_KEY, JSON.stringify(all)); return true; } catch { return false; }
}

/* the speed-dependent drag multiplier that puts the car's top speed where the power says (playcanvas-vehicles
 * performance()): drive (360 p / top) = .48 + resist (.035 top + .00035 top^2) */
const resistFor = (p, top) => (360 * p / top - .48) / (.035 * top + .00035 * top * top);

/* mechanical upgrades on a performance record; all stock returns the record itself (or null for the Rennsport) */
export function tunedPerf(base, tune = STOCK_TUNE) {
  const e = UPGRADES.engine[tune.engine || 0], b = UPGRADES.brakes[tune.brakes || 0], t = UPGRADES.tyres[tune.tyres || 0], s = UPGRADES.susp[tune.susp || 0];
  if (!e.power && !b.brake && !t.grip && !s.grip) return base;
  const P = base || { power: 1, top: 80 / 1.03, resist: 1, grip: 1, brake: 1 };
  const power = P.power * (e.power || 1), top = P.top * (e.top || 1);
  const r0 = resistFor(P.power, P.top), r1 = resistFor(power, top);
  return { ...P, power, top, resist: r0 > 0 && r1 > 0 ? P.resist * r1 / r0 : P.resist, grip: P.grip * (t.grip || 1) * (s.grip || 1), brake: P.brake * (b.brake || 1), tuned: true };
}
/* suspension overrides for vehicle-suspension makeSuspension (relative to the car's chassis class) */
export function suspOverrides(chassis, level = 0) {
  const s = UPGRADES.susp[level || 0];
  if (!s.hz) return {};
  return { hz: chassis.hz * s.hz, arb: chassis.arb * s.arb, zeta: Math.min(.8, chassis.zeta * s.zeta), bump: chassis.bump * .85 };
}
export const rideDrop = level => UPGRADES.susp[level || 0].drop || 0;
/* race brakes get yellow calipers (a visible part, so it is a rebuild) */
export const caliperColors = brakes => brakes >= 2 ? { caliper: '#d9a514', caliperFace: '#f2c230' } : brakes === 1 ? { caliper: '#c4232f', caliperFace: '#de3a43' } : null;

/* the trim recolour for partsToGeometry: (face, part, tint, paint) -> [tint, kind] | null */
export function trimRecolor(trim, paintHex) {
  if (!trim || trim === 'stock') return null;
  return (face, part) => {
    if (face.material !== 'trim') return null;
    const c = part.component;
    if (c !== 'mirror' && c !== 'rearWing' && c !== 'body') return null;     // window line, mirror caps, wing
    if (trim === 'chrome') return ['#d4d9dd', 'metal'];
    if (trim === 'gold') return ['#c9a24a', 'metal'];
    if (trim === 'body' && paintHex && c !== 'body') return [paintHex, 'paint'];   // mirror caps and wing in paint
    return null;
  };
}

/* a short summary line for the menu */
export function modsSummary(m) {
  const up = Object.keys(UPGRADES).filter(k => m.tune?.[k]).map(k => UPGRADES[k][m.tune[k]].name + ' ' + UPGRADE_LABEL[k].toLowerCase());
  return [m.rims !== 'stock' ? RIMS[m.rims].name + ' wheels' : '', m.trim !== 'stock' ? TRIMS[m.trim].name + ' trim' : '', ...up].filter(Boolean).join(' · ') || 'Stock';
}
