// Rastgele fotoğraf, gerçek tarayıcıda iki ayrı profille (yerel sinyal sunucusu): oda kuran "Rastgele fotoğraf"
// seçip iki fotoğraf ekler, arkadaşı da kendi kutusundan iki fotoğraf ekler; başlayınca resim iki ekranda da
// gizli; oda kuran tarayıcıyı kapatıp yarım kalana dönünce de gizli; bitince açılır; yeni görselde kalan sayısı
// bir azalır. PAYLASIM=1 ile paylaşılmış parçalar da açık. Çıktı: test/cikti/rastgele-*.png
// Çalıştırma: CHROMIUM_MODULLERI=/yol/node_modules node test/gorsel/rastgele-dizi.mjs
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
  const f = path.join(cikti, `rastgele-resim-${no}.png`);
  fs.writeFileSync(f, c.toBuffer('image/png'));
  return f;
};
const resimler = [resimYap(1, 1200, 800), resimYap(2, 1100, 820), resimYap(3, 1200, 760), resimYap(4, 1000, 800)];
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
  const d = `/tmp/rastgele-profil-${ad}`;
  fs.rmSync(d, { recursive: true, force: true });
  return d;
};
const PH = profil('host');
const PM = profil('misafir');
async function ac(ad, dizin) {
  const b = await puppeteer.launch({ executablePath: await chromium.executablePath(), userDataDir: dizin, args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], headless: true });
  const p = (await b.pages())[0] || (await b.newPage());
  await p.setViewport({ width: 1200, height: 760 });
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
// n grup yerine koy (oturum ile: tut, doğru yere götür, bırak)
async function yerlestir(p, n, haric = null) {
  return p.evaluate(
    async (n, haric) => {
      const app = window.__yapboz;
      const ot = app.oda.oturum;
      const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
      let k = 0;
      for (const [gid, g] of Object.entries(app.oda.durum.gruplar)) {
        if (k >= n) break;
        if (g.o || g.t !== null || Number(gid) === haric) continue;
        const yb = app.oda.durum.yapboz;
        // dönük parça: önce düz çevir (her dokunuş çeyrek tur)
        for (let i = 0; i < 4 && app.oda.durum.gruplar[gid].a; i++) {
          ot.dondur(Number(gid));
          await bekle(450);
        }
        if (app.oda.durum.gruplar[gid].a) continue;
        const pid = g.p[0];
        const x = g.x + (pid % yb.sutun) * yb.pw + yb.pw / 2;
        const y = g.y + Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
        ot.elHareket(x, y);
        await bekle(60);
        if (!ot.tut(Number(gid), x, y)) continue;
        await bekle(350);
        if (!ot.tutma) continue;
        ot.elHareket(ot.tutma.ox, ot.tutma.oy);
        await bekle(250);
        ot.birak();
        await bekle(350);
        k++;
      }
      return k;
    },
    n,
    haric,
  );
}
const bekleKosul = async (fn, ms, ad) => {
  const t0 = Date.now();
  let son;
  while (Date.now() - t0 < ms) {
    son = await fn();
    if (son && son.tamam) return son;
    await bekle(400);
  }
  console.log('OLMADI:', ad, JSON.stringify(son));
  return null;
};
const sonuc = {};
// 1) oda kur, misafir bağlansın, rastgele fotoğraf: ikisi de iki fotoğraf ekler
let H = await ac('host', PH);
let M = await ac('misafir', PM);
await H.p.goto(`http://127.0.0.1:${port}/`);
await H.p.click('#oda-kur');
await H.p.waitForFunction(() => document.getElementById('oda-linki').value.includes('#'), { timeout: 20000 });
const link = (await H.p.evaluate(() => document.getElementById('oda-linki').value)).replace(/^https?:\/\/[^/]+/, `http://127.0.0.1:${port}`);
await M.p.goto(link);
await H.p.waitForFunction(() => /bağlandı|katıldı|hazır/i.test(document.getElementById('lobi-arkadas').textContent), { timeout: 30000 });
await H.p.click('#parca-secim [data-n="60"]');
if (process.env.PAYLASIM) await H.p.click('#paylasim-secim [data-p="1"]');
await H.p.click('#gorsel-tur [data-r="1"]');
await (await H.p.$('#dosya')).uploadFile(resimler[0], resimler[1]);
await M.p.waitForFunction(() => !document.getElementById('foto-paneli').hidden, { timeout: 20000 });
await bekle(1500);
sonuc.misafirKutusu = await bilgi(M.p);
await M.p.screenshot({ path: path.join(cikti, 'rastgele-1-misafir-kutu.png') });
await (await M.p.$('#foto-dosya')).uploadFile(resimler[2], resimler[3]);
sonuc.hostSayilar = await bekleKosul(async () => {
  const y = await H.p.evaluate(() => document.getElementById('gorsel-durum').textContent);
  return { tamam: /Sen 2, arkadaşın 2 fotoğraf/.test(y), y };
}, 60000, 'arkadaşın fotoğrafları gelmedi');
sonuc.misafirSayilar = await M.p.evaluate(() => document.getElementById('foto-durum').textContent);
sonuc.lobi = await H.p.evaluate(() => ({ onizleme: !document.getElementById('onizleme').hidden, basla: !document.getElementById('basla').disabled, ipucu: document.getElementById('basla-ipucu').textContent }));
await H.p.screenshot({ path: path.join(cikti, 'rastgele-2-lobi.png') });
await M.p.screenshot({ path: path.join(cikti, 'rastgele-2-misafir.png') });
await H.p.click('#basla');
await oyundaMi(H.p);
await oyundaMi(M.p);
await bekle(2500);
sonuc.oyunda = { h: await bilgi(H.p), m: await bilgi(M.p) };
await H.p.screenshot({ path: path.join(cikti, 'rastgele-3-oyun-host.png') });
await M.p.screenshot({ path: path.join(cikti, 'rastgele-3-oyun-misafir.png') });
if (process.env.ERKEN) {
  console.log('misafir ipucu', JSON.stringify(await M.p.evaluate(() => ({ g: [...(window.__yapboz.oyun.gosterilen || [])], i: document.getElementById('ipucu').textContent, h: document.getElementById('ipucu').hidden, no: window.__yapboz.oda.durum.yapbozNo }))));
  console.log('host ipucu', JSON.stringify(await H.p.evaluate(() => ({ g: [...(window.__yapboz.oyun.gosterilen || [])], i: document.getElementById('ipucu').textContent, h: document.getElementById('ipucu').hidden, no: window.__yapboz.oda.durum.yapbozNo }))));
  process.exit(0);
}
sonuc.yerlesen = await yerlestir(H.p, 4);
await bekle(1500);

// 2) oda kuran tarayıcıyı kapatır, yeniden açıp yarım kalana döner: resim yine gizli
await H.b.close();
await bekle(4000);
H = await ac('host', PH);
await H.p.goto(`http://127.0.0.1:${port}/`);
await bekle(1500);
await H.p.click('#yarim-kalan-ac');
sonuc.geriAcilis = await bekleKosul(async () => {
  const h = await bilgi(H.p);
  const m = await bilgi(M.p);
  const mBagli = h.oyuncular && Object.entries(h.oyuncular).some(([k, v]) => k !== h.ben && v.bagli);
  return { tamam: h.gorsel && mBagli && m.gorsel && m.asama === 'oyun', h, m };
}, 60000, 'yarım kalana dönüş olmadı');
await bekle(2000);
sonuc.donunce = { h: await bilgi(H.p), m: await bilgi(M.p) };
await H.p.screenshot({ path: path.join(cikti, 'rastgele-4-donunce-host.png') });

// 3) bitir: kalanlar dizilir, son parça iki elle; bitince resim açılır
const kalanlar = async () => (await bilgi(H.p)).toplam - (await bilgi(H.p)).yerinde;
for (let tur = 0; tur < 40 && (await kalanlar()) > 1; tur++) {
  await yerlestir(H.p, 6);
  if ((await kalanlar()) > 1) await yerlestir(M.p, 6);
}
await bekle(1500);
const son = await H.p.evaluate(() => Number(Object.entries(window.__yapboz.oda.durum.gruplar).find(([, g]) => !g.o)[0]));
const tutOrta = (p, g) =>
  p.evaluate((g) => {
    const app = window.__yapboz;
    const d = app.oda.durum;
    const ot = app.oda.oturum;
    const gr = d.gruplar[g];
    const k = ot.grupKonumu(g, (oid) => app.oda.uzakEl(oid)) || gr;
    const yb = d.yapboz;
    const pid = gr.p[0];
    const x = k.x + (pid % yb.sutun) * yb.pw + yb.pw / 2;
    const y = k.y + Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
    ot.elHareket(x, y);
    return ot.tut(g, x, y, k);
  }, g);
const sonSahip = await H.p.evaluate((g) => { const d = window.__yapboz.oda.durum; return d.yapboz.sahip ? d.yapboz.sahip[d.gruplar[g].p[0]] : 0; }, son);
const [ilk, ikinci] = sonSahip === 1 ? [M.p, H.p] : [H.p, M.p];
sonuc.sonParcaOnce = { h: await bilgi(H.p), m: await bilgi(M.p) };
sonuc.tut1 = await tutOrta(ilk, son);
await bekle(800);
sonuc.tut2 = await tutOrta(ikinci, son);
await bekle(1200);
for (const p of [H.p, M.p]) await p.evaluate(() => { const ot = window.__yapboz.oda.oturum; if (ot.tutma) ot.elHareket(ot.tutma.ox, ot.tutma.oy); });
await bekle(800);
await ikinci.evaluate(() => window.__yapboz.oda.oturum.birak());
sonuc.bitti = await bekleKosul(async () => {
  const h = await bilgi(H.p);
  const m = await bilgi(M.p);
  return { tamam: h.asama === 'bitti' && m.asama === 'bitti' && /^Bitti/.test(h.kaplama) && /^Bitti/.test(m.kaplama), h, m };
}, 20000, 'bitmedi');
await H.p.screenshot({ path: path.join(cikti, 'rastgele-5-bitti-host.png') });
await M.p.screenshot({ path: path.join(cikti, 'rastgele-5-bitti-misafir.png') });
// 4) yeni görsel: lobide sayılar aynı, çıkmamış fotoğraf bir az; arkadaşın kutusu yeniden açılır
if (sonuc.bitti) {
  await H.p.click('#kaplama-dugme');
  await bekle(1500);
  sonuc.yeniLobi = await H.p.evaluate(() => ({ yazi: document.getElementById('gorsel-durum').textContent, onizleme: !document.getElementById('onizleme').hidden, basla: !document.getElementById('basla').disabled }));
  sonuc.yeniMisafir = (await bilgi(M.p)).fotoPaneli;
}
const kisa = (b) => b && { rol: b.rol, ekran: b.ekran, asama: b.asama, yerinde: b.yerinde, toplam: b.toplam, gorsel: b.gorsel, gizli: b.gizli, paylasim: b.paylasim, resimGorunur: b.resimGorunur, buyutGorunur: b.buyutGorunur, fotoPaneli: b.fotoPaneli, kaplama: b.kaplama };
for (const [k, v] of Object.entries(sonuc)) {
  if (v && typeof v === 'object' && (v.h || v.m)) console.log(k, JSON.stringify({ h: kisa(v.h), m: kisa(v.m) }));
  else if (v && typeof v === 'object' && v.ekran) console.log(k, JSON.stringify(kisa(v)));
  else console.log(k, JSON.stringify(v));
}
console.log('hatalar:', hatalar.length ? hatalar.slice(0, 12) : 'yok');
try { await H.b.close(); } catch (e) {}
try { await M.b.close(); } catch (e) {}
sunucu.close();
ps.kill();
