// Canlı el (deneme modu): model, eklem bükme, ekrana dönüşüm, yaylı hareket ve ayar paneli.
// Çizim ekran kartında olduğu için burada çizilmez; çizimi test/gorsel/canli-el-dizi.mjs gerçek
// tarayıcıda kare kare kaydeder.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { glbOku, pozla, deriUygula, POZ, OYUN_POZU, PARMAK_ADLARI } from '../js/cizim/canli-el/model.js';
import { elDonusumu, modelOlculeri } from '../js/cizim/canli-el/donusum.js';
import { CanliElHareketi, ayarDuzelt, varsayilanAyar, AYAR_TANIMI } from '../js/cizim/canli-el/hareket.js';
import { mansetYap } from '../js/cizim/canli-el/cizici.js';
import { baslat, surecler, kosulBekle, bekle } from './yardimci/surec.mjs';
import { OyunEkrani } from '../js/arayuz/oyun-ekrani.js';
import { AYARLAR } from '../js/ayarlar.js';

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const b = fs.readFileSync(path.join(kok, 'assets/el/el-sag.glb'));
const model = glbOku(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
after(() => {
  for (const p of surecler) p.kill('SIGKILL');
});

// üçgen kenarlarının dinlenmeye göre uzama oranları: [yüzde 99'luk, en çok]
function uzama(P) {
  const R = model.konum;
  const I = model.indis;
  const L = (A, i, j) => Math.hypot(A[i * 3] - A[j * 3], A[i * 3 + 1] - A[j * 3 + 1], A[i * 3 + 2] - A[j * 3 + 2]);
  const q = [];
  for (let t = 0; t < I.length; t += 3)
    for (const [i, j] of [[I[t], I[t + 1]], [I[t + 1], I[t + 2]], [I[t + 2], I[t]]]) q.push(L(P, i, j) / L(R, i, j));
  q.sort((a, b) => a - b);
  return [q[Math.floor(q.length * 0.99)], q[q.length - 1]];
}

test('canlı el: model okunur, pozlarda ve en sert harekette deri bozulmaz', () => {
  assert.equal(model.adlar.length, 25);
  assert.equal(model.konum.length / 3, 1360);
  // tasarlanan pozlar: büküm yerinde deri biraz gerilir (eski el resimleri de bu pozlardan basıldı)
  const pozlar = { ...Object.fromEntries(Object.entries(POZ).filter(([, v]) => v.thumb)), ...Object.fromEntries(POZ.tik.map((p, i) => ['tik' + i, p])) };
  let tasarim = [0, 0];
  for (const [ad, poz] of Object.entries(pozlar)) {
    const P = deriUygula(model, pozla(model, poz).eklemMat);
    assert.ok(P.every(Number.isFinite), `${ad}: sayı olmayan köşe`);
    const [p99, enCok] = uzama(P);
    tasarim = [Math.max(tasarim[0], p99), Math.max(tasarim[1], enCok)];
  }
  assert.ok(tasarim[0] < 1.6 && tasarim[1] < 3.3, `tasarlanan pozlarda gerilme ${tasarim}`);
  // sert hareket: çeyrek saniyede bir poz değişir, el saniyede 2000 px'e kadar oynar, arada vurulur;
  // ayarlar en uçta. Yaylar hedefi aşsa da deri tasarlanan pozlardan belirgin kötü gerilmemeli.
  // En kötü yer: serçe derin kıvrılınca avucun altında yüzükle arasındaki küçük üçgenler (üstten
  // görünmez; bu karenin resmine bakıldı, düzgün). Kenarların yüzde 99'u tasarlanan pozlar kadar
  // kalmalı, en kötü kenar 4,2 katı geçmemeli.
  const h = new CanliElHareketi();
  h.ayar = ayarDuzelt({ parmakSallanma: 3, kavrama: 3, parmakGecikme: 0.3, savrulma: 3, sallanma: 1 });
  const adlar = Object.keys(OYUN_POZU);
  let enKotu = [0, 0];
  for (let i = 0; i < 1200; i++) {
    const poz = adlar[Math.floor(i / 16) % adlar.length];
    const x = 300 + 300 * Math.sin(i * 0.11);
    const y = 300 + 200 * Math.cos(i * 0.07);
    if (i % 37 === 0) h.vur(60, -40, 64);
    h.adim(16, { x, y, ileri: -1.5, poz, u: 64, tutuyor: poz === 'tutan' });
    if (i % 5) continue;
    const [p99, enCok] = uzama(deriUygula(model, pozla(model, h.parmakPozu()).eklemMat));
    enKotu = [Math.max(enKotu[0], p99), Math.max(enKotu[1], enCok)];
  }
  assert.ok(enKotu[0] < tasarim[0] + 0.1 && enKotu[1] < 4.2, `sert harekette gerilme ${enKotu} (pozlarda ${tasarim})`);
  // her oyun pozunun parmak karşılığı var
  for (const v of Object.values(OYUN_POZU)) assert.ok(POZ[v], v);
});

test('canlı el: uç (tutma noktası) imleçte kalır, el hiçbir eğimde masanın altına inmez', () => {
  const { boy } = modelOlculeri(model);
  assert.ok(boy > 0.1 && boy < 0.25, `el boyu ${boy}`);
  for (const poz of [POZ.acik, POZ.tutan, POZ.yayik, POZ.gosteren])
    for (const roll of [-0.5, 0, 0.5])
      for (const pitch of [-0.35, 0, 0.35])
        for (const yaw of [-2, 0.3, 1.6]) {
          const d = elDonusumu(model, { yaw, roll, pitch, lift: 0 }, poz, 70);
          const P = deriUygula(model, d.eklemMat);
          const m = d.uM;
          let enAz = Infinity;
          for (let i = 0; i < P.length; i += 3) enAz = Math.min(enAz, m[2] * P[i] + m[6] * P[i + 1] + m[10] * P[i + 2] + m[14]);
          assert.ok(Math.abs(enAz) < 1e-6, `en alt nokta masada olmalı: ${enAz}`);
        }
  // ölçek: el boyu u px
  const d = elDonusumu(model, { yaw: 0, roll: 0, pitch: 0, lift: 0 }, POZ.acik, 70);
  assert.ok(Math.abs(d.s * boy - 70) < 1e-6);
  // manşet bileğin çevresinde, üçgenleri geçerli
  const ms = mansetYap(model);
  assert.ok(ms.P.length > 100 && ms.I.every((i) => i < ms.P.length / 3));
});

function kosu(h, adimlar, g) {
  for (let i = 0; i < adimlar; i++) h.adim(16, typeof g === 'function' ? g(i) : g);
}

test('canlı el: fareyi yayla izler, giderken bilek geride kalıp yatar, durunca oturur', () => {
  const h = new CanliElHareketi();
  const u = 64;
  const g = (x) => ({ x, y: 300, ileri: -Math.PI / 2, poz: 'acik', u, tutuyor: false });
  kosu(h, 30, g(200));
  assert.ok(Math.abs(h.hal().x - 200) < 0.01);
  // 250 ms'de 400 px sağa
  let enCokYaw = 0;
  let enCokRoll = 0;
  let enCokGeri = 0;
  for (let i = 1; i <= 16; i++) {
    const x = 200 + (400 * i) / 16;
    h.adim(16, g(x));
    const s = h.hal();
    enCokYaw = Math.max(enCokYaw, s.yaw + Math.PI / 2);
    enCokRoll = Math.max(enCokRoll, Math.abs(s.roll));
    enCokGeri = Math.max(enCokGeri, x - s.x);
  }
  // sağa giderken (el yukarı bakıyor) uç sağa döner: bilek solda geride kalır
  assert.ok(enCokYaw > 0.15 && enCokYaw < 0.9, `bilek geride kalma ${enCokYaw}`);
  assert.ok(enCokRoll > 0.1, `yatma yok ${enCokRoll}`);
  assert.ok(enCokGeri > 2 && enCokGeri < u, `uç fareden ${enCokGeri} px geride`);
  // durunca bir kez öbür yana sallanıp oturur
  let ters = false;
  for (let i = 0; i < 90; i++) {
    h.adim(16, g(600));
    if (h.hal().x > 600.5) ters = true;
  }
  const s = h.hal();
  assert.ok(ters, 'durunca hiç sallanmadı');
  assert.ok(Math.abs(s.x - 600) < 0.5 && Math.abs(s.yaw + Math.PI / 2) < 0.03 && Math.abs(s.roll) < 0.02, JSON.stringify(s));
  // sallanma 0: hedefi geçmeden oturur
  const h2 = new CanliElHareketi();
  h2.ayar = ayarDuzelt({ sallanma: 0 });
  kosu(h2, 10, g(200));
  kosu(h2, 16, (i) => g(200 + (400 * (i + 1)) / 16));
  let gecti = 0;
  for (let i = 0; i < 90; i++) {
    h2.adim(16, g(600));
    gecti = Math.max(gecti, h2.hal().x - 600);
  }
  assert.ok(gecti < 3, `sallanma 0 iken ${gecti} px geçti`);
});

test('canlı el: parmaklar sırayla kavrar (işaret önce, serçe sonra), vurulunca el savrulup geri gelir', () => {
  const h = new CanliElHareketi();
  const g = (poz) => ({ x: 300, y: 300, ileri: -Math.PI / 2, poz, u: 64, tutuyor: poz === 'tutan' });
  kosu(h, 40, g('acik'));
  const once = h.parmakPozu();
  kosu(h, 3, g('tutan'));
  const sonra = h.parmakPozu();
  const fark = (p) => Math.abs(sonra[p][1] - once[p][1]) / Math.abs(POZ.tutan[p][1] - POZ.acik[p][1]);
  assert.ok(fark('index') > fark('pinky') + 0.05, `işaret ${fark('index')}, serçe ${fark('pinky')}`);
  kosu(h, 40, g('tutan'));
  for (const p of PARMAK_ADLARI) assert.ok(Math.abs(h.parmakPozu()[p][1] - POZ.tutan[p][1]) < 0.02, p);
  // fareden 0,1 sn'den fazla geri kalmaz (insan gözü bu gecikmeyi fark eder)
  const h3 = new CanliElHareketi();
  kosu(h3, 20, g('acik'));
  let n = 0;
  while (Math.abs(h3.parmakPozu().pinky[1] - POZ.tutan.pinky[1]) > 0.5 * Math.abs(POZ.tutan.pinky[1] - POZ.acik.pinky[1])) {
    h3.adim(4, g('tutan'));
    n += 4;
  }
  assert.ok(n <= 110, `serçe yarı yola ${n} ms'de geldi`);
  // vurulma
  h.vur(48, 0, 64);
  let enCok = 0;
  for (let i = 0; i < 25; i++) {
    h.adim(16, g('tutan'));
    enCok = Math.max(enCok, h.hal().x - 300);
  }
  assert.ok(enCok > 40, `savrulma ${enCok} px`);
  kosu(h, 120, g('tutan'));
  assert.ok(Math.abs(h.hal().x - 300) < 1, `geri gelmedi: ${h.hal().x}`);
  // savrulma 0: el yerinden oynamaz
  const h4 = new CanliElHareketi();
  h4.ayar = ayarDuzelt({ savrulma: 0 });
  kosu(h4, 10, g('acik'));
  h4.vur(48, 0, 64);
  kosu(h4, 10, g('acik'));
  assert.ok(Math.abs(h4.hal().x - 300) < 0.5);
  // büyük adım ve büyük itmede bozulmaz
  h.vur(5000, -5000, 64);
  h.dondur(30);
  for (let i = 0; i < 50; i++) h.adim(100, g('acik'));
  const s = h.hal();
  assert.ok(Object.values(s).every(Number.isFinite), JSON.stringify(s));
  assert.ok(Object.values(h.parmakPozu()).flat().every((v) => typeof v === 'object' || Number.isFinite(v)));
});

test('canlı el ayarları: sınırlar ve varsayılanlar', () => {
  const v = varsayilanAyar();
  assert.equal(Object.keys(v).length, AYAR_TANIMI.length);
  for (const t of AYAR_TANIMI) {
    assert.ok(t.varsayilan >= t.min && t.varsayilan <= t.max, t.ad);
    assert.ok(t.etiket && t.aciklama, t.ad);
  }
  const a = ayarDuzelt({ takip: 999, sallanma: 'x', yatma: -5 });
  assert.equal(a.takip, 16);
  assert.equal(a.sallanma, v.sallanma);
  assert.equal(a.yatma, 0);
});

test('canlı el ayar paneli: çubuklar, değer bu tarayıcıda saklanır, kopyala ve sıfırla', { timeout: 60000 }, async () => {
  const sunucu = baslat('peer-sunucu.mjs', ['0']);
  const { port } = await sunucu.hazir;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cy-canli-'));
  const s = baslat('tarayici-sureci.mjs', [], { URL: 'http://localhost:8080/oyun/index.html#deneme', PORT: String(port), DEPO_DOSYA: path.join(tmp, 'd.json') });
  await s.hazir;
  const b0 = await kosulBekle(async () => {
    const x = await s.komut('bilgi');
    return { tamam: x.gorunenEkran === 'ekran-oyun' && x.eaSayi === AYAR_TANIMI.length, ...x };
  }, 15000, 'ayar çubukları yok');
  assert.equal(b0.eaPanel, false);
  // happy-dom'da WebGL yok: eski el kalır, panel bunu söyler
  await kosulBekle(async () => {
    const y = await s.komut('bilgi');
    return { tamam: /açılamadı/.test(y.eaDurum || ''), d: y.eaDurum };
  }, 8000, 'WebGL yokken durum yazısı yok');
  await s.komut('tikla', { el: 'de-ayar' });
  assert.equal((await s.komut('bilgi')).eaPanel, true);
  await s.komut('deger', { el: 'ea-takip', deger: '12.5' });
  let x = await s.komut('bilgi');
  assert.equal(JSON.parse(x.eaKayit).takip, 12.5);
  await s.komut('tikla', { el: 'ea-kopyala' });
  x = await kosulBekle(async () => {
    const y = await s.komut('bilgi');
    return { tamam: !!y.eaMetin, ...y };
  }, 3000, 'kopyala metni yok');
  assert.match(x.eaMetin, /^Canlı el ayarları: \{.*"takip":12\.5/);
  await s.komut('tikla', { el: 'ea-sifirla' });
  x = await s.komut('bilgi');
  assert.equal(JSON.parse(x.eaKayit).takip, varsayilanAyar().takip);
  // parçaya basınca el hemen kavramaya başlar (tutma 0,2 sn sonra başlıyor), tıklama çıkarsa döner
  const p = await s.komut('tekParcaEkranda');
  assert.ok(p.gid !== undefined, 'ekranda tek parça yok');
  await s.komut('imlecOlay', { tur: 'pointermove', sx: p.sx, sy: p.sy });
  await bekle(150);
  await s.komut('imlecOlay', { tur: 'pointerdown', sx: p.sx, sy: p.sy });
  await bekle(70);
  x = await s.komut('bilgi');
  assert.equal(x.tutma, null, 'tutma çok erken başladı');
  assert.equal(x.benimPoz, 'tutan', `basınca el kavramadı: ${x.benimPoz}`);
  await s.komut('imlecOlay', { tur: 'pointerup', sx: p.sx, sy: p.sy });
  await bekle(600);
  x = await s.komut('bilgi');
  assert.notEqual(x.benimPoz, 'tutan', 'tıklamadan sonra el kapalı kaldı');
});

test('el olayları ekranda değince oynar: karşı el geriden çizilirken etki erken başlamaz', () => {
  const oynayan = [];
  const ben = { temasBekleyen: [], elBoyu: 64, kam: { k: 1, ox: 0, oy: 0 }, ben: 'b' };
  const yokla = (eller, t) => OyunEkrani.prototype.temaslariYokla.call(ben, eller, t);
  const esik = 64 * AYARLAR.eller.temasMesafesi * 1.15;
  ben.temasBekleyen.push({ a: 'k', b: 'b', enCok: 300, sinir: 1300, onceki: null, oynat: (an) => oynayan.push(['vurus', an]) });
  // karşı el (k) hâlâ uzakta: oynamaz
  yokla([{ oid: 'b', x: 500, y: 300 }, { oid: 'k', x: 200, y: 300 }], 1000);
  yokla([{ oid: 'b', x: 500, y: 300 }, { oid: 'k', x: 300, y: 300 }], 1016);
  assert.equal(oynayan.length, 0);
  // bir karede elin üstünden geçip gitti (kareler arasında değdi): oynar
  yokla([{ oid: 'b', x: 500, y: 300 }, { oid: 'k', x: 500 + esik * 3, y: 300 }], 1032);
  assert.deepEqual(oynayan, [['vurus', 1032]]);
  assert.equal(ben.temasBekleyen.length, 0);
  // hiç değmezse en geç sınırda oynar
  ben.temasBekleyen.push({ a: 'k', nokta: { x: 0, y: 0 }, enCok: 200, sinir: 2200, onceki: null, oynat: (an) => oynayan.push(['sinek', an]) });
  yokla([{ oid: 'k', x: 900, y: 900 }], 2100);
  assert.equal(oynayan.length, 1);
  yokla([{ oid: 'k', x: 900, y: 900 }], 2201);
  assert.deepEqual(oynayan[1], ['sinek', 2201]);
});

test('değme, çizilen ellere bakar: imleç öbür ele varmış ama çizilen el geride ise etki beklemede kalır', () => {
  const oynayan = [];
  const cizilen = new Map([['b', { x: 500, y: 300 }], ['k', { x: 200, y: 300 }]]);
  const ben = { temasBekleyen: [], elBoyu: 64, kam: { k: 1, ox: 0, oy: 0 }, ben: 'b', sahne: { canli: { uc: (oid) => cizilen.get(oid) || null } } };
  const yokla = (eller, t) => OyunEkrani.prototype.temaslariYokla.call(ben, eller, t);
  ben.temasBekleyen.push({ a: 'k', b: 'b', enCok: 350, sinir: 1350, onceki: null, oynat: (an) => oynayan.push(an) });
  // imleçler üst üste, çizilen k eli daha uzakta: oynamaz
  yokla([{ oid: 'b', x: 500, y: 300 }, { oid: 'k', x: 500, y: 300 }], 1000);
  assert.equal(oynayan.length, 0);
  // çizilen el yetişti: oynar
  cizilen.set('k', { x: 470, y: 300 });
  yokla([{ oid: 'b', x: 500, y: 300 }, { oid: 'k', x: 500, y: 300 }], 1100);
  assert.deepEqual(oynayan, [1100]);
});
