// Canlı elin hareketini gerçek tarayıcıda (WebGL) kare kare kaydeder: test/cikti/canli-el-*.png
// Çalıştırma: CHROMIUM_MODULLERI=/yol/node_modules node test/gorsel/canli-el-dizi.mjs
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
    if (o.tip === 'carpma') window.__carpmalar.push({ ...o, an: Math.round(performance.now()), s: window.__yapboz.oda.durum.yapboz.s });
  });
});
const sonuc = {};

// 1) hızlı sağa gidip durma: bilek geride kalır, yatar, durunca sallanıp oturur
await sayfa.mouse.move(420, 420);
await bekle(900);
await sayfa.evaluate(() => window.__kayitBasla('git-dur', 30, window.__yapboz.oyuncuId, 260, 220, null, true));
await bekle(60);
await surukle([420, 420], [800, 400], 220);
sonuc.gitDur = await kaydet('git-dur');

// 2) parça tutma: en yakın gevşek parçaya git, bas, sürükle, bırak
const parca = await sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const d = o.oda.oturum.durum;
  const kam = o.kam;
  for (const [gid, g] of Object.entries(d.gruplar)) {
    if (g.t !== null || g.p.length !== 1) continue;
    const k = o.sahne.konumlar && o.sahne.konumlar.get(Number(gid));
    if (!k) continue;
    const r = o.resimler && o.resimler[g.p[0]];
    void r;
    // parçanın ortası
    const yb = d.yapboz;
    const pg = yb.gen / yb.sutun;
    const pid = g.p[0];
    const sx = ((pid % yb.sutun) + 0.5) * pg;
    const sy = (Math.floor(pid / yb.sutun) + 0.5) * (yb.yuk / yb.satir);
    const x = (sx + k.x) * kam.k + kam.ox;
    const y = (sy + k.y) * kam.k + kam.oy;
    if (x > 360 && x < 1000 && y > 120 && y < 650) return { x, y };
  }
  return null;
});
if (parca) {
  await surukle([800, 400], [parca.x, parca.y], 300);
  await bekle(500);
  await sayfa.evaluate(() => window.__kayitBasla('tut', 30, window.__yapboz.oyuncuId, 260, 220));
  await bekle(30);
  await sayfa.mouse.down();
  await bekle(500);
  await surukle([parca.x, parca.y], [parca.x - 220, parca.y + 40], 260);
  sonuc.tut = await kaydet('tut');
  // 3) parça tutarken ikinci el vurur (4 tuşu)
  await bekle(400);
  await sayfa.keyboard.press('4');
  await sayfa.waitForFunction(() => { const s = window.__yapboz.oyun.sahne; const h = s.canli.uc('deneme-el'); const b = s.canli.uc(window.__yapboz.oyuncuId); return h && b && Math.hypot(h.x - b.x, h.y - b.y) < 260; }, { timeout: 8000 });
  await sayfa.evaluate(() => window.__kayitBasla('vurulma', 36, window.__yapboz.oyuncuId, 420, 300));
  sonuc.vurulma = await kaydet('vurulma');
  sonuc.carpmalar = await sayfa.evaluate(() => window.__carpmalar);
  await sayfa.mouse.up();
}
// 4) kare hızı
sonuc.kareHizi = await sayfa.evaluate(() => new Promise((ok) => {
  let n = 0;
  const t0 = performance.now();
  const f = () => {
    n++;
    if (performance.now() - t0 < 2000) requestAnimationFrame(f);
    else ok(n / 2);
  };
  requestAnimationFrame(f);
}));
// canlı elin bir karede harcadığı süre (iki el) ve eski elle kare hızı
sonuc.elSuresi = await sayfa.evaluate(() => new Promise((ok) => {
  const c = window.__yapboz.oyun.sahne.canli;
  const asil = c.ciz.bind(c);
  let top = 0;
  let n = 0;
  c.ciz = (...a) => {
    const t = performance.now();
    const r = asil(...a);
    top += performance.now() - t;
    n++;
    return r;
  };
  setTimeout(() => {
    c.ciz = asil;
    ok(Math.round((top / n) * 100) / 100);
  }, 2000);
}));
await sayfa.evaluate(() => (window.__yapboz.oyun.sahne.canliAcik = false));
sonuc.eskiKareHizi = await sayfa.evaluate(() => new Promise((ok) => {
  let n = 0;
  const t0 = performance.now();
  const f = () => {
    n++;
    if (performance.now() - t0 < 2000) requestAnimationFrame(f);
    else ok(n / 2);
  };
  requestAnimationFrame(f);
}));
fs.writeFileSync(path.join(cikti, 'canli-el-ozet.json'), JSON.stringify({ hatalar, carpmalar: sonuc.carpmalar, kareHizi: sonuc.kareHizi, eskiKareHizi: sonuc.eskiKareHizi, birElMs: sonuc.elSuresi }, null, 1));
console.log('hatalar:', hatalar.length ? hatalar : 'yok', ' kare/sn:', sonuc.kareHizi, ' eski elle:', sonuc.eskiKareHizi, ' bir el ms:', sonuc.elSuresi, ' parça:', !!parca);
await tarayici.close();
sunucu.close();
