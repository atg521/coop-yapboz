// Karşı elin ara kare tamponu. Örnekler zaman damgasıyla gelir; biraz geçmişten,
// iki örnek arasında ara değer alınarak çizilir. Işınlanma yok: tampon bitince
// en fazla `enCokIleriTahmin` ms ileri tahmin edilir, sonra beklenir.

import { AYARLAR } from '../ayarlar.js';

export class Aradeger {
  constructor(ayar = AYARLAR.aradeger, aralik = AYARLAR.ag.elGondermeAraligi) {
    this.a = ayar;
    this.aralik = aralik;
    this.ornekler = []; // {t, x, y, ek}
    this.gecikmeler = []; // {gelis, gec}
    this.D = 120;
    this.sonGosterilen = null;
    this.sonCizim = null;
  }

  sifirla() {
    this.ornekler = [];
    this.gecikmeler = [];
    this.sonGosterilen = null;
  }

  // t: örneğin yerel saatteki zamanı, gelis: yerel varış zamanı
  ekle(t, x, y, ek, gelis) {
    const son = this.ornekler[this.ornekler.length - 1];
    if (son && t <= son.t) return;
    this.ornekler.push({ t, x, y, ek });
    while (this.ornekler.length > 2 && this.ornekler[0].t < t - 3000) this.ornekler.shift();
    this.gecikmeler.push({ gelis, gec: gelis - t });
    while (this.gecikmeler.length && this.gecikmeler[0].gelis < gelis - this.a.pencere) this.gecikmeler.shift();
  }

  hedefGecikme() {
    let enCok = -Infinity;
    for (const g of this.gecikmeler) if (g.gec > enCok) enCok = g.gec;
    if (enCok === -Infinity) return this.D;
    const h = enCok + this.aralik * 1.25;
    return Math.min(this.a.enCokGecikme, Math.max(this.a.enAzGecikme, h));
  }

  // simdi: yerel saat. Dönüş {x, y, ek, tahmin(ms)} ya da null
  konum(simdi) {
    const o = this.ornekler;
    if (!o.length) return null;
    const hedef = this.hedefGecikme();
    // gecikme yavaşça değişir ki zaman sıçramasın
    this.D += (hedef - this.D) * this.a.gecikmeUyumHizi;
    const rt = simdi - this.D;
    let sonuc;
    if (rt <= o[0].t) {
      sonuc = { x: o[0].x, y: o[0].y, ek: o[0].ek, tahmin: 0 };
    } else if (rt >= o[o.length - 1].t) {
      const s = o[o.length - 1];
      const ileri = Math.min(rt - s.t, this.a.enCokIleriTahmin);
      if (o.length >= 2 && ileri > 0) {
        const p = o[o.length - 2];
        const dt = s.t - p.t;
        // ancak son iki örnek yakın zamanlıysa hızla ileri tahmin et
        if (dt > 0 && dt < this.aralik * 3) {
          const vx = (s.x - p.x) / dt;
          const vy = (s.y - p.y) / dt;
          sonuc = { x: s.x + vx * ileri, y: s.y + vy * ileri, ek: s.ek, tahmin: ileri };
        }
      }
      if (!sonuc) sonuc = { x: s.x, y: s.y, ek: s.ek, tahmin: 0 };
    } else {
      // ikili arama
      let lo = 0;
      let hi = o.length - 1;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (o[m].t <= rt) lo = m;
        else hi = m;
      }
      const a = o[lo];
      const b = o[hi];
      const k = (rt - a.t) / (b.t - a.t);
      sonuc = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, ek: k < 0.5 ? a.ek : b.ek, tahmin: 0 };
    }
    this.sonCizim = { rt, ...sonuc };
    return sonuc;
  }
}

// Saat farkı: host saati - yerel saat. Gidiş-dönüşü en kısa ölçümler en güvenilir.
export class SaatFarki {
  constructor() {
    this.olcumler = [];
    this.fark = 0;
    this.rtt = null;
  }
  sifirla() {
    this.olcumler = [];
  }
  ekle(t0, t1, h) {
    const rtt = t1 - t0;
    this.olcumler.push({ rtt, fark: h - (t0 + t1) / 2 });
    if (this.olcumler.length > 12) this.olcumler.shift();
    const sirali = [...this.olcumler].sort((a, b) => a.rtt - b.rtt).slice(0, 5);
    const farklar = sirali.map((s) => s.fark).sort((a, b) => a - b);
    this.fark = farklar[Math.floor(farklar.length / 2)];
    this.rtt = rtt;
  }
}
