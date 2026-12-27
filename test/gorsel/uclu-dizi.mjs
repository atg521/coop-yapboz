// El ele, bak ne buldum ve karanlık masa normal oyunda, iki ayrı tarayıcı profiliyle (yerel sinyal sunucusu):
// oda kuran fareyle, katılan dokunmayla (telefon gibi). Oda kuran lobide karanlık masayı açar; iki ekranda da
// karanlık. Katılan iki kez dokunup basılı tutar (avuç), oda kuran eliyle gelir: iki ekranda tutuşurlar.
// Oda kuran parça tutup boşluğa basılı tutar: katılanın ekranında da kalkar. Katılan bir parmakla parça tutup
// ikinci parmağı basılı tutar: oda kuranın ekranında kalkar. Çıktı: test/cikti/uclu-*.png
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
  const f = path.join(cikti, `uclu-resim-${no}.png`);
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
  const d = `/tmp/uclu-profil-${ad}`;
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
sonuc.karanlikVarsayilan = await H.p.evaluate(() => document.querySelector('#karanlik-secim .secili')?.dataset.k);
await H.p.click('#parca-secim [data-n="60"]');
await H.p.click('#karanlik-secim [data-k="1"]');
await (await H.p.$('#dosya')).uploadFile(resimler[0]);
await H.p.waitForFunction(() => !document.getElementById('basla').disabled, { timeout: 30000 });
await H.p.screenshot({ path: path.join(cikti, 'uclu-0-lobi.png') });
await H.p.click('#basla');
await oyundaMi(H.p);
await oyundaMi(M.p);
await bekle(2500);
sonuc.karanlik = await Promise.all([H.p, M.p].map((p) => p.evaluate(() => !!window.__yapboz.oda.durum.yapboz.karanlik)));
// ekran koordinatları
const elKonum = (p, kim) => p.evaluate((kim) => {
  const o = window.__yapboz.oyun;
  const e = (o.sonEller || []).find((x) => (kim === 'ben' ? x.ben : !x.ben));
  return e ? { x: e.x, y: e.y, poz: e.poz } : null;
}, kim);
const bosYer = (p, x0, y0) => p.evaluate((x0, y0) => {
  const o = window.__yapboz.oyun;
  const { kam } = o;
  for (let r = 0; r < 500; r += 20)
    for (let a = 0; a < 6.28; a += 0.4) {
      const sx = x0 + Math.cos(a) * r;
      const sy = y0 + Math.sin(a) * r * 0.6;
      if (sx < 60 || sy < 80 || sx > 1140 || sy > 680) continue;
      if (o.isabet((sx - kam.ox) / kam.k, (sy - kam.oy) / kam.k, false) === null) return { x: sx, y: sy };
    }
  return null;
}, x0, y0);
const dunyadanEkrana = (p, w) => p.evaluate((w) => { const k = window.__yapboz.oyun.kam; return { x: w.x * k.k + k.ox, y: w.y * k.k + k.oy }; }, w);
const parcaBul = (p) => p.evaluate(() => {
  const o = window.__yapboz.oyun;
  const d = o.oda.durum;
  const yb = d.yapboz;
  for (const [gid, g] of Object.entries(d.gruplar)) {
    if (g.o || g.t !== null || g.p.length !== 1) continue;
    const pid = g.p[0];
    const a = g.a || 0;
    const cx = (pid % yb.sutun) * yb.pw + yb.pw / 2;
    const cy = Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
    const [rx, ry] = [[cx, cy], [-cy, cx], [-cx, -cy], [cy, -cx]][((a % 4) + 4) % 4];
    const sx = (g.x + rx) * o.kam.k + o.kam.ox;
    const sy = (g.y + ry) * o.kam.k + o.kam.oy;
    if (sx > 80 && sx < 1120 && sy > 120 && sy < 640) return { gid: Number(gid), sx, sy };
  }
  return null;
});
const cdp = await M.p.createCDPSession();
const dokun = (tur, noktalar) => cdp.send('Input.dispatchTouchEvent', { type: tur, touchPoints: noktalar.map((n) => ({ x: n[0], y: n[1], id: n[2] })) });
// 1) el ele: katılan iki kez dokunup basılı tutar
const mb = await bosYer(M.p, 600, 380);
sonuc.misafirBos = mb;
await dokun('touchStart', [[mb.x, mb.y, 1]]);
await bekle(60);
await dokun('touchEnd', [[mb.x, mb.y, 1]]);
await bekle(120);
await dokun('touchStart', [[mb.x, mb.y, 1]]);
await bekle(900);
sonuc.misafirPozu = (await elKonum(M.p, 'ben')).poz;
sonuc.hosttaMisafirPozu = (await elKonum(H.p, 'o')).poz;
// oda kuran, katılanın eline gider (kendi ekranında)
const hedef = await elKonum(H.p, 'o');
await H.p.mouse.move(hedef.x - 260, hedef.y + 60);
await bekle(300);
for (let i = 1; i <= 30; i++) {
  const t = await elKonum(H.p, 'o');
  await H.p.mouse.move(hedef.x - 260 + ((t.x - hedef.x + 260) * i) / 30, hedef.y + 60 + ((t.y - hedef.y - 60) * i) / 30);
  await bekle(30);
}
sonuc.elele = await bekleKosul(async () => {
  const [h, m] = await Promise.all([H.p, M.p].map((p) => p.evaluate(() => ({ e: window.__yapboz.oda.durum.elele, a: window.__yapboz.oda.durum.eleleAcan }))));
  return { tamam: !!(h.e && m.e), h, m };
}, 8000, 'tutuşmadı');
await bekle(800);
await H.p.screenshot({ path: path.join(cikti, 'uclu-1-elele-host.png') });
await M.p.screenshot({ path: path.join(cikti, 'uclu-1-elele-misafir.png') });
// katılan parmağını kaldırır: ayrılırlar
await dokun('touchEnd', [[mb.x, mb.y, 1]]);
sonuc.ayrildi = await bekleKosul(async () => {
  const [h, m] = await Promise.all([H.p, M.p].map((p) => p.evaluate(() => window.__yapboz.oda.durum.elele)));
  return { tamam: !h && !m, h, m };
}, 5000, 'ayrılmadı');
await H.p.mouse.move(200, 650);
await bekle(1200);
// 2) bak ne buldum: oda kuran parça tutup boşluğa basılı tutar
const hp = await parcaBul(H.p);
await H.p.mouse.move(hp.sx, hp.sy);
await bekle(200);
await H.p.mouse.down();
for (let i = 1; i <= 10; i++) {
  await H.p.mouse.move(hp.sx + i * 3, hp.sy - i * 2);
  await bekle(16);
}
await bekle(400);
await H.p.keyboard.down(' ');
sonuc.misaftirdeKalkti = await bekleKosul(async () => {
  const r = await M.p.evaluate(() => {
    const o = window.__yapboz.oyun;
    const e = (o.sonEller || []).find((x) => !x.ben);
    const kd = o.sahne.kaldirma && e && o.sahne.kaldirma.get(e.oid);
    return { poz: e && e.poz, k: kd ? +kd.k.toFixed(2) : 0 };
  });
  return { tamam: r.poz === 'kaldiran' && r.k > 0.9, ...r };
}, 5000, 'katılanın ekranında kalkmadı');
const hk = await elKonum(M.p, 'o');
await M.p.screenshot({ path: path.join(cikti, 'uclu-2-kaldirdi-misafirde.png'), clip: { x: Math.max(0, hk.x - 260), y: Math.max(0, hk.y - 240), width: 520, height: 440 } });
await H.p.keyboard.up(' ');
await bekle(600);
sonuc.indi = (await elKonum(M.p, 'o')).poz;
await H.p.mouse.up();
await bekle(800);
// 3) katılan dokunmayla parça tutar, ikinci parmağı basılı tutar
const mp = await parcaBul(M.p);
await dokun('touchStart', [[mp.sx, mp.sy, 3]]);
await bekle(80);
for (let i = 1; i <= 8; i++) {
  await dokun('touchMove', [[mp.sx + i * 4, mp.sy, 3]]);
  await bekle(16);
}
await bekle(400);
await dokun('touchStart', [[mp.sx + 32, mp.sy, 3], [mp.sx + 220, mp.sy + 100, 4]]);
sonuc.hosttaKalkti = await bekleKosul(async () => {
  const r = await H.p.evaluate(() => {
    const o = window.__yapboz.oyun;
    const e = (o.sonEller || []).find((x) => !x.ben);
    const kd = o.sahne.kaldirma && e && o.sahne.kaldirma.get(e.oid);
    return { poz: e && e.poz, k: kd ? +kd.k.toFixed(2) : 0 };
  });
  return { tamam: r.poz === 'kaldiran' && r.k > 0.9, ...r };
}, 5000, 'oda kuranın ekranında kalkmadı');
const mk = await elKonum(H.p, 'o');
await H.p.screenshot({ path: path.join(cikti, 'uclu-3-kaldirdi-hostta.png'), clip: { x: Math.max(0, mk.x - 260), y: Math.max(0, mk.y - 240), width: 520, height: 440 } });
await dokun('touchEnd', [[mp.sx + 220, mp.sy + 100, 4]]);
await bekle(600);
sonuc.misafirIndi = (await elKonum(H.p, 'o')).poz;
await dokun('touchEnd', [[mp.sx + 32, mp.sy, 3]]);
await bekle(600);
await H.p.screenshot({ path: path.join(cikti, 'uclu-4-karanlik-host.png') });
await M.p.screenshot({ path: path.join(cikti, 'uclu-4-karanlik-misafir.png') });
console.log('sonuc', JSON.stringify(sonuc));
console.log('hatalar:', hatalar.length ? hatalar.join(' | ') : 'yok');
await H.b.close();
await M.b.close();
sunucu.close();
ps.kill();
