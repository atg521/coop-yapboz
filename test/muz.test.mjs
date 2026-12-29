// Muz kabuğu: oyuncu masaya bir kabuk koyar (bir yapbozda bir kez). Arkadaşı elinde parçayla üstünden hızlıca
// geçen herkesin (koyanın da) elindeki parça elin gittiği yöne kayar, boş el kısa bir an savrulur; kabuk gider.
// Koyan, kabuğu koyduğu yerde dururken kaymaz; yavaş geçen kaymaz.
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

test('muz kabuğu: üstünden geçen herkes kayar (koyan, boş el de); koyan koyduğu yerde durunca kaymaz; yavaş geçen kaymaz', () => {
  const o = kur(7171, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  const d = hm.durum;
  const s = d.yapboz.s;
  const kayit = olayKaydi(hm);
  const H = o.host.oturum.oyuncuId;
  const Mi = o.misafir.oturum.oyuncuId;
  const m = d.yapboz.masa;
  const kaymalar = () => kayit.filter((x) => x.tip === 'muz' && x.h === 'kaydi');
  // host kabuğu elinin olduğu yere koyar
  const kx = m.x + 2 * s;
  const ky = m.y + 2 * s;
  gotur(o, o.host, o.host.oturum.el.x, o.host.oturum.el.y, kx, ky, 600);
  o.host.oturum.istekGonder({ tur: 'muz', x: kx, y: ky });
  o.sim.ilerle(200);
  assert.equal(Object.keys(d.muzlar).length, 1, 'konmadı');
  o.host.oturum.istekGonder({ tur: 'muz', x: kx + 3 * s, y: ky });
  o.sim.ilerle(200);
  assert.equal(Object.keys(d.muzlar).length, 1, 'ikinci kez kondu');
  ozetlerAyni(o, 'konunca');
  // koyan kabuğun üstünde kıpırdar: kaymaz
  for (let i = 0; i < 10; i++) gotur(o, o.host, kx + (i % 2 ? 0.5 : -0.5) * s, ky, kx + (i % 2 ? -0.5 : 0.5) * s, ky, 200);
  assert.equal(kaymalar().length, 0, 'koyan koyduğu yerde kaydı');
  gotur(o, o.host, kx, ky, kx + 6 * s, ky + 6 * s, 800);
  // misafirin boş eli hızlı geçer: eli kayar, kabuk gider
  gotur(o, o.misafir, kx - 3 * s, ky - 0.2 * s, kx + 3 * s, ky - 0.2 * s, 500);
  o.sim.ilerle(400);
  let kay = kaymalar();
  assert.equal(kay.length, 1, 'boş el kaymadı');
  assert.equal(kay[0].o, Mi);
  assert.ok(kay[0].el && kay[0].dx > 0.9, 'el kayma yönü yanlış');
  assert.equal(Object.keys(d.muzlar).length, 0, 'kabuk gitmedi');
  assert.equal(Object.keys(o.misafir.durum.muzlar).length, 0);
  ozetlerAyni(o, 'boş el kayınca');
  // misafir kendi kabuğunu koyar
  const bx = m.x + m.w - 3 * s;
  const by = m.y + 3 * s;
  gotur(o, o.misafir, o.misafir.oturum.el.x, o.misafir.oturum.el.y, bx, by, 800);
  o.misafir.oturum.istekGonder({ tur: 'muz', x: bx, y: by });
  o.sim.ilerle(400);
  assert.equal(Object.keys(d.muzlar).length, 1);
  // host elinde parçayla yavaş geçer: kaymaz
  const G = serbestGruplar(d).find((k) => d.gruplar[k].p.length === 1 && !sahteGrupMu(d, d.gruplar[k]));
  assert.ok(tutGrup(o.host, G));
  o.sim.ilerle(400);
  let e = o.host.oturum.el;
  gotur(o, o.host, e.x, e.y, bx - 2 * s, by + 5 * s, 900);
  gotur(o, o.host, bx - 2 * s, by + 5 * s, bx - 3 * s, by, 900);
  gotur(o, o.host, bx - 3 * s, by, bx - 1.8 * s, by, 6000);
  assert.equal(kaymalar().length, 1, 'yavaş geçen kaydı');
  gotur(o, o.host, bx - 1.8 * s, by, bx - 3 * s, by + 5 * s, 900);
  o.host.oturum.birak();
  o.sim.ilerle(800);
  // misafir (koyan) parça tutar, uzaklaşır, sonra hızla kendi kabuğunun üstünden geçer: kayar
  assert.ok(tutGrup(o.misafir, G));
  o.sim.ilerle(400);
  e = o.misafir.oturum.el;
  gotur(o, o.misafir, e.x, e.y, bx - 2 * s, by + 5 * s, 900);
  gotur(o, o.misafir, bx - 2 * s, by + 5 * s, bx - 3 * s, by + 0.2 * s, 900);
  const once = { x: d.gruplar[G].x, y: d.gruplar[G].y };
  gotur(o, o.misafir, bx - 3 * s, by + 0.2 * s, bx + 1.5 * s, by + 0.2 * s, 450);
  o.sim.ilerle(400);
  kay = kaymalar();
  assert.equal(kay.length, 2, 'koyan kaymadı');
  assert.equal(kay[1].o, Mi);
  assert.equal(kay[1].g, G);
  assert.equal(Object.keys(d.muzlar).length, 0, 'kabuk gitmedi');
  assert.equal(d.gruplar[G].t, null, 'parça elde kaldı');
  assert.equal(o.misafir.oturum.tutma, null, 'misafirin ekranında elde kaldı');
  assert.ok(kay[1].x > kay[1].x0 + s, 'elin gittiği yöne kaymadı');
  assert.ok(d.gruplar[G].x !== once.x);
  assert.ok(H);
  o.sim.ilerle(1000);
  ozetlerAyni(o, 'kayınca');
});
