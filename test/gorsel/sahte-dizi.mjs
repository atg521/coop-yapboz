// Sahte parçalar, deneme modunda gerçek tarayıcıda: fareyle ve dokunarak masanın kenarından atılan sahte
// oyundan çıkar, gerçek parça masada kalır; son parçaya getirince sahteler masada kalır, sayaç gerçekleri
// sayar, son gerçek parça yerine girince yapboz biter. Çıktı: test/cikti/sahte-*.png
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
await sayfa.setViewport({ width: 1200, height: 760, hasTouch: !!process.env.DOKUNMA, isMobile: !!process.env.DOKUNMA });
const hatalar = [];
sayfa.on('pageerror', (e) => hatalar.push(e.message));
sayfa.on('console', (m) => m.type() === 'error' && hatalar.push(m.text()));
await sayfa.goto(`http://127.0.0.1:${port}/#deneme`);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
await sayfa.waitForFunction(() => window.__yapboz && window.__yapboz.oyun && window.__yapboz.oyun.sahne.canli, { timeout: 15000 });
await bekle(1500);


const sonuc = {};
const D = !!process.env.DOKUNMA;
const on = D ? 'dokunma-' : '';
await sayfa.select('#de-sahte', '1');
await bekle(2500);
sonuc.sahte = await sayfa.evaluate(() => (window.__yapboz.oyun.oda.durum.yapboz.sahte || []).length);
await sayfa.screenshot({ path: path.join(cikti, `sahte-${on}1-masa.png`) });
const cdp = D ? await sayfa.target().createCDPSession() : null;
// sahte (ya da gerçek) gevşek tek parçanın ekrandaki yeri ve en yakın masa kenarı
const parcaBul = (sahte) => sayfa.evaluate((sahte) => {
  const o = window.__yapboz.oyun;
  const d = o.oda.durum;
  const yb = d.yapboz;
  const m = yb.masa;
  const k = o.kam.k;
  const say = (x, y) => [x * k + o.kam.ox, y * k + o.kam.oy];
  const [mx0, my0] = say(m.x, m.y);
  const [mx1, my1] = say(m.x + m.w, m.y + m.h);
  let en = null;
  for (const [gid, g] of Object.entries(d.gruplar)) {
    if (g.o || g.t !== null || g.p.length !== 1) continue;
    const pid = g.p[0];
    if ((pid >= yb.adet) !== sahte) continue;
    const a = g.a || 0;
    const cx = (pid % yb.sutun) * yb.pw + yb.pw / 2;
    const cy = Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
    const [rx, ry] = [[cx, cy], [-cy, cx], [-cx, -cy], [cy, -cx]][((a % 4) + 4) % 4];
    const [sx, sy] = say(g.x + rx, g.y + ry);
    if (sx < 40 || sy < 60 || sx > o.alanGen - 40 || sy > 720) continue;
    // atış yolu (14 x 22 px) ekranda kalsın, panelin üstüne gelmesin
    const icinde = (x, y) => x > 10 && x < o.alanGen - 10 && y > 60 && y < 740 && !(x < 760 && y > 515);
    const kenar = [[mx0 - sx, -1, 0], [mx1 - sx, 1, 0], [my0 - sy, 0, -1], [my1 - sy, 0, 1]].map(([l, ux, uy]) => ({ l: Math.abs(l), ux, uy })).filter((e) => icinde(sx, sy) && icinde(sx + e.ux * 330, sy + e.uy * 330) && e.l < 260);
    if (!kenar.length) continue;
    const yk = kenar.sort((p, q) => p.l - q.l)[0];
    if (!en || yk.l < en.l) en = { gid: Number(gid), sx, sy, ux: yk.ux, uy: yk.uy, l: yk.l };
  }
  return en;
}, sahte);
const dokun = (tip, x, y) => cdp.send('Input.dispatchTouchEvent', { type: tip, touchPoints: [{ x, y, id: 1 }] });
const at = async (p, sert) => {
  if (D) await dokun('touchStart', p.sx, p.sy);
  else {
    await sayfa.mouse.move(p.sx, p.sy);
    await bekle(150);
    await sayfa.mouse.down();
  }
  await bekle(250);
  // dokunmada CDP olayı sayfaya ~60 ms'de bir ulaşıyor (yazılım çizimi yavaş): aynı hıza daha büyük adımla
  const adim = sert ? (D ? 55 : 22) : 5;
  const n = D ? 6 : 14;
  let x = p.sx;
  let y = p.sy;
  for (let i = 0; i < n; i++) {
    x += p.ux * adim;
    y += p.uy * adim;
    if (D) await dokun('touchMove', x, y);
    else await sayfa.mouse.move(x, y);
    await bekle(8);
  }
  if (D) {
    sonuc.iz = sonuc.iz || await sayfa.evaluate(() => { const o = window.__yapboz.oyun; const ot = o.oda.oturum; return { k: o.kam.k, elBoyu: ot.elBoyu, ekranEl: o.elBoyu, iz: (ot.elIzi || []).slice(-6).map((p) => [Math.round(p.x), Math.round(p.y), Math.round(p.t)]), simdi: Math.round(performance.now()) }; });
    await dokun('touchEnd', x, y);
  }
  else await sayfa.mouse.up();
};
const gruplar = () => sayfa.evaluate(() => {
  const d = window.__yapboz.oyun.oda.durum;
  return { n: Object.keys(d.gruplar).length, sahte: Object.values(d.gruplar).filter((g) => g.p.some((p) => p >= d.yapboz.adet)).length };
});
sonuc.once = await gruplar();
await sayfa.evaluate(() => {
  const h = window.__yapboz.oyun.oda.host;
  window.__olaylar = [];
  const ilk = h.olay.bind(h);
  h.olay = (o) => {
    if (['tutuldu', 'birakildi', 'sahteCikti', 'serbest'].includes(o.tip)) window.__olaylar.push(JSON.stringify(o).slice(0, 220));
    return ilk(o);
  };
});
// 1) sahte, en yakın kenara sert atılır
const s1 = await parcaBul(true);
sonuc.sahteParca = s1;
await at(s1, true);
await bekle(250);
await sayfa.screenshot({ path: path.join(cikti, `sahte-${on}2-dusuyor.png`) });
await bekle(2500);
sonuc.sahteSonra = await gruplar();
sonuc.olaylar = await sayfa.evaluate(() => window.__olaylar.splice(0));
sonuc.sahteCikti = await sayfa.evaluate((g) => !window.__yapboz.oyun.oda.durum.gruplar[g], s1.gid);
sonuc.ipucu = await sayfa.evaluate(() => (document.getElementById('ipucu') || {}).textContent || '');
await sayfa.screenshot({ path: path.join(cikti, `sahte-${on}3-cikti.png`) });
// 2) gerçek parça aynı şekilde atılır: masada kalır
const g1 = await parcaBul(false);
await at(g1, true);
await bekle(3000);
sonuc.gercek = await sayfa.evaluate((gid) => {
  const o = window.__yapboz.oyun;
  const h = o.oda.host;
  const g = o.oda.durum.gruplar[gid];
  return g ? { var: true, masada: h.masadaMi(h.grupKutusu(g), g.x, g.y) } : { var: false };
}, g1.gid);
// 3) son parçaya getir: sahteler masada kalır, sayaç gerçekleri sayar
await sayfa.click('#de-son');
await bekle(1500);
sonuc.son = await sayfa.evaluate(() => {
  const d = window.__yapboz.oyun.oda.durum;
  const acik = Object.values(d.gruplar).filter((g) => !g.o);
  return { sayac: document.getElementById('parca-sayac').textContent, acik: acik.length, acikSahte: acik.filter((g) => g.p.some((p) => p >= d.yapboz.adet)).length };
});
await sayfa.screenshot({ path: path.join(cikti, `sahte-${on}4-son-parca.png`) });
// son gerçek parça yerine: bitiş (host'un oturtma yolu; tek elle son parça kuralı ikinci el olmadan işlemez)
await sayfa.evaluate(() => {
  const h = window.__yapboz.oyun.oda.host;
  const d = h.durum;
  const k = Object.keys(d.gruplar).map(Number).find((k) => !d.gruplar[k].o && d.gruplar[k].p.every((p) => p < d.yapboz.adet));
  h.olay({ tip: 'yerlestir', gruplar: [k] });
  if (h.durum && Object.values(d.gruplar).filter((g) => g.p.every((p) => p < d.yapboz.adet)).every((g) => g.o)) h.olay({ tip: 'asama', asama: 'bitti' });
});
await bekle(2500);
sonuc.bitis = await sayfa.evaluate(() => ({ asama: window.__yapboz.oyun.oda.durum.asama, sayac: document.getElementById('parca-sayac').textContent }));
await sayfa.screenshot({ path: path.join(cikti, `sahte-${on}5-bitti.png`) });
if (!D) {
  // akıcılık: 150 parça, sahte kapalı ve açık
  const olc = () => sayfa.evaluate(async () => {
    let n = 0;
    const t0 = performance.now();
    await new Promise((ok) => {
      const f = (t) => {
        n++;
        if (t - t0 < 4000) requestAnimationFrame(f);
        else ok();
      };
      requestAnimationFrame(f);
    });
    return Math.round((n / 4) * 10) / 10;
  });
  for (const v of ['0', '1']) {
    await sayfa.select('#de-sahte', v);
    await sayfa.evaluate(() => { document.getElementById('de-adet').value = '150'; document.getElementById('de-yeni').click(); });
    await bekle(3000);
    let bitti = false;
    const gez = (async () => { let t = 0; while (!bitti) { await sayfa.mouse.move(500 + Math.cos(t) * 200, 380 + Math.sin(t) * 120); t += 0.08; await bekle(16); } })();
    sonuc['fps150-' + v] = await olc();
    bitti = true;
    await gez;
  }
}
console.log('sonuc', JSON.stringify(sonuc));
console.log('hatalar:', hatalar.length ? hatalar.join(' | ') : 'yok');
await tarayici.close();
sunucu.close();
