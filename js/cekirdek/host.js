// Host: tek karar verici. İstekleri sırayla işler, numaralı olay üretir.

import { olayUygula, birakmaSonucu, hepsiOturdu, yapbozKur, kopya, RENKLER, yuvarla, dondur, grupOrtasi } from './durum.js';
import { AYARLAR } from '../ayarlar.js';

const E = AYARLAR.eller;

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
    // 2. aşama: el geçmişi (host saatiyle, zaman hizalı çarpışma için), el boyları, bekleme süreleri
    this.elGecmis = new Map(); // oid -> [{ ts, x, y }]
    this.elBoyu = new Map(); // oid -> el boyu (dünya birimi)
    this.carpmaZamani = new Map(); // oid -> çarpabileceği en erken zaman
    this.temasZamani = new Map(); // "a:b" -> son temas olayı
    this.ayrilma = new Map(); // gid -> ayrı kalmaya başladığı zaman (iki elle tutarken)
    this.tutYasak = new Map(); // "oid:gid" -> bitiş (çekiştirmede kaybeden)
  }

  olay(o) {
    o.sira = this.durum.sira + 1;
    olayUygula(this.durum, o);
    if (o.tip === 'tutuldu' || o.tip === 'tutuldu2' || o.tip === 'elCekti' || (o.tip === 'cekismeSonu' && !o.iptal)) this.tutulduSira[o.g] = o.sira;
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
      // iki elle tutuluyorsa kalan tutmaya devam eder
      if (g.t2 !== null && (g.t === oid || g.t2 === oid)) this.elCek(Number(k), oid, false);
      else if (g.t === oid) this.olay({ tip: 'serbest', g: Number(k), x: yuvarla(g.x), y: yuvarla(g.y) });
    }
    this.elGecmis.delete(oid);
    for (const [gid, liste] of this.bekleyenTut) {
      const kalan = liste.filter((t) => t.oid !== oid);
      if (kalan.length) this.bekleyenTut.set(gid, kalan);
      else this.bekleyenTut.delete(gid);
    }
    if (this.sakaHost) this.sakaHost.oyuncuGitti(oid);
    this.olay({ tip: 'oyuncu', o: oid, bagli: false });
  }

  tuttugu(oid) {
    for (const k of Object.keys(this.durum.gruplar)) {
      const g = this.durum.gruplar[k];
      if (g.t === oid || g.t2 === oid) return Number(k);
    }
    return null;
  }

  tutmaYasakli(oid, gid) {
    const b = this.tutYasak.get(`${oid}:${gid}`);
    return b !== undefined && this.saat() < b;
  }

  ikinciElUygun(oid, gid, ist) {
    const d = this.durum;
    const g = d.gruplar[gid];
    return (
      E.ikiElTutma &&
      d.asama === 'oyun' &&
      g &&
      g.t !== null &&
      g.t !== oid &&
      g.t2 === null &&
      !g.o &&
      !g.r &&
      this.tuttugu(oid) === null &&
      !this.bekleyenTalebi(oid) &&
      this.oyuncuHazirMi(oid) &&
      !this.tutmaYasakli(oid, gid) &&
      sonlu(ist.ox) &&
      sonlu(ist.oy)
    );
  }

  bagliSayisi() {
    return Object.values(this.durum.oyuncular).filter((p) => p.bagli).length;
  }

  // Elin son bilinen yeri ve bir zamandaki yeri (geçmişten ara değer)
  elSon(oid) {
    const g = this.elGecmis.get(oid);
    return g && g.length ? g[g.length - 1] : null;
  }

  elZamaninda(oid, ts) {
    const g = this.elGecmis.get(oid);
    if (!g || !g.length) return null;
    if (ts >= g[g.length - 1].ts) return g[g.length - 1];
    if (ts <= g[0].ts) return g[0];
    for (let i = g.length - 1; i > 0; i--) {
      const a = g[i - 1];
      const b = g[i];
      if (ts >= a.ts) {
        const k = b.ts > a.ts ? (ts - a.ts) / (b.ts - a.ts) : 1;
        return { ts, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      }
    }
    return g[0];
  }

  // el hızı (dünya/sn), son hizPenceresi ms'lik harekete göre
  elHizi(oid, pencere = E.hizPenceresi) {
    const g = this.elGecmis.get(oid);
    if (!g || g.length < 2) return { v: 0, vx: 0, vy: 0 };
    const son = g[g.length - 1];
    if (son.z) return { v: 0, vx: 0, vy: 0 };
    let ilk = son;
    for (let i = g.length - 2; i >= 0; i--) {
      // sıçramanın öncesine bakılmaz: ölçüm sıçramadan sonraki ilk örnekten başlar
      if (g[i + 1].z) break;
      ilk = g[i];
      if (son.ts - g[i].ts >= pencere) break;
    }
    const dt = (son.ts - ilk.ts) / 1000;
    if (dt <= 0) return { v: 0, vx: 0, vy: 0 };
    const vx = (son.x - ilk.x) / dt;
    const vy = (son.y - ilk.y) / dt;
    return { v: Math.hypot(vx, vy), vx, vy };
  }

  elBoyuAl(oid) {
    return this.elBoyu.get(oid) || (this.durum.yapboz ? this.durum.yapboz.s * 0.9 : 100);
  }

  // İki elin istediği konumlar (tutma noktasına göre) ve aradaki ayrılık
  ikiElKonumu(g, ts) {
    const a = ts === undefined ? this.elSon(g.t) : this.elZamaninda(g.t, ts);
    const b = ts === undefined ? this.elSon(g.t2) : this.elZamaninda(g.t2, ts);
    if (!a || !b) return null;
    const p1 = { x: a.x - g.ox, y: a.y - g.oy };
    const p2 = { x: b.x - g.ox2, y: b.y - g.oy2 };
    return { p1, p2, x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2, ayrilik: Math.hypot(p1.x - p2.x, p1.y - p2.y) };
  }

  // İki tutandan biri bırakır. Son parçaysa ve yerindeyse birlikte oturtulur.
  ikiElBirak(oid, gid) {
    const d = this.durum;
    const g = d.gruplar[gid];
    const k = this.ikiElKonumu(g);
    const x = k ? k.x : g.x;
    const y = k ? k.y : g.y;
    const s = birakmaSonucu(d, gid, yuvarla(x), yuvarla(y));
    if (s.oturdu && this.tamamlarMi(s)) {
      this.ayrilma.delete(gid);
      this.olay({ tip: 'birakildi', g: gid, ikiEl: true, ...s });
      if (hepsiOturdu(d)) this.olay({ tip: 'asama', asama: 'bitti' });
      return;
    }
    this.elCek(gid, oid, false);
  }

  // kaybeden (ya da bırakan) elini çeker; kalan tek tutan olur
  elCek(gid, kaybeden, cekisme) {
    const g = this.durum.gruplar[gid];
    const kalan = g.t === kaybeden ? g.t2 : g.t;
    const ox = kalan === g.t ? g.ox : g.ox2;
    const oy = kalan === g.t ? g.oy : g.oy2;
    const e = this.elSon(kalan);
    const x = e ? e.x - ox : g.x;
    const y = e ? e.y - oy : g.y;
    this.ayrilma.delete(gid);
    const o = { tip: 'elCekti', g: gid, o: kaybeden, t: kalan, ox: yuvarla(ox), oy: yuvarla(oy), x: yuvarla(x), y: yuvarla(y) };
    if (cekisme) o.cekisme = true;
    this.olay(o);
  }

  // bu bırakma yapbozu bitirir mi (birleşenler dışında oturmamış grup kalmıyor)
  tamamlarMi(s) {
    const set = new Set(s.birlesen);
    for (const [k, g] of Object.entries(this.durum.gruplar)) if (!set.has(Number(k)) && !g.o) return false;
    return true;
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
        // başkasının tuttuğu gruba ikinci el olarak tutun
        if (g && g.t !== null && g.t !== oid) {
          if (this.ikinciElUygun(oid, ist.g, ist)) this.olay({ tip: 'tutuldu2', g: ist.g, o: oid, no: ist.no, ox: yuvarla(ist.ox), oy: yuvarla(ist.oy) });
          else this.ozel(oid, { t: 'ret', no: ist.no, g: ist.g });
          break;
        }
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
          !this.tutmaYasakli(oid, ist.g) &&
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
        if (!g) return;
        if (g.t2 !== null && (g.t === oid || g.t2 === oid)) {
          this.ikiElBirak(oid, ist.g);
          return;
        }
        if (g.t !== oid) return;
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
      } else if (verildi && !t.birak && g && g.t !== null && this.ikinciElUygun(t.oid, gid, t.ist)) {
        // aynı anda basan ikinci kişi ikinci el olur (çekiştirme hareketten çıkar)
        this.olay({ tip: 'tutuldu2', g: gid, o: t.oid, no: t.ist.no, ox: yuvarla(t.ist.ox), oy: yuvarla(t.ist.oy) });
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
      if ((gr.t !== oid && gr.t2 !== oid) || gid === g) continue;
      if ((this.tutulduSira[gid] || 0) > sira) continue;
      if (gr.t2 !== null) {
        this.elCek(gid, oid, false);
        continue;
      }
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
    // son parça: iki kişi bağlıyken tek elle oturmaz, biraz geri itilir
    if (s.oturdu && E.sonParcaIkiEl && this.bagliSayisi() >= 2 && this.tamamlarMi(s)) {
      const yb = d.yapboz;
      const [cx, cy] = grupOrtasi(yb, g0);
      const [rx, ry] = dondur(g0.a || 0, cx, cy);
      // tahtanın ortasından dışarı doğru it
      let dx = cx - yb.gen / 2;
      let dy = cy - yb.yuk / 2;
      const L = Math.hypot(dx, dy) || 1;
      dx /= L;
      dy /= L;
      const it = E.sonParcaItme * yb.s;
      const ux = Math.min(Math.max(x + rx + dx * it, m.x), m.x + m.w) - rx;
      const uy = Math.min(Math.max(y + ry + dy * it, m.y), m.y + m.h) - ry;
      this.olay({ tip: 'birakildi', g: gid, hedef: gid, hx: yuvarla(ux), hy: yuvarla(uy), birlesen: [gid], oturdu: false, sonParca: true, o: oid });
      return;
    }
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
    if (g.t2 !== null) return; // iki elle tutulan grup dönmez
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
  // ts: elin o konumda olduğu an (host saatiyle; misafir saat farkını hesaplayıp gönderir)
  // boy: elin o oyuncunun ekranındaki boyu, dünya biriminde (çarpışma mesafesi ve hızı için)
  elGuncelle(oid, x, y, ts, boy) {
    if (!sonlu(x) || !sonlu(y)) return;
    if (this.sakaHost) this.sakaHost.elGuncelle(oid, x, y);
    const simdi = this.saat();
    const zaman = sonlu(ts) ? Math.min(simdi, Math.max(simdi - 1000, ts)) : simdi;
    if (sonlu(boy) && boy > 0) this.elBoyu.set(oid, boy);
    let gecmis = this.elGecmis.get(oid);
    if (!gecmis) {
      gecmis = [];
      this.elGecmis.set(oid, gecmis);
    }
    const once = gecmis.length ? gecmis[gecmis.length - 1] : null;
    if (once && zaman < once.ts) return; // sırası karışmış örnek
    // sıçrama: el bir örnekte çok uzağa geçti (dokunmatikte yeni dokunuş, imleç pencereye başka yerden
    // girdi). Bu bir savurma değildir: çarpma sayılmaz, hız ölçümü buradan yeniden başlar.
    const sicrama = !!once && Math.hypot(x - once.x, y - once.y) > E.sicramaMesafesi * this.elBoyuAl(oid);
    gecmis.push({ ts: zaman, x, y, z: sicrama });
    while (gecmis.length > 2 && gecmis[0].ts < zaman - E.elGecmisi) gecmis.shift();
    const gid = this.tuttugu(oid);
    if (gid !== null) {
      const g = this.durum.gruplar[gid];
      if (g.t2 === null) {
        g.x = x - g.ox;
        g.y = y - g.oy;
      } else {
        const k = this.ikiElKonumu(g);
        if (k) {
          g.x = k.x;
          g.y = k.y;
        }
        this.cekismeKontrol(gid, zaman);
      }
    }
    if (once && !sicrama && this.durum.asama === 'oyun') this.carpismaKontrol(oid, once, { ts: zaman, x, y });
  }

  // İki el aynı grubu ayrı yönlere çekiyor mu? Zaman hizalı: iki elin aynı andaki yeri karşılaştırılır.
  cekismeKontrol(gid, ts) {
    const g = this.durum.gruplar[gid];
    const s = this.durum.yapboz.s;
    // iki elin de bilindiği en son an
    const a = this.elSon(g.t);
    const b = this.elSon(g.t2);
    if (!a || !b) return;
    const k = this.ikiElKonumu(g, Math.min(a.ts, b.ts, ts));
    if (!k) return;
    if (k.ayrilik <= E.cekismeAyrilmasi * s) {
      this.ayrilma.delete(gid);
      return;
    }
    const simdi = this.saat();
    const bas = this.ayrilma.get(gid);
    if (bas === undefined) {
      this.ayrilma.set(gid, simdi);
      return;
    }
    if (simdi - bas < E.cekismeSuresi) return;
    // hızlı çeken alır; eşitse ilk tutan
    const v1 = this.elHizi(g.t, 250).v / this.elBoyuAl(g.t);
    const v2 = this.elHizi(g.t2, 250).v / this.elBoyuAl(g.t2);
    const kaybeden = v2 > v1 * 1.05 ? g.t : g.t2;
    this.tutYasak.set(`${kaybeden}:${gid}`, simdi + E.cekismeBeklemesi);
    this.elCek(gid, kaybeden, true);
  }

  // Hızlı gelen el (oid) parça tutan bir ele değdi mi? Elin son hareketi (once -> son), karşı elin
  // aynı andaki yerleriyle karşılaştırılır; iki tarafın gecikmesi farklı olsa da adil olsun diye.
  carpismaKontrol(oid, once, son) {
    const simdi = this.saat();
    if ((this.carpmaZamani.get(oid) || 0) > simdi) return;
    const boyA = this.elBoyuAl(oid);
    const hiz = this.elHizi(oid);
    const hizEl = hiz.v / boyA;
    if (hizEl < E.carpmaHizi * 0.5) return;
    for (const [hedef, p] of Object.entries(this.durum.oyuncular)) {
      if (hedef === oid || !p.bagli || !this.elGecmis.has(hedef)) continue;
      const boyB = this.elBoyuAl(hedef);
      const esik = E.temasMesafesi * (boyA + boyB) * 0.5;
      // hareket parçası üzerinde birkaç noktada, karşı elin o anki yeri
      let enYakin = Infinity;
      for (let i = 0; i <= 4; i++) {
        const k = i / 4;
        const ts = once.ts + (son.ts - once.ts) * k;
        const ax = once.x + (son.x - once.x) * k;
        const ay = once.y + (son.y - once.y) * k;
        const b = this.elZamaninda(hedef, ts);
        if (b) enYakin = Math.min(enYakin, Math.hypot(ax - b.x, ay - b.y));
      }
      if (enYakin > esik) continue;
      const gid = this.tuttugu(hedef);
      const korumali = (this.durum.koruma[hedef] || 0) > simdi;
      if (hizEl >= E.carpmaHizi && gid !== null && !korumali && gid !== this.tuttugu(oid)) {
        this.carpmaUygula(oid, hedef, gid, hiz);
        return;
      }
      // düşürmeyen değme: yalnız el sarsılır (görüntü), ara ara
      const anahtar = `${oid}:${hedef}`;
      if (hizEl >= E.carpmaHizi * 0.5 && (this.temasZamani.get(anahtar) || 0) + 700 < simdi) {
        this.temasZamani.set(anahtar, simdi);
        this.olay({ tip: 'temas', o: oid, h: hedef, guclu: hizEl >= E.carpmaHizi });
      }
    }
  }

  carpmaUygula(oid, hedef, gid, hiz) {
    const d = this.durum;
    const g = d.gruplar[gid];
    const yb = d.yapboz;
    const simdi = this.saat();
    this.carpmaZamani.set(oid, simdi + E.carpmaBeklemesi);
    const v = hiz.v || 1;
    const dx = hiz.vx / v;
    const dy = hiz.vy / v;
    const o = { tip: 'carpma', g: gid, o: oid, h: hedef, dx: yuvarla(dx), dy: yuvarla(dy) };
    if (g.t2 !== null) {
      // iki elle tutuluyordu: çarpılan bırakır, öbürü tutmaya devam eder
      const kalan = g.t === hedef ? g.t2 : g.t;
      const ox = kalan === g.t ? g.ox : g.ox2;
      const oy = kalan === g.t ? g.oy : g.oy2;
      const e = this.elSon(kalan);
      o.kalan = kalan;
      o.ox = yuvarla(ox);
      o.oy = yuvarla(oy);
      o.x = yuvarla(e ? e.x - ox : g.x);
      o.y = yuvarla(e ? e.y - oy : g.y);
      this.ayrilma.delete(gid);
    } else {
      // tek elle tutuluyordu: grup düşer ve çarpma yönünde kayar (masada kalır, oturmaz)
      const kat = Math.min(2, Math.max(1, hiz.v / this.elBoyuAl(oid) / E.carpmaHizi));
      const yol = E.carpmaKaymasi * yb.s * kat;
      const m = yb.masa;
      const [cx, cy] = grupOrtasi(yb, g);
      const [rx, ry] = dondur(g.a || 0, cx, cy);
      o.x = yuvarla(Math.min(Math.max(g.x + rx + dx * yol, m.x), m.x + m.w) - rx);
      o.y = yuvarla(Math.min(Math.max(g.y + ry + dy * yol, m.y), m.y + m.h) - ry);
      if (this.sakaHost) this.sakaHost.grupBirakildi(gid);
    }
    this.olay(o);
    this.olay({ tip: 'koruma', o: hedef, bitis: Math.round(simdi + E.carpmaKorumasi) });
  }

  yeniYapboz({ tohum, sutun, satir, gen, yuk, gorselHash, adet, donuk }) {
    const kur = yapbozKur({ tohum, sutun, satir, gen, yuk, gorselHash, adet, donuk });
    this.gorselHazir = {};
    this.bekleyenTut.clear();
    this.ayrilma.clear();
    this.tutYasak.clear();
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
