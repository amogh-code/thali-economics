// The whole model, in plain arithmetic. No network, no AI.
import D from './data.js';

export const data = D;
export const FOODS = Object.keys(D.engine.foods);
export const H = 12;
export const KM = 500;            // assumed average road trip of the food
export const KM_PER_L = 3.5;      // heavy truck
export const LOAD_KG = 16000;
export const EMPTY_BACK = 1.3;    // part of the return trip runs empty
const G = D.recipe.grams;
const [Y0, M0] = D.months0.split('-').map(Number);

export const at = (y, m) => (y - Y0) * 12 + (m - M0);
export const price = (food, y, m) => D.prices[food][at(y, m)];
export const fuel = (k, y, m) => D.fuel[k][at(y, m)];
export const grams = G;
export const litresPerPlate = FOODS.reduce((s, f) => s + G[f], 0) / 1000 * KM * EMPTY_BACK / (KM_PER_L * LOAD_KG);
export const gasCost = lpg => lpg / 14.2 * G.lpg / 1000;
export const dieselCost = d => d * litresPerPlate;

// Rain painted on the map: percent of normal per state, for June-August and September-November.
// Returns six months x [dry growing, wet growing, wet harvest] for one crop.
export function rainFromMap(food, map) {
  const w = D.weights[food];
  const q = Array.from({ length: 6 }, () => [0, 0, 0]);
  if (!w) return q;
  for (const s in w) {
    const n = D.states[s].n;
    for (let j = 0; j < 6; j++) {
      const a = (j < 3 ? map.jja[s] || 0 : map.son[s] || 0) / 100 * n[j];
      if (j < 3) q[j][a < 0 ? 0 : 1] += Math.abs(a) * w[s];
      else if (a > 0) q[j][2] += a * w[s];
    }
  }
  return q;
}
export const rainOfYear = (food, y) => D.q[food] ? D.q[food][y] : [];

// Nobody knows what happens beyond the worst year on record, so rain is held at that worst.
export function held(food, q) {
  const seen = D.engine.foods[food].seen;
  const k = D.kinds.map((kind, i) => { const s = q.reduce((t, r) => t + r[i], 0); return s > seen[kind] ? seen[kind] / s : 1; });
  return k.every(v => v === 1) ? q : q.map(r => r.map((v, i) => v * k[i]));
}
// Log price change caused by rain, June to May.
export function rainEcho(food, q) {
  q = held(food, q);
  const B = D.kinds.map(k => D.engine.foods[food].rain[k]);
  const out = new Array(H).fill(0);
  q.forEach((r, j) => r.forEach((v, i) => { if (v) for (let k = j; k < H; k++) out[k] += v * B[i][k - j]; }));
  return out;
}

// Price path of one food, June to May, from the real May price of year y.
export function pathOf(food, y, q) {
  const e = D.engine.foods[food], p0 = price(food, y, 5), gap = D.gap[food][y];
  const r = rainEcho(food, q);
  return e.season.map((s, k) => p0 * Math.exp(s + e.bounce[k] * gap + r[k]));
}
// The same path from an engine that never saw that year.
export const hiddenPath = (food, y) => D.engine.tests[y][food].map(v => price(food, y, 5) * Math.exp(v));
export const realPath = (food, y) => Array.from({ length: H }, (_, k) => price(food, y, 6 + k));

// Everything for the kitchen: a plate per month, and what caused the change.
export function plate({ year = 2026, map = null, rainYear = null, lpg, diesel, lpg0, diesel0 }) {
  const months = Array.from({ length: H }, () => ({ foods: {}, dry: 0 }));
  let rain = new Array(H).fill(0), extreme = false;
  for (const f of FOODS) {
    const q = rainYear ? rainOfYear(f, rainYear) : map ? rainFromMap(f, map) : [];
    const a = pathOf(f, year, q), b = pathOf(f, year, []);
    a.forEach((v, k) => { months[k].foods[f] = v * G[f] / 1000; rain[k] += (v - b[k]) * G[f] / 1000; });
    const seen = D.engine.foods[f].seen;
    D.kinds.forEach((kind, i) => { if (q.reduce((s, r) => s + r[i], 0) > seen[kind] * 1.02 && D.engine.foods[f].rain[kind].some(v => v)) extreme = true; });
  }
  const gas = gasCost(lpg) - gasCost(lpg0), road = dieselCost(diesel) - dieselCost(diesel0);
  months.forEach((m, k) => {
    m.gas = gasCost(lpg); m.road = road;
    m.total = FOODS.reduce((s, f) => s + m.foods[f], 0) + m.gas + road;
    m.normal = m.total - rain[k] - gas - road;
    m.sd = D.engine.plate_sd[k];
  });
  return { months, rain, gas, road, extreme };
}
// Cost of the plate as it really was.
export function realPlate(y, m, withGas = true) {
  const i = at(y, m);
  if (i >= D.prices.rice.length) return null;
  const food = FOODS.reduce((s, f) => s + D.prices[f][i] * G[f] / 1000, 0);
  return withGas ? (D.fuel.lpg[i] == null ? null : food + gasCost(D.fuel.lpg[i])) : food;
}
