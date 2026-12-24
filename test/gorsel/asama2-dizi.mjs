// 2. aşama görüntü dizisi: misafirin eli, host'un parça tutan eline hızla çarpar; parça düşer ve kayar,
// çarpılan el sarsılır. Host ekranından kareler: test/cikti/asama2-carpma-*.png ve tek sayfa özet.
// Bir tarayıcı değildir (happy-dom + napi-rs/canvas); üst çubuk ve resim kutusu elle eklenir.
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { baslat, surecler, kosulBekle, bekle } from '../yardimci/surec.mjs';

const require = createRequire(import.meta.url);
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const cikti = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'cikti');
fs.mkdirSync(cikti, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cy-dizi-'));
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
    return { tamam: hh.asama === 'oyun' && mm.gorselHazir && hh.ozet === mm.ozet };
  }, 60000, 'oyun');
  await bekle(1000);
  // host yakınlaşır (iki ekranda aynı yer görünsün diye misafir de)
  const p0 = await host.komut('eliParcayaGotur');
  await host.komut('tekerlek', { sx: p0.sx, sy: p0.sy, dy: -300 });
  await misafir.komut('tekerlek', { sx: p0.sx, sy: p0.sy, dy: -300 });
  await bekle(300);
  const t = await host.komut('parcaSurukle', { birakma: true });
  if (!t.tutuyor) throw new Error('host tutamadı');
  // parçayı ekranın ortasına taşı
  await host.komut('imlecYolu', { a: [t.sx + 120, t.sy + 40], b: [560, 430], sure: 400 });
  await bekle(800);
  const hb = await host.komut('bilgi');
  const benim = hb.eller.find((e) => e.ben);
  const ekran = [(benim.x * hb.kam.k + hb.kam.ox), (benim.y * hb.kam.k + hb.kam.oy)];
  // misafirin eli soldan gelir
  const a = [ekran[0] - 420, ekran[1] + 10];
  const c = [ekran[0] + 300, ekran[1] + 10];
  await misafir.komut('imlec', { sx: a[0], sy: a[1] });
  await bekle(700);
  const kareler = [];
  const kayit = async (ad) => {
    const dosya = path.join(cikti, `asama2-carpma-${String(kareler.length).padStart(2, '0')}.png`);
    await host.komut('birlesikGoruntu', { dosya });
    kareler.push({ dosya, ad });
  };
  await kayit('önce');
  const yol = misafir.komut('imlecYolu', { a, b: c, sure: 260 });
  for (let i = 0; i < 9; i++) {
    await bekle(55);
    await kayit(`${(i + 1) * 55} ms`);
  }
  await yol;
  await bekle(350);
  await kayit('sonra');
  const son = await host.komut('bilgi');
  console.log(`son olaylar: ${son.olaylar.slice(-8).join(',')}; host tutuyor mu: ${!!son.tutma}`);
  // özet sayfa: 6 kare (kırpılmış, çarpma bölgesi)
  const sec = [0, 2, 3, 4, 6, kareler.length - 1].map((i) => kareler[Math.min(i, kareler.length - 1)]);
  const kw = 560;
  const kh = 360;
  const sayfa = createCanvas(kw * 3, kh * 2 + 40);
  const s = sayfa.getContext('2d');
  s.fillStyle = '#fff';
  s.fillRect(0, 0, sayfa.width, sayfa.height);
  for (let i = 0; i < sec.length; i++) {
    const im = await loadImage(sec[i].dosya);
    const x0 = Math.max(0, Math.min(1280 - kw, ekran[0] - kw / 2));
    const y0 = Math.max(0, Math.min(760 - kh, ekran[1] - kh / 2));
    s.drawImage(im, x0, y0, kw, kh, (i % 3) * kw, Math.floor(i / 3) * (kh + 20) + 20, kw, kh);
    s.fillStyle = '#222';
    s.font = '16px sans-serif';
    s.fillText(sec[i].ad, (i % 3) * kw + 8, Math.floor(i / 3) * (kh + 20) + 15);
  }
  fs.writeFileSync(path.join(cikti, 'asama2-carpma-ozet.png'), sayfa.toBuffer('image/png'));
  console.log('yazıldı');
} finally {
  for (const p of surecler) p.kill('SIGKILL');
}
