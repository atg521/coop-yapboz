// Parça kesimi. Aynı (tohum, sütun, satır, en, boy) her iki tarafta birebir aynı yolları verir.
// Sadece toplama, çarpma, bölme kullanılır (trigonometri yok), sonuç her motorda aynı.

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

function kenarParametresi(rnd) {
  return {
    d: rnd() < 0.5 ? -1 : 1,
    merkez: 0.44 + rnd() * 0.12,
    boyun: 0.085 * (0.9 + rnd() * 0.2),
    kafa: 0.17 * (0.9 + rnd() * 0.2),
    yukseklik: 0.25 * (0.9 + rnd() * 0.18),
    egim: (rnd() - 0.5) * 0.04,
  };
}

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
  return [
    [a * 0.5, 0, a + 0.03 * s, -0.02 * s, a, 0.03 * s],
    [a - 0.07 * s, 0.1 * s, cx - kafa + e, h, cx + e, h],
    [cx + kafa + e, h, b + 0.07 * s, 0.1 * s, b, 0.03 * s],
    [b - 0.03 * s, -0.02 * s, b + (L - b) * 0.5, 0, L, 0],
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

export function kesimOlustur({ tohum, sutun, satir, gen, yuk }) {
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

  const yatayKomut = (r, c) => {
    const p = yatay[r][c];
    const S = [c * pw, (r + 1) * ph];
    return { S, E: [(c + 1) * pw, (r + 1) * ph], k: kenarDunyaya(S, [1, 0], [0, p.d], kenarNoktalari(pw, s, p)) };
  };
  const dikeyKomut = (r, c) => {
    const p = dikey[r][c];
    const S = [(c + 1) * pw, r * ph];
    return { S, E: [(c + 1) * pw, (r + 1) * ph], k: kenarDunyaya(S, [0, 1], [p.d, 0], kenarNoktalari(ph, s, p)) };
  };

  const parcalar = [];
  for (let r = 0; r < satir; r++) {
    for (let c = 0; c < sutun; c++) {
      const id = r * sutun + c;
      const x0 = c * pw;
      const y0 = r * ph;
      const x1 = (c + 1) * pw;
      const y1 = (r + 1) * ph;
      const yol = [['M', x0, y0]];
      // üst: soldan sağa
      if (r === 0) yol.push(['L', x1, y0]);
      else yol.push(...yatayKomut(r - 1, c).k);
      // sağ: yukarıdan aşağı
      if (c === sutun - 1) yol.push(['L', x1, y1]);
      else yol.push(...dikeyKomut(r, c).k);
      // alt: sağdan sola
      if (r === satir - 1) yol.push(['L', x0, y1]);
      else {
        const e = yatayKomut(r, c);
        yol.push(...tersCevir(e.S, e.k));
      }
      // sol: aşağıdan yukarı
      if (c === 0) yol.push(['L', x0, y0]);
      else {
        const e = dikeyKomut(r, c - 1);
        yol.push(...tersCevir(e.S, e.k));
      }
      yol.push(['Z']);
      const pay = 0.3 * s;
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
  return { tohum, sutun, satir, gen, yuk, pw, ph, s, parcalar, yatay, dikey };
}

// Komşular: id -> [komşu id]
export function komsular(sutun, satir, id) {
  const c = id % sutun;
  const r = (id - c) / sutun;
  const k = [];
  if (r > 0) k.push(id - sutun);
  if (c < sutun - 1) k.push(id + 1);
  if (r < satir - 1) k.push(id + sutun);
  if (c > 0) k.push(id - 1);
  return k;
}
