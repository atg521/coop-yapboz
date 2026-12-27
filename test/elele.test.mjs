// El ele, avuç açma (yeni): biri avucunu açar (poz 'avuc'), öteki boş el avucun üstüne gelince tutuşurlar.
// Açan bırakınca, eller uzaklaşınca ya da biri parça tutunca ayrılırlar. Sahte ağ, sanal saat; iki ekranda aynı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { grupOrtasi, dondur } from '../js/cekirdek/durum.js';

const EE = AYARLAR.elele;

function hazirla(tohum) {
  const o = kur(tohum, 60);
  o.sim.ilerle(1500);
  const L = o.host.host.durum.yapboz.s * 0.8;
  for (const oda of [o.host, o.misafir]) {
    oda.elEk.b = L;
    oda.oturum.elBoyu = L;
  }
  const kayit = [];
  const ilk = o.host.host.olay.bind(o.host.host);
  o.host.host.olay = (ol) => {
    kayit.push(ol);
    return ilk(ol);
  };
  return { o, L, kayit };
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

test('avuç açma kapalıyken (normal oyun) avuca gelen el tutuşmaz', () => {
  EE.avuc = false;
  const { o, L, kayit } = hazirla(41);
  const yb = o.host.host.durum.yapboz;
  const yer = { x: yb.gen + 2 * yb.s, y: yb.yuk / 2 };
  o.host.oturum.elHareket(yer.x, yer.y);
  o.misafir.oturum.elHareket(yer.x + 3 * L, yer.y);
  o.sim.ilerle(400);
  o.host.elEk.p = 'avuc';
  eliGotur(o, o.misafir, yer.x + 0.1 * L, yer.y, 3 * L);
  o.sim.ilerle(EE.avucSure + 600);
  assert.ok(!kayit.some((x) => x.tip === 'elele'));
});

test('avuç açma: açık avuca gelen boş el tutuşur, açan bırakınca ayrılır; ters yönde de olur', () => {
  EE.avuc = true;
  try {
    const { o, L, kayit } = hazirla(42);
    const d = o.host.host.durum;
    const yb = d.yapboz;
    const yer = { x: yb.gen + 2 * yb.s, y: yb.yuk / 2 };
    o.host.oturum.elHareket(yer.x, yer.y);
    o.misafir.oturum.elHareket(yer.x + 3 * L, yer.y);
    o.sim.ilerle(400);
    // avuç açık değilken üstüne gelmek tutuşturmaz
    eliGotur(o, o.misafir, yer.x + 0.1 * L, yer.y, 3 * L);
    o.sim.ilerle(EE.avucSure + 600);
    assert.ok(!kayit.some((x) => x.tip === 'elele'), 'avuç kapalıyken tutuştu');
    eliGotur(o, o.misafir, yer.x + 3 * L, yer.y, 6 * L);
    o.sim.ilerle(300);
    // host avucunu açar, misafir gelir
    o.host.elEk.p = 'avuc';
    o.sim.ilerle(300);
    const bas = kayit.length;
    eliGotur(o, o.misafir, yer.x + 0.2 * L, yer.y, 3 * L);
    o.sim.ilerle(EE.avucSure + 600);
    const e = kayit.find((x) => x.tip === 'elele');
    assert.ok(e, 'tutuşmadı');
    assert.equal(e.acan, 'H');
    assert.ok(!kayit.slice(bas).some((x) => x.tip === 'beslik' || x.tip === 'durtme'), 'avuca gelince dürtme oldu');
    assert.deepEqual(o.misafir.durum.elele, ['H', 'M']);
    assert.equal(o.misafir.durum.eleleAcan, 'H');
    // birlikte gezerler
    o.host.elEk.p = 'tutusAcan';
    o.misafir.elEk.p = 'tutusGelen';
    for (let i = 0; i < 20; i++) {
      o.host.oturum.elHareket(yer.x - i * 0.06 * L, yer.y);
      o.misafir.oturum.elHareket(yer.x + 0.2 * L - i * 0.06 * L, yer.y);
      o.sim.ilerle(33);
    }
    assert.ok(!kayit.some((x) => x.tip === 'eleleBitti'), 'birlikte gezerken ayrıldı');
    // açan bırakır
    o.host.elEk.p = 'acik';
    o.sim.ilerle(300);
    const b = kayit.find((x) => x.tip === 'eleleBitti');
    assert.ok(b && b.neden === 'birakti', 'bırakınca ayrılmadı');
    o.sim.ilerle(300);
    assert.equal(o.misafir.durum.elele, null);
    assert.equal(o.misafir.durum.eleleAcan, null);
    // ters yön: misafir avucunu açar, host gelir; uzağa çekince ayrılır
    o.misafir.elEk.p = 'acik';
    eliGotur(o, o.host, yer.x - 3 * L, yer.y, 6 * L);
    o.sim.ilerle(EE.avucBekleme + 200);
    o.misafir.elEk.p = 'avuc';
    o.sim.ilerle(300);
    const m = o.misafir.oturum.el;
    eliGotur(o, o.host, m.x - 0.2 * L, m.y, 3 * L);
    o.sim.ilerle(EE.avucSure + 600);
    const e2 = kayit.filter((x) => x.tip === 'elele').pop();
    assert.ok(e2 && e2.acan === 'M', 'ters yönde tutuşmadı');
    eliGotur(o, o.host, m.x - (EE.avucKopma + 1) * L, m.y, 20 * L);
    o.sim.ilerle(300);
    assert.equal(kayit.filter((x) => x.tip === 'eleleBitti').pop().neden, 'ayrildi');
  } finally {
    EE.avuc = false;
  }
});

test('avuç açma: tutuşmuşken biri parça tutunca ayrılır', () => {
  EE.avuc = true;
  try {
    const { o, L, kayit } = hazirla(43);
    const d = o.host.host.durum;
    const yb = d.yapboz;
    // gevşek tek parçanın üstünde tutuşurlar
    const gid = Object.keys(d.gruplar).find((k) => d.gruplar[k].p.length === 1 && !d.gruplar[k].o);
    const g = d.gruplar[gid];
    const [cx, cy] = grupOrtasi(yb, g);
    const [rx, ry] = dondur(g.a || 0, cx, cy);
    const p = { x: rx + g.x, y: ry + g.y };
    o.host.oturum.elHareket(p.x, p.y);
    o.misafir.oturum.elHareket(p.x + 3 * L, p.y);
    o.sim.ilerle(400);
    o.host.elEk.p = 'avuc';
    o.sim.ilerle(300);
    eliGotur(o, o.misafir, p.x + 0.2 * L, p.y, 3 * L);
    o.sim.ilerle(EE.avucSure + 600);
    assert.ok(kayit.some((x) => x.tip === 'elele'), 'tutuşmadı');
    o.host.elEk.p = 'acik';
    assert.ok(o.host.oturum.tut(Number(gid), p.x, p.y));
    o.sim.ilerle(400);
    assert.ok(kayit.some((x) => x.tip === 'eleleBitti'), 'parça tutunca ayrılmadı');
  } finally {
    EE.avuc = false;
  }
});
