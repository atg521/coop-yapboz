// 3. aşama, 3. paket görüntü dizileri (happy-dom + napi-rs/canvas; bir tarayıcı değildir): parçaları ayır,
// avuçla süpürme, kola saklama, el ele, sinek. test/cikti/paket3-<ad>-ozet.png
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
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cy-p3d-'));

async function ozet(ad, kareler, merkez, kw = 440, kh = 300, buyut = 1) {
  const n = kareler.length;
  const kolon = Math.min(n, 4);
  const satir = Math.ceil(n / kolon);
  const sayfa = createCanvas(kw * buyut * kolon, (kh * buyut + 22) * satir);
  const s = sayfa.getContext('2d');
  s.fillStyle = '#fff';
  s.fillRect(0, 0, sayfa.width, sayfa.height);
  for (let i = 0; i < n; i++) {
    const im = await loadImage(kareler[i].dosya);
    const x0 = Math.max(0, Math.min(im.width - kw, merkez[0] - kw / 2));
    const y0 = Math.max(0, Math.min(im.height - kh, merkez[1] - kh / 2));
    const ox = (i % kolon) * kw * buyut;
    const oy = Math.floor(i / kolon) * (kh * buyut + 22);
    s.drawImage(im, x0, y0, kw, kh, ox, oy + 22, kw * buyut, kh * buyut);
    s.fillStyle = '#222';
    s.font = '15px sans-serif';
    s.fillText(kareler[i].ad, ox + 6, oy + 16);
  }
  const dosya = path.join(cikti, `paket3-${ad}-ozet.png`);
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
  await host.komut('parcaSec', { n: 60 });
  await host.komut('tikla', { el: 'basla' });
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.asama === 'oyun' && mm.gorselHazir && hh.ozet === mm.ozet && mm.gorunenEkran === 'ekran-oyun' };
  }, 60000, 'oyun');
  await bekle(1000);
  const kaydet = async (oda, ad, liste, on) => {
    const dosya = path.join(cikti, `paket3-${on}-${String(liste.length).padStart(2, '0')}.png`);
    await oda.komut('birlesikGoruntu', { dosya });
    liste.push({ dosya, ad });
  };
  const yb = await host.komut('yapbozBilgi');
  const s = yb.s;
  const ekr = (x, y) => [x * yb.kam.k + yb.kam.ox, y * yb.kam.k + yb.kam.oy];
  let tekler = yb.tekler;

  // 1) parçaları ayır: dört parça üst üste, sonra düğme
  {
    const kareler = [];
    const yer = { x: yb.gen + 1.4 * s, y: yb.yuk * 0.55 };
    for (let i = 0; i < 4; i++) {
      await host.komut('dunyayaBirak', { g: tekler[i], x: yer.x + i * 0.12 * s, y: yer.y + i * 0.08 * s });
      await bekle(250);
    }
    await bekle(400);
    await kaydet(host, 'üst üste', kareler, 'ayir');
    await misafir.komut('tikla', { el: 'd-ayir' });
    for (let i = 0; i < 4; i++) {
      await bekle(150);
      await kaydet(host, `ayır +${(i + 1) * 150} ms`, kareler, 'ayir');
    }
    await bekle(400);
    await kaydet(host, 'sonra', kareler, 'ayir');
    const m = (await host.komut('bilgi')).ipucu;
    console.log(`ayır ipucu (misafir bastı, host ekranı): ${m}`);
    await ozet('ayir', kareler, ekr(yer.x + 0.6 * s, yer.y), 420, 300);
  }

  // 2) avuçla süpürme: sırayla dizili üç parçanın üstünden sağ tuşla sürükle
  {
    const kareler = [];
    tekler = (await host.komut('yapbozBilgi')).tekler;
    // tahtanın boş ortasında
    const y0 = yb.yuk * 0.5;
    const x0 = yb.gen * 0.22;
    for (let i = 0; i < 3; i++) {
      await host.komut('dunyayaBirak', { g: tekler[10 + i], x: x0 + 0.9 * s + i * 0.55 * s, y: y0 + (i - 1) * 0.3 * s });
      await bekle(250);
    }
    await bekle(400);
    const [sx, sy] = ekr(x0, y0);
    await host.komut('imlecOlay', { tur: 'pointermove', sx, sy });
    await bekle(200);
    await kaydet(host, 'önce', kareler, 'supur');
    await host.komut('imlecOlay', { tur: 'pointerdown', sx, sy, button: 2 });
    const adim = (2.6 * s * yb.kam.k) / 24;
    for (let i = 1; i <= 24; i++) {
      await host.komut('imlecOlay', { tur: 'pointermove', sx: sx + i * adim, sy, button: 2 });
      await bekle(40);
      if (i % 8 === 0) await kaydet(host, `süpürüyor ${i / 8}`, kareler, 'supur');
    }
    await host.komut('imlecOlay', { tur: 'pointerup', sx: sx + 24 * adim, sy, button: 2 });
    await bekle(400);
    await kaydet(host, 'sonra', kareler, 'supur');
    console.log(`süpürme olayı: ${(await host.komut('bilgi')).olaylar.filter((x) => x === 'supurdu').length}`);
    await ozet('supur', kareler, ekr(x0 + 1.8 * s, y0), 480, 300);
  }

  // 3) kola saklama: host tek parçayı alt kenardan dışarı çeker; sonra elini masaya getirir
  {
    const kareler = [];
    const q = await host.komut('tekParcaEkranda');
    await host.komut('imlecOlay', { tur: 'pointermove', sx: q.sx, sy: q.sy });
    await bekle(60);
    await host.komut('imlecOlay', { tur: 'pointerdown', sx: q.sx, sy: q.sy });
    for (let i = 1; i <= 12; i++) {
      await host.komut('imlecOlay', { tur: 'pointermove', sx: q.sx, sy: q.sy + ((q.h + 10 - q.sy) * i) / 12 });
      await bekle(30);
    }
    await host.komut('imlecOlay', { tur: 'pointerup', sx: q.sx, sy: q.h + 10 });
    await bekle(500);
    const orta = { x: yb.gen * 0.5, y: yb.yuk * 0.55 };
    await host.komut('elDunyada', orta);
    await bekle(700);
    await kaydet(host, 'kendi ekranında', kareler, 'sakli');
    await kaydet(misafir, 'arkadaşının ekranında', kareler, 'sakli');
    const hb = await host.komut('bilgi');
    const mb = await misafir.komut('bilgi');
    console.log(`saklı: ${JSON.stringify(hb.sakli)}; kolda çizilen (host/misafir): ${hb.sakliCizildi}/${mb.sakliCizildi}`);
    // iki ekranda elin yeri farklı (kol başka kenardan gelir): her kareyi kendi elinin çevresinden kes
    const ka = hb.eller.find((e) => e.ben);
    const kb = mb.eller.find((e) => !e.ben);
    const k1 = [ka.x * hb.kam.k + hb.kam.ox, ka.y * hb.kam.k + hb.kam.oy + 80];
    const k2 = [kb.x * mb.kam.k + mb.kam.ox, kb.y * mb.kam.k + mb.kam.oy - 80];
    await ozet('sakli-kendi', [kareler[0]], k1, 260, 260, 2);
    await ozet('sakli-arkadas', [kareler[1]], k2, 260, 260, 2);
    // misafir elini host'un eline değdirir: parça düşer
    await misafir.komut('elDunyada', { x: orta.x + 2.5 * s, y: orta.y });
    await bekle(400);
    for (let i = 1; i <= 10; i++) {
      await misafir.komut('elDunyada', { x: orta.x + 2.5 * s - i * 0.24 * s, y: orta.y });
      await bekle(40);
    }
    await bekle(600);
    const h2 = await host.komut('bilgi');
    console.log(`değince: saklı ${JSON.stringify(h2.sakli)}, olaylar ${h2.olaylar.filter((x) => x === 'cikti').length}`);
  }

  // 4) el ele: iki el yavaşça buluşur
  {
    const kareler = [];
    const yer = { x: yb.gen * 0.35, y: yb.yuk * 0.45 };
    await host.komut('elDunyada', { x: yer.x - 2 * s, y: yer.y });
    await misafir.komut('elDunyada', { x: yer.x + 2 * s, y: yer.y });
    await bekle(3000);
    for (let i = 1; i <= 30; i++) {
      await host.komut('elDunyada', { x: yer.x - 2 * s + (i / 30) * 1.95 * s, y: yer.y });
      await misafir.komut('elDunyada', { x: yer.x + 2 * s - (i / 30) * 1.95 * s, y: yer.y });
      await bekle(60);
    }
    await bekle(1500);
    await kaydet(host, 'el ele (host)', kareler, 'elele');
    await kaydet(misafir, 'el ele (misafir)', kareler, 'elele');
    const hb = await host.komut('bilgi');
    console.log(`el ele: ${JSON.stringify(hb.elele)}`);
    for (let i = 1; i <= 6; i++) {
      await misafir.komut('elDunyada', { x: yer.x + 0.05 * s + i * 0.4 * s, y: yer.y });
      await bekle(50);
    }
    await bekle(150);
    await kaydet(host, 'ayrıldı', kareler, 'elele');
    const [ex, ey] = ekr(yer.x, yer.y);
    await ozet('elele', kareler, [ex, ey + 40], 360, 300);
  }

  // 5) sinek
  {
    const kareler = [];
    await host.komut('sinekGetir');
    for (let i = 0; i < 16; i++) {
      await bekle(380);
      const b = await host.komut('bilgi');
      if (b.sinek) kareler.push({ ...(await (async () => {
        const dosya = path.join(cikti, `paket3-sinek-${String(i).padStart(2, '0')}.png`);
        await host.komut('birlesikGoruntu', { dosya });
        return { dosya, ad: `${i * 380} ms` };
      })()), yer: b.sinek });
    }
    if (kareler.length) {
      // her kare kendi sinek yerinden, büyütülmüş
      const kw = 120;
      const kh = 90;
      const kolon = 4;
      const satir = Math.ceil(kareler.length / kolon);
      const sayfa = createCanvas(kw * 3 * kolon, (kh * 3 + 22) * satir);
      const c = sayfa.getContext('2d');
      c.fillStyle = '#fff';
      c.fillRect(0, 0, sayfa.width, sayfa.height);
      for (let i = 0; i < kareler.length; i++) {
        const im = await loadImage(kareler[i].dosya);
        const [sx, sy] = ekr(kareler[i].yer.x, kareler[i].yer.y);
        const ox = (i % kolon) * kw * 3;
        const oy = Math.floor(i / kolon) * (kh * 3 + 22);
        c.drawImage(im, sx - kw / 2, sy - kh / 2, kw, kh, ox, oy + 22, kw * 3, kh * 3);
        c.fillStyle = '#222';
        c.font = '15px sans-serif';
        c.fillText(kareler[i].ad, ox + 6, oy + 16);
      }
      fs.writeFileSync(path.join(cikti, 'paket3-sinek-ozet.png'), sayfa.toBuffer('image/png'));
      console.log('yazıldı: sinek özeti');
      // oyun boyunda bir kare (büyütmesiz)
      await ozet('sinek-oyun-boyu', [kareler[Math.min(3, kareler.length - 1)]], ekr(kareler[Math.min(3, kareler.length - 1)].yer.x, kareler[Math.min(3, kareler.length - 1)].yer.y), 420, 260);
    }
  }
} finally {
  for (const p of surecler) p.kill('SIGKILL');
}
