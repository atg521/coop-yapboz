// Hareketli yapboz normal oyunda, iki ayrı tarayıcı profiliyle (yerel sinyal sunucusu): oda kuran lobide
// "Video seç" ile örnek videoyu (assets/video/cicek.webm) seçer; video yeniden kaydedilip arkadaşa gider
// (aktarım yazısı), iki ekranda parçalarda oynar. 60/100/150 parçada iki tarayıcıda saniyede kare. Arkadaş
// hareketi kendi ekranında kapatır: parçalar durur, öbür ekran oynamaya devam eder. Paylaşılmış ve sahte
// parçalarla; oda kuran sayfayı yenileyince video geri gelir. Arkadaş dokunmatik (telefon gibi).
// Çıktı: test/cikti/video-iki-*.png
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
  const f = path.join(cikti, `video-resim-${no}.png`);
  fs.writeFileSync(f, c.toBuffer('image/png'));
  return f;
};
const resimler = [resimYap(1, 1200, 800)];
const tip = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json', '.svg': 'image/svg+xml', '.webm': 'video/webm', '.mp4': 'video/mp4' };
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
  const d = `/tmp/video-profil-${ad}`;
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
const adim = (a) => console.log('adim', a);
process.on('exit', () => console.log('SONUC', JSON.stringify(sonuc), '\nHATALAR', hatalar.join(' | ')));
const H = await ac('host', PH);
const M = await ac('misafir', PM, true);
// VIDEO_HATA=1: arkadaşın tarayıcısı videoyu açamıyormuş gibi (gelen her blob video hata verir)
if (process.env.VIDEO_HATA) {
  await M.p.evaluateOnNewDocument(() => {
    const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
    Object.defineProperty(HTMLMediaElement.prototype, 'src', { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, String(v).startsWith('blob:') ? 'data:video/mp4;base64,AAAA' : v); } });
  });
}
H.p.on('dialog', (d) => d.accept());
await H.p.goto(`http://127.0.0.1:${port}/`);
await H.p.click('#oda-kur');
await H.p.waitForFunction(() => document.getElementById('oda-linki').value.includes('#'), { timeout: 20000 });
const link = (await H.p.evaluate(() => document.getElementById('oda-linki').value)).replace(/^https?:\/\/[^/]+/, `http://127.0.0.1:${port}`);
await M.p.goto(link);
await H.p.waitForFunction(() => /bağlandı|katıldı|hazır/i.test(document.getElementById('lobi-arkadas').textContent), { timeout: 30000 });
await H.p.click('#parca-secim [data-n="60"]');
await H.p.click('#paylasim-secim [data-p="1"]');
await H.p.click('#sahte-secim [data-s="1"]');
const t0 = Date.now();
await (await H.p.$('#video-dosya')).uploadFile(path.join(kok, 'assets/video/cicek.webm'));
await bekle(1500);
sonuc.hazirlanirken = await H.p.evaluate(() => document.getElementById('gorsel-durum').textContent);
await H.p.waitForFunction(() => !document.getElementById('basla').disabled, { timeout: 60000 });
sonuc.hazirlamaSn = Math.round((Date.now() - t0) / 100) / 10;
sonuc.lobi = await H.p.evaluate(() => ({ mime: window.__yapboz.lobi && window.__yapboz.lobi.gorsel ? window.__yapboz.lobi.gorsel.mime : '?', yazi: document.getElementById('gorsel-durum').textContent, bilgi: document.getElementById('parca-bilgi').textContent }));
await H.p.screenshot({ path: path.join(cikti, 'video-iki-0-lobi.png') });
adim("await H.p.click('#ba");
await H.p.click('#basla');
// aktarım yazısı
let aktarim = null;
for (let i = 0; i < 40 && !aktarim; i++) {
  const y = await M.p.evaluate(() => (!document.getElementById('kaplama').hidden ? document.getElementById('kaplama-yazi').textContent : ''));
  if (/Video geliyor/.test(y)) aktarim = y;
  await bekle(150);
}
sonuc.aktarimYazisi = aktarim;
if (process.env.VIDEO_HATA) {
  await bekle(15000);
  const kap = (p) => p.evaluate(() => (!document.getElementById('kaplama').hidden ? document.getElementById('kaplama-yazi').textContent + ' | düğme: ' + (document.getElementById('kaplama-dugme').hidden ? '-' : document.getElementById('kaplama-dugme').textContent) : 'kaplama yok'));
  sonuc.hata = { host: await kap(H.p), misafir: await kap(M.p) };
  await M.p.screenshot({ path: path.join(cikti, 'video-hata-misafir.png') });
  await H.p.screenshot({ path: path.join(cikti, 'video-hata-host.png') });
  await H.b.close();
  await M.b.close();
  sunucu.close();
  ps.kill();
  process.exit(0);
}
await oyundaMi(H.p);
await oyundaMi(M.p);
await bekle(2500);
const bilgiV = (p) => p.evaluate(() => {
  const o = window.__yapboz.oyun;
  const yb = o.oda.durum.yapboz;
  return { video: !!o.video, oynuyor: !!(o.video && !o.video.video.paused), videoKare: o.video ? o.video.kareSayisi : 0, yb: { adet: yb.adet, video: !!yb.video, sahte: (yb.sahte || []).length, paylasim: !!yb.sahip }, dugme: document.getElementById('d-hareket').hidden ? null : document.getElementById('d-hareket').textContent, ust: document.getElementById('oyun-durum').textContent, no: o.oda.durum.yapbozNo, asama: o.oda.durum.asama, mime: o.video && o.video.video.currentSrc ? (window.__sonMime || '') : '', ct: o.video ? Math.round(o.video.video.currentTime * 10) / 10 : null, rs: o.video ? o.video.video.readyState : null, yeniden: o.video ? o.video.yeniden || 0 : 0 };
});
adim('sonuc.oyun60 =');
sonuc.oyun60 = await Promise.all([H.p, M.p].map(bilgiV));
const olc = (p, ms = 4000) => p.evaluate(async (ms) => {
  const o = window.__yapboz.oyun;
  const k0 = o.video ? o.video.kareSayisi : 0;
  let n = 0;
  const t0 = performance.now();
  await new Promise((ok) => {
    const f = (t) => {
      n++;
      if (t - t0 < ms) requestAnimationFrame(f);
      else ok();
    };
    requestAnimationFrame(f);
  });
  return { fps: Math.round((n / ms) * 10000) / 10, videoKare: (o.video ? o.video.kareSayisi : 0) - k0 };
}, ms);
const ikisiOlc = async () => {
  // oda kuranın eli gezer (iki ekranda da çizim değişsin)
  let bitti = false;
  const gez = (async () => { let t = 0; while (!bitti) { await H.p.mouse.move(480 + Math.cos(t) * 200, 380 + Math.sin(t) * 120); t += 0.1; await bekle(30); } })();
  const r = await Promise.all([olc(H.p), olc(M.p)]);
  bitti = true;
  await gez;
  return { host: r[0], misafir: r[1] };
};
adim('sonuc.fps60 =');
sonuc.fps60 = await ikisiOlc();
await H.p.screenshot({ path: path.join(cikti, 'video-iki-1-host.png') });
await M.p.screenshot({ path: path.join(cikti, 'video-iki-1-misafir.png') });
// arkadaş hareketi kapatır (dokunarak)
const cdp = await M.p.target().createCDPSession();
const dugme = await M.p.evaluate(() => { const r = document.getElementById('d-hareket').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: dugme.x, y: dugme.y, id: 1 }] });
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: dugme.x, y: dugme.y, id: 1 }] });
await bekle(1500);
adim('sonuc.kapali =');
sonuc.kapali = await Promise.all([H.p, M.p].map(bilgiV));
sonuc.kapaliOlcum = await ikisiOlc();
await M.p.screenshot({ path: path.join(cikti, 'video-iki-2-misafir-kapali.png') });
// yeniden aç
await M.p.evaluate(() => document.getElementById('d-hareket').click());
await bekle(1000);
sonuc.yenidenAcik = (await bilgiV(M.p)).oynuyor;
// 100 ve 150 parça (aynı video, yeni yapboz)
for (const n of [100, 150]) {
  await H.p.evaluate(() => document.getElementById('d-yeni').click());
  await bekle(800);
  await H.p.click(`#parca-secim [data-n="${n}"]`);
  await H.p.click('#paylasim-secim [data-p="1"]');
  await H.p.click('#sahte-secim [data-s="1"]');
  await bekle(300);
  await H.p.click('#basla');
  await bekle(1500);
  await oyundaMi(H.p);
  await oyundaMi(M.p);
  await bekle(3000);
  adim('oyun' + n);
  sonuc['oyun' + n] = await Promise.all([H.p, M.p].map(bilgiV));
  sonuc['fps' + n] = await ikisiOlc();
  await bekle(5000);
  sonuc['fps' + n + 'b'] = await ikisiOlc();
}
await M.p.evaluate(() => document.getElementById('d-hareket').click());
await bekle(800);
sonuc.fps150misafirKapali = await ikisiOlc();
await M.p.evaluate(() => document.getElementById('d-hareket').click());
// oda kuran sayfayı yeniler: video depodan geri gelir
await H.p.reload();
await oyundaMi(H.p);
await bekle(3000);
adim('sonuc.yenilenince =');
sonuc.yenilenince = await Promise.all([H.p, M.p].map(bilgiV));
await bekle(8000);
sonuc.yenilenince8sn = await Promise.all([H.p, M.p].map(bilgiV));
// fotoğrafa dönüş: yeni görsel seçilince video kalkar
await H.p.evaluate(() => document.getElementById('d-yeni').click());
await bekle(800);
await H.p.click('#parca-secim [data-n="60"]');
await (await H.p.$('#dosya')).uploadFile(resimler[0]);
try {
  await H.p.waitForFunction(() => !document.getElementById('basla').disabled && /×/.test(document.getElementById('gorsel-durum').textContent) && !/video/.test(document.getElementById('gorsel-durum').textContent), { timeout: 30000 });
} catch (e) {
  sonuc.fotoHata = await H.p.evaluate(() => ({ durum: document.getElementById('gorsel-durum').textContent, basla: document.getElementById('basla').disabled, ipucu: document.getElementById('basla-ipucu').textContent, lobi: !document.getElementById('ekran-lobi').hidden }));
  await H.p.screenshot({ path: path.join(cikti, 'video-iki-hata.png') });
  throw e;
}
await H.p.click('#basla');
await bekle(1500);
await oyundaMi(H.p);
await oyundaMi(M.p);
await bekle(2000);
adim('sonuc.fotograf =');
sonuc.fotograf = await Promise.all([H.p, M.p].map(bilgiV));
sonuc.fotoFps60 = await ikisiOlc();
// karşılaştırma: aynı iki tarayıcıda fotoğrafla 150 parça
await H.p.evaluate(() => document.getElementById('d-yeni').click());
await bekle(800);
await H.p.click('#parca-secim [data-n="150"]');
await H.p.click('#basla');
await bekle(1500);
await oyundaMi(H.p);
await oyundaMi(M.p);
await bekle(8000);
sonuc.fotoFps150 = await ikisiOlc();
console.log('sonuc', JSON.stringify(sonuc));
console.log('hatalar:', hatalar.length ? hatalar.join(' | ') : 'yok');
await H.b.close();
await M.b.close();
sunucu.close();
ps.kill();
