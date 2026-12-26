// Rastgele fotoğrafı deneme modunda gerçek tarayıcıda (WebGL) yoklar: "Rastgele: Açık" ile sağ üstteki resim
// ve büyütme düğmesi yok; "Son parçaya getir", son parça iki elle; bitince resim açılır.
// Çıktı: test/cikti/rastgele-deneme-*.png
// Çalıştırma: CHROMIUM_MODULLERI=/yol/node_modules node test/gorsel/rastgele-deneme.mjs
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

const tip = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json', '.svg': 'image/svg+xml', '.webm': 'video/webm', '.mp4': 'video/mp4' };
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
const yaz = async (ad, url) => fs.writeFileSync(path.join(cikti, `${process.env.VIDEO ? 'video' : 'rastgele'}-deneme-${ad}.png`), Buffer.from(url.split(',')[1], 'base64'));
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
const sonuc = {};
const gor = () => sayfa.evaluate(() => ({ canli: !document.getElementById('resim-canli').hidden, resim: !document.getElementById('resim-onizleme').hidden, buyut: !document.getElementById('d-resim').hidden, asama: window.__yapboz.oda.durum.asama, gizli: !!window.__yapboz.oda.durum.yapboz.gizli }));
// VIDEO=1: resim yerine örnek video (hareketli yapboz); küçük video da bitene kadar gizli kalmalı
if (process.env.VIDEO) {
  await sayfa.select('#de-video', 'ornek');
  await bekle(4000);
}
sonuc.once = await gor();
await sayfa.select('#de-rastgele', '1');
await bekle(1500);
sonuc.acik = await gor();
await sayfa.mouse.move(600, 700);
await bekle(500);
await sayfa.screenshot({ path: path.join(cikti, (process.env.VIDEO ? 'video' : 'rastgele') + '-deneme-1-gizli.png') });
await sayfa.evaluate(() => document.getElementById('de-son').click());
await bekle(1500);
// son parçayı ben tutarım, ikinci el de tutunur; ikimiz doğru yere, ben bırakırım
const tut = await sayfa.evaluate(() => {
  const app = window.__yapboz;
  const d = app.oda.durum;
  const ot = app.oda.oturum;
  const [k, g] = Object.entries(d.gruplar).find(([, g]) => !g.o);
  const yb = d.yapboz;
  for (let i = 0; i < 4 && d.gruplar[k].a; i++) ot.dondur(Number(k));
  const pid = g.p[0];
  const x = g.x + (pid % yb.sutun) * yb.pw + yb.pw / 2;
  const y = g.y + Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
  ot.elHareket(x, y);
  return ot.tut(Number(k), x, y);
});
sonuc.tut = tut;
await bekle(1500);
await sayfa.evaluate(() => document.getElementById('de-tut').click());
await bekle(4500);
sonuc.ikiEl = await sayfa.evaluate(() => Object.values(window.__yapboz.oda.durum.gruplar).some((g) => g.t2 !== null && g.t2 !== undefined));
await sayfa.evaluate(() => { const ot = window.__yapboz.oda.oturum; if (ot.tutma) ot.elHareket(ot.tutma.ox, ot.tutma.oy); });
await bekle(2500);
await sayfa.evaluate(() => window.__yapboz.oda.oturum.birak());
await bekle(1200);
sonuc.bitti = await gor();
await bekle(3000);
await sayfa.screenshot({ path: path.join(cikti, (process.env.VIDEO ? 'video' : 'rastgele') + '-deneme-2-bitti.png') });
console.log('sonuc', JSON.stringify(sonuc));
console.log('hatalar:', hatalar.length ? hatalar : 'yok');
await tarayici.close();
sunucu.close();
