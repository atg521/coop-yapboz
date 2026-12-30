// Host: tek karar verici. İstekleri sırayla işler, numaralı olay üretir.

import { olayUygula, birakmaSonucu, hepsiOturdu, yapbozKur, kopya, RENKLER, yuvarla, dondur, grupOrtasi, bosSure, gecenSure, sahipKilidi, sahteGrupMu } from './durum.js';
import { AYARLAR } from '../ayarlar.js';
import { TekrarKaydi, grupAnahtari } from './tekrar.js';
import { balonAn, balonGorunen, balonSiniri } from './balon.js';
import { surprizKur } from './surpriz.js';

const E = AYARLAR.eller;
const F = AYARLAR.firlatma;
const S = AYARLAR.sarsinti;
const Z = AYARLAR.zorla;
const Y = AYARLAR.yorgunluk;
const AY = AYARLAR.ayir;
const SP = AYARLAR.supurme;
const EE = AYARLAR.elele;
const SK = AYARLAR.saklama;
const SN = AYARLAR.sinek;
const OR = AYARLAR.ordek;
const TK = AYARLAR.tekrar;
const BL = AYARLAR.balon;
const YP = AYARLAR.yapis;
const MZ = AYARLAR.muz;
const KG = AYARLAR.kendiliginden;
const TP = AYARLAR.top;
// masaya gelen canlının türüne göre değerler (kelebek ya da karasinek)
const sinekTuru = (tur = SN.tur) => (SN.turler && SN.turler[tur]) || { yuru: 0.45, ucus: [260, 600], kacis: [300, 420], gel: 900, git: 900, vurma: SN.vurma, boy: SN.boy };
const aralikta = (rnd, [a, b]) => a + (b - a) * rnd();

const sonlu = (v) => typeof v === 'number' && Number.isFinite(v);

export class HostMantik {
  // yayinla(olay): olayı herkese (kendisi dahil) dağıtır
  // ozel(oyuncuId, mesaj): tek oyuncuya mesaj
  // zamanla(ms, f): zamanlayıcı. pencere(): aynı anda gelen tutma isteklerini toplama süresi (ms)
  constructor({ durum, saat, yayinla, ozel, hostId, zamanla, pencere, tekrar }) {
    this.durum = durum;
    this.hostId = hostId;
    // varsayılan zamanlayıcı Node'da süreci açık tutmasın (sineğin uzun zamanlayıcıları)
    this.zamanla =
      zamanla ||
      ((ms, f) => {
        const t = setTimeout(f, ms);
        if (t && typeof t.unref === 'function') t.unref();
        return t;
      });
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
    this.kayanlar = new Map(); // gid -> fırlatılıp kayan parça {x0, y0, x1, y1, bas, sure, o}
    this.temasZamani = new Map(); // "a:b" -> son temas olayı
    this.ayrilma = new Map(); // gid -> ayrı kalmaya başladığı zaman (iki elle tutarken)
    this.tutYasak = new Map(); // "oid:gid" -> bitiş (çekiştirmede kaybeden)
    // 3. aşama, 1. paket
    this.beslikZamani = new Map(); // "a|b" -> son beşlik
    this.istemeZamani = new Map(); // oid -> { g, t } arkadaşının parçasını son isteme
    this.durtmeZamani = new Map(); // "a|b" -> son dürtme
    this.sarsintiZamani = -Infinity;
    this.ikiElBaslangic = new Map(); // gid -> ikinci elin tutunduğu an (host saati)
    // 3. aşama, 2. paket
    this.bastirma = new Map(); // oid -> { g, a, x, y, ts, n }  aynı yere arka arkaya bırakma
    this.zorlaSayac = 0; // eğreti oturtma zamanlayıcısının hangi eğretiye ait olduğu
    this.tasima = new Map(); // gid -> { oid, bas, uyarildi }  ağır kısmı tek elle taşıma
    this.zorlaNo = new Map(); // gid -> eğreti oturtmanın numarası (zamanlayıcı eskisini fırlatmasın)
    // 3. aşama, 3. paket
    this.elPoz = new Map(); // oid -> elin son pozu (sahibi söyler: 'gosteren', 'supuren', 'uyuyan'...)
    this.ayirZamani = -Infinity;
    this.supuren = new Map(); // oid -> { bekleyen: Map(g -> {x, y}), son }  avuçla süpürme
    this.eleleAday = null; // { a, b, bas }  yavaşça üst üste duran iki boş el
    this.eleleSon = -Infinity; // son ayrılma (hemen yeniden tutuşmasınlar)
    this.eleleAyrik = new Set(); // "a|b": bu iki el ayrı görüldü (üst üste başlayan eller tutuşmuş sayılmasın)
    this.sakliNo = 0; // saklı parça denetiminin zamanlayıcısı
    this.sakliZaman = new Map(); // oid -> saklama anı
    this.sallama = new Map(); // oid -> { yon, sayi, ts }  saklayanın elini sallaması
    this.sinek = null; // { x, y, no, hareketBitis, omurBitis, tepki }
    this.sinekNo = 0;
    this.ordekNo = 0;
    // hızlı tekrar kaydı (sayfa yenilendiyse ya da yarım kalana dönüldüyse kaldığı yerden)
    this.tekrarKaydi = new TekrarKaydi(tekrar);
    this.tekrarNo = 0;
    this.balon = null; // { b, an, no, gelis, vur: Map oid -> son vuruş }
    this.balonNo = 0;
    this.top = null; // { no, x, y, a, son: son atış, el: Map oid -> { bas, son } }
    this.topNo = 0;
    this.rnd = Math.random;
    this.srnd = Math.random; // 3. paket (sinek, saklama): öteki rastgelelerin sırasını bozmasın
  }

  // kendiliğinden gelenlerden (hayvan, ördek, balon, top...) şu an masada olanların sayısı
  kendiSayisi() {
    const d = this.durum;
    return (d.sinek ? 1 : 0) + (d.ordek ? 1 : 0) + (d.balon || this.balon ? 1 : 0) + (d.top ? 1 : 0) + (d.surpriz ? 1 : 0);
  }

  // kendiliğinden yeni bir şey gelebilir mi: aynı anda en çok bir tane, biri gidince bir süre boşluk
  kendiBos() {
    return this.kendiSayisi() === 0 && this.saat() - (this.kendiSon ?? -Infinity) >= KG.bosluk;
  }

  olay(o) {
    o.sira = this.durum.sira + 1;
    const kendiOnce = this.kendiSayisi();
    olayUygula(this.durum, o);
    if (this.kendiSayisi() < kendiOnce) this.kendiSon = this.saat();
    if (o.tip === 'tutuldu2') this.ikiElBaslangic.set(o.g, this.saat());
    if (o.tip === 'tutuldu' || o.tip === 'tutuldu2' || o.tip === 'elCekti' || (o.tip === 'cekismeSonu' && !o.iptal)) this.tutulduSira[o.g] = o.sira;
    this.yayinla(o);
    // sonra: bu olaya bağlı yeni olaylar (süre) yayından sonra gelsin, sıra bozulmasın
    this.olaySonrasi(o);
    return o;
  }

  // olaydan sonra host'un kendi defterleri: süreyi başlat/durdur, ağır kısım taşıma süresi
  olaySonrasi(o) {
    const d = this.durum;
    this.surprizOlaySonrasi(o);
    if (o.tip === 'yapboz') {
      this.tekrarNo++;
      this.tekrarKaydi.sifirla();
      this.balon = null;
      this.balonNo++;
      this.top = null;
      this.topNo++;
    }
    if ((o.tip === 'yapboz' && o.asama === 'oyun') || (o.tip === 'asama' && o.asama === 'oyun' && d.sure && d.sure.basla === null && !d.sure.durdu && !d.sure.bitti)) {
      this.bastirma.clear();
      this.tasima.clear();
      this.olay({ tip: 'sure', sure: { ...bosSure(), birikmis: (d.sure && d.sure.birikmis) || 0, basla: Math.round(this.saat()), duvar: Date.now() } });
      this.sinekPlanla(aralikta(this.srnd, SN.ilk));
      this.ordekPlanla(aralikta(this.srnd, OR.ilk));
      this.balonPlanla(aralikta(this.srnd, BL.ilk));
      this.topPlanla(aralikta(this.srnd, TP.ilk));
      this.tekrarPlanla();
      return;
    }
    if (o.tip === 'asama' && o.asama === 'bitti' && d.sure && !d.sure.bitti) {
      this.olay({ tip: 'sure', sure: { ...d.sure, birikmis: Math.round(gecenSure(d.sure, this.saat())), basla: null, bitti: true } });
      this.tekrarBitir();
      return;
    }
    if (o.tip === 'yapboz') {
      this.bastirma.clear();
      this.tasima.clear();
      this.supuren.clear();
      this.eleleAday = null;
      this.sallama.clear();
      this.sinek = null;
      this.sinekNo++;
    }
    // el ele tutuşan biri parça tutunca eller ayrılır
    if ((o.tip === 'tutuldu' || o.tip === 'tutuldu2') && d.elele && d.elele.includes(o.o)) this.eleleBitir('tuttu');
    // yalnız saklı parçalar kaldıysa (ya da çok az parça) koldakiler masaya döner: oyun kilitlenmez
    if (o.tip === 'birakildi' && o.oturdu) this.sakliKalanKontrol();
    // ağır kısım: tek elle tutulduğu andan sayılır; ikinci el ya da bırakma sayacı siler
    const agir = (g) => g && g.p.length >= Y.enAzParca;
    switch (o.tip) {
      case 'tutuldu':
        if (agir(d.gruplar[o.g])) this.tasima.set(o.g, { oid: o.o, bas: this.saat(), uyarildi: false });
        this.yapisDenetle(o);
        break;
      case 'elCekti':
      case 'cekismeSonu':
        if (agir(d.gruplar[o.g]) && d.gruplar[o.g].t !== null && d.gruplar[o.g].t2 === null) this.tasima.set(o.g, { oid: d.gruplar[o.g].t, bas: this.saat(), uyarildi: false });
        break;
      case 'carpma':
        if (o.kalan && agir(d.gruplar[o.g])) this.tasima.set(o.g, { oid: o.kalan, bas: this.saat(), uyarildi: false });
        else this.tasima.delete(o.g);
        break;
      case 'tutuldu2':
        this.tasima.delete(o.g);
        // yapışık parçayı arkadaşı da tuttu: el kurtulur
        if (d.gruplar[o.g] && d.gruplar[o.g].yp && d.gruplar[o.g].yp !== o.o) this.olay({ tip: 'yapis', h: 'kurtuldu', g: o.g, o: d.gruplar[o.g].yp, k: o.o });
        break;
      case 'serbest':
      case 'dusurdu':
      case 'kaydir':
        this.tasima.delete(o.g);
        break;
      case 'birakildi':
        for (const b of o.birlesen) this.tasima.delete(b);
        break;
      default:
        break;
    }
  }

  // --- süre ve durdurma ---
  durdur(oid) {
    const d = this.durum;
    if (d.asama !== 'oyun' || !d.sure || d.sure.durdu || d.sure.bitti) return;
    // tutulan parçalar olduğu yere bırakılır, eğreti parçalar fırlar: dururken hiçbir parça oynamaz
    for (const [k, g] of Object.entries(d.gruplar)) {
      const gid = Number(k);
      if (g.t !== null) this.olay({ tip: 'serbest', g: gid, x: yuvarla(g.x), y: yuvarla(g.y) });
    }
    for (const k of Object.keys(d.gruplar)) if (d.gruplar[k].zr) this.zorlaFirlat(Number(k), 'durdu');
    for (const [gid, liste] of this.bekleyenTut) {
      for (const t of liste) this.ozel(t.oid, { t: 'ret', no: t.ist.no, g: gid });
    }
    this.bekleyenTut.clear();
    this.bastirma.clear();
    this.supuren.clear();
    if (this.sinek) this.sinekGit();
    this.olay({ tip: 'sure', o: oid, sure: { ...d.sure, birikmis: Math.round(gecenSure(d.sure, this.saat())), basla: null, durdu: true } });
  }

  devam(oid) {
    const d = this.durum;
    if (d.asama !== 'oyun' || !d.sure || !d.sure.durdu) return;
    this.olay({ tip: 'sure', o: oid, sure: { ...d.sure, basla: Math.round(this.saat()), duvar: Date.now(), durdu: false } });
  }

  durduMu() {
    return !!(this.durum.sure && this.durum.sure.durdu);
  }

  // Host sayfası yenilenince: süre çalışıyorsa kapalı kaldığı süre de sayılır, yeni saatle sürer.
  // Eğreti parçaların zamanlayıcısı kaybolduğu için eğretilik kalkar.
  yenilemeSonrasi() {
    const d = this.durum;
    if (!d.sure) d.sure = bosSure();
    const s = d.sure;
    if (s.basla !== null) {
      const ara = typeof s.duvar === 'number' ? Math.max(0, Math.min(6 * 3600e3, Date.now() - s.duvar)) : 0;
      s.birikmis = Math.round(s.birikmis + ara);
      s.basla = Math.round(this.saat());
      s.duvar = Date.now();
    }
    for (const g of Object.values(d.gruplar)) {
      if (g.zr) g.zr = null;
      // saklı parçanın zamanlayıcısı da kayboldu: parça saklandığı yerde masaya döner
      if (g.s) g.s = null;
    }
    d.elele = null;
    d.eleleAcan = null;
    d.sinek = null;
    // ortak şarkı: kısa bir kopukluktan sonra çalmaya devam eder (yeni saatle), uzunsa durur
    if (d.sarki && d.sarki.oynuyor) {
      const ara = typeof d.sarki.duvar === 'number' ? Date.now() - d.sarki.duvar : Infinity;
      if (ara >= 0 && ara < 10 * 60e3) d.sarki = { ...d.sarki, konum: Math.round((d.sarki.konum + ara / 1000) * 100) / 100, an: Math.round(this.saat()), duvar: Date.now() };
      else d.sarki = { ...d.sarki, oynuyor: false };
    }
    if (d.asama === 'oyun') this.sinekPlanla(aralikta(this.srnd, SN.ilk));
    // yenilemeden önce masada olan ördek kalmaz (zamanlayıcısı gitti)
    if (d.ordek) this.olay({ tip: 'ordek', h: 'git', sure: 0 });
    if (d.asama === 'oyun') this.ordekPlanla(aralikta(this.srnd, OR.ilk));
    if (d.asama === 'oyun') this.tekrarPlanla();
    // balonun zamanlayıcısı da gitti: masadan kalkar, sonra yine gelir
    if (d.balon) this.olay({ tip: 'balon', h: 'git', sure: 0 });
    if (d.asama === 'oyun') this.balonPlanla(aralikta(this.srnd, BL.ilk));
    if (d.top) this.olay({ tip: 'top', h: 'git', sure: 0 });
    this.surprizYenileme();
    if (d.asama === 'oyun') this.topPlanla(aralikta(this.srnd, TP.ilk));
  }

  // --- hızlı tekrar: oyun sürerken her TK.ara ms'de bir masanın ve ellerin hâli kayda (değişen kısmı) ---
  tekrarPlanla() {
    if (!TK.acik) return;
    const no = ++this.tekrarNo;
    if (!this.tekrarKaydi.kare.length) this.tekrarOrnek(true);
    const adim = () => {
      if (no !== this.tekrarNo || this.durum.asama !== 'oyun') return;
      this.tekrarOrnek(false);
      this.zamanla(TK.ara, adim);
    };
    this.zamanla(TK.ara, adim);
  }

  tekrarOrnek(zorla) {
    const d = this.durum;
    if (!d.yapboz) return;
    const gruplar = [];
    for (const g of Object.values(d.gruplar)) {
      if (g.s) continue; // kolda saklı: masada görünmez
      // tutulan grup elin yerinde (iki elle tutulursa iki elin ortasında)
      const yerler = [];
      for (const [h, ox, oy] of [
        [g.t, g.ox, g.oy],
        [g.t2, g.ox2, g.oy2],
      ]) {
        if (h === null || h === undefined) continue;
        const e = this.elSon(h);
        if (e && sonlu(ox) && sonlu(oy)) yerler.push([e.x - ox, e.y - oy]);
      }
      const x = yerler.length ? yerler.reduce((t, p) => t + p[0], 0) / yerler.length : g.x;
      const y = yerler.length ? yerler.reduce((t, p) => t + p[1], 0) / yerler.length : g.y;
      gruplar.push({ k: grupAnahtari(g), p: g.p, x, y, a: g.a || 0, o: g.o });
    }
    const eller = [];
    for (const [oid, p] of Object.entries(d.oyuncular)) {
      if (!p.bagli || typeof p.yer !== 'number') continue;
      const e = this.elSon(oid);
      if (!e) continue;
      eller[p.yer] = { x: e.x, y: e.y, tut: this.tuttugu(oid) !== null };
      if (p.renk) this.tekrarKaydi.renk[p.yer] = p.renk;
    }
    for (let i = 0; i < eller.length; i++) if (!eller[i]) eller[i] = null;
    this.tekrarKaydi.ornek(gruplar, eller, this.saat(), zorla);
  }

  // yapboz bitti: son hâli de kaydet, kaydı iki ekrana gönder
  tekrarBitir() {
    this.tekrarNo++;
    if (!TK.acik || !this.tekrarKaydi.kare.length) return;
    this.tekrarOrnek(true);
    if (this.tekrarKaydi.kare.length < 2) return;
    this.olay({ tip: 'tekrar', kayit: this.tekrarKaydi.disa() });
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
    this.sakliDusur(oid, 'gitti');
    if (this.durum.elele && this.durum.elele.includes(oid)) this.eleleBitir('gitti');
    this.supuren.delete(oid);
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

  // arkadaşının parçasını tutmaya çalıştı: iki ekranda o parça kısa zıplar, ikisine de yazı çıkar.
  // Aynı oyuncu için ara ara (art arda basınca yazı ve zıplama yığılmasın).
  istedi(oid, gid) {
    const simdi = this.saat();
    const son = this.istemeZamani.get(oid);
    if (son && son.g === gid && simdi - son.t < AYARLAR.paylasim.istemeBeklemesi) return;
    this.istemeZamani.set(oid, { g: gid, t: simdi });
    this.olay({ tip: 'istedi', g: gid, o: oid });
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
  // an: bu zamandaki hız (verilmezse son örnekteki)
  elHizi(oid, pencere = E.hizPenceresi, an) {
    let g = this.elGecmis.get(oid);
    if (!g || g.length < 2) return { v: 0, vx: 0, vy: 0 };
    if (an !== undefined && an < g[g.length - 1].ts) {
      const i = g.findIndex((p) => p.ts > an);
      g = g.slice(0, Math.max(1, i));
      if (g.length < 2) return { v: 0, vx: 0, vy: 0 };
    }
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
    for (const [k, g] of Object.entries(this.durum.gruplar)) if (!set.has(Number(k)) && !g.o && !sahteGrupMu(this.durum, g)) return false;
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
    if (ist.yn !== undefined && ist.yn !== d.yapbozNo && ist.tur !== 'gorselHazir' && ist.tur !== 'gorselHata' && ist.tur !== 'ayar' && !String(ist.tur).startsWith('sarki')) {
      if (ist.tur === 'tut') this.ozel(oid, { t: 'ret', no: ist.no, g: ist.g });
      return;
    }
    switch (ist.tur) {
      case 'tut': {
        const g = d.gruplar[ist.g];
        if (this.durduMu()) {
          this.ozel(oid, { t: 'ret', no: ist.no, g: ist.g });
          break;
        }
        if (g && (g.s || g.k)) {
          this.ozel(oid, { t: 'ret', no: ist.no, g: ist.g });
          break;
        }
        // eğreti parçaya değen el onu fırlatır (tutamaz)
        if (g && g.zr) {
          this.ozel(oid, { t: 'ret', no: ist.no, g: ist.g });
          this.zorlaFirlat(ist.g, 'degdi', oid);
          break;
        }
        // paylaşılmış parçalar: arkadaşının tek parçasını tutamaz (istedi olayı iki ekranda parçayı gösterir)
        if (g && sahipKilidi(d, oid, ist.g)) {
          this.ozel(oid, { t: 'ret', no: ist.no, g: ist.g, neden: 'sahip' });
          this.istedi(oid, ist.g);
          break;
        }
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
        // eline yapışık: bırakamaz (kendi ekranı da bırakmaz)
        if (g.yp === oid) return;
        this.birakIsle(oid, ist.g, ist.x, ist.y, sonlu(ist.vx) && sonlu(ist.vy) ? { vx: ist.vx, vy: ist.vy } : null);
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
      case 'gorselHata':
        // arkadaşın cihazı görseli (videoyu) açamadı: iki ekranda da yazsın
        if (d.yapboz && ist.hash === d.yapboz.gorselHash && !(d.gorselHata && d.gorselHata.o === oid)) this.olay({ tip: 'gorselHata', o: oid, hash: ist.hash });
        break;
      case 'sarkiAc': {
        // ortak şarkı: yalnız oda seçeneği açıksa; kimlik YouTube'un 11 karakterlik video kimliği
        if (!d.yapboz || !d.yapboz.sarki || typeof ist.id !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(ist.id)) break;
        const no = ((d.sarki && d.sarki.no) || 0) + 1;
        const konum = sonlu(ist.konum) ? Math.max(0, Math.min(36000, ist.konum)) : 0;
        this.olay({ tip: 'sarki', sarki: { id: ist.id, no, oynuyor: false, konum, an: Math.round(this.saat()), duvar: Date.now(), o: oid } });
        break;
      }
      case 'sarkiDurum': {
        const s = d.sarki;
        if (!s || !d.yapboz || !d.yapboz.sarki || ist.sn !== s.no || !sonlu(ist.konum)) break;
        const konum = Math.max(0, Math.min(36000, ist.konum));
        this.olay({ tip: 'sarki', sarki: { id: s.id, no: s.no, oynuyor: !!ist.oynuyor, konum, an: Math.round(this.saat()), duvar: Date.now(), o: oid } });
        break;
      }
      case 'sarkiKapat':
        if (d.sarki) this.olay({ tip: 'sarki', sarki: null, o: oid });
        break;
      case 'yuzuk': {
        // oyuncunun elindeki yüzük (yalnız görünüş)
        const v = ['yok', 'altin', 'gumus'].includes(ist.yuzuk) ? ist.yuzuk : null;
        if (v && this.durum.oyuncular[oid] && (this.durum.oyuncular[oid].yuzuk || 'yok') !== v) this.olay({ tip: 'yuzuk', o: oid, yuzuk: v });
        break;
      }
      case 'dondur':
        if (!this.durduMu()) this.dondurIsle(oid, ist.g);
        break;
      case 'durdur':
        this.durdur(oid);
        break;
      case 'ayir':
        this.ayir(oid);
        break;
      case 'sakla':
        this.sakla(oid, ist);
        break;
      case 'ordek':
        if (ist.h === 'sik') this.ordekSik(oid);
        break;
      case 'muz':
        // masaya muz kabuğu koydu
        this.muzKoy(oid, ist.x, ist.y);
        break;
      case 'yapis':
        // bir parçaya gizlice yapıştırıcı sürdü
        this.yapisSur(oid, ist.g);
        break;
      case 'balon':
        // balona basıldı (telefonda dokunuş): eli oradaysa vurur
        if (ist.h === 'vur') this.balonDenetle(oid, null, true);
        break;
      case 'iste':
        if (d.asama === 'oyun' && d.gruplar[ist.g] && sahipKilidi(d, oid, ist.g)) this.istedi(oid, ist.g);
        break;
      case 'devam':
        this.devam(oid);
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
        !verildi && this.durum.asama === 'oyun' && g && g.t === null && !g.o && this.durum.oyuncular[t.oid]?.bagli && this.tuttugu(t.oid) === null && !sahipKilidi(this.durum, t.oid, gid);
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
    // tutma kesinleşmeden bırakılmışsa parça yapışmaz (yapıştırıcı yerinde kalır)
    this.tutBirakli = !!t.birak;
    this.olay({ tip: 'tutuldu', g: ist.g, o: oid, no: ist.no, ox: yuvarla(ist.ox), oy: yuvarla(ist.oy) });
    this.tutBirakli = false;
    if (t.birak) this.birakIsle(oid, ist.g, t.birak.x, t.birak.y);
  }

  // hiz: bırakan elin bırakma anındaki hızı (dünya/sn, bırakan tarafın ölçümü). Hızlıysa küçük grup kayar,
  // büyük grup masayı sarsar.
  birakIsle(oid, gid, bx, by, hiz = null) {
    const d = this.durum;
    // grubun ortası masanın dışına çıkmasın (döndürülmüş grupta da)
    const m = d.yapboz.masa;
    const g0 = d.gruplar[gid];
    const [cx, cy] = grupOrtasi(d.yapboz, g0);
    const [rx, ry] = dondur(g0.a || 0, cx, cy);
    const px = Math.min(Math.max(bx + rx, m.x), m.x + m.w);
    const py = Math.min(Math.max(by + ry, m.y), m.y + m.h);
    let x = px - rx;
    let y = py - ry;
    if (this.sakaHost) this.sakaHost.grupBirakildi(gid);
    const boy = this.elBoyuAl(oid);
    // kaplumbağanın sırtına bırakılan tek parça: kaplumbağa onu arkadaşına götürür (fırlatılmadıysa)
    if (this.kargoAl(oid, gid, x, y, hiz ? Math.hypot(hiz.vx, hiz.vy) / boy : 0)) return;
    // topun üstüne bırakılan tek parça: top onu arkadaşına ateşler
    if (this.topaKoy(oid, gid, x, y)) return;
    let vEl = 0;
    let ux = 0;
    let uy = 0;
    if (hiz) {
      const v = Math.hypot(hiz.vx, hiz.vy);
      vEl = Math.min(F.enCokHiz, v / boy);
      if (v > 0) {
        ux = hiz.vx / v;
        uy = hiz.vy / v;
      }
    }
    // fırlatma: küçük grup bırakıldığı yönde kayar
    let firlat = null;
    // bırakılan yerde oturuyor ya da birleşiyorsa kaymaz: oyuncu oraya nişan almıştır
    const yerinde = () => {
      const s0 = birakmaSonucu(d, gid, yuvarla(x), yuvarla(y));
      return s0.oturdu || s0.birlesen.length > 1;
    };
    if (vEl >= F.esik && g0.p.length <= F.enCokParca && !yerinde()) {
      const yb = d.yapboz;
      const yol = Math.min(F.enCokYol * yb.s, Math.max(F.enAzYol * yb.s, (vEl - F.taban) * F.katsayi * boy));
      // sahte parça masanın kenarına kadar gidiyorsa kenardan düşer, oyundan çıkar
      if (sahteGrupMu(d, g0)) {
        const dus = this.sahteDususu(g0, x, y, ux, uy, yol, vEl * boy);
        if (dus) {
          this.olay({ tip: 'birakildi', g: gid, hedef: gid, hx: dus.x, hy: dus.y, birlesen: [gid], oturdu: false, firlat: { o: oid, x0: yuvarla(x), y0: yuvarla(y), sure: dus.sure }, dusus: true });
          this.zamanla(dus.sure, () => {
            const gg = this.durum.gruplar[gid];
            if (gg && gg.t === null && !gg.o) this.olay({ tip: 'sahteCikti', g: gid, o: oid });
          });
          return;
        }
      }
      const son = this.kaymaSonu(g0, x, y, ux, uy, yol);
      const gidilen = Math.hypot(son.x - x, son.y - y);
      if (gidilen > 0.05 * yb.s) {
        // sabit sürtünmeyle yavaşlar: yol = v0 * süre / 2
        const v0 = Math.max(1e-6, vEl * boy * F.baslangicHizi);
        const sure = Math.round(Math.min(F.enCokSure, Math.max(F.enAzSure, ((2 * gidilen) / v0) * 1000)));
        firlat = { o: oid, x0: yuvarla(x), y0: yuvarla(y), sure };
        x = son.x;
        y = son.y;
      }
    }
    // bırakılan parça eğreti duran bir parçaya değiyorsa o fırlar
    this.egretiDegdi(gid, this.parcaOrtalari(g0, x, y), oid);
    const s = birakmaSonucu(d, gid, yuvarla(x), yuvarla(y));
    if (firlat) s.firlat = firlat;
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
      const o = { tip: 'birakildi', g: gid, hedef: gid, hx: yuvarla(ux), hy: yuvarla(uy), birlesen: [gid], oturdu: false, sonParca: true, o: oid };
      if (firlat) o.firlat = firlat;
      this.olay(o);
      return;
    }
    // sarsılma için çarpma yeri: bırakılan grubun parça ortaları (birleşmeden önceki yeriyle)
    const sarsar = vEl >= S.hiz && g0.p.length >= S.enAzParca && this.saat() - this.sarsintiZamani >= S.bekleme;
    const darbe = sarsar ? this.parcaOrtalari(g0, x, y) : null;
    this.olay({ tip: 'birakildi', g: gid, ...s });
    if (hepsiOturdu(d)) {
      this.olay({ tip: 'asama', asama: 'bitti' });
      return;
    }
    if (sarsar) this.sarsintiUygula(oid, darbe, new Set(s.birlesen.concat([s.hedef])));
    if (!firlat) this.bastirmaKontrol(oid, gid, s);
    // kayan parça: yolda boş bir el değerse orada durur (oturan ya da birleşen parça durmaz)
    if (firlat && !s.oturdu && s.birlesen.length <= 1 && s.hedef === gid) this.kayanlar.set(gid, { ...firlat, x1: x, y1: y, bas: this.saat() });
  }

  // --- zorla oturtma ---
  // Tek parça, tahtada uymadığı bir hücreye arka arkaya bırakılıyor mu (aynı yer, aynı açı, kısa aralık)?
  // Üçüncüde parça o hücreye eğreti girer. İkincide "olmuyor" diye titrer.
  bastirmaKontrol(oid, gid, s) {
    const d = this.durum;
    const yb = d.yapboz;
    const g = d.gruplar[gid];
    const sil = () => this.bastirma.delete(oid);
    if (!g || g.p.length !== 1 || s.oturdu || s.birlesen.length > 1 || g.o || g.r || this.bagliSayisi() < 1) return sil();
    const [p] = this.parcaOrtalari(g, g.x, g.y);
    if (p.x < 0 || p.y < 0 || p.x >= yb.gen || p.y >= yb.yuk) return sil();
    const h = Math.floor(p.y / yb.ph) * yb.sutun + Math.floor(p.x / yb.pw);
    const hg = d.gruplar[d.parcaGrup[h]];
    // hücre doluysa (oturmuş parça) ya da başka bir eğreti parça varsa olmaz
    if ((hg && hg.o) || Object.values(d.gruplar).some((x) => x.zr && x.zr.h === h)) return sil();
    // kendi hücresi ve düz duruyorsa zaten oturmuş olurdu; burada ya başka hücre ya da yanlış açı
    const simdi = this.saat();
    const once = this.bastirma.get(oid);
    const ayni = once && once.g === gid && once.a === (g.a || 0) && once.h === h && Math.hypot(once.x - p.x, once.y - p.y) <= Z.yakinlik * yb.s && simdi - once.ts <= Z.aralik;
    const n = ayni ? once.n + 1 : 1;
    this.bastirma.set(oid, { g: gid, a: g.a || 0, h, x: p.x, y: p.y, ts: simdi, n });
    if (n < Z.bastirma) {
      if (n >= 2) this.olay({ tip: 'bastirma', g: gid, o: oid, n });
      return;
    }
    sil();
    // hücrenin ortasına, hafif yamuk (yamukluk yalnız çizimde)
    const pid = g.p[0];
    const [rx, ry] = dondur(g.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
    const hx = (h % yb.sutun) * yb.pw + yb.pw / 2;
    const hy = Math.floor(h / yb.sutun) * yb.ph + yb.ph / 2;
    const no = ++this.zorlaSayac;
    this.olay({ tip: 'zorla', g: gid, o: oid, h, x: yuvarla(hx - rx), y: yuvarla(hy - ry), no, sure: Z.sure });
    this.zamanla(Z.sure, () => {
      const gg = this.durum.gruplar[gid];
      if (gg && gg.zr && this.zorlaNo.get(gid) === no) this.zorlaFirlat(gid, 'sure');
    });
    this.zorlaNo.set(gid, no);
  }

  // eğreti parçanın yakınına bırakılan parça onu fırlatır
  egretiDegdi(gid, ortalar, oid) {
    const d = this.durum;
    const s = d.yapboz.s;
    for (const [k, g] of Object.entries(d.gruplar)) {
      const h = Number(k);
      if (h === gid || !g.zr) continue;
      const [q] = this.parcaOrtalari(g, g.x, g.y);
      if (ortalar.some((p) => Math.hypot(p.x - q.x, p.y - q.y) < Z.degme * s)) this.zorlaFirlat(h, 'degdi', oid);
    }
  }

  // Eğreti parça fırlar: tahtadan dışarı doğru (biraz rastgele) birkaç parça boyu kayar. Masada kalır,
  // oturmuş parçaların üstünde durmaz.
  zorlaFirlat(gid, neden, oid) {
    const d = this.durum;
    const g = d.gruplar[gid];
    if (!g || !g.zr) return;
    const yb = d.yapboz;
    this.zorlaNo.delete(gid);
    const [p] = this.parcaOrtalari(g, g.x, g.y);
    let a = Math.atan2(p.y - yb.yuk / 2, p.x - yb.gen / 2) + (this.rnd() - 0.5) * 1.2;
    if (!Number.isFinite(a)) a = this.rnd() * Math.PI * 2;
    const yol = (Z.firlamaYol[0] + (Z.firlamaYol[1] - Z.firlamaYol[0]) * this.rnd()) * yb.s;
    // eğretiliği geçici kaldır (yol hesabı için; olay uygulanınca zaten kalkar)
    const zr = g.zr;
    g.zr = null;
    let son = this.kaymaSonu(g, g.x, g.y, Math.cos(a), Math.sin(a), yol);
    // masa kenarında hiç gidemediyse öbür yöne
    if (Math.hypot(son.x - g.x, son.y - g.y) < 0.3 * yb.s) son = this.kaymaSonu(g, g.x, g.y, -Math.cos(a), -Math.sin(a), yol);
    g.zr = zr;
    const o = { tip: 'firladi', g: gid, x: son.x, y: son.y, x0: yuvarla(g.x), y0: yuvarla(g.y), sure: Z.firlamaSure, neden, don: this.rnd() < 0.5 ? -1 : 1 };
    if (oid) o.o = oid;
    this.olay(o);
  }

  // grubun parçalarının dünya ortaları, grup (x, y)'deyken
  parcaOrtalari(g, x, y) {
    const yb = this.durum.yapboz;
    return g.p.map((pid) => {
      const c = pid % yb.sutun;
      const r = (pid - c) / yb.sutun;
      const [px, py] = dondur(g.a || 0, c * yb.pw + yb.pw / 2, r * yb.ph + yb.ph / 2);
      return { x: px + x, y: py + y };
    });
  }

  // grubun sınır kutusu, ötelemeye göre (döndürülmüş hücre köşeleri)
  grupKutusu(g) {
    const yb = this.durum.yapboz;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const pid of g.p) {
      const c = pid % yb.sutun;
      const r = (pid - c) / yb.sutun;
      for (const [kx, ky] of [
        [c * yb.pw, r * yb.ph],
        [(c + 1) * yb.pw, r * yb.ph],
        [c * yb.pw, (r + 1) * yb.ph],
        [(c + 1) * yb.pw, (r + 1) * yb.ph],
      ]) {
        const [qx, qy] = dondur(g.a || 0, kx, ky);
        x0 = Math.min(x0, qx);
        y0 = Math.min(y0, qy);
        x1 = Math.max(x1, qx);
        y1 = Math.max(y1, qy);
      }
    }
    return { x0, y0, x1, y1 };
  }

  // grup (x, y)'deyken bütünüyle masada mı (kenar payıyla)
  masadaMi(kutu, x, y) {
    const m = this.durum.yapboz.masa;
    const pay = F.kenarPayi * this.durum.yapboz.s;
    return x + kutu.x0 >= m.x + pay && y + kutu.y0 >= m.y + pay && x + kutu.x1 <= m.x + m.w - pay && y + kutu.y1 <= m.y + m.h - pay;
  }

  // grubun bir parçası oturmuş bir parçanın üstüne mi geliyor (orada görünse de kaybolmuş gibi durur)
  oturmusUstunde(g, x, y) {
    const d = this.durum;
    const yb = d.yapboz;
    // parçanın ortası ve çevresindeki dört nokta: parçanın çoğu oturmuş bir hücrenin üstünde mi
    const dx = yb.pw * 0.3;
    const dy = yb.ph * 0.3;
    for (const p of this.parcaOrtalari(g, x, y)) {
      for (const [ex, ey] of [
        [0, 0],
        [-dx, 0],
        [dx, 0],
        [0, -dy],
        [0, dy],
      ]) {
        const qx = p.x + ex;
        const qy = p.y + ey;
        if (qx < 0 || qy < 0 || qx >= yb.gen || qy >= yb.yuk) continue;
        const hucre = Math.floor(qy / yb.ph) * yb.sutun + Math.floor(qx / yb.pw);
        const hg = d.gruplar[d.parcaGrup[hucre]];
        if (hg && hg.o) return true;
      }
    }
    return false;
  }

  // Sahte parça: fırlatılınca yolu masanın kenarına ulaşıyorsa kenardan çıkıp düşer. Döner: dışarıdaki son yer ve
  // süre (ms), ya da null (masada kalır, sıradan bir parça gibi kayar).
  sahteDususu(g, x, y, ux, uy, yol, v) {
    const s = this.durum.yapboz.s;
    const kutu = this.grupKutusu(g);
    const adim = 0.1 * s;
    // kenarda bırakıldıysa (el masanın dışına taşmış) dışarı doğru atıldıysa hemen düşer; içeri doğru atıldıysa
    // sıradan parça gibi kayar
    let kenar = null;
    if (!this.masadaMi(kutu, x, y)) {
      const m = this.durum.yapboz.masa;
      const [cx, cy] = grupOrtasi(this.durum.yapboz, g);
      const [rx, ry] = dondur(g.a || 0, cx, cy);
      const disari = (x + rx - (m.x + m.w / 2)) * ux + (y + ry - (m.y + m.h / 2)) * uy > 0;
      if (!disari) return null;
      kenar = 0;
    }
    for (let t = adim; kenar === null && t <= yol + 1e-9; t += adim) {
      if (!this.masadaMi(kutu, x + ux * t, y + uy * t)) {
        kenar = t;
        break;
      }
    }
    if (kenar === null) return null;
    // kenardan sonra bir parça boyu daha gider (masanın dışına düşer)
    const t = kenar + 1.5 * s;
    const v0 = Math.max(1e-6, v * F.baslangicHizi);
    const sure = Math.round(Math.min(F.enCokSure, Math.max(F.enAzSure, ((2 * t) / v0) * 1000)));
    return { x: yuvarla(x + ux * t), y: yuvarla(y + uy * t), sure };
  }

  // Fırlatılan grubun durduğu yer: yol boyunca masadan çıkmaz (kenarda durur), oturmuş parçaların
  // üstünde durmaz (biraz ileri ya da geri kayar).
  kaymaSonu(g, x, y, ux, uy, yol) {
    const s = this.durum.yapboz.s;
    const kutu = this.grupKutusu(g);
    const adim = 0.1 * s;
    const masada = this.masadaMi(kutu, x, y);
    const nokta = (t) => ({ x: yuvarla(x + ux * t), y: yuvarla(y + uy * t) });
    // masada kaldığı en uzak yer (başta masa dışındaysa kayma yok)
    let son = 0;
    if (masada) {
      for (let t = adim; t <= yol * 1.4 + 1e-9; t += adim) {
        const p = nokta(t);
        if (!this.masadaMi(kutu, p.x, p.y)) break;
        son = t;
      }
    }
    const hedef = Math.min(son, yol);
    const uygun = (t) => !this.oturmusUstunde(g, nokta(t).x, nokta(t).y);
    let t = hedef;
    if (!uygun(t)) {
      let bulunan = null;
      // önce ileri (en çok yolun 1,4 katı), sonra geri
      for (let u = hedef + adim; u <= son + 1e-9; u += adim) {
        if (uygun(u)) {
          bulunan = u;
          break;
        }
      }
      if (bulunan === null) {
        for (let u = hedef - adim; u > 0; u -= adim) {
          if (uygun(u)) {
            bulunan = u;
            break;
          }
        }
      }
      t = bulunan === null ? 0 : bulunan;
    }
    return nokta(t);
  }

  // Masa sarsılır: bırakılan büyük grubun çevresindeki gevşek küçük gruplar ondan uzağa biraz kayar.
  // Oturmuş, tutulan ve büyük gruplar oynamaz. Yeni yer, başka gevşek parçaların üstüne gelmeyecek
  // şekilde birkaç yön denenerek seçilir.
  sarsintiUygula(oid, darbe, haric) {
    const d = this.durum;
    const yb = d.yapboz;
    const s = yb.s;
    const R = S.yaricap * s;
    this.sarsintiZamani = this.saat();
    const ortalar = new Map();
    for (const [k, g] of Object.entries(d.gruplar)) {
      const gid = Number(k);
      if (g.o || g.s || haric.has(gid)) continue;
      const [cx, cy] = grupOrtasi(yb, g);
      const [rx, ry] = dondur(g.a || 0, cx, cy);
      ortalar.set(gid, { x: g.x + rx, y: g.y + ry, rx, ry });
    }
    const kaymalar = [];
    for (const [gid, c] of ortalar) {
      const g = d.gruplar[gid];
      if (g.t !== null || g.t2 !== null || g.p.length > S.enCokGrup || g.zr || g.s || g.k) continue;
      let enYakin = null;
      let L = Infinity;
      for (const p of darbe) {
        const l = Math.hypot(c.x - p.x, c.y - p.y);
        if (l < L) {
          L = l;
          enYakin = p;
        }
      }
      if (!enYakin || L > R) continue;
      const kutu = this.grupKutusu(g);
      // bırakılan grubun altında kalan parça kenara itilir (altında gömülü kalmasın); öteki parçalar
      // biraz zıplayıp kayar
      const altinda = L < S.altEsik * s;
      let mx0 = 0;
      let my0 = 0;
      for (const p of darbe) {
        mx0 += p.x;
        my0 += p.y;
      }
      mx0 /= darbe.length;
      my0 /= darbe.length;
      const kaynak = altinda ? { x: mx0, y: my0 } : enYakin;
      const dx0 = c.x - kaynak.x;
      const dy0 = c.y - kaynak.y;
      const aci0 = Math.hypot(dx0, dy0) > 1e-6 ? Math.atan2(dy0, dx0) : this.rnd() * Math.PI * 2;
      const boy = S.kayma * s * (0.45 + 0.55 * (1 - L / R)) * (0.7 + 0.3 * this.rnd());
      const enUzak = (ncx, ncy) => {
        let l = Infinity;
        for (const p of darbe) l = Math.min(l, Math.hypot(ncx - p.x, ncy - p.y));
        return l;
      };
      let enIyi = null;
      const sapmalar = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.9, -1.9];
      // altında kalan parça dışarı çıkmak zorunda: her yön denenir (yoksa yakında kaymış bir parçanın
      // üstüne itilebiliyordu)
      if (altinda) sapmalar.push(2.4, -2.4, 2.8, -2.8, Math.PI);
      for (const sapma of sapmalar) {
        const a = aci0 + sapma + (this.rnd() - 0.5) * 0.2;
        let yol0 = boy;
        if (altinda) {
          // grubun dışına çıkana kadar (en çok enCokItme)
          yol0 = 0;
          while (yol0 < S.enCokItme * s && enUzak(c.x + Math.cos(a) * yol0, c.y + Math.sin(a) * yol0) < S.disEsik * s) yol0 += 0.15 * s;
          yol0 += 0.1 * s;
        }
        for (const ek of altinda ? [0, 0.5, 1] : [0, 0.25]) {
          const yol = Math.min(altinda ? S.enCokItme * s : S.kayma * s, yol0 + ek * s);
          const nx = g.x + Math.cos(a) * yol;
          const ny = g.y + Math.sin(a) * yol;
          if (!this.masadaMi(kutu, nx, ny)) continue;
          const ncx = nx + c.rx;
          const ncy = ny + c.ry;
          // kalabalık: başka gevşek grup ortalarına ve bırakılan grubun parçalarına yakınlık
          let ceza = 0;
          for (const [h, o] of ortalar) {
            if (h === gid || d.gruplar[h].t !== null) continue;
            const l = Math.hypot(ncx - o.x, ncy - o.y);
            if (l < 0.85 * s) ceza += 0.85 * s - l;
            if (l < 0.5 * s) ceza += altinda ? 4 * s : s; // üst üste: çok kötü
          }
          const ld = enUzak(ncx, ncy);
          if (ld < S.disEsik * s) ceza += (S.disEsik * s - ld) * 3;
          if (this.oturmusUstunde(g, nx, ny)) ceza += s;
          const puan = ceza + Math.abs(sapma) * 0.05 * s + yol * 0.05;
          if (!enIyi || puan < enIyi.puan) enIyi = { puan, x: nx, y: ny };
        }
      }
      if (!enIyi) continue;
      kaymalar.push({ g: gid, x: yuvarla(enIyi.x), y: yuvarla(enIyi.y) });
      // sonraki gruplar bu grubun yeni yerini hesaba katsın
      c.x = enIyi.x + c.rx;
      c.y = enIyi.y + c.ry;
    }
    let mx = 0;
    let my = 0;
    for (const p of darbe) {
      mx += p.x;
      my += p.y;
    }
    this.olay({ tip: 'sarsinti', o: oid, x: yuvarla(mx / darbe.length), y: yuvarla(my / darbe.length), kaymalar, sure: S.sure });
  }

  // Grubu 90° saat yönünde döndür. Tutan, tuttuğu grubu elinin etrafında; boştaki grubu herkes
  // kendi ortası etrafında döndürebilir. Oturmuş ya da başkasının tuttuğu grup dönmez.
  dondurIsle(oid, gid) {
    const d = this.durum;
    const g = d.gruplar[gid];
    if (d.asama !== 'oyun' || !g || g.o || g.r) return;
    if (g.t !== null && g.t !== oid) return;
    if (g.t2 !== null) return; // iki elle tutulan grup dönmez
    if (g.zr || g.s) return;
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
  elGuncelle(oid, x, y, ts, boy, poz) {
    if (!sonlu(x) || !sonlu(y)) return;
    const eskiPoz = this.elPoz.get(oid);
    if (typeof poz === 'string') this.elPoz.set(oid, poz);
    if (eskiPoz === 'supuren' && poz !== 'supuren') this.supurBitir(oid);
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
    // el en son ne zaman kıpırdadı (kelebek kıpırdamayan ele konar)
    if (!this.elKipir) this.elKipir = new Map();
    const kp = this.elKipir.get(oid);
    if (!kp || Math.hypot(x - kp.x, y - kp.y) > (SN.konma ? SN.konma.kipir : 0.08) * this.elBoyuAl(oid)) this.elKipir.set(oid, { x, y, an: simdi });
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
        this.yorgunlukKontrol(gid, oid);
      } else {
        const k = this.ikiElKonumu(g);
        if (k) {
          g.x = k.x;
          g.y = k.y;
        }
        this.cekismeKontrol(gid, zaman);
      }
    }
    if (gid === null && this.kayanlar.size && this.durum.asama === 'oyun') this.kayanKontrol(oid, once, { ts: zaman, x, y });
    if (once && !sicrama && this.durum.asama === 'oyun') {
      this.carpismaKontrol(oid, once, { ts: zaman, x, y });
      const son = { ts: zaman, x, y };
      if (gid === null && this.elPoz.get(oid) === 'supuren') this.supurIsle(oid, once, son);
      this.sallamaKontrol(oid, once, son);
      this.sinekElKontrol(oid, once, son);
      this.muzKontrol(oid, once, son);
      this.topElKontrol(oid, son);
    }
    if (this.durum.asama === 'oyun') this.eleleKontrol(oid);
    this.surprizEl(oid, { ts: zaman, x, y });
  }

  // Kayan (fırlatılmış) parçanın şimdiki yeri: sabit sürtünmeyle yavaşlar (görüntüdeki kaymayla aynı eğri)
  kayanYeri(k, simdi) {
    const t = Math.max(0, Math.min(1, (simdi - k.bas) / k.sure));
    const e = 1 - (1 - t) * (1 - t);
    return { x: k.x0 + (k.x1 - k.x0) * e, y: k.y0 + (k.y1 - k.y0) * e, t };
  }

  // Boş el kayan parçaya değerse parça orada durur. El örneği seyrek gelir: son iki örnek arasındaki
  // yolun parçaya en yakın yeri yoklanır.
  kayanKontrol(oid, once, son) {
    const d = this.durum;
    const yb = d.yapboz;
    const simdi = this.saat();
    for (const [gid, k] of this.kayanlar) {
      const g = d.gruplar[gid];
      if (!g || g.t !== null || g.o || simdi >= k.bas + k.sure) {
        this.kayanlar.delete(gid);
        continue;
      }
      if (oid === k.o && simdi - k.bas < F.atanBekleme) continue;
      const p = this.kayanYeri(k, simdi);
      const [cx, cy] = grupOrtasi(yb, g);
      const [rx, ry] = dondur(g.a || 0, cx, cy);
      const mx = p.x + rx;
      const my = p.y + ry;
      const a = once || son;
      const ax = son.x - a.x;
      const ay = son.y - a.y;
      const L2 = ax * ax + ay * ay;
      const u = L2 > 0 ? Math.max(0, Math.min(1, ((mx - a.x) * ax + (my - a.y) * ay) / L2)) : 1;
      const l = Math.hypot(a.x + ax * u - mx, a.y + ay * u - my);
      const esik = F.durdurmaPayi * yb.s * Math.sqrt(g.p.length) + 0.5 * this.elBoyuAl(oid);
      if (l > esik) continue;
      this.kayanlar.delete(gid);
      this.olay({ tip: 'durduruldu', g: gid, o: oid, x: yuvarla(p.x), y: yuvarla(p.y) });
    }
  }

  // Ağır kısmı tek elle uzun taşıyan el önce yorulur (uyarı), sonra kısmı olduğu yere bırakır.
  // Yalnız iki kişi bağlıyken (tek başına oynayan için eziyet olmasın).
  yorgunlukKontrol(gid, oid) {
    const k = this.tasima.get(gid);
    if (!k || k.oid !== oid) return;
    if (this.durum.gruplar[gid] && this.durum.gruplar[gid].yp === oid) return;
    if (this.bagliSayisi() < 2) {
      k.bas = this.saat();
      return;
    }
    const gecen = this.saat() - k.bas;
    if (!k.uyarildi && gecen >= Y.uyari) {
      k.uyarildi = true;
      this.olay({ tip: 'yoruldu', g: gid, o: oid, kalan: Y.dusurme - Y.uyari });
    } else if (gecen >= Y.dusurme) {
      const g = this.durum.gruplar[gid];
      if (this.sakaHost) this.sakaHost.grupBirakildi(gid);
      this.olay({ tip: 'dusurdu', g: gid, o: oid, x: yuvarla(g.x), y: yuvarla(g.y) });
    }
  }

  // İki el aynı grubu ayrı yönlere çekiyor mu? Zaman hizalı: iki elin aynı andaki yeri karşılaştırılır.
  cekismeKontrol(gid, ts) {
    const g = this.durum.gruplar[gid];
    const s = this.durum.yapboz.s;
    // iki elin de bilindiği en son an
    const a = this.elSon(g.t);
    const b = this.elSon(g.t2);
    if (!a || !b) return;
    const an = Math.min(a.ts, b.ts, ts);
    // ikinci el tutunmadan önceki ana bakılmaz: o an ikinci el başka yerdeydi (gecikmeli örnek)
    const t0 = this.ikiElBaslangic.get(gid);
    if (t0 !== undefined && an < t0) {
      this.ayrilma.delete(gid);
      return;
    }
    const k = this.ikiElKonumu(g, an);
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
    const carpabilir = (this.carpmaZamani.get(oid) || 0) <= simdi;
    const boyA = this.elBoyuAl(oid);
    const hiz = this.elHizi(oid);
    const hizEl = hiz.v / boyA;
    for (const [hedef, p] of Object.entries(this.durum.oyuncular)) {
      if (hedef === oid || !p.bagli || !this.elGecmis.has(hedef)) continue;
      const boyB = this.elBoyuAl(hedef);
      const esik = E.temasMesafesi * (boyA + boyB) * 0.5;
      // hareket parçası üzerinde birkaç noktada, karşı elin o anki yeri
      let enYakin = Infinity;
      let ilk = Infinity;
      let temas = null;
      for (let i = 0; i <= 4; i++) {
        const k = i / 4;
        const ts = once.ts + (son.ts - once.ts) * k;
        const ax = once.x + (son.x - once.x) * k;
        const ay = once.y + (son.y - once.y) * k;
        const b = this.elZamaninda(hedef, ts);
        if (!b) continue;
        const l = Math.hypot(ax - b.x, ay - b.y);
        if (i === 0) ilk = l;
        if (l < enYakin) {
          enYakin = l;
          temas = { ax, ay, bx: b.x, by: b.y, ts };
        }
      }
      if (enYakin > esik) continue;
      // saklı parçası olan ele değilince parça kolundan düşer
      if (ilk > esik) {
        if (this.sakliSayisi(hedef)) this.sakliDusur(hedef, 'bulundu', oid);
        else if (this.sakliSayisi(oid)) this.sakliDusur(oid, 'degdi', hedef);
      }
      const gid = this.tuttugu(hedef);
      const benim = this.tuttugu(oid);
      const elele = this.durum.elele && this.durum.elele.includes(oid) && this.durum.elele.includes(hedef);
      const supurme = this.elPoz.get(oid) === 'supuren' || this.elPoz.get(hedef) === 'supuren';
      // avucu açık ele gelen boş el dürtmez (tutuşmaya geliyor)
      const avuc = EE.avuc && [oid, hedef].some((o) => ['avuc', 'tutusAcan'].includes(this.elPoz.get(o)));
      if (gid === null && benim === null && (elele || supurme || avuc)) continue;
      // iki el de boş: beşlik ya da dürtme (yalnız temas başlarken; zaten değiyorlarsa bir şey olmaz)
      if (gid === null && benim === null) {
        if (ilk > esik && !this.bekleyenTalebi(oid) && !this.bekleyenTalebi(hedef)) {
          // elin hızı: son hareket parçasının hızı ya da pencere hızı, hangisi büyükse (örnekler seyrek
          // gelince pencere, eli durmuş gösterebilir)
          const dt = (son.ts - once.ts) / 1000;
          let h = hiz;
          if (dt > 0.005) {
            const vx = (son.x - once.x) / dt;
            const vy = (son.y - once.y) / dt;
            const v = Math.hypot(vx, vy);
            if (v > hiz.v) h = { v, vx, vy };
          }
          this.bosElTemasi(oid, hedef, h, (boyA + boyB) / 2, temas);
        }
        continue;
      }
      if (!carpabilir || hizEl < E.carpmaHizi * 0.5) continue;
      const korumali = (this.durum.koruma[hedef] || 0) > simdi;
      const yapisik = gid !== null && this.durum.gruplar[gid] && this.durum.gruplar[gid].yp === hedef;
      if (hizEl >= E.carpmaHizi && gid !== null && !korumali && gid !== benim && !yapisik) {
        this.carpmaUygula(oid, hedef, gid, hiz);
        return;
      }
      // düşürmeyen değme: yalnız el sarsılır (görüntü), ara ara
      const anahtar = `${oid}:${hedef}`;
      if ((this.temasZamani.get(anahtar) || 0) + 700 < simdi) {
        this.temasZamani.set(anahtar, simdi);
        this.olay({ tip: 'temas', o: oid, h: hedef, guclu: hizEl >= E.carpmaHizi });
      }
    }
  }

  // İki boş el buluştu. Yaklaşma hızı yüksekse beşlik (ikisi de geri seker), yavaşsa dürtme
  // (değilen el irkilir). Yaklaşma hızı iki elin hızlarından: biri dururken öteki hızlı gelse de olur.
  bosElTemasi(oid, hedef, hiz, boy, temas) {
    const simdi = this.saat();
    // az önce çarpma olduysa aynı geçiş beşlik ya da dürtme sayılmaz (vuran el, parçası düşen elin
    // üstünden geçip gider; gerçek tarayıcıda iki oyunculu denemede görüldü)
    if ((this.carpmaZamani.get(oid) || 0) > simdi || (this.carpmaZamani.get(hedef) || 0) > simdi) return;
    // karşı elin hızı, temas anında (onun örnekleri gecikmeli gelir; şimdiki hızı başka bir anın hızı olabilir)
    const hb = this.elHizi(hedef, E.hizPenceresi, temas.ts);
    let nx = temas.bx - temas.ax;
    let ny = temas.by - temas.ay;
    const L = Math.hypot(nx, ny);
    if (L > 1e-6) {
      nx /= L;
      ny /= L;
    } else {
      const v = hiz.v || 1;
      nx = hiz.vx / v;
      ny = hiz.vy / v;
    }
    const yaklasma = ((hiz.vx - hb.vx) * nx + (hiz.vy - hb.vy) * ny) / boy;
    const cift = oid < hedef ? `${oid}|${hedef}` : `${hedef}|${oid}`;
    if (E.beslikAcik && yaklasma >= E.beslikHizi) {
      if ((this.beslikZamani.get(cift) ?? -Infinity) + E.beslikBeklemesi > simdi) return;
      this.beslikZamani.set(cift, simdi);
      this.durtmeZamani.set(cift, simdi);
      this.olay({ tip: 'beslik', o: [oid, hedef], x: yuvarla((temas.ax + temas.bx) / 2), y: yuvarla((temas.ay + temas.by) / 2), dx: yuvarla(nx), dy: yuvarla(ny) });
      return;
    }
    if (hiz.v / boy < E.durtmeHizi || yaklasma <= 0) return;
    if ((this.durtmeZamani.get(cift) ?? -Infinity) + E.durtmeBeklemesi > simdi) return;
    this.durtmeZamani.set(cift, simdi);
    this.olay({ tip: 'durtme', o: oid, h: hedef, dx: yuvarla(nx), dy: yuvarla(ny) });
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
      // tek elle tutuluyordu: grup düşer, çarpma yönünde dönerek uzağa kayar. Masada kalır, oturmuş
      // parçaların üstünde durmaz. Ağır grup daha az gider.
      const kat = Math.min(E.carpmaEnCokKat, Math.max(1, hiz.v / this.elBoyuAl(oid) / E.carpmaHizi));
      const yol = (E.carpmaKaymasi * yb.s * kat) / Math.sqrt(g.p.length);
      // parça vuranın yolunun dışına doğru gider (vuran el de o yöne gittiği için ikisi üst üste kalmasın):
      // vuruş yönüyle, vurulan elin vuranın yolunun hangi yanında olduğuna bakılarak karışık bir yön
      const ea = this.elSon(oid);
      const eb = this.elSon(hedef);
      const nx = -dy;
      const ny = dx;
      // vuranın yolu: şimdiki yerinin bir el boyu gerisinden vuruş yönünde (değme anında iki el üst üste
      // olduğu için şimdiki yer tek başına yanı belli etmez)
      const bo = this.elBoyuAl(oid);
      const yan = ea && eb && (eb.x - (ea.x - dx * bo)) * nx + (eb.y - (ea.y - dy * bo)) * ny < 0 ? -1 : 1;
      o.yan = yan;
      let px = dx * E.carpmaIleri + nx * yan * E.carpmaYana;
      let py = dy * E.carpmaIleri + ny * yan * E.carpmaYana;
      const pl = Math.hypot(px, py) || 1;
      px /= pl;
      py /= pl;
      let son = this.kaymaSonu(g, g.x, g.y, px, py, yol);
      if (Math.hypot(son.x - g.x, son.y - g.y) < 0.8 * yol) {
        // masa kenarı yolu kesti: kenar boyunca ya da kenardan seker gibi kayar. Gidilen yol ile vuruş
        // yönüne yakınlığa göre en iyi yön seçilir.
        const adaylar = [[px, 0], [0, py], [px, -py], [-px, py]];
        let enIyi = { son, puan: Math.hypot(son.x - g.x, son.y - g.y) };
        for (const [ax, ay] of adaylar) {
          const L = Math.hypot(ax, ay);
          if (L < 0.2) continue;
          const ux = ax / L;
          const uy = ay / L;
          const p = this.kaymaSonu(g, g.x, g.y, ux, uy, yol);
          const puan = Math.hypot(p.x - g.x, p.y - g.y) * (0.7 + 0.3 * (ux * px + uy * py));
          if (puan > enIyi.puan + 1e-6) enIyi = { son: p, puan };
        }
        son = enIyi.son;
      }
      if (Math.hypot(son.x - g.x, son.y - g.y) < 0.3 * yb.s) {
        // grup masanın kenarındaydı (tamamı masada değil): ortası masada kalacak kadar kayar
        const m = yb.masa;
        const [cx, cy] = grupOrtasi(yb, g);
        const [rx, ry] = dondur(g.a || 0, cx, cy);
        son = {
          x: yuvarla(Math.min(Math.max(g.x + rx + px * yol, m.x), m.x + m.w) - rx),
          y: yuvarla(Math.min(Math.max(g.y + ry + py * yol, m.y), m.y + m.h) - ry),
        };
      }
      o.x = son.x;
      o.y = son.y;
      o.x0 = yuvarla(g.x);
      o.y0 = yuvarla(g.y);
      const gidilen = Math.hypot(son.x - g.x, son.y - g.y) / yb.s;
      o.sure = Math.round(E.carpmaKaymaSuresi * (0.7 + 0.3 * Math.min(1.5, gidilen / E.carpmaKaymasi)));
      // görüntü için dönüş (tam tur, son açı değişmez): hızlı vuruşta iki tur; yön, vuruşun yanına göre
      o.don = (kat >= 1.45 && g.p.length <= 4 ? 2 : 1) * (this.rnd() < 0.5 ? -1 : 1);
      o.kat = yuvarla(kat);
      if (this.sakaHost) this.sakaHost.grupBirakildi(gid);
    }
    this.olay(o);
    this.olay({ tip: 'koruma', o: hedef, bitis: Math.round(simdi + E.carpmaKorumasi) });
  }

  // --- 3. paket: parçaları ayır ---
  // Üst üste binen gevşek tek parçalar en yakın boş yere açılır. Birleşmiş kısımlar, tutulanlar,
  // oturmuşlar, eğreti ve saklı parçalar oynamaz; onların yeri dolu sayılır.
  ayir(oid) {
    const d = this.durum;
    if (d.asama !== 'oyun' || this.durduMu() || !d.yapboz) return;
    const simdi = this.saat();
    if (simdi - this.ayirZamani < AY.bekleme) return;
    this.ayirZamani = simdi;
    const yb = d.yapboz;
    const s = yb.s;
    const dolu = [];
    const tekler = [];
    for (const [k, g] of Object.entries(d.gruplar)) {
      if (g.s) continue;
      const gid = Number(k);
      if (g.t === null && g.t2 === null && !g.o && !g.zr && !g.k && g.p.length === 1) tekler.push(gid);
      else for (const p of this.parcaOrtalari(g, g.x, g.y)) dolu.push(p);
    }
    tekler.sort((a, b) => a - b);
    const tasinacak = [];
    for (const gid of tekler) {
      const g = d.gruplar[gid];
      const [p] = this.parcaOrtalari(g, g.x, g.y);
      if (dolu.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < AY.ust * s)) tasinacak.push({ gid, p });
      else dolu.push(p);
    }
    // boş yer adayları: masada, tahtanın biraz dışında, ızgara üstünde
    const m = yb.masa;
    const adim = AY.aralik * s;
    const pay = 0.6 * s;
    const adaylar = [];
    for (let y = m.y + pay; y <= m.y + m.h - pay; y += adim) {
      for (let x = m.x + pay; x <= m.x + m.w - pay; x += adim) {
        if (x > -0.6 * s && x < yb.gen + 0.6 * s && y > -0.6 * s && y < yb.yuk + 0.6 * s) continue;
        adaylar.push({ x, y });
      }
    }
    const kaymalar = [];
    for (const t of tasinacak) {
      let enIyi = null;
      let L = Infinity;
      for (const a of adaylar) {
        if (a.alindi) continue;
        if (dolu.some((q) => Math.hypot(a.x - q.x, a.y - q.y) < AY.bos * s)) continue;
        const l = Math.hypot(a.x - t.p.x, a.y - t.p.y);
        if (l < L) {
          L = l;
          enIyi = a;
        }
      }
      if (!enIyi) {
        dolu.push(t.p);
        continue;
      }
      enIyi.alindi = true;
      dolu.push(enIyi);
      const g = d.gruplar[t.gid];
      kaymalar.push({ g: t.gid, x: yuvarla(g.x + enIyi.x - t.p.x), y: yuvarla(g.y + enIyi.y - t.p.y) });
    }
    this.olay({ tip: 'ayrildi', o: oid, kaymalar, sure: AY.sure });
  }

  // --- 3. paket: avuçla süpürme ---
  // Süpüren elin (sahibi pozunu 'supuren' der) avucu önündeki gevşek küçük parçaları iter. Sonuçlar
  // biriktirilip kısa aralıkla tek olayla gider.
  supurIsle(oid, once, son) {
    const d = this.durum;
    if (this.durduMu() || !d.yapboz) return;
    const yb = d.yapboz;
    const s = yb.s;
    let mx = son.x - once.x;
    let my = son.y - once.y;
    const L = Math.hypot(mx, my);
    if (L < 1e-6) return;
    mx /= L;
    my /= L;
    const R = SP.yaricap * this.elBoyuAl(oid);
    let k = this.supuren.get(oid);
    if (!k) {
      k = { bekleyen: new Map(), son: this.saat() };
      this.supuren.set(oid, k);
    }
    const m = yb.masa;
    const pay = 0.3 * s;
    // avuç önündeki parçalar hareket yönünde avucun kenarına itilir; yandaki konumları değişmez.
    // Önüne gelen başka gevşek parçayı da sırayla iter (üst üste yığılmasınlar).
    const nx = -my;
    const ny = mx;
    const adaylar = [];
    for (const [kk, g] of Object.entries(d.gruplar)) {
      const gid = Number(kk);
      if (g.t !== null || g.t2 !== null || g.o || g.zr || g.s || g.k || g.p.length > SP.enCokParca) continue;
      const [cx, cy] = grupOrtasi(yb, g);
      const [rx, ry] = dondur(g.a || 0, cx, cy);
      const b = k.bekleyen.get(gid) || { x: g.x, y: g.y };
      const px = b.x + rx - son.x;
      const py = b.y + ry - son.y;
      adaylar.push({ gid, rx, ry, f: px * mx + py * my, l: px * nx + py * ny, itildi: false });
    }
    const ara = SP.aralikParca * s;
    for (const a of adaylar) {
      if (Math.abs(a.l) >= R || a.f < -0.2 * R) continue;
      const sinir = Math.sqrt(R * R - a.l * a.l);
      if (a.f < sinir) {
        a.f = sinir;
        a.itildi = true;
      }
    }
    // zincir: itilen parçanın önündeki parça da itilir
    for (let tur = 0; tur < 6; tur++) {
      let degisti = false;
      const itilen = adaylar.filter((a) => a.itildi).sort((a, b) => a.f - b.f);
      for (const p of itilen) {
        for (const q of adaylar) {
          if (q === p || Math.abs(q.l - p.l) >= ara || q.f < p.f - 0.2 * ara || q.f >= p.f + ara) continue;
          if (q.itildi && q.f >= p.f) {
            q.f = Math.max(q.f, p.f + ara);
            continue;
          }
          if (q.f >= p.f) {
            q.f = p.f + ara;
            q.itildi = true;
            degisti = true;
          }
        }
      }
      if (!degisti) break;
    }
    for (const a of adaylar) {
      if (!a.itildi) continue;
      const qx = Math.min(Math.max(son.x + mx * a.f + nx * a.l, m.x + pay), m.x + m.w - pay);
      const qy = Math.min(Math.max(son.y + my * a.f + ny * a.l, m.y + pay), m.y + m.h - pay);
      k.bekleyen.set(a.gid, { x: qx - a.rx, y: qy - a.ry });
    }
    if (k.bekleyen.size && this.saat() - k.son >= SP.aralik) this.supurGonder(oid);
  }

  supurGonder(oid) {
    const k = this.supuren.get(oid);
    if (!k) return;
    k.son = this.saat();
    if (!k.bekleyen.size) return;
    const kaymalar = [];
    for (const [g, p] of k.bekleyen) {
      const gr = this.durum.gruplar[g];
      if (!gr || gr.t !== null || gr.o || gr.s || gr.k) continue;
      kaymalar.push({ g, x: yuvarla(p.x), y: yuvarla(p.y) });
    }
    k.bekleyen.clear();
    if (kaymalar.length) this.olay({ tip: 'supurdu', o: oid, kaymalar, sure: SP.sure });
  }

  supurBitir(oid) {
    this.supurGonder(oid);
    this.supuren.delete(oid);
  }

  // --- 3. paket: el ele ---
  eleleKontrol(oid) {
    if (EE.avuc) return this.avucKontrol(oid);
    const d = this.durum;
    const simdi = this.saat();
    if (d.elele) {
      const [a, b] = d.elele;
      if (!d.oyuncular[a]?.bagli || !d.oyuncular[b]?.bagli) return this.eleleBitir('gitti');
      if (this.tuttugu(a) !== null || this.tuttugu(b) !== null) return this.eleleBitir('tuttu');
      const ea = this.elSon(a);
      const eb = this.elSon(b);
      if (!ea || !eb) return;
      const boy = (this.elBoyuAl(a) + this.elBoyuAl(b)) / 2;
      if (Math.hypot(ea.x - eb.x, ea.y - eb.y) > EE.kopma * boy) this.eleleBitir('ayrildi');
      return;
    }
    if (!EE.acik) return;
    if (simdi - this.eleleSon < EE.bekleme) return;
    const uygun = (o) => {
      const p = this.elPoz.get(o);
      return d.oyuncular[o]?.bagli && this.tuttugu(o) === null && !this.bekleyenTalebi(o) && p !== 'supuren' && p !== 'gosteren';
    };
    if (!uygun(oid)) {
      if (this.eleleAday && (this.eleleAday.a === oid || this.eleleAday.b === oid)) this.eleleAday = null;
      return;
    }
    const ea = this.elSon(oid);
    for (const [h, p] of Object.entries(d.oyuncular)) {
      if (h === oid || !p.bagli || !uygun(h)) continue;
      const eb = this.elSon(h);
      if (!ea || !eb) continue;
      const boy = (this.elBoyuAl(oid) + this.elBoyuAl(h)) / 2;
      const L = Math.hypot(ea.x - eb.x, ea.y - eb.y);
      const cift = oid < h ? `${oid}|${h}` : `${h}|${oid}`;
      if (L > EE.kopma * boy) this.eleleAyrik.add(cift);
      // eller birbirine doğru gelmiş olmalı (başta aynı yerde duran eller tutuşmaz)
      if (!this.eleleAyrik.has(cift)) continue;
      const yakin = L <= EE.mesafe * boy;
      const yavas = this.elHizi(oid).v / boy <= EE.hiz && this.elHizi(h).v / boy <= EE.hiz;
      const ayni = this.eleleAday && ((this.eleleAday.a === oid && this.eleleAday.b === h) || (this.eleleAday.a === h && this.eleleAday.b === oid));
      if (!yakin || !yavas) {
        if (ayni) this.eleleAday = null;
        continue;
      }
      if (!ayni) {
        this.eleleAday = { a: oid, b: h, bas: simdi };
        continue;
      }
      if (simdi - this.eleleAday.bas >= EE.sure) {
        this.eleleAday = null;
        this.eleleAyrik.delete(cift);
        this.olay({ tip: 'elele', o: [oid, h].sort(), x: yuvarla((ea.x + eb.x) / 2), y: yuvarla((ea.y + eb.y) / 2) });
      }
      return;
    }
  }

  // Avuç açma: biri boş yere iki kez basıp basılı tutunca avucu yukarı döner ('avuc'). Öteki boş el
  // avucun üstüne gelip avucMesafe içinde avucSure kalınca tutuşurlar. Açan bırakınca (poz avuç değil),
  // eller avucKopma'dan çok ayrılınca, biri parça tutunca ya da çıkınca ayrılır.
  avucKontrol(oid) {
    const d = this.durum;
    const simdi = this.saat();
    const acik = (o) => {
      const p = this.elPoz.get(o);
      return p === 'avuc' || p === 'tutusAcan';
    };
    if (d.elele) {
      const [a, b] = d.elele;
      if (!d.oyuncular[a]?.bagli || !d.oyuncular[b]?.bagli) return this.eleleBitir('gitti');
      if (this.tuttugu(a) !== null || this.tuttugu(b) !== null) return this.eleleBitir('tuttu');
      if (!acik(d.eleleAcan)) return this.eleleBitir('birakti');
      const ea = this.elSon(a);
      const eb = this.elSon(b);
      if (!ea || !eb) return;
      const boy = (this.elBoyuAl(a) + this.elBoyuAl(b)) / 2;
      if (Math.hypot(ea.x - eb.x, ea.y - eb.y) > EE.avucKopma * boy) this.eleleBitir('ayrildi');
      return;
    }
    if (simdi - this.eleleSon < EE.avucBekleme) return;
    const bos = (o) => {
      const p = this.elPoz.get(o);
      return d.oyuncular[o]?.bagli && this.tuttugu(o) === null && !this.bekleyenTalebi(o) && p !== 'supuren' && p !== 'gosteren';
    };
    // oid'in avucu açık ya da oid avucu açık bir ele gelen el: her iki yönü de dene
    for (const [h, p] of Object.entries(d.oyuncular)) {
      if (h === oid || !p.bagli) continue;
      let acan = null;
      if (acik(oid) && bos(oid) && bos(h) && !acik(h)) acan = oid;
      else if (acik(h) && bos(h) && bos(oid) && !acik(oid)) acan = h;
      const gelen = acan === oid ? h : oid;
      const ayni = this.eleleAday && this.eleleAday.a === acan && this.eleleAday.b === gelen;
      if (!acan) {
        if (this.eleleAday && (this.eleleAday.a === oid || this.eleleAday.b === oid)) this.eleleAday = null;
        continue;
      }
      const ea = this.elSon(acan);
      const eb = this.elSon(gelen);
      if (!ea || !eb) continue;
      const boy = (this.elBoyuAl(acan) + this.elBoyuAl(gelen)) / 2;
      if (Math.hypot(ea.x - eb.x, ea.y - eb.y) > EE.avucMesafe * boy) {
        if (ayni) this.eleleAday = null;
        continue;
      }
      if (!ayni) {
        this.eleleAday = { a: acan, b: gelen, bas: simdi };
        continue;
      }
      if (simdi - this.eleleAday.bas >= EE.avucSure) {
        this.eleleAday = null;
        this.olay({ tip: 'elele', o: [acan, gelen].sort(), acan, x: yuvarla((ea.x + eb.x) / 2), y: yuvarla((ea.y + eb.y) / 2) });
      }
      return;
    }
  }

  eleleBitir(neden) {
    const d = this.durum;
    if (!d.elele) return;
    this.eleleSon = this.saat();
    this.olay({ tip: 'eleleBitti', o: [...d.elele], neden });
  }

  // --- 3. paket: parça saklama ---
  sakliSayisi(oid) {
    let n = 0;
    for (const g of Object.values(this.durum.gruplar)) if (g.s === oid) n++;
    return n;
  }

  // oturmamış, saklı olmayan parça sayısı
  kalanParca() {
    let n = 0;
    for (const g of Object.values(this.durum.gruplar)) if (!g.o && !g.s) n += g.p.length;
    return n;
  }

  sakla(oid, ist) {
    const d = this.durum;
    const g = d.gruplar[ist.g];
    if (!g || g.t !== oid) return;
    const uygun =
      SK.acik &&
      d.asama === 'oyun' &&
      !this.durduMu() &&
      g.t2 === null &&
      g.p.length === 1 &&
      !g.o &&
      !g.r &&
      !g.zr &&
      this.sakliSayisi(oid) < SK.enCok &&
      this.kalanParca() - 1 > SK.kalanEnAz;
    if (!uygun) {
      // saklanamıyorsa normal bırakma
      if (sonlu(ist.x) && sonlu(ist.y)) this.birakIsle(oid, ist.g, ist.x, ist.y);
      return;
    }
    if (this.sakaHost) this.sakaHost.grupBirakildi(ist.g);
    this.sallama.delete(oid);
    this.sakliZaman.set(oid, this.saat());
    this.olay({ tip: 'saklandi', g: ist.g, o: oid, x: yuvarla(g.x), y: yuvarla(g.y) });
    this.sakliPlanla();
  }

  // saklı parçaların süresini, saklayanın bağlantısını ve boşta kalmasını ara ara denetle
  sakliPlanla() {
    const no = ++this.sakliNo;
    this.zamanla(SK.kontrol, () => {
      if (no !== this.sakliNo) return;
      this.sakliDenetle();
    });
  }

  sakliDenetle() {
    const d = this.durum;
    const simdi = this.saat();
    let kalan = false;
    const sahipler = new Set();
    for (const g of Object.values(d.gruplar)) if (g.s) sahipler.add(g.s);
    for (const oid of sahipler) {
      const e = this.elSon(oid);
      const bas = this.sakliBas(oid);
      if (!d.oyuncular[oid]?.bagli) this.sakliDusur(oid, 'gitti');
      else if (bas !== null && simdi - bas >= SK.enUzun) this.sakliDusur(oid, 'sure');
      else if (!e || this.elPoz.get(oid) === 'uyuyan') this.sakliDusur(oid, 'bosta');
      else kalan = true;
    }
    if (kalan) this.sakliPlanla();
  }

  sakliBas(oid) {
    return this.sakliZaman.has(oid) ? this.sakliZaman.get(oid) : null;
  }

  sakliKalanKontrol() {
    if (this.kalanParca() > SK.kalanEnAz) return;
    const sahipler = new Set();
    for (const g of Object.values(this.durum.gruplar)) if (g.s) sahipler.add(g.s);
    for (const oid of sahipler) this.sakliDusur(oid, 'son');
  }

  // saklayanın kolundaki parça(lar) elinin yanına, masaya düşer
  sakliDusur(oid, neden, bulan) {
    const d = this.durum;
    if (!d.yapboz) return;
    const yb = d.yapboz;
    const m = yb.masa;
    const e = this.elSon(oid);
    for (const [k, g] of Object.entries(d.gruplar)) {
      if (g.s !== oid) continue;
      const gid = Number(k);
      const [cx, cy] = grupOrtasi(yb, g);
      const [rx, ry] = dondur(g.a || 0, cx, cy);
      const pay = 0.7 * yb.s;
      let px = e ? e.x : g.x + rx;
      let py = e ? e.y : g.y + ry;
      px = Math.min(Math.max(px, m.x + pay), m.x + m.w - pay);
      py = Math.min(Math.max(py, m.y + pay), m.y + m.h - pay);
      const a = this.srnd() * Math.PI * 2;
      // oturmuş parçaların üstüne düşmesin, biraz yana
      g.s = null;
      const son = this.kaymaSonu(g, px - rx, py - ry, Math.cos(a), Math.sin(a), 0.5 * yb.s);
      g.s = oid;
      const o = { tip: 'cikti', g: gid, o: oid, x: son.x, y: son.y, neden };
      if (bulan) o.bulan = bulan;
      this.olay(o);
    }
    this.sakliZaman.delete(oid);
  }

  // saklayan elini hızla sallarsa (birkaç kez yön değiştirerek) parça kolundan düşer
  sallamaKontrol(oid, once, son) {
    if (!this.sakliSayisi(oid)) return;
    const dt = (son.ts - once.ts) / 1000;
    if (dt <= 0.004) return;
    const vx = (son.x - once.x) / dt;
    const vy = (son.y - once.y) / dt;
    const boy = this.elBoyuAl(oid);
    const W = SK.sallama;
    let k = this.sallama.get(oid);
    if (!k) {
      k = { yon: 0, donusler: [] };
      this.sallama.set(oid, k);
    }
    const v = Math.hypot(vx, vy) / boy;
    if (v < W.hiz) return;
    // baskın eksendeki yön
    const yon = Math.abs(vx) >= Math.abs(vy) ? Math.sign(vx) * 1 : Math.sign(vy) * 2;
    if (k.yon && yon === -k.yon) k.donusler.push(son.ts);
    k.yon = yon;
    k.donusler = k.donusler.filter((t) => son.ts - t <= W.sure);
    if (k.donusler.length >= W.donus) {
      this.sallama.delete(oid);
      this.sakliDusur(oid, 'salladi');
    }
  }

  // Deneme modu: tek parça dışında hepsini yerine koyar; son parça gerçek kuralla (iki kişi bağlıysa
  // iki elle) oturur. Kimse parça tutmuyorken çalışır. Kalan parça, oid verilirse onun eline en yakın
  // gevşek parça olur (ekranda bulunsun). Kalan parçanın numarasını döndürür.
  sonaGetir(oid = null) {
    const d = this.durum;
    if (d.asama !== 'oyun') return null;
    const gs = Object.entries(d.gruplar);
    if (gs.some(([, g]) => g.t !== null || g.t2 || g.s || g.k)) return null;
    // paylaşılmış parçalarda isteyenin kendi tutabileceği bir parça kalır
    // sahte parçalar yerine konmaz, masada kalır
    const tum = gs.filter(([, g]) => !g.o && g.p.length === 1 && !g.zr && !sahteGrupMu(d, g));
    const kendi = oid ? tum.filter(([k]) => !sahipKilidi(d, oid, Number(k))) : tum;
    const bos = kendi.length ? kendi : tum;
    if (!bos.length) return null;
    const el = oid ? this.elSon(oid) : null;
    let kalan = Number(bos[Math.floor(this.srnd() * bos.length)][0]);
    if (el) {
      let enAz = Infinity;
      for (const [k, g] of bos) {
        const c = this.parcaOrtalari(g, g.x, g.y)[0];
        const l = Math.hypot(c.x - el.x, c.y - el.y);
        if (l < enAz) {
          enAz = l;
          kalan = Number(k);
        }
      }
    }
    const gruplar = gs.map(([k]) => Number(k)).filter((k) => k !== kalan && !d.gruplar[k].o && !sahteGrupMu(d, d.gruplar[k]));
    this.olay({ tip: 'yerlestir', gruplar });
    return kalan;
  }

  // --- 3. paket: sinek ---
  sinekPlanla(ms) {
    const no = ++this.sinekNo;
    if (SN.acik === false && !this.sinekZorla) return;
    this.zamanla(ms, () => {
      if (no !== this.sinekNo) return;
      this.sinekGetir();
    });
  }

  // --- lastik ördek ---
  ordekPlanla(ms) {
    const no = ++this.ordekNo;
    if (!OR || !OR.acik) return;
    this.zamanla(ms, () => {
      if (no !== this.ordekNo) return;
      this.ordekGetir();
    });
  }

  // masaya bir lastik ördek düşer (zorla: deneme modunun düğmesi)
  ordekGetir(zorla = false) {
    const d = this.durum;
    if (d.ordek) return;
    if (!zorla && (!this.sinekUygun() || !this.kendiBos())) {
      this.ordekPlanla(this.sinekUygun() ? KG.bekle : 60000);
      return;
    }
    const p = this.ordekYeri();
    const no = (this.ordekSayac = (this.ordekSayac || 0) + 1);
    this.olay({ tip: 'ordek', h: 'dus', x: p.x, y: p.y, no, sure: OR.dusSure });
    this.zamanla(aralikta(this.srnd, OR.omur), () => this.ordekGit(no));
  }

  // masada boş bir yer: gevşek parçalardan en uzak olan (ördek parçaların üstüne düşüp onları örtmesin)
  ordekYeri() {
    const d = this.durum;
    const yb = d.yapboz;
    const m = yb.masa;
    const pay = 0.7 * yb.s;
    const ortalar = [];
    for (const g of Object.values(d.gruplar)) if (!g.o && !g.s && g.t === null) for (const c of this.parcaOrtalari(g, g.x, g.y)) ortalar.push(c);
    let en = null;
    let tahtaEn = null;
    for (let i = 0; i < 240; i++) {
      const x = m.x + pay + this.srnd() * (m.w - 2 * pay);
      const y = m.y + pay + this.srnd() * (m.h - 2 * pay);
      // yapboz tahtasının üstüne düşmez (parçaların gideceği yeri örtmesin); tahtanın dışında hiç yer yoksa düşer
      const tahtada = x > -pay && y > -pay && x < yb.gen + pay && y < yb.yuk + pay;
      let l = Infinity;
      for (const c of ortalar) l = Math.min(l, Math.hypot(c.x - x, c.y - y));
      if (tahtada) {
        if (!tahtaEn || l > tahtaEn.l) tahtaEn = { x, y, l };
      } else if (!en || l > en.l) en = { x, y, l };
    }
    if (!en) en = tahtaEn;
    if (!en) return { x: yuvarla(m.x + pay), y: yuvarla(m.y + pay) };
    return { x: yuvarla(en.x), y: yuvarla(en.y) };
  }

  ordekGit(no) {
    const d = this.durum;
    if (!d.ordek || (no !== undefined && d.ordek.no !== no)) return;
    this.olay({ tip: 'ordek', h: 'git', sure: OR.gitSure });
    this.ordekPlanla(aralikta(this.srnd, OR.ara));
  }

  // bir el ördeğe bastı: ördek sıkılır, öter (art arda basışlar arası en az sikAra)
  ordekSik(oid) {
    const d = this.durum;
    if (!d.ordek || d.ordek.no === undefined) return;
    const simdi = this.saat();
    if (this.ordekSon && simdi - this.ordekSon < OR.sikAra) return;
    this.ordekSon = simdi;
    this.olay({ tip: 'ordek', h: 'sik', o: oid, sure: OR.sikSure });
  }

  // --- yapıştırıcı ---
  // oid'in yapıştırıcı hakkı kaldı mı (yerine göre sayılır: yeniden girse de aynı)
  yapisHakki(oid) {
    const d = this.durum;
    const p = d.oyuncular[oid];
    if (!YP || !YP.acik || !p) return false;
    return ((d.yapisKullanan || {})[p.yer] || 0) < YP.hak;
  }

  yapisSur(oid, gid) {
    const d = this.durum;
    const g = d.gruplar[gid];
    if (d.asama !== 'oyun' || this.durduMu() || !g || g.o || g.t !== null || g.s || g.k || g.yz || g.yp || !this.yapisHakki(oid)) return;
    this.olay({ tip: 'yapis', h: 'sur', g: gid, o: oid });
  }

  // yapıştırıcılı parçayı süren dışında biri tuttu: eline yapışır
  yapisDenetle(o) {
    const g = this.durum.gruplar[o.g];
    if (!g || !g.yz || g.yz === o.o || this.tutBirakli) return;
    const no = (this.yapisNo = (this.yapisNo || 0) + 1);
    this.olay({ tip: 'yapis', h: 'yapisti', g: o.g, o: o.o, a: g.yz });
    // kimse kurtarmazsa bir süre sonra kendiliğinden kurtulur
    this.zamanla(YP.enCok, () => {
      const gg = this.durum.gruplar[o.g];
      if (no !== this.yapisNo || !gg || gg.yp !== o.o) return;
      this.olay({ tip: 'yapis', h: 'kurtuldu', g: o.g, o: o.o, k: null });
    });
  }

  // --- top ---
  topPlanla(ms) {
    const no = ++this.topNo;
    if (!TP || !TP.acik) return;
    this.zamanla(ms, () => {
      if (no !== this.topNo) return;
      this.topGetir();
    });
  }

  // masanın boş bir yerine bir top gelir, yapbozun ortasına bakar (zorla: deneme modunun düğmesi)
  topGetir(zorla = false) {
    const d = this.durum;
    if (d.top) return;
    if (!zorla && (!this.sinekUygun() || !this.ikisiDeBasinda() || !this.kendiBos())) {
      this.topPlanla(this.sinekUygun() ? KG.bekle : 30000);
      return;
    }
    const yb = d.yapboz;
    const p = this.ordekYeri();
    const a = Math.round(Math.atan2(yb.yuk / 2 - p.y, yb.gen / 2 - p.x) * 100) / 100;
    const no = (this.topSayac = (this.topSayac || 0) + 1);
    this.top = { no, x: p.x, y: p.y, a, son: -Infinity, el: new Map() };
    this.olay({ tip: 'top', h: 'gel', no, x: p.x, y: p.y, a, sure: TP.gelSure });
    this.zamanla(TP.omur, () => this.topSureDoldu(no));
  }

  topGit(no) {
    const d = this.durum;
    if (!d.top || (no !== undefined && d.top.no !== no)) return;
    this.top = null;
    this.olay({ tip: 'top', h: 'git', sure: TP.gitSure });
    this.topPlanla(aralikta(this.srnd, TP.ara));
  }

  // arkadaşının eli (yoksa null)
  arkadasEli(oid) {
    for (const [o2, pl] of Object.entries(this.durum.oyuncular)) {
      if (o2 === oid || !pl.bagli) continue;
      const e = this.elSon(o2);
      if (e) return { o: o2, e };
    }
    return null;
  }

  // topun üstüne bırakılan tek parça: top arkadaşının eline döner ve parçayı ona ateşler
  topaKoy(oid, gid, x, y) {
    const tp = this.top;
    const d = this.durum;
    if (!tp || d.asama !== 'oyun' || this.saat() - tp.son < TP.atisAra) return false;
    const g = d.gruplar[gid];
    if (!g || g.p.length !== 1 || sahteGrupMu(d, g) || g.yp) return false;
    const yb = d.yapboz;
    const s = yb.s;
    const [cx, cy] = grupOrtasi(yb, g);
    const [rx, ry] = dondur(g.a || 0, cx, cy);
    const el = this.elSon(oid);
    const yakin = Math.hypot(x + rx - tp.x, y + ry - tp.y) < TP.yaricap * s || (el && Math.hypot(el.x - tp.x, el.y - tp.y) < TP.yaricap * s);
    if (!yakin) return false;
    const m = yb.masa;
    const pay = 0.6 * s;
    const alan = this.arkadasEli(oid);
    let hx;
    let hy;
    if (alan) {
      hx = Math.min(Math.max(alan.e.x, m.x + pay), m.x + m.w - pay);
      hy = Math.min(Math.max(alan.e.y, m.y + pay), m.y + m.h - pay);
    } else {
      // arkadaşı yoksa baktığı yöne
      hx = tp.x + Math.cos(tp.a) * 5 * s;
      hy = tp.y + Math.sin(tp.a) * 5 * s;
    }
    const a = Math.atan2(hy - tp.y, hx - tp.x);
    // namlunun ucu
    const ux = tp.x + Math.cos(a) * 0.5 * TP.boy * s;
    const uy = tp.y + Math.sin(a) * 0.5 * TP.boy * s;
    const L = Math.hypot(hx - ux, hy - uy);
    const dur = alan ? TP.eldenUzak * this.elBoyuAl(alan.o) : 0;
    const k = L > dur ? (L - dur) / L : 0;
    let tx = Math.min(Math.max(ux + (hx - ux) * k, m.x + pay), m.x + m.w - pay);
    let ty = Math.min(Math.max(uy + (hy - uy) * k, m.y + pay), m.y + m.h - pay);
    tp.son = this.saat();
    tp.a = Math.round(a * 100) / 100;
    // parçayı koyan el topun üstünde kalsa da hemen fırlamaz
    tp.el.set(oid, { bas: null, son: tp.son });
    this.tasima.delete(gid);
    this.olay({ tip: 'top', h: 'atis', o: oid, k: alan ? alan.o : null, g: gid, a: tp.a, x0: yuvarla(ux - rx), y0: yuvarla(uy - ry), x: yuvarla(tx - rx), y: yuvarla(ty - ry), sure: TP.sure, don: this.srnd() < 0.5 ? -1 : 1 });
    return true;
  }

  // boş el topun üstünde bekledi: top eli fırlatır
  topElKontrol(oid, son) {
    const tp = this.top;
    if (!tp || this.durum.asama !== 'oyun') return;
    const s = this.durum.yapboz.s;
    const icinde = this.tuttugu(oid) === null && Math.hypot(son.x - tp.x, son.y - tp.y) < TP.yaricap * s;
    const k = tp.el.get(oid) || { bas: null, son: -Infinity };
    tp.el.set(oid, k);
    if (!icinde) {
      k.bas = null;
      return;
    }
    const simdi = this.saat();
    if (k.bas === null) k.bas = simdi;
    if (simdi - k.bas < TP.elBekle || simdi - k.son < TP.elAra || simdi - tp.son < TP.atisAra / 2) return;
    k.son = simdi;
    k.bas = null;
    tp.son = simdi;
    // eli topun baktığı yönün tersine değil, ağzından dışarı savurur
    const a = tp.a;
    this.olay({ tip: 'top', h: 'el', o: oid, a, dx: Math.round(Math.cos(a) * 100) / 100, dy: Math.round(Math.sin(a) * 100) / 100 });
  }

  // --- muz kabuğu ---
  muzHakki(oid) {
    const d = this.durum;
    const p = d.oyuncular[oid];
    if (!MZ || !MZ.acik || !p) return false;
    return ((d.muzKullanan || {})[p.yer] || 0) < MZ.hak;
  }

  muzKoy(oid, x, y) {
    const d = this.durum;
    if (d.asama !== 'oyun' || this.durduMu() || !sonlu(x) || !sonlu(y) || !this.muzHakki(oid)) return;
    const m = d.yapboz.masa;
    const p = 0.5 * d.yapboz.s;
    if (x < m.x + p || y < m.y + p || x > m.x + m.w - p || y > m.y + m.h - p) return;
    const no = (this.muzSayac = (this.muzSayac || 0) + 1);
    if (!this.muzKoyanlar) this.muzKoyanlar = new Map();
    this.muzKoyanlar.set(no, { o: oid, cikti: false, an: this.saat() });
    this.olay({ tip: 'muz', h: 'koy', no, o: oid, x: yuvarla(x), y: yuvarla(y), a: Math.round(this.srnd() * 628) / 100 });
  }

  // elin son yolu (once -> son) bir kabuğun üstünden geçti mi: elinde parça varsa kayar
  muzKontrol(oid, once, son) {
    const d = this.durum;
    if (!d.muzlar || d.asama !== 'oyun') return;
    const ks = Object.entries(d.muzlar);
    if (!ks.length) return;
    const s = d.yapboz.s;
    const gid = this.tuttugu(oid);
    let g = null;
    if (gid !== null) {
      g = d.gruplar[gid];
      // iki elle ya da yapışık tutulan parça kaymaz
      if (!g || g.t2 !== null || g.yp || g.t !== oid) return;
    }
    if (!this.muzKoyanlar) this.muzKoyanlar = new Map();
    const dt = Math.max(1, son.ts - once.ts) / 1000;
    const vx = (son.x - once.x) / dt;
    const vy = (son.y - once.y) / dt;
    const v = Math.hypot(vx, vy);
    const yeterli = v >= (g ? MZ.hizEsik : MZ.bosHizEsik) * s;
    for (const [no, k] of ks) {
      // koyan, kabuğu koyduğu yerde durduğu için hemen kaymaz: eli bir kez uzaklaşınca o da kayar
      const ky = this.muzKoyanlar.get(Number(no));
      if (ky && ky.o === oid && !ky.cikti) {
        // kabuktan ayrıldığı bu adımda kaymaz, sonrakilerde kayar
        if (Math.hypot(son.x - k.x, son.y - k.y) > MZ.koyanPay * s && this.saat() - ky.an > MZ.koyanSure) ky.cikti = true;
        continue;
      }
      if (!yeterli) continue;
      // kabuğun elin yoluna uzaklığı
      const ux = son.x - once.x;
      const uy = son.y - once.y;
      const l2 = ux * ux + uy * uy || 1;
      const t = Math.max(0, Math.min(1, ((k.x - once.x) * ux + (k.y - once.y) * uy) / l2));
      const l = Math.hypot(once.x + ux * t - k.x, once.y + uy * t - k.y);
      if (l > MZ.yaricap * s) continue;
      this.muzKoyanlar.delete(Number(no));
      const dx = Math.round((vx / v) * 100) / 100;
      const dy = Math.round((vy / v) * 100) / 100;
      if (!g) {
        // boş el kısa bir an kayıp savrulur, kabuk gider
        this.olay({ tip: 'muz', h: 'kaydi', no: Number(no), o: oid, el: true, dx, dy, k: { x: k.x, y: k.y, a: k.a } });
        return;
      }
      // parça elden kaçar: tutulduğu yerden, elin gidişi yönünde kayar
      const x0 = son.x - g.ox;
      const y0 = son.y - g.oy;
      const yol = aralikta(this.srnd, MZ.yol) * s;
      const hedef = this.kaymaSonu(g, x0, y0, vx / v, vy / v, yol);
      this.tasima.delete(gid);
      this.olay({ tip: 'muz', h: 'kaydi', no: Number(no), o: oid, g: gid, dx, dy, x0: yuvarla(x0), y0: yuvarla(y0), x: hedef.x, y: hedef.y, sure: MZ.sure, don: this.srnd() < 0.5 ? -1 : 1, k: { x: k.x, y: k.y, a: k.a } });
      return;
    }
  }

  // --- balon ---
  balonPlanla(ms) {
    const no = ++this.balonNo;
    if (!BL || !BL.acik) return;
    this.zamanla(ms, () => {
      if (no !== this.balonNo) return;
      this.balonGetir();
    });
  }

  // iki el de son zamanlarda kıpırdadı mı (kimse yokken balon inip patlamasın)
  ikisiDeBasinda() {
    const simdi = this.saat();
    const ids = Object.entries(this.durum.oyuncular).filter(([, p]) => p.bagli).map(([k]) => k);
    return ids.length >= 2 && ids.every((k) => {
      const kp = this.elKipir && this.elKipir.get(k);
      return kp && simdi - kp.an < 20000;
    });
  }

  // masaya bir balon iner: gevşek parçaların arasında bir yerin üstüne (zorla: deneme modunun düğmesi)
  balonGetir(zorla = false) {
    const d = this.durum;
    if (d.balon || this.balon) return;
    if (!zorla && (!this.sinekUygun() || !this.ikisiDeBasinda() || !this.kendiBos())) {
      this.balonPlanla(this.sinekUygun() ? KG.bekle : 30000);
      return;
    }
    const yb = d.yapboz;
    const m = yb.masa;
    const pay = 1.2 * yb.s;
    const ortalar = [];
    for (const g of Object.values(d.gruplar)) if (!g.o && !g.s && g.t === null && g.p.length === 1) for (const c of this.parcaOrtalari(g, g.x, g.y)) ortalar.push(c);
    let x;
    let y;
    if (ortalar.length) {
      const c = ortalar[Math.floor(this.srnd() * ortalar.length)];
      x = c.x + (this.srnd() - 0.5) * yb.s;
      y = c.y + (this.srnd() - 0.5) * yb.s;
    } else {
      x = m.x + m.w / 2;
      y = m.y + m.h / 2;
    }
    x = Math.max(m.x + pay, Math.min(m.x + m.w - pay, x));
    y = Math.max(m.y + pay, Math.min(m.y + m.h - pay, y));
    const b = { x: yuvarla(x), y: yuvarla(y), h: BL.basH, vx: 0, vy: 0, vh: -BL.dusus };
    const no = (this.balonSayac = (this.balonSayac || 0) + 1);
    this.balon = { b, an: this.saat(), no, gelis: this.saat(), vur: new Map(), temas: new Map(), son: -Infinity };
    this.olay({ tip: 'balon', h: 'gel', b, no });
    this.balonAdim(no);
  }

  balonSimdi() {
    const bl = this.balon;
    return balonAn(bl.b, (this.saat() - bl.an) / 1000, balonSiniri(this.durum.yapboz));
  }

  // her BL.kontrol ms'de: değen el var mı, masaya değdi mi, süresi doldu mu
  balonAdim(no) {
    this.zamanla(BL.kontrol, () => {
      const bl = this.balon;
      if (!bl || bl.no !== no || this.durum.asama !== 'oyun') return;
      const p = this.balonSimdi();
      if (p.h <= 0) return this.balonPat(p);
      if (this.saat() - bl.gelis > BL.omur && p.h > 0.3) return this.balonGit();
      if (!this.durduMu()) for (const [oid, pl] of Object.entries(this.durum.oyuncular)) if (pl.bagli) this.balonDenetle(oid, p);
      this.balonAdim(no);
    });
  }

  // oid'in eli balona değiyorsa vurur: balon yukarı fırlar, elin gidişi ve elden uzağa doğru kayar
  // basti: balona basıldı (dokunuş): el zaten değiyor olsa da vurur
  balonDenetle(oid, p, basti = false) {
    const bl = this.balon;
    if (!bl || this.durduMu()) return;
    p = p || this.balonSimdi();
    if (p.h > BL.vurMax || p.h <= 0) return;
    const simdi = this.saat();
    const e = this.elSon(oid);
    if (!e || simdi - e.ts > 400) return;
    const s = this.durum.yapboz.s;
    const g = balonGorunen(p, s);
    const dx = g.x - e.x;
    const dy = g.y - e.y;
    const l = Math.hypot(dx, dy);
    // bir el balona bir kez değer: yeniden vurmak için önce ayrılmalı (eli balonda bekletmek vurmaz)
    const degiyor = l <= BL.yaricap * s;
    const once0 = bl.temas.get(oid);
    bl.temas.set(oid, degiyor);
    if (!degiyor || (once0 && !basti)) return;
    if (simdi - (bl.vur.get(oid) ?? -Infinity) < BL.vurAra || simdi - bl.son < BL.vurAra / 2) return;
    const once = this.elZamaninda(oid, simdi - 120);
    const hx = once ? ((e.x - once.x) / Math.max(0.03, (e.ts - once.ts) / 1000 || 0.12)) : 0;
    const hy = once ? ((e.y - once.y) / Math.max(0.03, (e.ts - once.ts) / 1000 || 0.12)) : 0;
    const a = l > 1e-6 ? Math.atan2(dy, dx) : this.srnd() * Math.PI * 2;
    let vx = hx * BL.elKat + Math.cos(a) * BL.itme * s;
    let vy = hy * BL.elKat + Math.sin(a) * BL.itme * s;
    const v = Math.hypot(vx, vy);
    const en = BL.enCokHiz * s;
    if (v > en) {
      vx *= en / v;
      vy *= en / v;
    }
    const b = { x: yuvarla(p.x), y: yuvarla(p.y), h: Math.round(p.h * 1000) / 1000, vx: yuvarla(vx), vy: yuvarla(vy), vh: BL.vurH };
    bl.b = b;
    bl.an = simdi;
    bl.son = simdi;
    bl.vur.set(oid, simdi);
    this.olay({ tip: 'balon', h: 'vur', o: oid, b, sure: BL.basSure });
  }

  // masaya değdi: patlar; yakındaki tek, gevşek parçalar dağılır (oturmuş ve birleşmiş olanlar yerinde kalır)
  balonPat(p) {
    const d = this.durum;
    const yb = d.yapboz;
    const s = yb.s;
    const m = yb.masa;
    const kaymalar = [];
    for (const [k, g] of Object.entries(d.gruplar)) {
      if (g.o || g.t !== null || g.t2 || g.s || g.k || g.p.length !== 1) continue;
      const c = this.parcaOrtalari(g, g.x, g.y)[0];
      const dx = c.x - p.x;
      const dy = c.y - p.y;
      const l = Math.hypot(dx, dy);
      if (l > BL.patR * s) continue;
      const a = l > 1e-6 ? Math.atan2(dy, dx) : this.srnd() * Math.PI * 2;
      const u = aralikta(this.srnd, BL.patMesafe) * s * (1 - (0.4 * l) / (BL.patR * s));
      let x = g.x + Math.cos(a) * u;
      let y = g.y + Math.sin(a) * u;
      // parçanın ortası masada kalsın
      const cx = Math.max(m.x + 0.5 * s, Math.min(m.x + m.w - 0.5 * s, c.x + (x - g.x)));
      const cy = Math.max(m.y + 0.5 * s, Math.min(m.y + m.h - 0.5 * s, c.y + (y - g.y)));
      x = g.x + (cx - c.x);
      y = g.y + (cy - c.y);
      kaymalar.push({ g: Number(k), x: yuvarla(x), y: yuvarla(y) });
    }
    this.balon = null;
    this.olay({ tip: 'balon', h: 'pat', x: yuvarla(p.x), y: yuvarla(p.y), kaymalar, sure: BL.patSure });
    this.balonPlanla(aralikta(this.srnd, BL.ara));
  }

  // uzun süre havada tutuldu: uçup gider
  balonGit() {
    if (!this.balon && !this.durum.balon) return;
    const p = this.balon ? this.balonSimdi() : null;
    this.balon = null;
    this.olay({ tip: 'balon', h: 'git', b: p ? { x: yuvarla(p.x), y: yuvarla(p.y), h: Math.round(p.h * 1000) / 1000, vx: 0, vy: 0, vh: 0 } : undefined, sure: BL.gitSure });
    this.balonPlanla(aralikta(this.srnd, BL.ara));
  }

  // sineğin gelebileceği an mı: oyun sürüyor, iki kişi bağlı, yapbozun sonu değil
  sinekUygun() {
    const d = this.durum;
    return d.asama === 'oyun' && !this.durduMu() && this.bagliSayisi() >= 2 && Object.values(d.gruplar).filter((g) => !g.o).length >= 4;
  }

  // masada rastgele bir yer (bazen bir parçanın ortası)
  // hepYakin: hep yakındaki bir yer (yürüyen tür masanın öbür ucuna sıçramaz)
  sinekYeri(yakin, enAz, enCok, hepYakin = false) {
    const d = this.durum;
    const yb = d.yapboz;
    const m = yb.masa;
    const pay = 0.5 * yb.s;
    for (let i = 0; i < 20; i++) {
      let x;
      let y;
      if (!yakin || (!hepYakin && this.srnd() < 0.35)) {
        const gs = Object.values(d.gruplar).filter((g) => !g.s && g.t === null);
        if (gs.length && this.srnd() < 0.6) {
          const g = gs[Math.floor(this.srnd() * gs.length)];
          const ps = this.parcaOrtalari(g, g.x, g.y);
          const p = ps[Math.floor(this.srnd() * ps.length)];
          x = p.x + (this.srnd() - 0.5) * 0.3 * yb.s;
          y = p.y + (this.srnd() - 0.5) * 0.3 * yb.s;
        } else {
          x = m.x + pay + this.srnd() * (m.w - 2 * pay);
          y = m.y + pay + this.srnd() * (m.h - 2 * pay);
        }
      } else {
        const a = this.srnd() * Math.PI * 2;
        const l = (enAz + (enCok - enAz) * this.srnd()) * yb.s;
        x = yakin.x + Math.cos(a) * l;
        y = yakin.y + Math.sin(a) * l;
      }
      if (x < m.x + pay || y < m.y + pay || x > m.x + m.w - pay || y > m.y + m.h - pay) continue;
      if (yakin && enAz && Math.hypot(x - yakin.x, y - yakin.y) < enAz * yb.s * 0.8) continue;
      return { x: yuvarla(x), y: yuvarla(y) };
    }
    return { x: yuvarla(m.x + m.w / 2), y: yuvarla(m.y + m.h / 2) };
  }

  // zorla: deneme modunun "çağır" düğmesi (beklemeden, bağlı kişi sayısına bakmadan gelir)
  sinekGetir(zorla = false, tur = null) {
    const d = this.durum;
    if (this.sinek) return;
    if (!tur) tur = SN.tur === 'karisik' && SN.cesit && SN.cesit.length ? SN.cesit[Math.floor(this.srnd() * SN.cesit.length)] : SN.tur;
    if (!zorla && (!this.sinekUygun() || !this.kendiBos())) {
      this.sinekPlanla(this.sinekUygun() ? KG.bekle : 60000);
      return;
    }
    const yb = d.yapboz;
    const m = yb.masa;
    // masanın bir kenarının dışından gelir
    const a = this.srnd() * Math.PI * 2;
    const R = Math.hypot(m.w, m.h) * 0.6;
    const x0 = yuvarla(m.x + m.w / 2 + Math.cos(a) * R);
    const y0 = yuvarla(m.y + m.h / 2 + Math.sin(a) * R);
    const p = this.sinekYeri(null);
    const simdi = this.saat();
    this.sinek = { x: p.x, y: p.y, no: this.sinekNo, omurBitis: simdi + aralikta(this.srnd, SN.omur), hareketBitis: 0, tepki: null, adim: 0, tur };
    const T = sinekTuru(tur);
    if (T.yurur) {
      // yürüyen tür: masanın kenarının hemen dışından, gideceği yere yakın bir yerden girer
      const k = this.kenarDisi(p);
      this.sinekHareket('gel', k.x, k.y, p.x, p.y, this.yurumeSuresi(k, p, T.hiz));
      this.konmaDenetle(this.sinek);
      return;
    }
    this.sinekHareket('gel', x0, y0, p.x, p.y, T.gel);
    if (tur === 'kelebek' || T.yurur) this.konmaDenetle(this.sinek);
  }

  // Kelebek ele konar: masadaki kelebek dururken bir el masanın üstünde bir süre kıpırdamadan durursa
  // kelebek o ele uçup konar (sırtına ya da işaret parmağına). Bu denetim kelebek gidene kadar sürer.
  konmaDenetle(sn) {
    const K = SN.konma;
    if (!K || !K.acik) return;
    this.zamanla(K.denetim, () => {
      if (this.sinek !== sn) return;
      this.konmaDenetle(sn);
      const simdi = this.saat();
      if (sn.el !== undefined && sn.el !== null) return;
      const Tt = sinekTuru(sn.tur);
      if (Tt.tirmanmaz || sn.saklandi) return;
      // karınca dolaşırken de (yürüyüş ortasında) ele yönelebilir; kaçarken, girerken, çıkarken değil
      const hareketli = simdi < sn.hareketBitis && !(Tt.yurur && sn.hareket && sn.hareket.h === 'yuru');
      if (hareketli || sn.tepki || (sn.kalkis && simdi - sn.kalkis < K.ara)) return;
      if (simdi >= sn.omurBitis || !this.sinekUygun()) return;
      const yb = this.durum.yapboz;
      const m = yb.masa;
      let en = null;
      const simdiYer = Tt.yurur ? this.sinekSimdi(sn, simdi) : sn;
      for (const [oid, kp] of this.elKipir || []) {
        const o = this.durum.oyuncular[oid];
        if (!o || !o.bagli || simdi - kp.an < K.durma) continue;
        const e = this.elSon(oid);
        if (!e) continue;
        // el masanın üstünde olmalı
        if (e.x < m.x || e.y < m.y || e.x > m.x + m.w || e.y > m.y + m.h) continue;
        const l = Math.hypot(e.x - simdiYer.x, e.y - simdiYer.y);
        if (!en || l < en.l) en = { oid, e, l };
      }
      if (!en) return;
      const T = sinekTuru(sn.tur);
      // karınca yalnız yakındaki ele, yürüyerek gider ve parmağından tırmanır
      if (T.yurur && en.l > (T.tirmanMesafe || 3) * this.elBoyuAl(en.oid)) return;
      const nereden = T.yurur ? this.sinekSimdi(sn, simdi) : sn;
      const sure = T.yurur ? this.yurumeSuresi(nereden, en.e, T.hiz) + 600 : K.sure;
      sn.el = en.oid;
      sn.kalma = simdi + sure + aralikta(this.srnd, K.kalma);
      const yer = T.yurur ? 1 : this.srnd() < 0.4 ? 1 : 0; // 0 sırt, 1 işaret parmağı
      const aci = yer ? 0 : (this.srnd() - 0.5) * 1.4;
      this.sinekHareket('kon', nereden.x, nereden.y, yuvarla(en.e.x), yuvarla(en.e.y), sure, 1e9, false, { o: en.oid, yer, aci: Math.round(aci * 100) / 100 });
      // elde kalma süresi dolunca kendi kalkar (bu konuş için; araya başka konuş girdiyse onunki geçerli)
      const konNo = (sn.konNo = (sn.konNo || 0) + 1);
      this.zamanla(sn.kalma - simdi, () => {
        if (this.sinek === sn && sn.el === en.oid && sn.konNo === konNo) this.eldenKalk(sn, en.oid);
      });
    });
  }

  // --- kaplumbağa kargo ---
  // Kaplumbağanın sırtına bırakılan tek parça (fırlatılmadan): parça kaplumbağanın sırtına oturur, kaplumbağa
  // ağır ağır arkadaşının eline doğru yürür, elin biraz önünde parçayı masaya bırakır. Yolda parça kimsede
  // değildir ve tutulamaz (iki ekranda da sırtta görünür); başka bir şey onu kıpırdatmaz.
  kargoAl(oid, gid, x, y, vEl) {
    const sn = this.sinek;
    const K = SN.kargo;
    if (!K || !K.acik || !sn || this.durum.asama !== 'oyun') return false;
    const T = sinekTuru(sn.tur);
    if (!T.tasir || sn.kargo || vEl >= F.esik) return false;
    const simdi = this.saat();
    if (sn.hareket && simdi < sn.hareketBitis && (sn.hareket.h === 'gel' || sn.hareket.h === 'git' || sn.hareket.h === 'cik')) return false;
    const d = this.durum;
    const g = d.gruplar[gid];
    if (!g || g.p.length > K.enCokParca || sahteGrupMu(d, g)) return false;
    const yb = d.yapboz;
    const [cx, cy] = grupOrtasi(yb, g);
    const [rx, ry] = dondur(g.a || 0, cx, cy);
    const p = this.sinekSimdi(sn, simdi);
    const el = this.elSon(oid);
    const yakin = Math.hypot(x + rx - p.x, y + ry - p.y) < K.mesafe * yb.s || (el && Math.hypot(el.x - p.x, el.y - p.y) < K.mesafe * yb.s);
    if (!yakin) return false;
    // götüreceği el: bağlı öbür oyuncunun eli (yoksa bırakılmaz, parça olağan bırakılır)
    let alan = null;
    for (const [o2, pl] of Object.entries(d.oyuncular)) {
      if (o2 === oid || !pl.bagli) continue;
      const e = this.elSon(o2);
      if (e) alan = { o: o2, e };
    }
    if (!alan) return false;
    const m = yb.masa;
    const pay = 0.6 * yb.s;
    const ex = Math.min(Math.max(alan.e.x, m.x + pay), m.x + m.w - pay);
    const ey = Math.min(Math.max(alan.e.y, m.y + pay), m.y + m.h - pay);
    const L = Math.hypot(ex - p.x, ey - p.y);
    const dur = K.eldenUzak * this.elBoyuAl(alan.o);
    const k = L > dur ? (L - dur) / L : 0;
    const hedef = { x: yuvarla(p.x + (ex - p.x) * k), y: yuvarla(p.y + (ey - p.y) * k) };
    const hx = yuvarla(p.x - rx);
    const hy = yuvarla(p.y - ry);
    // parça sırtta: o andan bırakılana kadar kimsede değil, tutulamaz
    this.olay({ tip: 'birakildi', g: gid, hedef: gid, hx, hy, birlesen: [gid], oturdu: false, yukle: alan.o });
    sn.kargo = { g: gid, o: alan.o };
    const yola = () => {
      // kaplumbağa bu arada gittiyse (parçayı bırakmıştır) yola koyulmaz
      if (this.sinek !== sn || !sn.kargo || sn.kargo.g !== gid) return;
      const sure = Math.min(K.enCokSure, this.yurumeSuresi(p, hedef, T.tasiHiz));
      this.sinekHareket('tasi', yuvarla(p.x), yuvarla(p.y), hedef.x, hedef.y, sure, K.sonraDur, false, { g: gid, o: alan.o, a: oid });
      this.zamanla(sure, () => this.kargoBirak(sn));
    };
    // kabuğundaysa önce çıkar, sonra yola koyulur
    if (sn.saklandi) {
      sn.saklandi = null;
      sn.kargoSon = simdi + T.cikmaSure;
      this.sinekHareket('cik', yuvarla(p.x), yuvarla(p.y), yuvarla(p.x), yuvarla(p.y), T.cikmaSure, 400);
      this.zamanla(T.cikmaSure, yola);
    } else yola();
    return true;
  }

  // kaplumbağa parçayı olduğu yere bırakır (vardığında ya da masadan giderken)
  kargoBirak(sn) {
    if (!sn || !sn.kargo) return;
    const { g: gid } = sn.kargo;
    sn.kargo = null;
    sn.kargoSon = this.saat();
    const d = this.durum;
    const g = d.gruplar[gid];
    if (!g || !g.k) return;
    const yb = d.yapboz;
    const [cx, cy] = grupOrtasi(yb, g);
    const [rx, ry] = dondur(g.a || 0, cx, cy);
    const p = this.sinekSimdi(sn, this.saat());
    // parçayı önüne bırakır (yürüdüğü yönde), masanın içinde
    const h = sn.hareket;
    const hx = h ? h.x - h.x0 : 0;
    const hy = h ? h.y - h.y0 : 0;
    const hl = Math.hypot(hx, hy);
    const ileri = SN.kargo.onune * yb.s;
    const m = yb.masa;
    const pay = 0.5 * yb.s;
    const bx = Math.min(Math.max(p.x + (hl > 1e-6 ? (hx / hl) * ileri : 0), m.x + pay), m.x + m.w - pay);
    const by = Math.min(Math.max(p.y + (hl > 1e-6 ? (hy / hl) * ileri : 0), m.y + pay), m.y + m.h - pay);
    const s = birakmaSonucu(d, gid, yuvarla(bx - rx), yuvarla(by - ry));
    this.olay({ tip: 'birakildi', g: gid, ...s, kargo: true });
    if (hepsiOturdu(d)) this.olay({ tip: 'asama', asama: 'bitti' });
  }

  // kaplumbağa kabuğuna çekilir; bütün eller uzaklaşıp bir süre öyle kalınca yavaşça çıkar ve yoluna devam eder
  saklan(sn, oid) {
    const T = sinekTuru(sn.tur);
    const n = this.sinekSimdi(sn, this.saat());
    sn.saklandi = { oid, an: this.saat() };
    this.sinekHareket('saklan', yuvarla(n.x), yuvarla(n.y), yuvarla(n.x), yuvarla(n.y), 0, 1e9);
    const bak = () => {
      if (this.sinek !== sn || !sn.saklandi) return;
      const simdi = this.saat();
      let yakin = false;
      for (const [o2] of this.elGecmis || []) {
        const pl = this.durum.oyuncular[o2];
        const e = this.elSon(o2);
        if (!pl || !pl.bagli || !e) continue;
        if (Math.hypot(e.x - sn.x, e.y - sn.y) < T.saklanMesafe * 1.3 * this.elBoyuAl(o2)) yakin = true;
      }
      if (yakin) sn.saklandi.an = simdi;
      if (simdi - sn.saklandi.an < T.cikmaBekle) {
        this.zamanla(300, bak);
        return;
      }
      sn.saklandi = null;
      this.sinekHareket('cik', sn.x, sn.y, sn.x, sn.y, T.cikmaSure, 300 + this.srnd() * 600);
    };
    this.zamanla(T.cikmaBekle, bak);
  }

  // kelebek elden kalkar: elden biraz uzağa uçar (git: masadan gider)
  eldenKalk(sn, oid, git = false) {
    const e = this.elSon(oid) || sn;
    sn.el = null;
    sn.kalkis = this.saat();
    sn.x = yuvarla(e.x);
    sn.y = yuvarla(e.y);
    if (git || this.saat() >= sn.omurBitis) {
      this.sinekGit();
      return;
    }
    const p = this.sinekYeri(sn, 2.5, 4.5);
    const T = sinekTuru(sn.tur);
    if (T.yurur) {
      if (this.ugurIpucu(sn)) return;
      // karınca elden iner, yürüyerek uzaklaşır
      const q = this.sinekYeri(sn, 1.5, 2.5, true);
      this.sinekHareket('kac', sn.x, sn.y, q.x, q.y, this.yurumeSuresi(sn, q, T.kacisHiz), 400 + this.srnd() * 900);
      return;
    }
    this.sinekHareket('kac', sn.x, sn.y, p.x, p.y, T.kacis[0] + this.srnd() * (T.kacis[1] - T.kacis[0]), 600 + this.srnd() * 1200);
  }

  // bir hareket (uçuş ya da yürüyüş), ardından dinlenme; sonra sonraki adım
  sinekHareket(h, x0, y0, x, y, sure, dur, ovus, ek = null) {
    const sn = this.sinek;
    if (!sn) return;
    const T = sinekTuru(sn.tur);
    if (dur === undefined) dur = T.dinlen ? aralikta(this.srnd, T.dinlen) : 700 + this.srnd() * 1900;
    if (ovus === undefined) ovus = T.yurur ? false : this.srnd() < 0.55;
    sn.x = x;
    sn.y = y;
    sn.tepki = null;
    const simdi = this.saat();
    sn.hareketBitis = simdi + sure;
    sn.hareket = { h, x0, y0, x, y, bas: simdi, sure };
    const adim = ++sn.adim;
    this.olay({ tip: 'sinek', h, x0: yuvarla(x0), y0: yuvarla(y0), x, y, sure: Math.round(sure), dur: Math.round(Math.min(dur, 60000)), ovus, tur: sn.tur, ...(ek || {}) });
    if (h === 'kon' || h === 'saklan' || h === 'kay') return; // elde ya da kabuğunda: bitişi el (kayarken sürpriz) belirler
    this.zamanla(sure + dur, () => {
      if (this.sinek !== sn || sn.adim !== adim) return;
      this.sinekAdim();
    });
  }

  sinekAdim() {
    const sn = this.sinek;
    if (!sn) return;
    if (this.saat() >= sn.omurBitis || !this.sinekUygun()) {
      this.sinekGit();
      return;
    }
    const T = sinekTuru(sn.tur);
    if (T.yurur) {
      if (this.surprizSinekAdim(sn)) return;
      const p = this.sinekYeri(sn, T.adim[0], T.adim[1], true);
      if (this.kaplumbagaMuzYolu(sn, p)) return;
      this.sinekHareket('yuru', sn.x, sn.y, p.x, p.y, this.yurumeSuresi(sn, p, T.hiz));
      return;
    }
    if (this.srnd() < T.yuru) {
      // kısa yürüyüş
      const p = this.sinekYeri(sn, 0.2, 0.6);
      this.sinekHareket('yuru', sn.x, sn.y, p.x, p.y, 350 + this.srnd() * 450);
    } else {
      const p = this.sinekYeri(sn, 1.5, 4);
      this.sinekHareket('uc', sn.x, sn.y, p.x, p.y, T.ucus[0] + this.srnd() * (T.ucus[1] - T.ucus[0]));
    }
  }

  sinekGit() {
    const sn = this.sinek;
    if (!sn) return;
    if (sn.kargo) this.kargoBirak(sn);
    if (sn.el !== undefined && sn.el !== null) {
      const e = this.elSon(sn.el);
      if (e) {
        sn.x = yuvarla(e.x);
        sn.y = yuvarla(e.y);
      }
      sn.el = null;
    }
    const m = this.durum.yapboz.masa;
    const T = sinekTuru(sn.tur);
    if (T.yurur) {
      // en yakın kenardan yürüyerek çıkar
      const k = this.kenarDisi(sn);
      this.sinek = null;
      this.olay({ tip: 'sinek', h: 'git', x0: sn.x, y0: sn.y, x: k.x, y: k.y, sure: Math.round(this.yurumeSuresi(sn, k, T.hiz)), dur: 0, ovus: false, tur: sn.tur });
      this.sinekPlanla(aralikta(this.srnd, SN.sonra));
      return;
    }
    const a = this.srnd() * Math.PI * 2;
    const R = Math.hypot(m.w, m.h) * 0.6;
    this.sinek = null;
    this.olay({ tip: 'sinek', h: 'git', tur: sn.tur, x0: sn.x, y0: sn.y, x: yuvarla(m.x + m.w / 2 + Math.cos(a) * R), y: yuvarla(m.y + m.h / 2 + Math.sin(a) * R), sure: sinekTuru(sn.tur).git, dur: 0, ovus: false });
    this.sinekPlanla(aralikta(this.srnd, SN.sonra));
  }

  // yürüyen tür için: a'dan b'ye hiz (parça boyu/sn) ile kaç ms
  yurumeSuresi(a, b, hiz) {
    const s = this.durum.yapboz.s;
    return (Math.hypot(b.x - a.x, b.y - a.y) / (hiz * s)) * 1000;
  }

  // p'ye en yakın masa kenarının hemen dışında, p'nin hizasında (biraz kaydırılmış) bir nokta
  kenarDisi(p) {
    const yb = this.durum.yapboz;
    const m = yb.masa;
    const dis = 0.6 * yb.s;
    const kay = (this.srnd() - 0.5) * 2 * yb.s;
    const uz = [p.x - m.x, m.x + m.w - p.x, p.y - m.y, m.y + m.h - p.y];
    const i = uz.indexOf(Math.min(...uz));
    const x = i === 0 ? m.x - dis : i === 1 ? m.x + m.w + dis : Math.min(Math.max(p.x + kay, m.x), m.x + m.w);
    const y = i === 2 ? m.y - dis : i === 3 ? m.y + m.h + dis : Math.min(Math.max(p.y + kay, m.y), m.y + m.h);
    return { x: yuvarla(x), y: yuvarla(y) };
  }

  // yürüyen türün şu anki yeri (yürürken)
  sinekSimdi(sn, simdi) {
    if (sn.el !== undefined && sn.el !== null && simdi >= sn.hareketBitis) return this.elSon(sn.el) || { x: sn.x, y: sn.y };
    const hr = sn.hareket;
    if (!hr || simdi >= hr.bas + hr.sure) return { x: sn.x, y: sn.y };
    const t = (simdi - hr.bas) / hr.sure;
    return { x: hr.x0 + (hr.x - hr.x0) * t, y: hr.y0 + (hr.y - hr.y0) * t };
  }

  // el sineğe yaklaşınca sinek kısa bir tepki süresinden sonra kaçar. O arada çok hızlı gelen el
  // sineğe değerse sinek vurulur (sersemler, sonra uçup gider).
  sinekElKontrol(oid, once, son) {
    const sn = this.sinek;
    if (!sn || sn.vuruldu) return;
    const simdi = this.saat();
    const T = sinekTuru(sn.tur);
    if (sn.el !== undefined && sn.el !== null) {
      // ele konmuş (ya da konmaya uçuyor): o el hızlı oynarsa ya da öbür el hızlı yaklaşırsa uçar
      const K = SN.konma;
      const boy = this.elBoyuAl(oid);
      // hız son ~120 ms üstünden (tek örnekteki sıçrama kelebeği kaldırmasın)
      const ilk = this.elZamaninda(oid, son.ts - 120) || once;
      const dt = (son.ts - ilk.ts) / 1000;
      const v = dt > 0.004 ? Math.hypot(son.x - ilk.x, son.y - ilk.y) / dt / boy : 0;
      if (oid === sn.el) {
        if (v >= K.kalk) this.eldenKalk(sn, oid);
        return;
      }
      const e = this.elSon(sn.el);
      if (e && v >= K.kalk && Math.hypot(son.x - e.x, son.y - e.y) < SN.kacma * boy) this.eldenKalk(sn, sn.el);
      return;
    }
    if (sn.saklandi) return;
    if (T.saklanir) {
      // kaplumbağa kaçmaz: el yaklaşınca (girerken de) olduğu yerde durur, başını ve bacaklarını kabuğuna
      // çeker; kabuktan çıkarken ve masadan giderken değil
      if (simdi < sn.hareketBitis && sn.hareket && (sn.hareket.h === 'cik' || sn.hareket.h === 'git')) return;
      // parça getiren el (sırtına koyacak), taşırken ve parçayı bıraktıktan hemen sonra saklanmaz
      if (this.tuttugu(oid) !== null || sn.kargo || (sn.kargoSon && simdi - sn.kargoSon < SN.kargo.saklanmaArasi)) return;
      const yer = this.sinekSimdi(sn, simdi);
      if (Math.hypot(son.x - yer.x, son.y - yer.y) < T.saklanMesafe * this.elBoyuAl(oid)) this.saklan(sn, oid);
      return;
    }
    if (T.yurur) {
      // karınca yürürken de kaçar (çoğu zaman yürüyor); kaçarken, girerken ve çıkarken değil
      if (simdi < sn.hareketBitis && sn.hareket && sn.hareket.h !== 'yuru') return;
    } else if (simdi < sn.hareketBitis) return; // uçarken ya da yürürken
    const yer = T.yurur ? this.sinekSimdi(sn, simdi) : sn;
    const boy = this.elBoyuAl(oid);
    const dt = (son.ts - once.ts) / 1000;
    const v = dt > 0.004 ? Math.hypot(son.x - once.x, son.y - once.y) / dt / boy : 0;
    // hareket parçasının sineğe en yakın yeri
    const ax = son.x - once.x;
    const ay = son.y - once.y;
    const L2 = ax * ax + ay * ay;
    const t = L2 > 0 ? Math.max(0, Math.min(1, ((yer.x - once.x) * ax + (yer.y - once.y) * ay) / L2)) : 1;
    const l = Math.hypot(once.x + ax * t - yer.x, once.y + ay * t - yer.y);
    if (v >= sinekTuru(sn.tur).vurma && l <= SN.vurmaMesafesi * boy) {
      sn.vuruldu = true;
      sn.adim++;
      this.olay({ tip: 'sinek', h: 'vuruldu', tur: sn.tur, o: oid, x0: sn.x, y0: sn.y, x: sn.x, y: sn.y, sure: 0, dur: 1400, ovus: false });
      this.zamanla(1400, () => {
        if (this.sinek === sn) this.sinekGit();
      });
      return;
    }
    const uzak = Math.hypot(son.x - yer.x, son.y - yer.y);
    // karınca: yaklaşan el yavaş da olsa kaçırır, el tam üstüne geldiyse duran el de (hiçbir el ezmez);
    // uzakta kıpırdamadan duran el kaçırmaz (karınca ona tırmanabilir)
    const urker = T.yurur ? v >= 0.05 || uzak < 0.45 * boy : v >= 0.4;
    if (sn.tepki || uzak > SN.kacma * boy || !urker) return;
    sn.tepki = { oid, x: son.x, y: son.y };
    const adim = sn.adim;
    this.zamanla(SN.tepki, () => {
      if (this.sinek !== sn || sn.adim !== adim || sn.vuruldu) return;
      // elden uzağa kaçar (yürüyen tür, şu an bulunduğu yerden)
      if (T.yurur) {
        const n = this.sinekSimdi(sn, this.saat());
        sn.x = yuvarla(n.x);
        sn.y = yuvarla(n.y);
      }
      const e = this.elSon(oid) || sn.tepki;
      const yb = this.durum.yapboz;
      let a = Math.atan2(sn.y - e.y, sn.x - e.x) + (this.srnd() - 0.5) * 1.2;
      const m = yb.masa;
      const pay = 0.5 * yb.s;
      let x;
      let y;
      for (let i = 0; i < 8; i++) {
        const l = (2.5 + this.srnd() * 1.5) * yb.s;
        x = sn.x + Math.cos(a) * l;
        y = sn.y + Math.sin(a) * l;
        if (x > m.x + pay && y > m.y + pay && x < m.x + m.w - pay && y < m.y + m.h - pay) break;
        a += Math.PI / 4;
      }
      x = Math.min(Math.max(x, m.x + pay), m.x + m.w - pay);
      y = Math.min(Math.max(y, m.y + pay), m.y + m.h - pay);
      if (T.yurur) {
        const k = { x: yuvarla(x), y: yuvarla(y) };
        this.sinekHareket('kac', sn.x, sn.y, k.x, k.y, this.yurumeSuresi(sn, k, T.kacisHiz), 400 + this.srnd() * 900);
        return;
      }
      this.sinekHareket('kac', sn.x, sn.y, yuvarla(x), yuvarla(y), sinekTuru(sn.tur).kacis[0] + this.srnd() * (sinekTuru(sn.tur).kacis[1] - sinekTuru(sn.tur).kacis[0]), 500 + this.srnd() * 1200);
    });
  }

  yeniYapboz({ tohum, sutun, satir, gen, yuk, gorselHash, adet, donuk, paylasim, gizli, karanlik, sahte, sarki, video }) {
    const kur = yapbozKur({ tohum, sutun, satir, gen, yuk, gorselHash, adet, donuk, paylasim, gizli, karanlik, sahte, sarki, video });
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

surprizKur(HostMantik);
