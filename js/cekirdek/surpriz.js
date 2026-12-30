// Sürprizler (host tarafı): kendiliğinden olan küçük şeyler. Biri sürerken (d.surpriz dolu) öbür kendiliğinden
// gelenler gelmez (host.kendiSayisi). Olaylar: { tip: 'surpriz', h: 'bas', ad, no, ... } ... { h: 'bit', no }.
// Her sürprizin kuralı burada kendi bölümünde; host.js yalnız birkaç yerden buraya çağırır.

import { AYARLAR } from '../ayarlar.js';
import { bitisBalonYeri } from './surpriz-balon.js';
import { balonGorunen } from './balon.js';
import { yavrularSuresi } from './surpriz-yavru.js';
import { dondur } from './durum.js';

const SP = AYARLAR.surpriz;

function aralikta(rnd, [a, b]) {
  return a + rnd() * (b - a);
}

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
      this.ordekSikSayisi = 0;
      this.yavruOldu = false;
      this.topOrdekOldu = false;
      this.ugurIpucuSayisi = 0;
    }
    if (o.tip === 'ordek' && o.h === 'sik') this.yavruDenetle();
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

  // --- ördeğin yavruları ---
  yavruDenetle() {
    const Y = SP.yavrular;
    const d = this.durum;
    this.ordekSikSayisi = (this.ordekSikSayisi || 0) + 1;
    if (!Y || !Y.acik || this.yavruOldu || this.ordekSikSayisi < Y.kac || !d.ordek || d.surpriz || d.asama !== 'oyun') return;
    const yb = d.yapboz;
    const s = yb.s;
    const m = yb.masa;
    // masanın en yakın yan kenarına doğru yürürler (model yandan görünür: sağa ya da sola)
    const x0 = d.ordek.x;
    const y0 = d.ordek.y;
    const sola = x0 - m.x < m.x + m.w - x0;
    const sap = Math.round((this.srnd() - 0.5) * 50) / 100;
    const yon = Math.round(((sola ? Math.PI : 0) + (sola ? -sap : sap)) * 100) / 100;
    this.yavruOldu = true;
    const no = this.surprizBas('yavrular', { x0, y0, yon, n: Y.adet, ara: Y.ara, hiz: Y.hiz * s, yol: Y.yol * s });
    if (no === null) return;
    this.zamanla(yavrularSuresi({ n: Y.adet, ara: Y.ara, hiz: Y.hiz * s, yol: Y.yol * s }) + 300, () => this.surprizBit(no));
  },

  // --- kimsenin kullanmadığı top giderken bir lastik ördek ateşler; ördek masada kalır ---
  topSureDoldu(no) {
    const d = this.durum;
    const tp = this.top;
    const TO = SP.topOrdek;
    if (!tp || !d.top || d.top.no !== no) return this.topGit(no);
    if (!TO || !TO.acik || this.topOrdekOldu || tp.son !== -Infinity || d.ordek || d.surpriz || d.asama !== 'oyun' || this.durduMu()) return this.topGit(no);
    this.topOrdekOldu = true;
    const yb = d.yapboz;
    const s = yb.s;
    const m = yb.masa;
    // baktığı yöne, birkaç parça boyu ötesine (masanın içinde)
    const a = tp.a;
    const ux = tp.x + Math.cos(a) * 0.5 * AYARLAR.top.boy * s;
    const uy = tp.y + Math.sin(a) * 0.5 * AYARLAR.top.boy * s;
    const L = TO.uzak * s;
    const pay = 0.8 * s;
    const x = Math.min(Math.max(ux + Math.cos(a) * L, m.x + pay), m.x + m.w - pay);
    const y = Math.min(Math.max(uy + Math.sin(a) * L, m.y + pay), m.y + m.h - pay);
    this.olay({ tip: 'top', h: 'ordekAt', a, x0: Math.round(ux), y0: Math.round(uy), x: Math.round(x), y: Math.round(y), sure: TO.sure });
    this.zamanla(TO.sure, () => {
      if (!this.durum.top || this.durum.top.no !== no) return;
      // ördek yere iner (düşme görüntüsü yok: uçarak geldi), top gider
      const on = (this.ordekSayac = (this.ordekSayac || 0) + 1);
      this.olay({ tip: 'ordek', h: 'dus', x: Math.round(x), y: Math.round(y), no: on, sure: 0 });
      this.zamanla(aralikta(this.srnd, AYARLAR.ordek.omur), () => this.ordekGit(on));
      this.topGit(no);
    });
  },

  // --- kaplumbağa muz kabuğuna basar: kabuğuna çekilip döne döne kayar (sırtındaki parça da onunla) ---
  // p: yürüyeceği yer. Yolu bir kabuğun üstünden geçiyorsa kabuğa kadar yürür, sonra kayar. Kaydıysa true.
  kaplumbagaMuzYolu(sn, p) {
    const d = this.durum;
    const KM = SP.kaplumbagaMuz;
    if (!KM || !KM.acik || sn.tur !== 'kaplumbaga' || !d.muzlar || d.asama !== 'oyun') return false;
    const s = d.yapboz.s;
    const ux = p.x - sn.x;
    const uy = p.y - sn.y;
    const l2 = ux * ux + uy * uy;
    if (l2 < 1) return false;
    for (const [no, k] of Object.entries(d.muzlar)) {
      const t = Math.max(0, Math.min(1, ((k.x - sn.x) * ux + (k.y - sn.y) * uy) / l2));
      if (Math.hypot(sn.x + ux * t - k.x, sn.y + uy * t - k.y) > AYARLAR.muz.yaricap * s) continue;
      const T = AYARLAR.sinek.turler.kaplumbaga;
      const hedef = { x: Math.round(sn.x + ux * t), y: Math.round(sn.y + uy * t) };
      sn.muzHedef = { no: Number(no), dx: ux / Math.sqrt(l2), dy: uy / Math.sqrt(l2) };
      this.sinekHareket('yuru', sn.x, sn.y, hedef.x, hedef.y, this.yurumeSuresi(sn, hedef, T.hiz), 0);
      return true;
    }
    return false;
  },

  // yürüyen hayvanın sıradaki adımı sürprize aitse onu yapar (true)
  surprizSinekAdim(sn) {
    if (sn.muzHedef) {
      const mh = sn.muzHedef;
      sn.muzHedef = null;
      const d = this.durum;
      const k = d.muzlar && d.muzlar[mh.no];
      if (!k) return false;
      const KM = SP.kaplumbagaMuz;
      const yb = d.yapboz;
      const m = yb.masa;
      const pay = 0.8 * yb.s;
      const L = KM.yol * yb.s;
      const x = Math.round(Math.min(Math.max(sn.x + mh.dx * L, m.x + pay), m.x + m.w - pay));
      const y = Math.round(Math.min(Math.max(sn.y + mh.dy * L, m.y + pay), m.y + m.h - pay));
      if (this.muzKoyanlar) this.muzKoyanlar.delete(mh.no);
      this.olay({ tip: 'muz', h: 'kaydi', no: mh.no, kaplumbaga: true, dx: Math.round(mh.dx * 100) / 100, dy: Math.round(mh.dy * 100) / 100, k: { x: k.x, y: k.y, a: k.a } });
      const T = AYARLAR.sinek.turler.kaplumbaga;
      this.sinekHareket('kay', sn.x, sn.y, x, y, KM.sure, 0, false, { don: this.srnd() < 0.5 ? -1 : 1 });
      // kaydıktan sonra bir süre kabuğunda durur, sonra çıkar ve yoluna devam eder
      const adim = sn.adim;
      this.zamanla(KM.sure + KM.bekle, () => {
        if (this.sinek !== sn || sn.adim !== adim) return;
        this.sinekHareket('cik', sn.x, sn.y, sn.x, sn.y, T.cikmaSure, 400 + this.srnd() * 600);
      });
      return true;
    }
    if (sn.ipucu) {
      const b = sn.ipucu;
      sn.ipucu = null;
      const T = AYARLAR.sinek.turler[sn.tur];
      this.sinekHareket('yuru', sn.x, sn.y, b.x, b.y, this.yurumeSuresi(sn, b, T.hiz), SP.ugurIpucu.bekle);
      return true;
    }
    return false;
  },

  // --- uğur böceği elden inince bir parçaya, sonra o parçanın gerçek komşusuna yürür (yazısız ipucu) ---
  ugurIpucu(sn) {
    const U = SP.ugurIpucu;
    const d = this.durum;
    if (!U || !U.acik || sn.tur !== 'ugur' || d.asama !== 'oyun') return false;
    if ((this.ugurIpucuSayisi || 0) >= U.enCok) return false;
    const yb = d.yapboz;
    const s = yb.s;
    // gevşek, masada duran tek parçaların ortaları
    const yer = new Map(); // pid -> { x, y, g }
    for (const [k, g] of Object.entries(d.gruplar)) {
      if (g.o || g.t !== null || g.s || g.k || g.yp) continue;
      for (const pid of g.p) {
        if (pid >= yb.adet) continue;
        const hx = (pid % yb.sutun) * yb.pw + yb.pw / 2;
        const hy = Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
        const [rx, ry] = dondur(g.a || 0, hx, hy);
        yer.set(pid, { x: g.x + rx, y: g.y + ry, g: Number(k) });
      }
    }
    let en = null;
    for (const [pid, a] of yer) {
      const l = Math.hypot(a.x - sn.x, a.y - sn.y);
      if (l > U.uzak * s || (en && l >= en.l)) continue;
      const c = pid % yb.sutun;
      const komsu = [c > 0 ? pid - 1 : -1, c < yb.sutun - 1 ? pid + 1 : -1, pid - yb.sutun, pid + yb.sutun];
      for (const q of komsu) {
        const b = yer.get(q);
        if (!b || b.g === a.g || Math.hypot(b.x - a.x, b.y - a.y) < 1.5 * s) continue;
        en = { l, a, b };
        break;
      }
    }
    if (!en) return false;
    this.ugurIpucuSayisi = (this.ugurIpucuSayisi || 0) + 1;
    const T = AYARLAR.sinek.turler.ugur;
    const A = { x: Math.round(en.a.x), y: Math.round(en.a.y) };
    sn.ipucu = { x: Math.round(en.b.x), y: Math.round(en.b.y) };
    // elden kaçarak iner (her zamanki kaçış hızı), sonra komşuya ağır ağır
    this.sinekHareket('kac', sn.x, sn.y, A.x, A.y, this.yurumeSuresi(sn, A, T.kacisHiz), U.bekle);
    return true;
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
