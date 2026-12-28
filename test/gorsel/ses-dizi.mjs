// Sesler gerçek tarayıcıda: deneme modunda ilk tıklamayla ses açılır, listedeki her kayıt indirilip çözülür,
// her türün her seçeneği "Dinle" ile çalınır; hata çıkmaz. Ses tarayıcıda duyulamaz, yalnız çalındığı görülür.
// Çıktı: test/cikti/ses-secim.png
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

const tip = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json', '.svg': 'image/svg+xml', '.webm': 'video/webm', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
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
await sayfa.setViewport({ width: 1200, height: 760, hasTouch: !!process.env.DOKUNMA, isMobile: !!process.env.DOKUNMA });
const hatalar = [];
sayfa.on('pageerror', (e) => hatalar.push(e.message));
sayfa.on('console', (m) => m.type() === 'error' && hatalar.push(m.text()));
await sayfa.goto(`http://127.0.0.1:${port}/#deneme`);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
await sayfa.waitForFunction(() => window.__yapboz && window.__yapboz.oyun && window.__yapboz.oyun.sahne.canli, { timeout: 15000 });
await bekle(1500);
await sayfa.mouse.click(600, 380);
await bekle(2500);
const sonuc = await sayfa.evaluate(async () => {
  const { ses } = await import('/js/ses/ses.js');
  const durum = ses.ctx ? ses.ctx.state : 'yok';
  const dosyalar = [...ses.tamponlar.entries()].map(([d, t]) => [d, t ? Math.round(t.duration * 1000) : null]);
  return { durum, dosyalar };
});
const cozulmeyen = sonuc.dosyalar.filter(([, t]) => !t);
// her türün her seçeneğini "Dinle" ile çal
const secimler = await sayfa.$$eval('[id^="de-ses-"]', (l) => l.map((s) => [s.id, s.options.length]));
let calinan = 0;
for (const [id, n] of secimler)
  for (let i = 0; i < n; i++) {
    await sayfa.select('#' + id, String(i));
    await sayfa.evaluate((id) => document.getElementById(id).closest('.ses-secim').querySelector('button').click(), id);
    await bekle(250);
    calinan++;
  }
const deneme = await sayfa.$('#de-sesler');
if (deneme) await deneme.screenshot({ path: path.join(cikti, 'ses-secim.png') }).catch(() => {});
console.log(JSON.stringify({ baglam: sonuc.durum, dosya: sonuc.dosyalar.length, cozulmeyen, secimler, calinan, hatalar }));
await tarayici.close();
sunucu.close();
if (sonuc.durum !== 'running' || cozulmeyen.length || hatalar.length || !calinan) process.exit(1);
