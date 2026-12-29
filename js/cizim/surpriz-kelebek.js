// Sürpriz: el ele tutuşunca birkaç kelebek gelip iki elin çevresinde uçar; eller ayrılınca dağılıp gider.
// Kelebek kareleri kelebek.js'ten (Čestmír Dammer'in "Butterfly" modeli, CC0). Yollar olayın tohumundan
// hesaplanır: iki ekranda aynı yoldan uçarlar, ortaları her ekranda iki elin o karede çizildiği yer.

import { kelebekCiz } from './kelebek.js';
import { rastgeleUret } from '../cekirdek/rastgele.js';

const GELIS = 1400;
const DAGILMA = 2200;

export class KelebeklerGorunumu {
  constructor(o, simdi) {
    this.o = o.o || [];
    this.bas = simdi;
    this.dagil = null;
    const r = rastgeleUret(o.tohum || 1);
    this.kelebekler = [];
    for (let i = 0; i < (o.n || 3); i++) {
      this.kelebekler.push({
        faz: (i / (o.n || 3)) * Math.PI * 2 + r() * 0.6,
        hiz: (0.0011 + r() * 0.0006) * (r() < 0.5 ? -1 : 1),
        yaricap: 0.9 + r() * 0.6,
        dalga: r() * Math.PI * 2,
        gelisYon: r() * Math.PI * 2,
        gitYon: r() * Math.PI * 2,
        gecik: i * 260,
        boy: 0.85 + r() * 0.3,
      });
    }
    this.son = null;
  }

  olay(o, simdi) {
    if (o.h === 'dagil' || o.h === 'bit') {
      if (!this.dagil) this.dagil = simdi;
    }
  }

  bitti(simdi) {
    return this.dagil !== null && simdi - this.dagil > DAGILMA + 600;
  }

  // iki elin bu karede çizildiği yerin ortası (ekran px); el bulunamazsa son bilinen
  orta(b) {
    const n0 = b.elNokta && b.elNokta(this.o[0]);
    const n1 = b.elNokta && b.elNokta(this.o[1]);
    if (n0 && n1) this.son = [(n0.sirt[0] + n1.sirt[0]) / 2, (n0.sirt[1] + n1.sirt[1]) / 2];
    return this.son;
  }

  ust(ctx, b) {
    const c = this.orta(b);
    if (!c) return;
    const u = b.elBoyu || 60;
    const uzak = Math.hypot(b.w || 1000, b.h || 800);
    for (const k of this.kelebekler) {
      const t = b.simdi - this.bas - k.gecik;
      if (t < 0) continue;
      const ac = k.faz + k.hiz * t;
      const R = u * k.yaricap * (1 + 0.12 * Math.sin(t * 0.002 + k.dalga));
      let x = c[0] + Math.cos(ac) * R;
      let y = c[1] + Math.sin(ac) * R * 0.8;
      let yon = ac + (k.hiz > 0 ? Math.PI / 2 : -Math.PI / 2);
      let h = 0.75 + 0.25 * Math.sin(t * 0.004 + k.dalga);
      // geliş: ekranın dışından çembere
      if (t < GELIS) {
        const e = 1 - (1 - t / GELIS) ** 2;
        const gx = c[0] + Math.cos(k.gelisYon) * uzak;
        const gy = c[1] + Math.sin(k.gelisYon) * uzak;
        yon = Math.atan2(y - gy, x - gx) * (1 - e) + yon * e;
        x = gx + (x - gx) * e;
        y = gy + (y - gy) * e;
        h = 1;
      }
      // dağılma: çemberden dışarı, her biri kendi yönüne
      if (this.dagil !== null) {
        const td = (b.simdi - this.dagil) / DAGILMA;
        if (td >= 1) continue;
        const e = td * td;
        const gx = c[0] + Math.cos(k.gitYon) * uzak;
        const gy = c[1] + Math.sin(k.gitYon) * uzak;
        yon = Math.atan2(gy - y, gx - x);
        x += (gx - x) * e;
        y += (gy - y) * e;
        h = 1;
      }
      kelebekCiz(ctx, x, y, yon, u * 0.62 * k.boy, h, t);
    }
  }
}
