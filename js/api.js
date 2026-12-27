/* Komunikasi ke Apps Script.
   Jalur utama : iframe tersembunyi (Bridge.html) + postMessage + google.script.run.
   Jalur cadangan: POST biasa yang bisa dibaca hasilnya (bukan no-cors), dipakai bila browser memblokir iframe.
   Kedua jalur melewati pintu, daftar action, dan pemeriksaan hak akses yang sama di server. */
import { API_URL } from './config.js';

const BRIDGE_WAIT = 10000, CALL_TIMEOUT = 45000;
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const okOrigin = o => /^https:\/\/[a-z0-9-]+\.googleusercontent\.com$/.test(o) || (LOCAL && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o));
const hex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
const nonce = hex(16), waiting = new Map();
let bridge = null, bridgeDead = false, offset = 0, ready;

export class ApiError extends Error { constructor(code, message) { super(message); this.code = code; } }
export const configured = () => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(API_URL) || (LOCAL && /^http:\/\/localhost:\d+\/exec$/.test(API_URL));
/** Jam server, dipakai untuk hitung mundur dan sinkronisasi roda. */
export const serverNow = () => Date.now() + offset;
export const transport = () => (bridge ? 'bridge' : 'post');

function openBridge() {
  return ready = ready || new Promise(res => {
    const t = setTimeout(() => { bridgeDead = true; res(false); }, BRIDGE_WAIT);
    addEventListener('message', ev => {
      const m = ev.data;
      if (!m || m.nonce !== nonce || !okOrigin(ev.origin)) return;
      if (m.kea === 'ready' && !bridge) { bridge = { win: ev.source, origin: ev.origin }; bridgeDead = false; clearTimeout(t); res(true); }
      else if (m.kea === 'response' && bridge && ev.source === bridge.win && typeof m.body === 'string') {
        let r; try { r = JSON.parse(m.body); } catch { return; }
        const w = waiting.get(r.id); if (w) { waiting.delete(r.id); w(r); }
      }
    });
    const f = document.createElement('iframe');
    f.src = `${API_URL}?page=bridge&nonce=${nonce}`; f.hidden = true; f.title = 'Koneksi server'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
    document.body.append(f);
  });
}
function viaBridge(id, body) {
  return new Promise((res, rej) => {
    const t = setTimeout(() => { waiting.delete(id); rej(new ApiError('TIMEOUT', 'Server terlalu lama merespons.')); }, CALL_TIMEOUT);
    waiting.set(id, r => { clearTimeout(t); res(r); });
    bridge.win.postMessage({ kea: 'request', nonce, body }, bridge.origin);
  });
}
async function viaPost(body) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), CALL_TIMEOUT);
  try {
    const r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, redirect: 'follow', credentials: 'omit', signal: c.signal });
    return await r.json();
  } catch { throw new ApiError('NETWORK', 'Tidak bisa terhubung ke server. Periksa koneksi internet, lalu coba lagi.'); }
  finally { clearTimeout(t); }
}
const PUBLIC_READ = /^(app\.init|live\.)/;

export async function call(action, payload = {}, session = '') {
  if (!configured()) throw new ApiError('NOT_CONFIGURED', 'Situs belum dihubungkan ke server. Isi API_URL di js/config.js.');
  const id = 'r' + hex(12), body = JSON.stringify({ id, action, payload, session }), sent = Date.now();
  const up = openBridge();
  // Data publik tidak menunggu bridge supaya halaman cepat tampil.
  if (!bridge && !bridgeDead && !PUBLIC_READ.test(action)) await up;
  let r;
  if (bridge) {
    try { r = await viaBridge(id, body); if (r.error && r.error.code === 'TRANSPORT') r = null; } catch { r = null; }
    if (!r) bridge = null, bridgeDead = true; // sisa sesi memakai jalur cadangan
  }
  if (!r) r = await viaPost(body);
  if (r.now) offset = r.now - (sent + Date.now()) / 2;
  if (!r.ok) throw new ApiError(r.error.code, r.error.message);
  return r.data;
}

/* Sesi hanya hidup selama tab terbuka. */
const store = k => ({
  get() { try { return sessionStorage.getItem(k) || ''; } catch { return this.v || ''; } },
  set(v) { this.v = v; try { v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k); } catch { /* tab privat */ } }
});
export const voterSession = store('kea_voter'), adminSession = store('kea_admin'), draftStore = store('kea_draft');
export const asVoter = (a, p) => call(a, p, voterSession.get());
export const asAdmin = (a, p) => call(a, p, adminSession.get());
