// Sürpriz: yapboz bitince masadan birkaç balon yükselir; el değince patlar (yumuşak ağız patlatma sesi).
// Balon kareleri balon.js'ten (loafbrr'ın "Balloons" modeli, CC0); renkleri modelin renginin tonu kaydırılarak.
// Yol cekirdek/surpriz-balon.js'te: iki ekran aynı yolu çizer. Hızlı tekrar oynarken çizilmez.

import { balonTekCiz } from './balon.js';
import { bitisBalonYeri } from '../cekirdek/surpriz-balon.js';
import { AYARLAR } from '../ayarlar.js';
import { ses } from '../ses/ses.js';

const TONLAR = [0, 55, 130, 190, 250, 310];

export class BitisBalonGorunumu {
  constructor(o, simdi, ekran) {
    this.balonlar = o.balonlar || [];
    this.bas = simdi;
    this.pat = new Set();
    this.bit = null;
    this.ekran = ekran;
  }

  olay(o, simdi) {
    if (o.h === 'pat') {
      this.pat.add(o.i);
      ses.cal('balonPat', 0.6);
    } else if (o.h === 'bit') this.bit = simdi;
  }

  bitti(simdi) {
    return this.bit !== null && simdi - this.bit > 900;
  }

  her(b, f) {
    if (this.ekran && this.ekran.tekrar) return;
    const t = b.simdi - this.bas;
    const B = AYARLAR.surpriz.bitisBalon;
    for (let i = 0; i < this.balonlar.length; i++) {
      if (this.pat.has(i)) continue;
      const bl = this.balonlar[i];
      const p = bitisBalonYeri(bl, t);
      if (!p) continue;
      // sonunda ve sürpriz biterken solar
      const kalan = B.omur - (t - bl.gecik);
      let alfa = Math.min(1, kalan / 1200, (t - bl.gecik) / 300);
      if (this.bit !== null) alfa *= Math.max(0, 1 - (b.simdi - this.bit) / 800);
      if (alfa <= 0) continue;
      f(p, alfa, TONLAR[bl.renk % TONLAR.length]);
    }
  }

  alt(ctx, b) {
    const s = b.d.yapboz.s;
    this.her(b, (p, alfa) => balonTekCiz(ctx, b.kam, s, p, alfa, 0, true));
  }

  ust(ctx, b) {
    const s = b.d.yapboz.s;
    this.her(b, (p, alfa, ton) => balonTekCiz(ctx, b.kam, s, p, alfa, ton));
  }
}
