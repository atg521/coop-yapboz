// Görseli hazırlama: büyükse küçült (oran korunur), saydamlık varsa PNG, yoksa JPEG.
// Tuval oluşturma ve kodlama dışarıdan verilir (tarayıcı / Node).

import { AYARLAR } from '../ayarlar.js';

export function hedefBoyut(w, h, enBuyuk = AYARLAR.yapboz.enBuyukKenar) {
  const s = Math.min(1, enBuyuk / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)), olcek: s };
}

export function saydamVarMi(veri) {
  // her 7. pikselin alfa değerine bak
  const d = veri.data;
  for (let i = 3; i < d.length; i += 4 * 7) if (d[i] < 250) return true;
  return false;
}

// kaynak: drawImage ile çizilebilen bir şey (ImageBitmap, Image, canvas)
// kodla(canvas, mime, kalite) -> Promise<Uint8Array>
export async function gorselHazirla(kaynak, w, h, { canvasOlustur, kodla, enBuyuk }) {
  const hb = hedefBoyut(w, h, enBuyuk);
  const c = canvasOlustur(hb.w, hb.h);
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = true;
  if ('imageSmoothingQuality' in x) x.imageSmoothingQuality = 'high';
  x.drawImage(kaynak, 0, 0, hb.w, hb.h);
  const saydam = saydamVarMi(x.getImageData(0, 0, hb.w, hb.h));
  const mime = saydam ? 'image/png' : 'image/jpeg';
  const baytlar = await kodla(c, mime, 0.9);
  return { baytlar, mime, gen: hb.w, yuk: hb.h, tuval: c, saydam };
}
