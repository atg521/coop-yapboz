// Kaplumbağa, gerçek tarayıcıda (deneme modu): masaya gelir, el yavaşça yaklaşınca olduğu yerde kabuğuna
// çekilir, kaçmaz; el uzaklaşınca biraz sonra çıkar ve yürür. Yakın ekran görüntüleri: test/cikti/kaplumbaga-*.png.
// DOKUNMA=1 telefon gibi dokunmatik ve dar ekran.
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
  window.__sinekOlay = [];
  const ilk = h.olay.bind(h);
  h.olay = (ol) => {
    if (ol.tip === 'sinek') window.__sinekOlay.push({ h: ol.h, an: Math.round(h.saat()) });
    return ilk(ol);
  };
  // deneme modunun ikinci eli masanın uzağına alınır (kaplumbağa ondan çekinmesin)
  const m = h.durum.yapboz.masa;
  const ik = window.__yapboz.deneme;
  ik.el.durdur && ik.el.durdur();
  ik.ikinci.oturum.elHareket(m.x + m.w * 3, m.y + m.h * 3);
  h.sinekGetir(true, 'kaplumbaga');
});
const durum = () => sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const h = window.__yapboz.oda.host;
  const sn = h.sinek;
  if (!sn) return { yok: true };
  const p = h.sinekSimdi(sn, h.saat());
  const k = o.kam;
  return { saklandi: !!sn.saklandi, sx: p.x * k.k + k.ox, sy: p.y * k.k + k.oy, elBoyu: o.elBoyu };
});
const kare = async (ad, s, r = 110) => sayfa.screenshot({ path: path.join(cikti, `kaplumbaga-${on}${ad}.png`), clip: { x: Math.max(0, s.sx - r), y: Math.max(0, s.sy - r), width: 2 * r, height: 2 * r, scale: 3 } });
await bekle(9000);
let s = await durum();
const sonuc = {};
await kare('1-yuruyor', s);
// el kaplumbağanın yanına gelir (bilgisayarda yavaşça, telefonda dokunarak)
const ex = Math.round(s.sx + 1.1 * s.elBoyu);
const ey = Math.round(s.sy + 0.2 * s.elBoyu);
if (D) await elKoy(ex, ey);
else {
  const bx = ex + 4 * s.elBoyu;
  for (let i = 0; i <= 40; i++) {
    await sayfa.mouse.move(Math.round(bx + (ex - bx) * (i / 40)), ey);
    await bekle(30);
  }
}
await bekle(1500);
s = await durum();
sonuc.saklandi = s.saklandi;
await kare('2-kabukta', s);
await bekle(4000);
sonuc.hala = (await durum()).saklandi;
// el uzaklaşır
await elKoy(Math.round(Math.min(W - 20, Math.max(20, s.sx - 4 * s.elBoyu))), Math.round(Math.max(20, s.sy - 4 * s.elBoyu)));
await bekle(4500);
s = await durum();
sonuc.cikti = !s.yok && !s.saklandi;
await bekle(3000);
await kare('3-cikti', await durum());
sonuc.olaylar = await sayfa.evaluate(() => window.__sinekOlay);
console.log(JSON.stringify({ ...sonuc, hatalar }));
await tarayici.close();
sunucu.close();
if (!sonuc.saklandi || !sonuc.hala || !sonuc.cikti || sonuc.olaylar.some((x) => x.h === 'kac' || x.h === 'kon') || hatalar.length) process.exit(1);
