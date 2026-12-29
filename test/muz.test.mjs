// Muz kabuğu: oyuncu masaya bir kabuk koyar (bir yapbozda bir kez). Arkadaşı elinde parçayla üstünden hızlıca
// geçerse parça elinden kaçar, elin gittiği yöne kayar; kabuk gider. Yavaş geçen, boş el ve koyanın kendi eli kaymaz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni, tutGrup, serbestGruplar } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { sahteGrupMu } from '../js/cekirdek/durum.js';

const MZ = AYARLAR.muz;

function olayKaydi(hm) {
  const liste = [];
  const ilk = hm.olay.bind(hm);
  hm.olay = (ol) => {
    liste.push(ol);
    return ilk(ol);
  };
  return liste;
}

// eli (x0,y0)'dan (x1,y1)'e sure ms'de götür
function gotur(o, oda, x0, y0, x1, y1, sure) {
  const n = Math.max(2, Math.ceil(sure / 40));
  for (let i = 0; i <= n; i++) {
    oda.oturum.elHareket(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
    o.sim.ilerle(sure / n);
  }
}

test('muz kabuğu: elinde parçayla hızlı geçen arkadaşın parçası kayar; yavaş geçen, boş el ve koyan kaymaz', () => {
  const o = kur(7171, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  const d = hm.durum;
  const s = d.yapboz.s;
  const kayit = olayKaydi(hm);
  const Mi = o.misafir.oturum.oyuncuId;
  const m = d.yapboz.masa;
  // kabuk masanın boş bir köşesine yakın
  const kx = m.x + 2 * s;
  const ky = m.y + 2 * s;
  o.host.oturum.istekGonder({ tur: 'muz', x: kx, y: ky });
  o.sim.ilerle(200);
  assert.equal(Object.keys(d.muzlar).length, 1, 'konmadı');
  o.host.oturum.istekGonder({ tur: 'muz', x: kx + 3 * s, y: ky });
  o.sim.ilerle(200);
  assert.equal(Object.keys(d.muzlar).length, 1, 'ikinci kez kondu');
  ozetlerAyni(o, 'konunca');
  const G = serbestGruplar(d).find((k) => d.gruplar[k].p.length === 1 && !sahteGrupMu(d, d.gruplar[k]));
  // boş el hızlı geçer: kaymaz
  gotur(o, o.misafir, kx - 3 * s, ky, kx + 3 * s, ky, 400);
  assert.equal(Object.keys(d.muzlar).length, 1, 'boş el kaydı');
  // koyanın kendi eli parçayla geçer: kaymaz
  assert.ok(tutGrup(o.host, G));
  o.sim.ilerle(400);
  const e = o.host.oturum.el;
  gotur(o, o.host, e.x, e.y, kx - 1.5 * s, ky + 5 * s, 600);
  gotur(o, o.host, kx - 1.5 * s, ky + 5 * s, kx - 3 * s, ky, 600);
  gotur(o, o.host, kx - 3 * s, ky, kx + 3 * s, ky, 400);
  assert.equal(Object.keys(d.muzlar).length, 1, 'koyan kaydı');
  o.host.oturum.birak();
  o.sim.ilerle(800);
  // misafir parçayla yavaş geçer: kaymaz
  assert.ok(tutGrup(o.misafir, G));
  o.sim.ilerle(400);
  const em = o.misafir.oturum.el;
  // kabuğun uzağından dolaşarak başlangıca
  gotur(o, o.misafir, em.x, em.y, kx - 1.5 * s, ky + 5 * s, 800);
  gotur(o, o.misafir, kx - 1.5 * s, ky + 5 * s, kx - 3 * s, ky + 0.2 * s, 800);
  gotur(o, o.misafir, kx - 3 * s, ky + 0.2 * s, kx - 1.5 * s, ky + 0.2 * s, 6000);
  assert.equal(Object.keys(d.muzlar).length, 1, 'yavaş geçen kaydı');
  // hızlı geçer: kayar
  const once = { x: d.gruplar[G].x, y: d.gruplar[G].y };
  gotur(o, o.misafir, kx - 1.5 * s, ky + 0.2 * s, kx + 3 * s, ky + 0.2 * s, 300);
  o.sim.ilerle(400);
  const kay = kayit.find((x) => x.tip === 'muz' && x.h === 'kaydi');
  assert.ok(kay, 'kaymadı');
  assert.equal(kay.o, Mi);
  assert.equal(Object.keys(d.muzlar).length, 0, 'kabuk gitmedi');
  assert.equal(d.gruplar[G].t, null, 'parça elde kaldı');
  assert.equal(o.misafir.oturum.tutma, null, 'misafirin ekranında elde kaldı');
  assert.ok(kay.x > kay.x0 + s, 'elin gittiği yöne kaymadı');
  assert.ok(d.gruplar[G].x !== once.x);
  o.sim.ilerle(1000);
  ozetlerAyni(o, 'kayınca');
});
