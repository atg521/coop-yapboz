// generic-hand (WebXR Input Profiles, MIT) GLB modelini okur, parmakları büker, deriyi (skin) uygular.
// Sadece Node: el-bas.mjs pozları resme basmak için kullanır. Oyun bu dosyayı yüklemez.
import fs from 'node:fs';

// ---- küçük 4x4 matris yardımcıları (sütun öncelikli, glTF gibi) ----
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
export function tersMat(m) {
  // genel 4x4 tersi
  const inv = new Array(16);
  inv[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] + m[9] * m[7] * m[14] + m[13] * m[6] * m[11] - m[13] * m[7] * m[10];
  inv[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] - m[8] * m[7] * m[14] - m[12] * m[6] * m[11] + m[12] * m[7] * m[10];
  inv[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] + m[8] * m[7] * m[13] + m[12] * m[5] * m[11] - m[12] * m[7] * m[9];
  inv[12] = -m[4] * m[9] * m[14] + m[4] * m[10] * m[13] + m[8] * m[5] * m[14] - m[8] * m[6] * m[13] - m[12] * m[5] * m[10] + m[12] * m[6] * m[9];
  inv[1] = -m[1] * m[10] * m[15] + m[1] * m[11] * m[14] + m[9] * m[2] * m[15] - m[9] * m[3] * m[14] - m[13] * m[2] * m[11] + m[13] * m[3] * m[10];
  inv[5] = m[0] * m[10] * m[15] - m[0] * m[11] * m[14] - m[8] * m[2] * m[15] + m[8] * m[3] * m[14] + m[12] * m[2] * m[11] - m[12] * m[3] * m[10];
  inv[9] = -m[0] * m[9] * m[15] + m[0] * m[11] * m[13] + m[8] * m[1] * m[15] - m[8] * m[3] * m[13] - m[12] * m[1] * m[11] + m[12] * m[3] * m[9];
  inv[13] = m[0] * m[9] * m[14] - m[0] * m[10] * m[13] - m[8] * m[1] * m[14] + m[8] * m[2] * m[13] + m[12] * m[1] * m[10] - m[12] * m[2] * m[9];
  inv[2] = m[1] * m[6] * m[15] - m[1] * m[7] * m[14] - m[5] * m[2] * m[15] + m[5] * m[3] * m[14] + m[13] * m[2] * m[7] - m[13] * m[3] * m[6];
  inv[6] = -m[0] * m[6] * m[15] + m[0] * m[7] * m[14] + m[4] * m[2] * m[15] - m[4] * m[3] * m[14] - m[12] * m[2] * m[7] + m[12] * m[3] * m[6];
  inv[10] = m[0] * m[5] * m[15] - m[0] * m[7] * m[13] - m[4] * m[1] * m[15] + m[4] * m[3] * m[13] + m[12] * m[1] * m[7] - m[12] * m[3] * m[5];
  inv[14] = -m[0] * m[5] * m[14] + m[0] * m[6] * m[13] + m[4] * m[1] * m[14] - m[4] * m[2] * m[13] - m[12] * m[1] * m[6] + m[12] * m[2] * m[5];
  inv[3] = -m[1] * m[6] * m[11] + m[1] * m[7] * m[10] + m[5] * m[2] * m[11] - m[5] * m[3] * m[10] - m[9] * m[2] * m[7] + m[9] * m[3] * m[6];
  inv[7] = m[0] * m[6] * m[11] - m[0] * m[7] * m[10] - m[4] * m[2] * m[11] + m[4] * m[3] * m[10] + m[8] * m[2] * m[7] - m[8] * m[3] * m[6];
  inv[11] = -m[0] * m[5] * m[11] + m[0] * m[7] * m[9] + m[4] * m[1] * m[11] - m[4] * m[3] * m[9] - m[8] * m[1] * m[7] + m[8] * m[3] * m[5];
  inv[15] = m[0] * m[5] * m[10] - m[0] * m[6] * m[9] - m[4] * m[1] * m[10] + m[4] * m[2] * m[9] + m[8] * m[1] * m[6] - m[8] * m[2] * m[5];
  let det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12];
  det = 1 / det;
  return inv.map((v) => v * det);
}
export function eksenAci(eksen, aci) {
  const [x, y, z] = eksen;
  const s = Math.sin(aci / 2);
  return trs([0, 0, 0], [x * s, y * s, z * s, Math.cos(aci / 2)]);
}
export function noktaDonustur(m, p) {
  return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
}
export function yonDonustur(m, p) {
  return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]];
}

const PARMAKLAR = {
  thumb: ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
  index: ['index-finger-metacarpal', 'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip'],
  middle: ['middle-finger-metacarpal', 'middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip'],
  ring: ['ring-finger-metacarpal', 'ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip'],
  pinky: ['pinky-finger-metacarpal', 'pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip'],
};

export function modelOku(dosya) {
  const b = fs.readFileSync(dosya);
  const jl = b.readUInt32LE(12);
  const j = JSON.parse(b.slice(20, 20 + jl).toString());
  const binBas = 20 + jl + 8;
  const bin = b.slice(binBas);
  const erisim = (i) => {
    const a = j.accessors[i];
    const bv = j.bufferViews[a.bufferView];
    const ofs = (bv.byteOffset || 0) + (a.byteOffset || 0);
    const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    const Tip = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[a.componentType];
    const kopya = Buffer.from(bin.slice(ofs, ofs + a.count * n * Tip.BYTES_PER_ELEMENT));
    return { veri: new Tip(kopya.buffer, kopya.byteOffset, a.count * n), n, sayi: a.count };
  };
  const pr = j.meshes[0].primitives[0];
  const konum = erisim(pr.attributes.POSITION);
  const normal = erisim(pr.attributes.NORMAL);
  const eklem = erisim(pr.attributes.JOINTS_0);
  const agirlik = erisim(pr.attributes.WEIGHTS_0);
  const indis = erisim(pr.indices);
  const skin = j.skins[0];
  const ibm = erisim(skin.inverseBindMatrices);
  const ibmler = [];
  for (let i = 0; i < skin.joints.length; i++) ibmler.push(Array.from(ibm.veri.slice(i * 16, i * 16 + 16)));
  const adlar = skin.joints.map((ni) => j.nodes[ni].name);
  // dinlenme hâlindeki dünya matrisleri (düğümler Armature altında düz)
  const dinlenme = skin.joints.map((ni) => {
    const n = j.nodes[ni];
    return trs(n.translation, n.rotation, n.scale);
  });
  return { adlar, dinlenme, ibmler, konum, normal, eklem, agirlik, indis };
}

// poz: { [parmak]: [eklem0 açısı, eklem1, ...] , yay: { [parmak]: açı } }  radyan, eksi = avuca bükülme
export function pozla(model, poz) {
  const { adlar, dinlenme } = model;
  const ad = (n) => adlar.indexOf(n);
  const dunya = dinlenme.map((m) => m.slice());
  const bilek = ad('wrist');
  for (const [parmak, zincir] of Object.entries(PARMAKLAR)) {
    const acilar = (poz[parmak] || []).slice();
    const yay = (poz.yay && poz.yay[parmak]) || 0;
    // yerel dönüşümler: ebeveyn (bilek ya da önceki eklem) dinlenme tersine göre
    let ebeveynDin = dinlenme[bilek];
    let ebeveynYeni = dunya[bilek];
    for (let i = 0; i < zincir.length; i++) {
      const ji = ad(zincir[i]);
      const yerel = carp(tersMat(ebeveynDin), dinlenme[ji]);
      let ek = birim();
      const a = acilar[i] || 0;
      if (a) ek = eksenAci([1, 0, 0], a);
      if (i === 0 && yay) ek = carp(ek, eksenAci([0, 0, 1], yay));
      const yeni = carp(ebeveynYeni, carp(yerel, ek));
      dunya[ji] = yeni;
      ebeveynDin = dinlenme[ji];
      ebeveynYeni = yeni;
    }
  }
  const eklemMat = dunya.map((m, i) => carp(m, model.ibmler[i]));
  return { dunya, eklemMat };
}

// Deriyi uygula: köşe konumları ve normaller
export function deriUygula(model, eklemMat) {
  const { konum, normal, eklem, agirlik } = model;
  const n = konum.sayi;
  const P = new Float32Array(n * 3);
  const N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const p = [konum.veri[i * 3], konum.veri[i * 3 + 1], konum.veri[i * 3 + 2]];
    const q = [normal.veri[i * 3], normal.veri[i * 3 + 1], normal.veri[i * 3 + 2]];
    let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < 4; k++) {
      const w = agirlik.veri[i * 4 + k];
      if (!w) continue;
      const m = eklemMat[eklem.veri[i * 4 + k]];
      const a = noktaDonustur(m, p);
      const b = yonDonustur(m, q);
      px += a[0] * w; py += a[1] * w; pz += a[2] * w;
      nx += b[0] * w; ny += b[1] * w; nz += b[2] * w;
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    P[i * 3] = px; P[i * 3 + 1] = py; P[i * 3 + 2] = pz;
    N[i * 3] = nx / l; N[i * 3 + 1] = ny / l; N[i * 3 + 2] = nz / l;
  }
  return { P, N };
}
