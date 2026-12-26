// Paylaşılmış parçaları deneme modunda gerçek tarayıcıda (WebGL) yoklar: masanın tamamı (koyu parçalar
// arkadaşın, sağda), arkadaşın parçasına basınca olan (kare kare), ikinci elin yalnız kendi parçasını tutması,
// sahibi tutarken arkadaşın ikinci el olarak tutunması. Çıktı: test/cikti/paylasim-*.png
// Çalıştırma: CHROMIUM_MODULLERI=/yol/node_modules node test/gorsel/paylasim-dizi.mjs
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

// aralıklı kare kaydı: merkez her karede verilen işlevle (el ya da sabit nokta)
await sayfa.evaluate(() => {
  window.__kaydet = (n, aralik, merkezAd, gen = 300, yuk = 240) =>
    new Promise((ok) => {
      const tuval = document.getElementById('tuval');
      const dpr = tuval.width / tuval.clientWidth;
      const sut = 6;
      const s = document.createElement('canvas');
      s.width = gen * sut;
      s.height = yuk * Math.ceil(n / sut);
      const c = s.getContext('2d');
      c.fillStyle = '#fff';
      c.fillRect(0, 0, s.width, s.height);
      const t0 = performance.now();
      let i = 0;
      let son = -1e9;
      const oy = window.__yapboz.oyun;
      const adim = () => {
        const t = performance.now();
        if (t - son >= aralik) {
          son = t;
          let m = { x: 600, y: 380 };
          if (typeof merkezAd === 'object') m = merkezAd;
          else {
            const e = (oy.sonEller || []).find((q) => q.oid === merkezAd);
            if (e) m = { x: e.x, y: e.y };
          }
          const x = (i % sut) * gen;
          const y = Math.floor(i / sut) * yuk;
          c.drawImage(tuval, (m.x - gen / 2) * dpr, (m.y - yuk / 2) * dpr, gen * dpr, yuk * dpr, x, y, gen, yuk);
          c.fillStyle = 'rgba(0,0,0,0.75)';
          c.font = '12px sans-serif';
          const e = (oy.sonEller || []).find((q) => q.oid === (typeof merkezAd === 'string' ? merkezAd : window.__yapboz.oyuncuId));
          c.fillText(`${i}  ${Math.round(t - t0)} ms  ${e ? e.poz : ''}`, x + 5, y + 14);
          c.strokeStyle = '#fff';
          c.strokeRect(x + 0.5, y + 0.5, gen - 1, yuk - 1);
          i++;
        }
        if (i >= n) return ok(s.toDataURL('image/png'));
        requestAnimationFrame(adim);
      };
      requestAnimationFrame(adim);
    });
});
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
const yaz = async (ad, url) => fs.writeFileSync(path.join(cikti, `paylasim-${ad}.png`), Buffer.from(url.split(',')[1], 'base64'));
const ben = await sayfa.evaluate(() => window.__yapboz.oyuncuId);
const AY = (yol, deger) =>
  sayfa.evaluate(
    async (yol, deger) => {
      const { AYARLAR } = await import('/js/ayarlar.js');
      const p = yol.split('.');
      let o = AYARLAR;
      for (const k of p.slice(0, -1)) o = o[k];
      o[p[p.length - 1]] = deger;
    },
    yol,
    deger,
  );
// ekranda görünen gevşek tek parça; s: sahibi (0 ben, 1 ikinci el)
const parcaBul = (s, haric = []) =>
  sayfa.evaluate(
    (s, haric) => {
      const o = window.__yapboz.oyun;
      const d = o.oda.durum;
      const yb = d.yapboz;
      const kam = o.kam;
      for (const [gid, g] of Object.entries(d.gruplar)) {
        if (g.t !== null || g.o || g.p.length !== 1 || haric.includes(Number(gid)) || yb.sahip[g.p[0]] !== s) continue;
        const pid = g.p[0];
        const x = (g.x + (pid % yb.sutun) * yb.pw + yb.pw / 2) * kam.k + kam.ox;
        const y = (g.y + Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2) * kam.k + kam.oy;
        if (g.a) continue;
        if (x > 120 && x < 980 && y > 120 && y < 620 && o.isabet((x - kam.ox) / kam.k, (y - kam.oy) / kam.k, true) === Number(gid)) return { g: Number(gid), x, y };
      }
      return null;
    },
    s,
    haric,
  );
const sonuc = {};
// paylaşılmış parçaları aç (yeni yapboz kurulur)
await sayfa.select('#de-paylasim', '1');
await bekle(1500);
sonuc.sahip = await sayfa.evaluate(() => !!window.__yapboz.oyun.oda.durum.yapboz.sahip);
await sayfa.evaluate(() => { const pn = document.querySelector('.deneme-paneli'); if (pn) pn.style.visibility = 'hidden'; });
await sayfa.mouse.move(600, 700);
await bekle(800);
await sayfa.screenshot({ path: path.join(cikti, 'paylasim-masa.png') });
// arkadaşın parçasına bas
const m = await parcaBul(1);
await surukle([600, 700], [m.x, m.y], 400);
await bekle(300);
const kayit = sayfa.evaluate((m) => window.__kaydet(18, 35, m, 170, 140), { x: m.x, y: m.y + 15 });
await sayfa.mouse.down();
await bekle(150);
await surukle([m.x, m.y], [m.x - 60, m.y + 30], 300);
await sayfa.mouse.up();
await yaz('arkadasin', await kayit);
sonuc.tutuldu = await sayfa.evaluate((g) => window.__yapboz.oyun.oda.durum.gruplar[g].t, m.g);
sonuc.ipucu = await sayfa.evaluate(() => document.getElementById('ipucu').textContent);
await sayfa.screenshot({ path: path.join(cikti, 'paylasim-ipucu.png') });
// kendi parçamı tutar, taşırım
const h = await parcaBul(0);
await surukle([m.x - 60, m.y + 30], [h.x, h.y], 400);
await sayfa.mouse.down();
await bekle(200);
await surukle([h.x, h.y], [h.x + 80, h.y + 40], 400);
sonuc.kendi = await sayfa.evaluate((g) => window.__yapboz.oyun.oda.durum.gruplar[g].t === window.__yapboz.oyuncuId, h.g);
await sayfa.mouse.up();
await bekle(500);
// ikinci el "parça tut": yalnız kendi (koyu olmayan, onun) parçası
await sayfa.evaluate(() => document.getElementById('de-tut').click());
await bekle(4000);
sonuc.ikinciElTuttu = await sayfa.evaluate(() => {
  const d = window.__yapboz.oyun.oda.durum;
  const e = Object.entries(d.gruplar).find(([, g]) => g.t !== null && g.t !== window.__yapboz.oyuncuId);
  return e ? { sahip: e[1].p.length === 1 ? d.yapboz.sahip[e[1].p[0]] : 'grup' } : null;
});
await sayfa.evaluate(() => document.getElementById('de-birak').click());
await bekle(600);
console.log('sonuc', JSON.stringify(sonuc));
console.log('hatalar:', hatalar.length ? hatalar : 'yok');
await tarayici.close();
sunucu.close();
