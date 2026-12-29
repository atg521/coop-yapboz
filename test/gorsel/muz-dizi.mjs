// Muz kabuğu, gerçek tarayıcıda (deneme modu): ikinci el elinin yanına kabuk koyar; bir parça tutup üstünden
// hızlıca geçince parça elinden kayar, kabuk gider. Sonra kendi kabuğunu koyarsın. Ekran görüntüleri:
// test/cikti/muz-*.png. DOKUNMA=1 telefon.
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
const bas = (id) => sayfa.evaluate((id) => document.getElementById(id).click(), id);
await sayfa.evaluate(() => {
  const h = window.__yapboz.oda.host;
  window.__olay = [];
  const ilk = h.olay.bind(h);
  h.olay = (ol) => {
    if (ol.tip === 'muz') window.__olay.push({ h: ol.h, o: ol.o, el: !!ol.el });
    return ilk(ol);
  };
});
// sağında boşluk olan bir gevşek parça
const p = await sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const d = o.oda.durum;
  const yb = d.yapboz;
  const k = o.kam;
  const ls = Object.entries(d.gruplar).filter(([, g]) => !g.o && g.t === null && g.p.length === 1 && g.p[0] < yb.adet);
  let en = null;
  for (const [gid, g] of ls) {
    const pid = g.p[0];
    const hx = (pid % yb.sutun) * yb.pw + yb.pw / 2;
    const hy = Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
    const a = (((g.a || 0) % 4) + 4) % 4;
    const [rx, ry] = a === 0 ? [hx, hy] : a === 1 ? [-hy, hx] : a === 2 ? [-hx, -hy] : [hy, -hx];
    const sx = (rx + g.x) * k.k + k.ox;
    const sy = (ry + g.y) * k.k + k.oy;
    if (sx < 60 || sx > o.w * 0.55 || sy < 120 || sy > o.h - 160) continue;
    if (!en || sx < en.sx) en = { gid: Number(gid), sx, sy, s: yb.s * k.k };
  }
  return en;
});
await elKoy(Math.round(p.sx), Math.round(p.sy));
await bekle(300);
await bas('de-muz');
await bekle(700);
const sonuc = {};
// parçayı tut, kabuğa doğru götür, üstünden hızlıca geç
if (D) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(p.sx), y: Math.round(p.sy), id: 1 }] });
  await bekle(350);
  await sayfa.screenshot({ path: path.join(cikti, `muz-${on}1-once.png`) });
  for (let i = 1; i <= 8; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(p.sx + (i * 3.2 * p.s) / 8), y: Math.round(p.sy), id: 1 }] });
    await bekle(25);
  }
  await bekle(150);
  sonuc.tutma = await sayfa.evaluate(() => window.__yapboz.oda.oturum.tutma);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
} else {
  await sayfa.mouse.move(Math.round(p.sx), Math.round(p.sy));
  await sayfa.mouse.down();
  await bekle(350);
  await sayfa.screenshot({ path: path.join(cikti, `muz-${on}1-once.png`) });
  await sayfa.mouse.move(Math.round(p.sx + 3.2 * p.s), Math.round(p.sy), { steps: 8 });
  await bekle(150);
  sonuc.tutma = await sayfa.evaluate(() => window.__yapboz.oda.oturum.tutma);
  await bekle(250);
  await sayfa.screenshot({ path: path.join(cikti, `muz-${on}2-kaydi.png`) });
  await sayfa.mouse.up();
}
await bekle(800);
if (D) await sayfa.screenshot({ path: path.join(cikti, `muz-${on}2-kaydi.png`) });
sonuc.muzlar = await sayfa.evaluate(() => Object.keys(window.__yapboz.oyun.oda.durum.muzlar).length);
// kendi kabuğun
await bas('d-muz');
await bekle(200);
await elKoy(Math.round(p.sx), Math.round(p.sy + 2 * p.s));
if (!D) {
  await sayfa.mouse.down();
  await bekle(80);
  await sayfa.mouse.up();
}
await bekle(600);
await sayfa.screenshot({ path: path.join(cikti, `muz-${on}3-kendi.png`) });
// koyduğun yerde kıpırdarken kaymaz; uzaklaşıp boş elle hızla geri geçince elin kayar
const kendiX = Math.round(p.sx);
const kendiY = Math.round(p.sy + 2 * p.s);
await elKoy(kendiX + 6, kendiY);
await bekle(300);
await elKoy(kendiX, kendiY + 4 * p.s);
await bekle(300);
sonuc.koyanKaydi = await sayfa.evaluate(() => window.__olay.filter((x) => x.h === 'kaydi').length);
await elKoy(kendiX - 3 * p.s, kendiY);
await bekle(200);
if (D) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(kendiX - 3 * p.s), y: kendiY, id: 1 }] });
  for (let i = 1; i <= 8; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(kendiX - 3 * p.s + (i * 6 * p.s) / 8), y: kendiY, id: 1 }] });
    await bekle(25);
  }
} else {
  for (let i = 1; i <= 8; i++) {
    await sayfa.mouse.move(Math.round(kendiX - 3 * p.s + (i * 6 * p.s) / 8), kendiY);
    await bekle(25);
  }
}
await bekle(120);
await sayfa.screenshot({ path: path.join(cikti, `muz-${on}4-el.png`) });
if (D) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await bekle(500);
sonuc.olaylar = await sayfa.evaluate(() => window.__olay);
sonuc.dugme = await sayfa.evaluate(() => !document.getElementById('d-muz').hidden);
console.log(JSON.stringify({ ...sonuc, hatalar }));
await tarayici.close();
sunucu.close();
const iyi = sonuc.olaylar.filter((x) => x.h === 'koy').length === 2 && sonuc.olaylar.some((x) => x.h === 'kaydi' && !x.el) && sonuc.koyanKaydi === 1 && sonuc.olaylar.some((x) => x.h === 'kaydi' && x.el) && sonuc.tutma === null && !sonuc.dugme && !hatalar.length;
if (!iyi) process.exit(1);
