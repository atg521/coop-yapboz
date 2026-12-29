// Sürpriz: yapboz bitince masadan birkaç balon yükselir; dokunan el patlatır. Balonların yolu olaydaki
// değerlerden hesaplanır (host ve iki ekran aynı yolu bilir): b = { x, y, gecik, yukselme, dx, dy, renk }.
// t: sürprizin başından beri geçen ms. Dönen: { x, y, h } (dünya; h yükseklik, balon.js'teki gibi) ya da null.

import { AYARLAR } from '../ayarlar.js';

export function bitisBalonYeri(b, t) {
  const B = AYARLAR.surpriz.bitisBalon;
  const u = t - b.gecik;
  if (u < 0 || u > B.omur) return null;
  const k = Math.min(1, u / b.yukselme);
  const e = 1 - (1 - k) * (1 - k);
  // yükselirken yavaşça kayar, hafifçe sallanır
  const sn = u / 1000;
  return {
    x: b.x + b.dx * sn + Math.sin(sn * 1.3 + b.x) * B.salinim,
    y: b.y + b.dy * sn,
    h: B.yukseklik * e,
  };
}
