// Top, gerçek tarayıcıda (deneme modu): masaya gelir; bir parçayı üstüne bırakınca ikinci ele ateşler; boş eli
// üstünde tutunca eli fırlatır. Ekran görüntüleri: test/cikti/top-*.png. DOKUNMA=1 telefon. Ses: ses.cal sayılır.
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
await sayfa.evaluate(async () => {
  const h = window.__yapboz.oda.host;
  window.__olay = [];
  window.__ses = {};
  const ilk = h.olay.bind(h);
  h.olay = (ol) => {
    if (ol.tip === 'top') window.__olay.push({ h: ol.h, o: ol.o, k: ol.k, t: Math.round(h.saat()) });
    return ilk(ol);
  };
  const m = await import('./js/ses/ses.js');
  const ses = m.ses || m.default;
  const c = ses.cal.bind(ses);
  ses.cal = (tur, ...a) => {
    window.__ses[tur] = (window.__ses[tur] || 0) + 1;
    return c(tur, ...a);
  };
  h.topGetir(true);
});
await bekle(900);
const ekr = () =>
  sayfa.evaluate(() => {
    const o = window.__yapboz.oyun;
    const d = o.oda.durum;
    const k = o.kam;
    const yb = d.yapboz;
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
      if (sx < 40 || sy < 100 || sx > o.w - 40 || sy > o.h - 120) continue;
      const l = Math.hypot(rx + g.x - d.top.x, ry + g.y - d.top.y);
      if (!en || l < en.l) en = { gid: Number(gid), sx, sy, l };
    }
    return { p: en, tx: d.top.x * k.k + k.ox, ty: d.top.y * k.k + k.oy };
  });
let e = await ekr();
const sonuc = {};
// parçayı topun üstüne götür, bırak
const surukle = async (p, x, y) => {
  if (D) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(p.sx), y: Math.round(p.sy), id: 1 }] });
    await bekle(300);
    for (let i = 1; i <= 20; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(p.sx + ((x - p.sx) * i) / 20), y: Math.round(p.sy + ((y - p.sy) * i) / 20), id: 1 }] });
      await bekle(40);
    }
    await bekle(300);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await sayfa.mouse.move(Math.round(p.sx), Math.round(p.sy));
    await sayfa.mouse.down();
    await bekle(300);
    await sayfa.mouse.move(Math.round(x), Math.round(y), { steps: 20 });
    await bekle(300);
    await sayfa.mouse.up();
  }
};
await surukle(e.p, e.tx, e.ty);
await bekle(380);
await sayfa.screenshot({ path: path.join(cikti, `top-${on}1-atis.png`) });
await bekle(1500);
await sayfa.screenshot({ path: path.join(cikti, `top-${on}2-vardi.png`) });
// boş el topun üstünde
e = await ekr();
if (D) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(e.tx), y: Math.round(e.ty), id: 1 }] });
  for (let i = 0; i < 14; i++) {
    await bekle(80);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(e.tx + (i % 2)), y: Math.round(e.ty), id: 1 }] });
  }
} else {
  await sayfa.mouse.move(Math.round(e.tx), Math.round(e.ty), { steps: 6 });
  for (let i = 0; i < 14; i++) {
    await bekle(80);
    await sayfa.mouse.move(Math.round(e.tx + (i % 2)), Math.round(e.ty));
  }
}
await bekle(150);
await sayfa.screenshot({ path: path.join(cikti, `top-${on}3-el.png`) });
if (D) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await bekle(500);
sonuc.olaylar = await sayfa.evaluate(() => window.__olay);
sonuc.ses = await sayfa.evaluate(() => window.__ses);
sonuc.tutma = await sayfa.evaluate(() => !!window.__yapboz.oda.oturum.tutma);
console.log(JSON.stringify({ ...sonuc, hatalar }));
await tarayici.close();
sunucu.close();
const iyi = sonuc.olaylar.some((x) => x.h === 'atis') && sonuc.olaylar.some((x) => x.h === 'el') && sonuc.ses.topAtis >= 2 && !sonuc.tutma && !hatalar.length;
if (!iyi) process.exit(1);
