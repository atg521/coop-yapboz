// El ele (avuç açma), deneme modunda gerçek tarayıcıda: (1) ikinci el avucunu açar, benim elim üstüne gelir,
// tutuşuruz, birlikte gideriz, hızla çekince ayrılırız. (2) Ben avucumu açarım (boş yere iki kez basıp basılı
// tutarım), ikinci el gelir, tutuşuruz, bırakınca ayrılırız. Her adımda yakın plan resim.
// Çıktı: test/cikti/elele-*.png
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
await sayfa.setViewport({ width: 1200, height: 760, deviceScaleFactor: 2, hasTouch: true });
const hatalar = [];
sayfa.on('pageerror', (e) => hatalar.push(e.message));
sayfa.on('console', (m) => m.type() === 'error' && hatalar.push(m.text()));
await sayfa.goto(`http://127.0.0.1:${port}/#deneme`);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
await sayfa.waitForFunction(() => window.__yapboz && window.__yapboz.oyun && window.__yapboz.oyun.sahne.canli, { timeout: 15000 });
await bekle(1500);


const durum = () => sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const d = o.oda.durum;
  const ell = o.sonEller || [];
  return { elele: d.elele, acan: d.eleleAcan, eller: ell.map((e) => ({ oid: e.oid, x: Math.round(e.x), y: Math.round(e.y), poz: e.poz })), u: o.elBoyu };
});
const yakin = async (ad) => {
  const s = await durum();
  const xs = s.eller.map((e) => e.x);
  const ys = s.eller.map((e) => e.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const r = s.u * 2.2;
  await sayfa.screenshot({ path: path.join(cikti, `elele-${ad}.png`), clip: { x: Math.max(0, cx - r), y: Math.max(0, cy - r), width: r * 2, height: r * 2 } });
};
const sonuc = {};
const ikinci = async () => (await durum()).eller.find((e) => e.oid === 'deneme-el');
const benim = async () => (await durum()).eller.find((e) => e.oid !== 'deneme-el');
const yuru = async (x0, y0, x1, y1, n = 25, bek = 16) => {
  for (let i = 1; i <= n; i++) {
    await sayfa.mouse.move(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
    await bekle(bek);
  }
};
// yakın bakmak için masayı büyüt
await sayfa.evaluate(() => window.__yapboz.oyun.yakinlastir(2.4, 800, 260));
await bekle(300);
// (1) ikinci el avucunu açar, ben giderim
await sayfa.mouse.move(800, 260);
await bekle(300);
await sayfa.keyboard.press('1');
await bekle(1500);
await sayfa.keyboard.press('9');
await bekle(900);
sonuc.avucPoz = (await ikinci()).poz;
await yakin('1-avuc-acik');
let ik = await ikinci();
let bn = await benim();
await yuru(bn.x, bn.y, ik.x, ik.y, 30, 20);
await bekle(800);
let s = await durum();
sonuc.tutustu1 = s.elele;
sonuc.acan1 = s.acan;
const hallar = () => sayfa.evaluate(() => {
  const c = window.__yapboz.oyun.sahne.canli;
  const o = {};
  for (const [k, h] of c.hareketler) { const a = h.hal(); o[k] = { roll: +a.roll.toFixed(2), yaw: +a.yaw.toFixed(2), lift: +a.lift.toFixed(1), poz: h.poz }; }
  return { o, cift: c.ciftSon && { A: c.ciftSon.a, ayaw: +c.ciftSon.A.yaw.toFixed(2), byaw: +c.ciftSon.B.yaw.toFixed(2) } };
});
sonuc.hal1 = await hallar();
await yakin('2-tutustu');
// birlikte yavaşça gideriz
bn = await benim();
await yuru(bn.x, bn.y, bn.x - 120, bn.y - 40, 40, 30);
await bekle(500);
s = await durum();
sonuc.birlikte = s.elele;
await yakin('3-birlikte');
// hızla çekince ayrılır
bn = await benim();
await yuru(bn.x, bn.y, Math.max(40, bn.x - 700), bn.y + 200, 3, 16);
await bekle(800);
s = await durum();
sonuc.koptu = s.elele;
await sayfa.keyboard.press('9'); // ikinci el avucunu kapatır
await bekle(1200);
// (2) ben avucumu açarım: boş yere iki kez basıp basılı tut
// masada boş bir yer bul (parça yok)
const bos = await sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const { kam } = o;
  for (let r = 0; r < 400; r += 20)
    for (let a = 0; a < 6.28; a += 0.5) {
      const sx = 850 + Math.cos(a) * r;
      const sy = 250 + Math.sin(a) * r * 0.6;
      if (sx < 40 || sy < 70 || sx > 1150 || sy > 500) continue;
      const wx = (sx - kam.ox) / kam.k;
      const wy = (sy - kam.oy) / kam.k;
      if (o.isabet(wx, wy, false) === null) return { x: sx, y: sy };
    }
  return { x: 850, y: 250 };
});
sonuc.bosNokta = bos;
await sayfa.mouse.move(bos.x, bos.y);
await bekle(400);
const boşMu = await sayfa.evaluate(() => { const o = window.__yapboz.oyun; const ot = o.oda.oturum; return o.isabet(ot.el.x, ot.el.y, false); });
sonuc.bosYer = boşMu;
await sayfa.mouse.down();
await bekle(60);
await sayfa.mouse.up();
await bekle(120);
await sayfa.mouse.down();
await bekle(700);
sonuc.benimAvuc = (await benim()).poz;
await yakin('4-benim-avuc');
await sayfa.keyboard.press('0');
await bekle(2500);
s = await durum();
sonuc.tutustu2 = s.elele;
sonuc.acan2 = s.acan;
sonuc.hal2 = await hallar();
await yakin('5-ikinci-geldi');
// basılıyken elimi gezdiririm (masa kaymamalı), ikinci el peşimden gelir
const gorus0 = await sayfa.evaluate(() => ({ ...window.__yapboz.oyun.gorus }));
await yuru(bos.x, bos.y, bos.x - 90, bos.y - 40, 30, 30);
await bekle(600);
const gorus1 = await sayfa.evaluate(() => ({ ...window.__yapboz.oyun.gorus }));
sonuc.masaKaymadi = gorus0.cx === gorus1.cx && gorus0.cy === gorus1.cy;
s = await durum();
sonuc.birlikte2 = s.elele;
await yakin('6-birlikte');
await sayfa.mouse.up();
await bekle(700);
s = await durum();
sonuc.birakinca = s.elele;
await yakin('7-birakti');
// (3) dokunmatik: iki kez dokunup basılı tut (telefon)
await bekle(900);
await sayfa.touchscreen.tap(bos.x, bos.y);
await bekle(120);
await sayfa.touchscreen.touchStart(bos.x, bos.y);
await bekle(600);
sonuc.dokunmaAvuc = (await benim()).poz;
await sayfa.touchscreen.touchEnd();
await bekle(400);
sonuc.dokunmaSonra = (await benim()).poz;
console.log('sonuc', JSON.stringify(sonuc));
console.log('hatalar:', hatalar.length ? hatalar.join(' | ') : 'yok');
await tarayici.close();
sunucu.close();
