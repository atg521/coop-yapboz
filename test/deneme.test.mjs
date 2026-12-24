// Tek kişilik deneme modu (happy-dom, tek süreç, ağ yok): #deneme ile ya da giriş ekranındaki düğmeyle
// açılır; masada ikinci bir el (gerçek ikinci oyuncu, aynı host kurallarıyla) olur, düğmelerle yönetilir.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { baslat, surecler, kosulBekle, bekle } from './yardimci/surec.mjs';
import { M } from '../js/arayuz/metin.js';

const cikti = path.join(path.dirname(fileURLToPath(import.meta.url)), 'cikti');
fs.mkdirSync(cikti, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cy-deneme-'));
after(() => {
  for (const p of surecler) p.kill('SIGKILL');
});

async function denemeAc(url) {
  const sunucu = baslat('peer-sunucu.mjs', ['0']);
  const { port } = await sunucu.hazir;
  const s = baslat('tarayici-sureci.mjs', [], { URL: url, PORT: String(port), DEPO_DOSYA: path.join(tmp, `${Math.random()}.json`) });
  await s.hazir;
  return s;
}

test('deneme modu: #deneme ile açılır, hazır resimle hemen başlar, ikinci el düğmelerle parça tutar, bırakır, elime vurur', { timeout: 120000 }, async () => {
  const s = await denemeAc('http://localhost:8080/oyun/index.html#deneme');
  const b = await kosulBekle(async () => {
    const x = await s.komut('bilgi');
    return { tamam: x.gorunenEkran === 'ekran-oyun' && x.asama === 'oyun' && x.gorselHazir && x.oyuncuSayisi === 2 && x.eller.length === 2, ...x };
  }, 15000, 'deneme açılmadı');
  assert.ok(b.denemePaneli, 'deneme düğmeleri görünmüyor');
  assert.equal(b.baglantiGorunur, false, 'Bağlantı düğmesi görünüyor');
  assert.equal(b.ustDurumYazi, M.denemeDurum);
  assert.equal(b.kaplama, null, `kaplama açık: ${b.kaplama}`);
  // ikinci el parça tutar
  await s.komut('tikla', { el: 'de-tut' });
  const t = await kosulBekle(async () => {
    const x = await s.komut('bilgi');
    return { tamam: x.tutanlar.some(([, o]) => o === 'deneme-el'), t: x.tutanlar };
  }, 8000, 'ikinci el parça tutmadı');
  const g = t.t.find(([, o]) => o === 'deneme-el')[0];
  await bekle(400);
  let x = await s.komut('bilgi');
  assert.equal(x.karsiPoz, 'tutan');
  // benim elimle hızla ona vurursam parça düşer (gerçek çarpma kuralı)
  const ka = x.eller.find((e) => !e.ben);
  const kx = ka.x * x.kam.k + x.kam.ox;
  const ky = ka.y * x.kam.k + x.kam.oy;
  await s.komut('imlecYolu', { a: [kx - 260, ky], b: [kx + 140, ky], sure: 90 });
  await kosulBekle(async () => {
    const y = await s.komut('bilgi');
    return { tamam: y.olaylar.includes('carpma') && !y.tutanlar.some(([k]) => k === g), o: y.olaylar.slice(-6) };
  }, 5000, 'vurunca düşmedi');
  // ikinci el bırak: tutmuyor
  await s.komut('tikla', { el: 'de-tut' });
  await kosulBekle(async () => ({ tamam: (await s.komut('bilgi')).tutanlar.some(([, o]) => o === 'deneme-el') }), 8000, 'yeniden tutmadı');
  await s.komut('tikla', { el: 'de-birak' });
  await kosulBekle(async () => ({ tamam: !(await s.komut('bilgi')).tutanlar.some(([, o]) => o === 'deneme-el') }), 4000, 'bırakmadı');
  // ben parça tutarken ikinci el elime vurur: parçam düşer
  const p = await s.komut('parcaSurukle', { birakma: true });
  assert.ok(p.tutuyor, 'parça tutamadım');
  await bekle(300);
  await s.komut('tikla', { el: 'de-vur' });
  await kosulBekle(async () => {
    const y = await s.komut('bilgi');
    return { tamam: !y.tutma && y.olaylar.filter((o) => o === 'carpma').length >= 2, o: y.olaylar.slice(-8), tutma: y.tutma };
  }, 8000, 'ikinci el vurunca parçam düşmedi');
  // vuruşta şaplak ve kayma sesi istenir (happy-dom'da ses çıkmaz, istek kaydı tutulur)
  x = await s.komut('bilgi');
  assert.ok(x.sesCalinan.includes('saplak') && x.sesCalinan.includes('kayma'), `ses: ${x.sesCalinan}`);
  // sesi kapat düğmesi
  assert.equal(x.sesYazi, M.sesAcik);
  await s.komut('tikla', { el: 'd-ses' });
  assert.equal((await s.komut('bilgi')).sesYazi, M.sesKapali);
  await s.komut('tikla', { el: 'd-ses' });
  assert.equal((await s.komut('bilgi')).sesYazi, M.sesAcik);
  await s.komut('birak');
  // 4 tuşu da vurur (parça tutarken fareyle düğmeye basmak gerekmesin)
  const n0 = (await s.komut('bilgi')).olaylar.filter((o) => o === 'carpma').length;
  await bekle(2600);
  const p2 = await s.komut('parcaSurukle', { birakma: true });
  assert.ok(p2.tutuyor, 'parça tutamadım (2)');
  await bekle(300);
  await s.komut('tus', { tus: '4' });
  await kosulBekle(async () => {
    const y = await s.komut('bilgi');
    return { tamam: !y.tutma && y.olaylar.filter((o) => o === 'carpma').length > n0, o: y.olaylar.slice(-6) };
  }, 8000, '4 tuşu vurmadı');
  await s.komut('birak');
  // düğmelere giderken: fare masada durur, sonra panele doğru gider; panele girince el durduğu yere döner
  await s.komut('imlec', { sx: 600, sy: 330 });
  await bekle(400);
  await s.komut('imlecYolu', { a: [600, 330], b: [60, 700], sure: 160 });
  await s.komut('olayGonder', { el: 'deneme-paneli', tur: 'pointerenter' });
  await bekle(100);
  {
    const y = await s.komut('bilgi');
    const ben = y.eller.find((e) => e.ben);
    const sx = ben.x * y.kam.k + y.kam.ox;
    const sy = ben.y * y.kam.k + y.kam.oy;
    assert.ok(Math.hypot(sx - 600, sy - 330) < 40, `el panele gitti: ${Math.round(sx)},${Math.round(sy)}`);
  }
  // yanıma gel: ikinci el benim elimin yanına gelir
  await s.komut('imlec', { sx: 400, sy: 400 });
  await bekle(100);
  await s.komut('tikla', { el: 'de-gel' });
  await kosulBekle(async () => {
    const y = await s.komut('bilgi');
    const ben = y.eller.find((e) => e.ben);
    const o = y.eller.find((e) => !e.ben);
    const L = Math.hypot(ben.x - o.x, ben.y - o.y) * y.kam.k;
    return { tamam: L < 200, L };
  }, 6000, 'yanıma gelmedi');
  await s.komut('birlesikGoruntu', { dosya: path.join(cikti, 'deneme-modu.png') });
  // baştan başlat (100 parça)
  await s.komut('sec', { el: 'de-adet', deger: '100' });
  const no = (await s.komut('bilgi')).yapbozNo;
  await s.komut('tikla', { el: 'de-yeni' });
  await kosulBekle(async () => {
    const y = await s.komut('bilgi');
    return { tamam: y.yapbozNo === no + 1 && y.asama === 'oyun' && y.gorselHazir, s: y.sayac };
  }, 6000, 'baştan başlamadı');
  x = await s.komut('bilgi');
  assert.match(x.sayac, /^Yerinde: 0 \/ \d+$/);
  assert.ok(Number(x.sayac.split('/ ')[1]) >= 96, `parça sayısı: ${x.sayac}`);
  assert.deepEqual(x.hatalar, [], x.hatalar.join('\n'));
});

test('deneme modu giriş ekranındaki "Tek başına dene" düğmesiyle açılır', { timeout: 60000 }, async () => {
  const s = await denemeAc('http://localhost:8080/oyun/index.html');
  await s.komut('tikla', { el: 'deneme-ac' });
  const b = await kosulBekle(async () => {
    const x = await s.komut('bilgi');
    return { tamam: x.gorunenEkran === 'ekran-oyun' && x.asama === 'oyun' && x.oyuncuSayisi === 2, ...x };
  }, 15000, 'düğmeyle açılmadı');
  assert.ok(b.hash.includes('deneme'));
  assert.ok(b.denemePaneli);
  assert.deepEqual(b.hatalar, []);
});
