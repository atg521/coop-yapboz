// El pozlarını resme basar: generic-hand modeli (MIT) -> assets/el/el.png + assets/el/el.json
// Çalıştırma: node araclar/el-bas.mjs   (npm i ile @webxr-input-profiles/assets ve @napi-rs/canvas gerekir)
// Görünüş: el masaya avuç aşağı, yukarıdan bakılıyor (elin sırtı görünür). Parmaklar resmin yukarısına bakar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { modelOku, pozla, deriUygula, noktaDonustur } from './el-model.mjs';
import { bilekKapat } from '../js/cizim/canli-el/model.js';

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// model: paketteki right.glb; paket kurulu değilse oyunun kopyası (assets/el/el-sag.glb, aynı dosya)
const PAKET = path.join(kok, 'node_modules/@webxr-input-profiles/assets/dist/profiles/generic-hand/right.glb');
const MODEL = fs.existsSync(PAKET) ? PAKET : path.join(kok, 'assets/el/el-sag.glb');
const CIKTI = path.join(kok, 'assets/el');

// ---- pozlar (radyan; eksi = avuca bükülme). Sıra: metakarp, proksimal, orta, uç ----
const POZLAR = {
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
};
// açık (t=0) -> uzanan (t=0.4) -> tutan (t=1) yolu üzerinde kareler
const KARELER = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

// Yolun dışındaki tek kareler (3. aşama, 1. paket). Atlasın sonuna eklenir; adıyla çizilir.
// yayik: parmaklar dümdüz ve açık (beşlik, fırlatma, gerinme). gevsek: uyuyan elin yarı kıvrık hâli.
// tik1-tik4: masada parmak tıkırdatma; sırayla serçe, yüzük, orta, işaret parmağı avuca iner.
const TIK_TABAN = {
  thumb: [-0.05, -0.12, -0.12],
  index: [0, -0.16, -0.16, -0.1],
  middle: [0, -0.18, -0.18, -0.12],
  ring: [0, -0.22, -0.2, -0.14],
  pinky: [0, -0.26, -0.22, -0.16],
  yay: { thumb: 0, index: 0.03, middle: 0, ring: -0.04, pinky: -0.08 },
};
function tik(parmak) {
  const p = JSON.parse(JSON.stringify(TIK_TABAN));
  p[parmak] = [0, -0.75, -0.55, -0.3];
  return p;
}
const OZEL = {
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
  // gosteren: işaret parmağı dümdüz uzanmış, öbürleri avuca kıvrık (bir yeri göstermek için)
  gosteren: {
    thumb: [-0.35, -0.45, -0.35],
    index: [0, 0.06, 0.02, 0.01],
    middle: [0, -1.1, -1.25, -0.6],
    ring: [0, -1.15, -1.25, -0.6],
    pinky: [0, -1.15, -1.2, -0.55],
    yay: { thumb: -0.45, index: 0, middle: 0.02, ring: 0.04, pinky: 0.06 },
  },
  tik1: tik('pinky'),
  tik2: tik('ring'),
  tik3: tik('middle'),
  tik4: tik('index'),
};

function karisim(a, b, k) {
  const o = { yay: {} };
  for (const p of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
    o[p] = a[p].map((v, i) => v + (b[p][i] - v) * k);
    o.yay[p] = (a.yay[p] || 0) + ((b.yay[p] || 0) - (a.yay[p] || 0)) * k;
  }
  return o;
}
function yoldakiPoz(t) {
  if (t <= 0.4) return karisim(POZLAR.acik, POZLAR.uzanan, t / 0.4);
  return karisim(POZLAR.uzanan, POZLAR.tutan, (t - 0.4) / 0.6);
}

const model = modelOku(MODEL);
// bilek, canlı eldeki gibi yuvarlak kapanır (manşet yok)
bilekKapat({ konum: model.konum.veri, normal: model.normal.veri, adlar: model.adlar, dinlenme: model.dinlenme, bilek: model.adlar.indexOf('wrist') });
const ad = (n) => model.adlar.indexOf(n);

// ---- ekran izdüşümü: u = Z, v = Y, derinlik = X (büyük X göze yakın) ----
const SS = 4; // örnekleme katı
const OLCEK = 1150; // piksel/metre (son resimde)
function izdus(p) {
  return [p[2] * OLCEK, p[1] * OLCEK, p[0]];
}

const ISIK = (() => {
  const l = [0.85, -0.35, -0.4];
  const n = Math.hypot(...l);
  return l.map((v) => v / n);
})();
const TEN = [238, 196, 168];
const CIZGI = [92, 52, 40];

function kareBas(poz, alan) {
  const { eklemMat, dunya } = pozla(model, poz);
  const { P, N } = deriUygula(model, eklemMat);
  const W = alan.w * SS;
  const H = alan.h * SS;
  const derin = new Float32Array(W * H).fill(-Infinity);
  const renk = new Float32Array(W * H * 3);
  const I = model.indis.veri;
  const nV = P.length / 3;
  const sx = new Float32Array(nV);
  const sy = new Float32Array(nV);
  const sz = new Float32Array(nV);
  for (let i = 0; i < nV; i++) {
    const [u, v, z] = izdus([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
    sx[i] = (u - alan.x) * SS;
    sy[i] = (v - alan.y) * SS;
    sz[i] = z;
  }
  const isik = new Float32Array(nV);
  for (let i = 0; i < nV; i++) {
    const d = N[i * 3] * ISIK[0] + N[i * 3 + 1] * ISIK[1] + N[i * 3 + 2] * ISIK[2];
    isik[i] = 0.42 + 0.58 * Math.max(0, d * 0.75 + 0.25);
  }
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    const minX = Math.max(0, Math.floor(Math.min(sx[a], sx[b], sx[c])));
    const maxX = Math.min(W - 1, Math.ceil(Math.max(sx[a], sx[b], sx[c])));
    const minY = Math.max(0, Math.floor(Math.min(sy[a], sy[b], sy[c])));
    const maxY = Math.min(H - 1, Math.ceil(Math.max(sy[a], sy[b], sy[c])));
    const alanT = (sx[b] - sx[a]) * (sy[c] - sy[a]) - (sx[c] - sx[a]) * (sy[b] - sy[a]);
    if (Math.abs(alanT) < 1e-9) continue;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w0 = ((sx[b] - px) * (sy[c] - py) - (sx[c] - px) * (sy[b] - py)) / alanT;
        const w1 = ((sx[c] - px) * (sy[a] - py) - (sx[a] - px) * (sy[c] - py)) / alanT;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * sz[a] + w1 * sz[b] + w2 * sz[c];
        const k = y * W + x;
        if (z <= derin[k]) continue;
        derin[k] = z;
        const l = w0 * isik[a] + w1 * isik[b] + w2 * isik[c];
        renk[k * 3] = TEN[0] * l;
        renk[k * 3 + 1] = TEN[1] * l;
        renk[k * 3 + 2] = TEN[2] * l;
      }
    }
  }
  // çizgi: dış kenar ve derinlik kopuklukları (parmak üst üste gelince)
  const R = Math.round(1.3 * SS);
  const cizgi = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (derin[k] === -Infinity) continue;
      let kenar = false;
      for (let dy = -R; dy <= R && !kenar; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          if (dx * dx + dy * dy > R * R) continue;
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) { kenar = true; break; }
          const d2 = derin[yy * W + xx];
          if (d2 === -Infinity || d2 - derin[k] > 0.006) { kenar = true; break; }
        }
      }
      if (kenar) cizgi[k] = 1;
    }
  }
  // küçült (SS x SS ortalama)
  const c = createCanvas(alan.w, alan.h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(alan.w, alan.h);
  for (let y = 0; y < alan.h; y++) {
    for (let x = 0; x < alan.w; x++) {
      let r = 0, g = 0, bb = 0, a = 0;
      for (let j = 0; j < SS; j++)
        for (let i = 0; i < SS; i++) {
          const k = (y * SS + j) * W + (x * SS + i);
          if (derin[k] === -Infinity) continue;
          a++;
          if (cizgi[k]) { r += CIZGI[0]; g += CIZGI[1]; bb += CIZGI[2]; }
          else { r += renk[k * 3]; g += renk[k * 3 + 1]; bb += renk[k * 3 + 2]; }
        }
      const o = (y * alan.w + x) * 4;
      if (a) {
        img.data[o] = r / a; img.data[o + 1] = g / a; img.data[o + 2] = bb / a;
        img.data[o + 3] = Math.round((a / (SS * SS)) * 255);
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  // önemli noktalar (son resim pikseli)
  const nokta = (n) => {
    const m = dunya[ad(n)];
    const [u, v] = izdus(noktaDonustur(m, [0, 0, 0]));
    return [u - alan.x, v - alan.y];
  };
  const bas = nokta('thumb-tip');
  const isaret = nokta('index-finger-tip');
  // imleç noktası: işaret parmağının ucu, biraz başparmağa doğru
  const tutma = [isaret[0] * 0.75 + bas[0] * 0.25, isaret[1] * 0.75 + bas[1] * 0.25];
  return { tuval: c, bilek: nokta('wrist'), tutma, orta: nokta('middle-finger-tip') };
}

// tüm karelerin sınırları: önce kaba sınır bul
function sinir() {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const poz of [...KARELER.map(yoldakiPoz), ...Object.values(OZEL)]) {
    const { eklemMat } = pozla(model, poz);
    const { P } = deriUygula(model, eklemMat);
    for (let i = 0; i < P.length; i += 3) {
      const [u, v] = izdus([P[i], P[i + 1], P[i + 2]]);
      x0 = Math.min(x0, u); y0 = Math.min(y0, v); x1 = Math.max(x1, u); y1 = Math.max(y1, v);
    }
  }
  const pay = 4;
  return { x: Math.floor(x0 - pay), y: Math.floor(y0 - pay), w: Math.ceil(x1 - x0 + 2 * pay), h: Math.ceil(y1 - y0 + 2 * pay) };
}

const alan = sinir();
const kareler = KARELER.map((t) => ({ t, ...kareBas(yoldakiPoz(t), alan) }));
const ozelKareler = Object.entries(OZEL).map(([ad, poz]) => ({ ad, ...kareBas(poz, alan) }));
const hepsi = [...kareler, ...ozelKareler];
const atlas = createCanvas(alan.w * hepsi.length, alan.h);
const actx = atlas.getContext('2d');
hepsi.forEach((k, i) => actx.drawImage(k.tuval, i * alan.w, 0));
fs.mkdirSync(CIKTI, { recursive: true });
fs.writeFileSync(path.join(CIKTI, 'el.png'), atlas.toBuffer('image/png'));
// gölge resmi: aynı kareler, siyah
const golge = createCanvas(atlas.width, atlas.height);
const gctx = golge.getContext('2d');
gctx.drawImage(atlas, 0, 0);
gctx.globalCompositeOperation = 'source-in';
gctx.fillStyle = '#000';
gctx.fillRect(0, 0, golge.width, golge.height);
fs.writeFileSync(path.join(CIKTI, 'el-golge.png'), golge.toBuffer('image/png'));
// bileğin genişliği (ilk karede, bilek noktasının biraz üstünde): kol ve manşet bu ölçüyle çizilir
function bilekGenisligi(k) {
  const y = Math.round(k.bilek[1] - 0.05 * alan.h);
  const veri = kareler[0].tuval.getContext('2d').getImageData(0, y, alan.w, 1).data;
  let x0 = -1, x1 = -1;
  for (let x = 0; x < alan.w; x++) if (veri[x * 4 + 3] > 128) { if (x0 < 0) x0 = x; x1 = x; }
  return { gen: x1 - x0 + 1, orta: (x0 + x1 + 1) / 2 };
}
const bilekOlcu = bilekGenisligi(kareler[0]);
const yuvarla = (p) => p.map((v) => Math.round(v * 10) / 10);
const meta = {
  kaynak: 'generic-hand (WebXR Input Profiles, @webxr-input-profiles/assets 1.0.20, MIT, Copyright 2019 Amazon)',
  kareGen: alan.w,
  kareYuk: alan.h,
  bilekGen: bilekOlcu.gen,
  // bileğin görünen ortası (eklem noktası biraz yana düşüyor); kol buraya bağlanır
  bilekOrtaX: bilekOlcu.orta,
  kareler: kareler.map((k) => ({ t: k.t, bilek: yuvarla(k.bilek), tutma: yuvarla(k.tutma), orta: yuvarla(k.orta) })),
  // ad -> atlastaki sıra (yolun karelerinden sonra). Bilek her karede aynı yerde: ilk karenin tutma noktasıyla çizilir.
  ozel: Object.fromEntries(ozelKareler.map((k, i) => [k.ad, kareler.length + i])),
};
fs.writeFileSync(path.join(CIKTI, 'el.json'), JSON.stringify(meta, null, 1) + '\n');
// tarayıcıda ve testlerde içe aktarmak için aynı veri JS modülü olarak
fs.writeFileSync(path.join(CIKTI, 'el-veri.js'), `// araclar/el-bas.mjs üretti, elle değiştirme\nexport default ${JSON.stringify(meta)};\n`);
console.log(`el.png ${atlas.width}x${atlas.height}, ${hepsi.length} kare, kare ${alan.w}x${alan.h}`);
