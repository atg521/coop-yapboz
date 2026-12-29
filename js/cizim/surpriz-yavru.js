// Sürpriz: ördeğin yavruları. Görüntü ördeğin kendi modelinden (ordek.js, CC0), küçük çizilir; yürürken
// küçük adımlarla sıçrar ve sağa sola yatar. Yol cekirdek/surpriz-yavru.js'te.

import { ordekTekCiz } from './ordek.js';
import { yavruYeri, yavrularSuresi } from '../cekirdek/surpriz-yavru.js';
import { AYARLAR } from '../ayarlar.js';
import { ses } from '../ses/ses.js';

export class YavrularGorunumu {
  constructor(o, simdi) {
    this.o = o;
    this.bas = simdi;
    this.son = simdi + yavrularSuresi(o) + 500;
    this.calindi = 0;
  }

  olay() {}

  bitti(simdi) {
    return simdi > this.son;
  }

  alt(ctx, b) {
    const { kam, d } = b;
    const t = b.simdi - this.bas;
    const L = AYARLAR.ordek.boy * AYARLAR.surpriz.yavrular.boy * d.yapboz.s * kam.k;
    const sola = Math.cos(this.o.yon) < 0;
    // her yavru çıkarken bir kez, hafifçe öter
    while (this.calindi < this.o.n && t >= this.calindi * this.o.ara) {
      ses.cal('vak', 0.25);
      this.calindi++;
    }
    for (let i = this.o.n - 1; i >= 0; i--) {
      const p = yavruYeri(this.o, i, t);
      if (!p) continue;
      const f = (p.adim / 260) * Math.PI;
      const dy = Math.abs(Math.sin(f)) * L * 0.12;
      const egim = Math.sin(f) * 0.12;
      ordekTekCiz(ctx, p.x * kam.k + kam.ox, p.y * kam.k + kam.oy, L, p.alfa, sola, egim, dy);
    }
  }
}
