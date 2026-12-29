// Kendiliğinden gelenler (hayvanlar, ördek, balon, top, sürprizler): masada aynı anda en çok biri olur; biri gidince
// yenisi bir süre bekler. Deneme düğmeleri (zorla) bu sınırı aşabilir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { rastgeleUret } from '../js/cekirdek/rastgele.js';

const KG = AYARLAR.kendiliginden;

function kipirdat(o, i) {
  const m = o.host.durum.yapboz.masa;
  o.host.oturum.elHareket(m.x + 40 + (i % 7) * 30, m.y + 40);
  o.misafir.oturum.elHareket(m.x + m.w - 60 - (i % 5) * 30, m.y + m.h - 60);
}

test('biri masadayken öbürleri gelmez; gidince boşluk dolmadan gelmez, dolunca gelir', () => {
  const o = kur(4141, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(9);
  const d = hm.durum;
  for (let i = 0; i < 6; i++) {
    kipirdat(o, i);
    o.sim.ilerle(300);
  }
  hm.ordekGetir(true);
  o.sim.ilerle(300);
  assert.ok(d.ordek);
  hm.sinekGetir();
  hm.balonGetir();
  hm.topGetir();
  o.sim.ilerle(300);
  assert.equal(d.sinek, null, 'hayvan geldi');
  assert.equal(d.balon, null, 'balon geldi');
  assert.equal(d.top, null, 'top geldi');
  // ördek gider
  hm.ordekGit();
  o.sim.ilerle(1500);
  assert.equal(d.ordek, null);
  hm.topGetir();
  o.sim.ilerle(300);
  assert.equal(d.top, null, 'boşluk dolmadan geldi');
  for (let i = 0; i * 300 < KG.bosluk; i++) {
    kipirdat(o, i);
    o.sim.ilerle(300);
  }
  hm.topGetir();
  o.sim.ilerle(300);
  assert.ok(d.top, 'boşluk dolunca gelmedi');
});

test('uzun oyunda kendiliğinden gelenler hiç üst üste binmez', () => {
  const o = kur(4242, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(17);
  const gelen = new Set();
  let enCok = 0;
  const ilk = hm.olay.bind(hm);
  hm.olay = (ol) => {
    if (['sinek', 'ordek', 'balon', 'top', 'surpriz'].includes(ol.tip)) gelen.add(ol.tip);
    return ilk(ol);
  };
  // 40 dakika, eller kıpırdar ama hiçbir şeye dokunmaz
  for (let i = 0; i < 40 * 60 * 2; i++) {
    kipirdat(o, i);
    o.sim.ilerle(500);
    enCok = Math.max(enCok, hm.kendiSayisi());
  }
  assert.equal(enCok, 1, `aynı anda ${enCok}`);
  assert.ok(gelen.size >= 3, `pek az şey geldi: ${[...gelen]}`);
});
