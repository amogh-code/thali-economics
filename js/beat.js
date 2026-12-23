// Draw what happens next. Then see what really happened, and what the engine thought.
import * as E from './engine.js';
import { board, bill, h, say, scene, tag, NAME, PLATE, rs, go } from './app.js';
import { makeMap } from './map.js';
import { makeCurve, MON } from './curve.js';
const FOODS = ['tomato', 'onion', 'potato', 'tur'], ROUNDS = 5;
export function beat() {
  let round = 0, you = 0, it = 0; const used = new Set();
  const score = () => bill.replaceChildren(h('div', { class: 'score' }, h('div', {}, h('b', {}, round ? Math.round(you / round) + '%' : '0%'), h('span', {}, 'You miss by')), h('div', {}, h('b', {}, round ? Math.round(it / round) + '%' : '0%'), h('span', {}, 'Engine misses by'))));
  function deal() {
    let f, y; do { f = FOODS[Math.floor(Math.random() * 4)]; y = 2012 + Math.floor(Math.random() * 14); } while (used.has(f + y) || (round < 4 && [...used].some(u => u.startsWith(f)))); used.add(f + y);
    for (const k of PLATE) { scene.set(k, k === f ? 1 : 0); tag(k, k === f ? NAME[k] : null, '', 'on'); }
    say(`Draw the next year of ${f === 'tur' ? 'dal' : f}.`); score();
    const past = Array.from({ length: 12 }, (_, k) => E.price(f, y - 1, 6 + k)), real = E.realPath(f, y), eng = E.hiddenPath(f, y), p0 = past[11], mine = new Array(12).fill(p0), hi = Math.max(...past, ...real, ...eng) * 1.35;
    const maps = h('div', { class: 'pair' }); for (const [s, t] of [['jja', 'June to August rain'], ['son', 'September to November rain']]) { const b = h('div', {}); makeMap(b, { small: true }).show(E.data.rain[y][s]); b.append(h('span', {}, t)); maps.append(b); }
    let over = false, prev = null;
    const C = makeCurve(board, { h: 300, labels: [...MON, ...MON], every: 3, min: 0, max: hi, name: 'Drag to draw the next twelve months', onPick(i, v, how) { if (over || how === 'hover' || i < 12) return; const k = i - 12; if (how === 'drag' && prev != null) { const [a, b] = prev < k ? [prev, k] : [k, prev], va = mine[prev]; for (let j = a; j <= b; j++) mine[j] = prev === k ? v : va + (v - va) * (j - prev) / (k - prev); } else mine[k] = v; prev = k; line(); ok.disabled = false; } });
    C.line([...past, ...new Array(12).fill(null)], 'now'); C.rule(11.5); let m; const N = new Array(11).fill(null), line = () => { m?.remove(); m = C.line([...N, p0, ...mine], 'mine'); }; line();
    const ok = h('button', { class: 'go', 'data-touch': true, disabled: true, onclick: () => { over = true; ok.remove(); round++; const miss = a => a.reduce((s, v, k) => s + Math.abs(v - real[k]) / real[k], 0) / 12 * 100, a = miss(mine), b = miss(eng); you += a; it += b;
      C.line([...N, p0, ...eng], 'cr', 1200); C.line([...N, p0, ...real], 'now', 1700); say(`${y}. ${a < b ? 'You win.' : 'The engine wins.'}`); score();
      board.append(h('div', { class: 'key' }, h('span', { class: 'k-mine' }, `You, ${Math.round(a)}% off`), h('span', { class: 'k-cr' }, `Engine, ${Math.round(b)}% off`), h('span', { class: 'k-now' }, 'What happened')), h('button', { class: 'go next', 'data-touch': true, onclick: () => { board.replaceChildren(); round < ROUNDS ? deal() : end(); } }, round < ROUNDS ? 'Next food' : 'Final score')); board.querySelector('.next').scrollIntoView({ block: 'nearest' }); } }, 'Reveal');
    board.append(ok); board.prepend(maps);
  }
  function end() { say(you < it ? 'You beat the engine.' : 'The engine wins this time.'); board.append(h('div', { class: 'choices' }, h('button', { 'data-touch': true, onclick: () => go('beat') }, 'Play again'), h('button', { 'data-touch': true, onclick: () => go('proof') }, 'See the proof'))); }
  deal();
}
