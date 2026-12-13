// Stats banner: eight numbers from the contribution calendar + contributions per week.
import { Ink, card, C, r1 } from '../lib/svg.mjs';

const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const fmt = (v) => Number(v || 0).toLocaleString('en-US');
const md = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${MON[m - 1]} ${d}`; };

export function render(S) {
  const ink = new Ink();
  const best = S.bestDay && S.bestDay.count > 0 ? S.bestDay : null;
  const since = S.created ? new Date(S.created).getUTCFullYear() : null;
  const perDay = S.activeDays ? (S.total / S.activeDays) : 0;
  const big = [
    [fmt(S.total), 'contributions', 'last 12 months'],
    S.allTime != null ? [fmt(S.allTime), 'all time', since ? `since ${since}` : 'on github'] : [fmt(S.publicRepos ?? 0), 'public repos', 'and counting'],
    [fmt(S.currentStreak), 'day streak', `longest ${fmt(S.longestStreak)}`],
    [best ? fmt(best.count) : '0', 'best day', best ? md(best.date) : 'soon'],
  ];
  const small = [
    [fmt(S.thisMonth), 'this month'],
    [fmt(S.last7), 'last 7 days'],
    [fmt(S.activeDays), 'active days'],
    [perDay ? perDay.toFixed(1) : '0', 'per active day'],
  ];
  const colW = 760 / 4;
  let b = '', css = '';
  big.forEach(([num, label, sub], i) => {
    const x = 40 + colW * i + (i ? 22 : 0);
    css += `.a${i}{animation:sin .7s cubic-bezier(.2,.7,.2,1) ${(0.1 + i * 0.1).toFixed(2)}s both}`;
    b += `<g class="a${i}">` + ink.text(num, { font: 'head', size: 38, x, y: 76, fill: C.text }) +
      ink.text(label, { font: 'bodyM', size: 13.5, x, y: 100, fill: C.crema }) +
      ink.text(sub, { font: 'body', size: 12, x, y: 118, fill: C.dim }) + `</g>`;
    if (i) b += `<path d="M${40 + colW * i} 42v80" stroke="${C.line}"/>`;
  });
  b += `<path d="M40 144h760" stroke="${C.line}"/>`;
  small.forEach(([num, label], i) => {
    const x = 40 + colW * i + (i ? 22 : 0);
    css += `.b${i}{animation:sin .7s cubic-bezier(.2,.7,.2,1) ${(0.45 + i * 0.1).toFixed(2)}s both}`;
    const nw = ink.measure(num, { font: 'head', size: 24 });
    b += `<g class="b${i}">` + ink.text(num, { font: 'head', size: 24, x, y: 184, fill: C.text }) +
      ink.text(label, { font: 'body', size: 13, x: x + nw + 9, y: 183, fill: C.muted }) + `</g>`;
  });
  b += `<path d="M40 208h760" stroke="${C.line}"/>`;
  // contributions per week
  const weeks = S.weeks || [];
  const top = 230, base = 300, H = base - top - 8;
  b += ink.text('contributions per week', { font: 'code', size: 10.5, x: 40, y: top - 2, ls: 1.4, fill: C.caramel, upper: true });
  const max = Math.max(1, ...weeks.map((w) => w.count));
  const bw = weeks.length ? 760 / weeks.length : 760;
  const bestW = weeks.reduce((a, w, i) => (w.count > (weeks[a]?.count ?? -1) ? i : a), 0);
  if (weeks.length && weeks[bestW].count > 0) {
    const bx = 40 + bw * bestW + bw / 2;
    b += ink.text(`best week ${fmt(weeks[bestW].count)}`, { font: 'code', size: 10.5, x: Math.min(800, bx + 4), y: top - 2, anchor: 'end', ls: 0.4, fill: C.muted });
  }
  weeks.forEach((w, i) => {
    const h = w.count ? Math.max(3, (w.count / max) * (H - 14)) : 1.5;
    const x = 40 + bw * i + 1.2;
    const fill = i === bestW && w.count ? C.amber : w.count ? C.caramel : C.line;
    const op = i === bestW || !w.count ? 1 : r1(0.45 + 0.55 * (w.count / max));
    css += `.w${i}{animation:grow .6s cubic-bezier(.2,.7,.2,1) ${(0.6 + i * 0.018).toFixed(3)}s both}`;
    b += `<rect class="w${i}" x="${r1(x)}" y="${r1(base - h)}" width="${r1(bw - 2.4)}" height="${r1(h)}" rx="1.6" fill="${fill}" opacity="${op}"/>`;
  });
  // month ticks under the bars
  let lastM = -1, lastX = -99;
  weeks.forEach((w, i) => {
    const first = w.days.find((d) => d.date.endsWith('-01'));
    const mm = first ? +first.date.slice(5, 7) - 1 : i === 0 ? +w.start.slice(5, 7) - 1 : -1;
    const x = 40 + bw * i + 1;
    if (mm > -1 && mm !== lastM && x - lastX > 34 && x < 790) {
      b += ink.text(MON[mm], { font: 'code', size: 9.5, x, y: base + 16, fill: C.dim });
      lastM = mm; lastX = x;
    }
  });
  css += '@keyframes sin{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}' +
    '@keyframes grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}[class^=w]{transform-box:fill-box;transform-origin:50% 100%}';
  const alt = `${fmt(S.total)} contributions in the last 12 months, ${fmt(S.currentStreak)} day streak, best day ${best ? fmt(best.count) : 0}, ${fmt(S.activeDays)} active days`;
  return card({ h: 336, ink, body: b, css, alt, light: [0.15, 0, 0.7, 0.12] });
}
