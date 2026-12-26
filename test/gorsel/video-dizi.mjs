// Hareketli yapbozu deneme modunda gerçek tarayıcıda yoklar ve ölçer: örnek video seçilince parçalar
// oynuyor mu (kare kare), 60/100/150 parçada ekran karesi ve parça güncelleme süreleri, video yokken
// aynı ölçüm (karşılaştırma için), parça tutup taşırken kare süresi. Çıktı: test/cikti/video-*.png
// Çalıştırma: CHROMIUM_MODULLERI=/yol/node_modules node test/gorsel/video-dizi.mjs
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
const yaz = async (ad, url) => fs.writeFileSync(path.join(cikti, `video-${ad}.png`), Buffer.from(url.split(',')[1], 'base64'));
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
const olc = (ms) => sayfa.evaluate(async (ms) => {
  const o = window.__yapboz.oyun;
  // ölçümü sıfırla, ms bekle, özetle
  if (o.videoOlcumu) o.videoOlcumu = { kare: [], parca: [], son: 0 };
  const kareler = [];
  let son = performance.now();
  await new Promise((ok) => {
    const t0 = son;
    const f = (t) => {
      kareler.push(t - son);
      son = t;
      if (t - t0 < ms) requestAnimationFrame(f);
      else ok();
    };
    requestAnimationFrame(f);
  });
  const s = [...kareler].sort((a, b) => a - b);
  const q = (p) => Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))] * 10) / 10;
  return { fps: Math.round((kareler.length / ms) * 1000 * 10) / 10, kareP50: q(0.5), kareP95: q(0.95), video: o.videoOlcum && o.videoOlcum() };
}, ms);
const adetSec = async (n) => {
  await sayfa.evaluate((n) => { document.getElementById('de-adet').value = String(n); document.getElementById('de-yeni').click(); }, n);
  await bekle(2500);
};
sonuc.gpu = await sayfa.evaluate(() => {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl');
  const e = gl && gl.getExtension('WEBGL_debug_renderer_info');
  return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl ? gl.getParameter(gl.RENDERER) : 'yok';
});
sonuc.oynatir = await sayfa.evaluate(() => { const v = document.createElement('video'); return { webm: v.canPlayType('video/webm; codecs="vp8"'), mp4: v.canPlayType('video/mp4; codecs="avc1.42E01E"') }; });
await sayfa.mouse.move(600, 700);
// video yokken
for (const n of [60, 100, 150]) {
  await adetSec(n);
  sonuc['fotograf-' + n] = await olc(4000);
}
// örnek video
await sayfa.select('#de-video', 'ornek');
await bekle(4000);
sonuc.videoAcik = await sayfa.evaluate(() => !!window.__yapboz.oyun.video);
for (const n of [60, 100, 150]) {
  await adetSec(n);
  sonuc['video-' + n] = await olc(4000);
}
// ayrıştırma: uyum kapalıyken parçalar her video karesinde, hiç ve saniyede 15 kez güncellenirken
const aralik = (ms) => sayfa.evaluate((ms) => { window.__yapboz.oyun.videoAralik = ms; }, ms);
await AY('video.uyum.hedef', 1e9);
await AY('video.uyum.rahat', -1);
for (const n of [60, 100, 150]) {
  await adetSec(n);
  await aralik(0);
  sonuc['video-' + n + '-her-kare'] = await olc(4000);
  await aralik(1e9);
  sonuc['video-' + n + '-parcasiz'] = await olc(4000);
  await aralik(66);
  sonuc['video-' + n + '-15'] = await olc(4000);
}
await AY('video.uyum.hedef', 24);
await AY('video.uyum.rahat', 18);
await adetSec(60);
await sayfa.evaluate(() => { const pn = document.querySelector('.deneme-paneli'); if (pn) pn.style.visibility = 'hidden'; });
await bekle(1000);
await sayfa.screenshot({ path: path.join(cikti, 'video-masa.png') });
// çiçeğin düştüğü parçaların çevresi kare kare
const cicek = await sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const d = o.oda.durum;
  const yb = d.yapboz;
  const kam = o.kam;
  // resmin ortasına (çiçek) düşen parçanın masadaki yeri
  const pid = Math.floor(yb.satir * 0.5) * yb.sutun + Math.floor(yb.sutun * 0.5);
  const g = d.gruplar[d.parcaGrup[pid]];
  const a = g.a || 0;
  const cx = (pid % yb.sutun) * yb.pw + yb.pw / 2;
  const cy = Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
  // çeyrek tur döndürme (durum.js dondur ile aynı)
  const [rx, ry] = [[cx, cy], [-cy, cx], [-cx, -cy], [cy, -cx]][((a % 4) + 4) % 4];
  return { x: (g.x + rx) * kam.k + kam.ox, y: (g.y + ry) * kam.k + kam.oy };
});
await yaz('kareler', await sayfa.evaluate((m) => window.__kaydet(18, 280, m, 240, 200), cicek));
// parça tutup gezdirirken
const p = await sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const d = o.oda.durum;
  const yb = d.yapboz;
  const kam = o.kam;
  for (const [gid, g] of Object.entries(d.gruplar)) {
    if (g.t !== null || g.o || g.p.length !== 1) continue;
    const pid = g.p[0];
    const x = (g.x + (pid % yb.sutun) * yb.pw + yb.pw / 2) * kam.k + kam.ox;
    const y = (g.y + Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2) * kam.k + kam.oy;
    if (x > 150 && x < 800 && y > 150 && y < 600 && o.isabet((x - kam.ox) / kam.k, (y - kam.oy) / kam.k, true) === Number(gid)) return { x, y };
  }
  return null;
});
if (p) {
  await surukle([600, 700], [p.x, p.y], 300);
  await sayfa.mouse.down();
  await bekle(250);
  const olcum = olc(3000);
  await surukle([p.x, p.y], [p.x + 250, p.y + 80], 1400);
  await surukle([p.x + 250, p.y + 80], [p.x, p.y], 1400);
  sonuc['video-60-tasirken'] = await olcum;
  await sayfa.mouse.up();
}
for (const [k, v] of Object.entries(sonuc)) console.log(k, JSON.stringify(v));
console.log('hatalar:', hatalar.length ? hatalar : 'yok');
await tarayici.close();
sunucu.close();
