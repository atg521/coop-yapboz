// Balon: havadaki yeri ve yüksekliği. Host ve iki ekran aynı formülü kullanır: son olaydaki durumdan
// (x, y, h, vx, vy, vh) bu yana geçen süreyle hesaplanır, ara olay gerekmez.
// h: masadan yükseklik (0 masa, 1 yaklaşık el boyunun üstü). Balon hafif: düşüş hızı çabuk sabitlenir
// (dusus), vurunca yukarı fırlar, hava yavaşlatır (tau). Yatayda da yavaşlar (tauX). Masanın dışına çıkmaz.
import { AYARLAR } from '../ayarlar.js';

const B = AYARLAR.balon;

// b: { x, y, h, vx, vy, vh } (dünya birimi, saniyede);  t: saniye;  sinir: { x, y, w, h } (masa)
export function balonAn(b, t, sinir) {
  const vt = -B.dusus;
  const e = Math.exp(-t / B.tau);
  const h = b.h + vt * t + (b.vh - vt) * B.tau * (1 - e);
  const vh = vt + (b.vh - vt) * e;
  const ex = 1 - Math.exp(-t / B.tauX);
  let x = b.x + b.vx * B.tauX * ex;
  let y = b.y + b.vy * B.tauX * ex;
  if (sinir) {
    x = Math.max(sinir.x, Math.min(sinir.x + sinir.w, x));
    y = Math.max(sinir.y, Math.min(sinir.y + sinir.h, y));
  }
  return { x, y, h, vh };
}

// balonun masaya değeceği an (saniye; değmezse Infinity)
export function inisSuresi(b) {
  if (b.h <= 0) return 0;
  // h önce artabilir (yukarı vurulduysa), sonra hep azalır: tepe noktasından sonra ikiye bölerek bulunur
  let a = 0;
  let z = 1;
  while (balonAn(b, z).h > 0) {
    a = z;
    z *= 2;
    if (z > 600) return Infinity;
  }
  for (let i = 0; i < 40; i++) {
    const m = (a + z) / 2;
    if (balonAn(b, m).h > 0) a = m;
    else z = m;
  }
  return z;
}

// balonun gidebileceği yer: masa, kenardan biraz içeride
export function balonSiniri(yb) {
  const m = yb.masa;
  const p = 0.6 * yb.s;
  return { x: m.x + p, y: m.y + p, w: m.w - 2 * p, h: m.h - 2 * p };
}

// ekranda balonun çizildiği yer: yükseldikçe yukarıda (eğik bakış), dünya birimi
export function balonGorunen(p, s) {
  return { x: p.x, y: p.y - Math.max(0, p.h) * B.kaldir * s };
}
