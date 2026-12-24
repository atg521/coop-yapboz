// Ağırlık: büyük grup tek elle geriden ve salınarak gelir, iki elle normal taşınır.
// Yalnız çizim ve bırakma yeri içindir; host durumu (kim tutuyor, nerede oturdu) bundan etkilenmez.
// Yay-sönüm modeli: konum hedefe (el - tutma noktası) yay gibi çekilir. Ayarlar AYARLAR.eller.

import { AYARLAR } from '../ayarlar.js';

const E = AYARLAR.eller;

// 0 (hissedilmez) .. 1 (en ağır)
export function agirlik(parcaSayisi) {
  const w = (parcaSayisi - E.agirlikBaslangic) / (E.agirlikTam - E.agirlikBaslangic);
  return Math.max(0, Math.min(1, w));
}

// frekans (Hz) ve sönüm oranı
export function yayAyari(parcaSayisi, elSayisi) {
  const w = agirlik(parcaSayisi);
  if (elSayisi >= 2) {
    return { f: E.hafifFrekans + (E.ikiElFrekans - E.hafifFrekans) * w, z: 1 + (E.ikiElSonum - 1) * w };
  }
  // tek elle: ağırlaştıkça frekans düşer (geriden gelir), sönüm azalır (salınır)
  // frekans oranla (geometrik) iner: orta boy grupta da ağırlık hissedilir
  const k = Math.pow(w, 0.6);
  return { f: E.hafifFrekans * Math.pow(E.agirFrekans / E.hafifFrekans, k), z: 1 + (E.agirSonum - 1) * k };
}

// Bir adım: durum {x, y, vx, vy} hedef (tx, ty)'ye doğru. dt ms. Kararlı (yarı örtük Euler, küçük adımlar).
export function yayAdimi(s, tx, ty, dt, { f, z }) {
  const w = 2 * Math.PI * f;
  let kalan = Math.min(Math.max(dt, 0), 100) / 1000;
  while (kalan > 0) {
    const h = Math.min(kalan, 1 / 240);
    kalan -= h;
    const ax = w * w * (tx - s.x) - 2 * z * w * s.vx;
    const ay = w * w * (ty - s.y) - 2 * z * w * s.vy;
    s.vx += ax * h;
    s.vy += ay * h;
    s.x += s.vx * h;
    s.y += s.vy * h;
  }
  return s;
}

// Salınırken grubun yatması (radyan): elden grubun ortasına giden vektörle geride kalma arasındaki açı.
// r: elden grup ortasına (dünya), gecikme: çizilen - hedef
export function egim(rx, ry, gx, gy) {
  const r2 = rx * rx + ry * ry;
  if (r2 < 1e-6) return 0;
  const a = (rx * gy - ry * gx) / r2;
  return Math.max(-E.enCokEgim, Math.min(E.enCokEgim, a));
}
