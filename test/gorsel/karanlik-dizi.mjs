// Karanlık masa, deneme modunda gerçek tarayıcıda: masa karanlık, ellerin çevresi aydınlık; el ele
// tutuşunca ışık büyür; bitince masa aydınlanır. 60/100/150 parçada akıcılık (aydınlık masayla karşılaştırma).
// Çıktı: test/cikti/karanlik-*.png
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

const sonuc = {};
const olc = (ms) => sayfa.evaluate(async (ms) => {
  const o = window.__yapboz.oyun;
  // ölçümü sıfırla, ms bekle, özetle
  if (o.videoOlcumu) o.videoOlcumu = { kare: [], parca: [], son: 0 };
  const kareler = [];
  let son = performance.now();
  await new Promise((ok) => {
    const t0 = son;
    const f = (t) => {
      kareler.push(t - son);
      son = t;
      if (t - t0 < ms) requestAnimationFrame(f);
      else ok();
    };
    requestAnimationFrame(f);
  });
  const s = [...kareler].sort((a, b) => a - b);
  const q = (p) => Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))] * 10) / 10;
  return { fps: Math.round((kareler.length / ms) * 1000 * 10) / 10, kareP50: q(0.5), kareP95: q(0.95), video: o.videoOlcum && o.videoOlcum() };
}, ms);
const adetSec = async (n) => {
  await sayfa.evaluate((n) => { document.getElementById('de-adet').value = String(n); document.getElementById('de-yeni').click(); }, n);
  await bekle(2500);
};
sonuc.gpu = await sayfa.evaluate(() => {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl');
  const e = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'yok';
});
const masa = async (v) => {
  await sayfa.select('#de-karanlik', v);
  await bekle(2500);
};
// ölçüm: el yavaşça daire çizer (ışık her karede değişsin)
const olcGezerek = async (ms) => {
  let bitti = false;
  const gez = (async () => {
    let t = 0;
    while (!bitti) {
      await sayfa.mouse.move(650 + Math.cos(t) * 220, 330 + Math.sin(t) * 140);
      t += 0.08;
      await bekle(16);
    }
  })();
  const r = await olc(ms);
  bitti = true;
  await gez;
  return r;
};
await sayfa.mouse.move(650, 330);
for (const v of ['0', '1']) {
  await masa(v);
  for (const n of [60, 100, 150]) {
    await adetSec(n);
    sonuc[(v === '1' ? 'karanlik-' : 'aydinlik-') + n] = await olcGezerek(4000);
  }
}
// görüntü: 60 parça, karanlık; ikinci el yanımda
await adetSec(60);
await sayfa.mouse.move(560, 330);
await bekle(500);
await sayfa.keyboard.press('1');
await bekle(1800);
await sayfa.screenshot({ path: path.join(cikti, 'karanlik-1-iki-el.png') });
// el ele: ikinci el avucunu açar, ben giderim
await sayfa.keyboard.press('9');
await bekle(800);
const ik = await sayfa.evaluate(() => (window.__yapboz.oyun.sonEller || []).find((e) => e.oid === 'deneme-el'));
for (let i = 1; i <= 30; i++) {
  await sayfa.mouse.move(560 + ((ik.x - 560) * i) / 30, 330 + ((ik.y - 330) * i) / 30);
  await bekle(20);
}
await bekle(1500);
sonuc.elele = await sayfa.evaluate(() => window.__yapboz.oyun.oda.durum.elele);
await sayfa.screenshot({ path: path.join(cikti, 'karanlik-2-elele.png') });
await sayfa.keyboard.press('9');
await bekle(800);
// bitiş: bütün parçalar yerine (deneme modundaki "son parçaya getir" ile aynı host olayı, sonra bitiş)
await sayfa.evaluate(() => {
  const h = window.__yapboz.oyun.oda.host;
  const d = h.durum;
  h.olay({ tip: 'yerlestir', gruplar: Object.keys(d.gruplar).map(Number).filter((k) => !d.gruplar[k].o) });
  h.olay({ tip: 'asama', asama: 'bitti' });
});
await bekle(300);
sonuc.asama = await sayfa.evaluate(() => window.__yapboz.oyun.oda.durum.asama);

await sayfa.screenshot({ path: path.join(cikti, 'karanlik-3-bitis-basi.png') });
await bekle(2500);
await sayfa.screenshot({ path: path.join(cikti, 'karanlik-4-bitti.png') });
console.log('sonuc', JSON.stringify(sonuc));
console.log('hatalar:', hatalar.length ? hatalar.join(' | ') : 'yok');
await tarayici.close();
sunucu.close();
