// Yapıştırıcı: bir oyuncu bir parçaya gizlice sürer; arkadaşı o parçayı tutunca eline yapışır, bırakamaz;
// süren parçayı ikinci el olarak tutunca kurtulur; kimse kurtarmazsa bir süre sonra kendiliğinden kurtulur.
// Her oyuncunun bir yapbozda bir hakkı var. Süren kendi tutarsa yapışmaz. İki ekranda aynı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni, tutGrup, serbestGruplar } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { sahteGrupMu } from '../js/cekirdek/durum.js';

const YP = AYARLAR.yapis;

function olayKaydi(hm) {
  const liste = [];
  const ilk = hm.olay.bind(hm);
  hm.olay = (ol) => {
    liste.push(ol);
    return ilk(ol);
  };
  return liste;
}

function tekler(d) {
  return serbestGruplar(d).filter((k) => d.gruplar[k].p.length === 1 && !sahteGrupMu(d, d.gruplar[k]));
}

test('yapıştırıcı: arkadaşın eline yapışır, bırakamaz; süren tutunca kurtulur; hak bir kez', () => {
  const o = kur(6161, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  const d = hm.durum;
  const kayit = olayKaydi(hm);
  const H = o.host.oturum.oyuncuId;
  const Mi = o.misafir.oturum.oyuncuId;
  const [G, G2] = tekler(d);
  o.host.oturum.istekGonder({ tur: 'yapis', g: G });
  o.sim.ilerle(200);
  assert.equal(d.gruplar[G].yz, H, 'sürülmedi');
  // ikinci hak yok
  o.host.oturum.istekGonder({ tur: 'yapis', g: G2 });
  o.sim.ilerle(200);
  assert.equal(d.gruplar[G2].yz, undefined, 'ikinci kez sürüldü');
  ozetlerAyni(o, 'sürdükten sonra');
  // misafir tutar: yapışır
  assert.ok(tutGrup(o.misafir, G));
  o.sim.ilerle(600);
  assert.equal(d.gruplar[G].t, Mi);
  assert.equal(d.gruplar[G].yp, Mi, 'yapışmadı');
  assert.ok(kayit.some((x) => x.tip === 'yapis' && x.h === 'yapisti' && x.o === Mi && x.a === H));
  // bırakamaz: iki ekranda da elinde kalır
  assert.equal(o.misafir.oturum.birak(), null);
  assert.ok(o.misafir.oturum.tutma, 'misafirin ekranında bırakıldı');
  o.sim.ilerle(500);
  assert.equal(d.gruplar[G].t, Mi, 'host bıraktı');
  ozetlerAyni(o, 'yapışınca');
  // süren (arkadaşı) parçayı tutar: kurtulur, sonra misafir bırakabilir
  assert.ok(tutGrup(o.host, G), 'ikinci el tutamadı');
  o.sim.ilerle(600);
  assert.ok(kayit.some((x) => x.tip === 'yapis' && x.h === 'kurtuldu' && x.o === Mi && x.k === H), 'kurtulmadı');
  assert.equal(d.gruplar[G].yp, undefined);
  assert.ok(o.misafir.oturum.birak(), 'kurtulduktan sonra bırakamadı');
  o.sim.ilerle(400);
  o.host.oturum.birak();
  o.sim.ilerle(800);
  assert.equal(d.gruplar[G].t, null);
  ozetlerAyni(o, 'kurtulunca');
});

test('yapıştırıcı: süren kendi tutarsa yapışmaz, yapıştırıcı yerinde kalır; kimse kurtarmazsa kendiliğinden kurtulur', () => {
  const o = kur(6162, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  const d = hm.durum;
  const kayit = olayKaydi(hm);
  const Mi = o.misafir.oturum.oyuncuId;
  const [G] = tekler(d);
  // bu sefer misafir sürer
  o.misafir.oturum.istekGonder({ tur: 'yapis', g: G });
  o.sim.ilerle(300);
  assert.equal(d.gruplar[G].yz, Mi);
  // misafir kendisi tutar: yapışmaz
  assert.ok(tutGrup(o.misafir, G));
  o.sim.ilerle(600);
  assert.equal(d.gruplar[G].yp, undefined);
  assert.ok(o.misafir.oturum.birak());
  o.sim.ilerle(800);
  assert.equal(d.gruplar[G].t, null);
  assert.equal(d.gruplar[G].yz, Mi, 'yapıştırıcı gitti');
  // host tutar: yapışır; kimse kurtarmaz
  const H = o.host.oturum.oyuncuId;
  assert.ok(tutGrup(o.host, G));
  o.sim.ilerle(600);
  assert.equal(d.gruplar[G].yp, H);
  assert.equal(o.host.oturum.birak(), null);
  o.sim.ilerle(YP.enCok + 500);
  assert.ok(kayit.some((x) => x.tip === 'yapis' && x.h === 'kurtuldu' && x.o === H && x.k === null), 'kendiliğinden kurtulmadı');
  assert.ok(o.host.oturum.birak(), 'kurtulunca bırakamadı');
  o.sim.ilerle(800);
  assert.equal(d.gruplar[G].t, null);
  ozetlerAyni(o, 'sonunda');
});
