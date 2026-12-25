// Kaldığın yerden devam: host'un tarayıcısı kapansa da son yapboz kalıcı depoda durur. Giriş ekranından
// dönünce aynı yapboz (yerindeki parçalar, parçaların yeri, süre) geri gelir; oyuncular yeni kimlikle
// eski sıralarını alır; kapalı kalınan süre yapboz süresine eklenmez.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur } from './yardimci/kurulum.mjs';
import { Simulasyon, kanalCifti } from './yardimci/sahte-ag.mjs';
import { HostOda, MisafirOda } from '../js/ag/oda.js';
import { kaliciKaydet, kalicidanAc, kaliciAnahtar, SON_ODA } from '../js/ag/oyun-baglantisi.js';
import { gecenSure } from '../js/cekirdek/durum.js';

function depo() {
  const m = new Map();
  return { al: (k) => (m.has(k) ? m.get(k) : null), koy: (k, v) => m.set(k, v), sil: (k) => m.delete(k), m };
}

test('yarım kalan yapboz kalıcı depodan aynı hâliyle geri gelir, oyuncular eski sıralarını alır', () => {
  const o = kur(4401, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  assert.notEqual(hm.sonaGetir(), null);
  o.sim.ilerle(3000);
  const d = hm.durum;
  const kd = depo();
  kaliciKaydet(kd, 'cyb-aaaa', d, gecenSure(d.sure, o.sim.saat()));
  const bilgi = JSON.parse(kd.al(SON_ODA));
  assert.equal(bilgi.odaId, 'cyb-aaaa');
  assert.equal(bilgi.toplam, d.yapboz.sutun * d.yapboz.satir);
  assert.equal(bilgi.yerinde, bilgi.toplam - 1);
  const sureOnce = gecenSure(d.sure, o.sim.saat());
  // tarayıcı kapandı; bir gün sonra yeni kimliklerle açılır
  const k = kalicidanAc(JSON.parse(kd.al(kaliciAnahtar('cyb-aaaa'))));
  // gerçek oyunda yapbozun bir görseli vardır: oda kuran onu bende hazır diye bildirmeden parça tutamaz
  k.yapboz.gorselHash = 'gorsel-1';
  const sim = new Simulasyon(5);
  const host = new HostOda({ oyuncuId: 'H2', saat: sim.saat, zamanla: (ms, f) => sim.zamanla(ms, f), durum: k });
  const misafir = new MisafirOda({ oyuncuId: 'M2', saat: sim.saat });
  const [a, b] = kanalCifti(sim, { gecikme: 100, dalga: 20 });
  host.kanalEkle(a);
  misafir.kanalBagla(b);
  sim.ilerle(2000);
  const yd = host.host.durum;
  assert.equal(yd.asama, 'oyun');
  assert.deepEqual(Object.keys(yd.oyuncular).sort(), ['H2', 'M2']);
  assert.equal(yd.oyuncular.H2.yer, 0);
  assert.equal(yd.oyuncular.M2.yer, 1, 'arkadaş eski sırasını (rengini) almadı');
  for (const [gid, g] of Object.entries(d.gruplar)) {
    const y = yd.gruplar[gid];
    assert.ok(y, `grup ${gid} kayboldu`);
    assert.equal(y.o, g.o);
    assert.equal(y.t, null);
    assert.equal(y.t2, null);
    assert.equal(misafir.durum.gruplar[gid].o, g.o, 'misafirde farklı');
  }
  // süre kaldığı yerden; kapalı kalınan zaman eklenmez
  const sureSonra = gecenSure(yd.sure, sim.saat());
  assert.ok(sureSonra >= sureOnce && sureSonra <= sureOnce + 3000, `süre ${sureOnce} -> ${sureSonra}`);
});

test('kalıcı depoda yalnız son oda durur; yapboz bitince silinir', () => {
  const o = kur(4402, 12);
  o.sim.ilerle(1500);
  const d = o.host.host.durum;
  const kd = depo();
  kaliciKaydet(kd, 'cyb-eski', d, 0);
  kaliciKaydet(kd, 'cyb-yeni', d, 0);
  assert.equal(kd.al(kaliciAnahtar('cyb-eski')), null, 'eski oda kaldı');
  assert.ok(kd.al(kaliciAnahtar('cyb-yeni')));
  const bitti = { ...d, asama: 'bitti' };
  kaliciKaydet(kd, 'cyb-yeni', bitti, 0);
  assert.equal(kd.al(kaliciAnahtar('cyb-yeni')), null);
  assert.equal(kd.al(SON_ODA), null);
});
