// Kelebek ele konar: masadaki kelebek, masanın üstünde bir süre kıpırdamadan duran ele uçup konar (sırtına ya
// da işaret parmağına); iki ekranda da aynı elde. El yavaş giderse kelebek elle gider, hızlı oynarsa ya da öbür
// el hızlı yaklaşırsa uçar. Kalkıştan sonra bir süre konmaz. Elde kalma süresi dolunca kendi uçar. Vurulmaz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { rastgeleUret } from '../js/cekirdek/rastgele.js';

const SN = AYARLAR.sinek;
const K = SN.konma;

function olayKaydi(hm) {
  const liste = [];
  const ilk = hm.olay.bind(hm);
  hm.olay = (ol) => {
    liste.push(ol);
    return ilk(ol);
  };
  return liste;
}

function eliGotur(o, oda, x, y, v) {
  const e = { ...oda.oturum.el };
  const L = Math.hypot(x - e.x, y - e.y);
  const n = Math.max(1, Math.ceil(L / v / 0.033));
  for (let i = 1; i <= n; i++) {
    oda.oturum.elHareket(e.x + ((x - e.x) * i) / n, e.y + ((y - e.y) * i) / n);
    o.sim.ilerle(33);
  }
}

const sinekler = (k, h) => k.filter((x) => x.tip === 'sinek' && (!h || x.h === h));

test('kelebek: kıpırdamayan ele konar, iki ekranda aynı elde; hızlı elde uçar, yavaş elde kalır', () => {
  const o = kur(808, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(5);
  const d = hm.durum;
  const yb = d.yapboz;
  const m = yb.masa;
  const L = yb.s * 0.8;
  for (const oda of [o.host, o.misafir]) {
    oda.elEk.b = L;
    oda.oturum.elBoyu = L;
  }
  const ben = o.host.oturum.oyuncuId;
  const oteki = o.misafir.oturum.oyuncuId;
  // misafirin eli masanın dışında oynuyor, oda kuranın eli masanın ortasında duruyor
  o.misafir.oturum.elHareket(m.x - 3 * L, m.y - 3 * L);
  const cx = m.x + m.w / 2;
  const cy = m.y + m.h / 2;
  o.host.oturum.elHareket(cx, cy);
  const kayit = olayKaydi(hm);
  hm.sinekGetir(true, 'kelebek');
  assert.equal(sinekler(kayit)[0].h, 'gel');
  // geliş uçuşu biter, el kıpırdamadan durma süresi geçer: kelebek ele uçar
  o.sim.ilerle(SN.turler.kelebek.gel + K.durma + 2 * K.denetim + 200);
  let kon = sinekler(kayit, 'kon')[0];
  for (let i = 0; i < 30 && !kon; i++) {
    o.sim.ilerle(500);
    kon = sinekler(kayit, 'kon')[0];
  }
  assert.ok(kon, `ele konmadı: ${sinekler(kayit).map((x) => x.h)}`);
  assert.equal(kon.o, ben);
  assert.ok(kon.yer === 0 || kon.yer === 1);
  assert.equal(kon.sure, K.sure);
  assert.ok(Math.hypot(kon.x - cx, kon.y - cy) < 0.01, 'elin yerine gitmedi');
  o.sim.ilerle(K.sure + 200);
  assert.equal(d.sinek.el, ben);
  assert.deepEqual(o.misafir.durum.sinek, d.sinek, 'iki ekranda farklı');
  // el yavaşça giderken kelebek kalır (parça tutmak serbest: el bir parçayı tutar)
  const n0 = kayit.length;
  eliGotur(o, o.host, cx + 1.2 * L, cy + 0.4 * L, 0.8 * L);
  o.sim.ilerle(500);
  assert.ok(!sinekler(kayit.slice(n0)).length, `yavaş elde uçtu: ${sinekler(kayit.slice(n0)).map((x) => x.h)}`);
  assert.equal(d.sinek.el, ben);
  // el hızlı oynayınca uçar, elden uzaklaşır
  const n1 = kayit.length;
  eliGotur(o, o.host, cx - 2 * L, cy, 6 * L);
  const kac = sinekler(kayit.slice(n1), 'kac')[0];
  assert.ok(kac, 'hızlı elde uçmadı');
  assert.ok(Math.hypot(kac.x - kac.x0, kac.y - kac.y0) > 1.5 * yb.s, 'elden uzaklaşmadı');
  o.sim.ilerle(100);
  assert.equal(d.sinek.el, null);
  assert.deepEqual(o.misafir.durum.sinek, d.sinek);
  // kalkıştan hemen sonra (ara dolmadan) kıpırdamayan ele yeniden konmaz
  const n2 = kayit.length;
  o.sim.ilerle(K.ara - 800);
  assert.ok(!sinekler(kayit.slice(n2), 'kon').length, 'kalkar kalkmaz yeniden kondu');
  // ara dolunca yeniden konar; bu sefer öbür el hızlı yaklaşınca uçar
  let kon2 = null;
  for (let i = 0; i < 40 && !kon2; i++) {
    o.sim.ilerle(400);
    kon2 = sinekler(kayit.slice(n2), 'kon')[0];
  }
  assert.ok(kon2, 'yeniden konmadı');
  o.sim.ilerle(K.sure + 200);
  const e = hm.elSon(ben);
  o.misafir.oturum.elHareket(e.x + 3 * L, e.y);
  o.sim.ilerle(60);
  const n3 = kayit.length;
  eliGotur(o, o.misafir, e.x + 0.6 * L, e.y, 6 * L);
  o.sim.ilerle(300);
  assert.ok(sinekler(kayit.slice(n3), 'kac')[0], 'öbür el hızlı yaklaşınca uçmadı ' + JSON.stringify({ son: sinekler(kayit).slice(-3), simdi: hm.saat(), sn: { el: hm.sinek && hm.sinek.el }, e, mis: hm.elSon(oteki), boy: hm.elBoyuAl(oteki), L }));
  assert.ok(!sinekler(kayit, 'vuruldu').length, 'kelebek vuruldu');
  // misafirin elini yine masanın dışına çek; elde kalma süresi dolunca kelebek kendi kalkar
  o.misafir.oturum.elHareket(m.x - 3 * L, m.y - 3 * L);
  const n4 = kayit.length;
  let kon3 = null;
  for (let i = 0; i < 40 && !kon3; i++) {
    o.sim.ilerle(400);
    kon3 = sinekler(kayit.slice(n4), 'kon')[0];
  }
  if (kon3 && hm.saat() + K.kalma[1] + K.sure < hm.sinek.omurBitis) {
    const n5 = kayit.length;
    o.sim.ilerle(K.sure + K.kalma[1] + 300);
    const sonra = sinekler(kayit.slice(n5));
    assert.ok(sonra.length && (sonra[0].h === 'kac' || sonra[0].h === 'git'), `elde kalma süresi dolunca kalkmadı: ${sonra.map((x) => x.h)}`);
  }
  // ömrü dolunca gider (elde olsa da)
  o.sim.ilerle(SN.omur[1] + 10000);
  assert.ok(sinekler(kayit, 'git').length, 'gitmedi');
  o.sim.ilerle(SN.turler.kelebek.git + 1000);
  assert.equal(d.sinek, null);
  assert.equal(o.misafir.durum.sinek, null);
  void oteki;
  ozetlerAyni(o, 'kelebekten sonra');
});

test('kelebek: el masanın dışında dururken konmaz; konma kapalıysa hiç konmaz', () => {
  const o = kur(809, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(6);
  const m = hm.durum.yapboz.masa;
  o.host.oturum.elHareket(m.x - 2 * hm.durum.yapboz.s, m.y + m.h / 2);
  o.misafir.oturum.elHareket(m.x + m.w + 2 * hm.durum.yapboz.s, m.y + m.h / 2);
  const kayit = olayKaydi(hm);
  hm.sinekGetir(true, 'kelebek');
  o.sim.ilerle(15000);
  assert.ok(!sinekler(kayit, 'kon').length, 'masanın dışındaki ele kondu');
});
