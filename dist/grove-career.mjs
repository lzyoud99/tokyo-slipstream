
const KEY = 'slipstream-grove-career-v1';
export const GARAGE_COST = 1800;
export const STARTER_CAR = 'civic';
export const BANK_TAKE = 4800;
const BANK_COOLDOWN = 5 * 60 * 1000;

export const dollars = value => '$' + value.toLocaleString('en-US');

export function carPrice(id, entry) {
  if (id === STARTER_CAR) return 1200;
  return Math.max(3000, Math.ceil((entry.power || 650000) / 50000) * 750);
}

export function chopPayout(style, damage) {
  const base = ({ kei: 650, sedan: 850, van: 950, pickup: 1050, suv: 1100, sport: 1400 })[style] || 850;
  return Math.round(base * (1 - .65 * Math.max(0, Math.min(1, damage || 0))) / 10) * 10;
}

export function loadCareer(storage, now = Date.now) {
  function read() {
    try {
      const s = JSON.parse(storage.getItem(KEY));
      if (s && typeof s === 'object') {
        const cash = Number.isSafeInteger(s.cash) ? Math.max(0, s.cash) : 0;
        const cars = Array.isArray(s.cars) ? s.cars.filter(id => typeof id === 'string') : [];
        return { cash, garage: s.garage === true, cars, bankReady: Number.isSafeInteger(s.bankReady) ? s.bankReady : 0 };
      }
    } catch {}
    return { cash: 0, garage: false, cars: [], bankReady: 0 };
  }
  let profile = read();
  let loot = 0;
  function save() {
    try { storage.setItem(KEY, JSON.stringify(profile)); } catch {}
  }
  function spend(amount) {
    if (!Number.isSafeInteger(amount) || amount < 0 || profile.cash < amount) return false;
    profile.cash -= amount;
    return true;
  }
  return {
    get cash() { return profile.cash; },
    get garage() { return profile.garage; },
    get loot() { return loot; },
    get bankWait() { return Math.max(0, Math.ceil((profile.bankReady - now()) / 1000)); },
    owns(id) { return profile.cars.includes(id); },
    buyGarage() {
      if (profile.garage || !spend(GARAGE_COST)) return false;
      profile.garage = true;
      save();
      return true;
    },
    buyCar(id, price) {
      if (!profile.garage || profile.cars.includes(id) || !spend(price)) return false;
      profile.cars.push(id);
      save();
      return true;
    },
    charge(amount) {
      if (!spend(amount)) return false;
      save();
      return true;
    },
    earn(amount) {
      if (!Number.isSafeInteger(amount) || amount <= 0 || !Number.isSafeInteger(profile.cash + amount)) return false;
      profile.cash += amount;
      save();
      return true;
    },
    sell(style, damage) {
      const payout = chopPayout(style, damage);
      profile.cash += payout;
      save();
      return payout;
    },
    rob() {
      if (loot || now() < profile.bankReady) return false;
      loot = BANK_TAKE;
      profile.bankReady = now() + BANK_COOLDOWN;
      save();
      return true;
    },
    stash() {
      const payout = loot;
      loot = 0;
      profile.cash += payout;
      save();
      return payout;
    },
    bust() { loot = 0; }
  };
}
