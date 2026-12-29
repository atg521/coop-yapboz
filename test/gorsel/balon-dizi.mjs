// Balon, gerçek tarayıcıda (deneme modu): masaya iner, fare (ya da dokunma) ile vurulunca yükselir, sonra
// bırakılınca masaya değip patlar, yanındaki parçalar dağılır. Ekran görüntüleri: test/cikti/balon-*.png.
// DOKUNMA=1 telefon gibi dokunmatik ve dar ekran. Sesler: ses.cal sayılır (kulakla dinlenmez).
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
await elKoy(4, 4);
await sayfa.evaluate(async () => {
  const h = window.__yapboz.oda.host;
  window.__olay = [];
  window.__ses = {};
  const ilk = h.olay.bind(h);
  h.olay = (ol) => {
    if (ol.tip === 'balon') window.__olay.push({ h: ol.h, o: ol.o, n: ol.kaymalar ? ol.kaymalar.length : undefined });
    return ilk(ol);
  };
  const m = await import('./js/ses/ses.js');
  const ses = m.ses || m.default;
  const c = ses.cal.bind(ses);
  ses.cal = (tur, ...a) => {
    window.__ses[tur] = (window.__ses[tur] || 0) + 1;
    return c(tur, ...a);
  };
  h.balonGetir(true);
});
const yer = () =>
  sayfa.evaluate(() => {
    const o = window.__yapboz.oyun;
    if (!o.balon || o.balon.bitti(performance.now())) return null;
    const d = o.oda.durum;
    const k = o.kam;
    const yb = d.yapboz;
    const m = yb.masa;
    const p = 0.6 * yb.s;
    const g = o.balon.gorunen(performance.now(), yb.s, { x: m.x + p, y: m.y + p, w: m.w - 2 * p, h: m.h - 2 * p });
    return { sx: g.x * k.k + k.ox, sy: g.y * k.k + k.oy, r: g.r * k.k, h: g.h };
  });
const kirp = (p, ad, b = 3.2) => sayfa.screenshot({ path: path.join(cikti, `balon-${on}${ad}.png`), clip: { x: Math.max(0, p.sx - p.r * b), y: Math.max(0, p.sy - p.r * b), width: Math.min(W, p.r * 2 * b), height: p.r * 2 * b * 1.2 } });
await bekle(1200);
let p = await yer();
await kirp(p, '1-iniyor');
// alçalınca ele vurulur (eli balonun altından üstüne geçir)
const sonuc = { vurus: 0 };
for (let i = 0; i < 3; i++) {
  while ((p = await yer()) && p.h > 0.5) await bekle(60);
  if (!p) break;
  if (D) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(p.sx), y: Math.round(p.sy), id: 1 }] });
    await bekle(120);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await sayfa.mouse.move(Math.round(p.sx - p.r * 2), Math.round(p.sy + p.r * 1.5));
    await bekle(60);
    await sayfa.mouse.move(Math.round(p.sx), Math.round(p.sy), { steps: 6 });
  }
  if (i === 0) {
    await bekle(90);
    p = await yer();
    await kirp(p, '2-vuruldu');
    await sayfa.screenshot({ path: path.join(cikti, `balon-${on}tam.png`) });
  }
  await bekle(700);
  await elKoy(4, 4);
}
// artık bırakılır: düşer, patlar
await sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  window.__once = JSON.stringify(Object.fromEntries(Object.entries(o.oda.durum.gruplar).map(([k, g]) => [k, [g.x, g.y]])));
});
let son = null;
while ((p = await yer())) {
  son = p;
  await bekle(50);
}
await kirp(son, '3-patlarken', 4.5);
await bekle(800);
await kirp(son, '4-dagildi', 4.5);
sonuc.olaylar = await sayfa.evaluate(() => window.__olay);
sonuc.ses = await sayfa.evaluate(() => window.__ses);
sonuc.vurus = sonuc.olaylar.filter((x) => x.h === 'vur').length;
sonuc.tuttu = await sayfa.evaluate(() => !!window.__yapboz.oda.oturum.tutma);
console.log(JSON.stringify({ ...sonuc, hatalar }));
await tarayici.close();
sunucu.close();
if (sonuc.vurus < 2 || !sonuc.olaylar.some((x) => x.h === 'pat') || !sonuc.ses.balonPat || sonuc.tuttu || hatalar.length) process.exit(1);
