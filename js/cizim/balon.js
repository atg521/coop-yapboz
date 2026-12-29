// Balon. Görüntü kodla çizilmez: loafbrr'ın "Balloons" paketindeki balon modelinden (OpenGameArt, CC0) basılmış
// 3 kare (assets/canli/balon.png, araclar/balon-bas.py): duruş ve iki basılma karesi. Masaya eğik bakıştan
// görünür: yükseldikçe yukarıda ve biraz büyük çizilir; gölgesi masada, balon yükseldikçe solar.
// Gölge ellerin altında (golgeCiz), balon ellerin üstünde (ciz) çizilir: balon havada.
// Olaylar: 'gel' (yukarıdan iner), 'vur' (bir el vurdu: bir an basılır, yeni yolunda gider), 'pat' (masaya
// değdi: hemen kaybolur), 'git' (uçup gider: yükselir, solar).

import { AYARLAR } from '../ayarlar.js';
import { balonAn, balonGorunen } from '../cekirdek/balon.js';

const BL = AYARLAR.balon;
let resim = null;
let golge = null;
let bilgi = null;
let yukleniyor = false;

function yukle() {
  if (resim || yukleniyor || typeof Image === 'undefined') return;
  yukleniyor = true;
  fetch('assets/canli/balon.json')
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
      im.src = 'assets/canli/balon.png';
    })
    .catch(() => {
      yukleniyor = false;
    });
}

export function balonHazir() {
  yukle();
  return !!(resim && golge && bilgi);
}

export class BalonGorunumu {
  constructor() {
    this.b = null; // son olaydaki hâli
    this.an = 0; // o olayın bu ekrandaki anı (ms)
    this.vur = null; // { bas, sure }
    this.git = null; // { bas, sure }
    this.bitis = false;
    yukle();
  }

  olay(o, simdi) {
    if (o.h === 'gel' || o.h === 'vur') {
      this.b = { ...o.b };
      this.an = simdi;
      if (o.h === 'vur') this.vur = { bas: simdi, sure: o.sure };
    } else if (o.h === 'pat') this.bitis = true;
    else if (o.h === 'git') {
      if (o.b) {
        this.b = { ...o.b, vh: 0.9 };
        this.an = simdi;
      }
      this.git = { bas: simdi, sure: o.sure };
      if (!o.sure) this.bitis = true;
    }
  }

  bitti(simdi) {
    return !this.b || this.bitis || (this.git && simdi - this.git.bas >= this.git.sure);
  }

  // şu anki yeri (dünya); uçup giderken düşmez, yükselir
  yer(simdi, sinir) {
    const t = (simdi - this.an) / 1000;
    if (this.git) {
      const p = balonAn({ ...this.b, vx: 0, vy: 0 }, 0, sinir);
      return { ...p, h: this.b.h + 0.9 * t };
    }
    return balonAn(this.b, t, sinir);
  }

  // ekranda çizildiği yer ve yarıçapı (basışı yakalamak için): dünya birimi
  gorunen(simdi, s, sinir) {
    const p = this.yer(simdi, sinir);
    return { ...balonGorunen(p, s), r: 0.5 * BL.boy * s * (1 + BL.buyume * Math.max(0, p.h)), h: p.h };
  }

  golgeCiz(ctx, kam, s, simdi, sinir) {
    if (!balonHazir() || this.bitti(simdi)) return;
    const p = this.yer(simdi, sinir);
    const W = bilgi.kareGen;
    const H = bilgi.kareYuk;
    const L = BL.boy * s * kam.k;
    const k = L / W;
    const h = Math.max(0, p.h);
    const x = p.x * kam.k + kam.ox;
    const y = p.y * kam.k + kam.oy;
    ctx.save();
    ctx.globalAlpha = this.alfa(simdi) * 0.2 * Math.max(0.25, 1 - h * 0.45);
    // gölge masada, yassı
    const gw = W * k * (0.9 + 0.15 * h);
    const gh = H * k * 0.45 * (0.9 + 0.15 * h);
    ctx.drawImage(golge, 0, 0, W, H, x - gw / 2 + L * 0.08, y - gh / 2 + L * 0.1, gw, gh);
    ctx.restore();
  }

  alfa(simdi) {
    return this.git ? Math.max(0, 1 - (simdi - this.git.bas) / this.git.sure) : 1;
  }

  ciz(ctx, kam, s, simdi, sinir) {
    if (!balonHazir() || this.bitti(simdi)) return;
    const g = this.gorunen(simdi, s, sinir);
    const W = bilgi.kareGen;
    const H = bilgi.kareYuk;
    const L = 2 * g.r * kam.k;
    const k = L / W;
    let kare = bilgi.dur;
    if (this.vur) {
      const t = (simdi - this.vur.bas) / this.vur.sure;
      if (t >= 1) this.vur = null;
      else {
        // vurulunca bir an basılır, yavaşça eski hâline döner
        const u = t < 0.3 ? t / 0.3 : 1 - (t - 0.3) / 0.7;
        kare = bilgi.bas[Math.min(bilgi.bas.length - 1, Math.round(u * bilgi.bas.length) - 1)] ?? bilgi.dur;
      }
    }
    const x = g.x * kam.k + kam.ox;
    const y = g.y * kam.k + kam.oy;
    ctx.save();
    ctx.globalAlpha = this.alfa(simdi);
    ctx.drawImage(resim, kare * W, 0, W, H, x - (W * k) / 2, y - (H * k) / 2, W * k, H * k);
    ctx.restore();
  }
}

// Tek bir balon (başka yerlerde uçan balonlar için). p: { x, y, h } dünya; s: parça boyu; alfa saydamlık;
// ton: renk tonu kaydırma (derece; modelin kendi rengi 0). golge true ise yalnız masadaki gölgesi çizilir.
export function balonTekCiz(ctx, kam, s, p, alfa = 1, ton = 0, golgeMi = false) {
  if (!balonHazir()) return;
  const W = bilgi.kareGen;
  const H = bilgi.kareYuk;
  const h = Math.max(0, p.h);
  if (golgeMi) {
    const L = BL.boy * s * kam.k;
    const k = L / W;
    const x = p.x * kam.k + kam.ox;
    const y = p.y * kam.k + kam.oy;
    ctx.save();
    ctx.globalAlpha = alfa * 0.2 * Math.max(0.25, 1 - h * 0.45);
    const gw = W * k * (0.9 + 0.15 * h);
    const gh = H * k * 0.45 * (0.9 + 0.15 * h);
    ctx.drawImage(golge, 0, 0, W, H, x - gw / 2 + L * 0.08, y - gh / 2 + L * 0.1, gw, gh);
    ctx.restore();
    return;
  }
  const g = balonGorunen(p, s);
  const r = 0.5 * BL.boy * s * (1 + BL.buyume * h);
  const L = 2 * r * kam.k;
  const k = L / W;
  const x = g.x * kam.k + kam.ox;
  const y = g.y * kam.k + kam.oy;
  ctx.save();
  ctx.globalAlpha = alfa;
  if (ton) ctx.filter = `hue-rotate(${ton}deg)`;
  ctx.drawImage(resim, bilgi.dur * W, 0, W, H, x - (W * k) / 2, y - (H * k) / 2, W * k, H * k);
  ctx.restore();
}
