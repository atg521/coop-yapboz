// Hareketli yapboz, kendi videon: deneme modunda "Video: kendi videon…" ile dosya seçilir. 10 saniyeden
// uzun videoda yalnız ilk 10 saniye kullanılıyor mu, parçalar oynuyor mu, açılamayan dosyada yazı çıkıyor mu.
// Çalıştırma: VIDEO_DOSYASI=/yol/uzun.mp4 node test/gorsel/video-kendi.mjs (10 sn'den uzun bir video)
// (puppeteer-core ve @sparticuz/chromium o klasörde kurulu olmalı; projeye eklenmedi, yalnız bu kontrol için)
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
await sayfa.goto(`http://127.0.0.1:${port}/#deneme`);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
await sayfa.waitForFunction(() => window.__yapboz && window.__yapboz.oyun && window.__yapboz.oyun.sahne.canli, { timeout: 15000 });
await bekle(1500);

const dosya = process.env.VIDEO_DOSYASI;
if (!dosya || !fs.existsSync(dosya)) {
  console.log('atlandı: VIDEO_DOSYASI yok');
  process.exit(0);
}
const sonuc = {};
const sec = async (yol) => {
  const [secici] = await Promise.all([sayfa.waitForFileChooser(), sayfa.select('#de-video', 'kendi')]);
  await secici.accept([yol]);
};
await sec(dosya);
await sayfa.waitForFunction(() => window.__yapboz.oyun.video, { timeout: 20000 });
const zaman = () => sayfa.evaluate(() => {
  const v = window.__yapboz.oyun.video;
  return { t: v.video.currentTime, sure: v.video.duration, kare: v.kareSayisi, parca: (window.__yapboz.oyun.videoOlcum().parca || {}).n || 0 };
});
let enCok = 0;
let sarma = 0;
let once = await zaman();
sonuc.ilk = once;
for (let i = 0; i < 60; i++) {
  await bekle(250);
  const z = await zaman();
  enCok = Math.max(enCok, z.t);
  if (z.t < once.t - 1) sarma++;
  once = z;
}
sonuc.son = once;
sonuc.enCokZaman = enCok;
sonuc.basaSarma = sarma;
// açılmayan dosya
fs.writeFileSync('/tmp/vtest/bozuk.mp4', 'bu bir video değil');
await sec('/tmp/vtest/bozuk.mp4');
await bekle(3000);
sonuc.bozukYazi = await sayfa.evaluate(() => document.body.innerText.includes('Video açılamadı'));
sonuc.bozuktaOyun = await sayfa.evaluate(() => !!window.__yapboz.oyun.sahne);
console.log('sonuc', JSON.stringify(sonuc));
console.log('hatalar:', hatalar.length ? hatalar.join(' | ') : 'yok');
await tarayici.close();
sunucu.close();
