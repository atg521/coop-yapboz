// 3. aşama, 3. paket, arayüz uçtan uca (happy-dom + gerçek WebRTC, iki süreç): Parçaları ayır düğmesi,
// sağ tuşla süpürme, parçayı alt kenardan çekip kola saklama, sinek.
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
const ACIK = JSON.stringify({"saklama.acik":true,"elele.acik":true});

test('3. paket arayüzde: Parçaları ayır, sağ tuşla süpürme, kola saklama, sinek', { timeout: 220000 }, async () => {
  const { host, misafir } = await odaKur();
  let h = await host.komut('bilgi');
  assert.equal(h.ayirYazi, M.parcalariAyir);
  assert.ok(h.ayirGorunur);
  assert.ok(h.sayfaYazisi.includes('Sağ tuşla boş yeri sürükle'), 'tuşlar panelinde süpürme yok');

  // misafir "Parçaları ayır"a basar: iki ekranda da olay gelir
  await misafir.komut('tikla', { el: 'd-ayir' });
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.olaylar.includes('ayrildi') && mm.olaylar.includes('ayrildi') && hh.ozet === mm.ozet, h: hh.olaylar.slice(-5) };
  }, 5000, 'ayırma gelmedi');
  let m = await misafir.komut('bilgi');
  assert.ok(m.ipucu === M.ayirdin || m.ipucu === M.ayirYok, `ipucu: ${m.ipucu}`);

  // sağ tuşla boş yerden bir parçanın üstünden sürükle: parça itilir
  const p = await host.komut('tekParcaEkranda', { solBos: 80 });
  assert.ok(p.gid !== undefined, 'ekranda tek parça yok');
  const once = (await host.komut('bilgi')).konumlar[p.gid];
  const bas = [p.sx - 80, p.sy];
  await host.komut('imlecOlay', { tur: 'pointermove', sx: bas[0], sy: bas[1] });
  await bekle(100);
  const bosMu = await host.komut('bilgi');
  await host.komut('imlecOlay', { tur: 'pointerdown', sx: bas[0], sy: bas[1], button: 2 });
  for (let i = 1; i <= 16; i++) {
    await host.komut('imlecOlay', { tur: 'pointermove', sx: bas[0] + i * 12, sy: bas[1], button: 2 });
    await bekle(30);
    if (i === 8) assert.equal((await host.komut('bilgi')).benimPoz, 'supuren', 'el süpürme pozunda değil');
  }
  await host.komut('imlecOlay', { tur: 'pointerup', sx: bas[0] + 192, sy: bas[1], button: 2 });
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    const k = hh.konumlar[p.gid];
    return { tamam: hh.olaylar.includes('supurdu') && k[0] - once[0] > 20 && hh.ozet === mm.ozet, k, once };
  }, 5000, 'süpürme olmadı');
  await kosulBekle(async () => ({ tamam: (await host.komut('bilgi')).benimPoz !== 'supuren' }), 2000, 'süpürme pozu bitmedi');
  void bosMu;

  // host tek parçayı ekranın alt kenarından dışarı çekip bırakır: kola girer, iki ekranda da kolda çizilir
  const q = await host.komut('tekParcaEkranda');
  await host.komut('imlecOlay', { tur: 'pointermove', sx: q.sx, sy: q.sy });
  await bekle(60);
  await host.komut('imlecOlay', { tur: 'pointerdown', sx: q.sx, sy: q.sy });
  for (let i = 1; i <= 12; i++) {
    await host.komut('imlecOlay', { tur: 'pointermove', sx: q.sx, sy: q.sy + ((q.h + 10 - q.sy) * i) / 12 });
    await bekle(30);
  }
  await host.komut('imlecOlay', { tur: 'pointerup', sx: q.sx, sy: q.h + 10 });
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.sakli.length === 1 && mm.sakli.length === 1 && hh.sakliCizildi.includes(hh.ben) && mm.sakliCizildi.includes(hh.ben), h: hh.sakli, m: mm.sakli };
  }, 5000, 'saklanmadı');
  h = await host.komut('bilgi');
  assert.equal(h.ipucu, M.sakladin);
  await misafir.komut('birlesikGoruntu', { dosya: path.join(cikti, 'paket3-sakli-misafirde.png') });

  // sinek (test için host çağırır): iki ekranda da çizilir
  await host.komut('sinekGetir');
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.sinekCiziliyor && mm.sinekCiziliyor && !!mm.sinek, m: mm.sinek };
  }, 5000, 'sinek görünmedi');
  await bekle(1500);
  await ayni(host, misafir, 'sonda durum farklı');
  h = await host.komut('bilgi');
  m = await misafir.komut('bilgi');
  assert.deepEqual(h.hatalar, [], `host hataları: ${h.hatalar.join('\n')}`);
  assert.deepEqual(m.hatalar, [], `misafir hataları: ${m.hatalar.join('\n')}`);
});
