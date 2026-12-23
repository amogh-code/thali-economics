// India as a rangoli: powder on the floor. Drag to make a state dry or wet.
import { data as D } from './engine.js';
const NS = 'http://www.w3.org/2000/svg';
export const el = (t, a = {}, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e; };
export const names = Object.keys(D.states);
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
export function powder(v) {          // percent of normal rain to a powder colour
  const t = Math.min(1, Math.abs(v) / 60), c = v < 0 ? mix([244, 232, 212], [240, 168, 32], t) : mix([244, 232, 212], [64, 164, 214], t);
  return `rgba(${c},${(.13 + .8 * Math.pow(t, .7)).toFixed(2)})`;
}
let uid = 0;
export function makeMap(host, { onPaint, small } = {}) {
  const [W, H] = D.box, id = 'pw' + uid++;
  const svg = el('svg', { viewBox: `-14 -10 ${W + 28} ${H + 20}`, class: 'map', role: 'group', 'aria-label': 'Map of India. Choose a brush, then a state.' });
  svg.innerHTML = `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="6" result="d"/><feColorMatrix in="n" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.4 2.05" result="g"/><feComposite in="d" in2="g" operator="in"/></filter>`;
  const g = el('g', { filter: `url(#${id})` }, svg), dots = el('g', { class: 'dots' }, svg), hit = el('g', {}, svg), P = {}, val = Object.fromEntries(names.map(n => [n, 0]));
  let brush = -60, down = false, live = !small;
  for (const n of names) {
    P[n] = el('path', { d: D.states[n].d, class: 'st' }, g); P[n].style.fill = powder(0);
    if (!small) { const h = el('path', { d: D.states[n].d, class: 'hit', tabindex: 0, role: 'button', 'aria-label': n, 'data-s': n }, hit); el('title', {}, h).textContent = n; h.addEventListener('keydown', e => { if (live && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); put(n); } }); }
  }
  const put = n => { if (val[n] === brush) return; val[n] = brush; P[n].style.fill = powder(brush); onPaint && onPaint(val, n); };
  if (!small) {
    const over = e => { const h = document.elementFromPoint(e.clientX, e.clientY)?.dataset?.s; if (h) put(h); };
    svg.addEventListener('pointerdown', e => { if (!live) return; down = true; svg.setPointerCapture(e.pointerId); over(e); });
    svg.addEventListener('pointermove', e => { if (down && live) over(e); });
    for (const x of ['pointerup', 'pointercancel']) svg.addEventListener(x, () => { down = false; });
  }
  host.append(svg);
  return {
    svg, val, get brush() { return brush; }, set brush(v) { brush = v; }, set live(v) { live = v; svg.classList.toggle('still', !v); },
    show(o, slow) { names.forEach((n, i) => { val[n] = (Array.isArray(o) ? o[i] : o[n]) || 0; P[n].style.transitionDelay = slow ? i * 22 + 'ms' : '0ms'; P[n].style.fill = powder(val[n]); }); },
    grows(food) { dots.textContent = ''; const w = food && D.weights[food]; if (w) for (const s in w) el('circle', { cx: D.states[s].at[0], cy: D.states[s].at[1], r: 4 + Math.sqrt(w[s]) * 52 }, dots); },
  };
}
