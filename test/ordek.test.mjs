// Lastik ördek: host ara ara masaya düşürür, boş bir yere; basınca iki ekranda öter; bir süre sonra gider.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { rastgeleUret } from '../js/cekirdek/rastgele.js';
import LISTE from '../assets/ses/sesler.js';

const OR = AYARLAR.ordek;

function olayKaydi(hm) {
  const liste = [];
  const ilk = hm.olay.bind(hm);
  hm.olay = (ol) => {
    liste.push(ol);
    return ilk(ol);
  };
  return liste;
}

test('lastik ördek: kendiliğinden düşer, basınca öter (art arda çok değil), gider, sonra yine gelir', () => {
  const o = kur(731, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(9);
  const d = hm.durum;
  const yb = d.yapboz;
  const m = yb.masa;
  const kayit = olayKaydi(hm);
  o.sim.ilerle(OR.ilk[1] + 1000);
  const dus = kayit.find((x) => x.tip === 'ordek' && x.h === 'dus');
  assert.ok(dus, 'ördek düşmedi');
  assert.ok(dus.x > m.x && dus.y > m.y && dus.x < m.x + m.w && dus.y < m.y + m.h, 'masanın dışına düştü');
  assert.deepEqual(o.misafir.durum.ordek, d.ordek);
  // boş yere düşer: en yakın gevşek parçanın ortası yarım parçadan uzak
  let yakin = Infinity;
  for (const g of Object.values(d.gruplar)) if (!g.o) for (const c of hm.parcaOrtalari(g, g.x, g.y)) yakin = Math.min(yakin, Math.hypot(c.x - dus.x, c.y - dus.y));
  assert.ok(yakin > 0.5 * yb.s, `parçanın üstüne düştü: ${yakin}`);
  assert.ok(!(dus.x > 0 && dus.y > 0 && dus.x < yb.gen && dus.y < yb.yuk), 'tahtanın üstüne düştü');
  // misafir basar: öter; hemen ikinci basış sayılmaz; biraz sonra yine öter
  const n0 = kayit.length;
  o.misafir.oturum.istekGonder({ tur: 'ordek', h: 'sik' });
  o.sim.ilerle(80);
  o.misafir.oturum.istekGonder({ tur: 'ordek', h: 'sik' });
  o.sim.ilerle(OR.sikAra + 250);
  o.host.oturum.istekGonder({ tur: 'ordek', h: 'sik' });
  o.sim.ilerle(200);
  const sik = kayit.slice(n0).filter((x) => x.tip === 'ordek' && x.h === 'sik');
  assert.deepEqual(sik.map((x) => x.o), [o.misafir.oturum.oyuncuId, o.host.oturum.oyuncuId]);
  // ömrü dolunca gider, sonra yeniden gelir
  o.sim.ilerle(OR.omur[1] + 500);
  assert.equal(d.ordek, null);
  assert.equal(o.misafir.durum.ordek, null);
  assert.ok(kayit.some((x) => x.tip === 'ordek' && x.h === 'git'));
  o.sim.ilerle(OR.ara[1] + 1000);
  assert.equal(kayit.filter((x) => x.tip === 'ordek' && x.h === 'dus').length, 2, 'yeniden gelmedi');
});

test('lastik ördek sesi: gerçek kayıt, varsayılanı en yumuşağı, Sessiz de seçilebilir', () => {
  assert.equal(LISTE.vak[0].ad, 'Yumuşak');
  assert.ok(LISTE.vak[0].dosyalar.length > 0);
  assert.ok(LISTE.vak.some((k) => k.ad === 'Sessiz'));
  for (const k of LISTE.vak) for (const f of k.dosyalar) assert.match(f, /^bart-ordek-\d\.mp3$/);
});
