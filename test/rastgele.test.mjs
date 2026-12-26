// Rastgele fotoğraf: misafirin fotoğrafları oda kurana gider (parça parça, onaylı); oda kuranın sayfası
// yenilenip havuz boşalınca kendiliğinden yeniden gider; silinince havuzdan çıkar. Yapboz gizli işaretlenir.
// Sahte ağ, sanal saat, 150 ms ± 50 ms gecikme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, baglan } from './yardimci/kurulum.mjs';
import { yapbozKur } from '../js/cekirdek/durum.js';
import { parcaDuzeni } from '../js/cekirdek/kesim.js';
import { FotoAlici, FotoGonderici } from '../js/ag/foto-havuzu.js';
import { sha256 } from '../js/ag/gorsel-aktarim.js';
import { HostOda } from '../js/ag/oda.js';

const bos = () => new Promise((r) => setImmediate(r));
// sanal saati ilerletirken aradaki gerçek işleri de (sha256) bitir
async function ilerle(o, ms) {
  for (let t = 0; t < ms; t += 100) {
    o.sim.ilerle(100);
    await bos();
    await bos();
  }
}

async function foto(n, tohum) {
  const baytlar = new Uint8Array(n);
  let x = tohum;
  for (let i = 0; i < n; i++) {
    x = (x * 1103515245 + 12345) >>> 0;
    baytlar[i] = x >>> 24;
  }
  return { baytlar, mime: 'image/jpeg', hash: await sha256(baytlar) };
}

test('rastgele fotoğraf: yapboz gizli işaretlenir; kapalıyken eskisi gibi', () => {
  const dz = parcaDuzeni(1600, 1200, 60);
  const ayar = { tohum: 77, sutun: dz.sutun, satir: dz.satir, gen: 1600, yuk: 1200, gorselHash: 'x', adet: dz.adet, donuk: true };
  assert.equal(yapbozKur(ayar).yapboz.gizli, undefined);
  const g = yapbozKur({ ...ayar, gizli: true });
  assert.equal(g.yapboz.gizli, true);
  assert.deepEqual(g.gruplar, yapbozKur(ayar).gruplar);
});

test('rastgele fotoğraf: misafirin fotoğrafları oda kurana ulaşır, sayılar iki tarafta doğru; silinince çıkar', async () => {
  const o = kur(801, 12);
  const alici = new FotoAlici(o.host);
  const gonderici = new FotoGonderici(o.misafir, { parcaBoyu: 500, pencere: 4 });
  await ilerle(o, 600);
  alici.ayarla({ rastgele: true, acik: true, hostEkledi: 3 });
  await ilerle(o, 600);
  assert.deepEqual(gonderici.durum, { rastgele: true, acik: true, hostEkledi: 3 });
  const a = await foto(5200, 1);
  const b = await foto(900, 2);
  assert.ok(gonderici.ekle(a));
  assert.ok(gonderici.ekle(b));
  assert.equal(gonderici.ekle(a), false, 'aynı fotoğraf iki kez eklendi');
  assert.deepEqual(gonderici.sayilar(), { eklenen: 2, ulasan: 0 });
  await ilerle(o, 8000);
  const l = alici.liste();
  assert.equal(l.length, 2);
  for (const f of [a, b]) {
    const g = l.find((x) => x.hash === f.hash);
    assert.ok(g, 'fotoğraf ulaşmadı');
    assert.deepEqual([...g.baytlar], [...f.baytlar]);
    assert.equal(g.oid, 'M');
  }
  assert.deepEqual(gonderici.sayilar(), { eklenen: 2, ulasan: 2 });
  gonderici.hepsiniSil();
  await ilerle(o, 1500);
  assert.equal(alici.liste().length, 0);
  assert.deepEqual(gonderici.sayilar(), { eklenen: 0, ulasan: 0 });
  clearInterval(gonderici.bekci);
});

test('rastgele fotoğraf: oda kuranın sayfası yenilenince (havuz boş) misafirin fotoğrafları yeniden gider', async () => {
  const o = kur(802, 12);
  const alici = new FotoAlici(o.host);
  const gonderici = new FotoGonderici(o.misafir, { parcaBoyu: 400, pencere: 3 });
  await ilerle(o, 600);
  const a = await foto(3000, 7);
  gonderici.ekle(a);
  await ilerle(o, 6000);
  assert.equal(alici.liste().length, 1);
  // yeni host odası (yenileme): havuzu boş, misafir yeniden bağlanır
  o.kanal[0].kapat();
  await ilerle(o, 500);
  const h2 = new HostOda({ oyuncuId: 'H', saat: o.sim.saat, zamanla: (ms, f) => o.sim.zamanla(ms, f), durum: o.host.host.durum });
  const alici2 = new FotoAlici(h2);
  o.host = h2;
  o.kanal = baglan(o);
  await ilerle(o, 6000);
  assert.equal(alici2.liste().length, 1, 'yeniden gitmedi');
  assert.equal(alici2.liste()[0].hash, a.hash);
  assert.deepEqual(gonderici.sayilar(), { eklenen: 1, ulasan: 1 });
  clearInterval(gonderici.bekci);
});

test('rastgele fotoğraf: bir kişinin en çok fotoğrafı sınırlı', async () => {
  const o = kur(803, 12);
  const alici = new FotoAlici(o.host);
  const gonderici = new FotoGonderici(o.misafir, { parcaBoyu: 4000, pencere: 8 });
  await ilerle(o, 600);
  const { AYARLAR } = await import('../js/ayarlar.js');
  let eklenen = 0;
  for (let i = 0; i < AYARLAR.rastgele.enCokFoto + 3; i++) if (gonderici.ekle(await foto(200, 100 + i))) eklenen++;
  assert.equal(eklenen, AYARLAR.rastgele.enCokFoto);
  await ilerle(o, 8000);
  assert.equal(alici.liste().length, AYARLAR.rastgele.enCokFoto);
  clearInterval(gonderici.bekci);
});
