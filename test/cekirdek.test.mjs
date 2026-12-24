import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AYARLAR } from '../js/ayarlar.js';
import { kesimOlustur, parcaDuzeni, komsular } from '../js/cekirdek/kesim.js';
import { bosDurum, olayUygula, birakmaSonucu, yapbozKur, durumOzeti, hepsiOturdu } from '../js/cekirdek/durum.js';
import { HostMantik } from '../js/cekirdek/host.js';

test('parça düzeni tam sayı ve kareye yakın', () => {
  const gorseller = [
    [2048, 1152], // yatay 16:9
    [1152, 2048], // dikey
    [2048, 2048], // kare
    [2048, 1536], // 4:3
    [2048, 600], // çok yatay panorama
  ];
  for (const [w, h] of gorseller) {
    for (const adet of [12, 24, 60, 100]) {
      const { sutun, satir, parcaOrani } = parcaDuzeni(w, h, adet);
      assert.ok(Math.abs(sutun * satir - adet) <= adet * 0.1, `${w}x${h} ${adet}: ${sutun}x${satir}`);
      if (w / h < 3 && h / w < 3) {
        assert.ok(parcaOrani > 0.6 && parcaOrani < 1.67, `${w}x${h} ${adet}: oran ${parcaOrani}`);
      }
    }
  }
});

test('kesim aynı tohumla birebir aynı, farklı tohumla farklı', () => {
  const a = kesimOlustur({ tohum: 12345, sutun: 6, satir: 4, gen: 2048, yuk: 1365 });
  const b = kesimOlustur({ tohum: 12345, sutun: 6, satir: 4, gen: 2048, yuk: 1365 });
  const c = kesimOlustur({ tohum: 12346, sutun: 6, satir: 4, gen: 2048, yuk: 1365 });
  assert.equal(JSON.stringify(a.parcalar), JSON.stringify(b.parcalar));
  assert.notEqual(JSON.stringify(a.parcalar), JSON.stringify(c.parcalar));
});

function kenarNoktalari(yol, bas, bit) {
  // yol komutlarının uç noktaları
  const n = [];
  for (const k of yol) {
    if (k[0] === 'M' || k[0] === 'L') n.push([k[1], k[2]]);
    if (k[0] === 'C') n.push([k[5], k[6]], [k[1], k[2]], [k[3], k[4]]);
  }
  return n;
}

test('komşu parçaların ortak kenarı tam eşleşir', () => {
  for (const [sutun, satir] of [[4, 3], [10, 10], [12, 5]]) {
    const k = kesimOlustur({ tohum: 777, sutun, satir, gen: 1800, yuk: 1200 });
    // Her parçanın sağ kenarı, sağ komşunun sol kenarının tersi olmalı
    const ciftler = new Map();
    for (const p of k.parcalar) {
      // yol: M, üst(1 ya da 4), sağ(1 ya da 4), alt, sol, Z
      const parcalar = [];
      let i = 1;
      for (let kenar = 0; kenar < 4; kenar++) {
        if (p.yol[i][0] === 'L') {
          parcalar.push([p.yol[i]]);
          i += 1;
        } else {
          parcalar.push(p.yol.slice(i, i + 4));
          i += 4;
        }
      }
      assert.equal(p.yol[i][0], 'Z');
      ciftler.set(p.id, parcalar);
    }
    let kontrol = 0;
    for (const p of k.parcalar) {
      const [ust, sag, alt, sol] = ciftler.get(p.id);
      if (p.sutun < sutun - 1) {
        const komsuSol = ciftler.get(p.id + 1)[3];
        // komşunun sol kenarı aşağıdan yukarı; tersine çevrilince bizim sağ kenarımız olmalı
        const bizimNoktalar = sag.map((c) => [c[5], c[6]]);
        const onunNoktalar = komsuSol.map((c) => [c[5], c[6]]);
        // onun uç noktaları ters sırada + başlangıç = bizimkiler
        const onunTers = [...onunNoktalar].reverse().slice(1);
        assert.deepEqual(bizimNoktalar.slice(0, -1), onunTers);
        // kontrol noktaları: bizim c1 = onun c2 (ters sırada)
        for (let j = 0; j < 4; j++) {
          const biz = sag[j];
          const on = komsuSol[3 - j];
          assert.deepEqual([biz[1], biz[2], biz[3], biz[4]], [on[3], on[4], on[1], on[2]]);
        }
        kontrol++;
      }
      if (p.satir < satir - 1) {
        const komsuUst = ciftler.get(p.id + sutun)[0];
        for (let j = 0; j < 4; j++) {
          const biz = alt[j];
          const on = komsuUst[3 - j];
          assert.deepEqual([biz[1], biz[2], biz[3], biz[4]], [on[3], on[4], on[1], on[2]]);
        }
        kontrol++;
      }
      void ust;
      void sol;
    }
    assert.equal(kontrol, (sutun - 1) * satir + sutun * (satir - 1));
  }
});

function hostKur(adet = 12) {
  const olaylar = [];
  const ret = [];
  const d = bosDurum();
  const h = new HostMantik({ durum: d, hostId: 'A', saat: () => 0, yayinla: (o) => olaylar.push(o), ozel: (oid, m) => ret.push([oid, m]) });
  h.oyuncuGeldi('A');
  h.oyuncuGeldi('B');
  const dz = parcaDuzeni(1600, 1200, adet);
  h.yeniYapboz({ tohum: 42, sutun: dz.sutun, satir: dz.satir, gen: 1600, yuk: 1200, gorselHash: null, adet: dz.adet });
  return { h, d, olaylar, ret };
}

test('dağılım: hiçbir parça tahtanın üstünde başlamaz, hepsi masada', () => {
  for (const adet of [12, 24, 60, 100]) {
    const { d } = hostKur(adet);
    const yb = d.yapboz;
    assert.equal(yb.adet, yb.sutun * yb.satir);
    for (let id = 0; id < yb.adet; id++) {
      const g = d.gruplar[d.parcaGrup[id]];
      const c = id % yb.sutun;
      const r = (id - c) / yb.sutun;
      const x = c * yb.pw + g.x;
      const y = r * yb.ph + g.y;
      const tahtada = x + yb.pw > 0 && x < yb.gen && y + yb.ph > 0 && y < yb.yuk;
      assert.ok(!tahtada, `parça ${id} tahtada başladı`);
      assert.ok(x >= yb.masa.x - 1 && x + yb.pw <= yb.masa.x + yb.masa.w + 1, 'masa dışında');
      assert.ok(y >= yb.masa.y - 1 && y + yb.ph <= yb.masa.y + yb.masa.h + 1, 'masa dışında');
    }
  }
});

test('tutma kilidi: tutulan parçayı başkası alamaz (ikinci el kapalıyken reddedilir, açıkken ikinci el olur)', () => {
  const { h, d, ret } = hostKur();
  h.istek('A', { tur: 'tut', g: 3, no: 1, ox: 0, oy: 0 });
  assert.equal(d.gruplar[3].t, 'A');
  AYARLAR.eller.ikiElTutma = false;
  h.istek('B', { tur: 'tut', g: 3, no: 1, ox: 0, oy: 0 });
  AYARLAR.eller.ikiElTutma = true;
  assert.equal(d.gruplar[3].t, 'A');
  assert.equal(d.gruplar[3].t2, null);
  assert.deepEqual(ret[0], ['B', { t: 'ret', no: 1, g: 3 }]);
  // ikinci el: A tutmaya devam eder, B yanına tutunur; üçüncü bir kişi tutunamaz
  h.istek('B', { tur: 'tut', g: 3, no: 2, ox: 5, oy: 5 });
  assert.equal(d.gruplar[3].t, 'A');
  assert.equal(d.gruplar[3].t2, 'B');
  h.istek('B', { tur: 'birak', g: 3, x: 0, y: 0 });
  assert.equal(d.gruplar[3].t, 'A');
  assert.equal(d.gruplar[3].t2, null);
  // aynı anda ikinci parça tutulamaz
  h.istek('A', { tur: 'tut', g: 4, no: 2, ox: 0, oy: 0 });
  assert.equal(d.gruplar[4].t, null);
  // tutmayan bırakamaz
  h.istek('B', { tur: 'birak', g: 3, x: 0, y: 0 });
  assert.equal(d.gruplar[3].t, 'A');
});

test('birleşme ve yerine oturma, oturan parçaya dokunulmaz', () => {
  const { h, d } = hostKur();
  const yb = d.yapboz;
  // 0 ve 1 numaralı parçaları masada yan yana getir
  h.istek('A', { tur: 'tut', g: 0, no: 1, ox: 0, oy: 0 });
  h.istek('A', { tur: 'birak', g: 0, x: -500, y: -400 });
  h.istek('A', { tur: 'tut', g: 1, no: 2, ox: 0, oy: 0 });
  h.istek('A', { tur: 'birak', g: 1, x: -500 + 0.1 * yb.s, y: -400 - 0.1 * yb.s });
  assert.equal(d.parcaGrup[1], 0, 'birleşmeli');
  assert.deepEqual(d.gruplar[0].p, [0, 1]);
  assert.equal(d.gruplar[1], undefined);
  // birleşmiş grubu yerine yakın bırak
  h.istek('B', { tur: 'tut', g: 0, no: 1, ox: 0, oy: 0 });
  h.istek('B', { tur: 'birak', g: 0, x: 0.15 * yb.s, y: -0.15 * yb.s });
  assert.equal(d.gruplar[0].o, true);
  assert.equal(d.gruplar[0].x, 0);
  // oturmuş grup tutulamaz
  h.istek('A', { tur: 'tut', g: 0, no: 3, ox: 0, oy: 0 });
  assert.equal(d.gruplar[0].t, null);
  // uzak bırakılan birleşmez
  h.istek('A', { tur: 'tut', g: 5, no: 4, ox: 0, oy: 0 });
  h.istek('A', { tur: 'birak', g: 5, x: 3 * yb.s, y: 3 * yb.s });
  assert.equal(d.gruplar[5].o, false);
  assert.deepEqual(d.gruplar[5].p, [5]);
});

test('bütün parçalar yerine konunca bitti (son parça iki elle)', () => {
  const { h, d } = hostKur(24);
  for (let id = 0; id < d.yapboz.adet; id++) {
    const gid = d.parcaGrup[id];
    if (d.gruplar[gid].o) continue;
    h.istek('A', { tur: 'tut', g: gid, no: id, ox: 0, oy: 0 });
    h.istek('A', { tur: 'birak', g: gid, x: 1, y: -1 });
  }
  // son parça tek elle oturmadı
  const kalan = Object.keys(d.gruplar).map(Number).filter((g) => !d.gruplar[g].o);
  assert.equal(kalan.length, 1);
  assert.equal(d.asama, 'oyun');
  // iki elle: A ve B tutar, ikisi de doğru yerde; biri bırakınca oturur
  const g = kalan[0];
  h.istek('A', { tur: 'tut', g, no: 900, ox: 0, oy: 0 });
  h.istek('B', { tur: 'tut', g, no: 901, ox: 0, oy: 0 });
  assert.equal(d.gruplar[g].t2, 'B');
  h.elGuncelle('A', 1, -1, 0, 100);
  h.elGuncelle('B', 2, 0, 0, 100);
  h.istek('B', { tur: 'birak', g, x: 2, y: 0 });
  assert.ok(hepsiOturdu(d));
  assert.equal(d.asama, 'bitti');
  assert.equal(Object.keys(d.gruplar).length, 1, 'oturanlar tek grup olmalı');
});

test('olayları yeniden oynatmak aynı özeti verir', () => {
  const { h, d, olaylar } = hostKur(60);
  let no = 0;
  for (let i = 0; i < 300; i++) {
    const gids = Object.keys(d.gruplar).map(Number).filter((g) => !d.gruplar[g].o);
    if (!gids.length) break;
    const g = gids[(i * 7919) % gids.length];
    h.istek('A', { tur: 'tut', g, no: ++no, ox: 0, oy: 0 });
    const yakin = i % 3 === 0;
    h.istek('A', { tur: 'birak', g, x: yakin ? 2 : -300 + (i % 13) * 40, y: yakin ? -3 : -300 + (i % 11) * 30 });
  }
  const tekrar = bosDurum();
  for (const o of olaylar) olayUygula(tekrar, o);
  assert.equal(durumOzeti(tekrar), durumOzeti(d));
  void komsular;
  void birakmaSonucu;
  void yapbozKur;
});
