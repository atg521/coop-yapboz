// Arayüz uçtan uca: iki ayrı süreçte gerçek index.html + js/arayuz (happy-dom), gerçek WebRTC.
// Bir tarayıcı değil; DOM akışının ve çizim kodunun çalıştığını gösterir.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { baslat, surecler, kosulBekle, bekle } from './yardimci/surec.mjs';

const cikti = path.join(path.dirname(fileURLToPath(import.meta.url)), 'cikti');
fs.mkdirSync(cikti, { recursive: true });
after(() => {
  for (const p of surecler) p.kill('SIGKILL');
});

test('arayüz: oda kur, link, katıl, görsel seç, başla, parça taşı', { timeout: 240000 }, async () => {
  const sunucu = baslat('peer-sunucu.mjs', ['0']);
  const { port } = await sunucu.hazir;
  const host = baslat('tarayici-sureci.mjs', [], { URL: 'http://localhost:8080/oyun/index.html', PORT: String(port) });
  await host.hazir;
  let b = await host.komut('bilgi');
  assert.deepEqual(b.ekran, ['ekran-giris']);
  await host.komut('tikla', { el: 'oda-kur' });
  b = await kosulBekle(async () => {
    const x = await host.komut('bilgi');
    return { tamam: x.ekran[0] === 'ekran-lobi' && x.link.includes('#oda='), ...x };
  }, 10000, 'lobi açılmadı');
  console.log(`  link: ${b.link}`);
  assert.ok(b.baslaKapali, 'görsel yokken başla kapalı');
  assert.equal(b.baslaIpucu, 'Önce bir görsel seç.');

  const misafir = baslat('tarayici-sureci.mjs', [], { URL: b.link, PORT: String(port) });
  await misafir.hazir;
  await kosulBekle(async () => {
    const x = await misafir.komut('bilgi');
    return { tamam: x.bekleme === 'Bağlandı. Oda kuran görsel seçiyor.', ...x };
  }, 30000, 'misafir bağlanmadı');
  await kosulBekle(async () => {
    const x = await host.komut('bilgi');
    return { tamam: x.lobiArkadas === 'Arkadaşın bağlandı', ...x };
  }, 15000, 'host misafiri görmedi');

  await host.komut('gorselVer', { w: 4000, h: 3000 }, 60000);
  await host.komut('parcaSec', { n: 24 });
  b = await host.komut('bilgi');
  console.log(`  ${b.gorselDurum}, ${b.parcaBilgi}`);
  assert.equal(b.baslaKapali, false);
  assert.match(b.parcaBilgi, /parça/);
  await host.komut('onizleme', { dosya: path.join(cikti, 'arayuz-onizleme.png') });
  await host.komut('tikla', { el: 'basla' });

  await kosulBekle(async () => {
    const h = await host.komut('bilgi');
    const m = await misafir.komut('bilgi');
    return { tamam: h.asama === 'oyun' && m.asama === 'oyun' && m.gorselHazir && h.ozet === m.ozet && m.ekran[0] === 'ekran-oyun', h, m };
  }, 60000, 'oyun başlamadı');
  await bekle(1500);
  const surukle = await misafir.komut('parcaSurukle', { birakma: true });
  assert.ok(surukle.tutuyor, 'misafir parçayı tuttu');
  await bekle(800);
  await host.komut('goruntu', { dosya: path.join(cikti, 'arayuz-host.png') });
  await misafir.komut('goruntu', { dosya: path.join(cikti, 'arayuz-misafir.png') });
  await misafir.komut('tus', { tus: 'x' });
  const s2 = await host.komut('parcaSurukle', { yerine: true });
  assert.ok(s2.tutuyor, 'host parçayı tuttu');
  await kosulBekle(async () => {
    const h = await host.komut('bilgi');
    const m = await misafir.komut('bilgi');
    return { tamam: h.ozet === m.ozet && !h.tutma, h: h.ozet, m: m.ozet };
  }, 15000, 'özetler eşitlenmedi');
  const h = await host.komut('bilgi');
  const m = await misafir.komut('bilgi');
  console.log(`  üst çubuk: host "${h.ustDurum}", misafir "${m.ustDurum}"`);
  assert.deepEqual(h.hatalar, [], `host hataları: ${h.hatalar.join('\n')}`);
  assert.deepEqual(m.hatalar, [], `misafir hataları: ${m.hatalar.join('\n')}`);
});
