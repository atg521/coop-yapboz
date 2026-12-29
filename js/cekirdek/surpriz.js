// Sürprizler (host tarafı): kendiliğinden olan küçük şeyler. Biri sürerken (d.surpriz dolu) öbür kendiliğinden
// gelenler gelmez (host.kendiSayisi). Olaylar: { tip: 'surpriz', h: 'bas', ad, no, ... } ... { h: 'bit', no }.
// Her sürprizin kuralı burada kendi bölümünde; host.js yalnız birkaç yerden buraya çağırır.

import { AYARLAR } from '../ayarlar.js';
import { bitisBalonYeri } from './surpriz-balon.js';
import { balonGorunen } from './balon.js';

const SP = AYARLAR.surpriz;

export const SurprizYontemleri = {
  surprizBas(ad, ek = {}) {
    const d = this.durum;
    if (d.surpriz || d.asama === 'lobi') return null;
    const no = (this.surprizSayac = (this.surprizSayac || 0) + 1);
    this.surpriz = { no, ad };
    this.olay({ tip: 'surpriz', h: 'bas', ad, no, ...ek });
    return no;
  },

  surprizOlay(h, ek = {}) {
    if (!this.surpriz) return;
    this.olay({ tip: 'surpriz', h, ad: this.surpriz.ad, no: this.surpriz.no, ...ek });
  },

  surprizBit(no) {
    const d = this.durum;
    if (!d.surpriz || (no !== undefined && d.surpriz.no !== no)) return;
    this.olay({ tip: 'surpriz', h: 'bit', ad: d.surpriz.ad, no: d.surpriz.no });
    this.surpriz = null;
  },

  // olaydan sonra: sürprizleri tetikleyen olaylar
  surprizOlaySonrasi(o) {
    if (o.tip === 'yapboz') {
      this.surpriz = null;
      this.bitisBalon = null;
    }
    if (o.tip === 'elele') this.kelebeklerBaslat(o);
    if (o.tip === 'eleleBitti' && this.surpriz && this.surpriz.ad === 'kelebekler') this.kelebeklerDagil();
    if (o.tip === 'asama' && o.asama === 'bitti') this.bitisBalonPlanla();
  },

  // her el örneğinde (oyunda da, bitince de)
  surprizEl(oid, son) {
    if (this.surpriz && this.surpriz.ad === 'bitisBalon') this.bitisBalonEl(oid, son);
  },

  // host sayfası yenilendi: sürenin zamanlayıcıları gitti
  surprizYenileme() {
    this.bitisBalon = null;
    if (this.durum.surpriz) this.olay({ tip: 'surpriz', h: 'bit', ad: this.durum.surpriz.ad, no: this.durum.surpriz.no });
    this.surpriz = null;
  },

  // --- el ele tutuşunca kelebekler ---
  kelebeklerBaslat(o) {
    const K = SP.kelebekler;
    const d = this.durum;
    if (!K || !K.acik || d.asama !== 'oyun' || this.kendiSayisi() > 0) return;
    const simdi = this.saat();
    if (this.kelebeklerSon !== undefined && simdi - this.kelebeklerSon < K.ara) return;
    const no = this.surprizBas('kelebekler', { o: [...o.o], n: K.adet, tohum: Math.floor(this.srnd() * 1e9) + 1 });
    if (no === null) return;
    this.kelebeklerSon = simdi;
    // el ele çok uzun sürse de en çok enCok ms kalırlar
    this.zamanla(K.enCok, () => {
      if (this.surpriz && this.surpriz.no === no) this.kelebeklerDagil();
    });
  },

  // --- yapboz bitince yükselen balonlar ---
  bitisBalonPlanla() {
    const B = SP.bitisBalon;
    if (!B || !B.acik) return;
    const yapbozNo = this.durum.yapbozNo;
    // önce hızlı tekrar oynar (her ekranda kendiliğinden): balonlar ondan sonra
    this.zamanla(200, () => {
      const d = this.durum;
      if (d.asama !== 'bitti' || d.yapbozNo !== yapbozNo) return;
      const T = AYARLAR.tekrar;
      const n = d.tekrar && d.tekrar.kare ? d.tekrar.kare.length : 0;
      const bekle = T.acik && n >= 2 ? T.bekle + Math.min(T.sure, Math.max(T.enAzSure, (n - 1) * T.kareBasina)) + T.basBekle + T.sonBekle + 1200 : B.tekrarsizBekle;
      this.zamanla(bekle, () => this.bitisBalonBaslat(yapbozNo));
    });
  },

  bitisBalonBaslat(yapbozNo, zorla = false) {
    const B = SP.bitisBalon;
    const d = this.durum;
    if (!zorla && (d.asama !== 'bitti' || d.yapbozNo !== yapbozNo)) return;
    // başka bir sürpriz sürüyorsa biter
    if (d.surpriz) this.surprizBit();
    const yb = d.yapboz;
    const s = yb.s;
    const r = this.srnd;
    const balonlar = [];
    for (let i = 0; i < B.adet; i++) {
      const a = r() * Math.PI * 2;
      const v = (B.kayma[0] + r() * (B.kayma[1] - B.kayma[0])) * (s / 100);
      balonlar.push({
        x: Math.round(yb.gen * (0.12 + 0.76 * ((i + 0.5) / B.adet) + (r() - 0.5) * 0.08)),
        y: Math.round(yb.yuk * (0.35 + 0.5 * r())),
        gecik: Math.round(i * B.aralik + r() * B.aralik * 0.6),
        yukselme: Math.round(B.yukselme[0] + r() * (B.yukselme[1] - B.yukselme[0])),
        dx: Math.round(Math.cos(a) * v * 10) / 10,
        dy: Math.round((Math.sin(a) * 0.4 - 0.8) * v * 10) / 10,
        renk: Math.floor(r() * 6),
      });
    }
    this.bitisBalon = { bas: this.saat(), balonlar, pat: new Set() };
    const no = this.surprizBas('bitisBalon', { balonlar });
    if (no === null) return;
    const son = Math.max(...balonlar.map((b) => b.gecik)) + B.omur + 500;
    this.zamanla(son, () => this.surprizBit(no));
  },

  bitisBalonEl(oid, son) {
    const bb = this.bitisBalon;
    if (!bb || !son) return;
    const s = this.durum.yapboz.s;
    const t = this.saat() - bb.bas;
    const B = SP.bitisBalon;
    for (let i = 0; i < bb.balonlar.length; i++) {
      if (bb.pat.has(i)) continue;
      const p = bitisBalonYeri(bb.balonlar[i], t);
      // yükselirken (yarı yoldan sonra) dokunulur
      if (!p || p.h < 0.4) continue;
      const g = balonGorunen(p, s);
      const R = B.yaricap * s * (1 + AYARLAR.balon.buyume * p.h);
      if (Math.hypot(son.x - g.x, son.y - g.y) > R) continue;
      bb.pat.add(i);
      this.surprizOlay('pat', { i, o: oid });
    }
  },

  kelebeklerDagil() {
    const no = this.surpriz.no;
    this.surprizOlay('dagil');
    this.zamanla(SP.kelebekler.dagilma, () => this.surprizBit(no));
  },
};

export function surprizKur(Sinif) {
  Object.assign(Sinif.prototype, SurprizYontemleri);
}
