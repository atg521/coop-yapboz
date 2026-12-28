// Kaplumbağa kargo, gerçek tarayıcıda (deneme modu): bir parça tutulup kaplumbağanın sırtına bırakılır,
// kaplumbağa onu ağır ağır ikinci elin önüne götürür. Yakın ekran görüntüleri: test/cikti/kargo-*.png.
// Yalnız bilgisayar görünümü (fareyle).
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
    if (ol.tip === 'sinek' || ol.tip === 'birakildi') window.__olay.push({ tip: ol.tip, h: ol.h, g: ol.g, kargo: ol.kargo, an: Math.round(h.saat()) });
    return ilk(ol);
  };
  // ikinci el masanın sağ alt köşesinde durur
  const m = h.durum.yapboz.masa;
  const ik = window.__yapboz.deneme;
  ik.el.durdur && ik.el.durdur();
  ik.ikinci.oturum.elHareket(m.x + m.w * 0.85, m.y + m.h * 0.8);
  h.sinekGetir(true, 'kaplumbaga');
});
const ekran = (x, y) => sayfa.evaluate((x, y) => { const k = window.__yapboz.oyun.kam; return [x * k.k + k.ox, y * k.k + k.oy]; }, x, y);
const durum = () => sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const h = window.__yapboz.oda.host;
  const sn = h.sinek;
  if (!sn) return { yok: true };
  const p = h.sinekSimdi(sn, h.saat());
  const k = o.kam;
  return { sx: p.x * k.k + k.ox, sy: p.y * k.k + k.oy, elBoyu: o.elBoyu, kargo: !!sn.kargo, saklandi: !!sn.saklandi };
});
await bekle(8000);
// kaplumbağaya en yakın gevşek tek parça
const p = await sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const h = window.__yapboz.oda.host;
  const d = h.durum;
  const yb = d.yapboz;
  const ky = h.sinekSimdi(h.sinek, h.saat());
  let en = null;
  for (const [k, g] of Object.entries(d.gruplar)) {
    if (g.o || g.p.length !== 1 || g.t !== null) continue;
    const pid = g.p[0];
    const kp = o.sahne.konumlar.get(Number(k)) || g;
    const x = kp.x + (pid % yb.sutun) * yb.pw + yb.pw / 2;
    const y = kp.y + Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
    if ((g.a || 0) !== 0) continue;
    const l = Math.hypot(x - ky.x, y - ky.y);
    if (!en || l < en.l) en = { g: Number(k), x, y, l };
  }
  return en;
});
const [px, py] = await ekran(p.x, p.y);
await sayfa.mouse.move(px, py);
await bekle(200);
await sayfa.mouse.down();
await bekle(300);
// parçayı yavaşça kaplumbağanın üstüne götür
let s = await durum();
for (let tur = 0; tur < 3; tur++) {
  const [ax, ay] = [px + (s.sx - px) * (tur === 0 ? 0 : 1), py + (s.sy - py) * (tur === 0 ? 0 : 1)];
  s = await durum();
  for (let i = 1; i <= 25; i++) {
    await sayfa.mouse.move(Math.round(ax + (s.sx - ax) * (i / 25)), Math.round(ay + (s.sy - ay) * (i / 25)));
    await bekle(30);
  }
}
// son bir kez kaplumbağanın bulunduğu yere
s = await durum();
await sayfa.mouse.move(Math.round(s.sx), Math.round(s.sy));
await bekle(250);
const birakmaAni = await sayfa.evaluate(() => {
  const h = window.__yapboz.oda.host;
  const ben = window.__yapboz.oyun.ben;
  const p = h.sinekSimdi(h.sinek, h.saat());
  const e = h.elSon(ben);
  return { uzak: Math.hypot(e.x - p.x, e.y - p.y) / h.durum.yapboz.s, h: h.sinek.hareket && h.sinek.hareket.h };
});
await sayfa.mouse.up();
await bekle(200);
// el uzaklaşır
await sayfa.mouse.move(30, 300);
const sonuc = { g: p.g, birakmaAni };
s = await durum();
sonuc.hemenTasiyor = s.kargo; // kabuğundaysa önce çıkar
// ipucu yazısı görüntüyü kapatmasın
await sayfa.addStyleTag({ content: '#ipucu,.ipucu{display:none!important}' });
await bekle(1500);
s = await durum();
await sayfa.screenshot({ path: path.join(cikti, 'kargo-1-sirtta.png'), clip: { x: Math.max(0, s.sx - 90), y: Math.max(0, s.sy - 90), width: 180, height: 180, scale: 3 } });
await sayfa.screenshot({ path: path.join(cikti, 'kargo-2-yolda.png') });
for (let i = 0; i < 40 && (await durum()).kargo; i++) await bekle(500);
s = await durum();
sonuc.vardi = !s.kargo;
await bekle(600);
await sayfa.screenshot({ path: path.join(cikti, 'kargo-3-vardi.png'), clip: { x: Math.max(0, s.sx - 160), y: Math.max(0, s.sy - 160), width: 320, height: 320, scale: 2 } });
sonuc.olaylar = await sayfa.evaluate(() => window.__olay);
console.log(JSON.stringify({ ...sonuc, hatalar }));
await tarayici.close();
sunucu.close();
if (!sonuc.olaylar.some((x) => x.h === 'tasi') || !sonuc.vardi || !sonuc.olaylar.some((x) => x.tip === 'birakildi' && x.kargo) || hatalar.length) process.exit(1);
