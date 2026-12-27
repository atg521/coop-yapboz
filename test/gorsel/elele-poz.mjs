// El ele duruşu: iki el aynı derinlik tamponunda, biri avucu yukarı, öteki üstünde. Değişkenler bir
// ızgarada yan yana basılır, yakın plan bakmak için. Çıktı: test/cikti/elele-poz-*.png
// Çalıştırma: POZLAR='[{...}]' node test/gorsel/elele-poz.mjs  (POZLAR yoksa varsayılan dizi)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const moduller = process.env.CHROMIUM_MODULLERI || '/tmp/pw/node_modules';
if (!fs.existsSync(path.join(moduller, 'puppeteer-core'))) {
  console.log('atlandı: puppeteer-core bulunamadı (' + moduller + ')');
  process.exit(0);
}
const gerek = createRequire(path.join(moduller, 'x.js'));
const puppeteer = (await import(gerek.resolve('puppeteer-core'))).default;
const chromium = (await import(gerek.resolve('@sparticuz/chromium'))).default;
const cikti = path.join(kok, 'test/cikti');
fs.mkdirSync(cikti, { recursive: true });

const tip = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json', '.svg': 'image/svg+xml', '.webm': 'video/webm', '.mp4': 'video/mp4' };
const sunucu = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(kok, p);
  if (!f.startsWith(kok)) return r.end();
  fs.readFile(f, (e, b) => {
    if (e) {
      r.writeHead(404);
      return r.end();
    }
    r.writeHead(200, { 'content-type': tip[path.extname(f)] || 'application/octet-stream' });
    r.end(b);
  });
});
await new Promise((ok) => sunucu.listen(0, '127.0.0.1', ok));
const port = sunucu.address().port;
const tarayici = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], headless: true });
const sayfa = await tarayici.newPage();
await sayfa.setViewport({ width: 1200, height: 760 });
const hatalar = [];
sayfa.on('pageerror', (e) => hatalar.push(e.message));
sayfa.on('console', (m) => m.type() === 'error' && hatalar.push(m.text()));
await sayfa.goto(`http://127.0.0.1:${port}/test/gorsel/bos.html`);
const varsayilan = [{}];
const pozlar = JSON.parse(process.env.POZLAR || JSON.stringify(varsayilan));
const ad = process.env.AD || 'deneme';
const url = await sayfa.evaluate(async (pozlar, OLCU) => {
  const { glbOku, POZ, karisim } = await import('/js/cizim/canli-el/model.js');
  const { elDonusumu } = await import('/js/cizim/canli-el/donusum.js');
  const { CanliElCizici } = await import('/js/cizim/canli-el/cizici.js');
  const model = glbOku(await (await fetch('/assets/el/el-sag.glb')).arrayBuffer());
  const cz = new CanliElCizici(model, null);
  const u = OLCU.u;
  const H = OLCU.H;
  const sut = Math.min(3, pozlar.length);
  const c = document.createElement('canvas');
  c.width = H * sut;
  c.height = H * Math.ceil(pozlar.length / sut);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c69b6d';
  ctx.fillRect(0, 0, c.width, c.height);
  const pozYap = (o) => {
    // o: { taban: 'acik', bukum: 0..1 (tutan'a doğru), yay: ek yayılma, kat: [parmak çarpanları] }
    let p = JSON.parse(JSON.stringify(POZ[o.taban || 'acik']));
    if (o.bukum) p = karisim(p, POZ.tutan, o.bukum);
    if (o.egri) for (const f of ['index', 'middle', 'ring', 'pinky']) p[f] = p[f].map((v, i) => (i === 0 ? v : v + o.egri[i - 1]));
    if (o.yay) for (const f of ['index', 'middle', 'ring', 'pinky']) p.yay[f] = (p.yay[f] || 0) + o.yay * { index: 1, middle: 0.2, ring: -0.6, pinky: -1.2 }[f];
    if (o.bas) p.thumb = o.bas;
    if (o.basYay !== undefined) p.yay.thumb = o.basYay;
    return p;
  };
  const { CanliElHareketi } = await import('/js/cizim/canli-el/hareket.js');
  // oyundaki gibi: hareketin parmak sınırları uygulanır (poz adıyla, yaylar oturana kadar)
  const oyunPozu = (ad) => {
    const h = new CanliElHareketi();
    for (let i = 0; i < 200; i++) h.adim(16, { x: 0, y: 0, ileri: 0, poz: ad, u: 100 });
    return h.parmakPozu();
  };
  const merkez = (d, ad) => d.nokta(ad);
  pozlar.forEach((P, i) => {
    const cx = (i % sut) * H + H / 2;
    const cy = Math.floor(i / sut) * H + H / 2;
    const A = { yaw: -Math.PI / 2, roll: P.rollA ?? Math.PI, pitch: P.pitchA ?? 0, lift: (P.liftA ?? 0) * u, ayna: !!P.aynaA };
    const B = { yaw: P.yawB ?? Math.PI / 2, roll: P.rollB ?? 0, pitch: P.pitchB ?? 0, lift: (P.liftB ?? 0.3) * u, ayna: P.aynaB ?? false };
    const dA = elDonusumu(model, A, P.oyunA ? oyunPozu(P.oyunA) : pozYap(P.pozA || {}), u);
    const dB = elDonusumu(model, B, P.oyunB ? oyunPozu(P.oyunB) : pozYap(P.pozB || { bukum: 0.4 }), u);
    // A'nın orta parmak kökü (cx + ox, cy + oy) noktasında; B'nin kökü A'nınkine göre (bx, by) el boyu
    const ka = merkez(dA, 'middle-finger-phalanx-proximal');
    const kb = merkez(dB, 'middle-finger-phalanx-proximal');
    const ax = cx - ka[0];
    const ay = cy + (P.oy ?? 0.25) * u - ka[1];
    const bx = cx + (P.bx ?? 0.08) * u - kb[0];
    const by = cy + (P.oy ?? 0.25) * u + (P.by ?? -0.55) * u - kb[1];
    const liste = P.yalnizA ? [{ d: dA, x: ax, y: ay, renk: '#3f7fbf' }] : P.once === 'B' ? [{ d: dB, x: bx, y: by, renk: '#c0504d' }, { d: dA, x: ax, y: ay, renk: '#3f7fbf' }] : [{ d: dA, x: ax, y: ay, renk: '#3f7fbf' }, { d: dB, x: bx, y: by, renk: '#c0504d' }];
    cz.cizCoklu(ctx, liste, { cx, cy, boy: H, u });
    ctx.fillStyle = '#000';
    ctx.font = '13px sans-serif';
    ctx.fillText(String(i) + ' ' + (P.ad || ''), cx - H / 2 + 6, cy - H / 2 + 16);
  });
  return c.toDataURL('image/png');
}, pozlar, { u: Number(process.env.U || 150), H: Number(process.env.H || 420) });
fs.writeFileSync(path.join(cikti, `elele-poz-${ad}.png`), Buffer.from(url.split(',')[1], 'base64'));
console.log('hatalar:', hatalar.length ? hatalar.join(' | ') : 'yok');
await tarayici.close();
sunucu.close();
