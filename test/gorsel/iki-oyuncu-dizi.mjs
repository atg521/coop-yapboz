// İki oyunculu normal oyun gerçek tarayıcıda (WebGL): yerel sinyal sunucusu, iki sekme. 60 ve 150 parça.
// Her iki ekranda elleri kare kare kaydeder: hızlı hareket ve çarpma. Çıktı: test/cikti/iki-*.png
// Çalıştırma: CHROMIUM_MODULLERI=/yol/node_modules node test/gorsel/iki-oyuncu-dizi.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fork } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const moduller = process.env.CHROMIUM_MODULLERI || '/tmp/pw/node_modules';
if (!fs.existsSync(path.join(moduller, 'puppeteer-core'))) {
  console.log('atlandı: puppeteer-core bulunamadı');
  process.exit(0);
}
const gerek = createRequire(path.join(moduller, 'x.js'));
const puppeteer = (await import(gerek.resolve('puppeteer-core'))).default;
const chromium = (await import(gerek.resolve('@sparticuz/chromium'))).default;
const cikti = path.join(kok, 'test/cikti');
fs.mkdirSync(cikti, { recursive: true });
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

// sinyal sunucusu
const ps = fork(path.join(kok, 'test/yardimci/peer-sunucu.mjs'), ['0'], { stdio: 'ignore' });
const peerPort = await new Promise((ok) => ps.on('message', (m) => m.hazir && ok(m.port)));
// deneme resmi
const resim = (() => {
  const c = createCanvas(1200, 800);
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 1200, 800);
  g.addColorStop(0, '#2b6cb0');
  g.addColorStop(1, '#f6ad55');
  x.fillStyle = g;
  x.fillRect(0, 0, 1200, 800);
  for (let i = 0; i < 90; i++) {
    x.fillStyle = `hsl(${(i * 47) % 360} 70% 55%)`;
    x.beginPath();
    x.arc((i * 137) % 1200, (i * 251) % 800, 20 + ((i * 13) % 60), 0, Math.PI * 2);
    x.fill();
  }
  const f = path.join(cikti, 'iki-resim.png');
  fs.writeFileSync(f, c.toBuffer('image/png'));
  return f;
})();
const tip = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json', '.svg': 'image/svg+xml' };
const sunucu = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(kok, p);
  fs.readFile(f, (e, b) => {
    if (e) {
      r.writeHead(404);
      return r.end();
    }
    if (p === '/js/ayarlar.js') {
      // yalnız bu kontrolde: yerel sinyal sunucusu, dış sunucu yok
      b = Buffer.from(b.toString() + `\nAYARLAR.ag.peerSunucu = { host: '127.0.0.1', port: ${peerPort}, path: '/p', secure: false };\nAYARLAR.ag.iceSunuculari = [];\nAYARLAR.ag.turnSunuculari = [];\nAYARLAR.ag.araciAdresi = '';\n`);
    }
    r.writeHead(200, { 'content-type': tip[path.extname(f)] || 'application/octet-stream' });
    r.end(b);
  });
});
await new Promise((ok) => sunucu.listen(0, '127.0.0.1', ok));
const port = sunucu.address().port;
const tarayici = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], headless: true });
const hatalar = [];
async function sekme(ad) {
  const ctx = await tarayici.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: 1200, height: 760 });
  p.on('pageerror', (e) => hatalar.push(`${ad}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && hatalar.push(`${ad}: ${m.text()}`));
  return p;
}
const KAYIT = () => {
  window.__kayitBasla = (ad, n, oid, gen = 300, yuk = 260) => {
    const tuval = document.getElementById('tuval');
    const dpr = tuval.width / tuval.clientWidth;
    const sut = 6;
    const sayfaT = document.createElement('canvas');
    sayfaT.width = gen * sut;
    sayfaT.height = yuk * Math.ceil(n / sut);
    const c = sayfaT.getContext('2d');
    const kay = { kareler: [], tuval: sayfaT, bitti: false };
    window.__kayit = kay;
    const t0 = performance.now();
    const oy = window.__yapboz.oyun;
    let merkez = null;
    const adim = () => {
      const i = kay.kareler.length;
      if (i >= n) {
        kay.bitti = true;
        return;
      }
      const el = (o) => (oy.sonEller || []).find((x) => x.oid === o);
      const e = el(oid);
      if (!merkez && e) merkez = { x: e.x, y: e.y };
      const m = merkez || { x: 600, y: 380 };
      const x = (i % sut) * gen;
      const y = Math.floor(i / sut) * yuk;
      c.drawImage(tuval, (m.x - gen / 2) * dpr, (m.y - yuk / 2) * dpr, gen * dpr, yuk * dpr, x, y, gen, yuk);
      c.fillStyle = 'rgba(0,0,0,0.75)';
      c.font = '12px sans-serif';
      c.fillText(`${ad} ${i}  ${Math.round(performance.now() - t0)} ms`, x + 5, y + 14);
      c.strokeStyle = '#fff';
      c.strokeRect(x + 0.5, y + 0.5, gen - 1, yuk - 1);
      const ben = el(window.__yapboz.oyuncuId);
      const ote = (oy.sonEller || []).find((q) => !q.ben);
      kay.kareler.push({ t: Math.round(performance.now() - t0), ben: ben && [Math.round(ben.x), Math.round(ben.y)], ote: ote && [Math.round(ote.x), Math.round(ote.y)], pat: oy.patlar.length, canli: !!oy.sahne.canliCizer() });
      requestAnimationFrame(adim);
    };
    requestAnimationFrame(adim);
  };
};
async function kaydet(p, ad) {
  await p.waitForFunction(() => window.__kayit && window.__kayit.bitti, { timeout: 30000 });
  const { url, kareler } = await p.evaluate(() => ({ url: window.__kayit.tuval.toDataURL('image/png'), kareler: window.__kayit.kareler }));
  fs.writeFileSync(path.join(cikti, `iki-${ad}.png`), Buffer.from(url.split(',')[1], 'base64'));
  return kareler;
}
async function surukle(p, a, b, sure) {
  const t0 = Date.now();
  for (;;) {
    const k = Math.min(1, (Date.now() - t0) / sure);
    await p.mouse.move(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k);
    if (k >= 1) break;
    await bekle(8);
  }
}
const ozet = {};
for (const adet of (process.env.ADET || '60,150').split(',').map(Number)) {
  const host = await sekme('host');
  await host.goto(`http://127.0.0.1:${port}/`);
  await host.click('#oda-kur');
  await host.waitForFunction(() => document.getElementById('oda-linki').value.includes('#'), { timeout: 20000 });
  const link = (await host.evaluate(() => document.getElementById('oda-linki').value)).replace(/^https?:\/\/[^/]+/, `http://127.0.0.1:${port}`);
  const misafir = await sekme('misafir');
  await misafir.goto(link);
  await host.waitForFunction(() => /bağlandı|katıldı|hazır/i.test(document.getElementById('lobi-arkadas').textContent), { timeout: 30000 });
  const dosya = await host.$('#dosya');
  await dosya.uploadFile(resim);
  await host.click(`#parca-secim [data-n="${adet}"]`);
  await host.waitForFunction(() => !document.getElementById('basla').disabled, { timeout: 20000 });
  await host.click('#basla');
  for (const p of [host, misafir]) {
    const durum = () => p.evaluate(() => JSON.stringify({ ekran: [...document.querySelectorAll('.ekran')].filter((e) => !e.hidden).map((e) => e.id), oyun: !!(window.__yapboz && window.__yapboz.oyun), canli: window.__yapboz?.oyun?.canliDurum, gorsel: window.__yapboz?.oyun?.gorselHazirMi?.(), gorselDurum: document.getElementById('gorsel-durum')?.textContent }));
    const sure = setTimeout(async () => console.log('bekleniyor', p === host ? 'host' : 'misafir', await durum()), 30000);
    await p.waitForFunction(() => window.__yapboz && window.__yapboz.oyun && !document.getElementById('ekran-oyun').hidden && window.__yapboz.oyun.sahne.canli && window.__yapboz.oyun.gorselHazirMi(), { timeout: 60000 });
    clearTimeout(sure);
    await p.evaluate(KAYIT);
  }
  const hid = await host.evaluate(() => window.__yapboz.oyuncuId);
  await host.evaluate(() => {
    window.__olaylar = [];
    window.__yapboz.oda.dinle((o) => window.__olaylar.push(o.tip));
  });
  await host.mouse.move(420, 420);
  await misafir.mouse.move(800, 600);
  await bekle(1200);
  // 1) hostun eli hızla sağa gidip durur: iki ekranda
  await host.evaluate((o) => window.__kayitBasla('host', 24, o), hid);
  await misafir.evaluate((o) => window.__kayitBasla('misafir', 24, o), hid);
  await surukle(host, [420, 420], [760, 400], 220);
  const g1 = await kaydet(host, `${adet}-git-host`);
  const g2 = await kaydet(misafir, `${adet}-git-misafir`);
  // 2) host bir parça tutar; misafir hızla elinin üstünden geçer
  const parca = await host.evaluate(() => {
    const o = window.__yapboz.oyun;
    const d = o.oda.durum;
    const yb = d.yapboz;
    for (const [gid, g] of Object.entries(d.gruplar)) {
      if (g.t !== null || g.p.length !== 1) continue;
      const k = o.sahne.konumlar && o.sahne.konumlar.get(Number(gid));
      if (!k) continue;
      const pid = g.p[0];
      const x = (((pid % yb.sutun) + 0.5) * (yb.gen / yb.sutun) + k.x) * o.kam.k + o.kam.ox;
      const y = ((Math.floor(pid / yb.sutun) + 0.5) * (yb.yuk / yb.satir) + k.y) * o.kam.k + o.kam.oy;
      if (x > 380 && x < 900 && y > 200 && y < 600 && o.isabet((x - o.kam.ox) / o.kam.k, (y - o.kam.oy) / o.kam.k, true) === Number(gid)) return { x, y };
    }
    return null;
  });
  let carpma = null;
  if (parca) {
    await surukle(host, [760, 400], [parca.x, parca.y], 300);
    await bekle(400);
    await host.mouse.down();
    await bekle(600);
    // misafir ekranında hostun eli nerede
    const hm = await misafir.evaluate((o) => {
      const e = window.__yapboz.oyun.sonEller.find((x) => x.oid === o);
      return [e.x, e.y];
    }, hid);
    await misafir.mouse.move(hm[0] - 330, hm[1] + 10);
    await bekle(500);
    let c1;
    let c2;
    // vuruş kaçarsa (örnekler arası) birkaç kez dene
    for (let deneme = 0; deneme < 3; deneme++) {
      await host.evaluate((o) => window.__kayitBasla('host', 30, o), hid);
      await misafir.evaluate((o) => window.__kayitBasla('misafir', 30, o), hid);
      await surukle(misafir, [hm[0] - 330, hm[1] + 10], [hm[0] + 330, hm[1] + 10], 200);
      c1 = await kaydet(host, `${adet}-vurus-host`);
      c2 = await kaydet(misafir, `${adet}-vurus-misafir`);
      if (c1.some((f) => f.pat > 0)) break;
      await misafir.mouse.move(hm[0] - 330, hm[1] + 10);
      await bekle(600);
    }
    await host.mouse.up();
    // etkinin başladığı kare ve o karede iki elin ekrandaki uzaklığı
    const ilk = (k) => {
      const i = k.findIndex((f) => f.pat > 0);
      if (i < 0) return null;
      const f = k[i];
      return { kare: i, ms: f.t, uzaklik: f.ben && f.ote ? Math.round(Math.hypot(f.ben[0] - f.ote[0], f.ben[1] - f.ote[1])) : null, onceki: i > 0 && k[i - 1].ben && k[i - 1].ote ? Math.round(Math.hypot(k[i - 1].ben[0] - k[i - 1].ote[0], k[i - 1].ben[1] - k[i - 1].ote[1])) : null };
    };
    const ol = await host.evaluate(() => window.__olaylar);
    carpma = { host: ilk(c1), misafir: ilk(c2), sonraki: ol.slice(ol.lastIndexOf('carpma')).filter((t) => !['el', 'koruma'].includes(t)).slice(0, 8) };
  }
  ozet[adet] = { canli: [g1[0]?.canli, g2[0]?.canli], carpma, parca: !!parca };
  console.log(adet, JSON.stringify(ozet[adet]));
  await host.browserContext().close();
  await misafir.browserContext().close();
}
fs.writeFileSync(path.join(cikti, 'iki-ozet.json'), JSON.stringify({ ozet, hatalar }, null, 1));
console.log('hatalar:', hatalar.length ? hatalar : 'yok');
await tarayici.close();
sunucu.close();
ps.kill();
