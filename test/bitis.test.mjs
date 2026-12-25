// Bitiş anı: bakış bitmiş resme döner ve onu çerçeveler; sayfa bitmiş oyuna açıldıysa bakış oynamaz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AYARLAR } from '../js/ayarlar.js';
import { OyunEkrani } from '../js/arayuz/oyun-ekrani.js';

test('bitince bakış resmin ortasına döner ve resmi çerçeveler; birkaç saniye sonra oyuncuya bırakır', () => {
  const B = AYARLAR.bitis;
  const yb = { gen: 800, yuk: 600, masa: { x: -1200, y: -900, w: 3200, h: 2400 } };
  const d = { asama: 'bitti', yapboz: yb };
  const ben = { w: 1200, h: 760, alanGen: 900, gorus: { zoom: 1, cx: 400, cy: 300 }, bittiAn: performance.now() - B.bekle - 10 };
  const once = { ...ben.gorus };
  const bas = performance.now();
  // gerçek saatle birkaç kare
  while (performance.now() - bas < B.kamera * 1.6) {
    OyunEkrani.prototype.bitisKamerasi.call(ben, d);
    const t = performance.now();
    while (performance.now() - t < 16);
  }
  assert.ok(ben.gorus.zoom > once.zoom * 1.5, `yakınlaşmadı: ${ben.gorus.zoom}`);
  assert.ok(Math.abs(ben.gorus.cx - 400) < 1, 'yatayda ortalamadı');
  // dikeyde resim biraz yukarıda (altta yazıya yer): bakışın ortası resmin ortasının biraz altında
  assert.ok(ben.gorus.cy > 300 && ben.gorus.cy < 300 + 0.2 * 600, `dikey: ${ben.gorus.cy}`);
  // süre geçtikten sonra oyuncunun yakınlaştırmasına dokunmaz
  ben.bittiAn = performance.now() - B.bekle - B.kamera * 3;
  ben.gorus.zoom = 1.1;
  OyunEkrani.prototype.bitisKamerasi.call(ben, d);
  assert.equal(ben.gorus.zoom, 1.1);
  // bitmiş oyuna açılan sayfa: bakış oynamaz
  const yeni = { w: 1200, h: 760, gorus: { zoom: 1, cx: 0, cy: 0 } };
  OyunEkrani.prototype.bitisKamerasi.call(yeni, d);
  assert.deepEqual(yeni.gorus, { zoom: 1, cx: 0, cy: 0 });
});
