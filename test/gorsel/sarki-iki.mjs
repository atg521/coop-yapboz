// Ortak şarkı normal oyunda, iki ayrı tarayıcı profiliyle (yerel sinyal sunucusu). YouTube buradan açılmadığı
// için https://www.youtube.com/iframe_api isteğine aynı yöntemleri ve olayları olan SAHTE bir oynatıcı verilir;
// gerçek YouTube oynatıcısı bu denemede yok. Denenen: panel ve bağlantı kutusu, iki ekranda aynı video,
// oynat/durdur/sarma eşitlemesi, telefonda ses engeli ("dokun"), gömülmeye izin vermeyen video ve yanlış
// bağlantı uyarısı, oynatıcının en az 200 × 200 olması ve üstüne bir şey binmemesi, YouTube açılamazsa uyarı.
// Çıktı: test/cikti/sarki-*.png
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
  const f = path.join(cikti, `sarki-resim-${no}.png`);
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
  const d = `/tmp/sarki-profil-${ad}`;
  fs.rmSync(d, { recursive: true, force: true });
  return d;
};
const PH = profil('host');
const PM = profil('misafir');
const SAHTE_YT = fs.readFileSync(path.join(kok, 'test/yardimci/sahte-youtube.js'), 'utf8');
async function ac(ad, dizin, dokunmatik = false, youtubeYok = false) {
  const b = await puppeteer.launch({ executablePath: await chromium.executablePath(), userDataDir: dizin, args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], headless: true });
  const p = (await b.pages())[0] || (await b.newPage());
  await p.setRequestInterception(true);
  p.on('request', (q) => {
    const u = q.url();
    if (u.startsWith('https://www.youtube.com/iframe_api')) {
      if (youtubeYok) return q.abort();
      return q.respond({ status: 200, contentType: 'text/javascript', body: SAHTE_YT });
    }
    if (!u.startsWith('http://127.0.0.1')) return q.abort();
    q.continue();
  });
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
sonuc.varsayilan = await H.p.evaluate(() => document.querySelector('#sarki-secim .secili')?.dataset.m);
await H.p.click('#parca-secim [data-n="60"]');
await H.p.click('#sarki-secim [data-m="1"]');
await (await H.p.$('#dosya')).uploadFile(resimler[0]);
await H.p.waitForFunction(() => !document.getElementById('basla').disabled, { timeout: 30000 });
await H.p.screenshot({ path: path.join(cikti, 'sarki-0-lobi.png') });
await H.p.click('#basla');
await oyundaMi(H.p);
await oyundaMi(M.p);
await bekle(2000);
const ikisi = (f, a) => Promise.all([H.p, M.p].map((p) => p.evaluate(f, a)));
const oyn = () => ikisi(() => {
  const p = window.__sahteOynatici;
  const d = window.__yapboz.oda.durum;
  const dz = document.getElementById('sarki-durum');
  return { var: !!p, id: p && p.id, d: p && p.getPlayerState(), yer: p ? Math.round(p.getCurrentTime() * 10) / 10 : null, oda: d.sarki && { oynuyor: d.sarki.oynuyor, konum: d.sarki.konum }, uyari: dz.hidden ? '' : dz.textContent };
});
sonuc.panelAcik = await ikisi(() => !document.getElementById('sarki-paneli').hidden);
// yanlış bağlantı
await M.p.type('#sarki-link', 'merhaba');
await M.p.click('#sarki-ac');
await bekle(300);
sonuc.yanlis = (await oyn())[1].uyari;
// telefonda ses engelli
await M.p.evaluate(() => (window.__sesEngel = true));
// oda kuran bağlantıyı yapıştırır (40. saniyeden)
await H.p.type('#sarki-link', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=40');
await H.p.keyboard.press('Enter');
await bekle(2500);
sonuc.acildi = await oyn();
// oda kuran oynatıcıda oynat'a basar
await H.p.evaluate(() => window.__sahteOynatici.basOynat());
await bekle(4500);
sonuc.calarkenEngel = await oyn();
await M.p.screenshot({ path: path.join(cikti, 'sarki-1-telefon-dokun.png') });
// katılan videoya dokunur
await M.p.evaluate(() => { window.__sesEngel = false; window.__sahteOynatici.basOynat(); });
await bekle(2500);
sonuc.dokununca = await oyn();
await H.p.screenshot({ path: path.join(cikti, 'sarki-2-calıyor-host.png') });
// katılan durdurur
await M.p.evaluate(() => window.__sahteOynatici.basDurdur());
await bekle(2500);
sonuc.durdu = await oyn();
// oda kuran 120'ye sarar, sonra oynatır
await H.p.evaluate(() => window.__sahteOynatici.sar(120));
await bekle(4500);
sonuc.sarildi = await oyn();
await H.p.evaluate(() => window.__sahteOynatici.basOynat());
await bekle(3000);
sonuc.yeniden = await oyn();
// katılan oynatıcıyı gizler: onda susar (oynatıcı kalkar), oda kuranda çalmaya devam eder; gösterince yetişir
await M.p.click('#sarki-gizle');
await bekle(3000);
sonuc.gizli = await ikisi(() => ({ oynatici: !!document.querySelector('#sarki-yer iframe'), panel: !document.getElementById('sarki-paneli').hidden, goster: !document.getElementById('sarki-goster').hidden, oda: window.__yapboz.oda.durum.sarki && window.__yapboz.oda.durum.sarki.oynuyor, yer: window.__sahteOynatici ? Math.round(window.__sahteOynatici.getCurrentTime() * 10) / 10 : null }));
await M.p.screenshot({ path: path.join(cikti, 'sarki-7-gizli.png') });
await M.p.click('#sarki-goster');
await bekle(3000);
sonuc.gosterince = await oyn();
// oynatıcı en az 200 × 200, ortasında başka bir şey yok; resim büyütülünce de
const yerBak = () => ikisi(() => {
  const f = document.querySelector('#sarki-yer iframe');
  if (!f) return null;
  const r = f.getBoundingClientRect();
  const noktalar = [[r.left + 5, r.top + 5], [r.right - 5, r.top + 5], [r.left + r.width / 2, r.top + r.height / 2], [r.left + 5, r.bottom - 5], [r.right - 5, r.bottom - 5]];
  return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top), ustu: noktalar.every(([x, y]) => document.elementFromPoint(x, y) === f), ekranda: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight };
});
sonuc.yer = await yerBak();
await H.p.click('#d-resim');
await bekle(500);
sonuc.yerBuyukResim = (await yerBak())[0];
await H.p.screenshot({ path: path.join(cikti, 'sarki-3-buyuk-resim.png') });
await H.p.click('#d-resim');
// gömülmeye izin vermeyen video
await M.p.evaluate(() => (document.getElementById('sarki-link').value = ''));
await M.p.type('#sarki-link', 'https://youtu.be/gommeYok123');
await M.p.click('#sarki-ac');
await bekle(2500);
sonuc.gommeYok = await oyn();
// kaldır
await H.p.click('#sarki-kaldir');
await bekle(1500);
sonuc.kaldirildi = await ikisi(() => ({ oynatici: !!document.querySelector('#sarki-yer iframe'), oda: window.__yapboz.oda.durum.sarki }));
await M.p.screenshot({ path: path.join(cikti, 'sarki-4-misafir.png') });
await H.b.close();
await M.b.close();
// YouTube açılamazsa (engelli ağ): deneme modunda
const T = await ac('tek', profil('tek'), false, true);
await T.p.goto(`http://127.0.0.1:${port}/#deneme`);
await T.p.waitForFunction(() => window.__yapboz && window.__yapboz.oyun, { timeout: 20000 });
await T.p.select('#de-sarki', '1');
await bekle(2000);
await T.p.type('#sarki-link', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
await T.p.click('#sarki-ac');
await bekle(2500);
sonuc.youtubeYok = await T.p.evaluate(() => document.getElementById('sarki-durum').textContent);
await T.p.screenshot({ path: path.join(cikti, 'sarki-5-youtube-yok.png') });
await T.b.close();
// dar ekran (telefon boyu): panel sol üstte, oynatıcı yine 200 × 200'den küçük değil, ekranda ve üstü açık
const P = await ac('tel', profil('tel'));
await P.p.setViewport({ width: 390, height: 800, hasTouch: true, isMobile: true });
await P.p.goto(`http://127.0.0.1:${port}/#deneme`);
await P.p.waitForFunction(() => window.__yapboz && window.__yapboz.oyun, { timeout: 20000 });
await P.p.select('#de-sarki', '1');
await bekle(2000);
await P.p.evaluate(() => { document.getElementById('sarki-link').value = 'https://youtu.be/dQw4w9WgXcQ'; document.getElementById('sarki-ac').click(); });
await bekle(2500);
sonuc.telefon = await P.p.evaluate(() => {
  const f = document.querySelector('#sarki-yer iframe');
  if (!f) return null;
  const r = f.getBoundingClientRect();
  const noktalar = [[r.left + 5, r.top + 5], [r.right - 5, r.top + 5], [r.left + r.width / 2, r.top + r.height / 2], [r.left + 5, r.bottom - 5], [r.right - 5, r.bottom - 5]];
  return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top), ustu: noktalar.every(([x, y]) => document.elementFromPoint(x, y) === f), ekranda: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight };
});
await P.p.screenshot({ path: path.join(cikti, 'sarki-6-telefon.png') });
await P.b.close();
console.log('sonuc', JSON.stringify(sonuc));
console.log('hatalar:', hatalar.length ? hatalar.join(' | ') : 'yok');
sunucu.close();
ps.kill();
