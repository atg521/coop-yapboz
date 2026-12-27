// Canlı elin model uzayından ekrana dönüşümü. Saf hesap: tarayıcıda ve testlerde aynı.
// Sonuç uM: model noktası -> ucun (tutma noktasının) çevresinde ekran px (x sağa, y aşağı, h yukarı;
// h = 0 masa). Parmak ucu imlecin olduğu yerde kalır, el onun çevresinde döner ve yatar.

import { carp, eksenAci, oteleme, pozla, deriUygula, POZ } from './model.js';

// model -> ekran ekseni (x = Z, y = Y, h = X), s ölçeğiyle
function eksenDegis(s) {
  return [0, 0, s, 0, 0, s, 0, 0, s, 0, 0, 0, 0, 0, 0, 1];
}
const konumu = (m) => [m[12], m[13], m[14]];

// tutma noktası: işaret parmağının ucu, biraz başparmağa doğru (eski el resimleriyle aynı)
export function tutmaNoktasi(model, dunya) {
  const ad = (n) => model.adlar.indexOf(n);
  const i = konumu(dunya[ad('index-finger-tip')]);
  const b = konumu(dunya[ad('thumb-tip')]);
  return [i[0] * 0.75 + b[0] * 0.25, i[1] * 0.75 + b[1] * 0.25, i[2] * 0.75 + b[2] * 0.25];
}

// model başına bir kez: elin boyu (bilekten orta parmak ucuna, açık poz) ve ileri yönü
export function modelOlculeri(model) {
  if (model.olcu) return model.olcu;
  const { dunya } = pozla(model, POZ.acik);
  const ad = (n) => model.adlar.indexOf(n);
  const b = konumu(dunya[model.bilek]);
  const o = konumu(dunya[ad('middle-finger-tip')]);
  const t = tutmaNoktasi(model, dunya);
  // ekranda (x = Z, y = Y)
  const boy = Math.hypot(o[2] - b[2], o[1] - b[1]);
  const eksen = Math.atan2(t[1] - b[1], t[2] - b[2]);
  model.olcu = { boy, eksen };
  return model.olcu;
}

// hal: CanliElHareketi.hal(); poz: parmak pozu; u: el boyu px
export function elDonusumu(model, hal, poz, u) {
  const { boy, eksen } = modelOlculeri(model);
  const s = u / boy;
  const { dunya, eklemMat } = pozla(model, poz);
  const t = tutmaNoktasi(model, dunya);
  const tt = [t[2] * s, t[1] * s, t[0] * s];
  // dönüşüm zinciri (sağdan sola): eksen değiş, ucu başlangıca al, ileri yönü +x yap, eğil (pitch, yan
  // eksen), yan yat (roll, ileri eksen), ileri yöne dön (yaw, düşey eksen)
  let m = eksenDegis(s);
  // ayna: sol el (model Z ekseni, yani yan, ters çevrilir)
  if (hal.ayna) m = carp(m, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1]);
  m = carp(oteleme(-tt[0], -tt[1], -tt[2]), m);
  m = carp(eksenAci([0, 0, 1], -eksen), m);
  m = carp(eksenAci([0, 1, 0], hal.pitch), m);
  m = carp(eksenAci([1, 0, 0], hal.roll), m);
  m = carp(eksenAci([0, 0, 1], hal.yaw), m);
  // yükseklik: elin en alt noktası masaya değsin, üstüne elin yüksekliği; hiçbir yer masanın altına inmesin
  const P = deriUygula(model, eklemMat);
  let enAz = Infinity;
  for (let i = 0; i < P.length; i += 3) {
    const h = m[2] * P[i] + m[6] * P[i + 1] + m[10] * P[i + 2] + m[14];
    if (h < enAz) enAz = h;
  }
  m = carp(oteleme(0, 0, -enAz + Math.max(0, hal.lift)), m);
  // bir eklemin ekrandaki yeri (uca göre px) ve masadan yüksekliği
  const nokta = (ad) => {
    const j = dunya[model.adlar.indexOf(ad)];
    return [m[0] * j[12] + m[4] * j[13] + m[8] * j[14] + m[12], m[1] * j[12] + m[5] * j[13] + m[9] * j[14] + m[13], m[2] * j[12] + m[6] * j[13] + m[10] * j[14] + m[14]];
  };
  return { uM: m, eklemMat, s, enAltYuk: Math.max(0, hal.lift), nokta, ayna: !!hal.ayna };
}
