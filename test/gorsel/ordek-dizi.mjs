// Lastik ördek, gerçek tarayıcıda (deneme modu): masaya düşer, üstüne basınca sıkılır (ve öter), parçayı
// tutmaz. Yakın ekran görüntüleri: test/cikti/ordek-*.png. DOKUNMA=1 telefon gibi dokunmatik ve dar ekran.
// Ses çalındı mı: ses.cal sayılır (sesin kendisi kulakla dinlenmez).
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
await sayfa.setViewport(process.env.DOKUNMA ? { width: 390, height: 780, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { width: 1200, height: 760 });
const hatalar = [];
sayfa.on('pageerror', (e) => hatalar.push(e.message));
sayfa.on('console', (m) => m.type() === 'error' && hatalar.push(m.text()));
await sayfa.goto(`http://127.0.0.1:${port}/#deneme`);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
await sayfa.waitForFunction(() => window.__yapboz && window.__yapboz.oyun && window.__yapboz.oyun.sahne.canli, { timeout: 15000 });
await bekle(1500);
const D = !!process.env.DOKUNMA;
// telefonda deneme paneli masayı kapatıyor: görüntü için gizlenir (oyunda bu panel yok)
await sayfa.addStyleTag({ content: '#deneme-paneli{display:none!important}' });
const on = D ? 'telefon-' : '';
const cdp = D ? await sayfa.target().createCDPSession() : null;
const W = D ? 390 : 1200;
const elKoy = async (x, y) => {
  if (D) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    await bekle(120);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else await sayfa.mouse.move(x, y);
};
// el önce masanın dışında, köşede
await elKoy(4, 4);
await sayfa.evaluate(() => {
  const h = window.__yapboz.oda.host;
  window.__olay = [];
  const ilk = h.olay.bind(h);
  h.olay = (ol) => {
    if (ol.tip === 'ordek') window.__olay.push({ h: ol.h, an: Math.round(h.saat()) });
    return ilk(ol);
  };
  h.ordekGetir(true);
});
const yer = () => sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const d = o.oda.durum;
  if (!d.ordek) return null;
  const k = o.kam;
  return { sx: d.ordek.x * k.k + k.ox, sy: d.ordek.y * k.k + k.oy, r: o.ordek.yaricap(d.yapboz.s) * k.k };
});
await bekle(250);
let p = await yer();
await sayfa.screenshot({ path: path.join(cikti, `ordek-${on}1-dusuyor.png`), clip: { x: Math.max(0, p.sx - 90), y: Math.max(0, p.sy - 150), width: 180, height: 220, scale: 3 } });
await bekle(1200);
await sayfa.screenshot({ path: path.join(cikti, `ordek-${on}2-masada.png`), clip: { x: Math.max(0, p.sx - 90), y: Math.max(0, p.sy - 90), width: 180, height: 180, scale: 3 } });
const sonuc = {};
await sayfa.evaluate(() => (window.__vak = 0));
// basış: ses çalma sayılır
await sayfa.evaluate(async () => {
  const m = await import('./js/ses/ses.js');
  const ses = m.ses || m.default;
  const ilk = ses.cal.bind(ses);
  ses.cal = (tur, ...a) => {
    if (tur === 'vak') window.__vak++;
    return ilk(tur, ...a);
  };
});
const tutmaOnce = await sayfa.evaluate(() => !!window.__yapboz.oda.oturum.tutma);
if (D) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(p.sx), y: Math.round(p.sy), id: 1 }] });
  await bekle(100);
  await sayfa.screenshot({ path: path.join(cikti, `ordek-${on}3-sikildi.png`), clip: { x: Math.max(0, p.sx - 90), y: Math.max(0, p.sy - 90), width: 180, height: 180, scale: 3 } });
  await bekle(150);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
} else {
  await sayfa.mouse.move(Math.round(p.sx), Math.round(p.sy));
  await bekle(200);
  await sayfa.mouse.down();
  await bekle(90);
  await sayfa.screenshot({ path: path.join(cikti, `ordek-${on}3-sikildi.png`), clip: { x: Math.max(0, p.sx - 90), y: Math.max(0, p.sy - 90), width: 180, height: 180, scale: 3 } });
  await bekle(250);
  await sayfa.mouse.up();
}
await bekle(500);
sonuc.tuttu = !tutmaOnce && (await sayfa.evaluate(() => !!window.__yapboz.oda.oturum.tutma));
sonuc.vak = await sayfa.evaluate(() => window.__vak);
// gider
await sayfa.evaluate(() => window.__yapboz.oda.host.ordekGit());
await bekle(1200);
sonuc.gitti = (await yer()) === null;
sonuc.olaylar = await sayfa.evaluate(() => window.__olay);
console.log(JSON.stringify({ ...sonuc, hatalar }));
await tarayici.close();
sunucu.close();
if (!sonuc.olaylar.some((x) => x.h === 'sik') || sonuc.tuttu || !sonuc.gitti || hatalar.length) process.exit(1);
