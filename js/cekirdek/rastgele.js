// Tohumlu rastgele sayı üreteci. Sadece tamsayı işlemleri ve bölme kullanır,
// bu yüzden her tarayıcıda ve Node'da aynı sonucu verir.

export function rastgeleUret(tohum) {
  let a = tohum >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function yeniTohum() {
  return (Math.random() * 4294967296) >>> 0;
}

// Fisher-Yates, tohumlu.
export function karistir(dizi, rnd) {
  for (let i = dizi.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const g = dizi[i];
    dizi[i] = dizi[j];
    dizi[j] = g;
  }
  return dizi;
}
