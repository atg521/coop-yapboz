// Oyuncunun kendi tarafı (host da bir oyuncudur).
// Host'tan gelen olayları uygular, kendi tutmasını iyimser gösterir.

import { bosDurum, olayUygula, kopya } from './durum.js';

export class Oturum {
  // gonder(mesaj): istekleri host'a yollar (host'ta doğrudan HostMantik'e gider)
  // zamanDamgasi(): host saatine göre şimdi (tutma yarışını adil karara bağlamak için)
  constructor({ oyuncuId, gonder, olayDinle, zamanDamgasi }) {
    this.oyuncuId = oyuncuId;
    this.zamanDamgasi = zamanDamgasi || (() => 0);
    this.gonder = gonder;
    this.olayDinle = olayDinle || (() => {});
    this.durum = bosDurum();
    this.tutma = null; // { g, no, ox, oy, onayli }
    this.birakilan = {}; // gid -> {x, y}  host cevabı gelene kadar gösterilecek yer
    this.el = { x: 0, y: 0 };
    this.istekNo = 0;
    this.birakGiden = new Set(); // onaylanmadan bırakılan tutma istekleri
    this.eksikOlay = false;
  }

  durumAl(d) {
    this.durum = kopya(d);
    this.eksikOlay = false;
    this.birakilan = {};
    if (this.tutma) {
      const g = this.durum.gruplar[this.tutma.g];
      if (!g || g.t !== this.oyuncuId) this.tutma = null;
      else {
        this.tutma.onayli = true;
        this.tutma.ox = g.ox;
        this.tutma.oy = g.oy;
      }
    }
    this.sahipsizBirak();
    this.olayDinle({ tip: 'durum' });
  }

  // Güvenlik ağı: host'a göre benim tuttuğum ama elimde olmayan grup varsa bırak.
  // (Bağlantı ya da yarış yüzünden olabilir; parça kimsede kilitli kalmasın.)
  sahipsizBirak() {
    if (!this.gonderilenSahipsiz) this.gonderilenSahipsiz = new Set();
    for (const [k, g] of Object.entries(this.durum.gruplar)) {
      const gid = Number(k);
      if (g.t !== this.oyuncuId) {
        this.gonderilenSahipsiz.delete(gid);
        continue;
      }
      if ((this.tutma && this.tutma.g === gid) || this.birakilan[gid] || this.gonderilenSahipsiz.has(gid)) continue;
      this.gonderilenSahipsiz.add(gid);
      this.gonder({ t: 'istek', ist: { tur: 'birak', g: gid, x: g.x, y: g.y, yn: this.durum.yapbozNo } });
    }
  }

  olayAl(o) {
    if (this.eksikOlay) return;
    if (o.sira !== this.durum.sira + 1) {
      // Güvenilir kanalda olmamalı; olursa tam durum iste
      this.eksikOlay = true;
      this.gonder({ t: 'durumIste' });
      return;
    }
    olayUygula(this.durum, o);
    const t = this.tutma;
    switch (o.tip) {
      case 'tutuldu':
        if (o.o === this.oyuncuId) {
          if (t && t.g === o.g && t.no === o.no) t.onayli = true;
          else if (t && t.g === o.g && !this.birakGiden.has(o.no)) {
            // aynı parçaya daha önce yolladığım istek kabul edildi: onu benimse
            t.no = o.no;
            t.ox = o.ox;
            t.oy = o.oy;
            t.onayli = true;
          }
          this.birakGiden.delete(o.no);
        } else if (t && t.g === o.g) this.tutma = null;
        break;
      case 'birakildi':
        for (const b of o.birlesen) delete this.birakilan[b];
        if (t && t.onayli && o.birlesen.includes(t.g)) this.tutma = null;
        break;
      case 'serbest':
      case 'kaydir':
        delete this.birakilan[o.g];
        if (t && t.g === o.g && t.onayli) this.tutma = null;
        break;
      case 'yapboz':
        this.tutma = null;
        this.birakilan = {};
        break;
      case 'cekismeSonu':
        if (o.iptal) break;
        if (o.kazanan === this.oyuncuId) {
          // kaptım: parça artık benim elimde
          if (o.ox !== undefined && (!t || !t.onayli)) this.tutma = { g: o.g, no: 0, ox: o.ox, oy: o.oy, onayli: true };
        } else if (t && t.g === o.g) this.tutma = null;
        break;
      case 'vurus':
        for (const k of o.dusen) {
          delete this.birakilan[k.g];
          if (t && t.g === k.g && t.onayli) this.tutma = null;
        }
        break;
      default:
        break;
    }
    // bırakması host'a giden grubu tekrar bırakmaya çalışma: birakilan zaten var.
    // birakGiden'deki bir tutma onaylanınca host bırakmayı da işler (talep.birak).
    if (o.tip === 'tutuldu' && o.o === this.oyuncuId && !(this.tutma && this.tutma.g === o.g)) {
      if (!this.birakilan[o.g]) this.sahipsizBirak();
    } else if (o.tip !== 'tutuldu') this.sahipsizBirak();
    this.olayDinle(o);
  }

  retAl(m) {
    this.birakGiden.delete(m.no);
    if (this.tutma && this.tutma.no === m.no) this.tutma = null;
    delete this.birakilan[m.g];
    this.sahipsizBirak();
  }

  // Elin altındaki grubu tutmaya çalış. hx, hy: el konumu (masa birimi).
  tut(gid, hx, hy) {
    const d = this.durum;
    if (this.tutma || d.asama !== 'oyun') return false;
    const g = d.gruplar[gid];
    if (!g || g.t !== null || g.o) return false;
    const no = ++this.istekNo;
    const ox = hx - g.x;
    const oy = hy - g.y;
    this.tutma = { g: gid, no, ox, oy, onayli: false };
    delete this.birakilan[gid];
    this.gonder({ t: 'istek', ist: { tur: 'tut', g: gid, no, ox, oy, ts: Math.round(this.zamanDamgasi()), yn: d.yapbozNo } });
    return true;
  }

  birak() {
    const t = this.tutma;
    if (!t) return null;
    const x = Math.round((this.el.x - t.ox) * 1000) / 1000;
    const y = Math.round((this.el.y - t.oy) * 1000) / 1000;
    this.tutma = null;
    if (!t.onayli) this.birakGiden.add(t.no);
    this.birakilan[t.g] = { x, y };
    this.gonder({ t: 'istek', ist: { tur: 'birak', g: t.g, x, y, yn: this.durum.yapbozNo } });
    return { g: t.g, x, y };
  }

  istekGonder(ist) {
    ist.no = ++this.istekNo;
    if (ist.yn === undefined) ist.yn = this.durum.yapbozNo;
    this.gonder({ t: 'istek', ist });
    return ist.no;
  }

  elHareket(x, y) {
    this.el.x = x;
    this.el.y = y;
  }

  // Çizim için grubun öteleme değeri. uzakEl(oyuncuId) -> {x,y} | null
  grupKonumu(gid, uzakEl) {
    const g = this.durum.gruplar[gid];
    if (!g) return null;
    if (this.tutma && this.tutma.g === gid) return { x: this.el.x - this.tutma.ox, y: this.el.y - this.tutma.oy, tutan: this.oyuncuId };
    const b = this.birakilan[gid];
    if (b && g.t === null) return { x: b.x, y: b.y, tutan: null };
    if (g.t !== null && g.t !== this.oyuncuId) {
      const e = uzakEl ? uzakEl(g.t) : null;
      if (e) return { x: e.x - g.ox, y: e.y - g.oy, tutan: g.t };
      return { x: g.x, y: g.y, tutan: g.t };
    }
    if (g.t === this.oyuncuId && b) return { x: b.x, y: b.y, tutan: null };
    return { x: g.x, y: g.y, tutan: g.t };
  }
}
