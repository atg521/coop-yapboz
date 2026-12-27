// Canlı el: generic-hand modeli (WebXR Input Profiles, MIT, assets/el/LISANS-generic-hand.md).
// Modeli okur, parmakları eklem eklem büker. Tarayıcıda ve Node testlerinde aynı kod çalışır.
// Model ekseni: X elin sırtına doğru (yukarı, göze), Y bilekten parmağa (eksi), Z yana.
// Ekran ekseni: x = Z, y = Y, yükseklik h = X.

// ---- 4x4 matris (sütun öncelikli) ----
export function birim() {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}
export function carp(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
}
export function trs(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
  const [x, y, z, w] = q;
  const xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
  return [
    (1 - 2 * (yy + zz)) * s[0], 2 * (xy + wz) * s[0], 2 * (xz - wy) * s[0], 0,
    2 * (xy - wz) * s[1], (1 - 2 * (xx + zz)) * s[1], 2 * (yz + wx) * s[1], 0,
    2 * (xz + wy) * s[2], 2 * (yz - wx) * s[2], (1 - 2 * (xx + yy)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}
// katı dönüşümün tersi (dönme + öteleme, ölçek 1)
export function katiTers(m) {
  const r = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1];
  const t = [m[12], m[13], m[14]];
  r[12] = -(r[0] * t[0] + r[4] * t[1] + r[8] * t[2]);
  r[13] = -(r[1] * t[0] + r[5] * t[1] + r[9] * t[2]);
  r[14] = -(r[2] * t[0] + r[6] * t[1] + r[10] * t[2]);
  return r;
}
export function eksenAci(eksen, aci) {
  const [x, y, z] = eksen;
  const s = Math.sin(aci / 2);
  return trs([0, 0, 0], [x * s, y * s, z * s, Math.cos(aci / 2)]);
}
export function oteleme(x, y, z) {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
}
export function noktaDonustur(m, p) {
  return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
}

export const PARMAKLAR = {
  thumb: ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
  index: ['index-finger-metacarpal', 'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip'],
  middle: ['middle-finger-metacarpal', 'middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip'],
  ring: ['ring-finger-metacarpal', 'ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip'],
  pinky: ['pinky-finger-metacarpal', 'pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip'],
};
export const PARMAK_ADLARI = ['thumb', 'index', 'middle', 'ring', 'pinky'];

// GLB (ikili glTF) dosyasını oku: ArrayBuffer -> model
export function glbOku(ab) {
  const dv = new DataView(ab);
  const jl = dv.getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, jl)));
  const binBas = 20 + jl + 8;
  const erisim = (i) => {
    const a = j.accessors[i];
    const bv = j.bufferViews[a.bufferView];
    const ofs = binBas + (bv.byteOffset || 0) + (a.byteOffset || 0);
    const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    const Tip = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[a.componentType];
    const kopya = ab.slice(ofs, ofs + a.count * n * Tip.BYTES_PER_ELEMENT);
    return new Tip(kopya);
  };
  const pr = j.meshes[0].primitives[0];
  const skin = j.skins[0];
  const ibm = erisim(skin.inverseBindMatrices);
  const ibmler = skin.joints.map((_, i) => Array.from(ibm.slice(i * 16, i * 16 + 16)));
  const adlar = skin.joints.map((ni) => j.nodes[ni].name);
  const dinlenme = skin.joints.map((ni) => {
    const n = j.nodes[ni];
    return trs(n.translation, n.rotation, n.scale);
  });
  const model = {
    adlar,
    dinlenme,
    ibmler,
    konum: erisim(pr.attributes.POSITION),
    normal: erisim(pr.attributes.NORMAL),
    eklem: erisim(pr.attributes.JOINTS_0),
    agirlik: erisim(pr.attributes.WEIGHTS_0),
    indis: erisim(pr.indices),
  };
  // her eklemin ebeveyne göre yerel dinlenme dönüşümü (parmak zinciri: bilek -> metakarp -> ...)
  const ad = (n) => adlar.indexOf(n);
  model.bilek = ad('wrist');
  model.zincirler = {};
  for (const [p, z] of Object.entries(PARMAKLAR)) {
    let eb = model.bilek;
    model.zincirler[p] = z.map((n) => {
      const ji = ad(n);
      const yerel = carp(katiTers(dinlenme[eb]), dinlenme[ji]);
      eb = ji;
      return { ji, yerel };
    });
  }
  bilekKapat(model);
  // en alttaki köşe (avuç tarafı, model X): masa bu yükseklikte
  let enAz = Infinity;
  for (let i = 0; i < model.konum.length; i += 3) enAz = Math.min(enAz, model.konum[i]);
  model.altX = enAz;
  return model;
}

// Bilek: modelin derisi bilekte düz kesilmiş (manken eli gibi). Kol ve manşet olmadığı için kesik
// görünmesin: bileğin son birkaç milimetresi yuvarlak kapanır (köşeler eksene doğru elips biçiminde
// toplanır, normalleri de o biçime göre). Yeni parça eklenmez; derinin kendi köşeleri yer değiştirir.
export function bilekKapat(model, boy = 0.017) {
  const { konum, normal } = model;
  const ad = (n) => model.adlar.indexOf(n);
  const W = model.dinlenme[model.bilek].slice(12, 15);
  const K = model.dinlenme[ad('middle-finger-phalanx-proximal')].slice(12, 15);
  let d = [W[0] - K[0], W[1] - K[1], W[2] - K[2]];
  const dl = Math.hypot(...d);
  d = d.map((v) => v / dl);
  const n = konum.length / 3;
  const t = new Float64Array(n);
  let tEn = -Infinity;
  for (let i = 0; i < n; i++) {
    t[i] = (konum[i * 3] - W[0]) * d[0] + (konum[i * 3 + 1] - W[1]) * d[1] + (konum[i * 3 + 2] - W[2]) * d[2];
    tEn = Math.max(tEn, t[i]);
  }
  const t0 = tEn - boy;
  // kapanan kısmın ekseni: o kısımdaki köşelerin ortası
  const c = [0, 0, 0];
  let say = 0;
  for (let i = 0; i < n; i++) {
    if (t[i] <= t0) continue;
    for (let q = 0; q < 3; q++) c[q] += konum[i * 3 + q] - d[q] * t[i];
    say++;
  }
  if (!say) return;
  for (let q = 0; q < 3; q++) c[q] /= say;
  const uzat = boy * 0.35; // uç biraz uzar, yuvarlak dursun
  for (let i = 0; i < n; i++) {
    if (t[i] <= t0) continue;
    const u = Math.min(1, (t[i] - t0) / boy);
    const r = [0, 0, 0];
    for (let q = 0; q < 3; q++) r[q] = konum[i * 3 + q] - c[q] - d[q] * t[i];
    const rl = Math.hypot(...r) || 1e-9;
    const rb = r.map((v) => v / rl);
    const k = Math.sqrt(Math.max(0, 1 - u * u));
    const L = boy + uzat;
    const ty = t0 + u * L;
    for (let q = 0; q < 3; q++) konum[i * 3 + q] = c[q] + rb[q] * rl * k + d[q] * ty;
    if (normal) {
      // elipsoit normali: yanda yarıçapa göre, uçta eksene doğru
      const nn = [0, 0, 0];
      for (let q = 0; q < 3; q++) nn[q] = (rb[q] * k) / rl + (d[q] * u) / L;
      const nl = Math.hypot(...nn) || 1;
      for (let q = 0; q < 3; q++) normal[i * 3 + q] = nn[q] / nl;
    }
  }
}

// poz: { thumb: [a0, a1, a2], index: [a0..a3], ..., yay: { thumb: a, ... } }  radyan, eksi = avuca bükülme.
// Döner: eklem dünya matrisleri (model uzayı) ve deri için eklem matrisleri.
export function pozla(model, poz) {
  const dunya = model.dinlenme.map((m) => m);
  const bilekM = model.dinlenme[model.bilek];
  for (const p of PARMAK_ADLARI) {
    const acilar = poz[p] || [];
    const yay = (poz.yay && poz.yay[p]) || 0;
    let eb = bilekM;
    const z = model.zincirler[p];
    for (let i = 0; i < z.length; i++) {
      let ek = null;
      const a = acilar[i] || 0;
      if (a) ek = eksenAci([1, 0, 0], a);
      if (i === 0 && yay) ek = ek ? carp(ek, eksenAci([0, 0, 1], yay)) : eksenAci([0, 0, 1], yay);
      const yeni = carp(eb, ek ? carp(z[i].yerel, ek) : z[i].yerel);
      dunya[z[i].ji] = yeni;
      eb = yeni;
    }
  }
  const eklemMat = dunya.map((m, i) => carp(m, model.ibmler[i]));
  return { dunya, eklemMat };
}

// CPU'da deri (testler ve kontrol için; oyunda bu iş ekran kartında)
export function deriUygula(model, eklemMat) {
  const { konum, eklem, agirlik } = model;
  const n = konum.length / 3;
  const P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const p = [konum[i * 3], konum[i * 3 + 1], konum[i * 3 + 2]];
    let px = 0, py = 0, pz = 0;
    for (let k = 0; k < 4; k++) {
      const w = agirlik[i * 4 + k];
      if (!w) continue;
      const a = noktaDonustur(eklemMat[eklem[i * 4 + k]], p);
      px += a[0] * w;
      py += a[1] * w;
      pz += a[2] * w;
    }
    P[i * 3] = px;
    P[i * 3 + 1] = py;
    P[i * 3 + 2] = pz;
  }
  return P;
}

// ---- pozlar (araclar/el-bas.mjs ile aynı açılar) ----
const tik = (parmak) => {
  const p = JSON.parse(JSON.stringify(POZ.tikTaban));
  p[parmak] = [0, -0.75, -0.55, -0.3];
  return p;
};
export const POZ = {
  acik: {
    thumb: [-0.05, -0.1, -0.1],
    index: [0, -0.12, -0.12, -0.08],
    middle: [0, -0.15, -0.15, -0.1],
    ring: [0, -0.2, -0.18, -0.12],
    pinky: [0, -0.25, -0.2, -0.15],
    yay: { thumb: 0, index: 0.02, middle: 0, ring: -0.03, pinky: -0.06 },
  },
  uzanan: {
    thumb: [0.05, 0, 0],
    index: [0, 0.02, -0.05, -0.04],
    middle: [0, 0, -0.06, -0.05],
    ring: [0, -0.05, -0.08, -0.06],
    pinky: [0, -0.08, -0.1, -0.08],
    yay: { thumb: 0.05, index: 0.08, middle: 0.02, ring: -0.06, pinky: -0.14 },
  },
  tutan: {
    thumb: [-0.25, -0.35, -0.3],
    index: [0, -0.55, -0.55, -0.3],
    middle: [0, -0.6, -0.65, -0.35],
    ring: [0, -0.7, -0.7, -0.4],
    pinky: [0, -0.75, -0.7, -0.4],
    yay: { thumb: -0.35, index: -0.06, middle: 0, ring: 0.03, pinky: 0.05 },
  },
  yayik: {
    thumb: [0.2, 0.08, 0.05],
    index: [0, 0.1, 0.04, 0.02],
    middle: [0, 0.1, 0.04, 0.02],
    ring: [0, 0.08, 0.04, 0.02],
    pinky: [0, 0.06, 0.04, 0.02],
    yay: { thumb: 0.32, index: 0.16, middle: 0, ring: -0.14, pinky: -0.3 },
  },
  gevsek: {
    thumb: [-0.1, -0.2, -0.16],
    index: [0, -0.26, -0.3, -0.16],
    middle: [0, -0.3, -0.34, -0.18],
    ring: [0, -0.34, -0.36, -0.2],
    pinky: [0, -0.38, -0.36, -0.22],
    yay: { thumb: -0.1, index: 0.02, middle: 0, ring: -0.02, pinky: -0.05 },
  },
  gosteren: {
    thumb: [-0.35, -0.45, -0.35],
    index: [0, 0.06, 0.02, 0.01],
    middle: [0, -1.1, -1.25, -0.6],
    ring: [0, -1.15, -1.25, -0.6],
    pinky: [0, -1.15, -1.2, -0.55],
    yay: { thumb: -0.45, index: 0, middle: 0.02, ring: 0.04, pinky: 0.06 },
  },
  tikTaban: {
    thumb: [-0.05, -0.12, -0.12],
    index: [0, -0.16, -0.16, -0.1],
    middle: [0, -0.18, -0.18, -0.12],
    ring: [0, -0.22, -0.2, -0.14],
    pinky: [0, -0.26, -0.22, -0.16],
    yay: { thumb: 0, index: 0.03, middle: 0, ring: -0.04, pinky: -0.08 },
  },
};
POZ.tik = ['pinky', 'ring', 'middle', 'index'].map(tik);
// gösteren el işaret parmağıyla gösterdiği yere hafifçe vurur
POZ.gosterenVur = { ...POZ.gosteren, index: [0, -0.42, -0.22, -0.1], yay: { ...POZ.gosteren.yay } };
export function karisim(a, b, k) {
  const o = { yay: {} };
  for (const p of PARMAK_ADLARI) {
    o[p] = a[p].map((v, i) => v + (b[p][i] - v) * k);
    o.yay[p] = (a.yay[p] || 0) + ((b.yay[p] || 0) - (a.yay[p] || 0)) * k;
  }
  return o;
}
POZ.tutusan = karisim(POZ.uzanan, POZ.tutan, 0.75);
// el ele (avuç açma): açılan avuç, tutuşunca açanın ve gelenin parmakları. Açılar gerçek tarayıcıda yakın
// planda denenerek seçildi (test/gorsel/elele-poz.mjs): açanın parmakları gelenin parmaklarının üstüne
// kapanır, gelenin parmakları açanın avucunun kenarını sarar.
const egri = (p, e) => {
  const o = JSON.parse(JSON.stringify(p));
  for (const f of ['index', 'middle', 'ring', 'pinky']) o[f] = o[f].map((v, i) => (i === 0 ? v : v + e[i - 1]));
  return o;
};
POZ.avuc = egri(POZ.acik, [0.04, 0.04, 0.02]);
POZ.avuc.yay = { thumb: 0.12, index: 0.05, middle: 0, ring: -0.05, pinky: -0.1 };
POZ.tutusAcan = egri(POZ.acik, [-1.3, -1.2, -0.3]);
// hareketin sınırlarıyla aynı: eklem en çok -1,3, serçe -1,2 (oyunda da böyle çizilir)
for (const f of ['index', 'middle', 'ring', 'pinky']) POZ.tutusAcan[f] = POZ.tutusAcan[f].map((v) => Math.max(f === 'pinky' ? -1.2 : -1.3, v));
POZ.tutusGelen = egri(POZ.acik, [-0.6, -0.8, -0.4]);

// oyundaki poz adı -> parmak pozu
export const OYUN_POZU = {
  acik: 'acik',
  uzanan: 'uzanan',
  tutan: 'tutan',
  ceken: 'tutan',
  cekisen: 'tutan',
  kalkik: 'yayik',
  vuran: 'yayik',
  sarsilan: 'yayik',
  beslik: 'yayik',
  tikirdatan: 'tikTaban',
  uyuyan: 'gevsek',
  gerinen: 'yayik',
  atan: 'yayik',
  irkilen: 'yayik',
  gosteren: 'gosteren',
  supuren: 'yayik',
  tutusan: 'tutusan',
  avuc: 'avuc',
  tutusAcan: 'tutusAcan',
  tutusGelen: 'tutusGelen',
  kaldiran: 'tutan',
};
// poz -> elin masadan yüksekliği (el boyu cinsinden)
export const YUKSEKLIK = {
  acik: 0.12,
  uzanan: 0.07,
  tutan: 0.2,
  ceken: 0.24,
  cekisen: 0.2,
  kalkik: 0.35,
  vuran: 0.02,
  sarsilan: 0.15,
  beslik: 0.35,
  tikirdatan: 0.04,
  uyuyan: 0,
  gerinen: 0.25,
  atan: 0.22,
  irkilen: 0.3,
  gosteren: 0.1,
  supuren: 0.01,
  tutusan: 0.1,
  avuc: 0.02,
  tutusAcan: 0,
  tutusGelen: 0.03,
  kaldiran: 0.55,
};
