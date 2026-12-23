import * as E from './engine.js';
import { makeScene, SPOT } from './scene.js';
import { makeMap, names, el, powder } from './map.js';
import { makeCurve, MON } from './curve.js';
import { lessons } from './lessons.js';
import { proof } from './proof.js';
import { beat } from './beat.js';

export const $ = s => document.querySelector(s);
export const NAME = { rice: 'Rice', atta: 'Roti', tur: 'Dal', onion: 'Onion', tomato: 'Tomato', potato: 'Potato', milk: 'Curd', lpg: 'Gas' };
export const PLATE = Object.keys(NAME);
export const rs = (v, d = 2) => (v < 0 ? '−' : '') + '₹' + Math.abs(v).toFixed(d);
export const up = v => (v < 0 ? '−' : '+') + '₹' + Math.abs(v).toFixed(2);
const LONG = ['June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March', 'April', 'May'];
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const h = (tag, a = {}, ...kids) => { const e = document.createElement(tag); for (const k in a) k.startsWith('on') ? e.addEventListener(k.slice(2), a[k]) : k === 'html' ? e.innerHTML = a[k] : k.startsWith('aria-') ? e.setAttribute(k, a[k]) : a[k] != null && a[k] !== false && e.setAttribute(k, a[k] === true ? '' : a[k]); e.append(...kids.filter(x => x != null)); return e; };
export const say = t => { const s = $('#say'); if (s.textContent !== t) { s.textContent = t; s.classList.remove('in'); void s.offsetWidth; s.classList.add('in'); } };
export const board = $('#board'), bill = $('#bill');
const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const scene = makeScene($('#floor'));
const tags = {};
for (const k of PLATE) { tags[k] = h('button', { class: 'tag', onclick: () => onTag && onTag(k) }); $('#tags').append(tags[k]); }
let onTag = null;
export const tagMode = fn => { onTag = fn; };
export function tag(k, a, b, cls = '') { const t = tags[k]; t.className = 'tag ' + cls; t.replaceChildren(h('b', {}, a), b ? h('span', {}, b) : ''); t.hidden = a == null; }

let mode = '', leave = null;
function fit() {
  const w = innerWidth, H = innerHeight, wide = w >= 900;
  let l = wide ? { x: .285, y: .52, d: Math.min(w * .43, H * .74) } : { x: .45, y: .285, d: Math.min(w * .72, H * .35) };
  if (mode === 'proof') l = { ...l, x: wide ? -.6 : -1.2 };
  scene.resize(w, H, l);
  for (const k of PLATE) { const [x, y] = scene.screen(k); tags[k].style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
}
addEventListener('resize', fit);
export function empty() { for (const k of PLATE) scene.set(k, 0); }
export function full() { for (const k of PLATE) scene.set(k, 1); }

// ---------------------------------------------------------------- kitchen
const NOW = { lpg: E.fuel('lpg', 2026, 12), diesel: E.fuel('diesel', 2026, 12) };
export const YEAR = 2026;
function kitchen({ demo } = {}) {
  let season = 'jja', month = 5, food = null, real = null, touched = false, stop = false, lpg = NOW.lpg, diesel = NOW.diesel, base = NOW, rainYear = null, shown = 0;
  const map = { jja: Object.fromEntries(names.map(n => [n, 0])), son: Object.fromEntries(names.map(n => [n, 0])) };
  say('Stop the rain.');
  const mapBox = h('div', { class: 'mapbox' }), M = makeMap(mapBox, { onPaint(v, n) { map[season][n] = v[n]; touched = true; rainYear = null; real = null; mark(); draw(); } });
  const brushes = h('div', { class: 'brushes', role: 'radiogroup', 'aria-label': 'Rain brush' });
  for (const [v, t] of [[-60, 'Bone dry'], [-30, 'Dry'], [0, 'Normal'], [30, 'Wet'], [60, 'Flood']]) { const b = h('button', { role: 'radio', 'aria-checked': v === -60, 'data-v': v, 'data-touch': true, onclick: () => { M.brush = v; for (const o of brushes.children) o.setAttribute('aria-checked', o === b); } }, h('i', { style: `background:${powder(v)}` }), t); brushes.append(b); }
  const tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': 'When it rains' }); const pick = s => { season = s; M.show(map[s]); for (const b of tabs.children) b.setAttribute('aria-pressed', b.dataset.s === s); mood(); };
  for (const [s, t] of [['jja', 'June to August'], ['son', 'September to November']]) tabs.append(h('button', { 'data-s': s, 'aria-pressed': s === 'jja', onclick: () => pick(s) }, t));
  const all = h('button', { class: 'soft', onclick: () => { for (const n of names) map[season][n] = M.brush; M.show(map[season], !quiet); touched = true; rainYear = real = null; mark(); draw(); } }, 'Whole country');
  const years = h('div', { class: 'years', role: 'group', 'aria-label': 'Rain of a real year' }, h('span', {}, 'Rain of'));
  for (const y of [2009, 2015, 2019, 2023, 2026]) years.append(h('button', { 'data-y': y, onclick: () => { loadYear(y); real = null; draw(); } }, y));
  years.append(h('button', { 'data-y': 0, onclick: () => { for (const s of ['jja', 'son']) for (const n of names) map[s][n] = 0; rainYear = real = null; touched = false; M.show(map[season]); lpg = NOW.lpg; diesel = NOW.diesel; base = NOW; gas.set(lpg); die.set(diesel); mark(); draw(); say('Stop the rain.'); } }, 'Reset'));
  function loadYear(y) { rainYear = y; touched = true; for (const s of ['jja', 'son']) names.forEach((n, i) => { map[s][n] = Math.max(-90, Math.min(120, E.data.rain[y][s][i])); }); M.show(map[season], !quiet); mark(); }
  const mark = () => { for (const b of years.querySelectorAll('button')) b.setAttribute('aria-pressed', +b.dataset.y === rainYear); };
  const curveBox = h('div', { class: 'curvebox' }), C = makeCurve(curveBox, { h: 190, name: 'Cost of the plate, June to May', onPick(i, _, how) { if (how !== 'hover' && i !== month) { month = i; draw(); } } });
  const slider = (cls, name, min, max, step, val, unit, on) => { const out = h('output', {}, rs(val, unit)), i = h('input', { type: 'range', min, max, step, value: val, 'aria-label': name, oninput: () => { out.textContent = rs(+i.value, unit); on(+i.value); real = null; touched = true; draw(); } }); return { el: h('label', { class: 'fuel ' + cls }, h('span', {}, name), out, i), set(v) { i.value = v; out.textContent = rs(v, unit); } }; };
  const gas = slider('gas', 'Gas cylinder', 500, 1500, 10, lpg, 0, v => { lpg = v; }), die = slider('truck', 'Diesel, a litre', 60, 180, 1, diesel, 0, v => { diesel = v; });
  const play = h('button', { class: 'go', 'data-touch': true, onclick: () => run2026() }, 'Play 2026'), warn = h('p', { class: 'warn' });
  board.replaceChildren(h('div', { class: 'top' }, tabs, play), h('div', { class: 'land' }, brushes, mapBox), h('div', { class: 'row' }, all, years), curveBox, warn, h('div', { class: 'fuels' }, gas.el, die.el));

  const mood = () => { const w = E.data.weights, all = [...Object.keys(w.rice), ...Object.keys(w.tur), ...Object.keys(w.onion)]; scene.wet(all.reduce((s, n) => s + map[season][n], 0) / all.length / 45); };
  function draw() {
    const p = E.plate({ year: YEAR, map: rainYear ? null : map, rainYear, lpg, diesel, lpg0: base.lpg, diesel0: base.diesel });
    const flat = E.plate({ year: YEAR, lpg: base.lpg, diesel: base.diesel, lpg0: base.lpg, diesel0: base.diesel });
    const g = f => E.grams[f] / 1000, one = food && food !== 'lpg', tot = one ? p.months.map(m => m.foods[food] / g(food)) : p.months.map(m => m.total), nor = one ? flat.months.map(m => m.foods[food] / g(food)) : flat.months.map(m => m.total);
    const sd = one ? tot.map((v, k) => v * E.data.engine.foods[food].sd[k]) : p.months.map(m => m.sd), hi = Math.max(...tot.map((v, k) => v + sd[k] * .9), ...nor), lo = Math.min(...tot.map((v, k) => v - sd[k] * .9), ...nor);
    C.clear(); C.scale(one ? Math.max(0, lo * .9) : Math.min(24, Math.floor(lo)), one ? hi * 1.06 : Math.max(36, hi + 1));
    C.rule(month); C.band(tot.map((v, k) => v + sd[k] * .9), tot.map((v, k) => v - sd[k] * .9)); C.line(nor, 'was'); C.line(tot, 'now'); C.dot(month, tot[month], 'here', 7);
    if (real) for (let k = 0; k < shown; k++) { const v = one ? E.price(food, 2026, 6 + k) : E.realPlate(2026, 6 + k); if (v) C.dot(k, v); }
    const m = p.months[month], n = flat.months[month];
    for (const k of PLATE) { const c = k === 'lpg' ? m.gas : m.foods[k], b = k === 'lpg' ? n.gas : n.foods[k]; scene.set(k, Math.max(.08, Math.min(1.25, b / c))); tag(k, NAME[k], rs(c), (c > b * 1.04 ? 'dear' : c < b * .96 ? 'cheap' : '') + (food === k ? ' on' : '')); }
    M.grows(food);
    bill.replaceChildren(h('strong', {}, rs(m.total, 1)), h('span', {}, `a plate in ${LONG[month]}`), h('div', { class: 'why' }, ...[['rain', 'Rain', p.rain[month]], ['gas', 'Gas', p.gas], ['road', 'Diesel', p.road]].map(([c, t, v]) => h('div', { class: c }, h('i', { style: `--n:${Math.min(1, Math.abs(v) / 5)}` }), h('b', {}, up(v)), t))));
    warn.textContent = p.extreme ? 'Worse than any year since 2010, so held at the worst on record.' : '';
    mood();
    if (touched && !demo) { const d = tot.map((v, k) => v - nor[k]), k = d.indexOf(Math.max(...d)); say(one ? `${NAME[food]}: ${d[k] / nor[k] < .01 ? 'barely moves' : `up ${Math.round(d[k] / nor[k] * 100)}% by ${LONG[k]}`}.` : d[k] < .05 ? 'Dinner barely notices.' : `Dinner costs ${rs(d[k])} more by ${LONG[k]}.`); }
    return { p, flat };
  }
  tagMode(k => { food = food === k || k === 'lpg' ? null : k; draw(); });
  async function run2026() {
    const alive = () => mode === 'kitchen' && board.contains(play) && !stop;
    demo = true; play.disabled = true; food = null; M.live = false; board.classList.add('running');
    base = { lpg: E.fuel('lpg', 2026, 5), diesel: E.fuel('diesel', 2026, 5) }; lpg = base.lpg; diesel = base.diesel; real = true; shown = 0; month = 0;
    for (const s of ['jja', 'son']) for (const n of names) map[s][n] = 0;
    pick('jja'); say('2026. The rain failed.'); loadYear(2026); mood(); await wait(quiet ? 300 : 1500);
    for (let k = 0; k < 7 && alive(); k++) {
      month = k; shown = k + 1; if (k === 3) pick('son');
      lpg = E.fuel('lpg', 2026, 6 + k); diesel = E.fuel('diesel', 2026, 6 + k); gas.set(lpg); die.set(diesel);
      draw(); say(k === 0 ? 'Each dot is the real price.' : k === 3 ? 'Onions jump.' : k === 5 ? 'The engine never saw this year.' : $('#say').textContent); await wait(quiet ? 200 : 1250);
    }
    if (!alive()) return;
    month = 5; const { p } = draw(), a = E.realPlate(2026, 5), z = E.realPlate(2026, 11), cal = p.months[5].normal - a, left = z - a - cal - p.rain[5] - p.gas - p.road;
    say(`From ${rs(a, 1)} in May to ${rs(z, 1)} in November.`);
    const parts = [['rain', 'Rain', p.rain[5]], ['cal', 'Time of year', cal], ['gas', 'Gas', p.gas], ['road', 'Diesel', p.road], ['left', 'Not explained', left]], mx = Math.max(...parts.map(q => Math.abs(q[2])));
    const box = h('div', { class: 'split' }, ...parts.map(([c, t, v]) => h('div', { class: c }, h('i', { style: `--n:${Math.abs(v) / mx}` }), h('b', {}, up(v)), h('span', {}, t))));
    warn.after(box); play.disabled = false; play.textContent = 'Play again'; M.live = true; board.classList.remove('running'); demo = false;
    const old = play.onclick; play.addEventListener('click', () => box.remove(), { once: true }); C.svg.addEventListener('pointerdown', () => box.remove(), { once: true }); M.svg.addEventListener('pointerdown', () => box.remove(), { once: true });
  }
  draw(); if (demo) { demo = false; run2026(); }
  return () => { stop = true; };
}

// ---------------------------------------------------------------- moving between modes
const MODES = { kitchen, learn: lessons, beat, proof };
export function go(m, o) {
  if (leave) leave(); mode = m; document.body.dataset.mode = m; for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-pressed', b.dataset.go === m);
  board.replaceChildren(); board.className = m; board.scrollTop = 0; bill.replaceChildren(); tagMode(null); scene.wet(0); for (const k of PLATE) tag(k, null);
  fit(); leave = MODES[m](o) || null; history.replaceState(null, '', m === 'kitchen' ? location.pathname + location.search : '#' + m);
  if (window.Amogh?.tuck) window.Amogh.tuck(m === 'beat');
}
for (const b of document.querySelectorAll('nav button')) b.addEventListener('click', () => go(b.dataset.go));
let last = 0;
function loop(t) { const dt = Math.min(.05, (t - last) / 1000); last = t; scene.frame(t / 1000, dt); requestAnimationFrame(loop); }
document.fonts.ready.then(() => { const q = location.hash.slice(1); go(MODES[q] ? q : 'kitchen', { demo: q === 'play' }); requestAnimationFrame(loop); document.body.classList.add('ready'); });
