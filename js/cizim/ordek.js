// Lastik ördek. Görüntü kodla çizilmez: Isa Lousberg'in "Tiny Treats - Bubbly Bathroom" setindeki "ducky"
// modelinden (OpenGameArt, CC0) basılmış 4 kare (assets/canli/ordek.png, araclar/ordek-bas.py): duruş ve
// üç sıkılma karesi (model Blender'da yukarıdan basılmış). Masaya eğik bakıştan görünür.
// Olaylar: 'dus' (yukarıdan masaya düşer, yere değince bir kez hafifçe sıkışır), 'sik' (biri bastı: sıkılır,
// bırakılır), 'git' (yavaşça kaybolur).

import { AYARLAR } from '../ayarlar.js';

let resim = null;
let golge = null;
let bilgi = null;
let yukleniyor = false;

function yukle() {
  if (resim || yukleniyor || typeof Image === 'undefined') return;
  yukleniyor = true;
  fetch('assets/canli/ordek.json')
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
      im.src = 'assets/canli/ordek.png';
    })
    .catch(() => {
      yukleniyor = false;
    });
}

export function ordekHazir() {
  yukle();
  return !!(resim && golge && bilgi);
}

export class OrdekGorunumu {
  constructor() {
    this.dus = null; // { bas, sure }
    this.sik = null; // { bas, sure }
    this.git = null; // { bas, sure }
    this.yer = null; // { x, y } dünya
    yukle();
  }

  olay(o, simdi) {
    if (o.h === 'dus') {
      this.yer = { x: o.x, y: o.y };
      this.dus = { bas: simdi, sure: o.sure };
      this.git = null;
    } else if (o.h === 'sik') this.sik = { bas: simdi, sure: o.sure };
    else if (o.h === 'git') this.git = { bas: simdi, sure: o.sure };
  }

  bitti(simdi) {
    return !this.yer || (this.git && simdi - this.git.bas >= this.git.sure);
  }

  // ekranda kapladığı daire (basışı yakalamak için): dünya birimi
  yaricap(s) {
    return 0.5 * AYARLAR.ordek.boy * s;
  }

  ciz(ctx, kam, L, simdi) {
    if (!ordekHazir() || !this.yer || this.bitti(simdi)) return;
    const W = bilgi.kareGen;
    const H = bilgi.kareYuk;
    const s = L / Math.max(W, H);
    let dy = 0; // düşerken yukarıda (px)
    let alfa = 1;
    let kare = bilgi.dur;
    if (this.dus) {
      const t = (simdi - this.dus.bas) / this.dus.sure;
      if (t < 0.7) {
        // yerçekimiyle hızlanarak düşer
        const u = t / 0.7;
        dy = -L * 2.2 * (1 - u * u);
        alfa = Math.min(1, u * 3);
      } else if (t < 1) {
        // yere değince bir an sıkışır
        const u = (t - 0.7) / 0.3;
        kare = bilgi.sik[Math.min(bilgi.sik.length - 1, Math.floor(Math.sin(u * Math.PI) * bilgi.sik.length))];
      } else this.dus = null;
    }
    if (this.sik) {
      const t = (simdi - this.sik.bas) / this.sik.sure;
      if (t >= 1) this.sik = null;
      else {
        // çabuk basılır, yavaşça eski hâline döner
        const k = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75;
        kare = bilgi.sik[Math.min(bilgi.sik.length - 1, Math.round(k * bilgi.sik.length) - 1)] ?? bilgi.dur;
      }
    }
    if (this.git) alfa = Math.max(0, 1 - (simdi - this.git.bas) / this.git.sure);
    const x = this.yer.x * kam.k + kam.ox;
    const y = this.yer.y * kam.k + kam.oy;
    ctx.save();
    // gölge masada kalır; ördek düşerken küçük ve soluk
    const yakin = 1 + dy / (L * 2.2);
    ctx.globalAlpha = alfa * 0.22 * Math.max(0.3, yakin);
    ctx.drawImage(golge, kare * W, 0, W, H, x - (W * s) / 2 + L * 0.05, y - (H * s) / 2 + L * 0.07, W * s, H * s);
    ctx.globalAlpha = alfa;
    ctx.drawImage(resim, kare * W, 0, W, H, x - (W * s) / 2, y - (H * s) / 2 + dy, W * s, H * s);
    ctx.restore();
  }
}

// Tek bir ördek karesi (yavrular gibi başka ördekler için). (x, y) ekran px, L boy (px), sola giderken aynalanır
// (model sağa bakar), egim radyan, dy yukarı sıçrama (px).
export function ordekTekCiz(ctx, x, y, L, alfa = 1, sola = false, egim = 0, dy = 0) {
  if (!ordekHazir()) return;
  const W = bilgi.kareGen;
  const H = bilgi.kareYuk;
  const s = L / Math.max(W, H);
  const k = bilgi.dur;
  ctx.save();
  ctx.globalAlpha = alfa * 0.22;
  ctx.translate(x, y);
  if (sola) ctx.scale(-1, 1);
  ctx.drawImage(golge, k * W, 0, W, H, (-W * s) / 2 + L * 0.05, (-H * s) / 2 + L * 0.07, W * s, H * s);
  ctx.globalAlpha = alfa;
  ctx.translate(0, -dy);
  ctx.rotate(egim);
  ctx.drawImage(resim, k * W, 0, W, H, (-W * s) / 2, (-H * s) / 2, W * s, H * s);
  ctx.restore();
}
