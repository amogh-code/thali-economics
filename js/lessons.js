// Eight small games. Each asks for a guess, then fills one part of the plate.
import * as E from './engine.js';
import { board, bill, h, say, scene, tag, tagMode, NAME, PLATE, rs, empty, go, wait } from './app.js';
import { makeMap, names, el } from './map.js';
import { makeCurve, MON } from './curve.js';
const done = new Set(), ORDER = ['rice', 'atta', 'tur', 'onion', 'tomato', 'potato', 'lpg', 'milk'];
const flat = v => Object.fromEntries(names.map(n => [n, v]));
const foodPath = (f, map) => E.pathOf(f, 2026, E.rainFromMap(f, map));

const coin = (v, name, cls = '') => h('div', { class: 'stack ' + cls }, h('div', { class: 'coins' }, ...Array.from({ length: Math.max(1, Math.round(v * 4)) }, (_, i) => h('i', { style: `--i:${i}` }))), h('b', {}, v < .1 ? Math.round(v * 100) + 'p' : rs(v)), h('span', {}, name));
const choices = (list, on) => h('div', { class: 'choices' }, ...list.map(([v, t, art]) => h('button', { 'data-touch': true, 'data-v': v, onclick: e => on(v, e.currentTarget) }, art || '', t)));
const lock = (box, right) => { for (const b of box.querySelectorAll('button')) { b.disabled = true; if ([].concat(right).includes(b.dataset.v)) b.classList.add('right'); } };

const L = {
  rice: { ask: 'What costs the most?', run(win) {
    const c = choices([['rice', 'Rice'], ['tur', 'Dal'], ['tomato', 'Tomato'], ['lpg', 'The flame']], v => { lock(c, 'lpg'); const p = k => k === 'lpg' ? E.gasCost(E.fuel('lpg', 2026, 7)) : E.price(k, 2026, 7) * E.grams[k] / 1000;
      board.append(h('div', { class: 'stacks' }, ...['tur', 'rice', 'tomato', 'lpg'].map(k => coin(p(k), k === 'lpg' ? 'Flame' : NAME[k], k)))); win(v === 'lpg', 'The flame beats the rice.'); }); board.append(c); } },
  atta: { ask: 'Kill the wheat. Dry it out.', run(win) {
    const box = h('div', { class: 'mapbox' }), meter = h('div', { class: 'duel' }), map = { jja: flat(0), son: flat(0) }; let n = 0, over = false;
    const M = makeMap(box, { onPaint(v, s) { map.jja[s] = v[s]; n += E.data.weights.atta[s] || 0; draw(); if (n > .6 && !over) { over = true; M.live = false; M.show(flat(-60), true); map.jja = flat(-60); setTimeout(() => { draw(); field(); win(true, 'Pumps soften the drought.'); }, 1100); } } }); M.grows('atta');
    const pc = f => Math.max(...E.rainEcho(f, E.rainFromMap(f, map)));
    const draw = () => meter.replaceChildren(...['atta', 'tur'].map(f => { const v = Math.exp(pc(f)) - 1; return h('div', {}, h('span', {}, NAME[f]), h('i', { style: `--n:${Math.min(1, v / .6)}` }), h('b', {}, `+${Math.round(v * 100)}%`)); }));
    const field = () => meter.after(h('div', { class: 'fields' }, ...[['Wheat', 91], ['Dal', 4]].map(([t, w]) => h('div', {}, h('div', { class: 'field' }, ...Array.from({ length: 100 }, (_, i) => h('i', { class: i < w ? 'w' : '' }))), h('span', {}, `${t}: ${w}% has irrigation`)))));
    draw(); board.append(box, meter); } },
  tur: { ask: 'June stays dry. When does dal peak?', run(win) {
    const real = E.realPath('tur', 2015), C = guessMonth({ min: 80, max: 165 }, k => { const v = foodPath('tur', { jja: flat(-40), son: flat(0) }), s = real[0] / v[0]; C.scale(80, 165); C.line(v.map(x => x * s), 'was'); C.line(real, 'now', 1600); C.text(5, real[5], '2015: ' + rs(real[5], 0)); win(Math.abs(k - 5) <= 1, 'One crop a year. The pain comes late.'); }); } },
  onion: { ask: 'Which sky makes onions dear?', run(win) {
    const art = v => h('i', { class: 'sky ' + v }), C = makeCurve(board, { h: 210, min: 0, max: 100, name: 'Onion price' }), base = E.pathOf('onion', 2019, []); C.line(base, 'was');
    const c = choices([['dry', 'Too little', art('dry')], ['ok', 'Just right', art('ok')], ['wet', 'Too much', art('wet')]], v => { lock(c, ['dry', 'wet']); for (const [a, b] of [[-45, 'dryl'], [45, 'wetl']]) C.line(E.pathOf('onion', 2019, E.rainFromMap('onion', { jja: flat(a), son: flat(a > 0 ? a : 0) })), b, 1200); const r = E.realPath('onion', 2019); setTimeout(() => { C.line(r, 'now', 1500); C.text(6, r[6], '2019: ' + rs(r[6], 0), 'note', 16, 'start'); }, 900); win(v !== 'ok', 'Both. Onions hate surprises.'); }); board.append(c); } },
  tomato: { ask: 'Tomatoes hit ₹110. Where in two months?', run(win) {
    const at = (y, m) => E.price('tomato', y, m), lab = ['Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'], v = [3, 4, 5, 6, 7, 8, 9, 10].map(m => at(2023, m)), C = makeCurve(board, { h: 280, labels: lab, min: 0, max: 200, name: 'Tomato price in 2023', onPick(_, y, how) { if (how === 'hover' || over) return; g = y; mark(); } }); let g = 110, over = false;
    C.line(v.slice(0, 6), 'now', 1200); const d = C.dot(6, g, 'here', 13), t = C.text(6, g, rs(g, 0), 'note', -22), mark = () => { d.setAttribute('cy', C.Y(g)); t.setAttribute('y', C.Y(g) - 22); t.textContent = rs(g, 0); };
    const b = h('button', { class: 'go', 'data-touch': true, onclick: () => { over = true; b.remove(); C.line([null, null, null, null, null, ...v.slice(5)], 'now', 900); C.dot(6, v[6]); C.text(6, v[6], rs(v[6], 0), 'note', 26); win(Math.abs(g - v[6]) < 20, 'Panic prices cure themselves.'); } }, 'That is my guess'); board.append(h('p', { class: 'hint' }, 'Drag the dot'), b); } },
  potato: { ask: 'When are potatoes cheapest?', run(win) {
    const s = Array.from({ length: 12 }, (_, k) => { let a = 0; for (let y = 2011; y < 2026; y++) a += E.price('potato', y, 6 + k) / E.price('potato', y, 5); return a / 15 * 100; }), lo = s.indexOf(Math.min(...s));
    const C = guessMonth({ min: 80, max: 140, unit: '' }, k => { C.line(s, 'now', 1400); C.text(lo, s[lo], 'Harvest', 'note', 24); win(Math.abs(k - lo) <= 1, 'The calendar beats the clouds.'); }); } },
  lpg: { ask: 'Which one hurts dinner more?', run(win) {
    const c = choices([['gas', '₹100 on the cylinder', h('i', { class: 'cyl' })], ['road', '₹10 on diesel', h('i', { class: 'lorry' })]], v => { lock(c, 'gas'); board.append(h('div', { class: 'stacks' }, coin(E.gasCost(1042) - E.gasCost(942), 'Cylinder', 'lpg'), coin(E.dieselCost(105) - E.dieselCost(95), 'Diesel', 'road'))); win(v === 'gas', 'Cooking burns more than trucking.'); }); board.append(c); } },
  milk: { ask: 'What does it all cost, month by month?', run(win) {
    const cr = E.data.recipe.crisil, ms = Object.keys(cr), v = ms.map(m => cr[m]), our = ms.map(m => E.realPlate(...m.split('-').map(Number)));
    const C = makeCurve(board, { h: 280, labels: ms.map(m => m.endsWith('-01') ? m.slice(0, 4) : ''), min: 24, max: 36, name: 'Cost of a veg thali: ours and Crisil' }); C.line(our, 'now', 2200);
    const b = h('button', { class: 'go', 'data-touch': true, onclick: () => { b.remove(); C.line(v, 'cr', 2200); win(true, 'Off by 16 paise.', 'Chalk: this plate. Blue: the thali cost Crisil publishes.'); } }, 'Check against Crisil'); board.append(b); } },
};
function guessMonth(o, on) {
  let over = false; const C = makeCurve(board, { h: 280, ...o, name: 'Tap a month', onPick(i, _, how) { if (over) return; r.setAttribute('x1', C.X(i)); r.setAttribute('x2', C.X(i)); if (how === 'down') { over = true; r.classList.add('fixed'); board.querySelector('.hint')?.remove(); on(i); } } }), r = C.rule(5); board.append(h('p', { class: 'hint' }, 'Tap a month')); C.svg.tabIndex = 0; let i = 5; C.svg.addEventListener('keydown', e => { if (over) return; if (e.key === 'ArrowLeft') i = Math.max(0, i - 1); else if (e.key === 'ArrowRight') i = Math.min(11, i + 1); else if (e.key === 'Enter') { over = true; on(i); return; } else return; r.setAttribute('x1', C.X(i)); r.setAttribute('x2', C.X(i)); }); return C;
}
export function lessons() {
  let cur = null;
  const paint = () => { for (const k of ORDER) { scene.set(k, done.has(k) ? 1 : 0); tag(k, NAME[k], '', (done.has(k) ? 'full' : 'hollow') + (k === cur ? ' on' : '')); } };
  const next = () => ORDER.find(k => !done.has(k));
  function open(k) {
    cur = k; board.replaceChildren(); paint(); say(L[k].ask);
    L[k].run((ok, line, more) => { done.add(k); setTimeout(() => { paint(); say(line); if (more) board.append(h('p', { class: 'hint' }, more)); const n = next();
      board.append(h('button', { class: 'go next', 'data-touch': true, onclick: () => n ? open(n) : end() }, n ? NAME[n] : 'The plate is full')); board.querySelector('.next').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 500); });
  }
  function end() { cur = null; paint(); say('Now beat the engine.'); board.replaceChildren(h('div', { class: 'choices' }, h('button', { 'data-touch': true, onclick: () => go('beat') }, 'Beat the engine'), h('button', { 'data-touch': true, onclick: () => go('kitchen') }, 'Play in the kitchen'), h('button', { 'data-touch': true, onclick: () => { done.clear(); open('rice'); } }, 'Empty the plate'))); }
  tagMode(open); next() ? open(next()) : end();
}
