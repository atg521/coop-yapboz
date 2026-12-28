// Hızlı tekrar, gerçek tarayıcıda (deneme modu): birkaç parça fareyle ve ikinci elle taşınır, yapboz biter;
// biraz sonra tekrar kendiliğinden oynar (Bitti yazısı gizli), Geç ile durur, "Tekrarı izle" ile yeniden
// başlar ve sonunda kendiliğinden biter. Ekran görüntüleri: test/cikti/tekrar-*.png. DOKUNMA=1 telefon.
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
const ekran = (ad) => sayfa.screenshot({ path: path.join(cikti, `tekrar-${on}${ad}.png`) });
// ekrandaki bir gevşek parçanın ortası
const parcaYeri = (i) =>
  sayfa.evaluate((i) => {
    const o = window.__yapboz.oyun;
    const d = o.oda.durum;
    const yb = d.yapboz;
    const k = o.kam;
    const ls = Object.entries(d.gruplar).filter(([, g]) => !g.o && g.t === null && g.p.length === 1);
    const [gid, g] = ls[i % ls.length];
    const pid = g.p[0];
    const hx = (pid % yb.sutun) * yb.pw + yb.pw / 2;
    const hy = Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
    const a = ((g.a || 0) % 4 + 4) % 4;
    const [rx, ry] = a === 0 ? [hx, hy] : a === 1 ? [-hy, hx] : a === 2 ? [-hx, -hy] : [hy, -hx];
    return { gid: Number(gid), sx: (rx + g.x) * k.k + k.ox, sy: (ry + g.y) * k.k + k.oy, tx: (hx * k.k + k.ox), ty: (hy * k.k + k.oy) };
  }, i);
const surukle = async (p, x, y) => {
  if (D) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(p.sx), y: Math.round(p.sy), id: 1 }] });
    await bekle(250);
    for (let i = 1; i <= 25; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(p.sx + ((x - p.sx) * i) / 25), y: Math.round(p.sy + ((y - p.sy) * i) / 25), id: 1 }] });
      await bekle(40);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await sayfa.mouse.move(Math.round(p.sx), Math.round(p.sy), { steps: 8 });
    await bekle(150);
    await sayfa.mouse.down();
    await bekle(250);
    await sayfa.mouse.move(Math.round(x), Math.round(y), { steps: 25 });
    await bekle(150);
    await sayfa.mouse.up();
  }
  await bekle(900);
};
// birkaç parça taşınır (biri doğru yerine), ikinci el de bir parça tutup bırakır
for (let i = 0; i < 3; i++) {
  const p = await parcaYeri(i * 7);
  if (i === 0) await surukle(p, p.tx, p.ty);
  else await surukle(p, W / 2 + (i - 1.5) * 60, 300 + i * 30);
}
await bas('de-gel');
await bekle(1500);
await bas('de-tut');
await bekle(1500);
await elKoy(W * 0.7, 200);
await bekle(1500);
await bas('de-birak');
await bekle(1500);
// bitir: parçalar sekizer sekizer yerine (gerçek oyun gibi yavaş yavaş dolsun), en son hepsi
for (let i = 0; i < 8; i++) {
  await sayfa.evaluate(() => {
    const h = window.__yapboz.oda.host;
    const d = h.durum;
    const ls = Object.entries(d.gruplar).filter(([, g]) => !g.o && g.t === null).map(([k]) => Number(k));
    h.olay({ tip: 'yerlestir', gruplar: ls.slice(0, 8) });
  });
  await bekle(1300);
}
await sayfa.evaluate(() => {
  const h = window.__yapboz.oda.host;
  const kalan = h.sonaGetir();
  if (kalan !== null) h.olay({ tip: 'yerlestir', gruplar: [kalan] });
  if (h.durum.asama !== 'bitti') h.olay({ tip: 'asama', asama: 'bitti' });
});
const durum = () =>
  sayfa.evaluate(() => {
    const o = window.__yapboz.oyun;
    const d = o.oda.durum;
    return { asama: d.asama, kare: d.tekrar ? d.tekrar.kare.length : 0, boy: d.tekrar ? JSON.stringify(d.tekrar).length : 0, eller: d.tekrar ? Math.max(...d.tekrar.kare.map((k) => k.e.filter(Boolean).length)) : 0, oynuyor: !!o.tekrar, cubuk: !document.getElementById('tekrar-cubuk').hidden, kaplama: !document.getElementById('kaplama').hidden, izle: !document.getElementById('kaplama-tekrar').hidden };
  });
const sonuc = {};
await bekle(1500);
sonuc.bitince = await durum();
await bekle(AYARLAR_BEKLE());
sonuc.basladi = await durum();
// oynarken kare süreleri (oyunu yavaşlatmasın)
await sayfa.evaluate(() => {
  window.__kare = [];
  let son = performance.now();
  const f = (t) => {
    window.__kare.push(t - son);
    son = t;
    if (window.__kare.length < 240) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
});
const ilerleme = () => sayfa.evaluate(() => parseFloat(document.getElementById('tekrar-ilerleme').style.width) || 0);
for (const [oran, ad] of [[25, '1-basta'], [55, '2-ortada'], [85, '3-sonlara']]) {
  while ((await ilerleme()) < oran) await bekle(60);
  await ekran(ad);
}
sonuc.kareMs = await sayfa.evaluate(() => {
  const k = window.__kare.slice(5).sort((a, b) => a - b);
  return { orta: Math.round(k[Math.floor(k.length / 2)]), en: Math.round(k[k.length - 1]) };
});
// Geç
await bas('tekrar-gec');
await bekle(500);
sonuc.gecince = await durum();
await ekran('4-gecince');
// yeniden izle, sonuna kadar
await bas('kaplama-tekrar');
await bekle(500);
sonuc.yeniden = await durum();
await bekle(24000);
sonuc.bitince2 = await durum();
console.log(JSON.stringify({ ...sonuc, hatalar }));
await tarayici.close();
sunucu.close();
function AYARLAR_BEKLE() {
  return 4000;
}
const iyi = sonuc.bitince.asama === 'bitti' && sonuc.bitince.kare >= 4 && !sonuc.bitince.kaplama && sonuc.basladi.oynuyor && sonuc.basladi.cubuk && !sonuc.basladi.kaplama && !sonuc.gecince.oynuyor && sonuc.gecince.kaplama && sonuc.gecince.izle && sonuc.yeniden.oynuyor && !sonuc.bitince2.oynuyor && sonuc.bitince2.kaplama && !hatalar.length;
if (!iyi) process.exit(1);
