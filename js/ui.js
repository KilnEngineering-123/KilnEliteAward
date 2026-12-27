/* Helper tampilan. */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const app = () => $('#app');
const LOCALE = 'id-ID', TZ = 'Asia/Jakarta';
export const num = n => Number(n || 0).toLocaleString(LOCALE);
export const pct = x => (x * 100).toLocaleString(LOCALE, { maximumFractionDigits: 1 }) + '%';
export const day = (t, o = { day: 'numeric', month: 'long', year: 'numeric' }) => new Intl.DateTimeFormat(LOCALE, { timeZone: TZ, ...o }).format(t);
export const range = (a, b) => { const o = { day: 'numeric', month: 'long' }; return day(a, { month: 'numeric' }) === day(b, { month: 'numeric' }) ? `${day(a, { day: 'numeric' })}–${day(b)}` : `${day(a, o)} – ${day(b)}`; };
/** Jam suatu waktu di WIB dan WITA (site berada di zona WITA). */
export const clock = (t, tz = TZ) => new Intl.DateTimeFormat(LOCALE, { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(t);
export const bothZones = t => `${clock(t)} WIB (${clock(t, 'Asia/Makassar')} WITA)`;
/** "2027-01-03 10:00:00" dari server (sudah WIB) menjadi "3 Jan 2027, 10.00 WIB". */
export const stamp = s => { const m = /^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)/.exec(s || ''); return m ? `${day(Date.UTC(+m[1], m[2] - 1, +m[3], 5), { day: 'numeric', month: 'short', year: 'numeric' })}, ${m[4]}.${m[5]} WIB` : ''; };

let tt;
export function toast(msg, bad = false) { const t = $('#toast'); t.textContent = msg; t.className = bad ? 'on bad' : 'on'; clearTimeout(tt); tt = setTimeout(() => { t.className = ''; }, bad ? 6000 : 3500); }

/** Mengunci tombol selama proses, menampilkan kesalahan sebagai toast atau di elemen err. */
export async function busy(btn, text, fn, err) {
  if (btn.disabled) return;
  const old = btn.innerHTML; btn.disabled = true; btn.textContent = text; if (err) err.textContent = '';
  try { return await fn(); }
  catch (e) { if (e.code === 'SESSION_EXPIRED') dispatchEvent(new CustomEvent('kea:expired', { detail: e.message })); else if (err) err.textContent = e.message; else toast(e.message, true); }
  finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = old; } }
}

export function modal({ title, body, foot = '', cls = '' }) {
  const d = document.createElement('dialog'); d.className = cls; d.setAttribute('aria-label', title);
  d.innerHTML = `<div class="dh"><h2>${esc(title)}</h2><button class="icon" data-x aria-label="Tutup">${ICON.x}</button></div>${body}${foot ? `<div class="df">${foot}</div>` : ''}`;
  document.body.append(d); d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-x]')) d.close(); });
  d.showModal(); return d;
}
/** Konfirmasi; bila reason diisi, alasan wajib ditulis. Mengembalikan false atau {reason, form}. */
export function confirmBox({ title, text, ok, danger, reason, extra = '' }) {
  return new Promise(res => {
    let out = false;
    const d = modal({
      title, body: `<div class="db stack"><p>${text}</p>${extra}${reason ? `<label class="field"><span>Alasan</span><textarea name="reason" maxlength="500" placeholder="${esc(reason)}"></textarea><small>Minimal 10 karakter. Tercatat di Audit Log.</small></label>` : ''}<p class="err" role="alert"></p></div>`,
      foot: `<button class="btn ghost" data-x>Batal</button><button class="btn ${danger ? 'red' : ''}" data-ok>${esc(ok)}</button>`
    });
    $('[data-ok]', d).onclick = () => {
      const r = $('[name=reason]', d), form = {}; $$('input,select', d).forEach(i => { if (i.name) form[i.name] = i.type === 'checkbox' ? i.checked : i.value; });
      if (r && r.value.trim().length < 10) { $('.err', d).textContent = 'Tuliskan alasan minimal 10 karakter.'; return r.focus(); }
      out = { reason: r ? r.value.trim() : '', form }; d.close();
    };
    d.addEventListener('close', () => res(out));
  });
}
export async function copy(text, done) { try { await navigator.clipboard.writeText(text); toast(done); } catch { const d = modal({ title: 'Salin teks ini', body: `<div class="db"><textarea class="search" rows="8" readonly>${esc(text)}</textarea></div>` }); $('textarea', d).select(); } }
export function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const ICON = {
  x: svg('<path d="M6 6l12 12M18 6L6 18"/>'), menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>'), moon: svg('<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>'),
  sound: svg('<path d="M5 9.5h3l4-3.5v12l-4-3.5H5zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/>'), mute: svg('<path d="M5 9.5h3l4-3.5v12l-4-3.5H5zM16 10l4 4M20 10l-4 4"/>'), full: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>')
};
export const themeBtn = () => `<button class="icon" data-theme-btn aria-label="Ganti tema terang atau gelap">${document.documentElement.dataset.theme === 'dark' ? ICON.sun : ICON.moon}</button>`;
export function setTheme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem('kea_theme', t); } catch { /* abaikan */ } $$('[data-theme-btn]').forEach(b => { b.innerHTML = t === 'dark' ? ICON.sun : ICON.moon; }); }
export const logo = () => '<span class="plate"><img src="assets/ceria-logo.webp" width="420" height="124" alt="Ceria Metalindo Prima"></span>';
export const topbar = (right = '') => `<header class="top"><div class="wrap">${logo()}<b>Kiln Elite Award 2026</b><span class="push"></span>${right}${themeBtn()}</div></header>`;

/** Cincin bata: penampang kiln dengan n bata. cls(i) menentukan keadaan tiap bata. */
export function ring(n, cls = () => 'on', { inner = 62, outer = 92, gap = 1.6, shell = true } = {}) {
  const pt = (r, a) => { const t = (a - 90) * Math.PI / 180; return `${(100 + r * Math.cos(t)).toFixed(2)} ${(100 + r * Math.sin(t)).toFixed(2)}`; }, s = 360 / n; let p = '';
  for (let i = 0; i < n; i++) { const a = i * s + gap / 2, b = (i + 1) * s - gap / 2; p += `<path class="brk ${cls(i)}" d="M${pt(inner, a)}L${pt(outer, a)}A${outer} ${outer} 0 0 1 ${pt(outer, b)}L${pt(inner, b)}A${inner} ${inner} 0 0 0 ${pt(inner, a)}Z"/>`; }
  return `<svg viewBox="0 0 200 200" aria-hidden="true">${shell ? '<circle cx="100" cy="100" r="97" fill="none" stroke="#8ea6ba" stroke-width="4"/>' : ''}${p}</svg>`;
}

/* Bunyi pendek, tanpa file audio. */
let ac; export const sound = { on: false };
function tone(f, d, v = .08, type = 'triangle', at = 0, to) { if (!sound.on) return; try { ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume(); const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d); } catch { /* audio tidak tersedia */ } }
export const sfx = { tick: () => tone(1500, .035, .05, 'square'), beep: () => tone(660, .16, .1), win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .9, .09, 'triangle', i * .11)), drum: s => { for (let i = 0; i < s * 16; i++) tone(170, .07, .03 + i / (s * 16) * .07, 'sine', i / 16, 60); } };

/** Percikan perayaan. */
export function sparks(n = 160) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const c = document.createElement('canvas'); c.className = 'sparks'; document.body.append(c); c.width = innerWidth; c.height = innerHeight; const x = c.getContext('2d'), col = ['#ffc21a', '#ffe46b', '#e8404b', '#2ba6e1', '#fff'];
  const P = Array.from({ length: n }, (_, i) => { const L = i % 2; return { x: L ? 0 : c.width, y: c.height * .8, vx: (L ? 1 : -1) * (4 + Math.random() * 15), vy: -8 - Math.random() * 19, r: 4 + Math.random() * 6, a: Math.random() * 6, c: col[i % 5] }; });
  let last = performance.now(); const go = t => { const k = Math.min(3, (t - last) / 16.7); last = t; x.clearRect(0, 0, c.width, c.height); let live = 0; for (const p of P) { p.x += p.vx * k; p.y += p.vy * k; p.vy += .42 * k; p.vx *= .992; p.a += .12 * k; if (p.y < c.height + 20) live++; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r, -p.r / 3, p.r * 2, p.r * .7); x.restore(); } if (live) requestAnimationFrame(go); else c.remove(); }; requestAnimationFrame(go);
}
