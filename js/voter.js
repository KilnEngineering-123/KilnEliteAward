/* Halaman pembuka (login voter) dan receipt. */
import { call, asVoter, voterSession, draftStore, serverNow } from './api.js';
import { $, app, esc, busy, topbar, ring, range, day, stamp, copy, bothZones } from './ui.js';
import { state, voterLogout } from './app.js';
import { go } from './router.js';
import { SITE } from './config.js';

const QUOTES = ['Pulang dengan selamat adalah prestasi pertama setiap hari.', 'Kiln yang stabil lahir dari operator yang teliti.', 'Disiplin kecil yang dilakukan setiap hari membangun hasil besar.', 'Kerja sama tim membuat tugas berat terasa ringan.', 'Jujur dalam bekerja, bangga dengan hasilnya.', 'Jangan tunggu disuruh. Lihat masalah, lakukan perbaikan.', 'Belajar hari ini, jadi andalan esok hari.', 'Tempat kerja yang rapi mencerminkan pekerja yang peduli.', 'Teladan terbaik adalah contoh nyata, bukan sekadar kata-kata.'];

export function phaseNow() {
  const l = state.event.timeline, t = serverNow();
  return t < l.votingStart ? 'BEFORE' : t <= l.votingEnd ? 'VOTING' : t < l.announcement ? 'WAITING' : 'ANNOUNCEMENT';
}
function countdown() {
  const l = state.event.timeline, p = phaseNow(), t = serverNow();
  if (p === 'ANNOUNCEMENT') return ['Selesai', 'Saatnya<br>pengumuman'];
  const [end, label] = { BEFORE: [l.votingStart, 'menuju<br>voting dibuka'], VOTING: [l.votingEnd, 'sampai<br>voting ditutup'], WAITING: [l.announcement, 'menuju<br>pengumuman'] }[p];
  const s = Math.max(0, Math.floor((end - t) / 1000)), d = Math.floor(s / 86400), two = n => String(n).padStart(2, '0');
  return [d >= 1 ? `${d} hari` : `${two(Math.floor(s / 3600))}.${two(Math.floor(s / 60) % 60)}.${two(s % 60)}`, (d >= 1 ? `${two(Math.floor(s / 3600) % 24)} jam ${two(Math.floor(s / 60) % 60)} menit<br>` : '') + label.replace('<br>', ' ')];
}

const loginForm = () => `<form id="login" autocomplete="off" novalidate>
  <label class="field"><span>NIK</span><input name="nik" inputmode="numeric" maxlength="10" autocomplete="off" required></label>
  <label class="field"><span>PIN 8 digit</span><input name="pin" type="password" inputmode="numeric" maxlength="8" autocomplete="off" required><small>PIN dibagikan panitia secara pribadi. Jangan berikan ke orang lain.</small></label>
  <p class="err" role="alert"></p><button class="btn wide">Masuk</button></form>`;

function voterBox(v) {
  const p = phaseNow(), l = state.event.timeline, win = p === 'ANNOUNCEMENT' ? '<button class="btn wide" id="win">Lihat para juara</button>' : '', head = `<p>Selamat datang,</p><h2>${esc(v.name)}</h2><p class="soft">${esc(v.position)}, ${esc(v.group)}</p>`, out = '<button class="btn ghost sm" id="out">Bukan saya, keluar</button>';
  if (v.submitted) return `<div class="stack">${head}<p class="note good">Voting Anda sudah tercatat. Terima kasih.</p>${win}<button class="btn ${win ? 'ghost ' : ''}wide" id="rc">Lihat receipt dan voucher</button>${out}</div>`;
  if (p === 'BEFORE') return `<div class="stack">${head}<p class="note">Voting dibuka ${day(l.votingStart, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} pukul ${bothZones(l.votingStart)}. PIN Anda sudah berfungsi.</p>${out}</div>`;
  if (p !== 'VOTING') return `<div class="stack">${head}<p class="note warn">Voting sudah ditutup, dan kami tidak menerima suara dari NIK ini.</p>${win}${out}</div>`;
  return `<div class="stack">${head}<label class="check"><input type="checkbox" id="agree"><span>Saya sudah membaca dan memahami cara memilih serta ketentuan di bawah.</span></label><button class="btn big wide" id="enter" disabled>Enter Voting Arena</button>${out}</div>`;
}

export async function welcomePage(_, alive) {
  const e = state.event, l = e.timeline, [p1, p2, p3] = e.points, live = phaseNow() !== 'BEFORE' && phaseNow() !== 'VOTING';
  app().innerHTML = `${topbar(live ? '<a class="btn ghost sm" href="#/live">Live Display</a>' : '')}<main id="main">
  <section class="hero"><div class="wrap"><div>
    <h1>${esc(e.event).replace('KILN ELITE AWARD', 'Kiln Elite Award')}</h1><p class="lead">${esc(e.tagline)}</p>
    <ul class="values">${e.values.map(v => `<li>${esc(v)}</li>`).join('')}</ul>
    <div class="gate" id="gate"><p class="soft">Memeriksa sesi…</p></div></div>
    <div class="kiln"><div class="turn" style="height:100%">${ring(e.categoryCount, () => 'on', { inner: 58, outer: 91, gap: 1.8 })}</div><div class="core" role="timer"><div class="n"></div><div class="t"></div></div></div>
  </div></section>
  <div class="wrap">
    <ol class="steps" style="margin-top:28px">
      <li data-p="VOTING"><b>Voting</b>${range(l.votingStart, l.votingEnd)}<br><span class="soft small">Ditutup pukul ${bothZones(l.votingEnd)}</span></li>
      <li data-p="WAITING"><b>Validasi</b>${range(l.waitingStart, l.waitingEnd)}<br><span class="soft small">Panitia memeriksa dan mengesahkan hasil</span></li>
      <li data-p="ANNOUNCEMENT"><b>Pengumuman pemenang</b>${day(l.announcement)}<br><span class="soft small">Dilanjutkan undian doorprize</span></li></ol>
    <div class="brief">
      <section><h2>Apresiasi untuk rekan terbaik</h2><div class="stack"><p>Setiap keberhasilan operasional Reduction Kiln adalah hasil dari dedikasi dan kontribusi setiap individu.</p><p>Melalui event ini, mari berikan apresiasi kepada rekan kerja yang telah menunjukkan kinerja, integritas, dan kerja sama terbaik sepanjang tahun 2026. Penilaian datang langsung dari Anda yang bekerja bersama mereka setiap hari.</p><p><b>Your Vote, Your Appreciation, Our Excellence.</b></p></div></section>
      <section><h2>Cara memilih</h2><ol>
        <li>Masuk dengan NIK dan PIN 8 digit. Pastikan nama yang muncul adalah nama Anda.</li>
        <li>Di setiap kategori, baca indikator perilakunya, lalu pilih 3 rekan yang paling sesuai.</li>
        <li>Urutkan pilihan. Rank 1 bernilai ${p1} poin, Rank 2 bernilai ${p2} poin, dan Rank 3 bernilai ${p3} poin.</li>
        <li>Setelah ${e.categoryCount} kategori terisi, periksa kembali semuanya, lalu kirim.</li></ol><p class="soft" style="margin-top:10px">Luangkan 10–15 menit. Pilih berdasarkan pengalaman nyata, bukan kedekatan atau popularitas.</p></section>
      <section><h2>Ketentuan voting</h2><ul>
        <li>Satu NIK hanya satu voting. Setelah dikirim, pilihan tidak bisa diubah.</li><li>Anda tidak bisa memilih diri sendiri.</li><li>Tiga nama dalam satu kategori harus berbeda. Nama yang sama boleh dipilih di kategori lain.</li><li>Yang bisa dipilih adalah Operator level Non-Staff, tidak termasuk Control Room Operator.</li><li>Pilihan Anda dirahasiakan. Hanya panitia berwenang yang bisa mengakses rekap.</li></ul></section>
      <section><h2>Penghargaan</h2><ul>
        <li>${e.categoryCount} pemenang kategori: poin tertinggi di tiap kategori.</li><li>${e.grandWinnerCount} Grand Winner: total poin tertinggi dari seluruh kategori.</li><li>Nilai sama di posisi penentu diputuskan panitia melalui verifikasi yang didokumentasikan.</li>
        <li>Semua karyawan yang menyelesaikan voting menerima nomor voucher. ${e.doorprizeCount} doorprize diundi sesuai ketentuan dan kriteria kelayakan yang berlaku.</li></ul></section>
    </div>
    <p class="quote" id="q"></p>
    <footer class="foot">${esc(SITE.company)}, ${esc(SITE.department)}</footer>
  </div></main>`;

  const [n, t] = [$('.core .n'), $('.core .t')], order = ['VOTING', 'WAITING', 'ANNOUNCEMENT']; let last = '';
  const tick = () => {
    const [a, b] = countdown(), p = phaseNow(); n.textContent = a; if (t.innerHTML !== b) t.innerHTML = b;
    if (p !== last) { document.querySelectorAll('.steps li').forEach(li => { const i = order.indexOf(li.dataset.p), k = order.indexOf(p); li.className = i === k ? 'now' : i < k ? 'done' : ''; }); if (last) boxFor(voter); last = p; }
  };
  let voter = null, qi = Math.floor(Math.random() * QUOTES.length);
  const boxFor = v => {
    voter = v; const g = $('#gate'); if (!g) return;
    g.innerHTML = v ? voterBox(v) : loginForm();
    if (v) {
      const on = (id, f) => { const b = $(id, g); if (b) b.onclick = f; };
      on('#out', voterLogout); on('#rc', () => go('/receipt')); on('#win', () => go('/winners')); on('#enter', () => go('/vote')); const a = $('#agree', g); if (a) a.onchange = () => { $('#enter', g).disabled = !a.checked; };
    } else {
      const f = $('form', g); f.pin.oninput = f.nik.oninput = ev => { ev.target.value = ev.target.value.replace(/\D/g, ''); };
      f.onsubmit = ev => {
        ev.preventDefault(); const err = $('.err', f), nik = f.nik.value, pin = f.pin.value;
        if (nik.length < 3) { err.textContent = 'Isi NIK Anda.'; return f.nik.focus(); } if (pin.length !== 8) { err.textContent = 'PIN terdiri dari 8 digit.'; return f.pin.focus(); }
        busy($('button', f), 'Memeriksa…', async () => { const r = await call('auth.voterLogin', { nik, pin }); voterSession.set(r.session); draftStore.set(''); if (alive()) boxFor(r.voter); }, err).then(() => { if (f.isConnected) f.pin.value = ''; });
      };
    }
  };
  $('#q').textContent = QUOTES[qi]; const tq = setInterval(() => { $('#q').textContent = QUOTES[++qi % QUOTES.length]; }, 30000);
  tick(); const ti = setInterval(tick, 1000);
  if (voterSession.get()) asVoter('voter.me').then(r => alive() && boxFor(r.voter)).catch(() => { voterSession.set(''); if (alive()) boxFor(null); }); else boxFor(null);
  return () => { clearInterval(ti); clearInterval(tq); };
}

export async function receiptPage(_, alive) {
  if (!voterSession.get()) return go('/welcome');
  app().innerHTML = `${topbar()}<main id="main" class="rc"><p class="boot">Memuat receipt…</p></main>`;
  let r; try { r = (await asVoter('voter.receipt')).receipt; } catch (e) { if (!alive()) return; if (e.code === 'SESSION_EXPIRED') return dispatchEvent(new CustomEvent('kea:expired', { detail: e.message })); if (e.code === 'NO_BALLOT') return go('/welcome'); $('#main').innerHTML = `<p class="note bad">${esc(e.message)}</p><a class="btn ghost" href="#/welcome">Kembali</a>`; return; }
  if (!alive()) return;
  $('#main').innerHTML = `<div class="stack"><h2>Terima kasih, suara Anda sudah tercatat</h2><p class="soft">Simpan nomor voucher ini. Anda bisa membukanya lagi kapan saja dengan NIK dan PIN yang sama.</p></div>
  <div class="ticket"><div class="up"><dl><dt>Nama</dt><dd>${esc(r.name)}</dd><dt>Dikirim</dt><dd>${esc(stamp(r.submittedAt))}</dd><dt>Status</dt><dd>${esc(r.status)}</dd></dl></div>
    <div class="dn"><div><span class="small">Nomor voucher Anda</span><div class="v">${esc(r.voucher)}</div></div><button class="btn no-print" id="cp">Salin voucher</button></div></div>
  <p class="soft small">Undian doorprize berlaku bagi voucher yang memenuhi ketentuan: Operator Non-Staff, voting sah, dan bukan penerima penghargaan lain.</p>
  <div class="row no-print"><button class="btn ghost" id="mine" aria-expanded="false">View My Voting</button><button class="btn ghost" id="pr">Cetak</button><button class="btn ghost push" id="out">Keluar</button></div>
  <section id="list" hidden><h2 style="margin-bottom:8px">Pilihan Anda</h2><p class="soft" style="margin-bottom:10px">Hanya bisa dilihat, tidak bisa diubah.</p>${choices(r.choices.map(c => ({ no: c.no, name: c.name, names: c.ranks })))}</section>`;
  $('#cp').onclick = () => copy(r.voucher, 'Voucher disalin'); $('#pr').onclick = () => print(); $('#out').onclick = voterLogout;
  $('#mine').onclick = ev => { const s = $('#list'); s.hidden = !s.hidden; ev.target.setAttribute('aria-expanded', !s.hidden); ev.target.textContent = s.hidden ? 'View My Voting' : 'Tutup pilihan'; };
}
export const choices = (list, edit) => list.map((c, i) => `<div class="rev"><h3>${c.no}. ${esc(c.name)}</h3>${edit ? `<button class="btn ghost sm" data-edit="${i}">Ubah</button>` : '<span></span>'}<ol>${c.names.map((n, k) => `<li><span>${k + 1}</span>${esc(n)}</li>`).join('')}</ol></div>`).join('');
