// Kalan şakaları gerçek tarayıcıda (WebGL) kare kare kaydeder: boştaki el, yorulan el, masa sarsılması,
// zorla oturtma, avuçta saklama, el ele. Eşikler yalnız bu kontrolde kısaltılır. Çıktı: test/cikti/saka-*.png
// Çalıştırma: CHROMIUM_MODULLERI=/yol/node_modules node test/gorsel/sakalar-dizi.mjs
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
const yaz = async (ad, url) => fs.writeFileSync(path.join(cikti, `saka-${ad}.png`), Buffer.from(url.split(',')[1], 'base64'));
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
// ekranda görünen, gevşek, düz tek parça
const parcaBul = (haric = []) =>
  sayfa.evaluate((haric) => {
    const o = window.__yapboz.oyun;
    const d = o.oda.durum;
    const yb = d.yapboz;
    const kam = o.kam;
    for (const [gid, g] of Object.entries(d.gruplar)) {
      if (g.t !== null || g.o || g.a || g.p.length !== 1 || haric.includes(Number(gid))) continue;
      const pid = g.p[0];
      const x = (g.x + (pid % yb.sutun) * yb.pw + yb.pw / 2) * kam.k + kam.ox;
      const y = (g.y + Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2) * kam.k + kam.oy;
      if (x > 120 && x < 900 && y > 120 && y < 560 && o.isabet((x - kam.ox) / kam.k, (y - kam.oy) / kam.k, true) === Number(gid)) return { g: Number(gid), x, y, hx: ((pid % yb.sutun) * yb.pw + yb.pw / 2) * kam.k + kam.ox, hy: (Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2) * kam.k + kam.oy, s: yb.s * kam.k };
    }
    return null;
  }, haric);
await sayfa.evaluate(() => { const pn = document.querySelector('.deneme-paneli'); if (pn) pn.style.visibility = 'hidden'; });
const ne = (process.env.NE || 'bosta,yorgun,sarsinti,zorla,sakla,elele').split(',');
const sonuc = {};

if (ne.includes('bosta')) {
  await AY('el.bosta.tikirdatma', 1500);
  await AY('el.bosta.uyku', 4500);
  await sayfa.mouse.move(300, 600);
  await bekle(300);
  await yaz('bosta-hizli', await sayfa.evaluate(() => window.__kaydet(30, 45, 'deneme-el', 170, 170)));
  await yaz('bosta', await sayfa.evaluate(() => window.__kaydet(24, 260, 'deneme-el')));
  await AY('el.bosta.tikirdatma', 20000);
  await AY('el.bosta.uyku', 60000);
}
if (ne.includes('yorgun')) {
  await AY('yorgunluk.enAzParca', 1);
  await AY('yorgunluk.uyari', 1200);
  await AY('yorgunluk.dusurme', 3600);
  const p = await parcaBul();
  await surukle([300, 600], [p.x, p.y], 300);
  await bekle(300);
  await sayfa.mouse.down();
  await bekle(200);
  const kayit = sayfa.evaluate((b) => window.__kaydet(24, 200, b), ben);
  // tutarken yavaşça biraz gezdir
  await surukle([p.x, p.y], [p.x + 80, p.y + 40], 2500);
  await yaz('yorgun', await kayit);
  await sayfa.mouse.up();
  sonuc.yorgun = await sayfa.evaluate(() => window.__yapboz.oyun.sonIpucu || document.getElementById('ipucu').textContent);
  await AY('yorgunluk.enAzParca', 25);
  await AY('yorgunluk.uyari', 10000);
  await AY('yorgunluk.dusurme', 16000);
  await bekle(800);
}
if (ne.includes('yorgun2')) {
  // titreme yakından: el tutarken kıpırdamaz, uyarı başlayınca sık kare
  await AY('yorgunluk.enAzParca', 1);
  await AY('yorgunluk.uyari', 800);
  await AY('yorgunluk.dusurme', 20000);
  const p = await parcaBul();
  await surukle([300, 600], [p.x, p.y], 300);
  await bekle(300);
  await sayfa.mouse.down();
  await bekle(1400);
  await yaz('yorgun-yakin', await sayfa.evaluate((b) => window.__kaydet(30, 40, b, 200, 200), ben));
  await sayfa.mouse.up();
  await AY('yorgunluk.enAzParca', 25);
  await AY('yorgunluk.uyari', 10000);
  await AY('yorgunluk.dusurme', 16000);
  await bekle(800);
}
if (ne.includes('sarsinti')) {
  await AY('sarsinti.enAzParca', 1);
  await AY('sarsinti.hiz', 2);
  const p = await parcaBul();
  await surukle([sayfa.__x || 400, 500], [p.x, p.y], 300);
  await bekle(300);
  await sayfa.mouse.down();
  await bekle(400);
  // hızla bir yığının üstüne getirip bırak
  const q = await parcaBul([p.g]);
  const kayit = sayfa.evaluate((m) => window.__kaydet(30, 40, m, 420, 320), { x: q.x, y: q.y });
  await surukle([p.x, p.y], [q.x, q.y], 140);
  await sayfa.mouse.up();
  await yaz('sarsinti', await kayit);
  await AY('sarsinti.enAzParca', 20);
  await AY('sarsinti.hiz', 5);
  await bekle(800);
}
if (ne.includes('zorla')) {
  await AY('zorla.sure', 2500);
  // tek parçayı tahtada uymadığı bir yere arka arkaya üç kez bırak
  const p = await parcaBul();
  const yanlis = [p.hx + p.s * 2.2, p.hy + p.s * 1.1];
  await surukle([400, 500], [p.x, p.y], 300);
  await bekle(300);
  const kayit = sayfa.evaluate((m) => window.__kaydet(48, 200, m, 360, 280), { x: yanlis[0], y: yanlis[1] });
  let son = [p.x, p.y];
  for (let i = 0; i < 3; i++) {
    await sayfa.mouse.down();
    await bekle(300);
    await surukle(son, yanlis, 350);
    await bekle(200);
    await sayfa.mouse.up();
    await bekle(350);
    // geri itildiyse parçanın yeni yerini bul
    const k = await sayfa.evaluate((g) => {
      const o = window.__yapboz.oyun;
      const d = o.oda.durum;
      const gr = d.gruplar[g];
      const yb = d.yapboz;
      const pid = gr.p[0];
      return [(gr.x + (pid % yb.sutun) * yb.pw + yb.pw / 2) * o.kam.k + o.kam.ox, (gr.y + Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2) * o.kam.k + o.kam.oy, gr.zr];
    }, p.g);
    sonuc['zorla' + i] = k[2];
    await surukle(yanlis, [k[0], k[1]], 200);
    son = [k[0], k[1]];
  }
  await surukle(son, [300, 650], 300);
  await yaz('zorla', await kayit);
}
if (ne.includes('sakla')) {
  const p = await parcaBul();
  await surukle([300, 650], [p.x, p.y], 300);
  await bekle(300);
  await sayfa.mouse.down();
  await bekle(300);
  const kayit = sayfa.evaluate((b) => window.__kaydet(24, 160, b), ben);
  await surukle([p.x, p.y], [p.x, 758], 500);
  await surukle([p.x, 758], [p.x, 775], 150);
  await bekle(200);
  await sayfa.mouse.up();
  await bekle(300);
  await surukle([p.x, 760], [p.x - 100, 560], 600);
  await yaz('sakla', await kayit);
  sonuc.sakla = await sayfa.evaluate(() => Object.values(window.__yapboz.oda.durum.gruplar).some((g) => g.s));
  // yakından: avuçta saklı parçanın görünen köşesi
  await bekle(400);
  const el = await sayfa.evaluate(() => { const e = (window.__yapboz.oyun.sonEller || []).find((q) => q.oid === window.__yapboz.oyuncuId); return e && { x: e.x, y: e.y }; });
  if (el) await sayfa.screenshot({ path: path.join(cikti, 'saka-sakla-yakin.png'), clip: { x: el.x - 110, y: el.y - 110, width: 220, height: 220, scale: 3 } });
}
if (ne.includes('elele')) {
  await sayfa.mouse.move(600, 420);
  await bekle(500);
  await sayfa.keyboard.press('1');
  await bekle(2500);
  const bot = await sayfa.evaluate(() => { const e = window.__yapboz.oyun.sonEller.find((x) => x.oid === 'deneme-el'); return { x: e.x, y: e.y }; });
  const kayit = sayfa.evaluate((m) => window.__kaydet(30, 120, m, 360, 300), { x: bot.x - 20, y: bot.y });
  await surukle([600, 420], [bot.x, bot.y], 1400);
  await bekle(1600);
  await surukle([bot.x, bot.y], [bot.x - 120, bot.y + 30], 900);
  await yaz('elele', await kayit);
  sonuc.elele = await sayfa.evaluate(() => window.__yapboz.oda.durum.elele);
}
console.log('sonuc', JSON.stringify(sonuc));
console.log('hatalar:', hatalar.length ? hatalar : 'yok');
await tarayici.close();
sunucu.close();
