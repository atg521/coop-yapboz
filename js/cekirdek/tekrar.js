// Hızlı tekrar. Oyun sürerken host masanın ve ellerin hâlini ara ara kısa bir kayda geçirir; yapboz bitince
// kayıt iki ekrana gider, her ekran onu yaklaşık 20 sn'de baştan oynatır.
// Kayıt uzun oyunda büyümez: kare sayısı (ya da yaklaşık boyu) sınıra gelince komşu kareler birleşir ve
// örnekleme aralığı iki katına çıkar. Kareler zaman tutmaz: hiçbir şeyin kıpırdamadığı anlar (durdurma,
// ara) kayda girmez, tekrarda da yer tutmaz.
//
// Kayıt biçimi (JSON): { s: 1, ara, renk: [yer -> renk], kare: [{ g, r, e }] }
//   g: değişen gruplar [anahtar, x, y, a, oturdu (0/1), parçalar ya da 0 (değişmediyse)]
//   r: masadan kalkan grupların anahtarları;  e: yer sırasıyla eller [x, y, tutuyor (0/1)] ya da 0
//   grubun anahtarı en küçük parça numarasıdır (birleşmelerde grup numarası değişebilir).
import { AYARLAR } from '../ayarlar.js';
import { dondur } from './durum.js';

const T = AYARLAR.tekrar;

export function grupAnahtari(g) {
  let k = Infinity;
  for (const p of g.p) if (p < k) k = p;
  return k;
}

// iki kareyi tek kareye indirir (önce a, sonra b uygulanmış gibi)
function birlestir(a, b) {
  const m = new Map();
  for (const k of a.r) m.set(k, null);
  for (const g of a.g) m.set(g[0], g);
  for (const k of b.r) m.set(k, null);
  for (const g of b.g) {
    const once = m.get(g[0]);
    // b grubun parçalarını değiştirmediyse a'daki parça listesi geçerli kalır
    m.set(g[0], g[5] || !once ? g : [g[0], g[1], g[2], g[3], g[4], once[5]]);
  }
  const g = [];
  const r = [];
  for (const [k, v] of m) {
    if (v) g.push(v);
    else r.push(k);
  }
  return { g, r, e: b.e };
}

function kareBoyu(k) {
  let n = 12 + k.r.length * 4 + k.e.length * 14;
  for (const g of k.g) n += 24 + (g[5] ? g[5].length * 4 : 0);
  return n;
}

export class TekrarKaydi {
  constructor(veri) {
    this.sifirla();
    if (veri && veri.s === 1 && Array.isArray(veri.kare)) this.iceAl(veri);
  }

  sifirla() {
    this.kare = [];
    this.ara = T.ara;
    this.renk = [];
    this.son = new Map(); // anahtar -> [x, y, a, o, parça sayısı]  (kayda son geçen hâl)
    this.sonEl = [];
    this.sonAn = -Infinity;
    this.boy = 0;
    this.surum = 0;
  }

  // kayıttan devam (sayfa yenilendi ya da yarım kalan yapboza dönüldü): son hâl karelerden kurulur
  iceAl(veri) {
    this.kare = veri.kare;
    this.ara = veri.ara || T.ara;
    this.renk = veri.renk || [];
    for (const k of this.kare) {
      for (const a of k.r) this.son.delete(a);
      for (const g of k.g) {
        const once = this.son.get(g[0]);
        this.son.set(g[0], [g[1], g[2], g[3], g[4], g[5] ? g[5].length : once ? once[4] : 1]);
      }
      this.sonEl = k.e;
      this.boy += kareBoyu(k);
    }
  }

  disa() {
    return { s: 1, ara: this.ara, renk: this.renk, kare: this.kare };
  }

  // gruplar: [{ k, p, x, y, a, o }]  eller: yer sırasıyla { x, y, tut } ya da null;  an: host saati (ms)
  // zorla: aralık dolmasa da, hiçbir şey değişmese de kare ekle (başlangıç ve bitiş)
  ornek(gruplar, eller, an, zorla) {
    if (!zorla && an - this.sonAn < this.ara) return false;
    this.sonAn = an;
    const g = [];
    const simdi = new Set();
    for (const gr of gruplar) {
      simdi.add(gr.k);
      const x = Math.round(gr.x);
      const y = Math.round(gr.y);
      const a = gr.a || 0;
      const o = gr.o ? 1 : 0;
      const once = this.son.get(gr.k);
      const yeniParca = !once || once[4] !== gr.p.length;
      if (once && !yeniParca && Math.abs(once[0] - x) < T.esik && Math.abs(once[1] - y) < T.esik && once[2] === a && once[3] === o) continue;
      g.push([gr.k, x, y, a, o, yeniParca ? [...gr.p].sort((p, q) => p - q) : 0]);
      this.son.set(gr.k, [x, y, a, o, gr.p.length]);
    }
    const r = [];
    for (const k of [...this.son.keys()]) {
      if (simdi.has(k)) continue;
      r.push(k);
      this.son.delete(k);
    }
    const e = eller.map((el) => (el ? [Math.round(el.x), Math.round(el.y), el.tut ? 1 : 0] : 0));
    const elDegisti = e.length !== this.sonEl.length || e.some((v, i) => {
      const s = this.sonEl[i];
      if (!v || !s) return v !== s;
      return v[2] !== s[2] || Math.hypot(v[0] - s[0], v[1] - s[1]) >= T.elEsik;
    });
    if (!zorla && !g.length && !r.length && !elDegisti) return false;
    const k = { g, r, e };
    this.kare.push(k);
    this.sonEl = e;
    this.boy += kareBoyu(k);
    while (this.kare.length > T.enCokKare || (this.boy > T.enCokBayt && this.kare.length > 2)) this.seyrelt();
    this.surum++;
    return true;
  }

  // komşu kareleri birleştir: kare sayısı yarıya iner, ilk kare (başlangıç) ve son kare (o anki hâl) kalır
  seyrelt() {
    const yeni = [this.kare[0]];
    for (let i = 1; i < this.kare.length; i += 2) yeni.push(i + 1 < this.kare.length ? birlestir(this.kare[i], this.kare[i + 1]) : this.kare[i]);
    this.kare = yeni;
    this.boy = yeni.reduce((t, k) => t + kareBoyu(k), 0);
    this.ara *= 2;
  }
}

// Kaydı oynatır: f kare sırası (0..n-1, ara değer). durum(f) -> { gruplar: { anahtar: grup }, eller: [{x, y, tut}|null] }
// Parçalar iki kare arasında düz kayar; eller de. İleri giderken kareler sırayla uygulanır, geri gidince baştan.
export class TekrarOynatici {
  constructor(veri) {
    this.kare = (veri && veri.kare) || [];
    this.renk = (veri && veri.renk) || [];
    this.n = this.kare.length;
    this.basaDon();
  }

  basaDon() {
    this.i = -1;
    this.gruplar = new Map();
  }

  uygula(k) {
    for (const a of k.r) this.gruplar.delete(a);
    for (const g of k.g) {
      const once = this.gruplar.get(g[0]);
      this.gruplar.set(g[0], { p: g[5] || (once ? once.p : [g[0]]), x: g[1], y: g[2], a: g[3], o: !!g[4], t: null, t2: null });
    }
  }

  // kaydın kapsadığı yer (dünya birimi): bütün karelerdeki parçalar, eller ve tahta; tekrarda bakış buna sığar
  kutu(yb) {
    let x0 = 0;
    let y0 = 0;
    let x1 = yb.gen;
    let y1 = yb.yuk;
    const ekle = (x, y) => {
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    };
    const parca = new Map();
    for (const k of this.kare) {
      for (const g of k.g) {
        const p = g[5] || parca.get(g[0]) || [g[0]];
        parca.set(g[0], p);
        const a = g[3] || 0;
        for (const pid of p) {
          const c = pid % yb.sutun;
          const r = (pid - c) / yb.sutun;
          const hx = c * yb.pw + yb.pw / 2;
          const hy = r * yb.ph + yb.ph / 2;
          // dünya noktası = dondur(a, doğru yer) + (x, y)
          const [rx, ry] = dondur(a, hx, hy);
          ekle(rx + g[1], ry + g[2]);
        }
      }
      for (const e of k.e) if (e) ekle(e[0], e[1]);
    }
    const pay = yb.s;
    const m = yb.masa;
    const kx0 = Math.max(m.x, x0 - pay);
    const ky0 = Math.max(m.y, y0 - pay);
    return { x: kx0, y: ky0, w: Math.min(m.x + m.w, x1 + pay) - kx0, h: Math.min(m.y + m.h, y1 + pay) - ky0 };
  }

  durum(f) {
    if (!this.n) return { gruplar: {}, eller: [] };
    f = Math.max(0, Math.min(this.n - 1, f));
    const i = Math.floor(f);
    if (i < this.i) this.basaDon();
    while (this.i < i) this.uygula(this.kare[++this.i]);
    const u = f - i;
    const sonraki = i + 1 < this.n ? this.kare[i + 1] : null;
    const ileri = new Map();
    if (sonraki && u > 0) for (const g of sonraki.g) ileri.set(g[0], g);
    const gruplar = {};
    for (const [k, g] of this.gruplar) {
      const s = ileri.get(k);
      // dönen grup ara değerde dönmez: yeni açısı karenin yarısında gelir
      if (s && s[3] === g.a) gruplar[k] = { ...g, x: g.x + (s[1] - g.x) * u, y: g.y + (s[2] - g.y) * u };
      else if (s && u >= 0.5) gruplar[k] = { ...g, x: s[1], y: s[2], a: s[3] };
      else gruplar[k] = g;
    }
    const e0 = this.kare[i].e;
    const e1 = sonraki ? sonraki.e : e0;
    const eller = e0.map((a, j) => {
      const b = e1[j];
      if (!a) return b && u >= 0.5 ? { x: b[0], y: b[1], tut: !!b[2] } : null;
      if (!b) return { x: a[0], y: a[1], tut: !!a[2] };
      return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, tut: !!(u < 0.5 ? a[2] : b[2]) };
    });
    return { gruplar, eller };
  }
}
