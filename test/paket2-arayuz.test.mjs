// 3. aşama, 2. paket, arayüz uçtan uca (happy-dom + gerçek WebRTC, iki süreç): süre ve durdurma
// düğmeleri, tam ekran düğmesinin gizlenmesi, boş yere basılı tutunca bir yeri gösterme.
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
after(() => {
  for (const p of surecler) p.kill('SIGKILL');
});

async function odaKur() {
  const sunucu = baslat('peer-sunucu.mjs', ['0']);
  const { port } = await sunucu.hazir;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cy-p1-'));
  const host = baslat('tarayici-sureci.mjs', [], { URL: 'http://localhost:8080/oyun/index.html', PORT: String(port), DEPO_DOSYA: path.join(tmp, 'h.json') });
  await host.hazir;
  await host.komut('tikla', { el: 'oda-kur' });
  const b = await kosulBekle(async () => {
    const x = await host.komut('bilgi');
    return { tamam: x.link.includes('#oda='), ...x };
  }, 10000, 'lobi açılmadı');
  const misafir = baslat('tarayici-sureci.mjs', [], { URL: b.link, PORT: String(port), DEPO_DOSYA: path.join(tmp, 'm.json') });
  await misafir.hazir;
  await kosulBekle(async () => ({ tamam: (await host.komut('bilgi')).lobiArkadas === 'Arkadaşın bağlandı' }), 30000, 'bağlanmadı');
  await host.komut('gorselVer', { w: 4000, h: 3000 }, 60000);
  await host.komut('parcaSec', { n: 60 });
  await host.komut('tikla', { el: 'basla' });
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.asama === 'oyun' && mm.asama === 'oyun' && mm.gorselHazir && hh.ozet === mm.ozet && mm.gorunenEkran === 'ekran-oyun' && hh.gorunenEkran === 'ekran-oyun' };
  }, 60000, 'oyun başlamadı');
  await bekle(800);
  return { host, misafir };
}

const ayni = async (host, misafir, mesaj) =>
  kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.ozet === mm.ozet && !hh.tutma, h: hh.ozet, m: mm.ozet };
  }, 8000, mesaj);


test('2. paket arayüzde: süre, Durdur / Devam et, tam ekran düğmesi, bir yeri gösterme', { timeout: 200000 }, async () => {
  const { host, misafir } = await odaKur();
  let h = await host.komut('bilgi');
  let m = await misafir.komut('bilgi');
  // süre üst çubukta, iki ekranda aynı (en çok bir saniye fark: yazı saniyede bir değişir)
  assert.match(h.sureYazi, /^\d+:\d\d$/);
  assert.ok(Math.abs(h.sureMs - m.sureMs) < 1200, `süre farklı: ${h.sureMs} / ${m.sureMs}`);
  assert.equal(h.durdurYazi, M.durdur);
  // tam ekranı desteklemeyen tarayıcıda (burada happy-dom) düğme görünmez
  assert.equal(h.tamEkranGorunur, false);

  // misafir durdurur: iki ekranda "Oyun durdu." ve "Devam et"
  await misafir.komut('tikla', { el: 'd-durdur' });
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.durdu && mm.durdu && hh.kaplama === M.durdu && mm.kaplama === M.durdu && hh.devamGorunur && mm.devamGorunur && hh.durdurYazi === M.devamEt, h: [hh.kaplama, hh.durdurYazi], m: mm.kaplama };
  }, 5000, 'durmadı');
  h = await host.komut('bilgi');
  assert.equal(h.ipucu, M.arkadasDurdurdu);
  const durmus = h.sureMs;
  await host.komut('birlesikGoruntu', { dosya: path.join(cikti, 'paket2-durdu.png') });
  await bekle(1500);
  h = await host.komut('bilgi');
  assert.equal(h.sureMs, durmus, 'dururken süre ilerledi');
  // dururken parça tutulamaz
  const t = await host.komut('parcaSurukle', { birakma: true });
  assert.equal(t.tutuyor, false, 'dururken parça tutuldu');
  await host.komut('birak');
  // host "Devam et" der (kaplamadaki düğme)
  await host.komut('tikla', { el: 'kaplama-devam' });
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: !hh.durdu && !mm.durdu && !hh.kaplama && !mm.kaplama && hh.durdurYazi === M.durdur, h: hh.kaplama };
  }, 5000, 'devam etmedi');
  await bekle(1200);
  h = await host.komut('bilgi');
  assert.ok(h.sureMs > durmus + 900, 'devamdan sonra süre işlemedi');

  // boş yere basılı tut: el bir yeri gösterir, karşı ekran da görür; bırakınca biter
  const bos = await host.komut('bosYer');
  await host.komut('basiliTut', { sx: bos.sx, sy: bos.sy, ms: 900 });
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.benimPoz === 'gosteren' && mm.karsiPoz === 'gosteren' && hh.ipucu === M.gosterdin, h: [hh.benimPoz, hh.ipucu], m: mm.karsiPoz };
  }, 4000, 'gösterme görünmedi');
  await bekle(300);
  await misafir.komut('goruntu', { dosya: path.join(cikti, 'paket2-gosterme.png') });
  m = await misafir.komut('bilgi');
  assert.equal(m.ipucu, M.gosteriyor);
  const kOnce = (await host.komut('bilgi')).kam;
  await host.komut('birak');
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.benimPoz !== 'gosteren' && mm.karsiPoz !== 'gosteren', h: hh.benimPoz };
  }, 3000, 'gösterme bitmedi');
  assert.deepEqual((await host.komut('bilgi')).kam, kOnce, 'gösterirken masa kaydı');
  // boş yeri sürüklemek yine masayı kaydırır, göstermez
  const kk = await host.komut('masaSurukle', { sx: bos.sx, sy: bos.sy, dx: 50, dy: 20 });
  assert.ok(Math.abs(kk.kam.ox - kOnce.ox - 50) < 1, 'masa kaymadı');
  h = await host.komut('bilgi');
  assert.notEqual(h.benimPoz, 'gosteren');
  await ayni(host, misafir, 'sonda durum farklı');
  h = await host.komut('bilgi');
  m = await misafir.komut('bilgi');
  assert.deepEqual(h.hatalar, [], `host hataları: ${h.hatalar.join('\n')}`);
  assert.deepEqual(m.hatalar, [], `misafir hataları: ${m.hatalar.join('\n')}`);
});
