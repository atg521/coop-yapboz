// Canlı el: modeli yükler, her oyuncunun eli için hareketi tutar ve çizer.
// Şimdilik yalnız deneme modunda açılır (bkz. KARARLAR 83).

import { glbOku } from './model.js';
import { CanliElHareketi, ayarDuzelt } from './hareket.js';
import { elDonusumu } from './donusum.js';
import { CanliElCizici } from './cizici.js';

export class CanliEller {
  constructor(model, cizici) {
    this.model = model;
    this.cizici = cizici;
    this.hareketler = new Map();
    this.ayar = ayarDuzelt({});
  }

  static async yukle(url = 'assets/el/el-sag.glb') {
    const r = await fetch(url);
    if (!r.ok) throw new Error('el modeli yüklenemedi');
    const model = glbOku(await r.arrayBuffer());
    const cizici = new CanliElCizici(model);
    if (!cizici.hazir) throw new Error('WebGL yok');
    return new CanliEller(model, cizici);
  }

  get hazir() {
    return !!(this.cizici && this.cizici.hazir);
  }

  ayarla(a) {
    this.ayar = ayarDuzelt(a);
    for (const h of this.hareketler.values()) h.ayar = this.ayar;
  }

  hareket(oid) {
    let h = this.hareketler.get(oid);
    if (!h) {
      h = new CanliElHareketi();
      h.ayar = this.ayar;
      this.hareketler.set(oid, h);
    }
    return h;
  }

  vur(oid, dx, dy, u) {
    this.hareket(oid).vur(dx, dy, u);
  }

  dondur(oid, aci) {
    this.hareket(oid).dondur(aci);
  }

  // g: { x, y, ileri, poz, u, renk, saydam, tutuyor, dt }
  ciz(ctx, oid, g) {
    const h = this.hareket(oid);
    h.adim(g.dt, g);
    const hal = h.hal();
    const d = elDonusumu(this.model, hal, h.parmakPozu(), g.u);
    this.son = { oid, hal, enAz: d.enAltYuk };
    return this.cizici.ciz(ctx, d, { x: hal.x, y: hal.y, u: g.u, renk: g.renk, saydam: g.saydam });
  }

  // eski elle aynı yerde mi: testler ve kare dizisi için ucun çizildiği yer
  uc(oid) {
    const h = this.hareketler.get(oid);
    return h ? h.hal() : null;
  }
}
