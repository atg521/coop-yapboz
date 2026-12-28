// Karınca: hiç uçmaz; masanın kenarından yürüyerek girer, yürüyüp durur, el yaklaşınca (yürürken de)
// bulunduğu yerden hızla uzaklaşır, vurulmaz, kenardan yürüyerek çıkar. Tür olayla gelir, iki ekranda aynı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { rastgeleUret } from '../js/cekirdek/rastgele.js';
import { dondur as dondurT } from '../js/cekirdek/durum.js';

const SN = AYARLAR.sinek;
const T = SN.turler.karinca;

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

const sureBekle = (ol, s, hiz) => (Math.hypot(ol.x - ol.x0, ol.y - ol.y0) / (hiz * s)) * 1000;
const masadaMi = (m, x, y) => x >= m.x && y >= m.y && x <= m.x + m.w && y <= m.y + m.h;

test('karınca: kenardan yürüyerek girer, yalnız yürür, el yaklaşınca yürürken de kaçar, vurulmaz, kenardan çıkar', () => {
  const o = kur(707, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(99);
  const d = hm.durum;
  const yb = d.yapboz;
  const m = yb.masa;
  const L = yb.s * 0.8;
  for (const oda of [o.host, o.misafir]) {
    oda.elEk.b = L;
    oda.oturum.elBoyu = L;
  }
  // el uzakta dursun
  o.host.oturum.elHareket(m.x + 1, m.y + 1);
  const kayit = olayKaydi(hm);
  hm.sinekGetir(true, 'karinca');
  const gel = kayit.find((x) => x.tip === 'sinek');
  assert.equal(gel.h, 'gel');
  assert.equal(gel.tur, 'karinca');
  assert.ok(!masadaMi(m, gel.x0, gel.y0), 'masanın içinden doğdu');
  assert.ok(masadaMi(m, gel.x, gel.y), 'masanın dışına gitti');
  const kenar = Math.min(Math.abs(gel.x0 - m.x), Math.abs(gel.x0 - m.x - m.w), Math.abs(gel.y0 - m.y), Math.abs(gel.y0 - m.y - m.h));
  assert.ok(kenar <= yb.s, 'kenardan uzakta doğdu');
  assert.ok(Math.abs(gel.sure - sureBekle(gel, yb.s, T.hiz)) <= 2, 'giriş süresi yürüme hızına uymuyor');
  o.sim.ilerle(20000);
  const s1 = kayit.filter((x) => x.tip === 'sinek');
  assert.ok(s1.length >= 4, `yeterince yürümedi: ${s1.map((x) => x.h)}`);
  for (const ol of s1.slice(1)) {
    assert.equal(ol.h, 'yuru', `karınca yürümekten başka şey yaptı: ${ol.h}`);
    assert.equal(ol.tur, 'karinca');
    assert.ok(masadaMi(m, ol.x, ol.y));
    assert.ok(Math.abs(ol.sure - sureBekle(ol, yb.s, T.hiz)) <= 2, 'yürüme süresi hıza uymuyor');
  }
  assert.deepEqual(o.misafir.durum.sinek, d.sinek, 'iki ekranda farklı');
  // yürürken yaklaşan el: bulunduğu yerden kaçar
  let kac = null;
  for (let deneme = 0; deneme < 8 && !kac; deneme++) {
    const sn = hm.sinek;
    assert.ok(sn, 'karınca gitti');
    // yürüyüşün ortasına kadar bekle
    for (let i = 0; i < 200 && !(sn.hareket && sn.hareket.h === 'yuru' && hm.saat() < sn.hareketBitis - 300 && hm.saat() > sn.hareket.bas + 100); i++) o.sim.ilerle(20);
    const yer = hm.sinekSimdi(sn, hm.saat());
    o.host.oturum.elHareket(yer.x + 2 * L, yer.y);
    o.sim.ilerle(60);
    const n0 = kayit.length;
    const yer2 = hm.sinekSimdi(sn, hm.saat());
    eliGotur(o, o.host, yer2.x + 0.3 * L, yer2.y, 3 * L);
    o.sim.ilerle(SN.tepki + 200);
    kac = kayit.slice(n0).find((x) => x.tip === 'sinek' && x.h === 'kac');
    if (kac) {
      // kaçış, karıncanın o an bulunduğu yerden başlar (yürüdüğü yolun üstünde)
      assert.ok(Math.abs(kac.sure - sureBekle(kac, yb.s, T.kacisHiz)) <= 2, 'kaçış hızı yanlış');
      assert.ok(Math.hypot(kac.x - kac.x0, kac.y - kac.y0) > 1.5 * yb.s, 'yeterince uzaklaşmadı');
    }
  }
  assert.ok(kac, 'el yaklaşınca kaçmadı');
  // çok hızlı el: karınca vurulmaz
  o.sim.ilerle(3000);
  const h = hm.sinek;
  if (h) {
    o.host.oturum.elHareket(h.x + 1.6 * L, h.y);
    o.sim.ilerle(40);
    eliGotur(o, o.host, h.x - 0.5 * L, h.y, 14 * L);
    o.sim.ilerle(300);
  }
  assert.ok(!kayit.some((x) => x.tip === 'sinek' && x.h === 'vuruldu'), 'karınca vuruldu');
  // ömrü dolunca kenardan yürüyerek çıkar
  o.sim.ilerle(SN.omur[1] + 10000);
  const git = kayit.find((x) => x.tip === 'sinek' && x.h === 'git');
  assert.ok(git, 'gitmedi');
  assert.equal(git.tur, 'karinca');
  assert.ok(!masadaMi(m, git.x, git.y), 'masadan çıkmadı');
  assert.ok(Math.abs(git.sure - sureBekle(git, yb.s, T.hiz)) <= 2, 'çıkış süresi hıza uymuyor');
  o.sim.ilerle(git.sure + 1000);
  assert.equal(d.sinek, null);
  assert.equal(o.misafir.durum.sinek, null);
  ozetlerAyni(o, 'karıncadan sonra');
});

test('karışık: host her gelişte kelebek, karınca, uğur böceği ya da kaplumbağa seçer, tür olayla iki ekrana gider', () => {
  const o = kur(708, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(5);
  const eski = SN.tur;
  SN.tur = 'karisik';
  try {
    const kayit = olayKaydi(hm);
    const turler = new Set();
    for (let i = 0; i < 12; i++) {
      hm.sinekGetir(true);
      o.sim.ilerle(500);
      hm.sinekGit();
      o.sim.ilerle(4000);
    }
    for (const ol of kayit.filter((x) => x.tip === 'sinek' && x.h === 'gel')) turler.add(ol.tur);
    assert.deepEqual([...turler].sort(), ['kaplumbaga', 'karinca', 'kelebek', 'ugur']);
    assert.ok(kayit.filter((x) => x.tip === 'sinek').every((x) => x.tur), 'türü olmayan olay var');
  } finally {
    SN.tur = eski;
  }
});

for (const [tur, adi] of [['karinca', 'karınca'], ['ugur', 'uğur böceği']])
test(`${adi} ezilmez: yavaş gelen el de kaçırır; yanında kıpırdamadan duran ele tırmanır, el hızlı oynayınca iner`, () => {
  const T = SN.turler[tur];
  const o = kur(717, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(41);
  const d = hm.durum;
  const yb = d.yapboz;
  const m = yb.masa;
  const L = yb.s * 0.8;
  for (const oda of [o.host, o.misafir]) {
    oda.elEk.b = L;
    oda.oturum.elBoyu = L;
  }
  const ben = o.host.oturum.oyuncuId;
  o.misafir.oturum.elHareket(m.x - 3 * L, m.y - 3 * L);
  o.host.oturum.elHareket(m.x - 3 * L, m.y + m.h / 2);
  const kayit = olayKaydi(hm);
  hm.sinekGetir(true, tur);
  o.sim.ilerle(6000);
  // yavaş yaklaşan el (saniyede 0,5 el boyu): karınca yine kaçar, el üstüne gelemez
  let kac = null;
  for (let deneme = 0; deneme < 6 && !kac; deneme++) {
    const sn = hm.sinek;
    assert.ok(sn, 'karınca gitti');
    const yer = hm.sinekSimdi(sn, hm.saat());
    o.host.oturum.elHareket(yer.x + 1.2 * L, yer.y);
    o.sim.ilerle(60);
    const n0 = kayit.length;
    eliGotur(o, o.host, yer.x + 0.9 * L, yer.y, 0.5 * L);
    o.sim.ilerle(SN.tepki + 300);
    kac = kayit.slice(n0).find((x) => x.tip === 'sinek' && x.h === 'kac');
  }
  assert.ok(kac, 'yavaş gelen elden kaçmadı');
  // kaçtıktan sonra el yanında kıpırdamadan durursa karınca ona yürür ve tırmanır
  o.sim.ilerle(kac.sure + 200);
  const yer = hm.sinekSimdi(hm.sinek, hm.saat());
  o.host.oturum.elHareket(yer.x + 1.8 * L, yer.y + 0.4 * L);
  let kon = null;
  for (let i = 0; i < 40 && !kon; i++) {
    o.sim.ilerle(300);
    kon = kayit.find((x) => x.tip === 'sinek' && x.h === 'kon');
  }
  assert.ok(kon, `ele tırmanmadı: ${kayit.filter((x) => x.tip === 'sinek').map((x) => x.h)}`);
  assert.equal(kon.o, ben);
  assert.equal(kon.tur, tur);
  o.sim.ilerle(kon.sure + 300);
  assert.equal(d.sinek.el, ben);
  assert.deepEqual(o.misafir.durum.sinek, d.sinek, 'iki ekranda farklı');
  // yavaş giden el: karınca elde kalır
  const n1 = kayit.length;
  const e = hm.elSon(ben);
  eliGotur(o, o.host, e.x + 0.8 * L, e.y, 0.6 * L);
  o.sim.ilerle(300);
  assert.ok(!kayit.slice(n1).some((x) => x.tip === 'sinek'), 'yavaş elden indi');
  // hızlı oynayan el: karınca iner, yürüyerek uzaklaşır
  const n2 = kayit.length;
  eliGotur(o, o.host, e.x - 2 * L, e.y, 6 * L);
  o.sim.ilerle(300);
  const in_ = kayit.slice(n2).find((x) => x.tip === 'sinek' && x.h === 'kac');
  assert.ok(in_, 'hızlı elden inmedi');
  assert.ok(Math.abs(in_.sure - sureBekle(in_, yb.s, T.kacisHiz)) <= 2, 'iniş yürüyerek değil');
  assert.ok(!kayit.some((x) => x.tip === 'sinek' && x.h === 'vuruldu'), `${adi} ezildi`);
  ozetlerAyni(o, `${adi} tırmandıktan sonra`);
});

test('kaplumbağa: kaçmaz, ele çıkmaz; el yaklaşınca kabuğuna çekilir, eller uzaklaşınca çıkar ve yürümeye devam eder', () => {
  const T = SN.turler.kaplumbaga;
  const o = kur(719, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(43);
  const yb = hm.durum.yapboz;
  const m = yb.masa;
  const L = yb.s * 0.8;
  for (const oda of [o.host, o.misafir]) {
    oda.elEk.b = L;
    oda.oturum.elBoyu = L;
  }
  o.misafir.oturum.elHareket(m.x - 3 * L, m.y - 3 * L);
  o.host.oturum.elHareket(m.x - 3 * L, m.y + m.h / 2);
  const kayit = olayKaydi(hm);
  hm.sinekGetir(true, 'kaplumbaga');
  o.sim.ilerle(9000);
  const sinekler = () => kayit.filter((x) => x.tip === 'sinek');
  assert.ok(sinekler().every((x) => x.tur === 'kaplumbaga'));
  // el yavaşça yaklaşır: kaplumbağa kaçmaz, olduğu yerde kabuğuna çekilir
  const yer = hm.sinekSimdi(hm.sinek, hm.saat());
  o.host.oturum.elHareket(yer.x + 4 * L, yer.y);
  o.sim.ilerle(100);
  const n0 = kayit.length;
  eliGotur(o, o.host, yer.x + 0.8 * L, yer.y, 0.6 * L);
  o.sim.ilerle(400);
  const sak = kayit.slice(n0).find((x) => x.tip === 'sinek' && x.h === 'saklan');
  assert.ok(sak, `saklanmadı: ${sinekler().map((x) => x.h)}`);
  assert.equal(sak.x, sak.x0);
  assert.equal(sak.y, sak.y0);
  // el yanında durdukça kabuğunda kalır, ele de çıkmaz
  const n1 = kayit.length;
  o.sim.ilerle(8000);
  assert.ok(!kayit.slice(n1).some((x) => x.tip === 'sinek'), `el yanındayken kabuktan çıktı: ${kayit.slice(n1).map((x) => x.h)}`);
  assert.ok(hm.sinek && hm.sinek.saklandi);
  assert.deepEqual(o.misafir.durum.sinek, hm.durum.sinek, 'iki ekranda farklı');
  // el uzaklaşınca bir süre sonra çıkar, sonra yeniden yürür
  eliGotur(o, o.host, yer.x + 8 * L, yer.y, 8 * L);
  o.misafir.oturum.elHareket(yer.x + 8 * L, yer.y + 2 * L);
  const n2 = kayit.length;
  o.sim.ilerle(T.cikmaBekle + 1000);
  const cik = kayit.slice(n2).find((x) => x.tip === 'sinek' && x.h === 'cik');
  assert.ok(cik, 'kabuktan çıkmadı');
  assert.equal(cik.sure, T.cikmaSure);
  o.sim.ilerle(T.cikmaSure + 6000);
  assert.ok(kayit.slice(n2).some((x) => x.tip === 'sinek' && x.h === 'yuru'), 'yürümeye devam etmedi');
  assert.ok(!sinekler().some((x) => x.h === 'kac' || x.h === 'kon' || x.h === 'vuruldu'), `kaçtı, ele çıktı ya da ezildi: ${sinekler().map((x) => x.h)}`);
  ozetlerAyni(o, 'kaplumbağa');
});

test('kaplumbağa kargo: sırtına bırakılan parçayı ağır ağır arkadaşının eline götürür; yolda tutulamaz, iki ekranda aynı', () => {
  const T = SN.turler.kaplumbaga;
  const K = SN.kargo;
  const o = kur(721, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(47);
  const d = hm.durum;
  const yb = d.yapboz;
  const m = yb.masa;
  const L = yb.s * 0.8;
  for (const oda of [o.host, o.misafir]) {
    oda.elEk.b = L;
    oda.oturum.elBoyu = L;
  }
  const ben = o.host.oturum.oyuncuId;
  const o2 = o.misafir.oturum.oyuncuId;
  // arkadaşın eli masanın öbür ucunda durur
  o.misafir.oturum.elHareket(m.x + m.w - 1.5 * yb.s, m.y + m.h - 1.5 * yb.s);
  o.host.oturum.elHareket(m.x - 3 * L, m.y - 3 * L);
  const kayit = olayKaydi(hm);
  hm.sinekGetir(true, 'kaplumbaga');
  o.sim.ilerle(9000);
  // masadaki tek bir parçayı al, kaplumbağanın üstüne yavaşça götürüp bırak (fırlatmadan)
  const gid = Number(Object.keys(d.gruplar).find((k) => !d.gruplar[k].o && d.gruplar[k].p.length === 1));
  const g = d.gruplar[gid];
  const yerG = () => {
    const pid = g.p[0];
    const [x, y] = dondurT(g.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
    return { x: x + g.x, y: y + g.y };
  };
  const p0 = yerG();
  o.host.oturum.elHareket(p0.x, p0.y);
  o.sim.ilerle(60);
  assert.ok(o.host.oturum.tut(gid, p0.x, p0.y));
  o.sim.ilerle(200);
  const ky = hm.sinekSimdi(hm.sinek, hm.saat());
  eliGotur(o, o.host, ky.x, ky.y, 1.2 * L);
  // kaplumbağa bu arada biraz yürüdü: elin onun üstüne gelir
  for (let i = 0; i < 3; i++) {
    const k2 = hm.sinekSimdi(hm.sinek, hm.saat());
    eliGotur(o, o.host, k2.x, k2.y, 1.2 * L);
  }
  o.sim.ilerle(100);
  assert.ok(!hm.sinek.saklandi, 'parça getiren el kaplumbağayı saklattı');
  const n0 = kayit.length;
  o.host.oturum.birak();
  o.sim.ilerle(200);
  const tasi = kayit.slice(n0).find((x) => x.tip === 'sinek' && x.h === 'tasi');
  assert.ok(tasi, `taşımadı: ${kayit.slice(n0).map((x) => x.tip + ':' + x.h)}`);
  assert.equal(tasi.g, gid);
  assert.equal(tasi.o, o2);
  assert.equal(tasi.a, ben);
  assert.equal(d.gruplar[gid].k, o2);
  assert.equal(d.gruplar[gid].t, null, 'parça birinde kilitli');
  assert.ok(Math.abs(tasi.sure - Math.min(K.enCokSure, sureBekle(tasi, yb.s, T.tasiHiz))) <= 2, 'taşıma hızı yanlış');
  // yolda: kimse tutamaz, arkadaşının eli değse de kaplumbağa saklanmaz
  o.sim.ilerle(tasi.sure / 2);
  assert.equal(o.misafir.oturum.tut(gid, o.misafir.oturum.el.x, o.misafir.oturum.el.y), false);
  assert.deepEqual(o.misafir.durum.gruplar[gid], d.gruplar[gid], 'iki ekranda farklı');
  // vardı: parça arkadaşının elinin önünde masada, artık tutulabilir
  o.sim.ilerle(tasi.sure / 2 + 300);
  const birak = kayit.slice(n0).filter((x) => x.tip === 'birakildi' && x.g === gid);
  assert.equal(birak.length, 2);
  assert.ok(birak[1].kargo);
  assert.equal(d.gruplar[gid].k, undefined);
  const e2 = hm.elSon(o2);
  const varis = Math.hypot(tasi.x - e2.x, tasi.y - e2.y);
  assert.ok(varis < K.eldenUzak * L + 0.2 * yb.s && varis > 0.5 * L, `elden uzakta durdu: ${varis}`);
  // parça kaplumbağanın önüne, ele doğru bırakılır
  const gb = d.gruplar[gid];
  const pid = gb.p[0];
  const [qx, qy] = dondurT(gb.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
  const parcaEl = Math.hypot(gb.x + qx - e2.x, gb.y + qy - e2.y);
  assert.ok(parcaEl < varis, 'parça kaplumbağanın önüne bırakılmadı');
  assert.ok(!kayit.some((x) => x.tip === 'sinek' && x.h === 'saklan'), 'taşırken ya da bırakınca saklandı');
  ozetlerAyni(o, 'kaplumbağa kargo');
});
