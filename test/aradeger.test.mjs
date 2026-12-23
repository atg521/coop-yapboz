// Karşı elin ara kare testi: 30 Hz örnek, 150 ms ± 50 ms gecikme, 60 fps çizim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Aradeger, SaatFarki } from '../js/ag/aradeger.js';
import { rastgeleUret } from '../js/cekirdek/rastgele.js';

const EL = 150; // el boyu, masa birimi
function gercekYol(t) {
  // hızlı, kıvrımlı bir el hareketi (en çok ~2500 birim/sn)
  const s = t / 1000;
  return {
    x: 800 + 520 * Math.sin(s * 2.1) + 180 * Math.sin(s * 5.3 + 1),
    y: 500 + 380 * Math.sin(s * 1.7 + 0.5) + 140 * Math.cos(s * 4.1),
  };
}

function calistir({ gecikme, dalga, kayip = 0, tohum = 1 }) {
  const rnd = rastgeleUret(tohum);
  const a = new Aradeger();
  const gelecek = [];
  let sonVaris = 0;
  for (let t = 0; t < 12000; t += 33) {
    if (rnd() < kayip) continue; // gönderilmeyen örnek (sekme arka planda vb.)
    const p = gercekYol(t);
    const varis = Math.max(sonVaris, t + gecikme + (rnd() * 2 - 1) * dalga);
    sonVaris = varis;
    gelecek.push({ t, varis, x: p.x, y: p.y });
  }
  let i = 0;
  let enBuyukHata = 0;
  let enCokTahmin = 0;
  let enBuyukSicrama = 0;
  let onceki = null;
  let toplamHata = 0;
  let kare = 0;
  for (let simdi = 0; simdi < 12000; simdi += 1000 / 60) {
    while (i < gelecek.length && gelecek[i].varis <= simdi) {
      const g = gelecek[i++];
      a.ekle(g.t, g.x, g.y, null, g.varis);
    }
    const k = a.konum(simdi);
    if (!k || simdi < 1500) {
      onceki = k;
      continue;
    }
    const dogru = gercekYol(a.sonCizim.rt);
    const hata = Math.hypot(k.x - dogru.x, k.y - dogru.y);
    enBuyukHata = Math.max(enBuyukHata, hata);
    toplamHata += hata;
    kare++;
    enCokTahmin = Math.max(enCokTahmin, k.tahmin);
    if (onceki) enBuyukSicrama = Math.max(enBuyukSicrama, Math.hypot(k.x - onceki.x, k.y - onceki.y));
    onceki = k;
  }
  return { enBuyukHata, ortHata: toplamHata / kare, enCokTahmin, enBuyukSicrama, D: a.D };
}

test('150 ms ± 50 ms: sapma el boyunun %25inden az, ışınlanma yok', () => {
  const r = calistir({ gecikme: 150, dalga: 50 });
  console.log(`  en büyük hata ${r.enBuyukHata.toFixed(1)}, ortalama ${r.ortHata.toFixed(2)}, en çok tahmin ${r.enCokTahmin.toFixed(0)} ms, en büyük kare sıçraması ${r.enBuyukSicrama.toFixed(1)}, gecikme ${r.D.toFixed(0)} ms`);
  assert.ok(r.enBuyukHata < EL * 0.25, `hata ${r.enBuyukHata}`);
  assert.ok(r.enCokTahmin <= 60);
  // 60 fps'de bir karede en çok ~2500/60 = 42 birim yol alınır; 2 katı pay
  assert.ok(r.enBuyukSicrama < 90, `sıçrama ${r.enBuyukSicrama}`);
});

test('düşük gecikme (30 ms ± 10) ve %10 kayıp örnekte de düzgün', () => {
  const r1 = calistir({ gecikme: 30, dalga: 10, tohum: 2 });
  const r2 = calistir({ gecikme: 150, dalga: 50, kayip: 0.1, tohum: 3 });
  console.log(`  düşük: hata ${r1.enBuyukHata.toFixed(1)}, gecikme ${r1.D.toFixed(0)} ms | kayıplı: hata ${r2.enBuyukHata.toFixed(1)}, tahmin ${r2.enCokTahmin.toFixed(0)}`);
  assert.ok(r1.enBuyukHata < EL * 0.25);
  assert.ok(r1.D < 120, 'düşük gecikmede gereksiz bekleme olmamalı');
  assert.ok(r2.enBuyukHata < EL * 0.25);
  assert.ok(r2.enCokTahmin <= 60);
  assert.ok(r2.enBuyukSicrama < 90);
});

test('saat farkı tahmini', () => {
  const sf = new SaatFarki();
  const rnd = rastgeleUret(9);
  const gercekFark = 123456;
  for (let i = 0; i < 12; i++) {
    const t0 = i * 1000;
    const git = 60 + rnd() * 40;
    const don = 60 + rnd() * 40;
    const h = t0 + git + gercekFark;
    sf.ekle(t0, t0 + git + don, h);
  }
  assert.ok(Math.abs(sf.fark - gercekFark) < 25, `fark ${sf.fark - gercekFark}`);
});
