/* Admin Dashboard. Akses diperiksa server pada setiap permintaan; menu di sini hanya mengikuti peran. */
import { call, asAdmin, adminSession } from './api.js';
import { $, $$, app, esc, num, pct, busy, logo, themeBtn, ICON, confirmBox, modal, stamp, day, range, copy, download, toast, bothZones } from './ui.js';
import { fig, hbars, columns, donut } from './charts.js';
import { roulettePane } from './roulette.js';
import { announce } from './show.js';
import { workbook } from './xlsx.js';
import { state } from './app.js';
import { go, render } from './router.js';

const MODS = [['', 'Overview', 'dashboard', overview], ['directory', 'Employee Directory', 'directory', directory], ['pin', 'PIN Management', 'pin', pins], ['monitor', 'Voter Monitoring', 'monitor', monitor], ['validation', 'Voting Validation', 'validation', validation], ['scoring', 'Category Scoring', 'scoring', scoring], ['grand', 'Grand Winner', 'scoring', grand], ['approval', 'Award Approval', 'scoring', approval], ['voucher', 'Voucher Management', 'voucher', vouchers], ['roulette', 'Roulette Control', 'roulette', roulettePane], ['live', 'Live Display', 'live', liveAdmin], ['audit', 'Audit Log', 'audit', audit], ['export', 'Excel Export', 'export', exportPane]];
let me = null, issued = null; // PIN yang baru terbit hanya ada di memori tab ini
const can = p => me && (me.perms.includes('*') || me.perms.includes(p));
const head = (t, sub, right = '') => `<header><button class="icon menu" data-menu aria-label="Buka menu">${ICON.menu}</button><h1 style="font-size:1.8rem">${t}</h1><span class="push"></span>${right}${sub ? `<p>${sub}</p>` : ''}</header>`;
const table = (cols, rows, empty = 'Belum ada data.') => `<div class="tbl"><table><thead><tr>${cols.map(c => `<th${c[0] === '#' ? ' class="n"' : ''}>${esc(c.replace('#', ''))}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map(r => `<tr>${r.map((v, i) => `<td${cols[i][0] === '#' ? ' class="n"' : ''}>${v}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length}" class="soft">${esc(empty)}</td></tr>`}</tbody></table></div>`;
const PINS = { NOT_ISSUED: ['Belum terbit', 'wait'], ISSUED: ['Terbit', 'info'], USED: ['Terpakai', 'ok'], LOCKED: ['Terkunci', 'bad'], RESET_PENDING: ['Menunggu reset', 'wait'] };
const tag = (m, k) => { const x = m[k] || [k, '']; return `<span class="tag ${x[1]}">${esc(x[0])}</span>`; };

export async function adminPage(p, alive) {
  if (!adminSession.get()) return login();
  const key = p.split('/')[2] || '', mod = MODS.find(m => m[0] === key);
  if (!me) { app().innerHTML = '<main id="main"><p class="boot">Memeriksa akses…</p></main>'; try { me = (await asAdmin('admin.me')).admin; } catch (e) { adminSession.set(''); me = null; if (alive()) { login(); toast(e.message, true); } return; } if (!alive()) return; }
  if (!mod || !can(mod[2])) return go('/admin');
  app().innerHTML = `<div class="adm"><aside class="side" id="side">${logo()}<nav aria-label="Menu admin">${MODS.filter(m => can(m[2])).map(m => `<a href="#/admin${m[0] ? '/' + m[0] : ''}" ${m === mod ? 'aria-current="page"' : ''}>${m[1]}</a>`).join('')}</nav><div class="who"><span>${esc(me.name)}<br>${esc(me.role)}</span><div class="row"><button class="btn ghost sm" id="lo">Keluar</button></div></div></aside><main id="main" class="pane"><p class="boot">Memuat…</p></main></div>`;
  $('#lo').onclick = () => { const s = adminSession.get(); adminSession.set(''); me = null; issued = null; call('auth.logout', {}, s).catch(() => {}); go('/admin'); render(); };
  app().onclick = e => { const s = $('#side'); if (!s) return; if (e.target.closest('[data-menu]')) s.classList.add('open'); else if (!e.target.closest('#side')) s.classList.remove('open'); };
  const P = $('#main');
  try { return await mod[3](P, alive); }
  catch (e) { if (!alive()) return; if (e.code === 'SESSION_EXPIRED') { me = null; return dispatchEvent(new CustomEvent('kea:expired', { detail: e.message })); } P.innerHTML = `${head(mod[1])}<p class="note bad">${esc(e.message)}</p><div><button class="btn ghost" id="rt">Coba lagi</button></div>`; $('#rt').onclick = render; }
}
addEventListener('kea:expired', () => { me = null; });

function login(act = false) {
  me = null; app().onclick = null;
  app().innerHTML = `<main id="main" class="login"><div class="gate"><div class="row">${logo()}<span class="push"></span>${themeBtn()}</div><h2>Admin Kiln Elite Award</h2><div class="seg"><button aria-pressed="${!act}" id="t1">Masuk</button><button aria-pressed="${act}" id="t2">Aktivasi pertama</button></div>
  <form novalidate><label class="field"><span>NIK</span><input name="nik" autocomplete="username" maxlength="12"></label>${act ? '<label class="field"><span>Kode aktivasi</span><input name="code" autocomplete="one-time-code" maxlength="16"><small>Kode dari pemilik sistem, berlaku 24 jam.</small></label>' : ''}<label class="field"><span>${act ? 'Buat kata sandi baru' : 'Kata sandi'}</span><input name="password" type="password" autocomplete="${act ? 'new-password' : 'current-password'}" maxlength="128">${act ? '<small>Minimal 10 karakter.</small>' : ''}</label><p class="err" role="alert"></p><button class="btn wide">${act ? 'Aktifkan dan masuk' : 'Masuk'}</button></form></div></main>`;
  $('#t1').onclick = () => login(false); $('#t2').onclick = () => login(true); const f = $('form');
  f.onsubmit = e => { e.preventDefault(); busy($('form button'), 'Memeriksa…', async () => { const r = await call(act ? 'auth.adminActivate' : 'auth.adminLogin', { nik: f.nik.value.trim(), password: f.password.value, code: act ? f.code.value : undefined }); adminSession.set(r.session); me = r.admin; render(); }, $('.err', f)); };
}

/* 1. Overview */
async function overview(P, alive) {
  const [d, s] = await Promise.all([asAdmin('admin.dashboard'), can('scoring') ? asAdmin('award.view') : null]); if (!alive()) return;
  const k = d.kpi, l = state.event.timeline, g = d.groups.filter(x => x.voters), max = Math.max(1, ...g.map(x => x.voters)), AW = { NOT_CALCULATED: 'Belum dihitung', TIE_REVIEW: 'Nilai sama', PENDING_APPROVAL: 'Menunggu persetujuan', APPROVED: 'Disetujui', REJECTED: 'Ditolak', REVISED: 'Dibuka kembali' }, dp = { NOT_STARTED: 'Belum', PREPARED: 'Siap', DRAWN_PENDING_CONFIRMATION: 'Perlu konfirmasi', CONFIRMED: 'Selesai' };
  const locked = `<p class="note">Tersedia setelah voting ditutup pada ${day(l.votingEnd)}. Skor sementara sengaja tidak ditampilkan karena admin juga ikut memilih.</p>`;
  P.innerHTML = `${head('Overview', `Voting ${range(l.votingStart, l.votingEnd)}. Pengumuman ${day(l.announcement)}.`, '<button class="btn ghost sm" id="rf">Muat ulang</button>')}
  ${d.pinPending ? `<p class="note warn">${d.pinPending} karyawan belum punya PIN yang bisa dipakai. ${can('pin') ? '<a href="#/admin/pin">Buka PIN Management</a>' : 'Hubungi admin PIN.'}</p>` : ''}
  <div class="kpis">${[['Total Voter', num(k.voters)], ['Voting Submitted', num(k.submitted)], ['Pending Voter', num(k.pending)], ['Participation Rate', pct(k.rate)], ['Total Nominee', num(k.nominees)], ['Voucher Generated', num(k.vouchers)], ['Eligible Doorprize', k.eligible === null ? '–' : num(k.eligible)], ['Doorprize Confirmed', `${k.doorprize}/${k.doorprizeTotal}`]].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div>
  <div class="charts">
  ${fig('Voting Progress by Shift', 'Jumlah karyawan yang sudah dan belum memilih', columns(g.map(x => ({ name: x.name, values: [x.submitted, x.voters - x.submitted] })), { series: ['Sudah voting', 'Belum voting'], labels: r => r.name.replace('Steady Day', 'Steady').replace('Instructor', 'Instr.').replace('Engineer', 'Eng.').replace('Manager', 'Mgr') }))}
  ${fig('Voting Participation by Team', 'Persentase per grup', hbars(g.map(x => ({ name: x.name, value: x.submitted, max: x.voters, text: `${pct(x.submitted / x.voters)}` }))))}
  ${fig('Daily Voting Submission', 'Jumlah voting masuk per hari', columns(d.daily.map(x => ({ name: x.day, values: [x.count] })), { series: ['Voting masuk'], labels: r => day(Date.parse(r.name + 'T05:00Z'), { day: 'numeric', month: 'short' }) }))}
  ${fig('Nominee Distribution', 'Operator Non-Staff per grup', donut(d.groups.filter(x => x.nominees).map(x => ({ name: x.name, value: x.nominees })), [k.nominees, 'nominee']))}
  ${fig('Grand Winner Ranking', 'Total poin dari 12 kategori', !s ? '<p class="note">Peran Anda tidak punya akses skor.</p>' : s.available ? (s.grand.length ? hbars(s.grand.slice(0, 8).map(x => ({ name: x.name, value: x.score, max: s.grand[0].score, text: num(x.score) }))) : '<p class="soft">Belum ada suara.</p>') : locked)}
  ${fig('Category Score Summary', 'Peringkat pertama tiap kategori', !s ? '<p class="note">Peran Anda tidak punya akses skor.</p>' : s.available ? hbars(s.categories.map(c => ({ name: c.name, value: c.top[0] ? c.top[0].score : 0, max: Math.max(1, ...s.categories.map(x => (x.top[0] ? x.top[0].score : 0))), text: c.top[0] ? String(c.top[0].score) : '–', sub: c.top[0] ? c.top[0].name : '' }))) : locked)}
  ${fig('Doorprize Status', 'Lima undian doorprize', `<ol class="row">${d.draws.map(x => `<li class="tag ${x.status === 'CONFIRMED' ? 'ok' : x.status === 'NOT_STARTED' ? '' : 'wait'}">Doorprize ${x.no}: ${dp[x.status]}</li>`).join('')}</ol>`)}
  ${fig('Status penghargaan', '12 kategori dan 3 Grand Winner', hbars(Object.entries(d.awards).map(([a, n]) => ({ name: AW[a] || a, value: n, max: 15, text: `${n} dari 15` }))))}
  </div>`; $('#rf').onclick = render;
}
/* 2. Direktori */
async function directory(P, alive) {
  const d = await asAdmin('admin.directory'); if (!alive()) return; const L = 'ABCDEFGH';
  P.innerHTML = `${head('Employee Directory', `${d.rows.length} karyawan aktif, dikelompokkan dari kolom Shift, Position Name, dan Level.`)}<div class="tools"><input class="search" type="search" placeholder="Cari nama atau jabatan" aria-label="Cari karyawan"></div><div id="dl"></div>`;
  const draw = () => { const w = $('.search', P).value.trim().toLowerCase(), hit = d.rows.filter(r => `${r.name} ${r.position}`.toLowerCase().includes(w)), extra = [...new Set(d.rows.map(r => r.group))].filter(g => !d.groups.includes(g)); $('#dl').innerHTML = [...d.groups, ...extra].map((g, i) => { const m = hit.filter(r => r.group === g); if (!m.length) return ''; return `<section class="team"><h3>${L[i] ? L[i] + '. ' : ''}${esc(g)} <span class="soft">(${m.length})</span></h3><dl>${d.roles.filter(r => m.some(x => x.role === r)).map(r => `<dt>${esc(g === 'Steady Day' && r === 'Operator' ? 'Anggota Steady Day' : r)}</dt><dd><ul>${m.filter(x => x.role === r).map(x => `<li title="${esc(x.position)}">${esc(x.name)}</li>`).join('')}</ul></dd>`).join('')}</dl></section>`; }).join('') || '<p class="soft">Tidak ada yang cocok.</p>'; };
  $('.search', P).oninput = draw; draw();
}
/* 3. PIN */
async function pins(P, alive) {
  const d = await asAdmin('pin.list'); if (!alive()) return; const need = d.rows.filter(r => ['NOT_ISSUED', 'RESET_PENDING', ''].includes(r.status)).length;
  P.innerHTML = `${head('PIN Management', 'PIN asli hanya tampil sekali setelah diterbitkan dan tidak disimpan di mana pun. Yang tersimpan di spreadsheet hanya hash.')}
  <div class="row"><button class="btn" id="iss" ${need ? '' : 'disabled'}>Terbitkan PIN (${need})</button>${issued ? `<button class="btn ghost" id="again">Tampilkan ${issued.length} PIN yang baru terbit</button>` : ''}</div>
  <div class="tools"><input class="search" type="search" placeholder="Cari nama" aria-label="Cari nama"><select aria-label="Status PIN"><option value="">Semua status</option>${Object.keys(PINS).map(k => `<option value="${k}">${PINS[k][0]}</option>`).join('')}</select></div><div id="t"></div>`;
  const draw = () => { const w = $('.search', P).value.toLowerCase(), f = $('select', P).value; $('#t').innerHTML = table(['Nama', 'Grup', 'Peran', 'Status', '#Salah PIN', 'Login terakhir', '#Reset', ''], d.rows.filter(r => r.name.toLowerCase().includes(w) && (!f || r.status === f)).map(r => [esc(r.name), esc(r.group), esc(r.role), tag(PINS, r.status), r.fails, esc(stamp(r.lastLogin)), r.resets, r.status === 'NOT_ISSUED' ? '' : `<button class="btn ghost sm" data-k="${r.key}">Reset PIN</button>`])); };
  draw(); $('.search', P).oninput = draw; $('select', P).onchange = draw;
  const show = l => { issued = l; pinDialog(l); };
  $('#iss').onclick = async e => { const b = e.currentTarget, c = await confirmBox({ title: `Terbitkan ${need} PIN`, text: 'Setelah terbit, langsung cetak atau unduh daftarnya. Kalau tab ini ditutup, PIN tidak bisa dilihat lagi dan harus direset satu per satu.', ok: 'Terbitkan PIN' }); if (c) busy(b, 'Menerbitkan, bisa sampai 1 menit…', async () => { const r = await asAdmin('pin.issueAll'); show(r.pins); if (alive()) pins(P, alive); }); };
  if ($('#again')) $('#again').onclick = () => pinDialog(issued);
  $('#t').onclick = async e => { const b = e.target.closest('[data-k]'); if (!b) return; const r = d.rows.find(x => x.key === b.dataset.k), c = await confirmBox({ title: `Reset PIN ${r.name}`, text: 'PIN lama langsung tidak berlaku. Pastikan identitas orangnya sudah dicek.', ok: 'Reset PIN', danger: true, reason: 'Contoh: lupa PIN, identitas dicek langsung' }); if (c) busy(b, 'Mereset…', async () => { const x = await asAdmin('pin.reset', { key: r.key, reason: c.reason }); show(x.pins); if (alive()) pins(P, alive); }); };
}
const pinText = p => `Kiln Elite Award 2026\n\nHalo ${p.name},\nPIN voting Anda: ${p.pin}\nBuka ${location.origin}${location.pathname} lalu masuk dengan NIK (berakhiran ${p.nikHint.slice(-3)}) dan PIN ini.\nVoting ${range(state.event.timeline.votingStart, state.event.timeline.votingEnd)}. PIN ini pribadi, jangan diberikan ke orang lain.`;
function pinDialog(list) {
  const d = modal({ title: list.length === 1 ? 'PIN baru' : `${list.length} PIN baru`, body: `<div class="db stack"><p class="note warn">Tampil sekali. Bagikan pribadi ke setiap orang, jangan ke grup.</p>${table(['Nama', 'Grup', 'PIN', ''], list.map((p, i) => [esc(p.name), esc(p.group), `<b class="code">${p.pin}</b>`, `<button class="btn ghost sm" data-c="${i}">Salin pesan</button>`]))}</div>`, foot: '<button class="btn ghost" data-csv>Unduh Excel</button><button class="btn" data-pr>Cetak slip</button>' });
  d.addEventListener('click', e => { const c = e.target.closest('[data-c]'); if (c) copy(pinText(list[+c.dataset.c]), 'Pesan disalin. Kirim ke orangnya secara pribadi.'); });
  $('[data-csv]', d).onclick = () => { download(workbook([{ name: 'PIN', rows: [['Nama', 'Grup', 'Peran', 'Akhiran NIK', 'PIN'], ...list.map(p => [p.name, p.group, p.role, p.nikHint.slice(-3), p.pin])] }]), 'RAHASIA_PIN_Kiln_Elite_Award.xlsx'); toast('Hapus file ini setelah semua PIN dibagikan.'); };
  $('[data-pr]', d).onclick = () => { const s = document.createElement('div'); s.className = 'slips'; s.innerHTML = list.map(p => `<div><b>${esc(p.name)}</b><br>${esc(p.group)}, NIK berakhiran ${esc(p.nikHint.slice(-3))}<strong>${p.pin}</strong>${esc(location.host + location.pathname)}<br>Voting ${range(state.event.timeline.votingStart, state.event.timeline.votingEnd)}. PIN ini pribadi.</div>`).join(''); d.close(); document.body.append(s); document.body.classList.add('slipping'); print(); document.body.classList.remove('slipping'); s.remove(); };
}
/* 4. Pemantauan */
async function monitor(P, alive) {
  const d = await asAdmin('admin.monitor'); if (!alive()) return; const groups = [...new Set(d.rows.map(r => r.group))], n = d.rows.filter(r => r.submitted).length;
  P.innerHTML = `${head('Voter Monitoring', `${n} dari ${d.rows.length} karyawan sudah voting. Pilihan mereka tidak ditampilkan.`, '<button class="btn ghost sm" id="cp">Salin daftar yang belum</button>')}<div class="tools"><input class="search" type="search" placeholder="Cari nama" aria-label="Cari nama"><select id="g" aria-label="Grup"><option value="">Semua grup</option>${groups.map(g => `<option>${esc(g)}</option>`).join('')}</select><select id="s" aria-label="Status"><option value="">Semua status</option><option value="0">Belum voting</option><option value="1">Sudah voting</option></select></div><div id="t"></div>`;
  const hit = () => { const w = $('.search', P).value.toLowerCase(), g = $('#g').value, s = $('#s').value; return d.rows.filter(r => r.name.toLowerCase().includes(w) && (!g || r.group === g) && (s === '' || r.submitted === (s === '1'))); };
  const draw = () => { $('#t').innerHTML = table(['Nama', 'Grup', 'Peran', 'Voting', 'Waktu submit', 'PIN', 'Login terakhir'], hit().map(r => [esc(r.name), esc(r.group), esc(r.role), r.submitted ? '<span class="tag ok">Sudah</span>' : '<span class="tag wait">Belum</span>', esc(stamp(r.at)), tag(PINS, r.pin), esc(stamp(r.lastLogin))])); };
  draw(); $$('.tools input,.tools select', P).forEach(i => { i.oninput = draw; });
  $('#cp').onclick = () => { const by = groups.map(g => [g, d.rows.filter(r => r.group === g && !r.submitted)]).filter(x => x[1].length); copy(by.length ? `Belum voting Kiln Elite Award 2026:\n${by.map(([g, l]) => `\n${g}\n${l.map(r => '- ' + r.name).join('\n')}`).join('\n')}` : 'Semua karyawan sudah voting.', 'Daftar disalin'); };
}
/* 5. Validasi */
async function validation(P, alive, data) {
  const d = data || await asAdmin('admin.validation'); if (!alive()) return; const bad = d.rows.filter(r => r.issues.length && r.status === 'SUBMITTED');
  P.innerHTML = `${head('Voting Validation', 'Setiap suara diperiksa ulang: jumlah pilihan, nama ganda, self-voting, dan kelayakan nominee. Isi pilihannya tidak ditampilkan demi kerahasiaan.')}<p class="note ${bad.length || d.orphans ? 'bad' : 'good'}">${bad.length ? `${bad.length} suara bermasalah.` : `${d.rows.filter(r => r.status === 'SUBMITTED').length} suara sah, tidak ada masalah.`}${d.orphans ? ` ${d.orphans} data detail tidak terhubung ke suara mana pun dan tidak ikut dihitung.` : ''}</p>${table(['Nama', 'Grup', 'Ballot', 'Waktu submit', 'Status', 'Pemeriksaan', ''], d.rows.map(r => [esc(r.name), esc(r.group), `<span class="code">${esc(r.ballot)}</span>`, esc(stamp(r.at)), r.status === 'SUBMITTED' ? '<span class="tag ok">Sah</span>' : '<span class="tag bad">Dibatalkan</span>', r.issues.length ? `<span class="err">${esc(r.issues.join('; '))}</span>` : esc(r.note || 'Lengkap'), r.status === 'SUBMITTED' ? `<button class="btn ghost sm" data-k="${r.key}">Batalkan suara</button>` : '']), 'Belum ada suara masuk.')}`;
  P.onclick = async e => { const b = e.target.closest('[data-k]'); if (!b) return; const r = d.rows.find(x => x.key === b.dataset.k), c = await confirmBox({ title: `Batalkan suara ${r.name}`, text: 'Suara tidak dihitung lagi dan vouchernya nonaktif. Datanya tetap tersimpan. Bila voting masih dibuka, karyawan ini bisa mengisi ulang.', ok: 'Batalkan suara', danger: true, reason: 'Contoh: PIN dipakai orang lain' }); if (c) busy(b, 'Membatalkan…', async () => { const x = await asAdmin('admin.ballotVoid', { key: r.key, reason: c.reason }); if (alive()) validation(P, alive, x); }); };
}
/* 6-8. Skor dan penghargaan */
const closedNote = v => `<p class="note">Skor tersedia setelah voting ditutup pada ${day(v.votingEnd)} pukul ${bothZones(v.votingEnd)}. Sebelum itu server tidak mengirim skor ke siapa pun, termasuk admin.</p>`;
const rank = l => table(['#No', 'Nama', 'Grup', '#Rank 1', '#Rank 2', '#Rank 3', '#Skor'], l.map((x, i) => [i + 1, esc(x.name) + (x.voted ? '' : ' <span class="tag wait">Belum voting</span>'), esc(x.group), x.r1, x.r2, x.r3, `<b>${num(x.score)}</b>`]), 'Belum ada suara.');
async function scoring(P, alive) {
  const v = await asAdmin('award.view'); if (!alive()) return;
  P.innerHTML = `${head('Category Scoring', `Skor = Rank 1 × ${state.event.points[0]} + Rank 2 × ${state.event.points[1]} + Rank 3 × ${state.event.points[2]}. Lima teratas per kategori.`)}${v.available ? `<p class="soft">Dihitung dari ${v.ballots} suara sah.</p>${v.categories.map(c => `<section class="stack"><h2>${c.no}. ${esc(c.name)}</h2>${rank(c.top)}</section>`).join('')}` : closedNote(v)}`;
}
async function grand(P, alive) {
  const v = await asAdmin('award.view'); if (!alive()) return;
  P.innerHTML = `${head('Grand Winner', 'Total poin dari seluruh 12 kategori. Tiga teratas menjadi Grand Winner setelah disetujui.')}${v.available ? rank(v.grand) : closedNote(v)}`;
}
const AST = { NOT_CALCULATED: ['Belum dihitung', ''], TIE_REVIEW: ['Nilai sama, perlu keputusan', 'bad'], PENDING_APPROVAL: ['Menunggu persetujuan', 'wait'], APPROVED: ['Disetujui', 'ok'], REJECTED: ['Ditolak, pilih pengganti', 'bad'], REVISED: ['Dibuka kembali, hitung ulang', 'wait'] };
async function approval(P, alive, data) {
  const v = data || await asAdmin('award.view'); if (!alive()) return; if (!v.available) { P.innerHTML = head('Award Approval') + closedNote(v); return; }
  const pend = v.awards.filter(a => a.status === 'PENDING_APPROVAL').length, any = v.awards.some(a => a.status === 'APPROVED'), sup = can('approve');
  P.innerHTML = `${head('Award Approval', 'Hitung hasil, putuskan nilai yang sama, lalu setujui. Undian doorprize baru terbuka setelah 15 penghargaan disetujui.')}
  <div class="row">${can('award') && !any ? '<button class="btn" id="calc">Hitung pemenang</button>' : ''}${sup && pend ? `<button class="btn" id="all">Setujui semua (${pend})</button>` : ''}${v.allApproved ? '<button class="btn" id="show">Mulai pengumuman</button>' : ''}${sup && v.allApproved ? `<button class="btn ghost" id="pub" ${v.canPublish ? '' : 'disabled'}>${v.published ? 'Sembunyikan juara dari voter' : 'Tampilkan juara ke voter'}</button>` : ''}${sup && any ? '<button class="btn ghost" id="reo">Buka kembali hasil</button>' : ''}</div>
  ${v.allApproved ? `<p class="note ${v.published ? 'good' : ''}">${v.published ? 'Voter yang login sekarang bisa melihat daftar juara.' : v.canPublish ? 'Voter belum bisa melihat juara. Tampilkan setelah pengumuman langsung selesai.' : `Daftar juara bisa ditampilkan ke voter mulai ${day(state.event.timeline.announcement)}.`}</p>` : ''}
  <ol class="aw">${v.awards.map(a => `<li><div><h3>${a.type === 'CATEGORY' ? `${a.no}. ${esc(a.category)}` : `Grand Winner ${a.rank}`}</h3>${tag(AST, a.status)}</div><div>${a.name ? `<b>${esc(a.name)}</b><br><span class="soft small">Skor ${a.score}${a.r1 === '' ? '' : `, Rank 1/2/3: ${a.r1}/${a.r2}/${a.r3}`}</span>` : '<span class="soft">Belum ada pemenang</span>'}</div><div class="row">${a.candidates.length && can('award') ? `<button class="btn sm" data-res="${a.id}">Pilih pemenang</button>` : ''}${a.status === 'PENDING_APPROVAL' && sup ? `<button class="btn sm" data-ok="${a.id}">Setujui</button><button class="btn ghost sm" data-no="${a.id}">Tolak</button>` : ''}</div>${a.note || a.approvedBy ? `<p class="x soft small">${esc(a.note)}${a.note && a.approvedBy ? '. ' : ''}${a.approvedBy ? `Disetujui ${esc(a.approvedBy)}, ${esc(stamp(a.approvedAt))}.` : ''}</p>` : ''}</li>`).join('')}</ol>`;
  const run = (b, t, action, p = {}) => busy(b, t, async () => { const x = await asAdmin(action, p); if (alive()) approval(P, alive, x); }), A = id => v.awards.find(a => a.id === id), nm = a => (a.type === 'CATEGORY' ? a.category : `Grand Winner ${a.rank}`);
  if ($('#calc')) $('#calc').onclick = e => run(e.currentTarget, 'Menghitung…', 'award.calculate'); if ($('#show')) $('#show').onclick = () => announce(v);
  if ($('#pub')) $('#pub').onclick = async e => { const b = e.currentTarget; if (await confirmBox(v.published ? { title: 'Sembunyikan daftar juara', text: 'Voter tidak bisa membuka daftar juara sampai ditampilkan lagi.', ok: 'Sembunyikan' } : { title: 'Tampilkan juara ke voter', text: 'Semua voter yang login akan melihat 12 pemenang kategori, 3 Grand Winner, dan pemenang doorprize yang sudah dikonfirmasi. Sebaiknya lakukan setelah pengumuman langsung selesai.', ok: 'Tampilkan ke voter' })) run(b, 'Menyimpan…', 'award.publish', { open: !v.published }); };
  if ($('#all')) $('#all').onclick = async e => { const b = e.currentTarget; if (await confirmBox({ title: `Setujui ${pend} penghargaan`, text: 'Nama Anda tercatat sebagai pejabat yang menyetujui.', ok: 'Setujui semua' })) run(b, 'Menyimpan…', 'award.approve', { awardId: 'ALL' }); };
  if ($('#reo')) $('#reo').onclick = async e => { const b = e.currentTarget, c = await confirmBox({ title: 'Buka kembali semua hasil', text: 'Persetujuan dicabut dan hasil harus dihitung ulang. Tidak bisa dilakukan setelah undian dimulai.', ok: 'Buka kembali', danger: true, reason: 'Contoh: ditemukan suara yang tidak sah' }); if (c) run(b, 'Membuka…', 'award.reopen', { reason: c.reason }); };
  P.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; const { res, ok, no } = b.dataset;
    if (ok) run(b, 'Menyimpan…', 'award.approve', { awardId: ok });
    if (no) { const a = A(no), c = await confirmBox({ title: `Tolak ${a.name}`, text: `Untuk ${esc(nm(a))}. Anda bisa memilih pengganti dari peringkat berikutnya.`, ok: 'Tolak hasil', danger: true, reason: 'Contoh: sedang dalam pemeriksaan pelanggaran serius' }); if (c) run(b, 'Menyimpan…', 'award.reject', { awardId: no, reason: c.reason }); }
    if (res) { const a = A(res), c = await confirmBox({ title: nm(a), text: a.status === 'TIE_REVIEW' ? 'Kandidat berikut memiliki skor yang sama. Pilih berdasarkan verifikasi panitia.' : 'Pilih pengganti dari peringkat berikutnya.', ok: 'Tetapkan pemenang', reason: 'Contoh: catatan kinerja dan konsistensi perilaku sepanjang 2026', extra: `<label class="field"><span>Kandidat</span><select name="k" class="search">${a.candidates.map(x => `<option value="${x.key}">${esc(x.name)} (skor ${x.score}, Rank 1: ${x.r1}×, Rank 2: ${x.r2}×)</option>`).join('')}</select></label>` }); if (c) run(b, 'Menyimpan…', 'award.resolve', { awardId: res, key: c.form.k, reason: c.reason }); }
  };
}
/* 9. Voucher */
const WHY = { NOT_ACTIVE: 'Tidak aktif', NOT_NON_STAFF: 'Bukan Non-Staff', CONTROL_ROOM_OPERATOR: 'Control Room Operator', SUPERINTENDENT: 'Superintendent', SUPERVISOR: 'SPV', MANAGER: 'Manager', NOT_OPERATOR: 'Bukan Operator', FLAGGED_NOT_ELIGIBLE: 'Ditandai tidak berhak di EMPLOYEE_MASTER', NO_VALID_VOTE: 'Belum ada voting sah', CATEGORY_WINNER: 'Pemenang kategori', GRAND_WINNER: 'Grand Winner', PREVIOUS_DOORPRIZE_WINNER: 'Sudah menang doorprize', REMOVED_AFTER_VOID: 'Dikeluarkan setelah undian dibatalkan' };
async function vouchers(P, alive) {
  const d = await asAdmin('voucher.list'); if (!alive()) return;
  P.innerHTML = `${head('Voucher Management', `${d.rows.length} voucher, ${d.rows.filter(r => r.active).length} aktif, ${d.eligible} memenuhi syarat${d.final ? '' : ' sementara. Angka ini final setelah semua penghargaan disetujui'}.`)}<p class="note warn">Halaman ini memuat pasangan voucher dan nama. Jangan ditampilkan saat screen sharing.</p><div class="tools"><input class="search" type="search" placeholder="Cari nama atau kode" aria-label="Cari"><select aria-label="Kelayakan"><option value="">Semua</option><option value="1">Memenuhi syarat</option><option value="0">Dikecualikan</option></select></div><div id="t"></div>`;
  const draw = () => { const w = $('.search', P).value.toLowerCase(), f = $('select', P).value; $('#t').innerHTML = table(['Voucher', 'Nama', 'Grup', 'Peran', 'Voucher aktif', 'Doorprize', 'Alasan pengecualian'], d.rows.filter(r => `${r.name} ${r.code}`.toLowerCase().includes(w) && (f === '' || r.eligible === (f === '1'))).map(r => [`<span class="code">${esc(r.code)}</span>`, esc(r.name), esc(r.group), esc(r.role), r.active ? '<span class="tag ok">Aktif</span>' : '<span class="tag">Belum aktif</span>', r.eligible ? '<span class="tag ok">Memenuhi syarat</span>' : '<span class="tag">Dikecualikan</span>', r.why.map(x => esc(WHY[x] || x)).join(', ')])); };
  draw(); $$('.tools input,.tools select', P).forEach(i => { i.oninput = draw; });
}
/* 11. Live */
async function liveAdmin(P, alive) {
  const l = await call('live.state'); if (!alive()) return; const url = `${location.origin}${location.pathname}#/live`;
  P.innerHTML = `${head('Live Display', 'Halaman publik tanpa login. Hanya menampilkan nomor voucher, hasil undian, dan nama pemenang yang sudah dikonfirmasi.')}<div class="row"><a class="btn" href="#/live" target="_blank" rel="noopener">Buka Live Display</a><button class="btn ghost" id="cp">Salin link</button></div><div class="note">Untuk siaran di grup WhatsApp: buka Live Display di laptop, tekan F11, lalu bagikan layar lewat panggilan video grup. Kendalikan roda dari Roulette Control di tab atau perangkat lain.</div><form class="stack" style="max-width:560px"><label class="field"><span>Teks ucapan setelah pemenang dikonfirmasi</span><input name="x" maxlength="200" value="${esc(l.announcement)}"></label><div><button class="btn">Simpan teks</button></div></form>`;
  $('#cp').onclick = () => copy(url, 'Link Live Display disalin'); const f = $('form', P); f.onsubmit = e => { e.preventDefault(); busy($('button', f), 'Menyimpan…', async () => { await asAdmin('live.setText', { text: f.x.value }); toast('Teks disimpan'); }); };
}
/* 12. Audit */
async function audit(P, alive) {
  const d = await asAdmin('audit.list', { limit: 300 }); if (!alive()) return;
  P.innerHTML = `${head('Audit Log', `${num(d.total)} catatan. Yang tampil 300 terbaru; selengkapnya ada di sheet ADMIN_AUDIT.`)}<div class="tools"><input class="search" type="search" placeholder="Cari admin, tindakan, atau alasan" aria-label="Cari"></div><div id="t"></div>`;
  const draw = () => { const w = $('.search', P).value.toLowerCase(); $('#t').innerHTML = table(['Waktu', 'Admin', 'Tindakan', 'Objek', 'Sebelum', 'Sesudah', 'Alasan', 'Penyetuju kedua', 'Hasil'], d.rows.filter(r => JSON.stringify(r).toLowerCase().includes(w)).map(r => [esc(stamp(r.at)), esc(r.admin), `<span class="code">${esc(r.action)}</span>`, `<span class="code">${esc(String(r.target).slice(0, 60))}</span>`, ...[r.old, r.now].map(x => `<span style="display:block;max-width:26ch;overflow-wrap:anywhere;font-size:.85rem">${esc(x.slice(0, 160))}</span>`), esc(r.reason), esc(r.approvedBy), esc(r.result)])); }; draw(); $('.search', P).oninput = draw;
}
/* 13. Ekspor */
async function exportPane(P) {
  P.innerHTML = `${head('Excel Export', 'Rekap partisipasi, skor, pemenang, dan doorprize dalam satu file Excel. PIN, NIK, dan pilihan individu tidak ikut diekspor.')}<div><button class="btn big" id="x">Unduh rekap Excel</button></div><p class="soft">Lembar skor dan pemenang baru muncul setelah voting ditutup. Untuk cadangan lengkap database, jalankan backupSekarang di Apps Script.</p>`;
  $('#x').onclick = e => busy(e.currentTarget, 'Menyiapkan file…', async () => { const r = await asAdmin('export.data'); download(workbook(r.sheets), r.filename); toast('Rekap diunduh'); });
}
