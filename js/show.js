/* Tayangan pengumuman pemenang untuk dibagikan lewat screen sharing. Hanya memakai hasil yang sudah APPROVED. */
import { $, esc, ICON, ring, sound, sfx, sparks } from './ui.js';
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
export function announce(view) {
  const cat = view.awards.filter(a => a.type === 'CATEGORY'), gw = view.awards.filter(a => a.type === 'GRAND_WINNER').sort((a, b) => b.rank - a.rank), S = [{ t: 'intro' }];
  cat.forEach(a => S.push({ t: 'nom', a }, { t: 'win', a })); gw.forEach(a => S.push({ t: 'gw', a })); S.push({ t: 'end' });
  const el = document.createElement('div'); el.className = 'show'; el.innerHTML = `<div class="bar"><span class="small" id="sp"></span><span class="row"><button class="icon" data-s aria-label="Suara">${ICON.sound}</button><button class="icon" data-q aria-label="Tutup">${ICON.x}</button></span></div><div class="mid" aria-live="polite"></div><div class="bar"><button class="btn ghost" data-p>Sebelumnya</button><button class="btn big" data-n>Mulai</button></div>`; document.body.append(el); document.body.style.overflow = 'hidden'; sound.on = true;
  let i = 0, tm = 0; const M = $('.mid', el), kiln = `<div style="width:min(38vh,60vw)">${ring(12, () => 'on', { inner: 58, outer: 91 })}</div>`;
  const reveal = (s, html) => { const go = () => { M.querySelector('[data-w]').innerHTML = `<div class="reveal stack" style="justify-items:center">${html}</div>`; sfx.win(); sparks(240); }; if (reduced) return go(); sfx.drum(s); tm = setTimeout(go, s * 1000); };
  const draw = () => {
    clearTimeout(tm); const s = S[i]; $('#sp', el).textContent = `${i + 1} dari ${S.length}`; $('[data-n]', el).textContent = i === 0 ? 'Mulai' : i === S.length - 1 ? 'Selesai' : 'Lanjut'; $('[data-p]', el).disabled = i === 0;
    if (s.t === 'intro') M.innerHTML = `${kiln}<h1>Kiln Elite Award 2026</h1><p>Pengumuman pemenang</p>`;
    else if (s.t === 'end') { M.innerHTML = `${kiln}<h1>Selamat kepada para pemenang</h1><p>Terima kasih atas partisipasi Anda.</p>`; sparks(300); sfx.win(); }
    else if (s.t === 'nom') { const top = view.categories.find(c => c.no === Number(s.a.no)).top.slice(0, 3).map(x => x.name); if (!top.includes(s.a.name)) top[top.length - 1] = s.a.name; M.innerHTML = `<h2>${esc(s.a.category)}</h2><p>Kandidat dengan poin tertinggi</p><ul class="cards">${top.sort().map(n => `<li>${esc(n)}</li>`).join('')}</ul>`; }
    else if (s.t === 'win') { M.innerHTML = `<h2>${esc(s.a.category)}</h2><div data-w><p>Pemenangnya adalah…</p></div>`; reveal(1.8, `<div class="win">${esc(s.a.name)}</div><p>${esc(s.a.score)} poin</p>`); }
    else { M.innerHTML = `<h2>Grand Winner ${s.a.rank}</h2><div data-w><p>Jatuh kepada…</p></div>`; reveal(s.a.rank === 1 ? 2.8 : 1.8, `<div class="win">${esc(s.a.name)}</div><p>${esc(s.a.score)} poin dari 12 kategori</p>`); }
  };
  const close = () => { clearTimeout(tm); removeEventListener('keydown', key); removeEventListener('hashchange', close); el.remove(); document.body.style.overflow = ''; }, step = d => { if (i + d >= S.length) return close(); i = Math.max(0, i + d); draw(); };
  const key = e => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); };
  $('[data-n]', el).onclick = () => step(1); $('[data-p]', el).onclick = () => step(-1); $('[data-q]', el).onclick = close; $('[data-s]', el).onclick = e => { sound.on = !sound.on; e.currentTarget.innerHTML = sound.on ? ICON.sound : ICON.mute; };
  addEventListener('keydown', key); addEventListener('hashchange', close); draw(); $('[data-n]', el).focus();
}
