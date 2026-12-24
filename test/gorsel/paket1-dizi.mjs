// 3. aşama, 1. paket görüntü dizileri (host ekranından, happy-dom + napi-rs/canvas; bir tarayıcı değildir):
// fırlatma, birleşme, masa sarsılması, beşlik, tıkırdatma, uyku. Her biri için kareler ve tek sayfa özet:
// test/cikti/paket1-<ad>-ozet.png
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { baslat, surecler, kosulBekle, bekle } from '../yardimci/surec.mjs';
import { AYARLAR } from '../../js/ayarlar.js';

const require = createRequire(import.meta.url);
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const cikti = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'cikti');
fs.mkdirSync(cikti, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cy-p1d-'));

async function ozet(ad, kareler, merkez, kw = 440, kh = 300) {
  const n = kareler.length;
  const kolon = Math.min(n, 4);
  const satir = Math.ceil(n / kolon);
  const sayfa = createCanvas(kw * kolon, (kh + 22) * satir);
  const s = sayfa.getContext('2d');
  s.fillStyle = '#fff';
  s.fillRect(0, 0, sayfa.width, sayfa.height);
  for (let i = 0; i < n; i++) {
    const im = await loadImage(kareler[i].dosya);
    const x0 = Math.max(0, Math.min(im.width - kw, merkez[0] - kw / 2));
    const y0 = Math.max(0, Math.min(im.height - kh, merkez[1] - kh / 2));
    const ox = (i % kolon) * kw;
    const oy = Math.floor(i / kolon) * (kh + 22);
    s.drawImage(im, x0, y0, kw, kh, ox, oy + 22, kw, kh);
    s.fillStyle = '#222';
    s.font = '15px sans-serif';
    s.fillText(kareler[i].ad, ox + 6, oy + 16);
  }
  const dosya = path.join(cikti, `paket1-${ad}-ozet.png`);
  fs.writeFileSync(dosya, sayfa.toBuffer('image/png'));
  console.log(`yazıldı: ${dosya}`);
}

try {
  const sunucu = baslat('peer-sunucu.mjs', ['0']);
  const { port } = await sunucu.hazir;
  const host = baslat('tarayici-sureci.mjs', [], { URL: 'http://localhost:8080/oyun/index.html', PORT: String(port), DEPO_DOSYA: path.join(tmp, 'h.json') });
  await host.hazir;
  await host.komut('tikla', { el: 'oda-kur' });
  const b = await kosulBekle(async () => {
    const x = await host.komut('bilgi');
    return { tamam: x.link.includes('#oda='), ...x };
  }, 10000, 'lobi');
  const misafir = baslat('tarayici-sureci.mjs', [], { URL: b.link, PORT: String(port), DEPO_DOSYA: path.join(tmp, 'm.json') });
  await misafir.hazir;
  await kosulBekle(async () => ({ tamam: (await host.komut('bilgi')).lobiArkadas === 'Arkadaşın bağlandı' }), 30000, 'bağlantı');
  await host.komut('gorselVer', { w: 4000, h: 3000 }, 60000);
  await host.komut('parcaSec', { n: 100 });
  await host.komut('tikla', { el: 'basla' });
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.asama === 'oyun' && mm.gorselHazir && hh.ozet === mm.ozet && mm.gorunenEkran === 'ekran-oyun' };
  }, 60000, 'oyun');
  await bekle(1000);
  const kaydet = async (oda, ad, liste, on) => {
    const dosya = path.join(cikti, `paket1-${on}-${String(liste.length).padStart(2, '0')}.png`);
    await oda.komut('birlesikGoruntu', { dosya });
    liste.push({ dosya, ad });
  };

  // 1) fırlatma: parça bırakıldığı yerden sağa kayar
  {
    const kareler = [];
    const f = await host.komut('parcaFirlat', { dx: 260, dy: 20, sure: 100 });
    const yerler = [];
    const bas = Date.now();
    for (let i = 0; i < 8; i++) {
      const y = await host.komut('cizimYeri', { g: f.gid });
      yerler.push(y.ekran && y.ekran.map(Math.round));
      await kaydet(host, `${Date.now() - bas} ms`, kareler, 'firlatma');
      await bekle(60);
    }
    console.log(`fırlatılan parçanın ekrandaki yeri: ${JSON.stringify(yerler)}`);
    const son = yerler[yerler.length - 1] || [f.ex, f.ey];
    await ozet('firlatma', kareler, [(f.ex + son[0]) / 2, son[1]], 640, 260);
  }
  await bekle(800);

  // 2) birleşme: parça yerine oturunca kısa zıplar, kenarı parlar
  {
    const kareler = [];
    const t = await host.komut('parcaSurukle', { yerine: true, duz: true, birakma: true });
    const hb = await host.komut('bilgi');
    const el = hb.eller.find((e) => e.ben);
    const yer = [el.x * hb.kam.k + hb.kam.ox, el.y * hb.kam.k + hb.kam.oy];
    await kaydet(host, 'bırakmadan önce', kareler, 'birlesme');
    await host.komut('birak');
    // el çekilsin ki parça görünsün
    await host.komut('imlec', { sx: yer[0] + 160, sy: yer[1] + 170 });
    for (let i = 0; i < 7; i++) {
      await bekle(i === 0 ? 20 : 70);
      await kaydet(host, `${i === 0 ? 20 : 20 + i * 70} ms`, kareler, 'birlesme');
    }
    void t;
    await ozet('birlesme', kareler, yer, 380, 260);
  }
  await bekle(800);

  // 3) masa sarsılması: 24 parçalık grup gevşek parçaların arasına hızla bırakılır
  {
    const kareler = [];
    const hb = await host.komut('bilgi');
    // grubu masanın sol altına, gevşek parçaların yanına
    const gk = await host.komut('buyukGrup', { n: 24, sutun: 6 });
    await bekle(600);
    const f0 = host.komut('parcaFirlat', { g: gk.g, dx: 140, dy: 0, sure: 90, bekle: 600 });
    await bekle(600 + 40);
    await kaydet(host, 'tutarken', kareler, 'sarsinti');
    const f = await f0;
    for (let i = 0; i < 6; i++) {
      await bekle(i === 0 ? 30 : 70);
      await kaydet(host, `${i === 0 ? 30 : 30 + i * 70} ms`, kareler, 'sarsinti');
    }
    const son = await host.komut('bilgi');
    console.log(`sarsılma olayları: ${son.olaylar.slice(-6).join(',')}`);
    void hb;
    await ozet('sarsinti', kareler, [f.ex, f.ey], 560, 380);
  }
  await bekle(800);

  // 4) beşlik: misafirin boş eli host'un boş eline hızla gelir (misafir ekranı)
  {
    const kareler = [];
    await host.komut('imlec', { sx: 620, sy: 380 });
    await misafir.komut('imlec', { sx: 300, sy: 400 });
    await bekle(1500);
    const m = await misafir.komut('bilgi');
    const hk = m.eller.find((e) => !e.ben);
    const hs = [hk.x * m.kam.k + m.kam.ox, hk.y * m.kam.k + m.kam.oy];
    await kaydet(misafir, 'önce', kareler, 'beslik');
    const yol = misafir.komut('imlecYolu', { a: [hs[0] - 300, hs[1] + 10], b: [hs[0] - 2, hs[1]], sure: 140 });
    for (let i = 0; i < 7; i++) {
      await bekle(60);
      await kaydet(misafir, `${(i + 1) * 60} ms`, kareler, 'beslik');
    }
    await yol;
    const mm = await misafir.komut('bilgi');
    console.log(`beşlik olayları: ${mm.olaylar.slice(-5).join(',')}`);
    await ozet('beslik', kareler, [hs[0] - 60, hs[1]], 420, 300);
  }
  await bekle(800);

  // 5) boştaki el: misafirin eli önce tıkırdatır, sonra uyur (host ekranından, yakından)
  {
    const kareler = [];
    await misafir.komut('imlec', { sx: 420, sy: 460 });
    await bekle(500);
    const hb0 = await host.komut('bilgi');
    const k0 = hb0.eller.find((e) => !e.ben);
    const ks = [k0.x * hb0.kam.k + hb0.kam.ox, k0.y * hb0.kam.k + hb0.kam.oy];
    await host.komut('imlec', { sx: ks[0] + 400, sy: ks[1] + 200 });
    await host.komut('tekerlek', { sx: ks[0], sy: ks[1], dy: -260 });
    await misafir.komut('bostaYap', { ms: AYARLAR.el.bosta.tikirdatma + 100 });
    await bekle(400);
    for (let i = 0; i < 4; i++) {
      await kaydet(host, `tıkırdatma ${i * 90} ms`, kareler, 'bosta');
      await bekle(90);
    }
    await misafir.komut('bostaYap', { ms: AYARLAR.el.bosta.uyku + 100 });
    await bekle(1200);
    for (let i = 0; i < 3; i++) {
      await kaydet(host, `uyku ${i * 700} ms`, kareler, 'bosta');
      await bekle(700);
    }
    const hb = await host.komut('bilgi');
    const k = hb.eller.find((e) => !e.ben);
    const yer = [k.x * hb.kam.k + hb.kam.ox, k.y * hb.kam.k + hb.kam.oy];
    console.log(`karşı poz: ${hb.karsiPoz}`);
    await ozet('bosta', kareler, [yer[0] + 20, yer[1] + 30], 360, 300);
  }
} finally {
  for (const p of surecler) p.kill('SIGKILL');
}
