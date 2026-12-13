// Shared look for every café card: palette, card frame, header, small coffee motifs, helpers.
// Zero dependencies (runs in GitHub Actions with plain Node 22).
import { Ink } from './glyphs.mjs';
export { Ink };

// ---------- palette ----------
export const C = {
  // café at night (card backgrounds, darkest first)
  bg0: '#170E09', bg1: '#1F140D', bg2: '#2A1B12', bg3: '#36231A', line: '#3E2A1D',
  // wood
  wood: '#5B3A25', wood2: '#7A5034', woodHi: '#946342',
  // coffee + milk
  espresso: '#2B170D', coffee: '#5A3420', caramel: '#D08C4C', amber: '#E6A85C', crema: '#E9C08E', foam: '#F3E5CF', milk: '#FFF8EE',
  // text on dark
  text: '#F5EAD9', muted: '#BFA58C', dim: '#8A6E58',
  // paper things (receipts, tickets, cards, bags)
  paper: '#F7F1E5', paper2: '#E9DFCC', kraft: '#C9A16F', kraft2: '#A57E50', ink: '#2A1C14', ink2: '#6B5443',
  // accents (use sparingly)
  cherry: '#C8482E', leaf: '#7E9C5A', sky: '#7FA7C9',
  // chalkboard
  board: '#232A26', board2: '#2C3530', chalk: '#EEEAE2', chalk2: '#B9B4AA',
  // roast ramp for contribution levels 0..4 (green bean -> french roast), meant for light paper
  roast: ['#B9BB8B', '#CB9862', '#9C6338', '#6B3D20', '#3B2014'],
};

// ---------- helpers ----------
export const r1 = (n) => { const v = Math.round(n * 10) / 10; return (Object.is(v, -0) ? 0 : v).toString(); };
export const r2 = (n) => { const v = Math.round(n * 100) / 100; return (Object.is(v, -0) ? 0 : v).toString(); };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
export function hash(...n) {
  let h = 2166136261;
  for (const v of n) { h ^= Math.round(v * 1000) | 0; h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
// hex colour helpers
const hx = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const toHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
export const shade = (c, k) => toHex(hx(c).map((v) => v * k)); // k < 1 darker, > 1 lighter
export const mix = (a, b, t) => { const A = hx(a), B = hx(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)); };

// ---------- motion ----------
export const REDUCED = '@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}';

// Steam wisps rising from (x, y). Include STEAM_CSS once in the card's css.
export const STEAM_CSS = `.stm{fill:none;stroke-linecap:round;transform-box:fill-box;transform-origin:50% 100%;animation:stm 4.8s ease-in-out infinite both}
@keyframes stm{0%{opacity:0;transform:translateY(8px) scale(.9,.7)}30%{opacity:1}75%{opacity:.5}100%{opacity:0;transform:translate(3px,-14px) scale(1.1,1.2)}}`;
export function steam(x, y, { h = 44, spread = 14, n = 3, color = C.milk, opacity = 0.5, width = 3, dur = 4.8, seed = 7 } = {}) {
  const R = rng(seed);
  let s = `<g opacity="${opacity}" stroke="${color}" stroke-width="${width}">`;
  for (let i = 0; i < n; i++) {
    const dx = n === 1 ? 0 : -spread / 2 + (spread * i) / (n - 1);
    const a = 5 + R() * 4, hh = h * (0.75 + R() * 0.35), dir = i % 2 ? 1 : -1;
    const d = `M${r1(x + dx)} ${r1(y)}c${r1(dir * a)} ${r1(-hh * 0.18)} ${r1(-dir * a)} ${r1(-hh * 0.4)} ${r1(0)} ${r1(-hh * 0.55)}s${r1(dir * a)} ${r1(-hh * 0.3)} ${r1(dir * 1.5)} ${r1(-hh * 0.45)}`;
    s += `<path class="stm" d="${d}" style="animation-duration:${r2(dur + R() * 0.8)}s;animation-delay:-${r2((dur * i) / n + R() * 0.6)}s"/>`;
  }
  return s + '</g>';
}

// A coffee bean centred at (x, y), long axis vertical before rotation.
export function bean(x, y, { r = 7, rot = 0, fill = C.roast[3], crease, sheen = 0.18, attrs = '' } = {}) {
  const cr = crease || shade(fill, 0.55);
  const rx = r * 0.72;
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(rot)})"${attrs ? ' ' + attrs : ''}>` +
    `<ellipse rx="${r1(rx)}" ry="${r1(r)}" fill="${fill}"/>` +
    `<path d="M0 ${r1(-r * 0.86)}c${r1(r * 0.34)} ${r1(r * 0.5)} ${r1(-r * 0.34)} ${r1(r * 1.22)} 0 ${r1(r * 1.72)}" fill="none" stroke="${cr}" stroke-width="${r1(Math.max(0.8, r * 0.17))}" stroke-linecap="round"/>` +
    (sheen ? `<ellipse cx="${r1(-rx * 0.38)}" cy="${r1(-r * 0.38)}" rx="${r1(rx * 0.22)}" ry="${r1(r * 0.34)}" fill="#fff" opacity="${sheen}" transform="rotate(14 ${r1(-rx * 0.38)} ${r1(-r * 0.38)})"/>` : '') +
    `</g>`;
}

// ---------- card frame ----------
// Every card: dark roasted background, soft warm light, faint grain, 1px border, rounded corners.
// Pass the same Ink you used for the body; card() adds the header text and then writes ink.defs().
//   label: tiny mono caps line ("02 · the menu"), title: big serif title, sub: one line under it.
export function card({ w = 840, h, ink, body = '', defs = '', css = '', label, title, sub, alt = '', light = [0.86, 0.0, 0.62, 0.16], grain = true }) {
  ink = ink || new Ink();
  let head = '';
  if (label) head += ink.text(label, { font: 'mono', size: 10.5, x: 40, y: 46, ls: 2.2, fill: C.caramel, upper: true });
  if (title) head += ink.text(title, { font: 'disp', size: 30, x: 40, y: label ? 84 : 62, fill: C.text });
  if (sub) head += ink.text(sub, { font: 'sans', size: 13.5, x: 40, y: label ? 108 : 86, fill: C.muted });
  const [lx, ly, lr, lo] = light;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" role="img" aria-label="${esc(alt || title || '')}">` +
    (alt || title ? `<title>${esc(alt || title)}</title>` : '') +
    `<style>${css}${REDUCED}</style>` +
    `<defs>` +
    `<clipPath id="cc"><rect width="${w}" height="${h}" rx="18"/></clipPath>` +
    `<linearGradient id="cbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#231610"/><stop offset="1" stop-color="${C.bg0}"/></linearGradient>` +
    `<radialGradient id="cwarm" cx="${lx}" cy="${ly}" r="${lr}"><stop offset="0" stop-color="${C.caramel}" stop-opacity="${lo}"/><stop offset="1" stop-color="${C.caramel}" stop-opacity="0"/></radialGradient>` +
    (grain ? `<filter id="cgrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 .93 0 0 0 0 .84 0 0 0 .9 -.42"/></filter>` : '') +
    defs + ink.defs() +
    `</defs>` +
    `<g clip-path="url(#cc)">` +
    `<rect width="${w}" height="${h}" fill="url(#cbg)"/><rect width="${w}" height="${h}" fill="url(#cwarm)"/>` +
    (grain ? `<rect width="${w}" height="${h}" filter="url(#cgrain)" opacity=".35"/>` : '') +
    head + body +
    `</g>` +
    `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="17.5" stroke="${C.line}"/>` +
    `</svg>`;
}
