/* Daftar juara untuk voter yang login. Isinya baru dikirim server setelah admin menampilkannya. */
import { asVoter, voterSession } from './api.js';
import { $, app, esc, topbar, sparks } from './ui.js';
import { go } from './router.js';

export async function winnersPage(_, alive) {
  if (!voterSession.get()) return go('/welcome');
  const frame = html => { app().innerHTML = `${topbar('<a class="btn ghost sm" href="#/welcome">Kembali</a>')}<main id="main">${html}</main>`; };
  frame('<p class="boot">Memuat daftar juara…</p>'); let timer = 0, last = '', cheered = false;
  const you = x => (x.mine ? ' <span class="tag ok">Anda</span>' : '');
  function paint(d) {
    const key = JSON.stringify(d); if (key === last) return; last = key;
    if (!d.open) return frame('<div class="rc"><h2>Juara belum diumumkan</h2><p>Daftar juara tampil di sini setelah panitia mengumumkannya. Halaman ini diperbarui otomatis.</p><div><a class="btn" href="#/live">Tonton Live Display</a></div></div>');
    const mine = [...d.grand.filter(x => x.mine).map(x => `Grand Winner ${x.rank}`), ...d.categories.filter(x => x.mine).map(x => x.category), ...d.doorprize.filter(x => x.mine).map(x => `Doorprize ${x.no}`)];
    frame(`<section class="podium"><div class="wrap"><div><h1>Para juara Kiln Elite Award 2026</h1></div>${mine.length ? `<p class="note good" style="color:var(--ink)"><b style="font-size:1.1rem;font-stretch:100%">Selamat, Anda meraih ${esc(mine.join(', '))}!</b></p>` : ''}
      <ol>${d.grand.map(x => `<li><div class="r">${x.rank}</div><div><b>${esc(x.name)}</b><span>Grand Winner ${x.rank}, ${esc(x.group)}</span>${you(x)}</div></li>`).join('')}</ol></div></section>
      <div class="wrap stack" style="padding-block:32px 56px;gap:28px"><section><h2 style="margin-bottom:12px">Pemenang kategori</h2><ul class="wins">${d.categories.map(x => `<li><span class="soft">${esc(x.category)}</span><b>${esc(x.name)}</b><span class="soft small">${esc(x.group)}</span>${you(x)}</li>`).join('')}</ul></section>
      <section><h2 style="margin-bottom:12px">Pemenang doorprize</h2>${d.doorprize.length ? `<ul class="wins">${d.doorprize.map(x => `<li><span class="soft">Doorprize ${x.no}</span><b>${esc(x.name)}</b><span class="code">${esc(x.voucher)}</span>${you(x)}</li>`).join('')}</ul>` : ''}${d.doorprize.length < d.total ? `<p class="soft" style="margin-top:10px">${d.doorprize.length ? `${d.total - d.doorprize.length} doorprize lagi belum diundi.` : 'Undian doorprize belum selesai.'} Daftar ini diperbarui otomatis.</p>` : ''}</section></div>`);
    if (!cheered) { cheered = true; sparks(200); }
  }
  async function poll() {
    let d = null;
    try { d = await asVoter('voter.winners'); if (!alive()) return; paint(d); }
    catch (e) { if (!alive()) return; if (e.code === 'SESSION_EXPIRED') return dispatchEvent(new CustomEvent('kea:expired', { detail: e.message })); if (!last) { frame(`<div class="rc"><p class="note bad">${esc(e.message)}</p></div>`); } }
    if (!d || !d.open || d.doorprize.length < d.total) timer = setTimeout(poll, 20000 + Math.random() * 10000);
  }
  await poll();
  return () => clearTimeout(timer);
}
