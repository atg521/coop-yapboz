// Host: tek karar verici. İstekleri sırayla işler, numaralı olay üretir.

import { olayUygula, birakmaSonucu, hepsiOturdu, yapbozKur, kopya, RENKLER, yuvarla, dondur, grupOrtasi } from './durum.js';
import { AYARLAR } from '../ayarlar.js';

const sonlu = (v) => typeof v === 'number' && Number.isFinite(v);

export class HostMantik {
  // yayinla(olay): olayı herkese (kendisi dahil) dağıtır
  // ozel(oyuncuId, mesaj): tek oyuncuya mesaj
  // zamanla(ms, f): zamanlayıcı. pencere(): aynı anda gelen tutma isteklerini toplama süresi (ms)
  constructor({ durum, saat, yayinla, ozel, hostId, zamanla, pencere }) {
    this.durum = durum;
    this.hostId = hostId;
    this.zamanla = zamanla || ((ms, f) => setTimeout(f, ms));
    this.pencere = pencere || (() => 0);
    this.bekleyenTut = new Map(); // grup -> [{ oid, ist, ts, birak }]
    this.tutulduSira = {}; // grup -> tutuldu olayının sırası
    this.saat = saat;
    this.yayinla = yayinla;
    this.ozel = ozel;
    this.gorselHazir = {}; // oyuncuId -> hash
    this.sakaHost = null; // şakalar için eklenti (sakalar.js)
  }

  olay(o) {
    o.sira = this.durum.sira + 1;
    olayUygula(this.durum, o);
    if (o.tip === 'tutuldu' || (o.tip === 'cekismeSonu' && !o.iptal)) this.tutulduSira[o.g] = o.sira;
    this.yayinla(o);
    return o;
  }

  oyuncuGeldi(oid) {
    const d = this.durum;
    const var_ = d.oyuncular[oid];
    if (var_) {
      if (!var_.bagli) this.olay({ tip: 'oyuncu', o: oid, bagli: true });
      return;
    }
    const kullanilan = new Set(Object.values(d.oyuncular).map((p) => p.yer));
    let yer = 0;
    while (kullanilan.has(yer)) yer++;
    this.olay({ tip: 'oyuncu', o: oid, bagli: true, yer, renk: RENKLER[yer % RENKLER.length] });
  }

  oyuncuGitti(oid) {
    const d = this.durum;
    if (!d.oyuncular[oid] || !d.oyuncular[oid].bagli) return;
    for (const k of Object.keys(d.gruplar)) {
      const g = d.gruplar[k];
      if (g.t === oid) this.olay({ tip: 'serbest', g: Number(k), x: yuvarla(g.x), y: yuvarla(g.y) });
    }
    for (const [gid, liste] of this.bekleyenTut) {
      const kalan = liste.filter((t) => t.oid !== oid);
      if (kalan.length) this.bekleyenTut.set(gid, kalan);
      else this.bekleyenTut.delete(gid);
    }
    if (this.sakaHost) this.sakaHost.oyuncuGitti(oid);
    this.olay({ tip: 'oyuncu', o: oid, bagli: false });
  }

  tuttugu(oid) {
    for (const k of Object.keys(this.durum.gruplar)) if (this.durum.gruplar[k].t === oid) return Number(k);
    return null;
  }

  oyuncuHazirMi(oid) {
    const yb = this.durum.yapboz;
    if (!yb) return false;
    if (!yb.gorselHash) return true;
    return this.gorselHazir[oid] === yb.gorselHash;
  }

  istek(oid, ist) {
    const d = this.durum;
    if (!d.oyuncular[oid] || !d.oyuncular[oid].bagli) return;
    // eski yapboza ait istek (yeni yapboz başlamadan yola çıkmış): yok say
    if (ist.yn !== undefined && ist.yn !== d.yapbozNo && ist.tur !== 'gorselHazir' && ist.tur !== 'ayar') {
      if (ist.tur === 'tut') this.ozel(oid, { t: 'ret', no: ist.no, g: ist.g });
      return;
    }
    switch (ist.tur) {
      case 'tut': {
        const g = d.gruplar[ist.g];
        const uygun =
          d.asama === 'oyun' &&
          g &&
          g.t === null &&
          !g.o &&
          this.tuttugu(oid) === null &&
          !this.bekleyenTalebi(oid) &&
          this.oyuncuHazirMi(oid) &&
          sonlu(ist.ox) &&
          sonlu(ist.oy) &&
          !(this.sakaHost && this.sakaHost.tutmaEngelli(oid, ist.g));
        if (!uygun) {
          this.ozel(oid, { t: 'ret', no: ist.no, g: ist.g });
          break;
        }
        // Aynı anda gelen istekler: kısa bir pencere boyunca toplanır, en erken basan kazanır.
        const simdi = this.saat();
        const ts = sonlu(ist.ts) ? Math.min(simdi, Math.max(simdi - 400, ist.ts)) : simdi;
        const talep = { oid, ist, ts, birak: null };
        const pen = this.pencere();
        const liste = this.bekleyenTut.get(ist.g);
        if (liste) liste.push(talep);
        else if (pen <= 0) this.tutVer(talep);
        else {
          this.bekleyenTut.set(ist.g, [talep]);
          this.zamanla(pen, () => this.tutKarar(ist.g));
        }
        break;
      }
      case 'birak': {
        const g = d.gruplar[ist.g];
        if (!sonlu(ist.x) || !sonlu(ist.y)) return;
        if (g && g.t === null) {
          // tutma isteği henüz karara bağlanmadan bırakıldı
          const liste = this.bekleyenTut.get(ist.g);
          const talep = liste && liste.find((t) => t.oid === oid);
          if (talep) talep.birak = { x: ist.x, y: ist.y };
          return;
        }
        if (!g || g.t !== oid) return;
        this.birakIsle(oid, ist.g, ist.x, ist.y);
        break;
      }
      case 'cevir': {
        // ters parçayı düzeltme: herkes yapabilir
        const g = d.gruplar[ist.g];
        if (!g || !g.r || g.t !== null || g.o) return;
        this.olay({ tip: 'ters', g: ist.g, ters: false, o: oid });
        break;
      }
      case 'gorselHazir': {
        this.gorselHazir[oid] = ist.hash;
        this.baslamaKontrol();
        break;
      }
      case 'ayar': {
        if (oid !== this.hostId) return;
        if (['kapali', 'az', 'cok'].includes(ist.sakaSeviye)) this.olay({ tip: 'ayar', sakaSeviye: ist.sakaSeviye });
        break;
      }
      case 'dondur':
        this.dondurIsle(oid, ist.g);
        break;
      default:
        if (this.sakaHost && AYARLAR.saka.tuslarAcik) this.sakaHost.istek(oid, ist);
    }
  }

  // Karara bağlanmamış ve henüz bırakılmamış tutma isteği var mı? (bırakılmış olan, karar anında
  // tutulup hemen bırakılır; oyuncu bu arada başka parçaya tıklayabilir)
  bekleyenTalebi(oid) {
    for (const liste of this.bekleyenTut.values()) if (liste.some((t) => t.oid === oid && !t.birak)) return true;
    return false;
  }

  tutKarar(gid) {
    const liste = this.bekleyenTut.get(gid);
    if (!liste) return;
    this.bekleyenTut.delete(gid);
    liste.sort((a, b) => a.ts - b.ts || (a.oid < b.oid ? -1 : 1));
    let verildi = false;
    for (const t of liste) {
      const g = this.durum.gruplar[gid];
      const gecerli =
        !verildi && this.durum.asama === 'oyun' && g && g.t === null && !g.o && this.durum.oyuncular[t.oid]?.bagli && this.tuttugu(t.oid) === null;
      if (gecerli) {
        this.tutVer(t);
        verildi = true;
      } else this.ozel(t.oid, { t: 'ret', no: t.ist.no, g: gid });
    }
  }

  // Misafir saniyede bir "elimde şu var" der. Host'a göre bir parçayı tutuyor ama kendisi
  // tutmadığını söylüyorsa (ve o tutmayı görmüşse) parça serbest bırakılır: kimsede kilitli kalmaz.
  tutmaRaporu(oid, g, sira) {
    if (typeof sira !== 'number') return;
    for (const k of Object.keys(this.durum.gruplar)) {
      const gid = Number(k);
      const gr = this.durum.gruplar[gid];
      if (gr.t !== oid || gid === g) continue;
      if ((this.tutulduSira[gid] || 0) > sira) continue;
      if (this.sakaHost) this.sakaHost.grupBirakildi(gid);
      this.olay({ tip: 'serbest', g: gid, x: yuvarla(gr.x), y: yuvarla(gr.y) });
    }
  }

  tutVer(t) {
    const { oid, ist } = t;
    this.olay({ tip: 'tutuldu', g: ist.g, o: oid, no: ist.no, ox: yuvarla(ist.ox), oy: yuvarla(ist.oy) });
    if (t.birak) this.birakIsle(oid, ist.g, t.birak.x, t.birak.y);
  }

  birakIsle(oid, gid, bx, by) {
    const d = this.durum;
    // grubun ortası masanın dışına çıkmasın (döndürülmüş grupta da)
    const m = d.yapboz.masa;
    const g0 = d.gruplar[gid];
    const [cx, cy] = grupOrtasi(d.yapboz, g0);
    const [rx, ry] = dondur(g0.a || 0, cx, cy);
    const px = Math.min(Math.max(bx + rx, m.x), m.x + m.w);
    const py = Math.min(Math.max(by + ry, m.y), m.y + m.h);
    const x = px - rx;
    const y = py - ry;
    if (this.sakaHost) this.sakaHost.grupBirakildi(gid);
    const s = birakmaSonucu(d, gid, yuvarla(x), yuvarla(y));
    this.olay({ tip: 'birakildi', g: gid, ...s });
    if (hepsiOturdu(d)) this.olay({ tip: 'asama', asama: 'bitti' });
  }

  // Grubu 90° saat yönünde döndür. Tutan, tuttuğu grubu elinin etrafında; boştaki grubu herkes
  // kendi ortası etrafında döndürebilir. Oturmuş ya da başkasının tuttuğu grup dönmez.
  dondurIsle(oid, gid) {
    const d = this.durum;
    const g = d.gruplar[gid];
    if (d.asama !== 'oyun' || !g || g.o || g.r) return;
    if (g.t !== null && g.t !== oid) return;
    const a = g.a || 0;
    const a2 = (a + 1) % 4;
    if (g.t === oid) {
      const hx = g.x + g.ox;
      const hy = g.y + g.oy;
      const [ox, oy] = dondur(1, g.ox, g.oy);
      this.olay({ tip: 'dondu', g: gid, o: oid, a: a2, x: yuvarla(hx - ox), y: yuvarla(hy - oy), ox: yuvarla(ox), oy: yuvarla(oy) });
      return;
    }
    const [cx, cy] = grupOrtasi(d.yapboz, g);
    const [px, py] = dondur(a, cx, cy);
    const [qx, qy] = dondur(a2, cx, cy);
    this.olay({ tip: 'dondu', g: gid, o: oid, a: a2, x: yuvarla(g.x + px - qx), y: yuvarla(g.y + py - qy) });
  }

  // Elin konumu: tutulan grup bu konuma bağlı (anlık, olay değil)
  elGuncelle(oid, x, y) {
    if (!sonlu(x) || !sonlu(y)) return;
    if (this.sakaHost) this.sakaHost.elGuncelle(oid, x, y);
    const gid = this.tuttugu(oid);
    if (gid === null) return;
    const g = this.durum.gruplar[gid];
    g.x = x - g.ox;
    g.y = y - g.oy;
  }

  yeniYapboz({ tohum, sutun, satir, gen, yuk, gorselHash, adet, donuk }) {
    const kur = yapbozKur({ tohum, sutun, satir, gen, yuk, gorselHash, adet, donuk });
    this.gorselHazir = {};
    this.bekleyenTut.clear();
    if (gorselHash) this.gorselHazir[this.hostId] = gorselHash;
    this.olay({
      tip: 'yapboz',
      yapboz: kur.yapboz,
      gruplar: kur.gruplar,
      parcaGrup: kur.parcaGrup,
      yapbozNo: this.durum.yapbozNo + 1,
      asama: gorselHash ? 'aktarim' : 'oyun',
    });
    this.baslamaKontrol();
  }

  baslamaKontrol() {
    const d = this.durum;
    if (d.asama !== 'aktarim') return;
    const bagli = Object.keys(d.oyuncular).filter((k) => d.oyuncular[k].bagli);
    // en az iki kişi ve herkesin görseli hazır
    if (bagli.length >= 2 && bagli.every((k) => this.oyuncuHazirMi(k))) this.olay({ tip: 'asama', asama: 'oyun' });
  }

  anlikDurum() {
    return kopya(this.durum);
  }
}
