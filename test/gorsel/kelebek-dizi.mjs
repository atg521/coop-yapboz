// Kelebek ele konar, gerçek tarayıcıda (deneme modu): el masada kıpırdamadan durunca kelebek gelip elin
// sırtına ya da parmağına konar, el yavaş giderken elde kalır, el hızlı oynayınca uçar. Yakın ekran görüntüleri:
// test/cikti/kelebek-*.png. DOKUNMA=1 telefon gibi dokunmatik ve dar ekran.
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
if (D) await sayfa.addStyleTag({ content: '#deneme-paneli{display:none!important}' });
const on = D ? 'telefon-' : '';
const cdp = D ? await sayfa.target().createCDPSession() : null;
const durum = () => sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const sn = o.oda.durum.sinek;
  const h = window.__yapboz.oda.host;
  return { sinek: sn, el: h && h.sinek ? h.sinek.el : undefined, ben: o.ben };
});
// eli masanın ortasına koy, kıpırdatmadan bırak
const W = D ? 390 : 1200;
const ex = Math.round(W * (D ? 0.55 : 0.5));
const ey = D ? 430 : 400;
if (D) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: ex, y: ey, id: 1 }] });
else await sayfa.mouse.move(ex, ey);
await bekle(400);
if (D) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await sayfa.evaluate(() => {
  const h = window.__yapboz.oda.host;
  window.__sinekOlay = [];
  const ilk = h.olay.bind(h);
  h.olay = (ol) => {
    if (ol.tip === 'sinek') window.__sinekOlay.push({ h: ol.h, o: ol.o, an: Math.round(h.saat()) });
    return ilk(ol);
  };
  const kalk = h.eldenKalk.bind(h);
  h.eldenKalk = (sn, oid, git) => {
    const g = h.elGecmis.get(oid) || [];
    const ben = window.__yapboz.oyun.ben;
    window.__sinekOlay.push({ kalk: oid === ben ? 'ben' : oid, git: !!git, son: g.slice(-3).map((x) => [Math.round(x.ts), Math.round(x.x), Math.round(x.y)]), boy: Math.round(h.elBoyuAl(oid)), simdi: Math.round(h.saat()) });
    return kalk(sn, oid, git);
  };
  h.sinekGetir(true, 'kelebek');
});
const sonuc = { adimlar: [] };
let konmus = false;
for (let i = 0; i < 60 && !konmus; i++) {
  await bekle(500);
  const s = await durum();
  sonuc.adimlar.push(s.el === undefined ? '-' : s.el === null ? 'masa' : 'el');
  if (s.el) konmus = true;
  if (i === 4) await sayfa.screenshot({ path: path.join(cikti, `kelebek-${on}1-masada.png`) });
}
sonuc.kondu = konmus;
await bekle(2200);
const bolge = (x, y, r) => [Math.max(0, x - r), Math.max(0, y - r), Math.min(W, x + r), y + r];
await sayfa.screenshot({ path: path.join(cikti, `kelebek-${on}2-elde.png`) });
sonuc.yon = await sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const n = o.sahne.canli && o.sahne.canli.nokta(o.ben);
  const k = o.sinek;
  return { n: n && { sirt: n.sirt.map(Math.round), ileri: +n.ileri.toFixed(2), parmakYon: +n.parmakYon.toFixed(2) }, yer: k.ad.yer, aci: k.ad.aci, yon: +(k.sonYon || 0).toFixed(2) };
});
await sayfa.screenshot({ path: path.join(cikti, `kelebek-${on}2-elde-yakin.png`), clip: (() => { const [x0, y0, x1, y1] = bolge(ex, ey + 40, D ? 110 : 170); return { x: x0, y: y0, width: x1 - x0, height: y1 - y0, scale: 2 }; })() });
// el yavaş gider: kelebek elle gelir
// (gerçek fare gibi küçük adımlarla: saniyede ~40 px)
for (let i = 1; i <= 60; i++) {
  if (!D) await sayfa.mouse.move(ex + i, ey + i * 0.4);
  await bekle(25);
}
await bekle(300);
sonuc.yavasSonra = (await durum()).el ? 'el' : 'masa';
await sayfa.screenshot({ path: path.join(cikti, `kelebek-${on}3-yavas.png`), clip: (() => { const [x0, y0, x1, y1] = bolge(ex + 60, ey + 64, D ? 110 : 170); return { x: x0, y: y0, width: x1 - x0, height: y1 - y0, scale: 2 }; })() });
// el hızlı oynar: kelebek uçar
if (D) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: ex, y: ey, id: 1 }] });
  for (let i = 1; i <= 6; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: ex - i * 30, y: ey - i * 10, id: 1 }] });
    await bekle(40);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
} else
  for (let i = 1; i <= 10; i++) {
    await sayfa.mouse.move(ex + 60 - i * 40, ey + 24 - i * 8);
    await bekle(16);
  }
await bekle(1000);
sonuc.hizliSonra = (await durum()).el ? 'el' : 'masa';
await sayfa.screenshot({ path: path.join(cikti, `kelebek-${on}4-ucuyor.png`) });
sonuc.olaylar = await sayfa.evaluate(() => window.__sinekOlay);
console.log(JSON.stringify({ ...sonuc, hatalar }));
await tarayici.close();
sunucu.close();
if (!sonuc.kondu || sonuc.hizliSonra !== 'masa' || hatalar.length) process.exit(1);
