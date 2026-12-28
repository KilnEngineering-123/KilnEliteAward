import { call, voterSession, adminSession, draftStore } from './api.js';
import { $, app, esc, setTheme, toast } from './ui.js';
import { route, start, go, path } from './router.js';
import { welcomePage, receiptPage } from './voter.js';
import { votePage } from './voting.js';
import { adminPage } from './admin.js';
import { livePage } from './live.js';
import { winnersPage } from './winners.js';

export const state = { event: null };

let theme; try { theme = localStorage.getItem('kea_theme'); } catch { /* tab privat */ }
setTheme(theme || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light'));
addEventListener('click', e => { if (e.target.closest('[data-theme-btn]')) setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); });
addEventListener('kea:expired', e => {
  toast(e.detail, true);
  if (path().startsWith('/admin')) { adminSession.set(''); go('/admin'); } else { voterSession.set(''); go('/welcome'); }
});

async function boot() {
  // Situs ini tidak boleh dibingkai situs lain (perlindungan clickjacking).
  if (window.top !== window.self) { app().innerHTML = '<p class="boot">Buka situs ini langsung di browser.</p>'; return; }
  try {
    state.event = await call('app.init');
    $('#simbar').hidden = !state.event.simulation;
  } catch (e) {
    app().innerHTML = `<main id="main" class="boot"><h2>Belum bisa terhubung</h2><p style="margin:12px 0 20px">${esc(e.message)}</p><button class="btn" id="again">Coba lagi</button></main>`;
    $('#again').onclick = () => { app().innerHTML = '<main id="main"><p class="boot">Menghubungkan…</p></main>'; boot(); };
    return;
  }
  route('/welcome', welcomePage); route('/vote', votePage); route('/receipt', receiptPage);
  route('/admin', adminPage); route('/admin/*', adminPage); route('/live', livePage); route('/winners', winnersPage);
  start();
}
export function voterLogout() { const s = voterSession.get(); voterSession.set(''); draftStore.set(''); if (s) call('auth.logout', {}, s).catch(() => {}); go('/welcome'); }
boot();
