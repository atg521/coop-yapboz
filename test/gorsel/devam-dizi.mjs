// Kaldığın yerden devam ve baştan sona bitirme, gerçek tarayıcıda iki ayrı profille (yerel sinyal sunucusu).
// Oda kuranın tarayıcısı tamamen kapatılıp aynı profille yeniden açılır; "Yarım kalana dön". Çıktı: test/cikti/devam-*.png
// Çalıştırma: CHROMIUM_MODULLERI=/yol/node_modules node test/gorsel/devam-dizi.mjs
// PAYLASIM=1: lobide "Paylaşılmış parçalar" açık; her adımda sahiplik yoklanır (çıktı: test/cikti/paylasim-iki-*.png)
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
const hatalar = [];
const profil = (ad) => {
  const d = `/tmp/devam-profil-${ad}`;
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
// paylaşılmış parçalar: oda kuran arkadaşının bir tek parçasını tutmaya çalışır (olmamalı), arkadaşı tutar ve bırakır
async function paylasimYokla(ad) {
  if (!process.env.PAYLASIM) return;
  const gid = await M.p.evaluate(() => {
    const d = window.__yapboz.oda.durum;
    const e = Object.entries(d.gruplar).find(([, g]) => !g.o && g.t === null && g.p.length === 1 && d.yapboz.sahip && d.yapboz.sahip[g.p[0]] === 1);
    return e ? Number(e[0]) : null;
  });
  const dene = (p, g) =>
    p.evaluate((g) => {
      const app = window.__yapboz;
      const d = app.oda.durum;
      const ot = app.oda.oturum;
      const gr = d.gruplar[g];
      const yb = d.yapboz;
      const pid = gr.p[0];
      const x = gr.x + (pid % yb.sutun) * yb.pw + yb.pw / 2;
      const y = gr.y + Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
      ot.elHareket(x, y);
      return ot.tut(g, x, y);
    }, g);
  const r = { gid, sahipVar: await H.p.evaluate(() => !!window.__yapboz.oda.durum.yapboz.sahip) };
  if (gid === null) return (sonuc['paylasim-' + ad] = r);
  r.hostTuttu = await dene(H.p, gid);
  await bekle(900);
  r.hostYazi = await H.p.evaluate(() => document.getElementById('ipucu').textContent);
  r.misafirYazi = await M.p.evaluate(() => document.getElementById('ipucu').textContent);
  r.hostTutan = await H.p.evaluate((g) => window.__yapboz.oda.durum.gruplar[g].t, gid);
  await H.p.screenshot({ path: path.join(cikti, `paylasim-iki-${ad}-host.png`) });
  await M.p.screenshot({ path: path.join(cikti, `paylasim-iki-${ad}-misafir.png`) });
  r.misafirTuttu = await dene(M.p, gid);
  await bekle(900);
  r.misafirTutan = await M.p.evaluate((g) => { const t = window.__yapboz.oda.durum.gruplar[g].t; return t && t === window.__yapboz.oyuncuId; }, gid);
  await M.p.evaluate(() => window.__yapboz.oda.oturum.birak());
  await bekle(700);
  sonuc['paylasim-' + ad] = r;
}

// 1) oda kur, misafir bağlansın, resim seç, başla
let H = await ac('host', PH);
let M = await ac('misafir', PM);
await H.p.goto(`http://127.0.0.1:${port}/`);
await H.p.click('#oda-kur');
await H.p.waitForFunction(() => document.getElementById('oda-linki').value.includes('#'), { timeout: 20000 });
const link = (await H.p.evaluate(() => document.getElementById('oda-linki').value)).replace(/^https?:\/\/[^/]+/, `http://127.0.0.1:${port}`);
await M.p.goto(link);
await H.p.waitForFunction(() => /bağlandı|katıldı|hazır/i.test(document.getElementById('lobi-arkadas').textContent), { timeout: 30000 });
await (await H.p.$('#dosya')).uploadFile(resim);
await H.p.click('#parca-secim [data-n="60"]');
if (process.env.PAYLASIM) await H.p.click('#paylasim-secim [data-p="1"]');
await H.p.waitForFunction(() => !document.getElementById('basla').disabled, { timeout: 20000 });
await H.p.click('#basla');
await oyundaMi(H.p);
await oyundaMi(M.p);
// yüzük: host altın, misafir gümüş
await H.p.click('#d-yuzuk');
await M.p.click('#d-yuzuk');
await M.p.click('#d-yuzuk');
await bekle(2500);
sonuc.yerlesen = await yerlestir(H.p, 4);
sonuc.yerlesenM = await yerlestir(M.p, 2);
await bekle(3000);
sonuc.once = { h: await bilgi(H.p), m: await bilgi(M.p) };
await H.p.screenshot({ path: path.join(cikti, 'devam-1-once.png') });
await paylasimYokla('1-baslangic');

if (!process.env.SADECE_BITIR) {
// 2) host tarayıcısını tamamen kapat; misafir açık bekler
await bekle(1200);
await H.b.close();
await bekle(6000);
sonuc.hostYokken = await bilgi(M.p);
await M.p.screenshot({ path: path.join(cikti, 'devam-2-misafir-bekliyor.png') });
H = await ac('host', PH);
await H.p.goto(`http://127.0.0.1:${port}/`);
await bekle(1500);
sonuc.giris = await H.p.evaluate(() => ({ gorunur: !document.getElementById('yarim-kalan').hidden, yazi: document.getElementById('yarim-kalan-yazi').textContent }));
await H.p.screenshot({ path: path.join(cikti, 'devam-3-giris.png') });
if (sonuc.giris.gorunur) {
  await H.p.click('#yarim-kalan-ac');
  sonuc.geriAcilis = await bekleKosul(async () => {
    const h = await bilgi(H.p);
    const m = await bilgi(M.p);
    const mBagli = h.oyuncular && Object.entries(h.oyuncular).some(([k, v]) => k !== h.ben && v.bagli);
    return { tamam: h.gorsel && mBagli && m.gorsel && m.asama === 'oyun', h, m };
  }, 60000, 'host geri açılınca açık bekleyen misafir bağlanmadı');
  await bekle(2000);
  sonuc.sonra = { h: await bilgi(H.p), m: await bilgi(M.p) };
  await H.p.screenshot({ path: path.join(cikti, 'devam-4-host-dondu.png') });
  await paylasimYokla('2-host-dondu');
  await M.p.screenshot({ path: path.join(cikti, 'devam-4-misafir.png') });
}
// 3) misafir eski linki yeniden açar (yenile)
await M.p.goto('about:blank');
await bekle(1500);
await M.p.goto(link);
sonuc.misafirYeniden = await bekleKosul(async () => {
  const h = await bilgi(H.p);
  const m = await bilgi(M.p);
  const mBagli = h.oyuncular && Object.entries(h.oyuncular).some(([k, v]) => k !== h.ben && v.bagli);
  return { tamam: mBagli && m.gorsel && m.asama === 'oyun', h, m };
}, 60000, 'misafir eski linkle bağlanamadı');

// 4) ikisi de kapatır, önce host sonra misafir açar
await bekle(1500);
await H.b.close();
await M.b.close();
await bekle(4000);
H = await ac('host', PH);
await H.p.goto(`http://127.0.0.1:${port}/`);
await bekle(1500);
sonuc.giris2 = await H.p.evaluate(() => ({ gorunur: !document.getElementById('yarim-kalan').hidden, yazi: document.getElementById('yarim-kalan-yazi').textContent }));
if (sonuc.giris2.gorunur) {
  await H.p.click('#yarim-kalan-ac');
  M = await ac('misafir', PM);
  await M.p.goto(link);
  sonuc.ikisiKapali = await bekleKosul(async () => {
    const h = await bilgi(H.p);
    const m = await bilgi(M.p);
    const mBagli = h.oyuncular && Object.entries(h.oyuncular).some(([k, v]) => k !== h.ben && v.bagli);
    return { tamam: h.gorsel && mBagli && m.gorsel && m.asama === 'oyun', h, m };
  }, 60000, 'ikisi kapatıp açınca bağlanmadılar');
  await bekle(2000);
  sonuc.sonra2 = { h: await bilgi(H.p), m: await bilgi(M.p) };
  await H.p.screenshot({ path: path.join(cikti, 'devam-5-ikisi-host.png') });
  await paylasimYokla('3-ikisi-dondu');
  await M.p.screenshot({ path: path.join(cikti, 'devam-5-ikisi-misafir.png') });
}

}
// 5) baştan sona bitir: kalan parçaları ikisi dizer, son parça iki elle
if (!process.env.BITIRME_YOK) {
  const kalanlar = async () => (await bilgi(H.p)).toplam - (await bilgi(H.p)).yerinde;
  for (let tur = 0; tur < 40 && (await kalanlar()) > 1; tur++) {
    await yerlestir(H.p, 6);
    if ((await kalanlar()) > 1) await yerlestir(M.p, 6);
  }
  await bekle(1500);
  sonuc.sonParcaOnce = await bilgi(H.p);
  // son parça: host tutar, misafir ikinci el olarak tutar, ikisi doğru yere, misafir bırakır
  const son = await H.p.evaluate(() => Number(Object.entries(window.__yapboz.oda.durum.gruplar).find(([, g]) => !g.o)[0]));
  sonuc.sonParca = son;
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
  await H.p.evaluate(() => { window.__ol = []; window.__yapboz.oda.dinle((o) => { if (['tutuldu','tutuldu2','elCekti','birakildi','serbest','cekismeSonu','asama'].includes(o.tip)) window.__ol.push([Math.round(performance.now()), o.tip, o.o, o.t, o.cekisme, o.sonParca, o.oturdu, o.hx, o.hy]); }); });
  // paylaşılmış parçalarda son parçayı önce sahibi tutar, öbürü ikinci el olarak tutunur
  const sonSahip = await H.p.evaluate((g) => { const d = window.__yapboz.oda.durum; return d.yapboz.sahip ? d.yapboz.sahip[d.gruplar[g].p[0]] : 0; }, son);
  sonuc.sonSahip = sonSahip;
  const [ilk, ikinci] = sonSahip === 1 ? [M.p, H.p] : [H.p, M.p];
  sonuc.hTuttu = await tutOrta(ilk, son);
  await bekle(800);
  sonuc.mTuttu = await tutOrta(ikinci, son);
  await bekle(1200);
  for (const p of [H.p, M.p]) await p.evaluate(() => { const ot = window.__yapboz.oda.oturum; if (ot.tutma) ot.elHareket(ot.tutma.ox, ot.tutma.oy); });
  await bekle(800);
  await M.p.evaluate(() => window.__yapboz.oda.oturum.birak());
  await bekle(1500);
  sonuc.sonOlaylar = await H.p.evaluate(() => window.__ol);
  sonuc.sonDurum = await H.p.evaluate((g) => { const gr = window.__yapboz.oda.host.durum.gruplar[g]; if (!gr) return { yok: true, asama: window.__yapboz.oda.host.durum.asama }; return { t: gr.t, t2: gr.t2, x: gr.x, y: gr.y, o: gr.o, a: gr.a }; }, son);
  sonuc.bitti = await bekleKosul(async () => {
    const h = await bilgi(H.p);
    const m = await bilgi(M.p);
    return { tamam: h.asama === 'bitti' && m.asama === 'bitti' && /^Bitti/.test(h.kaplama) && /^Bitti/.test(m.kaplama), h, m };
  }, 20000, 'bitmedi');
  await H.p.screenshot({ path: path.join(cikti, 'devam-6-bitti-host.png') });
  await M.p.screenshot({ path: path.join(cikti, 'devam-6-bitti-misafir.png') });
  sonuc.bittiSonraKalici = await H.p.evaluate(() => localStorage.getItem('cy:sonOda'));
  // yeni görsel: lobi, yeniden başla
  if (sonuc.bitti) {
    await H.p.click('#kaplama-dugme');
    await bekle(1000);
    sonuc.yeniLobi = (await bilgi(H.p)).ekran;
  }
}
const kisa = (b) => b && { rol: b.rol, ekran: b.ekran, asama: b.asama, yerinde: b.yerinde, toplam: b.toplam, gorsel: b.gorsel, sure: b.sure, oyuncular: b.oyuncular, kaplama: b.kaplama };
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
