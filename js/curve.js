// Lines drawn in chalk powder on the floor: one small chart used everywhere.
import { el } from './map.js';
export const MON = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May'];
const smooth = p => p.length < 2 ? '' : 'M' + p[0] + p.slice(1).map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[i], d = p[Math.min(p.length - 1, i + 2)]; return `C${b[0] + (q[0] - a[0]) / 6},${b[1] + (q[1] - a[1]) / 6} ${q[0] - (d[0] - b[0]) / 6},${q[1] - (d[1] - b[1]) / 6} ${q}`; }).join('');
export function makeCurve(host, { w = 620, h = 200, labels = MON, onPick, min, max, unit = '₹', pad = [26, 24, 24, 44], every = 1, name = 'Price by month' } = {}) {
  const svg = el('svg', { viewBox: `0 0 ${w} ${h}`, class: 'curve', role: 'img', 'aria-label': name }); host.append(svg);
  const n = labels.length, X = i => pad[3] + i * (w - pad[1] - pad[3]) / (n - 1), axes = el('g', { class: 'ax' }, svg), body = el('g', {}, svg);
  let lo = min ?? 0, hi = max ?? 1;
  const Y = v => h - pad[2] - (v - lo) / (hi - lo) * (h - pad[0] - pad[2]);
  function scale(a, b) {
    lo = a; hi = b; axes.textContent = '';
    const raw = (b - a) / 3, m = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].map(k => k * m).find(k => k >= raw);
    for (let v = Math.ceil(a / st) * st; v <= b + 1e-6; v += st) { el('line', { x1: pad[3], x2: w - pad[1], y1: Y(v), y2: Y(v) }, axes); el('text', { x: pad[3] - 8, y: Y(v) + 5, 'text-anchor': 'end' }, axes).textContent = unit + +v.toFixed(2); }
    labels.forEach((t, i) => { if (i % every === 0) el('text', { x: X(i), y: h - 4, 'text-anchor': 'middle' }, axes).textContent = t; });
  }
  if (min != null) scale(min, max);
  const api = {
    svg, X, Y, body, scale, clear() { body.textContent = ''; },
    line(v, cls, draw) { const p = v.map((y, i) => y == null ? null : [X(i), Y(y)]).filter(Boolean), e = el('path', { d: smooth(p), class: 'ln ' + cls }, body); if (draw) { e.setAttribute('pathLength', 1); e.classList.add('draw'); e.style.setProperty('--t', draw + 'ms'); } return e; },
    band(a, b, cls = 'band') { const f = a.map((y, i) => [X(i), Y(y)]), r = b.map((y, i) => [X(i), Y(y)]).reverse(); return el('path', { d: smooth(f) + 'L' + smooth(r).slice(1) + 'Z', class: cls }, body); },
    dot(i, v, cls = 'real', r = 5) { return el('circle', { cx: X(i), cy: Y(v), r, class: cls }, body); },
    text(i, v, t, cls = 'note', dy = -12, anchor = 'middle') { const e = el('text', { x: X(i), y: Y(v) + dy, class: cls, 'text-anchor': anchor }, body); e.textContent = t; return e; },
    rule(i) { return el('line', { x1: X(i), x2: X(i), y1: pad[0] - 12, y2: h - pad[2], class: 'rule' }, body); },
    where(e) { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * w, y = (e.clientY - r.top) / r.height * h; return [Math.max(0, Math.min(n - 1, Math.round((x - pad[3]) / ((w - pad[1] - pad[3]) / (n - 1))))), Math.max(lo, Math.min(hi, lo + (h - pad[2] - y) / (h - pad[0] - pad[2]) * (hi - lo)))]; },
  };
  if (onPick) { let d = false; svg.classList.add('pick'); svg.addEventListener('pointerdown', e => { d = true; svg.setPointerCapture(e.pointerId); onPick(...api.where(e), 'down'); }); svg.addEventListener('pointermove', e => { if (d || e.pointerType === 'mouse') onPick(...api.where(e), d ? 'drag' : 'hover'); }); for (const x of ['pointerup', 'pointercancel']) svg.addEventListener(x, () => { d = false; }); }
  return api;
}
