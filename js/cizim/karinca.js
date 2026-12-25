// Karınca, yukarıdan bakış. Görüntü kodla çizilmez: mujtaba-io'nun animasyonlu "Ant" modelinden (OpenGameArt,
// CC0) yukarıdan basılmış 9 yürüme karesi (assets/canli/karinca.png, araclar/karinca-bas.py).
// Hareket sinekle aynı olaylarla gelir (gel, yuru, kac, git); karınca hiç uçmaz, hepsini yürüyerek yapar.
// Bacaklar aldığı yola göre adım atar (yerinde sayıp kaymaz); dururken bacaklar durur.

import { SinekGorunumu } from './sinek.js';

let resim = null;
let golge = null;
let bilgi = null;
let yukleniyor = false;

function yukle() {
  if (resim || yukleniyor || typeof Image === 'undefined') return;
  yukleniyor = true;
  fetch('assets/canli/karinca.json')
    .then((r) => r.json())
    .then((j) => {
      bilgi = j;
      const im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas');
        c.width = im.width;
        c.height = im.height;
        const g = c.getContext('2d');
        g.drawImage(im, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#000';
        g.fillRect(0, 0, c.width, c.height);
        golge = c;
        resim = im;
      };
      im.src = 'assets/canli/karinca.png';
    })
    .catch(() => {
      yukleniyor = false;
    });
}

export function karincaHazir() {
  yukle();
  return !!(resim && golge && bilgi);
}

export class KarincaGorunumu extends SinekGorunumu {
  constructor() {
    super();
    this.yol = 0; // toplam yürünen yol (dünya birimi), adım karesi buna göre
    this.sonYer = null;
    yukle();
  }

  // her hareket düz bir yürüyüş; başta ve sonda kısa hızlanma/yavaşlama
  durum(simdi) {
    const a = this.ad;
    if (!a) return null;
    const gecen = simdi - this.bas;
    const t = a.sure > 0 ? Math.min(1, gecen / a.sure) : 1;
    const dx = a.x - a.x0;
    const dy = a.y - a.y0;
    if (t < 1) {
      const r = 0.12;
      const e = t < r ? (t * t) / (2 * r * (1 - r)) : t > 1 - r ? 1 - ((1 - t) * (1 - t)) / (2 * r * (1 - r)) : (t - r / 2) / (1 - r);
      return { x: a.x0 + dx * e, y: a.y0 + dy * e, h: 0, yon: this.yon, is: 'yuru', t: gecen };
    }
    if (a.h === 'git') return null;
    return { x: a.x, y: a.y, h: 0, yon: this.yon, is: 'dur', t: gecen - a.sure };
  }

  // kam: dünya -> ekran; L: karenin boyu (px)
  ciz(ctx, kam, L, simdi) {
    if (!karincaHazir()) return;
    const d = this.durum(simdi);
    if (!d) return;
    if (this.sonYer) this.yol += Math.hypot(d.x - this.sonYer.x, d.y - this.sonYer.y) * kam.k;
    this.sonYer = { x: d.x, y: d.y };
    const x = d.x * kam.k + kam.ox;
    const y = d.y * kam.k + kam.oy;
    const W = bilgi.kareGen;
    const H = bilgi.kareYuk;
    const s = L / H;
    // bir adım döngüsü (9 kare) karenin boyunun yarısı kadar yolda
    const n = bilgi.yuru.length;
    const k = bilgi.yuru[Math.floor((this.yol / (0.5 * L)) * n) % n];
    const a = d.yon - Math.PI / 2; // resimde baş aşağı (+y)
    const ciz = (kaynak, ox, oy) => {
      ctx.save();
      ctx.translate(x + ox, y + oy);
      ctx.rotate(a);
      ctx.scale(s, s);
      ctx.drawImage(kaynak, k * W, 0, W, H, -W / 2, -H * bilgi.govdeY, W, H);
      ctx.restore();
    };
    ctx.save();
    ctx.globalAlpha = 0.25;
    ciz(golge, L * 0.035, L * 0.045);
    ctx.restore();
    ciz(resim, 0, 0);
  }
}
