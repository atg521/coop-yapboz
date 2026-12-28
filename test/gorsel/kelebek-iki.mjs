// Kelebek ele konar, iki ayrı tarayıcı profiliyle (yerel sinyal sunucusu): oda kuranın eli masada kıpırdamadan
// durur, kelebek o ele konar; katılanın ekranında da kelebek aynı elde (oda kuranın elinde) görünür. Oda kuran
// elini hızlı oynatınca iki ekranda da uçar. Çıktı: test/cikti/kelebek-iki-*.png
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
const resimYap = (no, gen, yuk) => {
  const c = createCanvas(gen, yuk);
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 1200, 800);
  g.addColorStop(0, '#2b6cb0');
  g.addColorStop(1, '#f6ad55');
  x.fillStyle = g;
  x.fillRect(0, 0, 1200, 800);
  for (let i = 0; i < 90; i++) {
    x.fillStyle = `hsl(${(i * 47 + no * 90) % 360} 70% 55%)`;
    x.beginPath();
    x.arc((i * 137 + no * 50) % gen, (i * 251 + no * 31) % yuk, 20 + ((i * 13) % 60), 0, Math.PI * 2);
    x.fill();
  }
  x.fillStyle = '#fff';
  x.font = 'bold 160px sans-serif';
  x.fillText(String(no), gen / 2 - 50, yuk / 2 + 50);
  const f = path.join(cikti, `kelebek-resim-${no}.png`);
  fs.writeFileSync(f, c.toBuffer('image/png'));
  return f;
};
const resimler = [resimYap(1, 1200, 800)];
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
const hatalar = [];
const profil = (ad) => {
  const d = `/tmp/kelebek-profil-${ad}`;
  fs.rmSync(d, { recursive: true, force: true });
  return d;
};
const PH = profil('host');
const PM = profil('misafir');
async function ac(ad, dizin, dokunmatik = false) {
  const b = await puppeteer.launch({ executablePath: await chromium.executablePath(), userDataDir: dizin, args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], headless: true });
  const p = (await b.pages())[0] || (await b.newPage());
  await p.setViewport({ width: 1200, height: 760, hasTouch: dokunmatik });
  p.on('pageerror', (e) => hatalar.push(`${ad}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && !/Failed to load resource|peerjs|ERR_/.test(m.text()) && hatalar.push(`${ad}: ${m.text()}`));
  return { b, p };
}
const bilgi = (p) =>
  p.evaluate(() => {
    const o = window.__yapboz;
    if (!o || !o.oda) return { yok: true, ekran: [...document.querySelectorAll('.ekran')].filter((e) => !e.hidden).map((e) => e.id) };
    const d = o.oda.durum;
    const gs = Object.values(d.gruplar);
    const sr = d.sure;
    const simdi = o.rol === 'host' ? o.oda.host.saat() : null;
    return {
      rol: o.rol,
      ekran: [...document.querySelectorAll('.ekran')].filter((e) => !e.hidden).map((e) => e.id),
      asama: d.asama,
      yerinde: gs.filter((g) => g.o).reduce((t, g) => t + g.p.length, 0),
      toplam: gs.reduce((t, g) => t + g.p.length, 0),
      gorsel: !!(o.oyun && o.oyun.gorselHazirMi && o.oyun.gorselHazirMi()),
      oyuncular: Object.fromEntries(Object.entries(d.oyuncular).map(([k, v]) => [k, { bagli: v.bagli, yer: v.yer, yuzuk: v.yuzuk }])),
      ben: o.oyuncuId,
      sure: sr ? Math.round((sr.basla === null ? sr.birikmis : sr.birikmis + ((simdi ?? performance.now()) - sr.basla)) / 1000) : null,
      ust: document.getElementById('oyun-durum') ? document.getElementById('oyun-durum').textContent : '',
      kaplama: !document.getElementById('kaplama').hidden ? document.getElementById('kaplama-yazi').textContent : '',
      resimGorunur: !document.getElementById('resim-onizleme').hidden,
      buyutGorunur: !document.getElementById('d-resim').hidden,
      fotoPaneli: !document.getElementById('foto-paneli').hidden ? document.getElementById('foto-durum').textContent : null,
      gizli: !!(d.yapboz && d.yapboz.gizli),
      paylasim: !!(d.yapboz && d.yapboz.sahip),
    };
  });
const oyundaMi = (p) => p.waitForFunction(() => window.__yapboz && window.__yapboz.oyun && !document.getElementById('ekran-oyun').hidden && window.__yapboz.oyun.gorselHazirMi(), { timeout: 60000 });
const bekleKosul = async (fn, ms, ad) => {
  const t0 = Date.now();
  let son;
  while (Date.now() - t0 < ms) {
    son = await fn();
    if (son && son.tamam) return son;
    await bekle(300);
  }
  console.log('OLMADI:', ad, JSON.stringify(son));
  return null;
};
const sonuc = {};
const H = await ac('host', PH);
const M = await ac('misafir', PM, true);
await H.p.goto(`http://127.0.0.1:${port}/`);
await H.p.click('#oda-kur');
await H.p.waitForFunction(() => document.getElementById('oda-linki').value.includes('#'), { timeout: 20000 });
const link = (await H.p.evaluate(() => document.getElementById('oda-linki').value)).replace(/^https?:\/\/[^/]+/, `http://127.0.0.1:${port}`);
await M.p.goto(link);
await H.p.waitForFunction(() => /bağlandı|katıldı|hazır/i.test(document.getElementById('lobi-arkadas').textContent), { timeout: 30000 });
await H.p.click('#parca-secim [data-n="60"]');
await (await H.p.$('#dosya')).uploadFile(resimler[0]);
await H.p.waitForFunction(() => !document.getElementById('basla').disabled, { timeout: 30000 });
await H.p.click('#basla');
await oyundaMi(H.p);
await oyundaMi(M.p);
await bekle(2500);
const durumAl = (p) => p.evaluate(() => {
  const o = window.__yapboz.oyun;
  const d = o.oda.durum;
  return { sinek: d.sinek, ben: o.ben };
});
// oda kuranın eli masanın ortasında, kıpırdamadan
const [mx0, my0, mx1, my1] = await H.p.evaluate(() => { const o = window.__yapboz.oyun; const m = o.oda.durum.yapboz.masa; const k = o.kam.k; return [m.x * k + o.kam.ox, m.y * k + o.kam.oy, (m.x + m.w) * k + o.kam.ox, (m.y + m.h) * k + o.kam.oy]; });
const ex = Math.round((mx0 + mx1) / 2);
const ey = Math.round(Math.min((my0 + my1) / 2, 450));
await H.p.mouse.move(ex, ey);
await H.p.evaluate(() => window.__yapboz.oda.host.sinekGetir(true, 'kelebek'));
const kondu = await bekleKosul(async () => {
  const [a, b] = await Promise.all([H.p, M.p].map(durumAl));
  return { tamam: a.sinek && a.sinek.el && b.sinek && b.sinek.el === a.sinek.el, a, b };
}, 25000, 'kelebek konmadı');
sonuc.kondu = kondu && { el: kondu.a.sinek.el, hostBen: kondu.a.ben, misafirGoruyor: kondu.b.sinek.el };
await bekle(2500);
// iki ekranda oda kuranın elinin çizildiği yer ve kelebeğin çizildiği yer
const yerler = await Promise.all([H.p, M.p].map((p) => p.evaluate((hostId) => {
  const o = window.__yapboz.oyun;
  const n = o.sahne.canli && o.sahne.canli.nokta(hostId);
  const k = o.sinek && o.sinek.sonCizilen;
  return { el: n && n.sirt.map(Math.round), parmak: n && n.parmak.map(Math.round), kelebek: k && [Math.round(k.x * o.kam.k + o.kam.ox), Math.round(k.y * o.kam.k + o.kam.oy)], elde: o.sinek && o.sinek.el };
}, sonuc.kondu && sonuc.kondu.hostBen)));
sonuc.yerler = yerler;
const kirp = (y) => { const c = y.kelebek || y.el || [600, 380]; return { x: Math.max(0, c[0] - 150), y: Math.max(0, c[1] - 150), width: 300, height: 300, scale: 2 }; };
await H.p.screenshot({ path: path.join(cikti, 'kelebek-iki-1-kuran.png'), clip: kirp(yerler[0]) });
await M.p.screenshot({ path: path.join(cikti, 'kelebek-iki-1-katilan.png'), clip: kirp(yerler[1]) });
await M.p.screenshot({ path: path.join(cikti, 'kelebek-iki-1-katilan-tam.png') });
// oda kuran elini hızlı oynatır: iki ekranda da uçar
for (let i = 1; i <= 14; i++) {
  await H.p.mouse.move(ex - i * 30, ey - i * 6);
  await bekle(16);
}
const ucu = await bekleKosul(async () => {
  const [a, b] = await Promise.all([H.p, M.p].map(durumAl));
  return { tamam: a.sinek && !a.sinek.el && b.sinek && !b.sinek.el, a, b };
}, 8000, 'kelebek uçmadı');
sonuc.ucu = !!ucu;
await bekle(400);
await M.p.screenshot({ path: path.join(cikti, 'kelebek-iki-2-katilan-ucuyor.png') });
console.log('SONUC ' + JSON.stringify(sonuc));
console.log('HATALAR ' + JSON.stringify(hatalar));
await H.b.close();
await M.b.close();
sunucu.close();
ps.kill();
if (!sonuc.kondu || sonuc.kondu.el !== sonuc.kondu.hostBen || !sonuc.ucu || hatalar.length) process.exit(1);
