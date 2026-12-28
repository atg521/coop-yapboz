// Karınca (TUR=ugur: uğur böceği) ele tırmanır, gerçek tarayıcıda (deneme modu): elin yavaşça yaklaşınca karınca kaçar; el
// karıncanın yakınında kıpırdamadan durunca karınca yürüyüp parmağından eline çıkar; el hızlı oynayınca iner.
// Yakın ekran görüntüleri: test/cikti/<tür>-*.png. DOKUNMA=1 telefon gibi dokunmatik ve dar ekran.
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
const TUR = process.env.TUR || 'karinca'; // TUR=ugur: uğur böceği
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
await elKoy(Math.round(W * 0.15), 120);
await sayfa.evaluate((tur) => {
  const h = window.__yapboz.oda.host;
  window.__sinekOlay = [];
  const ilk = h.olay.bind(h);
  h.olay = (ol) => {
    if (ol.tip === 'sinek') window.__sinekOlay.push({ h: ol.h, o: ol.o, an: Math.round(h.saat()) });
    return ilk(ol);
  };
  // deneme modunun ikinci eli kıpırdamadan duruyor; karınca ona tırmanmasın diye masanın uzağına alınır
  const m = h.durum.yapboz.masa;
  const ik = window.__yapboz.deneme;
  ik.el.durdur && ik.el.durdur();
  ik.ikinci.oturum.elHareket(m.x + m.w * 3, m.y + m.h * 3);
  h.sinekGetir(true, tur);
}, TUR);
const durum = () => sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const h = window.__yapboz.oda.host;
  const sn = h.sinek;
  if (!sn) return { yok: true };
  const p = h.sinekSimdi(sn, h.saat());
  const k = o.kam;
  return { el: sn.el ?? null, sx: p.x * k.k + k.ox, sy: p.y * k.k + k.oy, elBoyu: o.elBoyu, hareketBitti: h.saat() >= sn.hareketBitis };
});
await bekle(4500);
let s = await durum();
const sonuc = { adimlar: [] };
// el karıncanın 2 el boyu yanına konur ve kıpırdamaz
// masanın ortasına doğru, karıncadan 2 el boyu öte
const orta = await sayfa.evaluate(() => { const o = window.__yapboz.oyun; const m = o.oda.durum.yapboz.masa; const k = o.kam; return [(m.x + m.w / 2) * k.k + k.ox, (m.y + m.h / 2) * k.k + k.oy]; });
const ux = orta[0] - s.sx;
const uy = orta[1] - s.sy;
const ul = Math.hypot(ux, uy) || 1;
const ex = Math.round(s.sx + (ux / ul) * 2 * s.elBoyu);
const ey = Math.round(s.sy + (uy / ul) * 2 * s.elBoyu);
await elKoy(ex, ey);
let tirmandi = false;
for (let i = 0; i < 40 && !tirmandi; i++) {
  await bekle(400);
  s = await durum();
  sonuc.adimlar.push(s.yok ? '-' : s.el ? 'el' : 'masa');
  if (s.el) tirmandi = true;
  if (i === 3) await sayfa.screenshot({ path: path.join(cikti, `${TUR}-${on}1-yuruyor.png`), clip: { x: Math.max(0, ex - 170), y: Math.max(0, ey - 170), width: 340, height: 340, scale: 2 } });
}
sonuc.tirmandi = tirmandi;
await bekle(3500);
await sayfa.screenshot({ path: path.join(cikti, `${TUR}-${on}2-elde.png`), clip: { x: Math.max(0, ex - 130), y: Math.max(0, ey - 130), width: 260, height: 260, scale: 3 } });
await bekle(2000);
await sayfa.screenshot({ path: path.join(cikti, `${TUR}-${on}3-elde.png`), clip: { x: Math.max(0, ex - 130), y: Math.max(0, ey - 130), width: 260, height: 260, scale: 3 } });
// el hızlı oynar (telefonda başka yere dokunur): karınca iner
// telefonda boş masada sürükleme masayı kaydırır, el yerinde kalır: el başka yere dokunarak taşınır
if (D) {
  await elKoy(ex > W / 2 ? ex - 150 : ex + 150, ey > 390 ? ey - 120 : ey + 120);
} else
  for (let i = 1; i <= 12; i++) {
    await sayfa.mouse.move(ex - i * 30, ey + i * 10);
    await bekle(16);
  }
await bekle(1200);
s = await durum();
sonuc.hizliSonra = s.yok ? '-' : s.el ? 'el' : 'masa';
await sayfa.screenshot({ path: path.join(cikti, `${TUR}-${on}4-indi.png`) });
sonuc.olaylar = await sayfa.evaluate(() => window.__sinekOlay);
console.log(JSON.stringify({ ...sonuc, hatalar }));
await tarayici.close();
sunucu.close();
if (!sonuc.tirmandi || sonuc.hizliSonra !== 'masa' || hatalar.length) process.exit(1);
