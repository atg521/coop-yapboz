// Çarpma görüntü dizisi (happy-dom + napi-rs/canvas; bir tarayıcı değildir), tek kişilik deneme modunda:
// 1) ben parça tutarken ikinci el elime vurur, 2) ikinci el parça tutarken ben ona vururum.
// test/cikti/carpma-<ad>-ozet.png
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
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cy-cd-'));

async function ozet(ad, kareler, merkez, kw, kh) {
  const kolon = 4;
  const satir = Math.ceil(kareler.length / kolon);
  const sayfa = createCanvas(kw * kolon, (kh + 22) * satir);
  const s = sayfa.getContext('2d');
  s.fillStyle = '#fff';
  s.fillRect(0, 0, sayfa.width, sayfa.height);
  for (let i = 0; i < kareler.length; i++) {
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
  const dosya = path.join(cikti, `carpma-${ad}-ozet.png`);
  fs.writeFileSync(dosya, sayfa.toBuffer('image/png'));
  console.log(`yazıldı: ${dosya}`);
}

try {
  const sunucu = baslat('peer-sunucu.mjs', ['0']);
  const { port } = await sunucu.hazir;
  const s = baslat('tarayici-sureci.mjs', [], { URL: 'http://localhost:8080/oyun/index.html#deneme', PORT: String(port), DEPO_DOSYA: path.join(tmp, 'd.json') });
  await s.hazir;
  await kosulBekle(async () => {
    const x = await s.komut('bilgi');
    return { tamam: x.asama === 'oyun' && x.gorselHazir && x.eller.length === 2 };
  }, 15000, 'deneme açılmadı');
  await bekle(800);
  const kare = async (liste, on, ad) => {
    const dosya = path.join(cikti, `carpma-${on}-${String(liste.length).padStart(2, '0')}.png`);
    await s.komut('birlesikGoruntu', { dosya });
    liste.push({ dosya, ad });
  };
  const yb = await s.komut('yapbozBilgi');
  const ekr = (x, y) => [x * yb.kam.k + yb.kam.ox, y * yb.kam.k + yb.kam.oy];

  // 1) ben tutarken ikinci el vurur: parçayı tahtanın ortasına getirip tutmaya devam
  {
    const kareler = [];
    const p = await s.komut('tekParcaEkranda');
    await s.komut('imlecOlay', { tur: 'pointermove', sx: p.sx, sy: p.sy });
    await bekle(60);
    await s.komut('imlecOlay', { tur: 'pointerdown', sx: p.sx, sy: p.sy });
    const [hx, hy] = ekr(yb.gen * 0.35, yb.yuk * 0.55);
    for (let i = 1; i <= 15; i++) {
      await s.komut('imlecOlay', { tur: 'pointermove', sx: p.sx + ((hx - p.sx) * i) / 15, sy: p.sy + ((hy - p.sy) * i) / 15 });
      await bekle(40);
    }
    await bekle(900);
    await kare(kareler, 'bana', 'önce');
    await s.komut('tikla', { el: 'de-vur' });
    // ikinci el önce geri çekilir, sonra hızla geçer: çarpma olayını bekle
    let n = 0;
    for (let i = 0; i < 120; i++) {
      const b = await s.komut('bilgi');
      if (b.olaylar.includes('carpma')) break;
      await bekle(15);
      n++;
    }
    for (let i = 0; i < 11; i++) {
      await kare(kareler, 'bana', `+${i * 70} ms`);
      await bekle(55);
    }
    await bekle(600);
    await kare(kareler, 'bana', 'sonra');
    await s.komut('imlecOlay', { tur: 'pointerup', sx: hx, sy: hy });
    await ozet('bana', kareler, [hx - 120, hy - 90], 640, 420);
  }

  // 2) ikinci el tutarken ben vururum
  {
    const kareler = [];
    await s.komut('tikla', { el: 'de-tut' });
    await kosulBekle(async () => ({ tamam: (await s.komut('bilgi')).tutanlar.some(([, o]) => o === 'deneme-el') }), 8000, 'tutmadı');
    await bekle(800);
    const b = await s.komut('bilgi');
    const k = b.eller.find((e) => !e.ben);
    const [kx, ky] = [k.x * b.kam.k + b.kam.ox, k.y * b.kam.k + b.kam.oy];
    await s.komut('imlecOlay', { tur: 'pointermove', sx: kx - 260, sy: ky });
    await bekle(300);
    await kare(kareler, 'ben', 'önce');
    await s.komut('imlecYolu', { a: [kx - 260, ky], b: [kx + 120, ky], sure: 80 });
    for (let i = 0; i < 11; i++) {
      await kare(kareler, 'ben', `+${i * 70} ms`);
      await bekle(55);
    }
    await bekle(600);
    await kare(kareler, 'ben', 'sonra');
    console.log(`olaylar: ${(await s.komut('bilgi')).olaylar.filter((x) => x === 'carpma').length} çarpma; ses: ${(await s.komut('bilgi')).sesCalinan}`);
    await ozet('ben', kareler, [kx + 120, ky], 520, 340);
  }
} finally {
  for (const p of surecler) p.kill('SIGKILL');
}
