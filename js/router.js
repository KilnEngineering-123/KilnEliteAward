/* Router hash sederhana. Setiap halaman boleh mengembalikan fungsi pembersih. */
const routes = []; let clean = null, seq = 0;
export const route = (path, fn) => routes.push([path, fn]);
export const go = p => { if (location.hash === '#' + p) render(); else location.hash = p; };
export const path = () => (location.hash.slice(1) || '/welcome').split('?')[0].replace(/\/+$/, '') || '/welcome';
export async function render() {
  const p = path(), my = ++seq, hit = routes.find(([r]) => r === p) || routes.find(([r]) => r.endsWith('/*') && p.startsWith(r.slice(0, -1)));
  if (clean) { try { clean(); } catch { /* abaikan */ } clean = null; }
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  if (!hit) return go('/welcome');
  scrollTo(0, 0);
  const c = await hit[1](p, () => my === seq);
  if (my === seq) clean = typeof c === 'function' ? c : null; else if (typeof c === 'function') c();
}
export function start() { addEventListener('hashchange', render); return render(); }
