// 3. aşama, 1. paket, arayüz uçtan uca: iki ayrı süreçte gerçek index.html + js/arayuz (happy-dom),
// gerçek WebRTC, gerçek imleç olayları. Fırlatma, dikkatli bırakma, birleşme hissi, boştaki el
// (tıkırdatma, uyku, dürtünce uyanma), beşlik; ilk seferde çıkan ipuçları.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { baslat, surecler, kosulBekle, bekle } from './yardimci/surec.mjs';
import { M } from '../js/arayuz/metin.js';
import { AYARLAR } from '../js/ayarlar.js';

const cikti = path.join(path.dirname(fileURLToPath(import.meta.url)), 'cikti');
fs.mkdirSync(cikti, { recursive: true });
after(() => {
  for (const p of surecler) p.kill('SIGKILL');
});

async function odaKur() {
  const sunucu = baslat('peer-sunucu.mjs', ['0']);
  const { port } = await sunucu.hazir;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cy-p1-'));
  const host = baslat('tarayici-sureci.mjs', [], { URL: 'http://localhost:8080/oyun/index.html', PORT: String(port), DEPO_DOSYA: path.join(tmp, 'h.json'), AYAR: ACIK });
  await host.hazir;
  await host.komut('tikla', { el: 'oda-kur' });
  const b = await kosulBekle(async () => {
    const x = await host.komut('bilgi');
    return { tamam: x.link.includes('#oda='), ...x };
  }, 10000, 'lobi açılmadı');
  const misafir = baslat('tarayici-sureci.mjs', [], { URL: b.link, PORT: String(port), DEPO_DOSYA: path.join(tmp, 'm.json'), AYAR: ACIK });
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

// beşlik / saklama / el ele oyunda kapalı (ayarlar.js); burada açılıp kodları denenir
const ACIK = JSON.stringify({"eller.beslikAcik":true});

test('1. paket arayüzde: fırlatma, dikkatli bırakma, birleşme, boştaki el, dürtme, beşlik', { timeout: 240000 }, async () => {
  const { host, misafir } = await odaKur();

  // fırlatma: hızla sürükleyip giderken bırakılan parça kayar; iki ekranda aynı yerde durur
  // uzunca ve hızlı: el örnekleri 33 ms'de bir gider; çok kısa hareket yük altında tek örneğe sığıp yavaş ölçülebiliyordu
  const f = await host.komut('parcaFirlat', { dx: 520, dy: 0, sure: 190 });
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.olaylar.includes('birakildi:firlat') && mm.olaylar.includes('birakildi:firlat'), h: hh.olaylar.slice(-6), m: mm.olaylar.slice(-6) };
  }, 5000, 'fırlatma olmadı ' + JSON.stringify(f.tani));
  let h = await host.komut('bilgi');
  let m = await misafir.komut('bilgi');
  assert.equal(h.ipucu, M.firlattin);
  assert.equal(m.ipucu, M.firlatti);
  assert.ok(h.kaymaSayisi >= 1 && m.kaymaSayisi >= 1, 'kayma çizilmedi');
  await ayni(host, misafir, 'fırlatmadan sonra durum farklı');
  // bırakıldığı yerin sağında durdu: grubun ötelemesi, bırakılırken çizildiği yerin sağında
  const g = await host.komut('grup', { g: f.gid });
  assert.equal(g.t, null, 'grup tutulu kaldı');
  assert.ok(f.konum && g.x > f.konum.x + h.pw * 0.5, `sağa kaymadı: ${JSON.stringify([f.konum, g.x])}`);
  assert.ok(Math.abs(g.y - f.konum.y) < h.pw * 0.5, 'yönden saptı');
  await host.komut('goruntu', { dosya: path.join(cikti, 'paket1-firlatma-sonra.png') });

  // dikkatli bırakma: aynı hızla götürüp durduktan sonra bırakmak kaydırmaz
  const say = (x) => x.olaylar.filter((o) => o === 'birakildi:firlat').length;
  const once = say(await host.komut('bilgi'));
  await host.komut('parcaFirlat', { dx: 220, dy: 60, sure: 110, dur: 160 });
  await bekle(800);
  h = await host.komut('bilgi');
  assert.equal(say(h), once, 'durup bırakınca kaydı');
  // yavaş sürükleyip giderken bırakmak da kaydırmaz (parcaSurukle: 300 ms'de 130 px)
  await host.komut('parcaSurukle');
  await bekle(800);
  h = await host.komut('bilgi');
  assert.equal(say(h), once, 'yavaş bırakmada kaydı');

  // birleşme hissi: parçayı yerine koyunca iki ekranda da kısa zıplama ve parlama başlar
  const b0 = [(await host.komut('bilgi')).birlesmeSayisi, (await misafir.komut('bilgi')).birlesmeSayisi];
  await host.komut('parcaSurukle', { yerine: true, duz: true });
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.oturan >= 1 && hh.birlesmeSayisi > b0[0] && mm.birlesmeSayisi > b0[1], h: [hh.oturan, hh.birlesmeSayisi], m: mm.birlesmeSayisi };
  }, 5000, 'birleşme görüntüsü başlamadı');

  // boştaki el: 20 sn kıpırdamayan el tıkırdatır, 60 sn'de uyur; karşı ekran da öyle görür
  // host'un eli uzakta dursun: yakındaysa bir değme misafirin elini uyandırabilir
  await host.komut('imlec', { sx: 900, sy: 640 });
  await misafir.komut('imlec', { sx: 400, sy: 420 });
  await bekle(300);
  await misafir.komut('bostaYap', { ms: AYARLAR.el.bosta.tikirdatma + 500 });
  await kosulBekle(async () => {
    const mm = await misafir.komut('bilgi');
    const hh = await host.komut('bilgi');
    return { tamam: mm.benimPoz === 'tikirdatan' && hh.karsiPoz === 'tikirdatan', m: mm.benimPoz, h: hh.karsiPoz };
  }, 4000, 'tıkırdatma görünmedi');
  await misafir.komut('goruntu', { dosya: path.join(cikti, 'paket1-tikirdatma.png') });
  await misafir.komut('bostaYap', { ms: AYARLAR.el.bosta.uyku + 500 });
  await kosulBekle(async () => {
    const mm = await misafir.komut('bilgi');
    const hh = await host.komut('bilgi');
    return { tamam: mm.benimPoz === 'uyuyan' && hh.karsiPoz === 'uyuyan' && hh.ipucu === M.uyudu, m: mm.benimPoz, h: [hh.karsiPoz, hh.ipucu] };
  }, 4000, 'uyku görünmedi');
  await bekle(800);
  await host.komut('goruntu', { dosya: path.join(cikti, 'paket1-uyku-host.png') });

  // host eli uyuyan ele yavaşça değer: dürtme; misafirin eli uyanır (o kıpırdatmadan)
  h = await host.komut('bilgi');
  const karsi = h.eller.find((e) => !e.ben);
  const ks = [karsi.x * h.kam.k + h.kam.ox, karsi.y * h.kam.k + h.kam.oy];
  await host.komut('imlec', { sx: ks[0] + 150, sy: ks[1] });
  await bekle(400);
  await host.komut('imlecYolu', { a: [ks[0] + 150, ks[1]], b: [ks[0] + 4, ks[1]], sure: 700 });
  await kosulBekle(async () => {
    const mm = await misafir.komut('bilgi');
    const hh = await host.komut('bilgi');
    return { tamam: hh.olaylar.includes('durtme') && mm.benimPoz !== 'uyuyan' && mm.ipucu === M.durtuldun, m: [mm.benimPoz, mm.ipucu], h: hh.olaylar.slice(-5) };
  }, 4000, 'dürtme uyandırmadı');
  m = await misafir.komut('bilgi');
  assert.ok(!m.olaylar.includes('beslik'), 'yavaş değmede beşlik oldu');

  // beşlik: misafirin boş eli host'un boş eline hızla gelir
  await host.komut('imlec', { sx: 640, sy: 420 });
  await misafir.komut('imlec', { sx: 300, sy: 430 });
  await bekle(600);
  h = await host.komut('bilgi');
  const hb = h.eller.find((e) => e.ben);
  // misafirin ekranında host'un eli nerede
  m = await misafir.komut('bilgi');
  const hk = m.eller.find((e) => !e.ben);
  const hs = [hk.x * m.kam.k + m.kam.ox, hk.y * m.kam.k + m.kam.oy];
  void hb;
  await misafir.komut('imlecYolu', { a: [hs[0] - 320, hs[1]], b: [hs[0] - 2, hs[1]], sure: 140 });
  await kosulBekle(async () => {
    const mm = await misafir.komut('bilgi');
    const hh = await host.komut('bilgi');
    return { tamam: hh.olaylar.includes('beslik') && mm.olaylar.includes('beslik') && mm.ipucu === M.beslik, m: [mm.olaylar.slice(-4), mm.ipucu], h: hh.olaylar.slice(-4) };
  }, 4000, 'beşlik olmadı');
  await bekle(60);
  await misafir.komut('goruntu', { dosya: path.join(cikti, 'paket1-beslik.png') });
  await ayni(host, misafir, 'sonda durum farklı');
  h = await host.komut('bilgi');
  m = await misafir.komut('bilgi');
  assert.deepEqual(h.hatalar, [], `host hataları: ${h.hatalar.join('\n')}`);
  assert.deepEqual(m.hatalar, [], `misafir hataları: ${m.hatalar.join('\n')}`);
});
