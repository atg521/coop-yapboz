// Oyuncunun kendi tarafı (host da bir oyuncudur).
// Host'tan gelen olayları uygular, kendi tutmasını iyimser gösterir.

import { bosDurum, olayUygula, kopya, dondur, gecenSure, sahipKilidi } from './durum.js';
import { AYARLAR } from '../ayarlar.js';

export class Oturum {
  // gonder(mesaj): istekleri host'a yollar (host'ta doğrudan HostMantik'e gider)
  // zamanDamgasi(): host saatine göre şimdi (tutma yarışını adil karara bağlamak için)
  // yerelSaat(): bırakma hızını ölçmek için (ms)
  constructor({ oyuncuId, gonder, olayDinle, zamanDamgasi, yerelSaat }) {
    this.oyuncuId = oyuncuId;
    this.yerelSaat = yerelSaat || (() => (globalThis.performance ? performance.now() : Date.now()));
    this.elIzi = []; // son imleç örnekleri [{ t, x, y }] (bırakma hızı için)
    this.elBoyu = null; // elin ekrandaki boyu, dünya biriminde (ekran söyler)
    this.zamanDamgasi = zamanDamgasi || (() => 0);
    this.gonder = gonder;
    this.olayDinle = olayDinle || (() => {});
    this.durum = bosDurum();
    this.tutma = null; // { g, no, ox, oy, onayli, don }  don: host'a gidip dönmesi beklenen döndürme sayısı
    this.birakilan = {}; // gid -> {x, y}  host cevabı gelene kadar gösterilecek yer
    this.el = { x: 0, y: 0 };
    this.istekNo = 0;
    this.birakGiden = new Set(); // onaylanmadan bırakılan tutma istekleri
    this.eksikOlay = false;
    this.donBekleyen = new Map(); // gid -> zaman  (boştaki grubu döndürme isteği yolda)
  }

  durumAl(d) {
    this.durum = kopya(d);
    this.eksikOlay = false;
    this.birakilan = {};
    if (this.tutma) {
      const g = this.durum.gruplar[this.tutma.g];
      if (!g || (g.t !== this.oyuncuId && g.t2 !== this.oyuncuId)) this.tutma = null;
      else {
        const ikinci = g.t2 === this.oyuncuId;
        this.tutma.onayli = true;
        this.tutma.ox = ikinci ? g.ox2 : g.ox;
        this.tutma.oy = ikinci ? g.oy2 : g.oy;
        this.tutma.don = 0;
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
      if (g.t !== this.oyuncuId && g.t2 !== this.oyuncuId) {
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
        } else if (t && t.g === o.g && !t.onayli && AYARLAR.eller.ikiElTutma) {
          // aynı anda bastık, başkası önce tuttu: isteğim ikinci el olarak işlenecek (ya da reddedilecek)
        } else if (t && t.g === o.g) this.tutma = null;
        break;
      case 'tutuldu2':
        if (o.o === this.oyuncuId) {
          if (t && t.g === o.g && t.no === o.no) {
            t.onayli = true;
            t.ox = o.ox;
            t.oy = o.oy;
          }
          this.birakGiden.delete(o.no);
        }
        break;
      case 'elCekti':
        if (o.o === this.oyuncuId) {
          // bıraktım ya da çekiştirmede kaybettim
          if (t && t.g === o.g && t.onayli) this.tutma = null;
          delete this.birakilan[o.g];
        } else if (o.t === this.oyuncuId && t && t.g === o.g) {
          t.ox = o.ox;
          t.oy = o.oy;
        }
        break;
      case 'carpma':
        delete this.birakilan[o.g];
        if (t && t.g === o.g && t.onayli) {
          if (o.kalan === this.oyuncuId) {
            t.ox = o.ox;
            t.oy = o.oy;
          } else if (o.h === this.oyuncuId) this.tutma = null;
        }
        break;
      case 'birakildi':
        for (const b of o.birlesen) delete this.birakilan[b];
        if (t && t.onayli && o.birlesen.includes(t.g)) this.tutma = null;
        break;
      case 'serbest':
      case 'kaydir':
      case 'dusurdu':
        delete this.birakilan[o.g];
        if (t && t.g === o.g && t.onayli) this.tutma = null;
        break;
      case 'top':
        if (o.h === 'atis') {
          delete this.birakilan[o.g];
          if (t && t.g === o.g) this.tutma = null;
        }
        break;
      case 'muz':
        // muz kabuğunda kayan elin parçası elinden kaçtı
        if (o.h === 'kaydi') {
          delete this.birakilan[o.g];
          if (t && t.g === o.g) this.tutma = null;
        }
        break;
      case 'zorla':
      case 'firladi':
      case 'saklandi':
      case 'cikti':
        delete this.birakilan[o.g];
        if (t && t.g === o.g) this.tutma = null;
        break;
      case 'sure':
        // durunca elimdeki (henüz onaylanmamış) tutma da biter
        if (o.sure && o.sure.durdu && t && !t.onayli) this.tutma = null;
        break;
      case 'yapboz':
        this.tutma = null;
        this.birakilan = {};
        this.donBekleyen.clear();
        break;
      case 'dondu':
        if (o.o === this.oyuncuId) this.donBekleyen.delete(o.g);
        if (t && t.g === o.g && o.ox !== undefined && o.o === this.oyuncuId) {
          t.ox = o.ox;
          t.oy = o.oy;
          t.don = Math.max(0, (t.don || 0) - 1);
        }
        if (this.birakilan[o.g]) this.birakilan[o.g].donSayi = Math.max(0, (this.birakilan[o.g].donSayi || 0) - 1);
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
  // konum: grubun ekranda göründüğü öteleme (verilmezse durumdaki)
  tut(gid, hx, hy, konum) {
    const d = this.durum;
    if (this.tutma || d.asama !== 'oyun') return false;
    if (d.sure && d.sure.durdu) return false;
    const g = d.gruplar[gid];
    if (!g || g.o || g.s || g.k) return false; // k: kaplumbağanın sırtında
    // eğreti duran parça tutulmaz: değen el onu fırlatır (host karar verir)
    if (g.zr) {
      this.gonder({ t: 'istek', ist: { tur: 'tut', g: gid, no: ++this.istekNo, ox: hx - g.x, oy: hy - g.y, ts: Math.round(this.zamanDamgasi()), yn: d.yapbozNo } });
      return false;
    }
    // paylaşılmış parçalar: arkadaşının parçası tutulmaz; host'a "istedim" denir (iki ekranda gösterilir)
    if (sahipKilidi(d, this.oyuncuId, gid)) {
      this.istekGonder({ tur: 'iste', g: gid });
      return false;
    }
    // başkası tutuyorsa ikinci el olarak tutunulur (yer yoksa olmaz)
    if (g.t !== null && (g.t === this.oyuncuId || g.t2 !== null || g.r)) return false;
    // döndürme isteği yoldaysa (bir saniyeden kısa süredir) bekle: konumu değişecek
    const db = this.donBekleyen.get(gid);
    if (db !== undefined && this.zamanDamgasi() - db < 1000) return false;
    const no = ++this.istekNo;
    // tutma noktası, grubun şu an göründüğü yere göre (başkasının elindeyse onun eline göre)
    const k = konum || (g.t !== null ? { x: g.x, y: g.y } : g);
    const ox = hx - k.x;
    const oy = hy - k.y;
    this.tutma = { g: gid, no, ox, oy, onayli: false, don: 0 };
    delete this.birakilan[gid];
    this.gonder({ t: 'istek', ist: { tur: 'tut', g: gid, no, ox, oy, ts: Math.round(this.zamanDamgasi()), yn: d.yapbozNo } });
    return true;
  }

  // Tutulan grubun elden uzaklığı ve açısı, yoldaki döndürmeler dahil
  tutmaGorunumu() {
    const t = this.tutma;
    if (!t) return null;
    const g = this.durum.gruplar[t.g];
    const k = t.don || 0;
    const [ox, oy] = dondur(k, t.ox, t.oy);
    return { ox, oy, a: (((g && g.a) || 0) + k) % 4 };
  }

  // Grubu 90° döndür. Tuttuğum grup elimin etrafında hemen döner (host onaylar).
  dondur(gid) {
    const d = this.durum;
    if (d.asama !== 'oyun') return false;
    const g = d.gruplar[gid];
    if (!g || g.o || g.r) return false;
    if (g.t2 !== null) return false; // iki elle tutulan grup dönmez
    if (this.tutma && this.tutma.g === gid) {
      if (!this.tutma.onayli) return false;
      this.tutma.don = (this.tutma.don || 0) + 1;
    } else {
      if (g.t !== null || this.tutma) return false;
      this.donBekleyen.set(gid, this.zamanDamgasi());
    }
    this.istekGonder({ tur: 'dondur', g: gid });
    return true;
  }

  // yer: bırakılan yer (ağır grubun geriden gelen çizim yeri); verilmezse el - tutma noktası
  // sakla: tek parçayı koluma saklamayı dene (host uygun bulmazsa normal bırakılır)
  birak(yer, sakla = false) {
    const t = this.tutma;
    if (!t) return null;
    // eline yapışık parça bırakılmaz (arkadaşı tutunca kurtulur)
    const gy = this.durum.gruplar[t.g];
    if (gy && gy.yp === this.oyuncuId && t.onayli) return null;
    const gr = this.tutmaGorunumu();
    const g0 = this.durum.gruplar[t.g];
    const x = Math.round((yer ? yer.x : this.el.x - gr.ox) * 1000) / 1000;
    const y = Math.round((yer ? yer.y : this.el.y - gr.oy) * 1000) / 1000;
    this.tutma = null;
    if (!t.onayli) this.birakGiden.add(t.no);
    // iki elle tutuluyorsa grup öbür elde kalır: bıraktığım yer gösterilmez
    const ikiEl = g0 && g0.t2 !== null && t.onayli;
    if (!ikiEl) this.birakilan[t.g] = { x, y, a: gr.a, donSayi: t.don || 0 };
    const ist = { tur: sakla && t.onayli ? 'sakla' : 'birak', g: t.g, x, y, yn: this.durum.yapbozNo };
    const h = ist.tur === 'birak' ? this.birakmaHizi() : { vx: 0, vy: 0 };
    if (h.vx || h.vy) {
      ist.vx = Math.round(h.vx);
      ist.vy = Math.round(h.vy);
    }
    this.gonder({ t: 'istek', ist });
    return { g: t.g, x, y };
  }

  // geçen süre (ms), host saatiyle
  sureMs() {
    return gecenSure(this.durum.sure, this.zamanDamgasi());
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
    const t = this.yerelSaat();
    const iz = this.elIzi;
    iz.push({ t, x, y });
    while (iz.length > 2 && iz[0].t < t - 250) iz.shift();
  }

  // Bırakma anındaki el hızı (dünya/sn), son imleç örneklerinden. Bırakmadan önce durduysa, örnek
  // azsa ya da son hareket bir sıçramaysa (ışınlanma, dokunmatikte yeni dokunuş) sıfır.
  birakmaHizi() {
    const simdi = this.yerelSaat();
    let iz = this.elIzi.filter((p) => p.t >= simdi - 150);
    // sıçrama: ondan öncesine bakılmaz
    const yb = this.durum.yapboz;
    const sicrama = 3 * (this.elBoyu || (yb ? yb.s * 0.9 : 100));
    for (let i = iz.length - 1; i > 0; i--) {
      if (Math.hypot(iz[i].x - iz[i - 1].x, iz[i].y - iz[i - 1].y) > sicrama) {
        iz = iz.slice(i);
        break;
      }
    }
    if (iz.length < 2) return { vx: 0, vy: 0 };
    const son = iz[iz.length - 1];
    // el bırakmadan önce durduysa (son örnek eski) sıfır
    if (simdi - son.t > 60) return { vx: 0, vy: 0 };
    // ölçüm: son 100 ms (örnek seyrekse en çok 150 ms), en az 25 ms'lik hareket
    let ilk = iz[0];
    for (const p of iz) {
      if (son.t - p.t <= 100) {
        ilk = p;
        break;
      }
    }
    if (ilk === son) ilk = iz[iz.length - 2];
    const dt = (son.t - ilk.t) / 1000;
    if (dt < 0.025) return { vx: 0, vy: 0 };
    // yavaşladıysa (son 40 ms, ölçülen hızın %15'inden yavaş) sıfır
    const yakin = iz.filter((p) => p.t >= son.t - 40);
    if (yakin.length >= 2) {
      const a = yakin[0];
      const dt2 = (son.t - a.t) / 1000;
      if (dt2 > 0.01 && Math.hypot(son.x - a.x, son.y - a.y) / dt2 < (0.15 * Math.hypot(son.x - ilk.x, son.y - ilk.y)) / dt) return { vx: 0, vy: 0 };
      // yavaşlayarak bırakılan parça (yerine koyarken el yavaşlar): hız son 40 ms'deki kadar sayılır,
      // böylece normal bırakış kazara fırlatmaya dönmez
      if (dt2 > 0.01) {
        const v = Math.hypot(son.x - ilk.x, son.y - ilk.y) / dt;
        const v2 = Math.hypot(son.x - a.x, son.y - a.y) / dt2;
        if (v2 < v) {
          const k = v2 / v;
          return { vx: ((son.x - ilk.x) / dt) * k, vy: ((son.y - ilk.y) / dt) * k };
        }
      }
    }
    return { vx: (son.x - ilk.x) / dt, vy: (son.y - ilk.y) / dt };
  }

  // Çizim için grubun öteleme değeri. uzakEl(oyuncuId) -> {x,y} | null
  grupKonumu(gid, uzakEl) {
    const g = this.durum.gruplar[gid];
    if (!g) return null;
    const a = g.a || 0;
    // iki elle: iki elin istediği yerlerin ortası (benimki hemen, karşınınki ara değerli)
    if (g.t2 !== null && g.t !== null) {
      const benimMi = this.tutma && this.tutma.g === gid && this.tutma.onayli;
      const yerler = [];
      for (const [h, ox, oy] of [
        [g.t, g.ox, g.oy],
        [g.t2, g.ox2, g.oy2],
      ]) {
        if (h === this.oyuncuId) {
          if (benimMi) yerler.push({ x: this.el.x - ox, y: this.el.y - oy });
        } else {
          const e = uzakEl ? uzakEl(h) : null;
          if (e) yerler.push({ x: e.x - ox, y: e.y - oy });
        }
      }
      // bıraktıysam yalnız karşınınki
      if (yerler.length) {
        const x = yerler.reduce((t, p) => t + p.x, 0) / yerler.length;
        const y = yerler.reduce((t, p) => t + p.y, 0) / yerler.length;
        return { x, y, a, tutan: benimMi ? this.oyuncuId : g.t === this.oyuncuId ? g.t2 : g.t, ikiEl: yerler.length === 2 };
      }
      return { x: g.x, y: g.y, a, tutan: g.t };
    }
    // (başkasının tuttuğu gruba ikinci el isteğim yoldaysa grup onun elinde gösterilir)
    if (this.tutma && this.tutma.g === gid && (this.tutma.onayli || g.t === null || g.t === this.oyuncuId)) {
      const gr = this.tutmaGorunumu();
      return { x: this.el.x - gr.ox, y: this.el.y - gr.oy, a: gr.a, tutan: this.oyuncuId };
    }
    const b = this.birakilan[gid];
    // bırakırken yoldaki döndürmeler henüz gelmediyse bıraktığım açıyı göster
    const ba = b ? (b.donSayi ? b.a : a) : a;
    if (b && g.t === null) return { x: b.x, y: b.y, a: ba, tutan: null };
    if (g.t !== null && g.t !== this.oyuncuId) {
      const e = uzakEl ? uzakEl(g.t) : null;
      if (e) return { x: e.x - g.ox, y: e.y - g.oy, a, tutan: g.t };
      return { x: g.x, y: g.y, a, tutan: g.t };
    }
    if (g.t === this.oyuncuId && b) return { x: b.x, y: b.y, a: ba, tutan: null };
    return { x: g.x, y: g.y, a, tutan: g.t };
  }
}
