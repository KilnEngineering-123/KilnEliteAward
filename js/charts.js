/* Grafik SVG/HTML kecil untuk Admin Dashboard. Setiap angka juga tampil sebagai teks atau tooltip. */
import { esc, num, pct } from './ui.js';
const S = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--rest)'];
const tip = t => `data-tip="${esc(t)}"`;
export const fig = (title, sub, body) => `<figure class="fig" style="margin:0"><h3>${esc(title)}</h3><p>${esc(sub)}</p>${body}</figure>`;

export function hbars(rows) { // [{name, value, max, text}]
  return `<div class="hb">${rows.map(r => `<span>${esc(r.name)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span><i ${tip(`${r.name}: ${r.text}`)}><u style="width:${r.max ? r.value / r.max * 100 : 0}%"></u></i><em>${esc(r.text)}</em>`).join('')}</div>`;
}
const niceMax = m => { const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, m)))); return [1, 2, 5, 10].map(k => k * p).find(v => v >= m) || m; };
const top = (x, y, w, h, r) => (h <= 0 ? '' : `M${x} ${y + h}V${y + Math.min(r, h)}Q${x} ${y} ${x + Math.min(r, h)} ${y}H${x + w - Math.min(r, h)}Q${x + w} ${y} ${x + w} ${y + Math.min(r, h)}V${y + h}Z`);
/** Kolom bertumpuk: bagian bawah = series[0]. */
export function columns(rows, { series, colors = [S[0], S[5]], labels = r => r.name }) {
  const W = 560, H = 250, L = 34, B = 26, T = 20, max = niceMax(Math.max(1, ...rows.map(r => r.values.reduce((a, b) => a + b, 0)))), y = v => T + (H - T - B) * (1 - v / max), step = (W - L) / rows.length, w = Math.min(46, step * .62);
  const ticks = [0, max / 2, max].filter(v => Number.isInteger(v));
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(rows.map(r => `${r.name}: ${r.values.join(' dan ')}`).join('; '))}">${ticks.map(v => `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
  ${rows.map((r, i) => { const x = L + i * step + (step - w) / 2; let base = 0; const last = r.values.reduce((a, v, k) => (v > 0 ? k : a), -1); return r.values.map((v, k) => { const y1 = y(base + v), h = y(base) - y1 - (base > 0 ? 2 : 0); base += v; return v > 0 ? `<path d="${top(x, y1, w, h, k === last ? 4 : 0)}" fill="${colors[k]}"/>` : ''; }).join('') + `<text class="val" x="${x + w / 2}" y="${y(base) - 6}" text-anchor="middle">${r.values[0]}${r.values.length > 1 ? '/' + base : ''}</text><text x="${x + w / 2}" y="${H - 8}" text-anchor="middle">${esc(labels(r))}</text><rect x="${L + i * step}" y="${T}" width="${step}" height="${H - T}" fill="transparent" ${tip(`${r.name}: ` + r.values.map((v, k) => `${series[k]} ${v}`).join(', '))}/>`; }).join('')}</svg>
  ${series.length > 1 ? `<div class="legend">${series.map((s, i) => `<span style="--c:${colors[i]}">${esc(s)}</span>`).join('')}</div>` : ''}`;
}
export function donut(rows, center) {
  const sum = rows.reduce((a, r) => a + r.value, 0) || 1, R = 70, C = 2 * Math.PI * R; let off = 0;
  return `<div style="display:grid;grid-template-columns:minmax(130px,190px) 1fr;gap:20px;align-items:center"><svg viewBox="0 0 180 180" role="img" aria-label="${esc(rows.map(r => `${r.name} ${r.value}`).join(', '))}"><g transform="rotate(-90 90 90)">${rows.map((r, i) => { const l = r.value / sum * C, d = `<circle cx="90" cy="90" r="${R}" fill="none" stroke="${S[i]}" stroke-width="28" stroke-dasharray="${Math.max(0, l - 2)} ${C - l + 2}" stroke-dashoffset="${-off}" ${tip(`${r.name}: ${r.value} (${pct(r.value / sum)})`)}/>`; off += l; return d; }).join('')}</g><text class="val" x="90" y="90" text-anchor="middle" style="font-size:30px;font-weight:750">${num(center[0])}</text><text x="90" y="110" text-anchor="middle">${esc(center[1])}</text></svg>
  <div class="legend" style="flex-direction:column;margin:0">${rows.map((r, i) => `<span style="--c:${S[i]}">${esc(r.name)}: <b>${r.value}</b></span>`).join('')}</div></div>`;
}
/** Tooltip untuk semua elemen data-tip. */
addEventListener('pointermove', e => {
  const t = e.target.closest && e.target.closest('[data-tip]'); let el = document.querySelector('.tip'); if (!t) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.className = 'tip'; document.body.append(el); } el.textContent = t.dataset.tip; const w = el.offsetWidth; el.style.left = Math.min(innerWidth - w - 8, Math.max(8, e.clientX - w / 2)) + 'px'; el.style.top = Math.max(8, e.clientY - 44) + 'px';
});
