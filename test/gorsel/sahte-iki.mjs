// Sahte parçalar normal oyunda, iki ayrı tarayıcı profiliyle (yerel sinyal sunucusu), paylaşılmış parçalarla:
// oda kuran fareyle, katılan dokunmayla. Oda kuran lobide sahte parçaları ve paylaşılmış parçaları açar.
// Her biri kendi tarafındaki bir sahteyi masanın kenarından atar: iki ekrandan da çıkar. Sayaç gerçekleri sayar.
// Çıktı: test/cikti/sahte-iki-*.png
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
  const f = path.join(cikti, `sahte-resim-${no}.png`);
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
  const d = `/tmp/sahte-profil-${ad}`;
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
sonuc.sahteVarsayilan = await H.p.evaluate(() => document.querySelector('#sahte-secim .secili')?.dataset.s);
await H.p.click('#parca-secim [data-n="60"]');
await H.p.click('#sahte-secim [data-s="1"]');
await H.p.click('#paylasim-secim [data-p="1"]');
await (await H.p.$('#dosya')).uploadFile(resimler[0]);
await H.p.waitForFunction(() => !document.getElementById('basla').disabled, { timeout: 30000 });
await H.p.screenshot({ path: path.join(cikti, 'sahte-iki-0-lobi.png') });
await H.p.click('#basla');
await oyundaMi(H.p);
await oyundaMi(M.p);
await bekle(2500);
const ozet = (p) => p.evaluate(() => {
  const d = window.__yapboz.oda.durum;
  const yb = d.yapboz;
  const gs = Object.entries(d.gruplar);
  return { sahte: (yb.sahte || []).length, sahteMasada: gs.filter(([, g]) => g.p.some((x) => x >= yb.adet)).map(([k]) => Number(k)).sort((a, b) => a - b), adet: yb.adet, paylasim: !!yb.sahip, sayac: document.getElementById('parca-sayac').textContent };
});
for (const p of [H.p, M.p]) await p.evaluate(() => window.__yapboz.oyun.yakinlastir(0.7, 480, 400));
await bekle(600);
sonuc.basta = await Promise.all([H.p, M.p].map(ozet));
sonuc.masaEkran = await Promise.all([H.p, M.p].map((p) => p.evaluate(() => { const o = window.__yapboz.oyun; const m = o.oda.durum.yapboz.masa; const k = o.kam.k; return [Math.round(m.x * k + o.kam.ox), Math.round(m.y * k + o.kam.oy), Math.round((m.x + m.w) * k + o.kam.ox), Math.round((m.y + m.h) * k + o.kam.oy), Math.round(o.alanGen)]; })));
console.log(JSON.stringify(sonuc.masaEkran));
// kendi tarafındaki sahte ve atış yönü (ekranda kalan bir kenar)
const sahteBul = (p) => p.evaluate(() => {
  const o = window.__yapboz.oyun;
  const d = o.oda.durum;
  const yb = d.yapboz;
  const ben = window.__yapboz.oyuncuId;
  const yer = d.oyuncular[ben].yer;
  const m = yb.masa;
  const k = o.kam.k;
  const say = (x, y) => [x * k + o.kam.ox, y * k + o.kam.oy];
  const [mx0, my0] = say(m.x, m.y);
  const [mx1, my1] = say(m.x + m.w, m.y + m.h);
  const icinde = (x, y) => x > 5 && x < 1190 && y > 50 && y < 750;
  const ekranda = (x, y) => x > 2 && x < 1198 && y > 2 && y < 758;
  let en = null;
  for (const [gid, g] of Object.entries(d.gruplar)) {
    if (g.o || g.t !== null || g.p.length !== 1) continue;
    const pid = g.p[0];
    if (pid < yb.adet || (yb.sahip && yb.sahip[pid] !== yer)) continue;
    const a = g.a || 0;
    const cx = (pid % yb.sutun) * yb.pw + yb.pw / 2;
    const cy = Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
    const [rx, ry] = [[cx, cy], [-cy, cx], [-cx, -cy], [cy, -cx]][((a % 4) + 4) % 4];
    const [sx, sy] = say(g.x + rx, g.y + ry);
    if (!icinde(sx, sy)) continue;
    en = { gid: Number(gid), sx, sy };
  }
  return en;
});
const cdp = await M.p.target().createCDPSession();
const dokun = (tur, x, y) => cdp.send('Input.dispatchTouchEvent', { type: tur, touchPoints: [{ x, y, id: 1 }] });
await H.p.evaluate(() => {
  const h = window.__yapboz.oda.host;
  window.__olaylar = [];
  const ilk = h.olay.bind(h);
  h.olay = (o) => {
    if (['tutuldu', 'birakildi', 'sahteCikti'].includes(o.tip)) window.__olaylar.push(JSON.stringify(o).slice(0, 400));
    return ilk(o);
  };
});
// atış: sahteyi tut, masanın sağ kenarından 300 px içeri yavaşça götür, bekle, sonra sağa hızla at (kenarı geçer)
const kenarX = sonuc.masaEkran[0][2];
const yolu = async (x0, y0, x1, y1, n, ms, git) => {
  for (let i = 1; i <= n; i++) {
    await git(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
    if (ms) await bekle(ms);
  }
};
// İki yazılım çizimli tarayıcı aynı anda çalışınca sayfa ~3 kare/sn'ye düşüyor; dışarıdan gönderilen fare ve
// dokunma olayları seyrek ulaşıyor, atış hızı ölçülemiyor. Bu yüzden olaylar sayfanın içinden, kendi saatine göre
// gönderilir (aynı işaretçi olayları; fare için pointerType mouse, telefon için touch).
const atIcinden = (p, s, tur) => p.evaluate(async (s, kenarX, tur) => {
  const t = document.getElementById('tuval');
  const bek = (ms) => new Promise((r) => setTimeout(r, ms));
  const ol = (ad, x, y) => t.dispatchEvent(new PointerEvent(ad, { bubbles: true, cancelable: true, pointerId: tur === 'touch' ? 7 : 1, pointerType: tur, isPrimary: true, button: 0, buttons: ad === 'pointerup' ? 0 : 1, clientX: x, clientY: y }));
  ol('pointermove', s.sx, s.sy);
  await bek(60);
  ol('pointerdown', s.sx, s.sy);
  await bek(400);
  const git = async (x0, y0, x1, y1, sure) => {
    const n = Math.max(2, Math.round(sure / 8));
    const t0 = performance.now();
    for (let i = 1; i <= n; i++) {
      const kalan = t0 + (sure * i) / n - performance.now();
      if (kalan > 0) await bek(kalan);
      ol('pointermove', x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
    }
  };
  await git(s.sx, s.sy, kenarX - 320, 420, 500);
  await bek(400);
  await git(kenarX - 320, 420, kenarX + 60, 420, 160);
  const hiz = window.__yapboz.oda.oturum.birakmaHizi();
  ol('pointerup', kenarX + 60, 420);
  return hiz;
}, s, kenarX, tur);
// 1) oda kuran fareyle atar
const hs = await sahteBul(H.p);
sonuc.hostSahte = hs;
sonuc.hizH = await atIcinden(H.p, hs, 'mouse');
await bekle(3000);
sonuc.olay1 = await H.p.evaluate(() => window.__olaylar.splice(0));
sonuc.hostAttiktan = await Promise.all([H.p, M.p].map(ozet));
await M.p.screenshot({ path: path.join(cikti, 'sahte-iki-1-misafir.png') });
// 2) katılan dokunarak atar
const ms = await sahteBul(M.p);
sonuc.misafirSahte = ms;
// sayfa içinden üretilen dokunma işaretçisi yakalanamıyor (tarayıcı gerçek parmak arar); burada fare işaretçisi.
// Telefon yolu tek başına denemede gerçek dokunma olaylarıyla ayrıca denendi (sahte-dizi.mjs, DOKUNMA=1).
sonuc.hizM = await atIcinden(M.p, ms, 'mouse');
await bekle(3000);
sonuc.olay2 = await H.p.evaluate(() => window.__olaylar.splice(0));
sonuc.misafirAttiktan = await Promise.all([H.p, M.p].map(ozet));
// 3) gerçek parça aynı şekilde atılır: masada kalır
const gercekBul = (p) => p.evaluate(() => {
  const o = window.__yapboz.oyun;
  const d = o.oda.durum;
  const yb = d.yapboz;
  const yer = d.oyuncular[window.__yapboz.oyuncuId].yer;
  for (const [gid, g] of Object.entries(d.gruplar)) {
    if (g.o || g.t !== null || g.p.length !== 1 || (g.a || 0) !== 0) continue;
    const pid = g.p[0];
    if (pid >= yb.adet || (yb.sahip && yb.sahip[pid] !== yer)) continue;
    const sx = (g.x + (pid % yb.sutun) * yb.pw + yb.pw / 2) * o.kam.k + o.kam.ox;
    const sy = (g.y + Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2) * o.kam.k + o.kam.oy;
    if (sx > 5 && sx < 1190 && sy > 50 && sy < 750) return { gid: Number(gid), sx, sy };
  }
  return null;
});
const gp = await gercekBul(H.p);
sonuc.hizG = await atIcinden(H.p, gp, 'mouse');
await bekle(3500);
sonuc.olay3 = await H.p.evaluate(() => window.__olaylar.splice(0));
await H.p.screenshot({ path: path.join(cikti, 'sahte-iki-2-host.png') });
sonuc.gercek = await Promise.all([H.p, M.p].map((p) => p.evaluate((gid) => { const g = window.__yapboz.oda.durum.gruplar[gid]; return g ? { var: true, x: g.x, y: g.y } : { var: false }; }, gp.gid)));
console.log('sonuc', JSON.stringify(sonuc));
console.log('hatalar:', hatalar.length ? hatalar.join(' | ') : 'yok');
await H.b.close();
await M.b.close();
sunucu.close();
ps.kill();
