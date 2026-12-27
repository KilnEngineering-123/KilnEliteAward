/* Voting Arena: 12 kategori, 3 peringkat, tinjau, kirim. */
import { asVoter, voterSession, draftStore } from './api.js';
import { $, $$, app, esc, busy, topbar, ring, modal, confirmBox } from './ui.js';
import { choices, phaseNow } from './voter.js';
import { go } from './router.js';

/* Padanan Indonesia untuk judul kategori. Nama resmi dan indikator tetap dari CATEGORY_MASTER. */
const ID = { 1: 'Keselamatan & Kepatuhan K3', 2: 'Disiplin & Kehadiran', 3: 'Kepatuhan SOP & Instruksi Kerja', 4: 'Kinerja Operasional', 5: 'Kualitas Kerja & Kerapian', 6: 'Kerja Sama Tim & Komunikasi', 7: 'Inisiatif & Pemecahan Masalah', 8: 'Rasa Memiliki & Tanggung Jawab', 9: 'Perbaikan Berkelanjutan & Inovasi', 10: 'Kompetensi & Kemauan Belajar', 11: 'Integritas & Sikap Profesional', 12: 'Pengaruh Positif & Teladan' };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export async function votePage(_, alive) {
  if (!voterSession.get() || phaseNow() !== 'VOTING') return go('/welcome');
  app().innerHTML = `${topbar()}<main id="main" class="vote"><p class="boot">Menyiapkan 12 kategori…</p></main>`;
  let F; try { const me = await asVoter('voter.me'); if (me.voter.submitted) return go('/receipt'); F = await asVoter('voter.form'); }
  catch (e) { if (!alive()) return; if (e.code === 'SESSION_EXPIRED') return dispatchEvent(new CustomEvent('kea:expired', { detail: e.message })); $('#main').innerHTML = `<p class="note bad">${esc(e.message)}</p>`; return; }
  if (!alive()) return;
  const cats = F.categories, byId = new Map(F.nominees.map(n => [n.id, n])), order = shuffle(F.nominees); // urutan acak supaya nama teratas tidak diuntungkan
  let picks = cats.map(() => ['', '', '']), step = 0, back = false;
  try { const d = JSON.parse(draftStore.get()); if (d.picks.length === cats.length) { picks = d.picks.map(r => [0, 1, 2].map(i => (byId.has(r[i]) ? r[i] : ''))); step = Math.min(d.step, cats.length); } } catch { /* belum ada draf */ }
  const full = i => picks[i].every(Boolean), done = () => cats.filter((_, i) => full(i)).length, save = () => draftStore.set(JSON.stringify({ picks, step }));

  app().innerHTML = `${topbar()}<main id="main" class="vote"></main><div class="dock"><div><button class="btn ghost" id="prev">Previous</button><button class="btn" id="next"></button></div></div>`;
  const M = $('#main'), next = $('#next'), prev = $('#prev');

  function draw(focus) {
    save();
    if (step === cats.length) return review();
    const c = cats[step];
    M.innerHTML = `<div class="vhead"><div class="ringbox" role="img" aria-label="${done()} dari ${cats.length} kategori terisi">${ring(cats.length, i => (i === step ? 'cur' : full(i) ? 'on' : ''), { shell: false, inner: 60, outer: 96, gap: 3 })}<div><b>${done()}/${cats.length}</b><small>terisi</small></div></div>
      <div><p class="soft">Kategori ${step + 1} dari ${cats.length}</p><h2 tabindex="-1">${esc(c.name)}</h2><p>${esc(ID[c.no] || '')}</p></div></div>
      <div class="guide"><h3>Pilih rekan yang…</h3><p>${esc(c.indicator)}</p></div>
      <div class="ranks">${[0, 1, 2].map(i => { const n = byId.get(picks[step][i]); return `<button class="slot ${n ? 'set' : ''}" data-r="${i}"><span class="r">${i + 1}<small>${c.points[i]} poin</small></span><span>${n ? `<b>${esc(n.name)}</b><span class="soft small">${esc(n.position)}, ${esc(n.group)}</span>` : `<b>Pilih Rank ${i + 1}</b><span class="soft small">${['Paling Anda unggulkan', 'Pilihan kedua', 'Pilihan ketiga'][i]}</span>`}</span><span class="go">${n ? 'Ganti' : 'Pilih'}</span></button>`; }).join('')}</div>`;
    $$('.slot', M).forEach(b => { b.onclick = () => pick(+b.dataset.r); });
    prev.disabled = step === 0; next.disabled = !full(step); next.textContent = back ? 'Kembali ke tinjauan' : step === cats.length - 1 ? 'Tinjau pilihan' : 'Next';
    if (focus) { scrollTo(0, 0); $('h2', M).focus({ preventScroll: true }); }
  }
  function pick(r) {
    const d = modal({ title: `Rank ${r + 1}: ${cats[step].name}`, cls: 'sheet', body: `<div style="padding:12px 18px"><input class="search" type="search" placeholder="Ketik nama atau shift" aria-label="Cari nama" autocomplete="off"></div><div class="pick" role="listbox"></div>` }), q = $('.search', d), L = $('.pick', d); let act = -1;
    const list = () => {
      // Kata boleh acak di nama; jabatan dan shift dicocokkan sebagai frasa utuh ("shift 3" bukan "OPERATOR KILN 3").
      const f = q.value.trim().toLowerCase().replace(/\s+/g, ' '), w = f.split(' '), hit = order.filter(n => { const nm = n.name.toLowerCase(); return w.every(x => nm.includes(x)) || n.position.toLowerCase().includes(f) || n.group.toLowerCase().includes(f); });
      L.innerHTML = hit.map(n => { const k = picks[step].indexOf(n.id); return `<button role="option" data-id="${n.id}" ${k >= 0 && k !== r ? 'disabled' : ''} aria-selected="${k === r}"><b>${esc(n.name)}</b><span class="soft small">${esc(n.position)}, ${esc(n.group)}${k >= 0 ? ` (Rank ${k + 1})` : ''}</span></button>`; }).join('') || '<p class="soft" style="padding:16px 10px">Nama tidak ditemukan. Coba sebagian namanya saja.</p>'; act = -1;
    };
    const choose = id => { picks[step][r] = id; d.close(); draw(); const nx = picks[step].findIndex(x => !x); ($(`.slot[data-r="${nx < 0 ? r : nx}"]`, M) || next).focus(); };
    q.oninput = list; list(); L.onclick = e => { const b = e.target.closest('button[data-id]'); if (b && !b.disabled) choose(b.dataset.id); };
    q.onkeydown = e => { const o = $$('button:not(:disabled)', L); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = Math.max(0, Math.min(o.length - 1, act + (e.key === 'ArrowDown' ? 1 : -1))); o.forEach((b, i) => b.classList.toggle('act', i === act)); o[act] && o[act].scrollIntoView({ block: 'nearest' }); } if (e.key === 'Enter') { e.preventDefault(); const b = o[Math.max(0, act)]; if (b && (act >= 0 || o.length === 1)) choose(b.dataset.id); } };
    if (matchMedia('(hover:hover)').matches) q.focus();
  }
  function review() {
    back = true;
    M.innerHTML = `<h2 tabindex="-1">Periksa sebelum mengirim</h2><p class="soft" style="margin:8px 0 14px">${cats.length} kategori, ${cats.length * 3} pilihan. Setelah dikirim, tidak bisa diubah lagi.</p>${choices(cats.map((c, i) => ({ no: c.no, name: c.name, names: picks[i].map(id => (byId.get(id) || { name: 'Belum dipilih' }).name) })), true)}`;
    $$('[data-edit]', M).forEach(b => { b.onclick = () => { step = +b.dataset.edit; draw(true); }; });
    prev.disabled = false; next.disabled = done() < cats.length; next.textContent = 'Confirm'; scrollTo(0, 0); $('h2', M).focus({ preventScroll: true });
  }
  prev.onclick = () => { if (step > 0) { step--; back = false; draw(true); } };
  next.onclick = async () => {
    if (step < cats.length) { step = back ? cats.length : step + 1; return draw(true); }
    const c = await confirmBox({ title: 'Kirim voting Anda?', text: 'Setelah dikirim, pilihan dikunci dan voucher Anda langsung aktif.', ok: 'Kirim voting' }); if (!c) return;
    busy(next, 'Mengirim…', async () => {
      try { await asVoter('voter.submit', { picks: cats.map((x, i) => ({ no: x.no, ranks: picks[i] })) }); }
      catch (e) { if (['NETWORK', 'TIMEOUT', 'TRANSPORT'].includes(e.code)) e.message = 'Koneksi terputus saat mengirim. Tekan Confirm sekali lagi, suara tidak akan tercatat dua kali.'; throw e; }
      draftStore.set(''); if (alive()) go('/receipt');
    });
  };
  draw(true);
}
