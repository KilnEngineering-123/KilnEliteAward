/* Roda undian: penampang kiln dengan satu bata per voucher.
   Semua bata digambar dengan warna, ukuran, dan huruf yang SAMA. Kode ini tidak menerima data kelayakan,
   dan tidak memilih pemenang: target selalu datang dari server. */
import { serverNow } from './api.js';
import { $, sfx } from './ui.js';

const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

export class Wheel {
  constructor(el, codes) {
    this.el = el; this.codes = codes; this.seg = 360 / codes.length; this.angle = 0; this.idle = false; this.job = null;
    el.innerHTML = '<canvas aria-hidden="true"></canvas><div class="core"><div class="n"></div><div class="t"></div></div><div class="lance" aria-hidden="true"><svg viewBox="0 0 100 50" preserveAspectRatio="none"><path d="M4 25L52 3H100V47H52Z" fill="#e0303c" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg></div>';
    this.cv = $('canvas', el); this.n = $('.n', el); this.t = $('.t', el);
    this.draw(); if (document.fonts) document.fonts.load('800 20px Archivo').then(() => this.draw());
    this.last = performance.now(); const loop = t => { if (!this.el.isConnected && this.dead) return; this.frame(t); this.raf = requestAnimationFrame(loop); }; this.raf = requestAnimationFrame(loop);
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); clearTimeout(this.bg); if (this.job) this.job.res(false); this.job = null; }
  draw() {
    const S = 1800, R = S / 2, c = this.cv, x = c.getContext('2d'), n = this.codes.length, a = Math.PI * 2 / n; c.width = c.height = S; x.translate(R, R);
    const ringFill = (r1, r2, f) => { x.beginPath(); x.arc(0, 0, r2, 0, Math.PI * 2); x.closePath(); x.moveTo(r1, 0); x.arc(0, 0, r1, 0, Math.PI * 2, true); x.closePath(); x.fillStyle = f; x.fill('evenodd'); };
    ringFill(R * .955, R * .995, '#8ea6ba'); ringFill(R * .965, R * .985, '#c9d6e1'); // cangkang baja
    ringFill(R * .5, R * .955, '#f3e6da');                                          // mortar
    x.textAlign = 'center'; x.textBaseline = 'middle'; const fs = Math.min(38, R * .7 * a * .72); x.font = `800 ${fs}px Archivo, "Segoe UI", Arial, sans-serif`;
    this.codes.forEach((code, i) => { // bata ke-i, semua identik
      const m = 3.2, r1 = R * .512, r2 = R * .945, g1 = m / r1, g2 = m / r2;
      x.save(); x.rotate((i + .5) * a); x.beginPath(); x.arc(0, 0, r2, -a / 2 + g2, a / 2 - g2); x.arc(0, 0, r1, a / 2 - g1, -a / 2 + g1, true); x.closePath(); x.fillStyle = '#b9552c'; x.fill();
      x.fillStyle = '#fff'; x.fillText(code, R * .745, 1); x.restore();
    });
    ringFill(R * .475, R * .5, '#7d2f14');
  }
  under(angle = this.angle) { const p = ((-angle % 360) + 360) % 360; return this.codes[Math.floor(p / this.seg) % this.codes.length]; }
  text(n, t = '', cd = false) { this.n.textContent = n; this.n.classList.toggle('cd', cd); this.t.textContent = t; }
  /** Sudut akhir tepat di bata target, dengan sedikit geseran yang sama di semua layar (dari ID undian). */
  final(code, id, from) { const i = this.codes.indexOf(code); if (i < 0) return null; const off = (hash(id) - .5) * .6; let f = -((i + .5 + off) * this.seg); const turns = reduced() ? 0 : 7; while (f > from - turns * 360) f -= 360; return f; }
  show(code, id) { this.stop(); this.angle = this.final(code, id, 0) ?? this.angle; this.put(); this.text(code); }
  stop() { this.idle = false; if (this.job) { this.job.res(false); this.job = null; } }
  setIdle(v) { this.idle = v && !reduced(); if (v) this.text('', ''); }
  /** Memutar menuju voucher dari server. Bila terlambat bergabung, langsung menyusul di posisi yang sama. */
  spin({ id, voucher, at, ms }) {
    if (this.job && this.job.id === id) return this.job.p;
    this.stop(); const from = this.angle % 360, to = this.final(voucher, id, from); if (to === null) return Promise.resolve(false);
    let res; const p = new Promise(r => { res = r; }); this.job = { id, voucher, at, ms, from, to, res, p, tick: '', cd: 0 };
    this.bg = setTimeout(() => this.frame(performance.now()), Math.max(0, at + ms - serverNow()) + 60); // tab di latar belakang tetap selesai
    return p;
  }
  frame(now) {
    const dt = Math.min(100, now - this.last); this.last = now; const j = this.job;
    if (j) {
      const t = serverNow() - j.at;
      if (t < 0) { const s = Math.ceil(-t / 1000); if (s !== j.cd) { j.cd = s; this.text(s, '', true); if (s <= 3) sfx.beep(); } return; }
      const k = Math.min(1, t / j.ms), e = 1 - Math.pow(1 - k, 3.6); this.angle = j.from + (j.to - j.from) * e; const u = this.under();
      if (u !== j.tick) { j.tick = u; if (now - (j.st || 0) > 45) { j.st = now; sfx.tick(); } } this.text(k < 1 ? u : j.voucher); this.put();
      if (k === 1) { this.job = null; this.angle = this.final(j.voucher, j.id, 0); this.put(); j.res(true); }
    } else if (this.idle) { this.angle -= dt * .004; this.put(); }
  }
  put() { this.cv.style.transform = `rotate(${this.angle}deg)`; }
}
