// Ayrık olay benzetimi: sanal saat, gecikmeli ve dalgalı ama sıralı (güvenilir) kanallar.

import { rastgeleUret } from '../../js/cekirdek/rastgele.js';

export class Simulasyon {
  constructor(tohum = 1) {
    this.t = 1000;
    this.kuyruk = [];
    this.no = 0;
    this.rnd = rastgeleUret(tohum);
    this.saat = () => this.t;
  }

  zamanla(dt, f) {
    const olay = { zaman: this.t + Math.max(0, dt), no: this.no++, f };
    // sıralı ekleme (kuyruk küçük, ikili arama yeterli)
    let lo = 0;
    let hi = this.kuyruk.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      const k = this.kuyruk[m];
      if (k.zaman < olay.zaman || (k.zaman === olay.zaman && k.no < olay.no)) lo = m + 1;
      else hi = m;
    }
    this.kuyruk.splice(lo, 0, olay);
  }

  ilerle(sure) {
    const bitis = this.t + sure;
    while (this.kuyruk.length && this.kuyruk[0].zaman <= bitis) {
      const o = this.kuyruk.shift();
      this.t = o.zaman;
      o.f();
    }
    this.t = bitis;
  }

  // kuyruk boşalana kadar
  sakinles(enCok = 60000) {
    const bitis = this.t + enCok;
    while (this.kuyruk.length && this.kuyruk[0].zaman <= bitis) {
      const o = this.kuyruk.shift();
      this.t = o.zaman;
      o.f();
    }
  }
}

// Bir yönde: gecikme ± dalga, ama sıra korunur (güvenilir, sıralı kanal gibi).
function yon(sim, ayar) {
  let son = 0;
  return (f) => {
    const g = ayar.gecikme + (sim.rnd() * 2 - 1) * ayar.dalga;
    const varis = Math.max(son, sim.t + g);
    son = varis;
    sim.zamanla(varis - sim.t, f);
  };
}

export function kanalCifti(sim, ayar = { gecikme: 75, dalga: 25 }) {
  const ab = yon(sim, ayar);
  const ba = yon(sim, ayar);
  const a = { acik: true, onMesaj: null, onKapan: null, giden: 0 };
  const b = { acik: true, onMesaj: null, onKapan: null, giden: 0 };
  const kur = (ben, karsi, gonderici) => {
    ben.gonder = (m) => {
      if (!ben.acik) return;
      ben.giden++;
      const json = JSON.stringify(m);
      gonderici(() => {
        if (karsi.acik && karsi.onMesaj) karsi.onMesaj(JSON.parse(json));
      });
    };
    ben.kapat = () => {
      if (!ben.acik) return;
      ben.acik = false;
      if (ben.onKapan) sim.zamanla(0, () => ben.onKapan());
      gonderici(() => {
        if (karsi.acik) {
          karsi.acik = false;
          if (karsi.onKapan) karsi.onKapan();
        }
      });
    };
    // ani kopma: iki taraf da bir süre sonra fark eder, uçuştaki mesajlar kaybolur
    ben.kop = () => {
      const iki = [ben, karsi];
      for (const k of iki) k.acik = false;
      sim.zamanla(300, () => {
        for (const k of iki) if (k.onKapan) k.onKapan();
      });
    };
  };
  kur(a, b, ab);
  kur(b, a, ba);
  return [a, b];
}
