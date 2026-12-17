// Tiny dependency-free SVG charts. Colours come from CSS classes so light/dark themes work.
import { esc } from './state.js';
import { fromDayNum } from './calc.js';
import { getLang } from './i18n.js';

const dLabel = (dayNum) => new Intl.DateTimeFormat(getLang() === 'gu' ? 'gu-IN' : 'en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(dayNum * 86400000));
const nice = (v) => (v >= 1000 ? (v / 1000).toFixed(v % 1000 ? 1 : 0) + 'k' : String(Math.round(v * 10) / 10));

// bars: [{label, value, empty?}], target: number|null
export function barChart({ bars, target = null, aria = '', h = 150 }) {
  const W = 320, padL = 30, padR = 8, padT = 12, padB = 22;
  const max = Math.max(1, target || 0, ...bars.map((b) => b.value || 0)) * 1.12;
  const iw = W - padL - padR, ih = h - padT - padB;
  const bw = iw / bars.length;
  const y = (v) => padT + ih - (v / max) * ih;
  let out = `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(aria)}">`;
  [0, 0.5, 1].forEach((f) => {
    const v = max / 1.12 * f;
    out += `<line class="grid" x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${padL - 4}" y="${y(v) + 3}" text-anchor="end">${nice(v)}</text>`;
  });
  bars.forEach((b, i) => {
    const x = padL + i * bw + bw * 0.18, w = bw * 0.64;
    const val = b.value || 0;
    out += val > 0
      ? `<rect class="bar-rect${target && val > target * 1.0001 ? ' over' : ''}" x="${x}" y="${y(val)}" width="${w}" height="${Math.max(1, padT + ih - y(val))}" rx="3"/>`
      : `<rect class="bar-empty" x="${x}" y="${padT + ih - 2}" width="${w}" height="2" rx="1"/>`;
    out += `<text class="axis" x="${x + w / 2}" y="${h - 6}" text-anchor="middle">${esc(b.label)}</text>`;
  });
  if (target) out += `<line class="target" x1="${padL}" x2="${W - padR}" y1="${y(target)}" y2="${y(target)}"/>`;
  return out + '</svg>';
}

// series: [{cls, pts:[{x:dayNum, y}], dots:boolean, line:boolean}], hLine: optional {y, cls}
export function lineChart({ series, hLine = null, aria = '', h = 170 }) {
  const all = series.flatMap((s) => s.pts);
  if (!all.length) return '';
  const W = 320, padL = 34, padR = 10, padT = 12, padB = 22;
  let xmin = Math.min(...all.map((p) => p.x)), xmax = Math.max(...all.map((p) => p.x));
  if (xmax === xmin) { xmin -= 3; xmax += 3; }
  const ys = all.map((p) => p.y).concat(hLine ? [hLine.y] : []);
  let ymin = Math.min(...ys), ymax = Math.max(...ys);
  const pad = Math.max(0.5, (ymax - ymin) * 0.15);
  ymin -= pad; ymax += pad;
  const iw = W - padL - padR, ih = h - padT - padB;
  const X = (x) => padL + ((x - xmin) / (xmax - xmin)) * iw;
  const Y = (y) => padT + ih - ((y - ymin) / (ymax - ymin)) * ih;
  let out = `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(aria)}">`;
  [0, 0.5, 1].forEach((f) => {
    const v = ymin + (ymax - ymin) * f;
    out += `<line class="grid" x1="${padL}" x2="${W - padR}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axis" x="${padL - 4}" y="${Y(v) + 3}" text-anchor="end">${v.toFixed(1)}</text>`;
  });
  out += `<text class="axis" x="${padL}" y="${h - 6}" text-anchor="start">${dLabel(xmin)}</text><text class="axis" x="${W - padR}" y="${h - 6}" text-anchor="end">${dLabel(xmax)}</text>`;
  if (hLine) out += `<line class="target" x1="${padL}" x2="${W - padR}" y1="${Y(hLine.y)}" y2="${Y(hLine.y)}"/>`;
  series.forEach((s) => {
    if (s.line && s.pts.length > 1) out += `<polyline class="${s.cls}-line" fill="none" points="${s.pts.map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ')}"/>`;
    if (s.dots) s.pts.forEach((p) => { out += `<circle class="${s.cls}-dot" cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="3"/>`; });
  });
  return out + '</svg>';
}

export function ring({ value, max, size = 132, stroke = 13, big, small, over = false }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, value / max) : 0;
  return `<div class="ring" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" fill="none"/>
    <circle class="ring-fg${over ? ' over' : ''}" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${stroke}" fill="none" stroke-linecap="round"
      stroke-dasharray="${(c * pct).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>
    <div class="ring-text"><b>${esc(big)}</b><span>${esc(small)}</span></div></div>`;
}
