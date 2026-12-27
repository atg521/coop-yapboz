// Canlı elin hareketi: her parça bir yayla hedefini izler (ikinci derece sistem: frekans f, sönüm z,
// tepki r; bkz. KAYNAKLAR.md). Parmak ucu fareyi izler; bilek geride kalır ve yana yatar; parmaklar
// birbirinden biraz geç ve kendi yaylarıyla bükülür; vurulunca el savrulur.
// Birimler: konum ekran px, açı radyan, zaman ms. Hızlar el boyu (u) cinsinden ölçülür, böylece
// yakınlaştırınca davranış değişmez.

import { POZ, OYUN_POZU, YUKSEKLIK, PARMAK_ADLARI } from './model.js';
import { AYARLAR } from '../../ayarlar.js';

export const AYAR_TANIMI = [
  { ad: 'takip', etiket: 'Fareyi takip', aciklama: 'El fareye ne kadar çabuk yetişir', min: 2, max: 16, adim: 0.5, varsayilan: 8 },
  { ad: 'sallanma', etiket: 'Durunca sallanma', aciklama: 'El durunca ne kadar sallanıp oturur', min: 0, max: 1, adim: 0.05, varsayilan: 0.4 },
  { ad: 'geride', etiket: 'Bilek geride kalma', aciklama: 'Hızlı giderken bilek ne kadar geriden gelir', min: 0, max: 2.5, adim: 0.1, varsayilan: 1 },
  { ad: 'yatma', etiket: 'Yana yatma', aciklama: 'Giderken ve dururken el ne kadar yatar', min: 0, max: 2.5, adim: 0.1, varsayilan: 1 },
  { ad: 'parmakGecikme', etiket: 'Parmak gecikmesi', aciklama: 'Parmaklar elin arkasından ne kadar geç gelir', min: 0.3, max: 3, adim: 0.1, varsayilan: 1 },
  { ad: 'parmakSallanma', etiket: 'Parmak sallanma', aciklama: 'El oynarken parmaklar ne kadar sallanır', min: 0, max: 3, adim: 0.1, varsayilan: 1 },
  { ad: 'kavrama', etiket: 'Kavrama hızı', aciklama: 'Parça tutarken ve bırakırken parmaklar ne kadar çabuk kapanır', min: 0.3, max: 3, adim: 0.1, varsayilan: 1 },
  { ad: 'savrulma', etiket: 'Vurulunca savrulma', aciklama: 'Vurulan el ne kadar savrulur', min: 0, max: 3, adim: 0.1, varsayilan: 1 },
];
export function varsayilanAyar() {
  return Object.fromEntries(AYAR_TANIMI.map((t) => [t.ad, t.varsayilan]));
}
// ayarlar bu tarayıcıda saklanır
export const AYAR_ANAHTARI = 'cy:canli-el';
export function kayitliAyar() {
  try {
    return ayarDuzelt(JSON.parse(localStorage.getItem(AYAR_ANAHTARI) || '{}'));
  } catch {
    return ayarDuzelt({});
  }
}
export function ayarKaydet(a) {
  try {
    localStorage.setItem(AYAR_ANAHTARI, JSON.stringify(ayarDuzelt(a)));
  } catch {
    /* kapalı */
  }
}

export function ayarDuzelt(a) {
  const o = varsayilanAyar();
  for (const t of AYAR_TANIMI) {
    const v = Number(a && a[t.ad]);
    if (Number.isFinite(v)) o[t.ad] = Math.min(t.max, Math.max(t.min, v));
  }
  return o;
}

// ikinci derece sistem (tek sayı)
export class Yay {
  constructor(y = 0) {
    this.y = y;
    this.v = 0;
    this.xp = y;
  }
  // dt saniye; f Hz; z sönüm (1 = sallanmadan oturur); r tepki (0 = yavaş başlar, 1 = hemen)
  adim(dt, x, f, z, r = 0) {
    const w = 2 * Math.PI * f;
    const k1 = z / (Math.PI * f);
    const k2 = 1 / (w * w);
    const k3 = (r * z) / w;
    const xv = (x - this.xp) / dt;
    this.xp = x;
    const k2s = Math.max(k2, (dt * dt) / 2 + (dt * k1) / 2, dt * k1);
    this.y += dt * this.v;
    this.v += (dt * (x + k3 * xv - this.y - k1 * this.v)) / k2s;
    return this.y;
  }
  kur(y) {
    this.y = y;
    this.xp = y;
    this.v = 0;
  }
}

const sinir = (v, a) => Math.max(-a, Math.min(a, v));
// açı farkını -pi..pi aralığına getir
const aciFark = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// parmaklar: başparmak, işaret, orta, yüzük, serçe. Kavramada işaret önce kapanır, serçe en son.
const GECIKME = [18, 0, 22, 40, 58];
const FREKANS_KAT = [1, 1, 0.94, 0.88, 0.8];

export class CanliElHareketi {
  constructor() {
    this.ilk = true;
    this.x = new Yay();
    this.y = new Yay();
    this.yaw = new Yay();
    this.roll = new Yay();
    this.pitch = new Yay();
    this.lift = new Yay();
    this.itX = new Yay(); // vurulunca elin fareden kayması (px), 0'a döner
    this.itY = new Yay();
    this.parmak = {}; // parmak -> { acilar: [Yay], yay: Yay }
    for (const p of PARMAK_ADLARI) {
      const n = POZ.acik[p].length;
      this.parmak[p] = { acilar: Array.from({ length: n }, (_, i) => new Yay(POZ.acik[p][i])), yay: new Yay(POZ.acik.yay[p] || 0), hedef: POZ.acik, gecis: 0 };
    }
    this.poz = 'acik';
    this.pozZamani = 0;
    this.zaman = 0;
    this.vx = 0; // ucun hızı (u/sn), yumuşatılmış
    this.vy = 0;
    this.ax = 0; // ivme (u/sn²)
    this.ay = 0;
    this.irkilme = 0; // vurulunca kısa süre parmaklar açılır (ms kalan)
    this.ayar = varsayilanAyar();
  }

  // dış itme: el (dx, dy) px yönünde savrulur
  vur(dx, dy, u) {
    const s = this.ayar.savrulma;
    // savrulma ayrı, yumuşak bir yayda: el fareden kopup uzağa gider, sonra geri gelir
    this.itX.v += dx * 42 * s;
    this.itY.v += dy * 42 * s;
    // yana yatma ve bileğin dönmesi: itmenin ele göre yanına bağlı
    const L = Math.hypot(dx, dy) / u || 0;
    this.roll.v += sinir(L * 9 * s, 14) * (Math.random() < 0.5 ? -1 : 1);
    this.lift.v += L * 3.5 * s;
    this.irkilme = 260;
  }
  dondur(aci) {
    this.yaw.v += aci * 26 * this.ayar.savrulma;
  }

  // dtMs: geçen süre; g: { x, y (uç hedefi, px), ileri (bilekten uca açı), poz, u, tutuyor }
  adim(dtMs, g) {
    dtMs = Math.min(Math.max(dtMs, 0), 100);
    const A = this.ayar;
    const u = g.u;
    if (this.ilk) {
      this.ilk = false;
      this.x.kur(g.x);
      this.y.kur(g.y);
      this.yaw.kur(g.ileri);
      this.lift.kur((YUKSEKLIK[g.poz] ?? 0.12) * u);
    }
    if (g.poz !== this.poz) {
      this.poz = g.poz;
      this.pozZamani = this.zaman;
    }
    // 8 ms'lik alt adımlar (yaylar kararlı kalsın)
    let kalan = dtMs;
    while (kalan > 0) {
      const d = Math.min(8, kalan);
      kalan -= d;
      this.altAdim(d, g, u, A);
    }
  }

  altAdim(dtMs, g, u, A) {
    const dt = dtMs / 1000;
    this.zaman += dtMs;
    this.irkilme = Math.max(0, this.irkilme - dtMs);
    // uç: fareyi yayla izler (tutarken daha sıkı: parça elden kopmuş görünmesin)
    const f = A.takip * (g.tutuyor ? 1.6 : 1);
    const z = 1 - 0.85 * A.sallanma;
    const ox = this.x.y + this.itX.y;
    const oy = this.y.y + this.itY.y;
    this.x.adim(dt, g.x, f, z, 0.3);
    this.y.adim(dt, g.y, f, z, 0.3);
    const vx = (this.x.y + this.itX.y - ox) / dt / u;
    const vy = (this.y.y + this.itY.y - oy) / dt / u;
    this.itX.adim(dt, 0, 2.6, 0.45, 0);
    this.itY.adim(dt, 0, 2.6, 0.45, 0);
    const kh = 1 - Math.exp(-dtMs / 45);
    const yvx = this.vx + (vx - this.vx) * kh;
    const yvy = this.vy + (vy - this.vy) * kh;
    const ka = 1 - Math.exp(-dtMs / 60);
    this.ax += ((yvx - this.vx) / dt - this.ax) * ka;
    this.ay += ((yvy - this.vy) / dt - this.ay) * ka;
    this.vx = yvx;
    this.vy = yvy;

    // elin kendi eksenleri: ileri (bilekten uca), yan
    const fx = Math.cos(this.yaw.y);
    const fy = Math.sin(this.yaw.y);
    const vIleri = this.vx * fx + this.vy * fy;
    const vYan = -this.vx * fy + this.vy * fx;
    const aIleri = this.ax * fx + this.ay * fy;
    const aYan = -this.ax * fy + this.ay * fx;

    // bilek geride kalır: yana giderken el o yana döner (bilek arkada sürüklenir)
    const hedefYaw = this.yaw.y + aciFark(g.ileri - this.yaw.y) + sinir(vYan * 0.022 * A.geride, 0.42);
    this.yaw.adim(dt, hedefYaw, Math.max(1.2, A.takip * 0.42), 0.32 + 0.6 * z, 0);
    // yana yatma: yana ivmede ve yana hızda el yan yatar; öne ivmede parmak uçları kalkar, dururken iner
    let hedefRoll = sinir((-aYan * 0.008 - vYan * 0.014) * A.yatma, 0.45);
    // avuçla süpürürken el yan yatar, avucun kenarı masaya değer
    if (g.poz === 'supuren') hedefRoll += 1.05;
    // avuç açma: bilek döner, avuç yukarı bakar
    if (g.poz === 'avuc' || g.poz === 'tutusAcan') hedefRoll += Math.PI;
    const hedefPitch = sinir((aIleri * 0.006 + vIleri * 0.015) * A.yatma, 0.32);
    this.roll.adim(dt, hedefRoll, 3.2, 0.35 + 0.5 * z, 0);
    this.pitch.adim(dt, hedefPitch, 3.6, 0.35 + 0.5 * z, 0);
    // yükseklik: poza göre, hızlı giderken biraz kalkar
    let hedefLift = (YUKSEKLIK[g.poz] ?? 0.12) * u + Math.min(0.18, Math.hypot(this.vx, this.vy) * 0.02) * u;
    if (g.poz === 'uyuyan') hedefLift += 0.015 * u * Math.sin((this.zaman / 3200) * Math.PI * 2);
    this.lift.adim(dt, hedefLift, 3.5, 0.7, 0);

    // parmaklar
    const pozAdi = this.irkilme > 0 ? 'yayik' : OYUN_POZU[g.poz] || 'acik';
    let hedefPoz = POZ[pozAdi] || POZ.acik;
    const pg = A.parmakGecikme;
    const ps = A.parmakSallanma;
    // parmak tıkırdatma: sırayla serçe, yüzük, orta, işaret masaya iner
    let tikP = -1;
    this.tik = null;
    if (g.poz === 'tikirdatan') {
      const dongu = (this.zaman - this.pozZamani) % AYARLAR.el.bosta.tikDongu;
      const d = dongu / 130;
      if (d < 4) {
        tikP = Math.floor(d);
        // inen parmak ve inişin neresinde (0 başı, 1 sonu): üstte kısa çizgiler için
        this.tik = { parmak: ['pinky', 'ring', 'middle', 'index'][tikP], k: d - tikP };
      }
    }
    // gösteren el: işaret parmağı 0,8 sn'de bir gösterdiği yere iki kez kısa vurur
    if (pozAdi === 'gosteren') {
      const f = (this.zaman - this.pozZamani) % 800;
      if (f > 250 && (f < 360 || (f > 470 && f < 580))) hedefPoz = POZ.gosterenVur;
    }
    for (let i = 0; i < PARMAK_ADLARI.length; i++) {
      const p = PARMAK_ADLARI[i];
      const P = this.parmak[p];
      let h = hedefPoz;
      if (tikP >= 0) h = POZ.tik[tikP];
      // her parmak yeni hedefe kendi gecikmesiyle geçer
      if (h !== P.yeniHedef) {
        P.yeniHedef = h;
        P.gecis = this.zaman + GECIKME[i] * pg;
      }
      if (this.zaman >= P.gecis) P.hedef = P.yeniHedef;
      const ff = (9 * A.kavrama * FREKANS_KAT[i]) / pg;
      // ikincil hareket: el öne ivmelenince parmaklar geriye açılır, yana ivmede yelpaze gibi yana kayar
      const ac = sinir(aIleri * 0.0035 * ps, 0.28);
      const yan = sinir(-aYan * 0.004 * ps, 0.22) * (0.5 + 0.18 * i);
      const hedefA = P.hedef[p];
      for (let k = 0; k < P.acilar.length; k++) {
        const ek = k === 0 ? 0 : ac * (k === 1 ? 1 : 0.66);
        P.acilar[k].adim(dt, hedefA[k] + ek, ff, 0.62, 0);
      }
      P.yay.adim(dt, (P.hedef.yay[p] || 0) + (p === 'thumb' ? yan * 0.4 : yan), ff * 0.9, 0.5, 0);
    }
  }

  // modele verilecek parmak pozu
  parmakPozu() {
    const o = { yay: {} };
    for (const p of PARMAK_ADLARI) {
      const P = this.parmak[p];
      // eklemler aşırı bükülmesin (deri bozulmasın)
      o[p] = P.acilar.map((y) => Math.max(-1.3, Math.min(0.15, y.y)));
      o.yay[p] = Math.max(-0.35, Math.min(0.35, P.yay.y));
    }
    // işaret ile orta parmak arasındaki fark en çok gösterme pozundaki kadar olur: yaylar sert harekette
    // hedefi aşınca (biri açılırken öbürü kıvrılırken) aradaki deri daha çok gerilmesin
    const GOS = POZ.gosteren;
    for (let k = 1; k <= 3; k++) {
      const sinirF = Math.abs(GOS.index[k] - GOS.middle[k]) + 0.04;
      const f = o.index[k] - o.middle[k];
      const fazla = Math.abs(f) - sinirF;
      if (fazla > 0) {
        const d = (Math.sign(f) * fazla) / 2;
        o.index[k] -= d;
        o.middle[k] += d;
      }
    }
    // serçe en çok gösterme pozundaki kadar kıvrılır (daha derinde avuç altındaki deri gerilir)
    o.pinky = o.pinky.map((v) => Math.max(-1.2, v));
    // yüzük ve serçe komşusuna doğru az yaklaşabilir
    o.yay.ring = Math.min(o.yay.ring, 0.14);
    o.yay.pinky = Math.min(o.yay.pinky, 0.1);
    // orta, yüzük ve serçe parmak aynı kirişe bağlıdır: biri bükülünce komşusu da biraz gelir.
    // Komşu iki parmak arasındaki fark sınırlanır, yoksa aralarındaki deri gerilip bozulur.
    for (const [a, b] of [['middle', 'ring'], ['ring', 'pinky']]) {
      for (let k = 1; k <= 3; k++) {
        const f = o[b][k] - o[a][k];
        const fazla = Math.abs(f) - (k === 1 ? 0.35 : 0.5);
        if (fazla > 0) {
          const d = (Math.sign(f) * fazla) / 2;
          o[a][k] += d;
          o[b][k] -= d;
        }
      }
      const fy = o.yay[b] - o.yay[a];
      const fazlaY = Math.abs(fy) - 0.22;
      if (fazlaY > 0) {
        o.yay[a] += (Math.sign(fy) * fazlaY) / 2;
        o.yay[b] -= (Math.sign(fy) * fazlaY) / 2;
      }
    }
    return o;
  }

  hal() {
    return { x: this.x.y + this.itX.y, y: this.y.y + this.itY.y, yaw: this.yaw.y, roll: this.roll.y, pitch: this.pitch.y, lift: this.lift.y };
  }
}
