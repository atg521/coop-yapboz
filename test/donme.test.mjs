// Parça döndürme: kurallar ve iki ekranda aynı sonuç (sahte ağ, 150 ms ± 50 ms gecikme).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni, tutGrup, serbestGruplar } from './yardimci/kurulum.mjs';
import { dondur, grupOrtasi, yapbozKur, birakmaSonucu, olayUygula, bosDurum, noktadakiGrup } from '../js/cekirdek/durum.js';
import { parcaDuzeni } from '../js/cekirdek/kesim.js';

// doğru yerdeki noktanın dünyadaki yeri
function dunyada(yb, g, x, y) {
  const [rx, ry] = dondur(g.a || 0, x, y);
  return [rx + g.x, ry + g.y];
}

function tekDurum(donuk, tohum = 9, adet = 60) {
  const dz = parcaDuzeni(1600, 1200, adet);
  const k = yapbozKur({ tohum, sutun: dz.sutun, satir: dz.satir, gen: 1600, yuk: 1200, gorselHash: null, adet: dz.adet, donuk });
  const d = bosDurum();
  olayUygula(d, { tip: 'yapboz', sira: 1, yapboz: k.yapboz, gruplar: k.gruplar, parcaGrup: k.parcaGrup, yapbozNo: 1, asama: 'oyun' });
  return d;
}

test('dondur: dört çeyrek tur başa döner, saat yönünde (ekranda y aşağı)', () => {
  assert.deepEqual(dondur(1, 10, 0), [-0, 10]);
  assert.deepEqual(dondur(1, 0, 10), [-10, 0]);
  let v = [7, -3];
  for (let i = 0; i < 4; i++) v = dondur(1, ...v);
  assert.deepEqual(v.map((x) => x + 0), [7, -3]);
  assert.deepEqual(dondur(3, 5, 2), dondur(-1, 5, 2));
});

test('dönük gelen parçalar: her açı var, kapalıyken hepsi düz, aynı tohum aynı açılar', () => {
  const d = tekDurum(true);
  const sayi = [0, 0, 0, 0];
  for (const g of Object.values(d.gruplar)) sayi[g.a]++;
  assert.ok(sayi.every((n) => n > 5), `açılar dengesiz: ${sayi}`);
  const d2 = tekDurum(true);
  assert.deepEqual(Object.values(d2.gruplar).map((g) => g.a), Object.values(d.gruplar).map((g) => g.a));
  assert.ok(Object.values(tekDurum(false).gruplar).every((g) => g.a === 0));
  // dağıtılan parçaların ortası masada
  const m = d.yapboz.masa;
  for (const g of Object.values(d.gruplar)) {
    const [cx, cy] = grupOrtasi(d.yapboz, g);
    const [x, y] = dunyada(d.yapboz, g, cx, cy);
    assert.ok(x >= m.x && x <= m.x + m.w && y >= m.y && y <= m.y + m.h, 'parça masanın dışında');
  }
});

test('dönük parça doğru açıya gelmeden oturmaz, açılar farklıysa birleşmez', () => {
  const d = tekDurum(true);
  const yb = d.yapboz;
  const gid = Object.keys(d.gruplar).map(Number).find((g) => d.gruplar[g].a !== 0);
  // tam doğru ötelemede bırak: açı yanlış, oturmaz
  let s = birakmaSonucu(d, gid, 0, 0);
  assert.equal(s.oturdu, false, 'yanlış açıyla oturdu');
  d.gruplar[gid].a = 0;
  s = birakmaSonucu(d, gid, 0, 0);
  assert.equal(s.oturdu, true, 'doğru açıyla oturmadı');

  // iki komşu: aynı açı ve aynı öteleme birleşir, farklı açı birleşmez
  const d2 = tekDurum(true, 11);
  const A = 0;
  const B = 1; // aynı satırda sağ komşu
  for (const a of [1, 2, 3]) {
    d2.gruplar[B].a = a;
    d2.gruplar[B].x = 300;
    d2.gruplar[B].y = 200;
    d2.gruplar[A].a = a;
    const s1 = birakmaSonucu(d2, A, 300 + 3, 200 - 2);
    assert.ok(s1.birlesen.includes(B), `açı ${a}: aynı açıda komşu birleşmedi`);
    d2.gruplar[A].a = (a + 1) % 4;
    const s2 = birakmaSonucu(d2, A, 300 + 3, 200 - 2);
    assert.ok(!s2.birlesen.includes(B), `açı ${a}: farklı açıda birleşti`);
  }
  assert.ok(yb.pw > 0);
});

test('isabet dönük grupta doğru parçayı bulur', () => {
  const d = tekDurum(true, 13);
  const yb = d.yapboz;
  for (const [gid, g] of Object.entries(d.gruplar)) {
    const pid = g.p[0];
    const c = pid % yb.sutun;
    const r = (pid - c) / yb.sutun;
    const [x, y] = dunyada(yb, g, c * yb.pw + yb.pw * 0.5, r * yb.ph + yb.ph * 0.5);
    // en üsttekini bulur; o noktada bu grup olmalı ya da üstünde başka bir grup
    const bulunan = noktadakiGrup(d, x, y, [Number(gid)]);
    assert.equal(bulunan, Number(gid));
  }
});

test('boştaki grup ortası etrafında döner, tutulan grup elin etrafında döner', () => {
  const o = kur(21, 24, undefined, { donuk: true });
  o.sim.ilerle(1000);
  const yb = o.host.durum.yapboz;
  // boştaki grup: misafir döndürür, ortası yerinde kalır
  const g = serbestGruplar(o.misafir.durum)[0];
  const gr = o.host.host.durum.gruplar[g];
  const [cx, cy] = grupOrtasi(yb, gr);
  const once = dunyada(yb, gr, cx, cy);
  const a0 = gr.a;
  assert.ok(o.misafir.oturum.dondur(g));
  o.sim.ilerle(600);
  const gr2 = o.host.host.durum.gruplar[g];
  assert.equal(gr2.a, (a0 + 1) % 4);
  const sonra = dunyada(yb, gr2, cx, cy);
  assert.ok(Math.hypot(sonra[0] - once[0], sonra[1] - once[1]) < 0.01, 'ortası kaydı');
  ozetlerAyni(o, 'boştaki döndürme');

  // tutulan grup: el yerinde, parça elin etrafında; dört kez döndürünce başa döner
  const h = serbestGruplar(o.misafir.durum)[1];
  assert.ok(tutGrup(o.misafir, h));
  o.sim.ilerle(600);
  const el = { ...o.misafir.oturum.el };
  const ilk = o.misafir.oturum.grupKonumu(h);
  for (let i = 0; i < 4; i++) {
    assert.ok(o.misafir.oturum.dondur(h));
    // beklemeden: kendi ekranımda hemen döner
    const k = o.misafir.oturum.grupKonumu(h);
    assert.equal(k.a, (ilk.a + i + 1) % 4);
    o.sim.ilerle(30);
  }
  o.sim.ilerle(800);
  const son = o.misafir.oturum.grupKonumu(h);
  assert.equal(son.a, ilk.a);
  assert.ok(Math.abs(son.x - ilk.x) < 0.01 && Math.abs(son.y - ilk.y) < 0.01, 'dört dönüşte başa dönmedi');
  assert.deepEqual(o.misafir.oturum.el, el);
  // başkasının tuttuğu grubu döndüremez
  o.host.oturum.dondur(h);
  o.sim.ilerle(600);
  assert.equal(o.host.host.durum.gruplar[h].a, ilk.a);
  o.misafir.oturum.birak();
  o.sim.ilerle(800);
  ozetlerAyni(o, 'tutarken döndürme');
});

function donenBot(oda, rnd, sayac) {
  return () => {
    const d = oda.durum;
    const ot = oda.oturum;
    const yb = d.yapboz;
    if (!ot.tutma) {
      const bos = serbestGruplar(d);
      if (!bos.length) return 'yok';
      const g = bos[Math.floor(rnd() * bos.length)];
      if (rnd() < 0.25) {
        if (ot.dondur(g)) sayac.bosDon++;
        return 'don';
      }
      const k = ot.grupKonumu(g);
      const pid = d.gruplar[g].p[0];
      const c = pid % yb.sutun;
      const r = (pid - c) / yb.sutun;
      const [x, y] = dondur(k.a, c * yb.pw + rnd() * yb.pw, r * yb.ph + rnd() * yb.ph);
      ot.elHareket(k.x + x, k.y + y);
      ot.tut(g, k.x + x, k.y + y);
      return 'tut';
    }
    const z = rnd();
    const gr = ot.tutmaGorunumu();
    if (z < 0.3) {
      // doğru açıya getirmeye çalış
      if (gr.a !== 0 || rnd() < 0.2) {
        if (ot.dondur(ot.tutma.g)) sayac.tutDon++;
      }
      return 'don';
    }
    if (z < 0.6) {
      ot.elHareket(ot.el.x + (rnd() - 0.5) * 300, ot.el.y + (rnd() - 0.5) * 300);
      return 'tasi';
    }
    if (z < 0.72) {
      // doğru yere yakın
      ot.elHareket(gr.ox + (rnd() - 0.5) * 0.3 * yb.s, gr.oy + (rnd() - 0.5) * 0.3 * yb.s);
    } else if (z < 0.92) {
      // aynı açıdaki bir komşunun yanına
      const g = d.gruplar[ot.tutma.g];
      const pid = g ? g.p[0] : 0;
      const kg = d.parcaGrup[pid + 1 < yb.adet ? pid + 1 : pid - 1];
      const komsu = d.gruplar[kg];
      if (komsu && komsu.a === gr.a) ot.elHareket(komsu.x + gr.ox + (rnd() - 0.5) * 0.3 * yb.s, komsu.y + gr.oy + (rnd() - 0.5) * 0.3 * yb.s);
    }
    ot.birak();
    return 'birak';
  };
}

test('500 rastgele hamle, döndürmeli, 150 ms ± 50 ms: iki taraf birebir aynı', () => {
  for (const [tohum, adet] of [[31, 24], [32, 60], [33, 150], [34, 12], [35, 24]]) {
    const o = kur(tohum, adet, undefined, { donuk: true });
    o.sim.ilerle(1500);
    const sayac = { tut: 0, tasi: 0, birak: 0, don: 0, bosDon: 0, tutDon: 0 };
    let birlesme = 0;
    let oturma = 0;
    const hostOlay = o.host.host.olay.bind(o.host.host);
    o.host.host.olay = (ol) => {
      if (ol.tip === 'birakildi') {
        if (ol.birlesen && ol.birlesen.length > 1) birlesme++;
        if (ol.oturdu) oturma++;
      }
      return hostOlay(ol);
    };
    const botH = donenBot(o.host, o.sim.rnd, sayac);
    const botM = donenBot(o.misafir, o.sim.rnd, sayac);
    let hamle = 0;
    let tur = 0;
    while (hamle < 500) {
      assert.ok(++tur < 6000, `ilerlemiyor ${JSON.stringify(sayac)}`);
      const sonuc = (o.sim.rnd() < 0.5 ? botH : botM)();
      if (sonuc === 'yok') {
        if (o.host.durum.asama === 'bitti') {
          const yb = o.host.durum.yapboz;
          o.host.host.yeniYapboz({ tohum: yb.tohum + 1, sutun: yb.sutun, satir: yb.satir, gen: yb.gen, yuk: yb.yuk, gorselHash: null, adet: yb.adet, donuk: true });
        }
        o.sim.ilerle(500);
        continue;
      }
      sayac[sonuc]++;
      hamle++;
      o.sim.ilerle(20 + o.sim.rnd() * 120);
    }
    for (const oda of [o.host, o.misafir]) oda.oturum.birak();
    o.sim.ilerle(3000);
    const ozet = ozetlerAyni(o, `tohum ${tohum}`);
    // iki tarafın çizdiği konum ve açı da aynı (bekleyen döndürme kalmadı)
    for (const gid of Object.keys(o.host.host.durum.gruplar).map(Number)) {
      const a = o.host.oturum.grupKonumu(gid);
      const b = o.misafir.oturum.grupKonumu(gid);
      assert.deepEqual([a.x, a.y, a.a], [b.x, b.y, b.a], `grup ${gid} iki ekranda farklı çiziliyor`);
    }
    const d = o.host.host.durum;
    const yanlis = Object.values(d.gruplar).filter((g) => g.o && g.a !== 0).length;
    assert.equal(yanlis, 0, 'dönük parça oturmuş');
    console.log(`  ${adet} parça: ${JSON.stringify(sayac)}, ${birlesme} birleşme, ${oturma} oturma, özet ${ozet}`);
    assert.ok(sayac.bosDon + sayac.tutDon > 50, 'yeterince döndürme olmadı');
    assert.ok(birlesme > 0, 'birleşme olmadı');
    assert.ok(oturma > 0, 'oturma olmadı');
  }
});
