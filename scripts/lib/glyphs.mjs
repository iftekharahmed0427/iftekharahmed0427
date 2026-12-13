// Zero-dependency text engine. GitHub can't load web fonts inside README images, so every
// letter is an outline from a baked atlas (lib/fonts/<key>.json, made by build/bake-fonts.mjs).
// Each glyph is stored once per SVG in <defs> and placed with <use>, which keeps long text small.
//
//   const ink = new Ink();
//   body += ink.text('hello', { font: 'disp', size: 32, x: 40, y: 80, fill: C.text });
//   ...
//   svg += `<defs>${ink.defs()}</defs>`;   // card() does this for you
//
// Fonts: disp serif ital sans sansB hand handB mono monoB jp (see FONTS below).
import { readFileSync } from 'node:fs';

export const FONTS = {
  disp: 'Fraunces 800 soft+wonky, opsz 144: titles, big numbers, the name',
  serif: 'Fraunces 500, opsz 24: serif body text',
  ital: 'Fraunces Italic 500 soft+wonky: accents ("café", taglines)',
  sans: 'DM Sans 400: small UI text, descriptions',
  sansB: 'DM Sans 600: labels, emphasis',
  hand: 'Caveat 500: handwriting, chalk',
  handB: 'Caveat 700: bold handwriting, chalk headings',
  mono: 'JetBrains Mono 400: receipts, tickets, tiny caps labels',
  monoB: 'JetBrains Mono 700',
  jp: 'Shippori Mincho B1 ExtraBold, ONLY these glyphs: 珈琲名無し喫茶店',
  head: 'Bricolage Grotesque 800: name, big numbers',
  headS: 'Bricolage Grotesque 600: smaller headings',
  body: 'Geist 400: body text',
  bodyM: 'Geist 500: labels',
  code: 'Geist Mono 500: small caps labels',
  jps: 'Noto Sans JP 700, ONLY: 珈琲名無し',
};

const cache = {};
export function font(key) {
  if (!cache[key]) {
    if (!FONTS[key]) throw new Error(`unknown font "${key}"`);
    cache[key] = JSON.parse(readFileSync(new URL(`./fonts/${key}.json`, import.meta.url), 'utf8'));
  }
  return cache[key];
}

const num = (n, p = 2) => { const v = +n.toFixed(p); return (Object.is(v, -0) ? 0 : v).toString(); };

export class Ink {
  constructor() { this.used = new Map(); this.missing = new Set(); }

  // Width in px of `str` at `size` with letter spacing `ls` (px).
  measure(str, { font: key = 'sans', size = 14, ls = 0 } = {}) {
    const f = font(key);
    const chars = [...String(str)];
    let u = 0;
    chars.forEach((ch, i) => {
      u += (f.g[ch] || f.g['?'])[0];
      if (i < chars.length - 1) u += (f.k[ch + chars[i + 1]] || 0) + (ls * 1000) / size;
    });
    return (u * size) / 1000;
  }

  // Returns a <g> with one <use> per glyph. Baseline at y. anchor: start | middle | end.
  // Extra: fill, opacity, cls (class), style, attrs (raw attribute string), upper (uppercase first).
  text(str, { font: key = 'sans', size = 14, x = 0, y = 0, anchor = 'start', ls = 0, fill, opacity, cls, style, attrs = '', upper = false } = {}) {
    const f = font(key);
    const chars = [...(upper ? String(str).toUpperCase() : String(str))];
    const k = size / 1000;
    const lsU = (ls * 1000) / size;
    let u = 0;
    let uses = '';
    chars.forEach((ch, i) => {
      let g = f.g[ch];
      if (!g) { this.missing.add(`${key}:${ch}`); g = f.g['?']; ch = '?'; }
      if (g[1]) {
        const id = f.id + ch.codePointAt(0).toString(36);
        this.used.set(id, g[1]);
        uses += `<use href="#${id}"${u ? ` x="${Math.round(u)}"` : ''}/>`;
      }
      u += g[0];
      if (i < chars.length - 1) u += (f.k[chars[i] + chars[i + 1]] || 0) + lsU;
    });
    const w = u * k;
    const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    const a = [
      `transform="translate(${num(x0)} ${num(y)}) scale(${num(k, 5)})"`,
      fill ? `fill="${fill}"` : '',
      opacity != null ? `opacity="${opacity}"` : '',
      cls ? `class="${cls}"` : '',
      style ? `style="${style}"` : '',
      attrs,
    ].filter(Boolean).join(' ');
    return `<g ${a}>${uses}</g>`;
  }

  // Greedy word wrap into lines no wider than maxWidth px.
  wrap(str, maxWidth, opts = {}) {
    const words = String(str).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (line && this.measure(next, opts) > maxWidth) { lines.push(line); line = w; } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }

  // <path> definitions for every glyph used so far. Put inside <defs> once, after all text is placed.
  defs() {
    if (this.missing.size) console.warn(`[ink] missing glyphs replaced by "?": ${[...this.missing].join(' ')}`);
    let s = '';
    for (const [id, d] of this.used) s += `<path id="${id}" d="${d}"/>`;
    return s;
  }
}
