// Rastgele fotoğraf: misafirin eklediği fotoğraflar oda kurana (yalnız ona, doğrudan bağlantıyla) gider.
// Oda kuran, iki tarafın fotoğraflarından birini gizlice seçer; seçilen her zamanki yoldan (GorselGonderici)
// misafire gider. Böylece hangi fotoğrafın seçildiği aktarım sırasında da belli olmaz: misafirin fotoğrafları
// oyun başlamadan, eklendikleri anda gider.
//
// İletiler:
//   oda kuran -> misafir: havuzDurum { rastgele, acik, hostEkledi, seninkiler: [hash] }, fotoOnay { hash, i }
//   misafir -> oda kuran: fotoBilgi { hash, mime, toplam }, fotoParca { hash, i, veri }, fotoSil { hash }
// Misafir, havuzDurum her geldiğinde oda kuranda olmayan fotoğraflarını (yeniden) gönderir; oda kuranın
// sayfası yenilenip havuz boşalsa da fotoğraflar kendiliğinden yeniden gider.

import { AYARLAR } from '../ayarlar.js';
import { baytlardanBase64, base64tenBaytlar, sha256 } from './gorsel-aktarim.js';

// Oda kuran tarafı: misafirlerden gelen fotoğraflar
export class FotoAlici {
  constructor(oda, { degisti } = {}) {
    this.oda = oda;
    this.degisti = degisti || (() => {});
    this.fotolar = new Map(); // oid -> Map(hash -> { mime, baytlar })
    this.gelen = new Map(); // `${oid}|${hash}` -> { mime, toplam, parcalar, sayi }
    this.durum = { rastgele: false, acik: false, hostEkledi: 0 };
    oda.mesajEklentileri.push((oid, m) => this.mesaj(oid, m));
    oda.dinle((o) => {
      if (o.tip === 'kanal' && o.bagli) this.bildir(o.oid);
    });
  }

  // lobideki durum değişti: herkese bildir
  ayarla(durum) {
    this.durum = { ...this.durum, ...durum };
    for (const oid of this.oda.kanallar.keys()) this.bildir(oid);
  }

  bildir(oid) {
    const k = this.fotolar.get(oid);
    this.oda.ozel(oid, { t: 'havuzDurum', ...this.durum, seninkiler: k ? [...k.keys()] : [] });
  }

  // bağlı ya da değil, oda kurana ulaşmış misafir fotoğrafları: [{ oid, hash, mime, baytlar }]
  liste() {
    const l = [];
    for (const [oid, k] of this.fotolar) for (const [hash, f] of k) l.push({ oid, hash, mime: f.mime, baytlar: f.baytlar });
    return l;
  }

  sil(oid, hash) {
    const k = this.fotolar.get(oid);
    if (k && k.delete(hash)) {
      this.degisti();
      if (this.oda.kanallar.has(oid)) this.bildir(oid);
    }
  }

  mesaj(oid, m) {
    if (m.t === 'fotoBilgi') {
      const sinir = AYARLAR.rastgele.enCokFoto;
      const k = this.fotolar.get(oid);
      if (typeof m.hash !== 'string' || !(m.toplam > 0) || m.toplam > AYARLAR.rastgele.enCokParca) return true;
      if (k && k.has(m.hash)) {
        this.bildir(oid);
        return true;
      }
      if (k && k.size >= sinir) return true;
      const a = `${oid}|${m.hash}`;
      if (!this.gelen.has(a)) this.gelen.set(a, { mime: m.mime === 'image/png' ? 'image/png' : 'image/jpeg', toplam: m.toplam, parcalar: new Array(m.toplam), sayi: 0 });
      return true;
    }
    if (m.t === 'fotoParca') {
      const a = `${oid}|${m.hash}`;
      const b = this.gelen.get(a);
      if (!b || !(m.i >= 0 && m.i < b.toplam) || typeof m.veri !== 'string') return true;
      if (b.parcalar[m.i] === undefined) {
        b.parcalar[m.i] = m.veri;
        b.sayi++;
      }
      this.oda.ozel(oid, { t: 'fotoOnay', hash: m.hash, i: m.i });
      if (b.sayi === b.toplam) {
        this.gelen.delete(a);
        this.bitir(oid, m.hash, b);
      }
      return true;
    }
    if (m.t === 'fotoSil') {
      this.sil(oid, m.hash);
      return true;
    }
    return false;
  }

  async bitir(oid, hash, b) {
    const baytlar = base64tenBaytlar(b.parcalar.join(''));
    if ((await sha256(baytlar)) !== hash) return;
    if (!this.fotolar.has(oid)) this.fotolar.set(oid, new Map());
    const k = this.fotolar.get(oid);
    if (k.size >= AYARLAR.rastgele.enCokFoto) return;
    k.set(hash, { mime: b.mime, baytlar });
    this.degisti();
    if (this.oda.kanallar.has(oid)) this.bildir(oid);
  }
}

// Misafir tarafı: eklediğim fotoğrafları oda kurana gönderir
export class FotoGonderici {
  constructor(oda, { degisti, parcaBoyu = AYARLAR.ag.gorselParcaBoyu, pencere = AYARLAR.ag.gorselAyniAndaParca } = {}) {
    this.oda = oda;
    this.degisti = degisti || (() => {});
    this.parcaBoyu = parcaBoyu;
    this.pencere = pencere;
    this.fotolar = []; // { hash, mime, b64 } eklediğim sırayla
    this.ulasan = new Set(); // oda kuranda olan hash'ler
    this.durum = { rastgele: false, acik: false, hostEkledi: 0 };
    this.giden = null; // { hash, toplam, gonderilen, onaylanan, son }
    oda.mesajEklentileri.push((oid, m) => this.mesaj(m));
    this.bekci = setInterval(() => this.yokla(), 1000);
    if (this.bekci.unref) this.bekci.unref();
  }

  ekle(foto) {
    if (this.fotolar.some((f) => f.hash === foto.hash)) return false;
    if (this.fotolar.length >= AYARLAR.rastgele.enCokFoto) return false;
    this.fotolar.push({ hash: foto.hash, mime: foto.mime, b64: baytlardanBase64(foto.baytlar) });
    this.degisti();
    this.sonraki();
    return true;
  }

  hepsiniSil() {
    for (const f of this.fotolar) this.gonder({ t: 'fotoSil', hash: f.hash });
    this.fotolar = [];
    this.ulasan.clear();
    this.giden = null;
    this.degisti();
  }

  // { eklenen, ulasan }
  sayilar() {
    return { eklenen: this.fotolar.length, ulasan: this.fotolar.filter((f) => this.ulasan.has(f.hash)).length };
  }

  gonder(m) {
    if (this.oda.kanal) this.oda.kanal.gonder(m);
  }

  mesaj(m) {
    if (m.t === 'havuzDurum') {
      this.durum = { rastgele: !!m.rastgele, acik: !!m.acik, hostEkledi: m.hostEkledi || 0 };
      this.ulasan = new Set(Array.isArray(m.seninkiler) ? m.seninkiler : []);
      // gönderilmekte olan fotoğraf baştan: oda kuran yeni bağlanmış ya da sayfası yenilenmiş olabilir (elindeki
      // parçaları kaybetmiştir); elinde olan parçalar zaten saklanır, yeniden gelmesi zarar vermez
      this.giden = null;
      this.degisti();
      this.sonraki();
      return true;
    }
    if (m.t === 'fotoOnay') {
      const g = this.giden;
      if (!g || m.hash !== g.hash) return true;
      if (m.i + 1 > g.onaylanan) g.son = Date.now();
      g.onaylanan = Math.max(g.onaylanan, m.i + 1);
      this.pompala();
      return true;
    }
    return false;
  }

  // oda kurana ulaşmamış ilk fotoğrafı göndermeye başla
  sonraki() {
    if (this.giden || !this.oda.kanal) return;
    const f = this.fotolar.find((x) => !this.ulasan.has(x.hash));
    if (!f) return;
    const toplam = Math.ceil(f.b64.length / this.parcaBoyu);
    this.giden = { hash: f.hash, toplam, gonderilen: 0, onaylanan: 0, son: Date.now() };
    this.gonder({ t: 'fotoBilgi', hash: f.hash, mime: f.mime, toplam });
    this.pompala();
  }

  pompala() {
    const g = this.giden;
    if (!g) return;
    const f = this.fotolar.find((x) => x.hash === g.hash);
    if (!f) {
      this.giden = null;
      return this.sonraki();
    }
    while (g.gonderilen < g.toplam && g.gonderilen - g.onaylanan < this.pencere) {
      const i = g.gonderilen++;
      this.gonder({ t: 'fotoParca', hash: g.hash, i, veri: f.b64.slice(i * this.parcaBoyu, (i + 1) * this.parcaBoyu) });
    }
    // hepsi onaylandı: oda kuran doğrulayıp havuzDurum ile bildirir; o gelene kadar beklenir
  }

  // bağlantı koptu ya da onay gelmiyor: kaldığı yerden yeniden gönder
  yokla() {
    const g = this.giden;
    if (!g) return this.sonraki();
    if (!this.oda.kanal) {
      this.giden = null;
      return;
    }
    if (Date.now() - g.son < 4000) return;
    g.son = Date.now();
    if (g.onaylanan >= g.toplam) {
      // oda kuran doğrulamadı (bozuk geldi ya da sınır doldu): baştan
      this.giden = null;
      return;
    }
    const f = this.fotolar.find((x) => x.hash === g.hash);
    if (!f) return (this.giden = null);
    g.gonderilen = g.onaylanan;
    this.gonder({ t: 'fotoBilgi', hash: g.hash, mime: f.mime, toplam: g.toplam });
    this.pompala();
  }
}
