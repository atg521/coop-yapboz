// Yapıştırıcı, gerçek tarayıcıda (deneme modu): ikinci el elinin yanındaki parçaya sürer; o parçayı tutunca
// eline yapışır, bırakınca da elinde kalır; ikinci el parçayı tutunca kurtulur ve parça bırakılır. Sonra kendi
// yapıştırıcını bir parçaya sürersin. Ekran görüntüleri: test/cikti/yapis-*.png. DOKUNMA=1 telefon.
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
const parca = () =>
  sayfa.evaluate(() => {
    const o = window.__yapboz.oyun;
    const d = o.oda.durum;
    const yb = d.yapboz;
    const k = o.kam;
    const ls = Object.entries(d.gruplar).filter(([, g]) => !g.o && g.t === null && g.p.length === 1 && g.p[0] < yb.adet);
    const [gid, g] = ls[3];
    const pid = g.p[0];
    const hx = (pid % yb.sutun) * yb.pw + yb.pw / 2;
    const hy = Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
    const a = (((g.a || 0) % 4) + 4) % 4;
    const [rx, ry] = a === 0 ? [hx, hy] : a === 1 ? [-hy, hx] : a === 2 ? [-hx, -hy] : [hy, -hx];
    return { gid: Number(gid), sx: (rx + g.x) * k.k + k.ox, sy: (ry + g.y) * k.k + k.oy };
  });
const hal = () =>
  sayfa.evaluate(() => {
    const o = window.__yapboz.oyun;
    const ot = o.oda.oturum;
    const d = o.oda.durum;
    return { tutma: ot.tutma ? ot.tutma.g : null, yp: ot.tutma && d.gruplar[ot.tutma.g] ? d.gruplar[ot.tutma.g].yp || null : null, ben: ot.oyuncuId, ipucu: document.getElementById('ipucu').hidden ? '' : document.getElementById('ipucu').textContent, dugme: !document.getElementById('d-yapis').hidden };
  });
const sonuc = {};
const p = await parca();
await elKoy(Math.round(p.sx), Math.round(p.sy));
await bekle(300);
await bas('de-yapis');
await bekle(400);
sonuc.surulen = await sayfa.evaluate((g) => window.__yapboz.oyun.oda.durum.gruplar[g].yz || null, p.gid);
// parçayı tut, sürükle, bırak
if (D) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(p.sx), y: Math.round(p.sy), id: 1 }] });
  await bekle(300);
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(p.sx + i * 4), y: Math.round(p.sy + i * 3), id: 1 }] });
    await bekle(30);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
} else {
  await sayfa.mouse.move(Math.round(p.sx), Math.round(p.sy));
  await sayfa.mouse.down();
  await bekle(300);
  await sayfa.mouse.move(Math.round(p.sx + 40), Math.round(p.sy + 30), { steps: 10 });
  await bekle(200);
  await sayfa.mouse.up();
}
await bekle(700);
sonuc.biraktiktan = await hal();
await sayfa.screenshot({ path: path.join(cikti, `yapis-${on}1-yapisti.png`) });
// el yapışık parçayla gezer (telefonda yeni dokunuşla sürükleyerek)
const once = await sayfa.evaluate((g) => { const o = window.__yapboz.oyun; const k = o.sahne.konumlar.get(g); return k ? [k.x, k.y] : null; }, p.gid);
if (D) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(p.sx + 40), y: Math.round(p.sy + 30), id: 2 }] });
  await bekle(80);
  for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(p.sx + 40 + i * 6), y: Math.round(p.sy + 30), id: 2 }] });
    await bekle(30);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
} else await sayfa.mouse.move(Math.round(p.sx + 112), Math.round(p.sy + 30), { steps: 12 });
await bekle(600);
const sonra = await sayfa.evaluate((g) => { const o = window.__yapboz.oyun; const k = o.sahne.konumlar.get(g); return k ? [k.x, k.y] : null; }, p.gid);
sonuc.gezdi = !!(once && sonra && Math.hypot(sonra[0] - once[0], sonra[1] - once[1]) > 20);
sonuc.gezince = await hal();
// ikinci el gelip parçayı tutar: kurtulur, parça bırakılır
await bas('de-gel');
await bekle(1500);
await bas('de-tut');
await bekle(1800);
sonuc.kurtulunca = await hal();
await sayfa.screenshot({ path: path.join(cikti, `yapis-${on}2-kurtuldu.png`) });
await bas('de-birak');
await bekle(800);
// kendi yapıştırıcın
const q = await parca();
await bas('d-yapis');
await bekle(200);
sonuc.secerken = await hal();
await elKoy(Math.round(q.sx), Math.round(q.sy));
if (!D) {
  await sayfa.mouse.down();
  await bekle(80);
  await sayfa.mouse.up();
}
await bekle(500);
sonuc.kendi = { yz: await sayfa.evaluate((g) => window.__yapboz.oyun.oda.durum.gruplar[g].yz || null, q.gid), ...(await hal()) };
console.log(JSON.stringify({ ...sonuc, hatalar }));
await tarayici.close();
sunucu.close();
const iyi = sonuc.surulen && sonuc.biraktiktan.tutma === p.gid && sonuc.biraktiktan.yp && sonuc.gezdi && sonuc.kurtulunca.tutma === null && sonuc.kendi.yz === sonuc.kendi.ben && !sonuc.kendi.dugme && !hatalar.length;
if (!iyi) process.exit(1);
