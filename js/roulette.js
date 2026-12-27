/* Kontrol undian doorprize untuk admin. Semua keputusan diambil server. */
import { asAdmin, call } from './api.js';
import { $, $$, esc, busy, confirmBox, stamp, sound, sfx, sparks, ICON, toast } from './ui.js';
import { Wheel } from './wheel.js';
import { DISCLAIMER } from './live.js';

const ST = { NOT_STARTED: ['Belum disiapkan', ''], PREPARED: ['Siap diputar', 'info'], DRAWN_PENDING_CONFIRMATION: ['Menunggu konfirmasi', 'wait'], CONFIRMED: ['Dikonfirmasi', 'ok'] };
const MODE = { RANDOM: 'Acak', REDRAW: 'Undian ulang', MANUAL_OVERRIDE: 'Manual override' };

export async function roulettePane(P, alive) {
  P.innerHTML = `<header><button class="icon menu" data-menu aria-label="Buka menu">${ICON.menu}</button><h1 style="font-size:1.8rem">Roulette doorprize</h1><button class="icon push" id="snd" aria-label="Suara">${sound.on ? ICON.sound : ICON.mute}</button><a class="btn ghost sm" href="#/live" target="_blank" rel="noopener">Buka Live Display</a></header><div id="ov"></div><section class="stage"><div class="wheel"></div><div class="call"><ol class="nos"></ol><h2></h2><div class="vc"></div><div class="nm" aria-live="polite"></div><p class="st"></p><div class="row" id="act"></div></div></section><p class="soft small">${DISCLAIMER}</p><div class="kpis" id="rk"></div><section class="stack"><h2>Riwayat undian</h2><div class="tbl"><table><thead><tr><th>Undian</th><th>Voucher</th><th>Pemenang</th><th>Cara</th><th>Status</th><th>Waktu</th><th>Keterangan</th></tr></thead><tbody id="hs"></tbody></table></div></section>`;
  const [v, first] = await Promise.all([call('live.vouchers'), asAdmin('roulette.state')]); if (!alive()) return;
  const wheel = new Wheel($('.wheel', P), v.vouchers); let s = first, cur = (s.draws.find(d => d.status !== 'CONFIRMED') || s.draws[s.draws.length - 1]).no, spinning = false, timer = 0;
  $('#snd', P).onclick = e => { sound.on = !sound.on; e.currentTarget.innerHTML = sound.on ? ICON.sound : ICON.mute; if (sound.on) sfx.beep(); };

  function render() {
    const d = s.draws[cur - 1], drawn = d.status === 'DRAWN_PENDING_CONFIRMATION', live = spinning;
    $('.nos', P).innerHTML = s.draws.map(x => `<li style="border:0;padding:0"><button class="${x.status === 'CONFIRMED' ? 'ok' : ''} ${x.no === cur ? 'cur' : ''}" data-no="${x.no}" aria-label="Doorprize ${x.no}, ${ST[x.status][0]}" ${live ? 'disabled' : ''}>${x.no}</button></li>`).join('');
    $('.call h2', P).textContent = d.name; $('.vc', P).textContent = live ? '' : d.voucher; $('.nm', P).textContent = live ? '' : d.winner;
    $('.st', P).textContent = live ? 'Roda berputar. Pemenang sudah ditentukan server dan tidak bisa diubah animasi.' : !s.ready ? 'Undian terbuka setelah voting ditutup dan 15 penghargaan disetujui.' : drawn ? 'Voucher terpilih. Nama pemenang tampil setelah dikonfirmasi.' : d.status === 'PREPARED' ? 'Pool sudah dikunci. Tekan Start Roulette saat semua siap menonton.' : d.status === 'CONFIRMED' ? `Dikonfirmasi oleh ${d.confirmedBy}` : 'Tekan Prepare Roulette untuk menyaring peserta dan mengunci pool.';
    const B = (id, t, c = '') => `<button class="btn ${c}" id="${id}">${t}</button>`; let h = '';
    if (!live && s.ready) {
      if (d.status === 'NOT_STARTED') h = B('prep', 'Prepare Roulette', 'big'); if (d.status === 'PREPARED') h = B('start', 'Start Roulette', 'big') + B('void', 'Batalkan persiapan', 'ghost');
      if (drawn) h = B('conf', 'Confirm Winner', 'big') + B('void', 'Void & Redraw', 'ghost') + B('over', 'Manual Override', 'ghost');
      if (d.status === 'CONFIRMED') h = (cur < s.draws.length ? B('nxt', `Lanjut ke Doorprize ${cur + 1}`, 'big') : '') + (s.override ? '' : B('over', 'Manual Override', 'ghost'));
    }
    $('#act', P).innerHTML = h; $$('#act .ghost', P).forEach(b => { b.style.cssText = 'color:#fff;border-color:#ffffff47'; });
    $('#rk', P).innerHTML = [['Seluruh voucher', s.total], ['Memenuhi syarat', s.eligible ?? 'Belum dihitung'], ['Pemenang sebelumnya', s.winners], ['Status undian', live ? 'Berputar' : ST[d.status][0]]].map(([a, b]) => `<div><span>${a}</span><b style="${typeof b === 'string' ? 'font-size:1.15rem' : ''}">${esc(b)}</b></div>`).join('');
    const q = s.override; $('#ov', P).innerHTML = q ? `<div class="note warn stack"><p><b>Pengajuan override Doorprize ${q.no}</b> oleh ${esc(q.by)}: <span class="code">${esc(q.old)}</span> diganti <span class="code">${esc(q.voucher)}</span>. Alasan: ${esc(q.reason)}</p><div class="row">${q.mine ? '<p>Menunggu persetujuan admin lain dari akunnya sendiri.</p><button class="btn ghost sm" id="orej">Tarik pengajuan</button>' : '<button class="btn sm" id="oacc">Setujui penggantian</button><button class="btn ghost sm" id="orej">Tolak</button>'}</div></div>` : '';
    $('#hs', P).innerHTML = [...s.draws.filter(x => x.voucher && !(live && x.no === cur)).map(x => [x.name, x.voucher, x.winner || 'Belum dikonfirmasi', MODE[x.mode], `<span class="tag ${ST[x.status][1]}">${ST[x.status][0]}</span>`, stamp(x.drawnAt), x.previous ? `Hasil sebelumnya ${esc(x.previous)}` : '']), ...s.history.map(x => [x.name, x.voucher || 'Belum diputar', '', MODE[x.mode], '<span class="tag bad">Dibatalkan</span>', stamp(x.drawnAt), esc(x.reason) + (x.approvedBy ? `. Disetujui ${esc(x.approvedBy)}` : '')])].map(r => `<tr><td>${esc(r[0])}</td><td class="code">${esc(r[1])}</td><td>${esc(r[2])}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td><td>${r[6]}</td></tr>`).join('') || '<tr><td colspan="7" class="soft">Belum ada undian.</td></tr>';
    bind(d);
  }
  const act = (id, text, fn) => { const b = $(id, P); if (b) b.onclick = () => fn(b, text); };
  const send = (b, text, action, payload) => busy(b, text, async () => { s = await asAdmin(action, payload); if (alive()) { settle(); render(); } });
  function settle() { const d = s.draws[cur - 1]; if (spinning) return; if (d.voucher) wheel.show(d.voucher, d.drawId); else { wheel.stop(); wheel.setIdle(d.status === 'PREPARED'); wheel.text('', ''); } }
  function play() {
    if (!s.spin) return; const d = s.draws[s.spin.no - 1]; spinning = true; render();
    wheel.spin({ id: s.spin.drawId, voucher: s.spin.voucher, at: s.spin.at, ms: s.spin.ms }).then(ok => { spinning = false; if (!ok || !alive()) return; sfx.win(); render(); const c = $('#conf', P); if (c) c.focus(); });
    return d;
  }
  function bind(d) {
    $$('[data-no]', P).forEach(b => { b.onclick = () => { cur = +b.dataset.no; settle(); render(); }; });
    act('#prep', 'Menyaring peserta…', (b, t) => send(b, t, 'roulette.prepare', { no: cur })); act('#nxt', '', () => { cur++; settle(); render(); });
    act('#start', 'Memilih pemenang…', (b, t) => busy(b, t, async () => { s = await asAdmin('roulette.start', { no: cur, drawId: d.drawId }); if (alive()) play(); }));
    act('#conf', 'Menyimpan…', (b, t) => busy(b, t, async () => { s = await asAdmin('roulette.confirm', { no: cur, drawId: d.drawId }); if (alive()) { settle(); render(); sfx.win(); sparks(220); } }));
    act('#void', 'Membatalkan…', async (b, t) => {
      const c = await confirmBox({ title: d.voucher ? 'Batalkan hasil dan undi ulang' : 'Batalkan persiapan', text: d.voucher ? `Hasil ${esc(d.voucher)} dibatalkan dan tetap tersimpan di riwayat.` : 'Pool yang sudah dikunci dibatalkan dan bisa disiapkan ulang.', ok: d.voucher ? 'Void & Redraw' : 'Batalkan persiapan', danger: true, reason: 'Contoh: koneksi terputus saat roda berputar', extra: d.voucher ? '<label class="check"><input type="checkbox" name="rm"><span>Jangan ikutkan voucher ini lagi (misalnya pemilik menolak atau tidak berhak)</span></label>' : '' });
      if (c) send(b, t, 'roulette.void', { no: cur, drawId: d.drawId, reason: c.reason, removeVoucher: !!c.form.rm });
    });
    act('#over', 'Mengajukan…', async (b, t) => {
      const c = await confirmBox({ title: `Manual Override ${d.name}`, text: `Hasil sekarang <b class="code">${esc(d.voucher)}</b>. Penggantian baru berlaku setelah admin kedua menyetujui dari akunnya sendiri, dan ditandai di Live Display.`, ok: 'Ajukan penggantian', danger: true, reason: 'Contoh: pemenang ternyata sudah pindah departemen', extra: `<label class="field"><span>Voucher pengganti</span><select name="vc" class="search">${s.eligibleCodes.filter(x => x !== d.voucher).map(x => `<option>${esc(x)}</option>`).join('')}</select><small>Hanya voucher yang memenuhi syarat.</small></label>` });
      if (c) send(b, t, 'roulette.overrideRequest', { no: cur, drawId: d.drawId, voucher: c.form.vc, reason: c.reason });
    });
    act('#oacc', 'Menyetujui…', (b, t) => { cur = s.override.no; send(b, t, 'roulette.overrideDecide', { id: s.override.id, approve: true }); }); act('#orej', 'Menyimpan…', (b, t) => send(b, t, 'roulette.overrideDecide', { id: s.override.id, approve: false }));
  }
  settle(); render(); if (s.spin && s.draws[s.spin.no - 1].status === 'DRAWN_PENDING_CONFIRMATION') { cur = s.spin.no; const { serverNow } = await import('./api.js'); if (serverNow() < s.spin.at + s.spin.ms) play(); else { settle(); render(); } }
  // Menyegarkan berkala supaya pengajuan override dari admin lain langsung terlihat.
  const loop = async () => { if (!alive()) return; if (!spinning && !document.querySelector('dialog[open]') && !$('#act button:disabled', P)) try { const n = await asAdmin('roulette.state'); if (!spinning && alive() && JSON.stringify(n) !== JSON.stringify(s)) { s = n; settle(); render(); } } catch (e) { if (e.code === 'SESSION_EXPIRED') return dispatchEvent(new CustomEvent('kea:expired', { detail: e.message })); } timer = setTimeout(loop, 8000); }; timer = setTimeout(loop, 8000);
  return () => { clearTimeout(timer); wheel.destroy(); };
}
