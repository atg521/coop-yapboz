// Parça kesimi. Aynı (tohum, sütun, satır, en, boy) her iki tarafta birebir aynı yolları verir.
// Sadece toplama, çarpma, bölme ve karekök kullanılır (trigonometri yok), sonuç her motorda aynı.
// Kesim yalnız çizimi belirler; oyun durumu (birleşme, oturma) parça ızgarasına göre hesaplanır.

import { rastgeleUret } from './rastgele.js';

// En-boy oranına en uygun sütun x satır. Parçalar kareye yakın olsun diye toplam sayı
// istenenden en çok %10 sapabilir (örn. 16:9 görselde 100 yerine 13x8 = 104).
export function parcaDuzeni(gen, yuk, adet) {
  let enIyi = null;
  const sapma = Math.floor(adet * 0.1);
  for (let sutun = 1; sutun <= adet + sapma; sutun++) {
    for (let satir = 1; satir <= adet + sapma; satir++) {
      const n = sutun * satir;
      if (Math.abs(n - adet) > sapma) continue;
      const oran = (gen / sutun) / (yuk / satir);
      const puan = Math.abs(Math.log(oran)) + (2 * Math.abs(n - adet)) / adet;
      if (!enIyi || puan < enIyi.puan - 1e-12) enIyi = { sutun, satir, puan, oran };
    }
  }
  return { sutun: enIyi.sutun, satir: enIyi.satir, adet: enIyi.sutun * enIyi.satir, parcaOrani: enIyi.oran };
}

// Düzensiz kesim: diş yeri, boyu, boyun genişliği ve eğimi parçadan parçaya değişir;
// köşeler hafifçe kayar, kenarın omuzları hafif dalgalı. Parçalar biçiminden ayırt edilebilsin diye.
function kenarParametresi(rnd) {
  return {
    d: rnd() < 0.5 ? -1 : 1,
    merkez: 0.36 + rnd() * 0.28,
    boyun: 0.075 + rnd() * 0.035,
    kafa: 0.14 + rnd() * 0.07,
    yukseklik: 0.2 + rnd() * 0.1,
    egim: (rnd() - 0.5) * 0.12,
    omuz1: (rnd() - 0.5) * 0.08,
    omuz2: (rnd() - 0.5) * 0.08,
  };
}

const KOSE_KAYMASI = 0.09; // iç köşelerin en çok kayması, parça kısa kenarına oranla

// Kenar şekli, kenar boyunca t (mutlak uzunluk) ve dik n (mutlak, dışa doğru) noktaları.
// 4 kübik Bezier: omuz -> boyun -> tepe -> boyun -> omuz.
function kenarNoktalari(L, s, p) {
  const cx = p.merkez * L;
  const boyun = p.boyun * s;
  const kafa = p.kafa * s;
  const h = p.yukseklik * s;
  const e = p.egim * s;
  const a = cx - boyun;
  const b = cx + boyun;
  const o1 = (p.omuz1 || 0) * s;
  const o2 = (p.omuz2 || 0) * s;
  return [
    [a * 0.5, o1, a + 0.03 * s, -0.02 * s + o1 * 0.5, a, 0.03 * s],
    [a - 0.07 * s, 0.1 * s, cx - kafa + e, h, cx + e, h],
    [cx + kafa + e, h, b + 0.07 * s, 0.1 * s, b, 0.03 * s],
    [b - 0.03 * s, -0.02 * s + o2 * 0.5, b + (L - b) * 0.5, o2, L, 0],
  ];
}

function kenarDunyaya(S, u, v, noktalar) {
  // u: kenar yönü birim vektör, v: normal (d ile çarpılmış)
  return noktalar.map((q) => {
    const c = ['C'];
    for (let i = 0; i < 6; i += 2) {
      const t = q[i];
      const n = q[i + 1];
      c.push(S[0] + u[0] * t + v[0] * n, S[1] + u[1] * t + v[1] * n);
    }
    return c;
  });
}

function tersCevir(baslangic, komutlar) {
  // komutlar: ['C', x1,y1,x2,y2,x,y] listesi, baslangic noktasından başlıyor.
  const sonuc = [];
  for (let i = komutlar.length - 1; i >= 0; i--) {
    const k = komutlar[i];
    const onceki = i > 0 ? [komutlar[i - 1][5], komutlar[i - 1][6]] : baslangic;
    sonuc.push(['C', k[3], k[4], k[1], k[2], onceki[0], onceki[1]]);
  }
  return sonuc;
}

export function kesimOlustur({ tohum, sutun, satir, gen, yuk, sahte = null }) {
  const rnd = rastgeleUret(tohum);
  const pw = gen / sutun;
  const ph = yuk / satir;
  const s = Math.min(pw, ph);

  // yatay[r][c]: r. satır ile r+1. satır arasındaki kenar, c. sütunda
  const yatay = [];
  for (let r = 0; r < satir - 1; r++) {
    const satirK = [];
    for (let c = 0; c < sutun; c++) satirK.push(kenarParametresi(rnd));
    yatay.push(satirK);
  }
  // dikey[r][c]: c. sütun ile c+1. sütun arasındaki kenar, r. satırda
  const dikey = [];
  for (let r = 0; r < satir; r++) {
    const satirK = [];
    for (let c = 0; c < sutun - 1; c++) satirK.push(kenarParametresi(rnd));
    dikey.push(satirK);
  }

  // köşe noktaları: dış kenardakiler kenar boyunca, içtekiler her yöne biraz kayar
  const kose = [];
  for (let r = 0; r <= satir; r++) {
    const sira = [];
    for (let c = 0; c <= sutun; c++) {
      let x = c * pw;
      let y = r * ph;
      const kx = (rnd() - 0.5) * 2 * KOSE_KAYMASI * s;
      const ky = (rnd() - 0.5) * 2 * KOSE_KAYMASI * s;
      if (c > 0 && c < sutun) x += kx;
      if (r > 0 && r < satir) y += ky;
      sira.push([x, y]);
    }
    kose.push(sira);
  }
  const kenar = (S, E, p) => {
    const dx = E[0] - S[0];
    const dy = E[1] - S[1];
    const L = Math.sqrt(dx * dx + dy * dy);
    const u = [dx / L, dy / L];
    return kenarDunyaya(S, u, [-u[1] * p.d, u[0] * p.d], kenarNoktalari(L, s, p));
  };
  const yatayKomut = (r, c) => {
    const S = kose[r + 1][c];
    const E = kose[r + 1][c + 1];
    return { S, E, k: kenar(S, E, yatay[r][c]) };
  };
  const dikeyKomut = (r, c) => {
    const S = kose[r][c + 1];
    const E = kose[r + 1][c + 1];
    return { S, E, k: kenar(S, E, dikey[r][c]) };
  };

  const parcalar = [];
  for (let r = 0; r < satir; r++) {
    for (let c = 0; c < sutun; c++) {
      const id = r * sutun + c;
      const x0 = c * pw;
      const y0 = r * ph;
      const [ax, ay] = kose[r][c];
      const [bx, by] = kose[r][c + 1];
      const [cx2, cy2] = kose[r + 1][c + 1];
      const [dx2, dy2] = kose[r + 1][c];
      const yol = [['M', ax, ay]];
      // üst: soldan sağa
      if (r === 0) yol.push(['L', bx, by]);
      else yol.push(...yatayKomut(r - 1, c).k);
      // sağ: yukarıdan aşağı
      if (c === sutun - 1) yol.push(['L', cx2, cy2]);
      else yol.push(...dikeyKomut(r, c).k);
      // alt: sağdan sola
      if (r === satir - 1) yol.push(['L', dx2, dy2]);
      else {
        const e = yatayKomut(r, c);
        yol.push(...tersCevir(e.S, e.k));
      }
      // sol: aşağıdan yukarı
      if (c === 0) yol.push(['L', ax, ay]);
      else {
        const e = dikeyKomut(r, c - 1);
        yol.push(...tersCevir(e.S, e.k));
      }
      yol.push(['Z']);
      const pay = (0.36 + KOSE_KAYMASI) * s;
      parcalar.push({
        id,
        sutun: c,
        satir: r,
        x: x0, // doğru yerindeki sol üst köşe
        y: y0,
        kutu: { x: x0 - pay, y: y0 - pay, w: pw + 2 * pay, h: ph + 2 * pay },
        yol,
      });
    }
  }
  // sahte parçalar: biçim gerçek bir parçanın (k) kopyası, tahtanın altındaki hücresine taşınmış; resmi
  // aynalanmış resmin (u, v) çevresi (parca-resim.js)
  for (const sp of sahte || []) {
    const kaynak = parcalar[sp.k];
    const c = sp.p % sutun;
    const r = Math.floor(sp.p / sutun);
    const dx = c * pw - kaynak.x;
    const dy = r * ph - kaynak.y;
    const yol = kaynak.yol.map((k) => (k.length === 1 ? k : [k[0], ...k.slice(1).map((v, i) => v + (i % 2 ? dy : dx))]));
    parcalar.push({ id: sp.p, sutun: c, satir: r, x: c * pw, y: r * ph, kutu: { x: kaynak.kutu.x + dx, y: kaynak.kutu.y + dy, w: kaynak.kutu.w, h: kaynak.kutu.h }, yol, sahte: { u: sp.u, v: sp.v } });
  }
  return { tohum, sutun, satir, gen, yuk, pw, ph, s, parcalar, yatay, dikey };
}

// Komşular: id -> [komşu id]
export function komsular(sutun, satir, id) {
  // tahtanın dışındaki (sahte) parçanın komşusu yok
  if (id >= sutun * satir) return [];
  const c = id % sutun;
  const r = (id - c) / sutun;
  const k = [];
  if (r > 0) k.push(id - sutun);
  if (c < sutun - 1) k.push(id + 1);
  if (r < satir - 1) k.push(id + sutun);
  if (c > 0) k.push(id - 1);
  return k;
}
