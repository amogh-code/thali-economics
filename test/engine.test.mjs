import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../js/engine.js';
const near = (a, b, t) => assert.ok(Math.abs(a - b) < t, `${a} vs ${b}`);
const fuel26 = { lpg: 913, lpg0: 913, diesel: 95.2, diesel0: 95.2 };

test('plate matches Crisil in months that did not set the recipe', () => {
  const r = E.data.recipe; let s = 0, n = 0;
  for (const m in r.crisil) if (!r.used.includes(m)) { const [y, k] = m.split('-').map(Number); s += Math.abs(E.realPlate(y, k) - r.crisil[m]); n++; }
  assert.equal(n, 32); assert.ok(s / n < 0.25, s / n);
});
test('no rain change and no fuel change means no change', () => {
  const p = E.plate({ map: { jja: {}, son: {} }, ...fuel26 });
  assert.ok(p.rain.every(v => Math.abs(v) < 1e-9)); near(p.months[3].total, p.months[3].normal, 1e-9);
});
test('dal country drying lifts dal far more than wheat', () => {
  const jja = Object.fromEntries(Object.keys(E.data.states).map(s => [s, -40]));
  const up = f => Math.max(...E.rainEcho(f, E.rainFromMap(f, { jja, son: {} })));
  assert.ok(up('tur') > 1.5 * up('atta')); assert.ok(up('tur') > 0.08);
});
test('100 rupees on a cylinder is about 43 paise a plate', () => near(E.gasCost(1013) - E.gasCost(913), 0.43, 0.01));
test('painting a real year on the map gives nearly the real index', () => {
  for (const y of [2009, 2015, 2019, 2023]) {
    const names = Object.keys(E.data.states), m = {};
    for (const s of ['jja', 'son']) m[s] = Object.fromEntries(names.map((n, i) => [n, E.data.rain[y][s][i]]));
    const sum = q => q.reduce((a, r) => a + r[0] - r[1], 0);
    near(sum(E.rainFromMap('tur', m)), sum(E.rainOfYear('tur', y)), 0.12);
  }
});
test('hidden-year predictions and scores are finite and better than assuming no change', () => {
  const s = E.data.engine.score; assert.ok(s.engine < s.flat);
  for (const y in E.data.engine.tests) for (const f of E.FOODS) assert.ok(E.hiddenPath(f, +y).every(v => v > 0 && v < 700));
});
