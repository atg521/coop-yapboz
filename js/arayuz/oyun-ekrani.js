// Oyun ekranı: tuval, çizim döngüsü, fare/dokunma, şakaların görüntüsü.

import { CanliEller } from '../cizim/canli-el/canli-el.js';
import { kayitliAyar, ayarKaydet, ayarDuzelt } from '../cizim/canli-el/hareket.js';
import { AYARLAR } from '../ayarlar.js';
import { M } from './metin.js';
import { Sahne, kameraHesapla, ekrana, dunyaya } from '../cizim/sahne.js';
import { kesimOlustur } from '../cekirdek/kesim.js';
import { dondur, grupOrtasi, sahipKilidi } from '../cekirdek/durum.js';
import { agirlik } from '../cekirdek/agirlik.js';
import { parcaResimleri, parcaYollari } from '../cizim/parca-resim.js';
import { VideoParcalar } from '../cizim/video-parca.js';
import { tuvalOlustur } from './tarayici.js';
import { SinekGorunumu } from '../cizim/sinek.js';
import { KelebekGorunumu } from '../cizim/kelebek.js';
import { KarincaGorunumu, UgurGorunumu, KaplumbagaGorunumu } from '../cizim/karinca.js';
import { OrdekGorunumu } from '../cizim/ordek.js';
import { TekrarOynatici } from '../cekirdek/tekrar.js';
import { BalonGorunumu } from '../cizim/balon.js';
import { MuzGorunumu } from '../cizim/muz.js';
import { TopGorunumu } from '../cizim/top.js';
import { SurprizEkrani } from '../cizim/surpriz.js';
import { balonSiniri } from '../cekirdek/balon.js';
import { ses } from '../ses/ses.js';
import { SarkiPaneli } from './ortak-sarki.js';

const $ = (id) => document.getElementById(id);
const UST = 48; // üst çubuk yüksekliği
// sağ üstteki referans resmin genişliği (stil.css #resim-onizleme ile aynı: clamp(90px, 22vw, 220px))
export function resimGenisligi(w) {
  return Math.min(220, Math.max(90, w * 0.22));
}

// yüzük seçimi: bu tarayıcıda saklanır
const YUZUK_SIRA = ['yok', 'altin', 'gumus'];
function yuzukSecimi() {
  try {
    const v = localStorage.getItem('cy:yuzuk');
    return YUZUK_SIRA.includes(v) ? v : 'yok';
  } catch {
    return 'yok';
  }
}
function yuzukKaydet(v) {
  try {
    localStorage.setItem('cy:yuzuk', v);
  } catch {
    /* depo kapalı */
  }
}

export class OyunEkrani {
  constructor({ oda, oyuncuId, rol }) {
    this.oda = oda;
    this.ben = oyuncuId;
    this.rol = rol;
    this.tuval = $('tuval');
    this.ctx = this.tuval.getContext('2d');
    this.sahne = new Sahne();
    this.gorsel = null; // { hash, kaynak }
    this.kesim = null;
    this.kesimAnahtar = null;
    this.resimler = null;
    this.resimOlcek = 0;
    this.yollar = null;
    this.kam = null;
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.pozUst = new Map(); // oid -> {poz, bitis}
    this.cekismeler = new Map(); // g -> {sahip, kapan, bitis}
    this.cekismeSayac = null; // {g, sayi, bitis}
    this.parilti = []; // beşlik efekti
    this.ipucuBitis = 0;
    this.uzerinde = null;
    this.calisiyor = false;
    // boştaki el: son kıpırdama (ekran px ve zaman)
    this.sonHareket = performance.now();
    this.sonHareketYer = null;
    this.uyuyordu = false;
    this.gosteriyor = false; // boş yere basılı tutup bir yeri gösteriyorum
    this.avucAcik = false; // boş yere iki kez basıp basılı tutuyorum: avucum yukarı (el ele)
    this.sonBosTik = null; // boş yere son kısa basış { t, sx, sy }
    this.kaldiriyor = false; // bak ne buldum: tuttuğum parçayı kaldırıyorum
    this.yorgunlar = new Map(); // oid -> {g, bas, kalan}  ağır kısmı tek başına taşıyan yorgun el
    this.supuruyor = false; // sağ tuşla boş yeri sürükleyip avuçla parça itiyorum
    this.sinek = null; // SinekGorunumu
    this.muz = new MuzGorunumu();
    this.denetim = document.createElement('canvas').getContext('2d'); // isPointInPath için
    this.patlar = []; // çarpma anındaki "şap" çizgileri: {x, y, dx, dy, bas, guc}
    this.temasBekleyen = []; // ekranda eller değince oynayacak etkiler (çarpma, beşlik, dürtme, sinek)
    this.canliEliYukle();
    this.ses = ses;
    ses.kilidiAcmayiBekle();
    this.girdiKur();
    oda.dinle((o) => this.olay(o));
  }

  basla() {
    if (this.calisiyor) return;
    this.calisiyor = true;
    const dongu = (t) => {
      if (!this.calisiyor) return;
      try {
        this.kare(t);
      } catch (e) {
        console.error(e);
      }
      requestAnimationFrame(dongu);
    };
    requestAnimationFrame(dongu);
    // sekme arkadayken çizim durur; boştaki elin pozu yine de ilerlesin (el mesajı gitmeye devam eder)
    this.bostaSayac = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden && !this.oda.oturum.tutma) {
        const p = this.bostaPozu(performance.now(), true);
        if (p) this.oda.elEk.p = p;
      }
    }, 1000);
  }

  durdur() {
    this.calisiyor = false;
    if (this.sarki) this.sarki.guncelle({ yapboz: null });
    clearInterval(this.bostaSayac);
  }

  // Canlı el: el modeli WebGL ile her karede çizilir. WebGL açılmazsa eller basit (resim) çizilir ve
  // ekranda kısa bir uyarı çıkar; oyun çalışmaya devam eder.
  canliEliYukle() {
    this.canliAyar = kayitliAyar();
    this.canliDurum = 'yukleniyor';
    this.canliSoz = CanliEller.yukle()
      .then((ce) => {
        ce.ayarla(this.canliAyar);
        this.sahne.canli = ce;
        this.canliDurum = 'hazir';
      })
      .catch(() => {
        this.canliDurum = 'yok';
        const u = typeof document !== 'undefined' && document.getElementById('el-uyari');
        // test ortamında (WebGL hiç yok) uyarı gösterilmez
        if (u && typeof WebGLRenderingContext !== 'undefined') u.hidden = false;
      });
  }

  canliAyarla(a) {
    this.canliAyar = ayarDuzelt(a);
    ayarKaydet(this.canliAyar);
    if (this.sahne.canli) this.sahne.canli.ayarla(this.canliAyar);
  }

  // Karşı el ekranda ara değer gecikmesiyle geriden çizilir. Bir el olayının etkisi, en çok bu kadar
  // beklenir (ms): iki el de benimse beklemez. Vuran el benimse (vuranBenim) de beklemez: benim elim
  // ekranda gerçek yerinde, değme olay bana gelmeden önce bu ekranda zaten oldu.
  temasBeklemesi(a, b, vuranBenim = true) {
    if (vuranBenim && a === this.ben) return 0;
    let enCok = 0;
    for (const oid of [a, b]) {
      if (!oid || oid === this.ben) continue;
      const t = this.oda.eller && this.oda.eller.get(oid);
      enCok = Math.max(enCok, t ? t.D || t.hedefGecikme() : AYARLAR.aradeger.enCokGecikme);
    }
    return enCok ? Math.min(400, enCok + 90) : 0;
  }

  // Etkiyi, a eli bu ekranda b eline (ya da dünyadaki bir noktaya) değdiği anda oynat; en geç enCok ms sonra.
  temastaOynat(k) {
    const simdi = performance.now();
    if (!k.enCok) return k.oynat(simdi);
    k.sinir = simdi + k.enCok;
    k.onceki = null;
    this.temasBekleyen.push(k);
  }

  // her karede: bekleyen etkilerden eli değenleri ya da süresi dolanları oynat. Değme, ekranda
  // çizilen ellere bakılarak anlaşılır (imleç önden gider, çizilen el yayla arkasından gelir).
  temaslariYokla(eller, simdi) {
    if (!this.temasBekleyen.length) return;
    const u = this.elBoyu || 64;
    const kalan = [];
    const canli = this.sahne && this.sahne.canli;
    const cizilen = (oid) => {
      const h = canli && canli.uc(oid);
      if (h) return h;
      return eller.find((e) => e.oid === oid);
    };
    for (const k of this.temasBekleyen) {
      const ea = cizilen(k.a);
      let pb = null;
      if (k.nokta) pb = ekrana(this.kam, k.nokta.x, k.nokta.y);
      else {
        const eb = cizilen(k.b);
        if (eb) pb = [eb.x, eb.y];
      }
      let degdi = false;
      if (ea && pb) {
        // iki el: ayrı durdukları uzaklıkta değmiş sayılır (parmak uçları yan yana)
        const esik = u * (k.nokta ? AYARLAR.sinek.vurmaMesafesi * 1.15 : Math.max(AYARLAR.eller.temasMesafesi * 1.15, AYARLAR.eller.ayriDur * 1.08));
        // son kareden bu kareye giden yolun en yakın yeri (hızlı el kareler arasında geçip gidebilir)
        const a0 = k.onceki || [ea.x, ea.y];
        const ax = ea.x - a0[0];
        const ay = ea.y - a0[1];
        const L2 = ax * ax + ay * ay;
        const t = L2 > 0 ? Math.max(0, Math.min(1, ((pb[0] - a0[0]) * ax + (pb[1] - a0[1]) * ay) / L2)) : 1;
        degdi = Math.hypot(a0[0] + ax * t - pb[0], a0[1] + ay * t - pb[1]) <= esik;
        k.onceki = [ea.x, ea.y];
      }
      if (degdi || simdi >= k.sinir) {
        this.temasSonu = { gecikme: Math.round(simdi - (k.sinir - k.enCok)), degdi };
        // etki bir kez oynar: içinde hata olsa da bir daha denenmez (her karede yinelenmesin)
        try {
          k.oynat(simdi);
        } catch (e) {
          console.error(e);
        }
      } else kalan.push(k);
    }
    this.temasBekleyen = kalan;
  }

  // Elin son 1,5 sn'lik yolu (dünya). Fare masadan bir düğmeye giderken el de onunla gider; düğmeye
  // gelince el, yola çıkmadan önce durduğu yere geri alınır.
  elIziEkle(x, y) {
    const t = performance.now();
    if (!this.elYolu) this.elYolu = [];
    this.elYolu.push({ t, x, y });
    while (this.elYolu.length > 2 && this.elYolu[0].t < t - 1500) this.elYolu.shift();
  }

  eliDurduguYereGeriAl() {
    const yol = this.elYolu || [];
    if (yol.length < 2 || !this.kam) return;
    // sondan geriye: hızın düşük olduğu (el durmuş) ilk an
    const esik = (this.elBoyu || 64) / this.kam.k * 1.5; // dünya/sn: 1,5 el boyu/sn
    let durak = yol[0];
    for (let i = yol.length - 1; i > 0; i--) {
      const a = yol[i - 1];
      const b = yol[i];
      const dt = (b.t - a.t) / 1000;
      if (dt > 0.12 || (dt > 0 && Math.hypot(b.x - a.x, b.y - a.y) / dt < esik)) {
        durak = a;
        break;
      }
    }
    this.oda.oturum.elHareket(durak.x, durak.y);
    this.elYolu = [durak];
  }

  // el kıpırdadı (fare, dokunma, tuş): uyuyorsa uyanır ve gerinir
  kipirdadi(sx, sy) {
    const simdi = performance.now();
    if (sx !== undefined && this.sonHareketYer && Math.hypot(sx - this.sonHareketYer.x, sy - this.sonHareketYer.y) < 2) return;
    if (sx !== undefined) this.sonHareketYer = { x: sx, y: sy };
    this.uyandir(simdi);
  }

  uyandir(simdi) {
    if (this.uyuyordu) this.pozUst.set(this.ben, { poz: 'gerinen', bitis: simdi + AYARLAR.el.bosta.gerinme });
    this.uyuyordu = false;
    this.sonHareket = simdi;
  }

  // kıpırdamayan elin pozu: önce tıkırdatır, sonra uyur (null: boşta değil)
  bostaPozu(simdi, arkada = false) {
    const B = AYARLAR.el.bosta;
    const gecen = simdi - this.sonHareket;
    if (gecen >= B.uyku || (arkada && gecen >= B.tikirdatma)) {
      this.uyuyordu = true;
      return 'uyuyan';
    }
    if (gecen >= B.tikirdatma) return 'tikirdatan';
    return null;
  }

  // hareketli yapboz: video (VideoKaynak) ya da null. Görsel olarak videonun kare tuvali verilir (gorselAyarla).
  // Hareket: her oyuncu kendi ekranında videoyu durdurabilir (parçalar son karede kalır). Bu tarayıcıda saklanır.
  hareketAcik() {
    if (this._hareket === undefined) {
      try {
        this._hareket = localStorage.getItem('cy:hareket') !== '0';
      } catch (e) {
        this._hareket = true;
      }
    }
    return this._hareket;
  }

  hareketAyarla(acik) {
    this._hareket = !!acik;
    try {
      localStorage.setItem('cy:hareket', acik ? '1' : '0');
    } catch (e) {
      /* depo kapalı: yalnız bu sayfada */
    }
    if (this.video) {
      this.video.durduruldu = !acik;
      if (acik) this.video.video.play().catch(() => {});
      else this.video.video.pause();
    }
    this.hareketDugmesi();
  }

  hareketDugmesi() {
    const b = $('d-hareket');
    if (!b) return;
    b.hidden = !this.video;
    b.textContent = this.hareketAcik() ? M.hareketAcik : M.hareketKapali;
    b.onclick = () => this.hareketAyarla(!this.hareketAcik());
  }

  videoAyarla(vk) {
    if (this.video && this.video !== vk) this.video.kapat();
    this.video = vk || null;
    if (vk && !this.hareketAcik()) {
      vk.durduruldu = true;
      vk.video.pause();
    }
    this.hareketDugmesi();
    this.videoParca = null;
    this.videoOlcumu = { kare: [], parca: [], son: 0 };
    this.videoAralik = undefined;
    $('resim-canli').hidden = true;
  }

  // makine yetişmiyorsa parçaları seyrek güncelle (saniyede bir bakılır)
  videoUyum(simdi) {
    const U = AYARLAR.video.uyum;
    if (this.videoAralik === undefined) this.videoAralik = AYARLAR.video.parcaAralik;
    if (simdi - (this.videoUyumSon || 0) < 1000) return;
    this.videoUyumSon = simdi;
    const a = this.videoOlcumu.kare.slice(-30);
    if (a.length < 10) return;
    const ort = a.reduce((t, v) => t + v, 0) / a.length;
    if (ort > U.hedef) this.videoAralik = Math.min(U.enCok, this.videoAralik + U.adim);
    else if (ort < U.rahat) this.videoAralik = Math.max(AYARLAR.video.parcaAralik, this.videoAralik - U.adim);
  }

  // son karelerin süreleri (ms): kare = iki ekran karesi arası, parca = parçaları güncelleme
  videoOlcum() {
    const o = this.videoOlcumu;
    if (!o) return null;
    const ozet = (a) => {
      if (!a.length) return null;
      const s = [...a].sort((x, y) => x - y);
      const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))];
      return { n: s.length, ort: s.reduce((t, v) => t + v, 0) / s.length, p50: q(0.5), p95: q(0.95), enCok: s[s.length - 1] };
    };
    return { kare: ozet(o.kare), parca: ozet(o.parca), videoKare: this.video ? this.video.kareSayisi : 0, aralik: this.videoAralik };
  }

  gorselAyarla(hash, kaynak) {
    this.gorsel = { hash, kaynak };
    this.resimler = null;
    const img = $('resim-onizleme');
    // gizli (rastgele fotoğraf) olabilir: bir sonraki karede yapboza bakılıp gösterilir, bir kare bile görünmez
    img.hidden = true;
    this.resimGizli = undefined;
    try {
      const c = tuvalOlustur(Math.min(720, kaynak.width), Math.round((Math.min(720, kaynak.width) * kaynak.height) / kaynak.width));
      c.getContext('2d').drawImage(kaynak, 0, 0, c.width, c.height);
      img.src = c.toDataURL('image/jpeg', 0.85);
    } catch (e) {
      /* önizleme olmazsa oyun sürer */
    }
  }

  gorselHazirMi() {
    const yb = this.oda.durum.yapboz;
    return !!(yb && this.gorsel && (!yb.gorselHash || this.gorsel.hash === yb.gorselHash));
  }

  // --- girdi ---
  // Fare ve dokunma tek yoldan: basınca parça hemen tutulmaz; 4 px kayınca ya da 220 ms basılı
  // kalınca tutulur. Kaymadan bırakılan basış "tık" sayılır ve parçayı 90° döndürür.
  // Boş yere basıp sürüklemek masayı kaydırır; iki parmak yakınlaştırır ve kaydırır.
  girdiKur() {
    const t = this.tuval;
    this.imlecler = new Map(); // pointerId -> { sx, sy }
    this.basis = null; // { id, sx0, sy0, wx0, wy0, g, tur: 'parca'|'masa', tutuldu }
    this.cimdik = null; // { mesafe, zoom, wx, wy }
    const konum = (e) => {
      const r = t.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    t.addEventListener('contextmenu', (e) => e.preventDefault());
    t.addEventListener('pointerdown', (e) => {
      if (!this.kam) return;
      t.setPointerCapture && t.setPointerCapture(e.pointerId);
      const [sx, sy] = konum(e);
      this.imlecler.set(e.pointerId, { sx, sy });
      this.kipirdadi();
      const [wx, wy] = dunyaya(this.kam, sx, sy);
      const ot = this.oda.oturum;
      if (this.imlecler.size >= 2) {
        // ikinci parmak: tutuyorsam döndür, değilse iki parmakla yakınlaştır/kaydır
        if (ot.tutma) {
          // bak ne buldum: ikinci parmak basılı kalırsa parçayı kaldırır, kısa dokunuşta döndürür
          if (AYARLAR.bak.acik) {
            const g = ot.tutma.g;
            const ik = { id: e.pointerId, g, kaldirdi: false };
            ik.zaman = setTimeout(() => {
              if (this.ikinciParmak !== ik || !this.oda.oturum.tutma) return;
              ik.kaldirdi = true;
              this.kaldirBasla();
            }, AYARLAR.bak.parmak);
            this.ikinciParmak = ik;
            return;
          }
          this.dondur(ot.tutma.g);
          return;
        }
        if (this.basis) clearTimeout(this.basis.zamanlayici);
        this.basis = null;
        this.gosteriyor = false;
        this.supuruyor = false;
        this.avucAcik = false;
        this.cimdikBasla();
        return;
      }
      ot.elHareket(wx, wy);
      if (e.button === 2) {
        if (AYARLAR.saka.tuslarAcik && !ot.tutma) return this.saka('vur');
        const g = ot.tutma ? ot.tutma.g : this.isabet(wx, wy, false);
        const gr = g !== null ? this.oda.durum.gruplar[g] : null;
        // gevşek parçanın üstünde: döndür. Boş yerde (ya da oturmuş parçada): avuçla süpürmeye başla
        if (gr && (ot.tutma || !gr.o)) {
          this.dondur(g);
          return;
        }
        if (!ot.tutma && this.oda.durum.asama === 'oyun') {
          if (this.basis) clearTimeout(this.basis.zamanlayici);
          this.basis = { id: e.pointerId, sx0: sx, sy0: sy, wx0: wx, wy0: wy, g: null, tur: 'supur' };
          this.supuruyor = true;
        }
        return;
      }
      this.bas(e.pointerId, sx, sy, wx, wy);
    });
    t.addEventListener('pointermove', (e) => {
      if (!this.kam) return;
      const ler = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      const son = ler.length ? ler[ler.length - 1] : e;
      const [sx, sy] = konum(son);
      this.kipirdadi(sx, sy);
      if (this.imlecler.has(e.pointerId)) this.imlecler.set(e.pointerId, { sx, sy });
      if (this.cimdik) {
        if (this.imlecler.size >= 2) this.cimdikGuncelle();
        return;
      }
      const b = this.basis;
      if (b && b.id === e.pointerId && b.tur === 'masa') {
        // kaydıysa bir yeri göstermek değil, masayı kaydırmak
        if (Math.hypot(sx - b.sx0, sy - b.sy0) > 4) {
          b.kaydi = true;
          clearTimeout(b.zamanlayici);
        }
        // masayı kaydır: basılan dünya noktası imlecin altında kalsın
        const [wx, wy] = dunyaya(this.kam, sx, sy);
        this.gorus.cx += b.wx0 - wx;
        this.gorus.cy += b.wy0 - wy;
        this.gorusSinirla();
        this.kameraGuncelle();
      }
      const [wx, wy] = dunyaya(this.kam, sx, sy);
      this.oda.oturum.elHareket(wx, wy);
      this.elIziEkle(wx, wy);
      if (b && b.id === e.pointerId && b.tur === 'parca' && !b.tutuldu && Math.hypot(sx - b.sx0, sy - b.sy0) > 4) this.tutBasla();
    });
    const birak = (e) => {
      this.imlecler.delete(e.pointerId);
      const ik = this.ikinciParmak;
      if (ik && ik.id === e.pointerId) {
        this.ikinciParmak = null;
        clearTimeout(ik.zaman);
        if (ik.kaldirdi) this.kaldiriyor = false;
        else if (e.type === 'pointerup' && this.oda.oturum.tutma) this.dondur(ik.g);
        return;
      }
      if (this.cimdik) {
        if (this.imlecler.size < 2) this.cimdik = null;
        return;
      }
      // çekişme sırasında tıklamak parçayı bırakmaz (tutan da hızlı tıklayabilsin)
      if (this.cekismeSayac && performance.now() < this.cekismeSayac.bitis + 150) return;
      const b = this.basis;
      if (b && b.id === e.pointerId) {
        this.basis = null;
        clearTimeout(b.zamanlayici);
        if (b.tur === 'goster') {
          this.gosteriyor = false;
          return;
        }
        if (b.tur === 'avuc') {
          this.avucAcik = false;
          return;
        }
        // boş yere kısa basış: hemen ardından ikinci basış avucu açar
        if (b.tur === 'masa' && !b.kaydi && e.type === 'pointerup') {
          const [ux, uy] = konum(e);
          this.sonBosTik = { t: performance.now(), sx: ux, sy: uy };
        }
        if (b.tur === 'supur') {
          this.supuruyor = false;
          return;
        }
        if (b.tur === 'parca' && !b.tutuldu) {
          // kaymadan bırakıldı: tık, döndür; el parçayı çevirir gibi saat yönünde döner
          if (e.type === 'pointerup') {
            this.dondur(b.g);
            this.pozUst.set(this.ben, { poz: 'tutan', bitis: performance.now() + 160 });
            this.sahne.elDondur(this.ben, 0.35, 180);
          }
          return;
        }
      }
      // bırakılan yer: grubun ekrandaki yeri (ağır grup elden geride kalmış olabilir)
      const ot = this.oda.oturum;
      const k = ot.tutma && this.sahne.konumlar ? this.sahne.konumlar.get(ot.tutma.g) : null;
      // tek parça ekranın alt kenarından dışarı çekilip bırakıldı: koluna saklamayı dene
      const [, ey] = konum(e);
      const tg = ot.tutma ? this.oda.durum.gruplar[ot.tutma.g] : null;
      const sakla = !!(AYARLAR.saklama.acik && tg && tg.p.length === 1 && tg.t2 === null && ey >= this.h - 6);
      // ağır grup elden geride çizilir ve oraya bırakılır. Ama el doğru yerin üstündeyse (hızlı sürükleyip
      // tam yerine bırakınca) çizim henüz yetişmemiş olabilir: o zaman elin yeri kullanılır, parça oturur.
      let yer = k && !k.ikiEl ? { x: k.x, y: k.y } : undefined;
      if (yer && ot.tutma) {
        const gr = ot.tutmaGorunumu();
        const ex = ot.el.x - gr.ox;
        const ey2 = ot.el.y - gr.oy;
        const esik = AYARLAR.yapboz.oturmaEsigi * this.oda.durum.yapboz.s;
        if (!gr.a && Math.abs(ex) < esik && Math.abs(ey2) < esik) yer = undefined;
      }
      const s = ot.birak(yer, sakla);
      if (s) this.sahne.uste(s.g);
      else if (ot.tutma && this.oda.durum.gruplar[ot.tutma.g] && this.oda.durum.gruplar[ot.tutma.g].yp === this.ben) this.ipucu(M.yapisBirakamaz, 2200);
    };
    t.addEventListener('pointerup', birak);
    t.addEventListener('pointercancel', birak);
    t.addEventListener(
      'wheel',
      (e) => {
        if (!this.kam) return;
        e.preventDefault();
        this.kipirdadi();
        const [sx, sy] = konum(e);
        const kat = Math.exp(-(e.deltaY || 0) * (e.deltaMode === 1 ? 0.05 : 0.0018));
        this.yakinlastir(kat, sx, sy);
      },
      { passive: false },
    );
    t.addEventListener('dblclick', () => {
      if (!AYARLAR.saka.tuslarAcik) return;
      const g = this.altindaki();
      if (g !== null && this.oda.durum.gruplar[g].r) this.oda.oturum.istekGonder({ tur: 'cevir', g });
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === ' ' && this.kaldiriyor) this.kaldiriyor = false;
    });
    window.addEventListener('keydown', (e) => {
      if (!this.calisiyor || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      this.kipirdadi();
      // bak ne buldum: parça tutarken boşluk tuşuna basılı tut
      if (e.key === ' ' && AYARLAR.bak.acik && this.oda.oturum.tutma) {
        e.preventDefault();
        if (!e.repeat) this.kaldirBasla();
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'r') {
        const ot = this.oda.oturum;
        const g = ot.tutma ? ot.tutma.g : this.altindaki();
        if (g !== null && !e.repeat) this.dondur(g);
      } else if (k === '+' || k === '=') this.yakinlastir(1.25);
      else if (k === '-' || k === '_') this.yakinlastir(0.8);
      else if (k === '0') this.gorusSifirla();
      else if (AYARLAR.saka.tuslarAcik) {
        // eski şaka tuşları: ayarlarda kapalı (kod duruyor, 3. aşamada yerine yenileri gelecek)
        if (k === ' ') {
          e.preventDefault();
          if (!e.repeat) this.saka('vur');
        } else if (k === 'f') this.saka('cevirSaka');
        else if (k === 'e') this.saka('fiske');
        else if (k === 'q') this.saka('beslik');
      }
    });
    for (const b of $('dokunmatik').querySelectorAll('button')) b.onclick = () => this.saka(b.dataset.k);
    const dokunmatik = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    $('dokunmatik').hidden = !(AYARLAR.saka.tuslarAcik && dokunmatik);
    if ($('d-yakin')) $('d-yakin').onclick = () => this.yakinlastir(1.25);
    if ($('d-uzak')) $('d-uzak').onclick = () => this.yakinlastir(0.8);
    if ($('d-tumu')) $('d-tumu').onclick = () => this.gorusSifirla();
    if ($('d-yuzuk')) {
      // yüzük: yok -> altın -> gümüş; seçim bu tarayıcıda kalır, host'a gider, iki ekranda da görünür
      this.yuzukYaz();
      $('d-yuzuk').onclick = () => {
        const sira = YUZUK_SIRA;
        const v = sira[(sira.indexOf(yuzukSecimi()) + 1) % sira.length];
        yuzukKaydet(v);
        this.yuzukGonderildi = 0;
        this.yuzukEsitle();
        this.yuzukYaz();
      };
    }
    if ($('d-ses')) {
      const yaz = () => ($('d-ses').textContent = ses.acik ? M.sesAcik : M.sesKapali);
      yaz();
      $('d-ses').onclick = () => {
        ses.ayarla(!ses.acik);
        ses.baglamAc();
        yaz();
      };
    }
    if ($('d-muz')) $('d-muz').onclick = () => {
      this.muzModu = !this.muzModu;
      this.yapisModu = false;
      if (this.muzModu) this.ipucu(M.muzSec, 3000);
      this.yapisDugmesi(this.oda.durum);
    };
    if ($('d-yapis')) $('d-yapis').onclick = () => {
      this.muzModu = false;
      this.yapisModu = !this.yapisModu;
      if (this.yapisModu) this.ipucu(M.yapisSec, 3000);
      this.yapisDugmesi(this.oda.durum);
    };
    if ($('d-ayir')) $('d-ayir').onclick = () => {
      if (this.oda.durum.asama === 'oyun') this.oda.oturum.istekGonder({ tur: 'ayir' });
    };
    if ($('alt-ipucu')) $('alt-ipucu').textContent = dokunmatik ? M.ipucuDokunmatik : M.ipucuFare;
  }

  bas(id, sx, sy, wx, wy) {
    const d = this.oda.durum;
    // hızlı tekrar oynarken masaya basılmaz
    if (this.tekrar) return;
    // eline yapışık parça var: basış onu taşımaya devam eder (masayı kaydırmaz, başka parça tutmaz)
    const ty = this.oda.oturum.tutma;
    if (ty && d.gruplar[ty.g] && d.gruplar[ty.g].yp === this.ben) {
      this.basis = { id, sx0: sx, sy0: sy, wx0: wx, wy0: wy, g: null, tur: 'tutus' };
      this.oda.oturum.elHareket(wx, wy);
      return;
    }
    // çekişmedeysem her tık sayılır
    if (this.cekismeSayac && performance.now() < this.cekismeSayac.bitis) {
      this.cekismeSayac.sayi++;
      return;
    }
    const oyunda = d.asama === 'oyun' && this.gorselHazirMi();
    // muz kabuğu koyma: basılan yere konur. Parça tutulmaz.
    if (this.muzModu) {
      this.muzModu = false;
      if (oyunda && !this.oda.oturum.tutma) {
        // el kabuğun konduğu yere gelir (telefonda parmak başka yerden kalkmış olabilir)
        this.oda.oturum.elHareket(wx, wy);
        this.oda.oturum.istekGonder({ tur: 'muz', x: wx, y: wy });
      }
      this.yapisDugmesi(d);
      return;
    }
    // yapıştırıcı sürme: basılan gevşek parçaya sürülür; boş yere basınca vazgeçilir. Parça tutulmaz.
    if (this.yapisModu) {
      this.yapisModu = false;
      const g = oyunda && !this.oda.oturum.tutma ? this.isabet(wx, wy, false) : null;
      const gr = g !== null ? d.gruplar[g] : null;
      if (gr && gr.t === null && !gr.o) this.oda.oturum.istekGonder({ tur: 'yapis', g });
      else this.ipucu(M.yapisVazgecti, 1800);
      this.yapisDugmesi(d);
      return;
    }
    // balona basıldı: parça tutulmaz, el balona vurur
    if (oyunda && d.balon && this.balon && !this.oda.oturum.tutma) {
      const g = this.balon.gorunen(performance.now(), d.yapboz.s, balonSiniri(d.yapboz));
      if (Math.hypot(wx - g.x, wy - g.y) < g.r) {
        this.oda.oturum.istekGonder({ tur: 'balon', h: 'vur' });
        return;
      }
    }
    // lastik ördeğe basıldı: parça tutulmaz, ördek öter
    if (oyunda && d.ordek && this.ordek && !this.oda.oturum.tutma && Math.hypot(wx - d.ordek.x, wy - d.ordek.y) < this.ordek.yaricap(d.yapboz.s)) {
      this.oda.oturum.istekGonder({ tur: 'ordek', h: 'sik' });
      return;
    }
    const g = oyunda ? this.isabet(wx, wy, true) : null;
    const gr = g !== null ? d.gruplar[g] : null;
    if (gr && gr.t === null && !gr.o) {
      const b = { id, sx0: sx, sy0: sy, wx0: wx, wy0: wy, g, tur: 'parca', tutuldu: false };
      // kaymadan basılı kalırsa da tut (dokunmada uzun basış)
      b.zamanlayici = setTimeout(() => {
        if (this.basis === b && !b.tutuldu) this.tutBasla();
      }, 220);
      this.basis = b;
      return;
    }
    if (gr && gr.t !== null && gr.t !== this.ben) {
      // başkasının tuttuğu gruba ikinci el olarak tutun (iki elle taşıma, çekiştirme)
      if (AYARLAR.eller.ikiElTutma && gr.t2 === null && !gr.o && !gr.r) {
        const b = { id, sx0: sx, sy0: sy, wx0: wx, wy0: wy, g, tur: 'parca', tutuldu: false, ikinci: true };
        b.zamanlayici = setTimeout(() => {
          if (this.basis === b && !b.tutuldu) this.tutBasla();
        }, 220);
        this.basis = b;
        return;
      }
      if (AYARLAR.saka.tuslarAcik) this.oda.oturum.istekGonder({ tur: 'kap', g });
      return;
    }
    if (AYARLAR.saka.tuslarAcik) {
      // karşı ele tıklandıysa gıdıkla
      for (const e of this.sonEller || []) {
        if (e.ben) continue;
        if (Math.hypot(e.x - sx, e.y - sy) < this.elBoyu * 0.7) {
          this.oda.oturum.istekGonder({ tur: 'gidikla', hedef: e.oid });
          return;
        }
      }
    }
    // el ele (avuç açma): boş yere iki kez basıp basılı tutunca avuç yukarı döner, bırakınca kapanır
    const EE = AYARLAR.elele;
    const st = this.sonBosTik;
    this.sonBosTik = null;
    if (EE.avuc && d.asama === 'oyun' && st && performance.now() - st.t <= EE.ciftTik && Math.hypot(sx - st.sx, sy - st.sy) <= EE.ciftTikYer) {
      this.basis = { id, sx0: sx, sy0: sy, wx0: wx, wy0: wy, g: null, tur: 'avuc' };
      this.avucAcik = true;
      this.birKez('avuc', M.avucActin, 3200);
      return;
    }
    // boş yer ya da yerine oturmuş parça: sürükleyince masayı kaydırır; kıpırdamadan basılı tutunca
    // el bir yeri gösterir (işaret parmağı, iki ekranda halka)
    const b = { id, sx0: sx, sy0: sy, wx0: wx, wy0: wy, g: null, tur: 'masa' };
    b.zamanlayici = setTimeout(() => {
      if (this.basis !== b || b.kaydi || this.cimdik || this.oda.oturum.tutma) return;
      b.tur = 'goster';
      this.gosteriyor = true;
      this.birKez('gosterdin', M.gosterdin, 2600);
    }, AYARLAR.el.gostermeSuresi);
    this.basis = b;
  }

  // bak ne buldum: tuttuğum parçayı kaldır (bırakana ya da parçayı bırakana kadar)
  kaldirBasla() {
    this.kaldiriyor = true;
    this.birKez('kaldir', M.kaldirdin, 2800);
  }

  // basılan parçayı tut (basılan noktadan; el şimdi başka yerde olabilir)
  tutBasla() {
    const b = this.basis;
    if (!b || b.tutuldu) return;
    b.tutuldu = true;
    clearTimeout(b.zamanlayici);
    const ot = this.oda.oturum;
    const el = { x: ot.el.x, y: ot.el.y };
    // tutma noktası grubun ekranda göründüğü yere göre (ağır grup geride olabilir)
    const k = this.sahne.konumlar && this.sahne.konumlar.get(b.g);
    if (ot.tut(b.g, b.wx0, b.wy0, k ? { x: k.x, y: k.y } : undefined)) {
      this.sahne.uste(b.g);
      const gr = this.oda.durum.gruplar[b.g];
      if (gr && !b.ikinci && agirlik(gr.p.length) > 0.3) this.birKez('agir', M.agir, 2600);
    }
    ot.elHareket(el.x, el.y);
  }

  dondur(g) {
    if (g === null || g === undefined) return;
    if (this.oda.oturum.dondur(g)) this.sahne.uste(g);
  }

  // --- kamera: yakınlaştırma ve kaydırma ---
  gorusSifirla() {
    const d = this.oda.durum;
    const yb = d.yapboz;
    if (!yb) return;
    this.gorus = { no: d.yapbozNo, zoom: 1, cx: yb.masa.x + yb.masa.w / 2, cy: yb.masa.y + yb.masa.h / 2 };
    this.kameraGuncelle();
  }

  gorusSinirla() {
    const yb = this.oda.durum.yapboz;
    if (!yb || !this.gorus) return;
    const m = yb.masa;
    if (!Number.isFinite(this.gorus.zoom)) this.gorus.zoom = 1;
    if (!Number.isFinite(this.gorus.cx) || !Number.isFinite(this.gorus.cy)) {
      this.gorus.cx = m.x + m.w / 2;
      this.gorus.cy = m.y + m.h / 2;
    }
    this.gorus.zoom = Math.min(AYARLAR.kamera.enCokYakin, Math.max(AYARLAR.kamera.enCokUzak, this.gorus.zoom));
    this.gorus.cx = Math.min(m.x + m.w, Math.max(m.x, this.gorus.cx));
    this.gorus.cy = Math.min(m.y + m.h, Math.max(m.y, this.gorus.cy));
  }

  // kat > 1 yakınlaştırır; (sx, sy) ekran noktası yerinde kalır
  yakinlastir(kat, sx, sy) {
    if (!this.kam || !this.gorus) return;
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) {
      sx = (this.alanGen || this.w) / 2;
      sy = UST + (this.h - UST) / 2;
    }
    const [wx, wy] = dunyaya(this.kam, sx, sy);
    this.gorus.zoom *= kat;
    this.gorusSinirla();
    this.kameraGuncelle();
    const [wx2, wy2] = dunyaya(this.kam, sx, sy);
    this.gorus.cx += wx - wx2;
    this.gorus.cy += wy - wy2;
    this.gorusSinirla();
    this.kameraGuncelle();
  }

  cimdikBasla() {
    const [a, b] = [...this.imlecler.values()];
    const [wx, wy] = dunyaya(this.kam, (a.sx + b.sx) / 2, (a.sy + b.sy) / 2);
    this.cimdik = { mesafe: Math.max(10, Math.hypot(a.sx - b.sx, a.sy - b.sy)), zoom: this.gorus.zoom, wx, wy };
  }

  cimdikGuncelle() {
    const c = this.cimdik;
    const [a, b] = [...this.imlecler.values()];
    const mx = (a.sx + b.sx) / 2;
    const my = (a.sy + b.sy) / 2;
    this.gorus.zoom = c.zoom * (Math.max(10, Math.hypot(a.sx - b.sx, a.sy - b.sy)) / c.mesafe);
    this.gorusSinirla();
    this.kameraGuncelle();
    // iki parmağın ortasındaki dünya noktası parmakların altında kalsın
    const [wx, wy] = dunyaya(this.kam, mx, my);
    this.gorus.cx += c.wx - wx;
    this.gorus.cy += c.wy - wy;
    this.gorusSinirla();
    this.kameraGuncelle();
  }

  // görüş (yakınlık, orta nokta) -> kam
  // yapboz bitince bakış yavaşça bitmiş resme döner ve onu çerçeveler (ilk birkaç saniye; sonra
  // oyuncu istediği gibi yakınlaştırır)
  bitisKamerasi(d) {
    if (d.asama !== 'bitti' || this.bittiAn === undefined || !this.gorus) return;
    const B = AYARLAR.bitis;
    const simdi = performance.now();
    const gecen = simdi - this.bittiAn;
    if (gecen < B.bekle || gecen > B.bekle + B.kamera * 2.5) return;
    const yb = d.yapboz;
    const gen = this.alanGen || this.w;
    const yuk = this.h - UST;
    const taban = kameraHesapla(yb.masa, gen, yuk);
    // altta "Bitti" yazısı ve masa düğmeleri için yer bırakılır; resim kalan alana sığar
    const md = typeof document !== 'undefined' ? document.getElementById('masa-dugmeler') : null;
    const alt = B.altBosluk + (md ? Math.max(0, md.getBoundingClientRect().height - 36) : 0);
    const zoom = Math.min((gen * B.doluluk) / yb.gen, (Math.max(120, yuk - alt) * B.doluluk) / yb.yuk) / taban.k;
    const dt = Math.min(100, simdi - (this.bitisKamSon || simdi));
    this.bitisKamSon = simdi;
    const a = 1 - Math.exp(-dt / (B.kamera / 3));
    const g = this.gorus;
    g.cx += (yb.gen / 2 - g.cx) * a;
    // resim biraz yukarıda dursun: altta "Bitti" yazısına yer kalsın
    g.cy += (yb.yuk / 2 + alt / 2 / (taban.k * zoom) - g.cy) * a;
    g.zoom = Math.exp(Math.log(g.zoom) + (Math.log(zoom) - Math.log(g.zoom)) * a);
  }

  kameraGuncelle() {
    const yb = this.oda.durum.yapboz;
    if (!yb || !this.gorus) return;
    const gen = this.alanGen || this.w;
    const yuk = this.h - UST;
    const taban = kameraHesapla(yb.masa, gen, yuk);
    const k = taban.k * this.gorus.zoom;
    this.kam = { k, ox: gen / 2 - this.gorus.cx * k, oy: UST + yuk / 2 - this.gorus.cy * k };
  }

  saka(tur) {
    const d = this.oda.durum;
    if (d.asama !== 'oyun') return;
    if (tur === 'vur' || tur === 'beslik') {
      this.oda.oturum.istekGonder({ tur });
      return;
    }
    const g = this.altindaki();
    if (g === null) return;
    this.oda.oturum.istekGonder({ tur, g });
  }

  altindaki() {
    const el = this.oda.oturum.el;
    return this.isabet(el.x, el.y, false);
  }

  // ekran noktası bu grubun bir parçasının içinde mi (çizilen konum ve açıyla)
  grupIcinde(gid, sx, sy) {
    const gr = this.oda.durum.gruplar[gid];
    if (!gr || !this.kam) return false;
    const [wx, wy] = dunyaya(this.kam, sx, sy);
    const k = (this.sahne.konumlar && this.sahne.konumlar.get(gid)) || gr;
    const [px, py] = dondur(4 - (k.a || 0), wx - k.x, wy - k.y);
    for (const pid of gr.p) {
      const p = this.kesim.parcalar[pid];
      if (px < p.kutu.x || py < p.kutu.y || px > p.kutu.x + p.kutu.w || py > p.kutu.y + p.kutu.h) continue;
      if (this.denetim.isPointInPath(this.yollar[pid], px, py)) return true;
    }
    return false;
  }

  // dünya noktasının altındaki en üstteki grup (gerçek parça şekliyle)
  isabet(wx, wy, tutulanlarDahil) {
    const d = this.oda.durum;
    if (!this.kesim || !this.yollar) return null;
    const sira = this.sahne.sirala(d);
    const liste = tutulanlarDahil ? sira.hepsi : [...sira.otur, ...sira.serbest];
    for (let i = liste.length - 1; i >= 0; i--) {
      const gid = liste[i];
      const gr = d.gruplar[gid];
      if (gr.k) continue; // kaplumbağanın sırtında: tutulamaz
      const k = (this.sahne.konumlar && this.sahne.konumlar.get(gid)) || gr;
      // noktayı grubun doğru-yer koordinatına geri çevir
      const [px, py] = dondur(4 - (k.a || 0), wx - k.x, wy - k.y);
      for (const pid of gr.p) {
        const p = this.kesim.parcalar[pid];
        if (px < p.kutu.x || py < p.kutu.y || px > p.kutu.x + p.kutu.w || py > p.kutu.y + p.kutu.h) continue;
        if (this.denetim.isPointInPath(this.yollar[pid], px, py)) return gid;
      }
    }
    return null;
  }

  // --- olaylar (şakaların görüntüsü) ---
  olay(o) {
    const simdi = performance.now();
    if (o.tip === 'tutuldu2' || o.tip === 'serbest' || o.tip === 'carpma' || o.tip === 'elCekti' || o.tip === 'kaydir') this.yorgunlukBitir([o.g]);
    else if (o.tip === 'birakildi') this.yorgunlukBitir(o.birlesen);
    else if (o.tip === 'yapboz') {
      this.bittiAn = undefined;
      this.yorgunlar.clear();
      this.sinek = null;
      this.balon = null;
      this.top = null;
      this.surpriz = null;
    }
    const ust = (oid, poz, sure) => this.pozUst.set(oid, { poz, bitis: simdi + sure });
    if (o.tip === 'asama' && o.asama === 'bitti') this.bittiAn = simdi;
    switch (o.tip) {
      case 'vurusBasla':
        ust(o.o, 'kalkik', o.sure + 40);
        break;
      case 'vurus':
        ust(o.o, 'vuran', 160);
        for (const v of o.vurulan) {
          ust(v, 'sarsilan', AYARLAR.el.gecis.sarsilma);
          this.sahne.elAnim(v).sarsinti = 1;
        }
        for (const k of o.dusen) this.sahne.yavas(k.g, o.sure, simdi);
        if (o.vurulan.includes(this.ben)) this.ipucu(M.vuruldun);
        else if (o.o === this.ben && !o.vurulan.length) this.ipucu(M.iskaladin);
        break;
      case 'kaydir':
        if (o.anim) this.sahne.yavas(o.g, o.sure || 400, simdi);
        break;
      case 'carpma': {
        // Vuruş: bir an durur (duraklama), sonra vurulan el vuruş yönünde savrulur ve döner, vuran el biraz
        // geri teper, düşen grup dönerek uzağa kayar; masa hafifçe sarsılır, şaplak ve kayma sesi.
        // Host çarpmayı gerçek konumlardan bulur; karşı el ekranda biraz geriden çizildiği için etkiler,
        // vuran el bu ekranda vurulan ele değdiği anda başlar (temastaOynat).
        const E = AYARLAR.eller;
        const kat = o.kat || 1;
        // sert vuruş biraz daha uzun durur (üst sınırlı)
        const dur = Math.round(Math.min(E.carpmaDuraklamaEnCok, E.carpmaDuraklama + 45 * (kat - 1)));
        const u = this.elBoyu || 64;
        const kx = o.dx || 0;
        const ky = o.dy || 0;
        const enCok = this.temasBeklemesi(o.o, o.h);
        if (!o.kalan) {
          // düşen grup değme anına kadar çizildiği yerde bekler, sonra kayar
          const sure = o.sure || E.carpmaKaymaSuresi;
          this.sahne.uste(o.g);
          this.sahne.kaydir(o.g, sure, simdi + enCok + dur);
          if (o.don) this.sahne.dondurerekAt(o.g, sure, o.don, simdi + enCok + dur);
          this.sahne.zipla(o.g, Math.min(380, sure * 0.45), simdi + enCok + dur);
        }
        this.temastaOynat({
          a: o.o,
          b: o.h,
          enCok,
          oynat: (an) => {
            const ust2 = (oid, poz, sure) => this.pozUst.set(oid, { poz, bitis: an + sure });
            const vurulan = o.h === this.ben ? this.oda.oturum.el : this.oda.uzakEl(o.h, an);
            if (vurulan) this.patlar.push({ x: vurulan.x, y: vurulan.y, dx: kx, dy: ky, bas: an, guc: Math.min(1, 0.6 + 0.4 * (kat - 1)) });
            // savrulma yönü: vuranın gidiş yönünden çok, vuranın yolunun dışına doğru (vurulan el vuranın
            // üstüne yığılmasın, iki el ayrı okunsun). Hangi yan: bu ekranda vurulanın vurana göre yeri.
            const ce = (oid) => (this.sonEller || []).find((e) => e.oid === oid);
            const ea = ce(o.o);
            const eb = ce(o.h);
            const nx = -ky;
            const ny = kx;
            // yanı host seçer (parça da o yana gider); eski olayda yoksa bu ekrandaki yerlerden
            const yanS = o.yan || (ea && eb && (eb.x - (ea.x - kx * u)) * nx + (eb.y - (ea.y - ky * u)) * ny < 0 ? -1 : 1);
            let sx = kx * 0.45 + nx * yanS;
            let sy = ky * 0.45 + ny * yanS;
            const sl = Math.hypot(sx, sy) || 1;
            sx /= sl;
            sy /= sl;
            // vurulan el savrulurken kısa titrer (donmaz: vuran el donamadığı için donma geç tepki gibi görünüyordu)
            if (dur > 0) this.sahne.donma(o.h, an, dur, 0.11 + 0.05 * (kat - 1), sx, sy);
            else this.sahne.donma(o.h, an, E.carpmaTitreme, 0.08 + 0.04 * (kat - 1), sx, sy, false);
            this.sahne.elAnim(o.h).sarsinti = 1;
            this.sahne.elAnim(o.o).sarsinti = 0.5;
            ust2(o.h, 'sarsilan', AYARLAR.el.gecis.sarsilma + 200);
            ust2(o.o, 'vuran', 180);
            const savur = () => {
              this.sahne.darbe(o.h, sx * u * (0.85 + 0.35 * (kat - 1)), sy * u * (0.85 + 0.35 * (kat - 1)), 230);
              // el savrulduğu yana göre döner (ekranda saat yönü ya da tersi)
              this.sahne.elDondur(o.h, yanS * (0.55 + 0.25 * (kat - 1)), 300);
              // vuran el değdiği yerde geri seker (biraz geri, biraz öbür yana)
              this.sahne.darbe(o.o, (-kx * 0.35 - sx * 0.25) * u, (-ky * 0.35 - sy * 0.25) * u, 160);
            };
            if (dur > 0) setTimeout(savur, dur);
            else savur();
            this.sahne.sars(0.35 + 0.35 * (kat - 1), 220, an + dur);
            ses.carpma(0.65 + 0.35 * (kat - 1));
            if (!o.kalan) {
              const sure = o.sure || E.carpmaKaymaSuresi;
              this.sahne.ertele(o.g, an + dur);
              ses.kayma(sure, 0.5 + 0.3 * (kat - 1), dur);
            }
            if (o.h === this.ben) this.birKez('carpildin', M.carpildin);
            else if (o.o === this.ben) this.birKez('carptin', M.carptin);
          },
        });
        break;
      }
      case 'temas':
        this.sahne.elAnim(o.h).sarsinti = Math.max(this.sahne.elAnim(o.h).sarsinti, o.guclu ? 0.7 : 0.35);
        break;
      case 'tutuldu2':
        if (o.o === this.ben || this.oda.durum.gruplar[o.g]?.t === this.ben) this.birKez('ikiEl', M.ikiEl);
        break;
      case 'elCekti':
        if (o.cekisme) {
          this.sahne.elAnim(o.o).sarsinti = 0.6;
          if (o.o === this.ben) this.birKez('cekKaybettin', M.cekKaybettin);
          else if (o.t === this.ben) this.birKez('cekKazandin', M.cekKazandin);
        }
        break;
      case 'birakildi':
        this.birakildiGoruntu(o, simdi);
        if (o.sonParca) {
          this.sahne.yavas(o.g, 380, simdi);
          // her denemede değil, ilk seferde biraz uzun; sonra kısa hatırlatma
          if (this.gosterilen && this.gosterilen.has('sonParca')) this.ipucu(M.sonParca, 1600);
          else this.birKez('sonParca', M.sonParca, 3200);
        }
        break;
      case 'cekisme':
        this.cekismeler.set(o.g, { sahip: o.sahip, kapan: o.kapan, bitis: simdi + o.sure });
        if (o.sahip === this.ben || o.kapan === this.ben) {
          const g = o.g;
          this.cekismeSayac = { g, sayi: 0, bitis: simdi + o.sure };
          this.ipucu(M.hizliTikla, o.sure);
          setTimeout(() => {
            if (this.cekismeSayac && this.cekismeSayac.g === g) {
              this.oda.oturum.istekGonder({ tur: 'cekismeSayi', g, sayi: this.cekismeSayac.sayi });
              this.cekismeSayac = null;
            }
          }, o.sure);
        }
        break;
      case 'cekismeSonu':
        this.cekismeler.delete(o.g);
        if (!o.iptal && o.kapan === this.ben) this.ipucu(o.kazanan === this.ben ? M.kaptin : M.kapamadin);
        if (!o.iptal && o.sahip === this.ben && o.kazanan !== this.ben) this.ipucu(M.parcaniKapti);
        break;
      case 'gidik':
        ust(o.hedef, 'sarsilan', o.sure);
        this.sahne.elAnim(o.hedef).sarsinti = 0.6;
        break;
      case 'beslikIste':
        ust(o.o, 'beslik', o.sure);
        break;
      case 'beslik': {
        // iki el açılıp çarpışır, geri seker; ortada parıltı (bu ekranda eller değdiği anda)
        this.temastaOynat({
          a: o.o[0],
          b: o.o[1],
          // benim elim de içindeyse çizilen elim imlecin arkasından gelir: değmesini daha uzun bekle
          enCok: Math.max(this.temasBeklemesi(o.o[0], o.o[1], false), o.o.includes(this.ben) ? 350 : 0),
          oynat: (an) => {
            for (const p of o.o) this.pozUst.set(p, { poz: 'beslik', bitis: an + 480 });
            if (o.dx !== undefined) ses.cal('alkis', 0.85);
            this.parilti.push({ x: o.x, y: o.y, bas: an, buyuk: o.dx !== undefined });
            if (o.dx !== undefined) {
              const it = this.elBoyu * 0.42;
              this.sahne.darbe(o.o[0], -o.dx * it, -o.dy * it);
              this.sahne.darbe(o.o[1], o.dx * it, o.dy * it);
              if (o.o.includes(this.ben)) {
                this.uyandir(an);
                this.birKez('beslik', M.beslik);
              }
            }
          },
        });
        break;
      }
      case 'durtme': {
        // değilen el irkilir ve biraz kaçar; uyuyorsa uyanır (bu ekranda değdiği anda)
        this.temastaOynat({
          a: o.o,
          b: o.h,
          enCok: this.temasBeklemesi(o.o, o.h),
          oynat: (an) => {
            this.pozUst.set(o.h, { poz: 'irkilen', bitis: an + 280 });
            ses.cal('dokunma', 0.5);
            this.sahne.elAnim(o.h).sarsinti = Math.max(this.sahne.elAnim(o.h).sarsinti, 0.45);
            const it = (this.elBoyu || 64) * 0.3;
            this.sahne.darbe(o.h, o.dx * it, o.dy * it);
            if (o.h === this.ben) {
              this.uyandir(an);
              this.birKez('durtuldun', M.durtuldun);
            } else if (o.o === this.ben) this.birKez('durttun', M.durttun);
          },
        });
        break;
      }
      case 'durduruldu': {
        // kayan parça bir ele değip durdu: kayma biter, el bir an kapanır ve parçanın geldiği yöne itilir
        const k = this.sahne.kaymalar.get(o.g);
        this.sahne.kaymalar.delete(o.g);
        this.sahne.donusler.delete(o.g);
        this.pozUst.set(o.o, { poz: 'tutan', bitis: simdi + 260 });
        ses.cal('dokunma', 0.7);
        if (k && k.x0 !== null) {
          const g = this.oda.durum.gruplar[o.g];
          const dx = g ? o.x - k.x0 : 0;
          const dy = g ? o.y - k.y0 : 0;
          const L = Math.hypot(dx, dy) || 1;
          const u = this.elBoyu || 64;
          this.sahne.darbe(o.o, (dx / L) * u * 0.25, (dy / L) * u * 0.25, 160);
        }
        if (o.o === this.ben && sahipKilidi(this.oda.durum, this.ben, o.g)) this.birKez('durdurdunArkadasin', M.durdurdunArkadasin, 2400);
        else if (o.o === this.ben) this.birKez('durdurdun', M.durdurdun, 2400);
        else this.birKez('durdurdu', M.durdurdu, 2400);
        break;
      }
      case 'istedi':
        // paylaşılmış parçalar: arkadaşının parçasına basıldı; parça iki ekranda "olmuyor" diye titrer
        this.sahne.titret(o.g, 380, simdi);
        if (o.o === this.ben) this.ipucu(M.arkadasinParcasi, 2600);
        else this.ipucu(M.parcaniIstiyor, 2600);
        break;
      case 'bastirma':
        // uymayan yere arka arkaya bırakılan parça "olmuyor" diye titrer
        this.sahne.titret(o.g, 380, simdi);
        if (o.o === this.ben && o.n === AYARLAR.zorla.bastirma - 1) this.birKez('bastiriyorsun', M.bastiriyorsun, 2800);
        break;
      case 'zorla':
        this.sahne.zipla(o.g, 260, simdi);
        this.sahne.titret(o.g, 260, simdi);
        this.sahne.uste(o.g);
        if (o.o === this.ben) this.birKez('zorladin', M.zorladin, 2800);
        else this.birKez('zorladi', M.zorladi, 2800);
        break;
      case 'firladi':
        // eğreti parça fırlar: zıplayıp dönerek uzağa kayar
        this.sahne.uste(o.g);
        this.sahne.kaydir(o.g, o.sure, simdi);
        this.sahne.zipla(o.g, o.sure * 0.8, simdi);
        this.sahne.dondurerekAt(o.g, o.sure, o.don || 1, simdi);
        this.birKez('firladi', M.firladi);
        break;
      case 'yoruldu':
        this.yorgunlar.set(o.o, { g: o.g, bas: simdi, kalan: o.kalan || 6000 });
        if (o.o === this.ben) this.birKez('yoruldun', M.yoruldun, 3200);
        else this.birKez('arkadasYoruldu', M.arkadasYoruldu, 3200);
        break;
      case 'dusurdu':
        this.yorgunlar.delete(o.o);
        this.sahne.zipla(o.g, 300, simdi);
        this.sahne.elAnim(o.o).sarsinti = 0.6;
        if (o.o === this.ben) this.birKez('dusurdun', M.dusurdun, 2800);
        else this.birKez('dusurdu', M.dusurdu, 2800);
        break;
      case 'sure':
        if (o.sure && o.sure.durdu && o.o && o.o !== this.ben) this.ipucu(M.arkadasDurdurdu, 2000);
        if (o.sure && o.sure.durdu) this.supuruyor = false;
        break;
      case 'ayrildi':
        for (const k of o.kaymalar) {
          this.sahne.uste(k.g);
          this.sahne.kaydir(k.g, o.sure, simdi);
          this.sahne.zipla(k.g, o.sure * 0.6, simdi);
        }
        if (o.o === this.ben) this.ipucu(o.kaymalar.length ? M.ayirdin : M.ayirYok, 1800);
        else if (o.kaymalar.length) this.ipucu(M.arkadasAyirdi, 1800);
        break;
      case 'supurdu':
        for (const k of o.kaymalar) this.sahne.yavas(k.g, o.sure, simdi);
        if (o.o === this.ben) this.birKez('supurdun', M.supurdun, 2600);
        else this.birKez('arkadasSupurdu', M.arkadasSupurdu, 2600);
        break;
      case 'sahteCikti':
        this.ipucu(o.o === this.ben ? M.sahteAttin : M.arkadasSahteAtti, 2200);
        break;
      case 'elele':
        if (o.o.includes(this.ben)) {
          if (AYARLAR.elele.avuc) this.birKez('eleleAvuc', o.acan === this.ben ? M.eleleAcan : M.eleleGelen, 3200);
          else this.birKez('elele', M.elele, 3000);
        }
        break;
      case 'eleleBitti': {
        // bırakınca eller birbirinden biraz ayrılır
        const ell = this.sonEller || [];
        const a = ell.find((e) => e.oid === o.o[0]);
        const b = ell.find((e) => e.oid === o.o[1]);
        if (a && b) {
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const L = Math.hypot(dx, dy) || 1;
          const it = (this.elBoyu || 64) * 0.18;
          this.sahne.darbe(o.o[0], (-dx / L) * it, (-dy / L) * it);
          this.sahne.darbe(o.o[1], (dx / L) * it, (dy / L) * it);
        }
        break;
      }
      case 'saklandi':
        if (o.o === this.ben) this.ipucu(M.sakladin, 2600);
        break;
      case 'cikti':
        this.sahne.uste(o.g);
        this.sahne.zipla(o.g, 360, simdi);
        if (o.neden === 'bulundu' && o.bulan === this.ben) this.ipucu(M.buldun, 2400);
        else if (o.o === this.ben) this.ipucu(o.neden === 'bulundu' ? M.bulundu : M.avucundanDustu, 2400);
        else this.ipucu(M.arkadasindanDustu, 2000);
        break;
      case 'surpriz':
        if (!this.surpriz) this.surpriz = new SurprizEkrani();
        this.surpriz.olay(o, simdi, this);
        break;
      case 'top':
        if (o.h === 'gel') {
          this.top = new TopGorunumu();
          this.birKez('top', M.topGeldi, 3600);
        }
        if (!this.top) break;
        this.top.olay(o, simdi);
        if (o.h === 'ordekAt') ses.cal('topAtis', 0.7);
        if (o.h === 'atis') {
          ses.cal('topAtis', 0.8);
          this.yorgunlukBitir([o.g]);
          this.sahne.uste(o.g);
          this.sahne.kaydir(o.g, o.sure, simdi);
          this.sahne.zipla(o.g, o.sure * 0.9, simdi);
          this.sahne.dondurerekAt(o.g, o.sure, o.don || 1, simdi);
          if (o.o === this.ben) this.ipucu(M.topAttin, 2400);
          else if (o.k === this.ben) this.ipucu(M.topSanaAtti, 2400);
        }
        if (o.h === 'el') {
          // el topun ağzından dışarı savrulur (eli oynatan ekranda da, öbüründe de)
          ses.cal('topAtis', 0.6);
          const L = (this.elBoyu || 60) * AYARLAR.top.elItme;
          this.sahne.darbe(o.o, o.dx * L, o.dy * L, 260);
          this.sahne.elAnim(o.o).sarsinti = 1;
          this.sahne.elDondur(o.o, (o.dx >= 0 ? 1 : -1) * 0.9, 320);
          this.ipucu(o.o === this.ben ? M.topEliniAtti : M.topArkadasEliniAtti, 2600);
        }
        break;
      case 'muz':
        this.muz.olay(o, simdi);
        // kabuk masada görünür ama konduğu arkadaşa söylenmez (şaka bozulmasın)
        if (o.h === 'koy' && o.o === this.ben) this.ipucu(M.muzKoydun, 3200);
        if (o.h === 'kaydi' && o.kaplumbaga) ses.cal('kayma', 0.5);
        else if (o.h === 'kaydi' && o.el) {
          // boş el kabukta kaydı: el kayma yönüne savrulup geri gelir
          ses.cal('kayma', 0.6);
          const L = (this.elBoyu || 60) * AYARLAR.muz.elItme;
          this.sahne.darbe(o.o, o.dx * L, o.dy * L, 240);
          this.sahne.elAnim(o.o).sarsinti = 1;
          this.sahne.elDondur(o.o, (o.dx >= 0 ? 1 : -1) * 0.8, 300);
          this.ipucu(o.o === this.ben ? M.muzElKaydi : M.arkadasMuzaBasti, 2600);
        } else if (o.h === 'kaydi') {
          this.yorgunlukBitir([o.g]);
          this.sahne.uste(o.g);
          this.sahne.kaydir(o.g, o.sure, simdi);
          this.sahne.zipla(o.g, o.sure * 0.8, simdi);
          this.sahne.dondurerekAt(o.g, o.sure, o.don || 1, simdi);
          this.ipucu(o.o === this.ben ? M.muzaBastin : M.arkadasMuzaBasti, 2800);
        }
        break;
      case 'yapis':
        // sürülen yapıştırıcı yalnız sürene söylenir (arkadaşı bilmez)
        if (o.h === 'sur' && o.o === this.ben) this.ipucu(M.yapisSurdun, 3200);
        if (o.h === 'yapisti') this.ipucu(o.o === this.ben ? M.yapisti : M.arkadasYapisti, 4000);
        if (o.h === 'kurtuldu') {
          if (o.o === this.ben) {
            this.ipucu(o.k ? M.yapisKurtardi : M.yapisKurtuldu, 2600);
            // parmak ya da fare basılı değilse parça şimdi bırakılır
            if (!this.imlecler.size && this.oda.oturum.tutma && this.oda.oturum.tutma.g === o.g) this.oda.oturum.birak();
          }
          else if (o.k === this.ben) this.ipucu(M.arkadasiKurtardin, 2600);
        }
        break;
      case 'balon':
        if (o.h === 'gel') {
          this.balon = new BalonGorunumu();
          this.birKez('balon', M.balonGeldi, 3600);
        }
        if (!this.balon) break;
        this.balon.olay(o, simdi);
        if (o.h === 'vur') ses.cal('balonVur', 0.7);
        if (o.h === 'pat') {
          ses.cal('balonPat', 0.8);
          this.ipucu(o.kaymalar && o.kaymalar.length ? M.balonPatladi : M.balonPatladiBos, 2400);
          for (const k of o.kaymalar || []) {
            this.sahne.uste(k.g);
            this.sahne.kaydir(k.g, o.sure, simdi);
          }
        }
        if (o.h === 'git' && o.sure) this.ipucu(M.balonGitti, 2400);
        break;
      case 'ordek':
        if (o.h === 'dus') {
          this.ordek = new OrdekGorunumu();
          this.birKez('ordek', M.ordekGeldi, 2600);
        }
        if (!this.ordek) break;
        this.ordek.olay(o, simdi);
        if (o.h === 'dus') ses.cal('vak', 0.35, o.sure * 0.7);
        if (o.h === 'sik') ses.cal('vak', 0.8);
        break;
      case 'sinek':
        if (!this.sinek || o.h === 'gel') {
          // tür olayla gelir (host her gelişte seçer); eski olaylarda ayardaki tür
          this.sinekTur = o.tur || AYARLAR.sinek.tur;
          const G = { kelebek: KelebekGorunumu, karinca: KarincaGorunumu, ugur: UgurGorunumu, kaplumbaga: KaplumbagaGorunumu }[this.sinekTur] || SinekGorunumu;
          this.sinek = new G();
        }
        if (o.h === 'vuruldu') {
          // vuran el bu ekranda sineğe değdiği anda
          this.temastaOynat({
            a: o.o,
            nokta: { x: o.x, y: o.y },
            enCok: this.temasBeklemesi(o.o, null),
            oynat: (an) => {
              if (this.sinek) this.sinek.olay(o, an);
              this.ipucu(o.o === this.ben ? M.sinekVurdun : M.sinekVurdu, 1800);
            },
          });
          break;
        }
        this.sinek.olay(o, simdi);
        if (o.h === 'gel') this.birKez('sinek-' + this.sinekTur, M[this.sinekTur + 'Geldi'] || M.sinekGeldi, 2400);
        if (o.h === 'kon' && this.sinekTur === 'kelebek') this.birKez('kelebek-kon', o.o === this.ben ? M.kelebekSana : M.kelebekArkadasa, 2600);
        if (o.h === 'tasi') {
          if (o.a === this.ben) this.ipucu(M.kaplumbagaGoturuyor, 2600);
          else if (o.o === this.ben) this.ipucu(M.kaplumbagaGetiriyor, 2600);
        }
        if (o.h === 'saklan' && this.sinekTur === 'kaplumbaga') this.birKez('kaplumbaga-saklan', M.kaplumbagaSaklandi, 2600);
        if (o.h === 'kon' && (this.sinekTur === 'karinca' || this.sinekTur === 'ugur')) {
          const t = this.sinekTur;
          this.birKez(t + '-kon', o.o === this.ben ? M[t + 'Sana'] : M[t + 'Arkadasa'], 2600);
        }
        break;
      case 'sarsinti':
        this.sahne.sars(1, o.sure + 140, simdi);
        for (const k of o.kaymalar) {
          this.sahne.uste(k.g);
          this.sahne.zipla(k.g, o.sure, simdi);
          this.sahne.yavas(k.g, o.sure, simdi);
        }
        if (o.o === this.ben) this.birKez('sarstin', M.sarstin, 2800);
        else this.birKez('sarsildi', M.sarsildi);
        break;
      case 'ters':
        if (o.saka && o.o !== this.ben) this.ipucu(M.ciftTiklaCevir);
        break;
      case 'ozel':
        if (o.mesaj && o.mesaj.t === 'sakaRet') this.ipucu(M.simdiOlmaz, 900);
        break;
      default:
        break;
    }
  }

  // yorgunluk biten eller (grup bırakıldı, ikinci el tutundu, çarpıldı)
  yorgunlukBitir(gruplar) {
    for (const [oid, y] of this.yorgunlar) if (gruplar.includes(y.g)) this.yorgunlar.delete(oid);
  }

  // bırakılan grup: fırlatıldıysa kayar, birleştiyse ya da oturduysa kısa zıplar ve kenarı parlar
  birakildiGoruntu(o, simdi) {
    const B = AYARLAR.birlesme;
    if (o.firlat) {
      if (o.hedef === o.g) this.sahne.kaydir(o.g, o.firlat.sure, simdi);
      // kayma sesi: uzun (sert) atış daha yüksek
      ses.kayma(o.firlat.sure, Math.min(1, 0.35 + o.firlat.sure / 2600));
      this.pozUst.set(o.firlat.o, { poz: 'atan', bitis: simdi + 300 });
      if (o.firlat.o === this.ben && !o.dusus) this.birKez('firlattin', M.firlattin, 2600);
      else this.birKez('firlatti', M.firlatti);
    }
    if (o.sonParca) return;
    if (o.birlesen.length > 1 || o.oturdu) {
      const g = this.oda.durum.gruplar[o.hedef];
      const n = g ? g.p.length : 1;
      const buyuk = n >= B.buyukParca || o.birlesen.length > 2;
      const guc = Math.min(1, (o.birlesen.length - 1) / 3 + n / 40);
      // fırlatılıp birleştiyse kayma bittiğinde
      const bekle = o.firlat && o.hedef === o.g ? o.firlat.sure : 0;
      const f = () => this.sahne.birlesti(o.hedef, buyuk ? B.buyukSure : B.sure, guc, performance.now());
      if (bekle) setTimeout(f, bekle);
      else this.sahne.birlesti(o.hedef, buyuk ? B.buyukSure : B.sure, guc, simdi);
      ses.cal('oturma', 0.65 + 0.35 * guc, bekle);
    } else if (!o.firlat) {
      // sıradan bırakış: kısık koyma sesi
      ses.cal('oturma', 0.15);
    }
  }

  // bu tür ipucu bu sekmede ilk kez mi
  birKez(tur, metin, sure = 2400) {
    if (!this.gosterilen) this.gosterilen = new Set();
    if (this.gosterilen.has(tur)) return;
    this.gosterilen.add(tur);
    this.ipucu(metin, sure);
  }

  ipucu(metin, sure = 1400) {
    const el = $('ipucu');
    el.textContent = metin;
    el.hidden = false;
    this.ipucuBitis = performance.now() + sure;
  }

  // --- çizim ---
  boyutla() {
    const r = this.tuval.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    if (w !== this.w || h !== this.h || dpr !== this.dpr) {
      this.w = w;
      this.h = h;
      this.dpr = dpr;
      this.tuval.width = Math.round(w * dpr);
      this.tuval.height = Math.round(h * dpr);
    }
  }

  hazirla() {
    const d = this.oda.durum;
    const yb = d.yapboz;
    if (!yb) {
      this.kam = null;
      return;
    }
    // sağdaki resim masayı kapatmasın: masa, resmin solunda kalan alana sığdırılır
    this.alanGen = Math.max(200, this.w - (resimGenisligi(this.w) + 24));
    if (!this.gorus || this.gorus.no !== d.yapbozNo) this.gorusSifirla();
    this.bitisKamerasi(d);
    this.kameraGuncelle();
    const kam = this.kam;
    const anahtar = `${d.yapbozNo}:${yb.tohum}:${yb.sutun}:${yb.satir}:${yb.gen}:${yb.yuk}`;
    if (anahtar !== this.kesimAnahtar) {
      this.kesim = kesimOlustur({ tohum: yb.tohum, sutun: yb.sutun, satir: yb.satir, gen: yb.gen, yuk: yb.yuk, sahte: yb.sahte || null });
      this.yollar = parcaYollari(this.kesim, Path2D);
      this.kesimAnahtar = anahtar;
      this.resimler = null;
      const eski = this.sahne;
      this.sahne = new Sahne();
      // canlı el yeni yapbozda da kalsın
      this.sahne.canli = eski.canli;
      this.sahne.canliAcik = eski.canliAcik;
    }
    // parça resimleri kademeli ölçekte tutulur (her yakınlaştırmada yeniden çizilmesin)
    const istenen = kam.k * this.dpr;
    // her parça için üç resim (ön, arka, gölge), her biri yaklaşık (kutu * ölçek)^2 piksel
    const p0 = this.kesim.parcalar[0].kutu;
    const enCok = Math.sqrt(AYARLAR.kamera.resimButcesi / (3 * this.kesim.parcalar.length * p0.w * p0.h));
    // hareketli yapbozda parça resimleri her karede yeniden çizilir: basamaklar sık (ekrandakinden en çok %20 büyük)
    const basamak = this.video ? 1.2 : 1.5;
    const olcek = Math.min(enCok, Math.pow(basamak, Math.ceil(Math.log(istenen) / Math.log(basamak))));
    if (this.gorselHazirMi() && (!this.resimler || Math.abs(olcek / this.resimOlcek - 1) > 0.01)) {
      this.resimler = parcaResimleri({ kesim: this.kesim, gorsel: this.gorsel.kaynak, olcek, canvasOlustur: tuvalOlustur, yollar: this.yollar });
      this.resimOlcek = olcek;
    }
    // hareketli yapboz: parça resimleri her yeni video karesinde güncellenir
    if (this.video && this.resimler && (!this.videoParca || this.videoParca.resimler !== this.resimler)) {
      this.videoParca = new VideoParcalar({ kesim: this.kesim, resimler: this.resimler, yollar: this.yollar });
      this.videoParca.guncelle(this.video.kare);
    }
    if (this.video && this.videoParca) {
      const simdi = performance.now();
      this.videoUyum(simdi);
      // hareket kapalıysa (oyuncunun kendi seçimi) parçalar son karede durur
      if (this.hareketAcik() && simdi - (this.videoParcaSon || 0) >= this.videoAralik && this.video.guncelle()) {
        this.videoParcaSon = simdi;
        this.videoParca.guncelle(this.video.kare);
        const o = this.videoOlcumu;
        o.parca.push(this.videoParca.sure);
        if (o.parca.length > 600) o.parca.shift();
      }
      this.kucukVideo();
    }
  }

  // sağ üstteki küçük resim yerine oynayan video (küçük bir tuvale ara ara çizilir)
  kucukVideo() {
    const c = $('resim-canli');
    const simdi = performance.now();
    if (this.resimGizli) return;
    if (c.hidden) {
      const k = this.video.kare;
      const g = Math.min(440, k.width);
      c.width = g;
      c.height = Math.round((g * k.height) / k.width);
      c.hidden = false;
    }
    if (simdi - (this.kucukSon || 0) < AYARLAR.video.kucukResim || (!this.hareketAcik() && this.kucukSon)) return;
    this.kucukSon = simdi;
    c.getContext('2d').drawImage(this.video.kare, 0, 0, c.width, c.height);
  }

  benimPozum(simdi) {
    const ot = this.oda.oturum;
    const ust = this.pozUst.get(this.ben);
    if (ust && ust.bitis > simdi) return ust.poz;
    for (const c of this.cekismeler.values()) if (c.kapan === this.ben || c.sahip === this.ben) return 'cekisen';
    const dd = this.oda.durum;
    // avuç açma: avucum açık (tutuşmuşsam parmaklar kapanır); ya da açık bir avuca gelmiş elim
    if (AYARLAR.elele.avuc) {
      if (this.avucAcik && !ot.tutma) return dd.elele && dd.elele.includes(this.ben) ? 'tutusAcan' : 'avuc';
      if (dd.elele && dd.elele.includes(this.ben) && !ot.tutma) return 'tutusGelen';
    } else if (dd.elele && dd.elele.includes(this.ben) && !ot.tutma) return 'tutusan';
    // parçaya basıldı, tutma daha başlamadı (tıklama mı, tutma mı belli değil): el şimdiden kavramaya
    // başlar (yalnız görüntü). Tıklama çıkarsa el, parçayı çevirir gibi bir yana döner.
    const bs = this.basis;
    if (!ot.tutma && bs && bs.tur === 'parca' && !bs.tutuldu) return 'tutan';
    if (!ot.tutma) this.kaldiriyor = false;
    if (ot.tutma && this.kaldiriyor) return 'kaldiran';
    if (ot.tutma) {
      this.sonHareket = simdi; // parça tutan el boşta sayılmaz
      const a = this.sahne.elAnim(this.ben);
      return Math.hypot(a.hiz.x, a.hiz.y) > 900 ? 'ceken' : 'tutan';
    }
    if (this.supuruyor) return 'supuren';
    if (this.gosteriyor) return 'gosteren';
    const bosta = this.bostaPozu(simdi);
    if (bosta) return bosta;
    const g = this.isabet(ot.el.x, ot.el.y, false);
    if (g !== null) {
      const gr = this.oda.durum.gruplar[g];
      if (gr && gr.t === null && !gr.o) return 'uzanan';
    }
    return 'acik';
  }

  kare() {
    const simdi = performance.now();
    if (this.video && this.videoOlcumu) {
      const o = this.videoOlcumu;
      if (o.son) o.kare.push(simdi - o.son);
      if (o.kare.length > 600) o.kare.shift();
      o.son = simdi;
    }
    this.boyutla();
    this.hazirla();
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const d = this.oda.durum;
    if (!this.kam || !this.resimler) {
      ctx.fillStyle = '#c99c6c';
      ctx.fillRect(0, 0, this.w, this.h);
      this.ipucuGuncelle(simdi);
      return;
    }
    // hızlı tekrar: yapboz bu sekmede bittiyse biraz sonra kendiliğinden oynar; yeni yapbozda durur
    if (this.tekrar && (d.asama !== 'bitti' || !d.tekrar || d.yapbozNo !== this.tekrar.no)) this.tekrarBitir();
    if (this.tekrarBekliyor() && simdi - this.bittiAn > AYARLAR.tekrar.bekle) this.tekrarBaslat();
    if (this.tekrar && this.tekrarCiz(ctx, simdi, d)) {
      this.sayacGuncelle(d);
      return;
    }
    if (d.yapboz && d.yapboz.sahip && d.asama === 'oyun') this.birKez(`paylasim${d.yapbozNo}`, M.paylasimBasi, 5000);
    // rastgele fotoğraf: resim bitene kadar gösterilmez (sağ üstteki küçük resim ve büyütme düğmesi)
    const gizli = !!(d.yapboz && d.yapboz.gizli && d.asama !== 'bitti');
    if (gizli !== this.resimGizli) {
      this.resimGizli = gizli;
      // hareketli yapbozda küçük resim yerine oynayan video (resim-canli) durur
      $('resim-onizleme').hidden = gizli || !!this.video;
      $('resim-onizleme').classList.remove('buyuk');
      $('resim-canli').classList.remove('buyuk');
      if (gizli) $('resim-canli').hidden = true;
      $('d-resim').hidden = gizli;
      $('d-resim').textContent = M.resmiBuyut;
    }
    const kam = this.kam;
    // el boyu: normal görünümde sabit; yakınlaşınca parçalardan yavaş büyür
    const yakinlik = this.gorus ? this.gorus.zoom : 1;
    this.elBoyu = AYARLAR.el.boy * Math.min(AYARLAR.el.enCokKat, Math.pow(Math.max(1, yakinlik), AYARLAR.el.yakinlikUssu));
    // tutulan gruplar: oyuncu -> grup (el, parmakları grubun kenarına gelecek şekilde çizilir)
    const tutulan = new Map();
    for (const [gid, g] of Object.entries(d.gruplar)) if (g.t !== null) tutulan.set(g.t, Number(gid));
    if (this.oda.oturum.tutma) tutulan.set(this.ben, this.oda.oturum.tutma.g);
    const benimPoz = this.benimPozum(simdi);
    this.oda.elEk.p = benimPoz;
    this.oda.elEk.b = this.elBoyu / kam.k; // el boyu, dünya biriminde (host çarpışma için)
    this.oda.oturum.elBoyu = this.oda.elEk.b;
    const eller = [];
    const ot = this.oda.oturum;
    const [bx, by] = ekrana(kam, ot.el.x, ot.el.y);
    const benimRenk = (d.oyuncular[this.ben] && d.oyuncular[this.ben].renk) || '#e8743b';
    const yorgunluk = (oid) => {
      const y = this.yorgunlar.get(oid);
      return y ? 0.3 + 0.7 * Math.min(1, (simdi - y.bas) / y.kalan) : 0;
    };
    // el ele tutuşan eş, kolda saklı parça
    const eles = (oid) => (d.elele && d.elele.includes(oid) ? d.elele.find((x) => x !== oid) : undefined);
    const sakliCiz = (oid) => {
      const gid = Object.keys(d.gruplar).find((k) => d.gruplar[k].s === oid);
      if (gid === undefined) return null;
      const pid = d.gruplar[gid].p[0];
      const r = this.resimler[pid];
      return {
        ciz: (c, x, y, aci, boy) => {
          const w = r.on.width;
          const h = r.on.height;
          const k = boy / Math.max(w, h);
          c.save();
          c.translate(x, y);
          c.rotate(aci);
          c.drawImage(r.on, (-w * k) / 2, (-h * k) / 2, w * k, h * k);
          c.restore();
        },
      };
    };
    eller.push({ oid: this.ben, yuzuk: (d.oyuncular[this.ben] && d.oyuncular[this.ben].yuzuk) || null, x: bx, y: by, poz: benimPoz, renk: benimRenk, ben: true, goreceliYer: 0, tutulan: tutulan.get(this.ben), yorgun: yorgunluk(this.ben), elele: eles(this.ben), sakli: sakliCiz(this.ben) });
    let sira = 1;
    const uzakKonum = new Map();
    for (const [oid, p] of Object.entries(d.oyuncular)) {
      if (oid === this.ben || !p.bagli) continue;
      const k = this.oda.uzakEl(oid, simdi);
      if (!k) continue;
      uzakKonum.set(oid, k);
      const [x, y] = ekrana(kam, k.x, k.y);
      const ust = this.pozUst.get(oid);
      let poz = ust && ust.bitis > simdi ? ust.poz : k.ek || 'acik';
      if (poz === 'uyuyan') this.birKez('uyudu', M.uyudu, 3000);
      for (const c of this.cekismeler.values()) if (c.kapan === oid || c.sahip === oid) poz = 'cekisen';
      if (poz === 'gosteren') this.birKez('gosteriyor', M.gosteriyor, 2600);
      if (poz === 'kaldiran') this.birKez('arkadasKaldirdi', M.arkadasKaldirdi, 2800);
      if (AYARLAR.elele.avuc) {
        if (poz === 'avuc' && !eles(oid)) this.birKez('arkadasAvuc', M.arkadasAvucActi, 3200);
        if (eles(oid) && !tutulan.has(oid)) poz = d.eleleAcan === oid ? 'tutusAcan' : 'tutusGelen';
      } else if (eles(oid) && !tutulan.has(oid)) poz = 'tutusan';
      eller.push({ oid, yuzuk: p.yuzuk || null, x, y, poz, renk: p.renk, ben: false, goreceliYer: sira++, tutulan: tutulan.get(oid), yorgun: yorgunluk(oid), elele: eles(oid), sakli: sakliCiz(oid) });
    }
    this.sonEller = eller;
    this.temaslariYokla(eller, simdi);
    this.sahne.ciz(ctx, {
      karanlik: !!(d.yapboz && d.yapboz.karanlik),
      durum: d,
      oturum: ot,
      kesim: this.kesim,
      resimler: this.resimler,
      kam,
      w: this.w,
      h: this.h,
      simdi,
      eller,
      elBoyu: this.elBoyu,
      uzakEl: (oid) => uzakKonum.get(oid) || null,
      grupIcinde: (gid, sx, sy) => this.grupIcinde(gid, sx, sy),
      gorsel: this.gorsel && this.gorsel.kaynak,
      bittiAn: this.bittiAn,
      yollar: this.yollar,
      // kaplumbağanın sırtındaki parça: grubun ortası kaplumbağanın bu ekranda çizildiği yerde
      kargoYeri: (gid) => {
        const sc = this.sinek instanceof KaplumbagaGorunumu && this.sinek.sonCizilen;
        const gr = d.gruplar[gid];
        if (!sc || !gr) return null;
        const [cx, cy] = grupOrtasi(d.yapboz, gr);
        const [rx, ry] = dondur(gr.a || 0, cx, cy);
        // sırta konduğu an (küçülme için)
        if (!this.kargoBas || this.kargoBas.g !== gid) this.kargoBas = { g: gid, an: simdi };
        return { x: sc.x - rx, y: sc.y - ry, t: simdi - this.kargoBas.an };
      },
      muzCiz: (c) => {
        this.muz.ciz(c, kam, d, simdi);
        if (!this.top) return;
        if (this.top.bitti(simdi) && !d.top) {
          this.top = null;
          return;
        }
        this.top.ciz(c, kam, d.yapboz.s, simdi);
      },
      balonAltCiz: (c) => {
        if (!this.balon) return;
        if (this.balon.bitti(simdi) && !d.balon) {
          this.balon = null;
          return;
        }
        this.balon.golgeCiz(c, kam, d.yapboz.s, simdi, balonSiniri(d.yapboz));
      },
      balonUstCiz: (c) => {
        if (this.top) this.top.ucanCiz(c, kam, d.yapboz.s, simdi);
        if (this.balon) this.balon.ciz(c, kam, d.yapboz.s, simdi, balonSiniri(d.yapboz));
      },
      ordekCiz: (c) => {
        if (!this.ordek) return;
        if (this.ordek.bitti(simdi) && !d.ordek) {
          this.ordek = null;
          return;
        }
        this.ordek.ciz(c, kam, Math.max(18, AYARLAR.ordek.boy * d.yapboz.s * kam.k), simdi);
      },
      sinekCiz: (c) => {
        if (!this.sinek) return;
        if (this.sinek.bitti(simdi)) {
          this.sinek = null;
          return;
        }
        const tr = AYARLAR.sinek.turler && AYARLAR.sinek.turler[this.sinekTur || AYARLAR.sinek.tur];
        const sb = (tr && tr.boy) || AYARLAR.sinek.boy;
        this.sinek.ciz(c, kam, Math.max(16, sb * d.yapboz.s * kam.k), simdi, 'alt', this.sahne.elNokta ? (oid) => this.sahne.elNokta(oid, { eller }) : null, this.elBoyu);
      },
      // kelebek ele konmuşken ya da havadayken ellerin üstünde
      surprizCiz: (c, katman, elNokta) => {
        if (this.surpriz) this.surpriz.ciz(c, katman, { simdi, kam, d, elNokta, elBoyu: this.elBoyu, w: this.w, h: this.h });
      },
      sinekUstCiz: (c, elNokta) => {
        if (!(this.sinek instanceof KelebekGorunumu) && !(this.sinek instanceof KarincaGorunumu)) return;
        const tr = AYARLAR.sinek.turler && AYARLAR.sinek.turler[this.sinekTur || AYARLAR.sinek.tur];
        const sb = (tr && tr.boy) || AYARLAR.sinek.boy;
        this.sinek.ciz(c, kam, Math.max(16, sb * d.yapboz.s * kam.k), simdi, 'ust', elNokta, this.elBoyu);
      },
    });
    this.efektler(ctx, simdi);
    this.yuzukEsitle();
    this.ipucuGuncelle(simdi);
    this.sayacGuncelle(d);
    this.sarkiGuncelle(d);
  }

  // --- hızlı tekrar ---
  // yapboz bu sekmede bitti, kayıt geldi, tekrar daha oynamadı
  tekrarBekliyor() {
    const d = this.oda.durum;
    return !!(AYARLAR.tekrar.acik && d.asama === 'bitti' && d.tekrar && this.bittiAn !== undefined && this.tekrarIzlendi !== d.yapbozNo && !this.tekrar);
  }

  tekrarVar() {
    const d = this.oda.durum;
    return !!(d.asama === 'bitti' && d.tekrar && d.tekrar.kare && d.tekrar.kare.length >= 2);
  }

  tekrarSuruyor() {
    return !!this.tekrar;
  }

  tekrarBaslat() {
    const d = this.oda.durum;
    this.tekrarIzlendi = d.yapbozNo;
    if (!this.tekrarVar() || !d.yapboz || !this.resimler || !this.kesim) return false;
    const T = AYARLAR.tekrar;
    const oy = new TekrarOynatici(d.tekrar);
    const sahne = new Sahne();
    sahne.canli = this.sahne.canli;
    sahne.canliAcik = this.sahne.canliAcik;
    this.tekrar = { oy, no: d.yapbozNo, bas: performance.now(), sure: Math.min(T.sure, Math.max(T.enAzSure, (oy.n - 1) * T.kareBasina)), sahne, eller: [], kutu: oy.kutu(d.yapboz) };
    if ($('tekrar-cubuk')) $('tekrar-cubuk').hidden = false;
    if (this.tekrarDegisti) this.tekrarDegisti();
    return true;
  }

  tekrarBitir() {
    if (!this.tekrar) return;
    this.tekrar = null;
    if ($('tekrar-cubuk')) $('tekrar-cubuk').hidden = true;
    if (this.tekrarDegisti) this.tekrarDegisti();
  }

  // tekrarın bu karesi: masa kaydın kapsadığı yere sığar; iki el kayıttaki renkleriyle. Bittiyse false.
  tekrarCiz(ctx, simdi, d) {
    const tk = this.tekrar;
    const T = AYARLAR.tekrar;
    const gecen = simdi - tk.bas;
    if (gecen > T.basBekle + tk.sure + T.sonBekle) {
      this.tekrarBitir();
      return false;
    }
    const u = Math.max(0, Math.min(1, (gecen - T.basBekle) / tk.sure));
    const an = tk.oy.durum(u * (tk.oy.n - 1));
    const il = $('tekrar-ilerleme');
    if (il) il.style.width = `${Math.round(u * 100)}%`;
    const gen = this.alanGen || this.w;
    const yuk = this.h - UST;
    const b = tk.kutu;
    const k = Math.min(gen / b.w, yuk / b.h) * 0.94;
    const kam = { k, ox: gen / 2 - (b.x + b.w / 2) * k, oy: UST + yuk / 2 - (b.y + b.h / 2) * k };
    const sahteDurum = { yapboz: d.yapboz, gruplar: an.gruplar, asama: 'oyun', elele: null, oyuncular: {} };
    const sahteOturum = {
      oyuncuId: '-',
      el: { x: -1e9, y: -1e9 },
      grupKonumu: (gid) => {
        const g = an.gruplar[gid];
        return g ? { x: g.x, y: g.y, a: g.a || 0, tutan: null } : null;
      },
    };
    const dt = Math.min(100, simdi - (tk.son || simdi));
    tk.son = simdi;
    const a = 1 - Math.exp(-dt / T.elYumusak);
    const eller = [];
    an.eller.forEach((e, j) => {
      if (!e) {
        tk.eller[j] = null;
        return;
      }
      const [sx, sy] = ekrana(kam, e.x, e.y);
      const y = tk.eller[j] || { x: sx, y: sy };
      y.x += (sx - y.x) * a;
      y.y += (sy - y.y) * a;
      tk.eller[j] = y;
      const el = { oid: `tekrar-${j}`, yuzuk: null, x: y.x, y: y.y, poz: 'acik', renk: tk.oy.renk[j] || '#e8743b', ben: false, goreceliYer: j, yorgun: 0 };
      // tutan el kapalı durur (tutulan grup kayıtta elin yerinde)
      if (e.tut) el.tutulan = -1;
      eller.push(el);
    });
    tk.sahne.ciz(ctx, {
      karanlik: false,
      durum: sahteDurum,
      oturum: sahteOturum,
      kesim: this.kesim,
      resimler: this.resimler,
      kam,
      w: this.w,
      h: this.h,
      simdi,
      eller,
      // masanın tamamı göründüğü için el de parçalarla orantılı küçülür
      elBoyu: Math.min(this.elBoyu, Math.max(28, 1.6 * d.yapboz.s * kam.k)),
      uzakEl: () => null,
      grupIcinde: () => false,
      gorsel: this.gorsel && this.gorsel.kaynak,
      yollar: this.yollar,
    });
    return true;
  }

  // ortak şarkı paneli (oda seçeneği açıksa)
  sarkiGuncelle(d) {
    if (!this.sarki) {
      if (!d.yapboz || !d.yapboz.sarki || !$('sarki-paneli')) return;
      const ot = this.oda.oturum;
      this.sarki = new SarkiPaneli({ M, gonder: (ist) => ot.istekGonder(ist), zaman: () => ot.zamanDamgasi() });
    }
    this.sarki.guncelle(d);
  }

  yuzukYaz() {
    if ($('d-yuzuk')) $('d-yuzuk').textContent = M.yuzuk(yuzukSecimi());
  }

  // seçilen yüzük durumdakinden farklıysa host'a bildir (bağlantı kopup gelince de; en sık 1,5 sn'de bir)
  yuzukEsitle() {
    const d = this.oda.durum;
    const ben = d && d.oyuncular && d.oyuncular[this.ben];
    if (!ben) return;
    const v = yuzukSecimi();
    if ((ben.yuzuk || 'yok') === v) return;
    const simdi = performance.now();
    if (this.yuzukGonderildi && simdi - this.yuzukGonderildi < 1500) return;
    this.yuzukGonderildi = simdi;
    this.oda.oturum.istekGonder({ tur: 'yuzuk', yuzuk: v });
  }

  // yapıştırıcı düğmesi: hakkı varken oyunda görünür; sürme seçilince "Parçaya bas" yazar
  yapisDugmesi(d) {
    const el = $('d-yapis');
    if (!el) return;
    const p = d.oyuncular && d.oyuncular[this.ben];
    const hak = !!(AYARLAR.yapis.acik && d.asama === 'oyun' && p && ((d.yapisKullanan || {})[p.yer] || 0) < AYARLAR.yapis.hak);
    if (!hak) this.yapisModu = false;
    if (el.hidden !== !hak) el.hidden = !hak;
    const yazi = this.yapisModu ? M.yapisParcayaBas : M.yapisDugme;
    if (el.textContent !== yazi) el.textContent = yazi;
    // muz kabuğu düğmesi de aynı kurala göre
    const mz = $('d-muz');
    if (!mz) return;
    const mhak = !!(AYARLAR.muz.acik && d.asama === 'oyun' && p && ((d.muzKullanan || {})[p.yer] || 0) < AYARLAR.muz.hak);
    if (!mhak) this.muzModu = false;
    if (mz.hidden !== !mhak) mz.hidden = !mhak;
    const myazi = this.muzModu ? M.muzYereBas : M.muzDugme;
    if (mz.textContent !== myazi) mz.textContent = myazi;
  }

  // üst çubukta: yerine oturan parça sayısı / toplam
  sayacGuncelle(d) {
    this.yapisDugmesi(d);
    const el = $('parca-sayac');
    if (!el || !d.yapboz) return;
    let n = 0;
    for (const g of Object.values(d.gruplar)) if (g.o) n += g.p.length;
    const metin = M.yerinde(n, d.yapboz.adet);
    if (el.textContent !== metin) el.textContent = metin;
    // süre ve durdur düğmesi
    const se = $('sure');
    if (se) {
      const t = d.sure && (d.sure.basla !== null || d.sure.birikmis) ? M.sure(this.oda.oturum.sureMs()) : '';
      if (se.textContent !== t) se.textContent = t;
    }
    const dd = $('d-durdur');
    if (dd) {
      const yazi = d.sure && d.sure.durdu ? M.devamEt : M.durdur;
      if (dd.textContent !== yazi) dd.textContent = yazi;
      const kapali = d.asama !== 'oyun';
      if (dd.disabled !== kapali) dd.disabled = kapali;
    }
  }

  efektler(ctx, simdi) {
    // kodla çizilen efektler kapalı (AYARLAR.cizimEfektleri); vuruşu elin kendisi ve ses gösterir
    if (!AYARLAR.cizimEfektleri) {
      this.patlar = [];
      this.parilti = [];
      return;
    }
    // bir yeri gösteren el: parmak ucunda oyuncu renginde halka ve yayılan dalga
    for (const e of this.sonEller || []) {
      if (e.poz !== 'gosteren') continue;
      const u = this.elBoyu || 64;
      const f = (simdi % 900) / 900;
      ctx.save();
      ctx.strokeStyle = e.renk;
      ctx.lineWidth = Math.max(2, u * 0.05);
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(e.x, e.y, u * 0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.8 * (1 - f);
      ctx.lineWidth = Math.max(1.5, u * 0.035);
      ctx.beginPath();
      ctx.arc(e.x, e.y, u * (0.22 + 0.55 * f), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // çarpma: vuruş yerinde kısa, sert çizgiler (vuruş yönünde açılır) ve bir halka
    this.patlar = this.patlar.filter((p) => simdi - p.bas < 260);
    for (const p of this.patlar) {
      const k = (simdi - p.bas) / 260;
      const [x, y] = ekrana(this.kam, p.x, p.y);
      const u = (this.elBoyu || 64) / 64;
      ctx.save();
      ctx.globalAlpha = (1 - k) * (0.7 + 0.3 * p.guc);
      ctx.strokeStyle = '#fffbea';
      ctx.lineCap = 'round';
      ctx.lineWidth = (5 - 3 * k) * u;
      const ana = Math.atan2(p.dy, p.dx);
      for (let i = 0; i < 7; i++) {
        // çizgiler vuruş yönünde toplanır
        const a = ana + (i - 3) * 0.42;
        const r1 = (14 + 46 * k) * u;
        const r2 = r1 + (18 + 10 * p.guc) * u * (1 - k * 0.6);
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
        ctx.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,236,170,0.9)';
      ctx.lineWidth = 3 * u * (1 - k);
      ctx.beginPath();
      ctx.arc(x, y, (10 + 34 * k) * u, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // beşlik parıltısı
    this.parilti = this.parilti.filter((p) => simdi - p.bas < 600);
    for (const p of this.parilti) {
      const k = (simdi - p.bas) / 600;
      const [x, y] = ekrana(this.kam, p.x, p.y);
      // boy, el boyuna göre (yakınlaşınca el de büyür)
      const u = (this.elBoyu || 64) / 64;
      ctx.save();
      ctx.globalAlpha = 1 - k;
      if (p.buyuk && k < 0.35) {
        // çarpışma anında kısa bir parlama
        ctx.fillStyle = '#fff3b0';
        ctx.globalAlpha = (1 - k / 0.35) * 0.8;
        ctx.beginPath();
        ctx.arc(x, y, (14 + k * 60) * u, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1 - k;
      }
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 4 * u;
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r1 = (20 + k * 50) * u;
        const r2 = r1 + 14 * u;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
        ctx.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  ipucuGuncelle(simdi) {
    const el = $('ipucu');
    if (!el.hidden && simdi > this.ipucuBitis) el.hidden = true;
  }
}
