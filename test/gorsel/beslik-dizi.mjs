// Beşliği ve fırlatmayı gerçek tarayıcıda (WebGL) kare kare kaydeder: test/cikti/canli-el-beslik.png, -firlatma.png
// beşlik: ikinci el yanıma gelir, ben boş elle hızla ona doğru giderim. fırlatma: ikinci el bana parça atar.
// Çalıştırma: CHROMIUM_MODULLERI=/yol/node_modules node test/gorsel/beslik-dizi.mjs
// (puppeteer-core ve @sparticuz/chromium o klasörde kurulu olmalı; projeye eklenmedi, yalnız bu kontrol için)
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

const tip = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json', '.svg': 'image/svg+xml' };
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
await sayfa.setViewport({ width: 1200, height: 760 });
const hatalar = [];
sayfa.on('pageerror', (e) => hatalar.push(e.message));
sayfa.on('console', (m) => m.type() === 'error' && hatalar.push(m.text()));
await sayfa.goto(`http://127.0.0.1:${port}/#deneme`);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
await sayfa.waitForFunction(() => window.__yapboz && window.__yapboz.oyun && window.__yapboz.oyun.sahne.canli, { timeout: 15000 });
await bekle(1500);

// sayfada: her karede eli ortalayan bir kesit ve elin hali kaydedilir
await sayfa.evaluate(() => {
  window.__kayitBasla = (ad, n, oid, gen = 260, yuk = 220, sabit = null, izle = false) => {
    const tuval = document.getElementById('tuval');
    const dpr = tuval.width / tuval.clientWidth;
    const sut = 6;
    const sayfaT = document.createElement('canvas');
    sayfaT.width = gen * sut;
    sayfaT.height = yuk * Math.ceil(n / sut);
    const c = sayfaT.getContext('2d');
    c.fillStyle = '#fff';
    c.fillRect(0, 0, sayfaT.width, sayfaT.height);
    const kay = { ad, kareler: [], tuval: sayfaT, bitti: false };
    window.__kayit = kay;
    const t0 = performance.now();
    const sahne = window.__yapboz.oyun.sahne;
    let merkez = sabit;
    const adim = () => {
      const i = kay.kareler.length;
      if (i >= n) {
        kay.bitti = true;
        return;
      }
      const h = sahne.canli.uc(oid);
      if ((izle || !merkez) && h) merkez = { x: h.x, y: h.y };
      const m = merkez || { x: 600, y: 380 };
      const x = (i % sut) * gen;
      const y = Math.floor(i / sut) * yuk;
      c.drawImage(tuval, (m.x - gen / 2) * dpr, (m.y - yuk / 2) * dpr, gen * dpr, yuk * dpr, x, y, gen, yuk);
      c.fillStyle = 'rgba(0,0,0,0.7)';
      c.font = '12px sans-serif';
      c.fillText(`${i}  ${Math.round(performance.now() - t0)} ms`, x + 5, y + 14);
      c.strokeStyle = '#fff';
      c.strokeRect(x + 0.5, y + 0.5, gen - 1, yuk - 1);
      const oy = window.__yapboz.oyun;
      const el = (o) => {
        const e = (oy.sonEller || []).find((x) => x.oid === o);
        return e ? [Math.round(e.x), Math.round(e.y)] : null;
      };
      const ip = sahne.canli.hareketler.get(oid);
      kay.kareler.push(h ? {
        ben: el(window.__yapboz.oyuncuId),
        bot: el('deneme-el'),
        pat: oy.patlar.length,
        bekleyen: oy.temasBekleyen.length,
        isaret: ip ? Math.round(ip.parmak.index.acilar[1].y * 100) / 100 : null, t: Math.round(performance.now() - t0), ...Object.fromEntries(Object.entries(h).map(([k, v]) => [k, Math.round(v * 1000) / 1000])), enAz: sahne.canli.son && sahne.canli.son.enAz } : null);
      requestAnimationFrame(adim);
    };
    requestAnimationFrame(adim);
  };
});
async function kaydet(ad) {
  await sayfa.waitForFunction(() => window.__kayit && window.__kayit.bitti, { timeout: 30000 });
  const { url, kareler } = await sayfa.evaluate(() => ({ url: window.__kayit.tuval.toDataURL('image/png'), kareler: window.__kayit.kareler }));
  fs.writeFileSync(path.join(cikti, `canli-el-${ad}.png`), Buffer.from(url.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(cikti, `canli-el-${ad}.json`), JSON.stringify(kareler));
  return kareler;
}
// fareyi gerçek hızla götür (sure ms)
async function surukle(a, b, sure) {
  const t0 = Date.now();
  for (;;) {
    const k = Math.min(1, (Date.now() - t0) / sure);
    await sayfa.mouse.move(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k);
    if (k >= 1) break;
    await bekle(8);
  }
}
const ben = await sayfa.evaluate(() => window.__yapboz.oyuncuId);
await sayfa.evaluate(() => {
  window.__carpmalar = [];
  window.__yapboz.oda.dinle((o) => {
    if (o.tip === 'beslik' || o.tip === 'durtme' || o.tip === 'durduruldu' || (o.tip === 'birakildi' && o.firlat)) window.__carpmalar.push({ ...o, an: Math.round(performance.now()), s: window.__yapboz.oda.durum.yapboz.s });
  });
});
const sonuc = {};
const N = Number(process.env.KARE || 48);
// 1) beşlik
await sayfa.mouse.move(600, 420);
await bekle(800);
await sayfa.keyboard.press('1');
await bekle(2500);
const bot = await sayfa.evaluate(() => { const e = window.__yapboz.oyun.sonEller.find((x) => x.oid === 'deneme-el'); return { x: e.x, y: e.y }; });
const benE = await sayfa.evaluate((b) => { const e = window.__yapboz.oyun.sonEller.find((x) => x.oid === b); return { x: e.x, y: e.y }; }, ben);
const yon = [bot.x - benE.x, bot.y - benE.y];
const L = Math.hypot(...yon) || 1;
const bas = [bot.x - (yon[0] / L) * 260, bot.y - (yon[1] / L) * 260];
await surukle([600, 420], bas, 400);
await bekle(500);
await sayfa.evaluate((a) => window.__kayitBasla('beslik', a.n, window.__yapboz.oyuncuId, 300, 240, { x: a.x - 40, y: a.y }), { n: N, x: bot.x, y: bot.y });
await bekle(40);
await surukle(bas, [bot.x - (yon[0] / L) * 22, bot.y - (yon[1] / L) * 22], 130);
const beslik = await kaydet('beslik');
await bekle(1500);
// 2) fırlatma: ikinci el bana atar, kendi elim boş ve duruyor
await sayfa.mouse.move(820, 420);
await bekle(800);
await sayfa.keyboard.press('5');
await sayfa.waitForFunction(() => window.__carpmalar.some((c) => c.tip === 'birakildi'), { timeout: 20000 });
await sayfa.evaluate((n) => window.__kayitBasla('firlatma', n, window.__yapboz.oyuncuId, 520, 380, { x: 820, y: 420 }), N);
const firlatma = await kaydet('firlatma');
const olaylar = await sayfa.evaluate(() => window.__carpmalar);
console.log('olaylar', JSON.stringify(olaylar.map((c) => ({ tip: c.tip, o: c.o, dx: c.dx, an: c.an }))));
console.log('hatalar:', hatalar.length ? hatalar : 'yok', 'kare', beslik.length, firlatma.length);
await tarayici.close();
sunucu.close();
