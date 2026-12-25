// Kelebek (kral kelebeği), yukarıdan bakış. Görüntü kodla çizilmez: Čestmír Dammer'in animasyonlu
// "Butterfly" modelinden (OpenGameArt, CC0) yukarıdan basılmış kareler (assets/canli/kelebek.png,
// araclar/kelebek-bas.py). 10 kare kanat çırpma, 2 kare konmuş (kanat açık, kanat kapalı).
// Hareket sinekle aynı olaylarla gelir (gel, uc, kac, git); yolu SinekGorunumu hesaplar. Kelebek yürümez,
// vurulmaz; konunca kanatlarını ara ara yavaşça açıp kapar. Uçarken gölgesi masaya düşer.

import { SinekGorunumu } from './sinek.js';

let resim = null;
let golge = null; // aynı kareler, tamamen koyu (gölge için)
let bilgi = null;
let yukleniyor = false;

function yukle() {
  if (resim || yukleniyor || typeof Image === 'undefined') return;
  yukleniyor = true;
  fetch('assets/canli/kelebek.json')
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
      im.src = 'assets/canli/kelebek.png';
    })
    .catch(() => {
      yukleniyor = false;
    });
}

export function kelebekHazir() {
  yukle();
  return !!(resim && golge && bilgi);
}

export class KelebekGorunumu extends SinekGorunumu {
  constructor() {
    super();
    yukle();
  }

  // hangi kare: uçarken hızlı çırpma; konmuşken çoğunlukla açık, 3,2 sn'de bir yavaşça kapanıp açılır
  kare(d) {
    if (d.is === 'uc') {
      const k = Math.floor(((d.t % 330) / 330) * 10);
      return bilgi.ucus[k];
    }
    const f = d.t % 3200;
    if (f < 2300) return bilgi.konmus[0];
    // yavaş çırpma: açık -> kapalı -> açık (çırpma karelerinin yarısı, yavaş)
    const k = Math.min(9, Math.floor(((f - 2300) / 900) * 10));
    return bilgi.ucus[k];
  }

  // kam: dünya -> ekran; L: kanat açıklığı (px)
  ciz(ctx, kam, L, simdi) {
    if (!kelebekHazir()) return;
    const d = this.durum(simdi);
    if (!d) return;
    const x = d.x * kam.k + kam.ox;
    const y = d.y * kam.k + kam.oy;
    const W = bilgi.kareGen;
    const H = bilgi.kareYuk;
    const s = (L / W) * (1 + 0.12 * d.h); // havadayken biraz büyük (göze yakın)
    const k = this.kare(d);
    // resimde baş aşağı bakıyor (+y); yön açısına çevir
    const a = d.yon - Math.PI / 2;
    const ciz = (kaynak, dx, dy) => {
      ctx.save();
      ctx.translate(x + dx, y + dy);
      ctx.rotate(a);
      ctx.scale(s, s);
      ctx.drawImage(kaynak, k * W, 0, W, H, -W / 2, -H * bilgi.govdeY, W, H);
      ctx.restore();
    };
    // gölge: aynı kare, koyu ve saydam, ışığın tersine (sol üstten ışık), yükseldikçe uzakta ve soluk
    ctx.save();
    ctx.globalAlpha = 0.22 * (1 - 0.45 * d.h);
    const go = L * (0.06 + 0.5 * d.h);
    ciz(golge, go * 0.8, go);
    ctx.restore();
    ciz(resim, 0, 0);
  }
}
