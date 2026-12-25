// Deneme modu "Son parçaya getir": bir parça dışında hepsi yerine oturur (iki ekranda aynı); son parça
// gerçek kuralla oturur: iki kişi bağlıyken tek elle oturmaz, iki elle oturunca yapboz biter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni } from './yardimci/kurulum.mjs';
import { dondur } from '../js/cekirdek/durum.js';

function tut(oda, gid) {
  const d = oda.durum;
  const yb = d.yapboz;
  const g = d.gruplar[gid];
  const pid = g.p[0];
  const [px, py] = dondur(g.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
  oda.oturum.elHareket(px + g.x, py + g.y);
  return oda.oturum.tut(gid, px + g.x, py + g.y);
}

test('son parçaya getir: bir parça kalır, tek elle oturmaz, iki elle oturunca biter', () => {
  const o = kur(909, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  const d = o.host.durum;
  const kalan = hm.sonaGetir();
  assert.notEqual(kalan, null);
  o.sim.ilerle(800);
  const acik = Object.entries(d.gruplar).filter(([, g]) => !g.o).map(([k]) => Number(k));
  assert.deepEqual(acik, [kalan]);
  ozetlerAyni(o, 'getirdikten sonra');
  // biri parça tutarken çalışmaz
  assert.ok(tut(o.host, kalan));
  o.sim.ilerle(400);
  assert.equal(hm.sonaGetir(), null);
  // tek elle doğru yere: oturmaz, geri itilir
  const t = o.host.oturum.tutma;
  o.host.oturum.elHareket(t.ox, t.oy);
  o.sim.ilerle(300);
  o.host.oturum.birak();
  o.sim.ilerle(800);
  assert.equal(d.asama, 'oyun', 'son parça tek elle oturdu');
  // iki elle: biter
  assert.ok(tut(o.host, kalan));
  o.sim.ilerle(400);
  assert.ok(tut(o.misafir, kalan), 'ikinci el tutamadı');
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
});
