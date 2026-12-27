/* Live Display: hanya baca, tanpa login. Hanya menampilkan data yang dikirim live.state dan live.vouchers. */
import { call } from './api.js';
import { $, app, esc, logo, ICON, sound, sfx, sparks } from './ui.js';
import { Wheel } from './wheel.js';
import { state } from './app.js';

export const DISCLAIMER = 'Seluruh nomor voucher ditampilkan sebagai visualisasi undian. Penetapan pemenang mengikuti ketentuan dan kriteria kelayakan doorprize yang berlaku.';
const NOTE = { REDRAW: 'Hasil undian ulang', OVERRIDE: 'Ditetapkan ulang panitia' };

export async function livePage(_, alive) {
  app().innerHTML = `<main id="main" class="live"><div class="bar">${logo()}<b>Kiln Elite Award 2026</b><span class="push"></span><button class="icon" id="snd" aria-label="Nyalakan suara">${ICON.mute}</button><button class="icon" id="fs" aria-label="Layar penuh">${ICON.full}</button></div>
    <section class="stage"><div class="wheel"></div><div class="call" aria-live="polite"><h2></h2><div class="vc"></div><div class="nm"></div><p class="st">Menghubungkan…</p></div></section>
    <section class="hist" aria-label="Pemenang doorprize"><ol></ol></section><p class="disc">${DISCLAIMER}</p></main>`;
  $('#snd').onclick = e => { sound.on = !sound.on; const b = e.currentTarget; b.innerHTML = sound.on ? ICON.sound : ICON.mute; b.setAttribute('aria-label', sound.on ? 'Matikan suara' : 'Nyalakan suara'); if (sound.on) sfx.beep(); };
  $('#fs').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}));
  const S = $('.stage'), set = (h, v, n, s) => { $('h2', S).textContent = h; $('.vc', S).textContent = v; $('.nm', S).textContent = n; $('.st', S).textContent = s; };
  let wheel = null, seen = '', timer = 0, fails = 0, first = true, running = false;

  function paint(l) {
    // Riwayat menunggu roda berhenti, supaya hasil tidak bocor sebelum animasi selesai.
    $('.hist ol').innerHTML = Array.from({ length: l.total }, (_, i) => { const h = l.history.find(x => x.no === i + 1); return `<li class="${h ? 'ok' : ''}"><small>Doorprize ${i + 1}</small>${h ? `<b>${esc(h.winner)}</b><span class="code">${esc(h.voucher)}</span>${h.reset ? `<br><small>${NOTE[h.reset]}</small>` : ''}` : ''}</li>`; }).join('');
    const key = [l.status, l.drawNo, l.spin && l.spin.id, l.voucher, l.winner].join('|'); if (key === seen) return; seen = key;
    if (l.status === 'SPINNING') {
      set(l.drawName, '', '', 'Roda berputar'); wheel.spin({ id: l.spin.id, voucher: l.voucher, at: l.spin.at, ms: l.spin.ms }).then(ok => { if (ok && alive()) { set(l.drawName, l.voucher, '', 'Voucher terpilih. Menunggu konfirmasi panitia.'); sfx.win(); } });
    } else if (l.status === 'CONFIRMED') { wheel.show(l.voucher, 'x'); set(l.drawName, l.voucher, l.winner, l.announcement); if (!first) { sfx.win(); sparks(220); } }
    else if (l.status === 'PREPARED') { wheel.stop(); wheel.setIdle(true); set(l.drawName, '', '', 'Bersiap. Undian segera dimulai.'); }
    else if (l.status === 'VOIDED') { wheel.stop(); wheel.setIdle(true); set(l.drawName, '', '', 'Undian ini dibatalkan panitia dan akan diulang.'); }
    else { wheel.setIdle(true); set('Undian Doorprize', '', '', 'Undian belum dimulai. Halaman ini diperbarui otomatis.'); }
    first = false;
  }
  async function poll() {
    if (!alive() || running) return;
    running = true;
    try {
      const l = await call('live.state'); if (!alive()) return;
      if (!wheel) { const v = await call('live.vouchers'); if (!alive()) return; wheel = new Wheel($('.wheel'), v.vouchers); }
      fails = 0; paint(l);
    } catch (e) { if (!alive()) return; if (++fails > 1 || !wheel) $('.st', S).textContent = e.code === 'NOT_CONFIGURED' ? e.message : 'Koneksi terputus. Mencoba menyambung lagi…'; }
    running = false; clearTimeout(timer);
    // Jeda acak supaya puluhan ponsel tidak memanggil server pada detik yang sama.
    timer = setTimeout(poll, (document.hidden ? 15000 : 3500) + Math.random() * 1500 + Math.min(fails, 5) * 3000);
  }
  await poll();
  const vis = () => { if (!document.hidden) { clearTimeout(timer); poll(); } }; document.addEventListener('visibilitychange', vis);
  return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', vis); if (wheel) wheel.destroy(); };
}
