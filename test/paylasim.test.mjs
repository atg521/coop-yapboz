// Paylaşılmış parçalar: tek parçayı yalnız sahibi tutar; birleşen grup ikisine açık; sahibi tutarken
// arkadaşı ikinci el olarak tutunur (son parça iki elle oturur); sahibi kopunca parça herkese açılır.
// Sahte ağ, sanal saat, 150 ms ± 50 ms gecikme; iki ekranda aynı durum.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni } from './yardimci/kurulum.mjs';
import { dondur, yapbozKur, sahipKilidi, grupOrtasi, kopya } from '../js/cekirdek/durum.js';
import { parcaDuzeni } from '../js/cekirdek/kesim.js';
import { HostOda } from '../js/ag/oda.js';

function olayKaydi(o) {
  const liste = [];
  const ilk = o.host.host.olay.bind(o.host.host);
  o.host.host.olay = (ol) => {
    liste.push(ol);
    return ilk(ol);
  };
  return liste;
}

function ortasi(d, gid) {
  const yb = d.yapboz;
  const g = d.gruplar[gid];
  const pid = g.p[0];
  const [px, py] = dondur(g.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
  return { x: px + g.x, y: py + g.y };
}

function tut(oda, gid) {
  const c = ortasi(oda.durum, gid);
  oda.oturum.elHareket(c.x, c.y);
  return oda.oturum.tut(gid, c.x, c.y);
}

const sahibi = (d, gid) => d.yapboz.sahip[d.gruplar[gid].p[0]];
const tekler = (d, s) => Object.keys(d.gruplar).map(Number).filter((k) => d.gruplar[k].p.length === 1 && !d.gruplar[k].o && sahibi(d, k) === s);

test('paylaşılmış parçalar: yarısı oda kuranın (masanın solunda), yarısı arkadaşın (sağında); kapalıyken dağılım eskisi gibi', () => {
  const dz = parcaDuzeni(1600, 1200, 60);
  const ayar = { tohum: 4242, sutun: dz.sutun, satir: dz.satir, gen: 1600, yuk: 1200, gorselHash: null, adet: dz.adet, donuk: false };
  const kapali = yapbozKur(ayar);
  const eski = yapbozKur({ ...ayar, paylasim: false });
  assert.equal(kapali.yapboz.sahip, undefined);
  assert.deepEqual(kapali.gruplar, eski.gruplar);
  const acik = yapbozKur({ ...ayar, paylasim: true });
  const s = acik.yapboz.sahip;
  assert.equal(s.length, dz.adet);
  assert.equal(s.filter((v) => v === 0).length, Math.ceil(dz.adet / 2));
  assert.equal(s.filter((v) => v === 1).length, Math.floor(dz.adet / 2));
  // her parçanın masadaki ortası: oda kuranınkilerin hepsi arkadaşınkilerin solunda (ya da aynı sütunda)
  const yb = acik.yapboz;
  const x = (id) => {
    const g = acik.gruplar[id];
    return g.x + (id % yb.sutun) * yb.pw + yb.pw / 2;
  };
  const sol = Math.max(...s.map((v, id) => (v === 0 ? x(id) : -Infinity)));
  const sag = Math.min(...s.map((v, id) => (v === 1 ? x(id) : Infinity)));
  assert.ok(sol <= sag + 0.2 * yb.pw, `taraflar karışık: ${sol} ${sag}`);
  // aynı tohum aynı dağılımı verir
  assert.deepEqual(yapbozKur({ ...ayar, paylasim: true }), acik);
});

test('paylaşılmış parçalar: arkadaşının tek parçasını tutamaz, parça iki ekranda gösterilir; kendi parçasını tutar; durum iki ekranda aynı', () => {
  const o = kur(611, 60, undefined, { paylasim: true });
  o.sim.ilerle(1500);
  const d = o.host.host.durum;
  const kayit = olayKaydi(o);
  const [m1] = tekler(d, 1);
  const [h1] = tekler(d, 0);
  // oda kuran arkadaşının parçasına basar: tutamaz
  assert.equal(tut(o.host, m1), false);
  o.sim.ilerle(600);
  assert.equal(d.gruplar[m1].t, null);
  const ist = kayit.find((x) => x.tip === 'istedi');
  assert.ok(ist, 'istedi olayı yok');
  assert.deepEqual([ist.g, ist.o], [m1, 'H']);
  // art arda basınca olay yığılmaz
  tut(o.host, m1);
  tut(o.host, m1);
  o.sim.ilerle(400);
  assert.equal(kayit.filter((x) => x.tip === 'istedi').length, 1);
  // yerel kontrolü atlayan doğrudan istek de host'ta reddedilir
  const c = ortasi(o.misafir.durum, h1);
  o.misafir.oturum.gonder({ t: 'istek', ist: { tur: 'tut', g: h1, no: 999, ox: c.x - o.misafir.durum.gruplar[h1].x, oy: c.y - o.misafir.durum.gruplar[h1].y, ts: 0, yn: o.misafir.durum.yapbozNo } });
  o.sim.ilerle(800);
  assert.equal(d.gruplar[h1].t, null, 'arkadaşın parçası doğrudan istekle tutuldu');
  // ikisi de kendi parçasını tutar
  assert.ok(tut(o.host, h1));
  assert.ok(tut(o.misafir, m1));
  o.sim.ilerle(800);
  assert.equal(d.gruplar[h1].t, 'H');
  assert.equal(d.gruplar[m1].t, 'M');
  ozetlerAyni(o, 'tutunca');
  assert.equal(o.misafir.durum.yapboz.sahip.length, d.yapboz.adet);
});

test('paylaşılmış parçalar: sahibi tutarken arkadaşı ikinci el olarak tutunur; birleşen grup ikisine de açık', () => {
  const o = kur(612, 60, undefined, { paylasim: true });
  o.sim.ilerle(1500);
  const hm = o.host.host;
  const d = hm.durum;
  const [m1] = tekler(d, 1);
  assert.ok(tut(o.misafir, m1));
  o.sim.ilerle(600);
  assert.ok(tut(o.host, m1), 'ikinci el tutunamadı');
  o.sim.ilerle(600);
  assert.equal(d.gruplar[m1].t2, 'H');
  o.host.oturum.birak();
  o.misafir.oturum.birak();
  o.sim.ilerle(800);
  // bir oda kuran parçasıyla bir arkadaş parçasını birleştir (doğrudan host olayı; yalnız kurulum)
  const yb = d.yapboz;
  let a = null;
  let b = null;
  for (let id = 0; id < yb.adet - 1 && a === null; id++) {
    if ((id + 1) % yb.sutun !== 0 && yb.sahip[id] !== yb.sahip[id + 1]) {
      a = id;
      b = id + 1;
    }
  }
  assert.notEqual(a, null);
  const g = d.gruplar[d.parcaGrup[a]];
  hm.olay({ tip: 'birakildi', g: d.parcaGrup[b], hedef: d.parcaGrup[a], hx: g.x, hy: g.y, birlesen: [d.parcaGrup[a], d.parcaGrup[b]].sort((p, q) => p - q), oturdu: false });
  o.sim.ilerle(600);
  const gid = d.parcaGrup[a];
  assert.equal(d.gruplar[gid].p.length, 2);
  assert.equal(sahipKilidi(d, 'H', gid), false);
  assert.equal(sahipKilidi(d, 'M', gid), false);
  const yer = (oda) => {
    const gg = oda.durum.gruplar[gid];
    const [cx, cy] = grupOrtasi(yb, gg);
    return { x: cx + gg.x, y: cy + gg.y };
  };
  const ys = yer(o.host);
  o.host.oturum.elHareket(ys.x, ys.y);
  assert.ok(o.host.oturum.tut(gid, ys.x, ys.y));
  o.sim.ilerle(600);
  assert.equal(d.gruplar[gid].t, 'H');
  o.host.oturum.birak();
  o.sim.ilerle(600);
  const ym = yer(o.misafir);
  o.misafir.oturum.elHareket(ym.x, ym.y);
  assert.ok(o.misafir.oturum.tut(gid, ym.x, ym.y));
  o.sim.ilerle(600);
  assert.equal(d.gruplar[gid].t, 'M');
  ozetlerAyni(o, 'birleşen grup');
});

test('paylaşılmış parçalar: son parça (birinin) iki elle oturur ve biter; sahibi kopunca parçaları herkese açılır', () => {
  const o = kur(613, 60, undefined, { paylasim: true });
  o.sim.ilerle(1500);
  const hm = o.host.host;
  const d = o.host.durum;
  // deneme modundaki gibi: isteyenin tutabileceği bir parça kalır
  const kalan = hm.sonaGetir('M');
  o.sim.ilerle(800);
  assert.equal(sahibi(d, kalan), 1);
  assert.equal(tut(o.host, kalan), false, 'arkadaşın son parçasını ilk el olarak tuttu');
  o.sim.ilerle(400);
  assert.ok(tut(o.misafir, kalan));
  o.sim.ilerle(500);
  assert.ok(tut(o.host, kalan), 'ikinci el tutunamadı');
  o.sim.ilerle(600);
  const t1 = o.host.oturum.tutma;
  o.host.oturum.elHareket(t1.ox, t1.oy);
  const t2 = o.misafir.oturum.tutma;
  o.misafir.oturum.elHareket(t2.ox, t2.oy);
  o.sim.ilerle(600);
  o.misafir.oturum.birak();
  o.sim.ilerle(1500);
  assert.equal(d.asama, 'bitti');
  assert.equal(o.misafir.durum.asama, 'bitti');

  // ayrı oyun: arkadaş kopar, oda kuran onun parçalarını tutabilir
  const o2 = kur(614, 60, undefined, { paylasim: true });
  o2.sim.ilerle(1500);
  const d2 = o2.host.host.durum;
  const [m1] = tekler(d2, 1);
  assert.equal(tut(o2.host, m1), false);
  o2.sim.ilerle(600);
  o2.kanal[0].kapat();
  o2.sim.ilerle(1500);
  assert.equal(d2.oyuncular.M.bagli, false);
  assert.ok(tut(o2.host, m1), 'arkadaş kopunca parçası açılmadı');
  o2.sim.ilerle(600);
  assert.equal(d2.gruplar[m1].t, 'H');
});

test('paylaşılmış parçalar: oda kuranın sayfası yenilenince ya da yarım kalana dönünce sahiplik kalır', () => {
  const o = kur(615, 60, undefined, { paylasim: true });
  o.sim.ilerle(1500);
  const kayitli = kopya(o.kayit.d);
  assert.ok(kayitli.yapboz.sahip);
  // aynı durumla yeni host (yenileme): yeni gelen misafir (yeni kimlik) arkadaşın tarafında olur
  const h2 = new HostOda({ oyuncuId: 'H', saat: o.sim.saat, zamanla: (ms, f) => o.sim.zamanla(ms, f), durum: kayitli });
  const d = h2.host.durum;
  assert.deepEqual(d.yapboz.sahip, o.host.host.durum.yapboz.sahip);
  h2.host.oyuncuGeldi('M2');
  const m = Object.keys(d.gruplar).map(Number).find((k) => d.yapboz.sahip[d.gruplar[k].p[0]] === 1 && d.gruplar[k].p.length === 1);
  const h = Object.keys(d.gruplar).map(Number).find((k) => d.yapboz.sahip[d.gruplar[k].p[0]] === 0 && d.gruplar[k].p.length === 1);
  assert.equal(sahipKilidi(d, 'H', m), true);
  assert.equal(sahipKilidi(d, 'M2', m), false);
  assert.equal(sahipKilidi(d, 'M2', h), true);
});
