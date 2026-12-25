// Yüzük: Paul Wortmann'ın "Ring" modeli (OpenGameArt, CC0; assets/el/yuzuk-paul-wortmann.obj). Model,
// yüzük parmağının ilk boğumunun (proximal) çevresine oturtulur ve o ekleme bağlanır: parmak bükülünce
// yüzük de onunla döner. Parmağın kesiti modelin kendi köşelerinden ölçülür, yüzük parmağa değecek
// genişlikte, ince bir bant olur. Tarayıcıda ve Node testlerinde aynı kod çalışır.

// OBJ: v, vn, f (üçgen ya da dörtgen). Döner: köşe başına konum ve normal, üçgen indisleri.
export function objOku(metin) {
  const v = [];
  const vn = [];
  const P = [];
  const N = [];
  const I = [];
  const harita = new Map();
  for (const satir of metin.split('\n')) {
    const p = satir.trim().split(/\s+/);
    if (p[0] === 'v') v.push(p.slice(1, 4).map(Number));
    else if (p[0] === 'vn') vn.push(p.slice(1, 4).map(Number));
    else if (p[0] === 'f') {
      const kose = p.slice(1).map((k) => {
        if (harita.has(k)) return harita.get(k);
        const [vi, , ni] = k.split('/').map((x) => (x ? Number(x) - 1 : -1));
        const no = P.length / 3;
        P.push(...v[vi]);
        N.push(...(ni >= 0 ? vn[ni] : [0, 1, 0]));
        harita.set(k, no);
        return no;
      });
      for (let i = 1; i + 1 < kose.length; i++) I.push(kose[0], kose[i], kose[i + 1]);
    }
  }
  return { P, N, I };
}

const nokta = (m) => [m[12], m[13], m[14]];
const fark = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const ic = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const birimle = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((x) => x / l);
};
const capraz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// yüzük parmağının ilk boğumunda yüzüğün yeri: eksen, orta nokta, kesitin iki yarıçapı
export function yuzukYeri(model, konumOrani = 0.32) {
  const ad = (n) => model.adlar.indexOf(n);
  const ji = ad('ring-finger-phalanx-proximal');
  const A = nokta(model.dinlenme[ji]);
  const B = nokta(model.dinlenme[ad('ring-finger-phalanx-intermediate')]);
  const d = birimle(fark(B, A));
  const L = Math.hypot(...fark(B, A));
  const C = [A[0] + d[0] * L * konumOrani, A[1] + d[1] * L * konumOrani, A[2] + d[2] * L * konumOrani];
  // e1: elin sırtına doğru (model X), parmak eksenine dik; e2: yana
  let e1 = [1, 0, 0];
  e1 = birimle(fark(e1, d.map((x) => x * ic(e1, d))));
  const e2 = birimle(capraz(d, e1));
  // kesit: bu boğuma bağlı, orta noktanın düzlemine yakın köşeler
  const { konum, eklem, agirlik } = model;
  let a1 = Infinity, b1 = -Infinity, a2 = Infinity, b2 = -Infinity, n = 0;
  for (let i = 0; i < konum.length / 3; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (eklem[i * 4 + k] === ji) w += agirlik[i * 4 + k];
    if (w < 0.3) continue;
    const p = fark([konum[i * 3], konum[i * 3 + 1], konum[i * 3 + 2]], C);
    if (Math.abs(ic(p, d)) > L * 0.12) continue;
    const x = ic(p, e1);
    const y = ic(p, e2);
    a1 = Math.min(a1, x); b1 = Math.max(b1, x); a2 = Math.min(a2, y); b2 = Math.max(b2, y);
    n++;
  }
  if (n < 6) return null;
  // kesitin ortası parmak eksenine tam oturmayabilir: yüzük kesitin ortasına göre yerleşir
  const c1 = (a1 + b1) / 2;
  const c2 = (a2 + b2) / 2;
  const O = [C[0] + e1[0] * c1 + e2[0] * c2, C[1] + e1[1] * c1 + e2[1] * c2, C[2] + e1[2] * c1 + e2[2] * c2];
  return { ji, O, d, e1, e2, r1: (b1 - a1) / 2, r2: (b2 - a2) / 2, L };
}

// obj: objOku sonucu. Model halkası Y ekseninde, iç yarıçapı yaklaşık 0,9, bant 0..0,2 yükseklikte.
// pay: parmağa göre ne kadar bol (1 tam oturur), kalinlik: bandın kalınlığı / parmak yarıçapı.
export function yuzukYap(model, obj, { pay = 1.06, kalinlik = 0.16, genislik = 0.26 } = {}) {
  const yer = yuzukYeri(model);
  if (!yer) return null;
  const { P: oP, N: oN, I } = obj;
  // modelin ölçüleri: iç ve dış yarıçap, bant yüksekliği
  let rIc = Infinity, rDis = 0, yAz = Infinity, yCok = -Infinity;
  for (let i = 0; i < oP.length; i += 3) {
    const r = Math.hypot(oP[i], oP[i + 2]);
    rIc = Math.min(rIc, r);
    rDis = Math.max(rDis, r);
    yAz = Math.min(yAz, oP[i + 1]);
    yCok = Math.max(yCok, oP[i + 1]);
  }
  const rOrta = (rIc + rDis) / 2;
  const yOrta = (yAz + yCok) / 2;
  const rKal = (rDis - rIc) / 2 || 1;
  const yKal = (yCok - yAz) / 2 || 1;
  const rp = (yer.r1 + yer.r2) / 2;
  const kal = rp * kalinlik; // bandın yarı kalınlığı (radyal)
  const gen = rp * genislik; // bandın yarı genişliği (parmak boyunca)
  const nv = oP.length / 3;
  const P = new Float32Array(nv * 3);
  const N = new Float32Array(nv * 3);
  const { O, d, e1, e2 } = yer;
  for (let i = 0; i < nv; i++) {
    const x = oP[i * 3], y = oP[i * 3 + 1], z = oP[i * 3 + 2];
    const r = Math.hypot(x, z) || 1;
    const ca = x / r, sa = z / r;
    const radyal = ((r - rOrta) / rKal) * kal; // tüpün içinde -kal..kal
    const eksen = ((y - yOrta) / yKal) * gen;
    // kesit elips: iç yüzey parmağın kesitine oturur
    const R1 = yer.r1 * pay + kal;
    const R2 = yer.r2 * pay + kal;
    const px = ca * (R1 + radyal);
    const py = sa * (R2 + radyal);
    for (let q = 0; q < 3; q++) P[i * 3 + q] = O[q] + e1[q] * px + e2[q] * py + d[q] * eksen;
    // normal: modelin normalini aynı eksenlere taşı (radyal ve eksen bileşenleri)
    const nr = oN[i * 3] * ca + oN[i * 3 + 2] * sa;
    const ny = oN[i * 3 + 1];
    const n = [0, 0, 0];
    for (let q = 0; q < 3; q++) n[q] = e1[q] * ca * nr * R2 + e2[q] * sa * nr * R1 + d[q] * ny * (R1 + R2) * 0.5;
    const nl = Math.hypot(...n) || 1;
    for (let q = 0; q < 3; q++) N[i * 3 + q] = n[q] / nl;
  }
  // Her köşe, parmakta en yakın deri köşesinin eklem ağırlıklarını alır: yüzük derinin bükülüşünü
  // birebir izler (tek ekleme katı bağlanınca boğumun yanında deri ile yüzük ayrışıp bant ikiye bölünmüş
  // gibi görünüyordu)
  const J = new Float32Array(nv * 4);
  const W = new Float32Array(nv * 4);
  const { konum, eklem, agirlik } = model;
  const aday = [];
  for (let i = 0; i < konum.length / 3; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (eklem[i * 4 + k] === yer.ji) w += agirlik[i * 4 + k];
    if (w > 0.05) aday.push(i);
  }
  for (let i = 0; i < nv; i++) {
    let en = -1;
    let enD = Infinity;
    for (const j of aday) {
      const dd = (konum[j * 3] - P[i * 3]) ** 2 + (konum[j * 3 + 1] - P[i * 3 + 1]) ** 2 + (konum[j * 3 + 2] - P[i * 3 + 2]) ** 2;
      if (dd < enD) {
        enD = dd;
        en = j;
      }
    }
    for (let k = 0; k < 4; k++) {
      J[i * 4 + k] = en >= 0 ? eklem[en * 4 + k] : k === 0 ? yer.ji : 0;
      W[i * 4 + k] = en >= 0 ? agirlik[en * 4 + k] : k === 0 ? 1 : 0;
    }
  }
  // eksen değişimi (x, y, z -> e1, d, e2) el yönünü çevirir: üçgenlerin dönüş yönü de çevrilir
  const T = new Uint16Array(I.length);
  for (let i = 0; i < I.length; i += 3) {
    T[i] = I[i];
    T[i + 1] = I[i + 2];
    T[i + 2] = I[i + 1];
  }
  return { P, N, J, W, U: new Float32Array(nv), I: T, yer };
}

// yüzük renkleri (metal): taban rengi ve parlama
export const YUZUKLER = {
  altin: { taban: [0.86, 0.64, 0.24], parlak: [1, 0.93, 0.7] },
  gumus: { taban: [0.74, 0.76, 0.8], parlak: [1, 1, 1] },
};
