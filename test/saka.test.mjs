// Şaka testleri: sahte ağ, 150 ms ± 50 ms. Sonuç iki ekranda aynı olmalı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni, tutGrup, serbestGruplar } from './yardimci/kurulum.mjs';
import { durumOzeti } from '../js/cekirdek/durum.js';
import { AYARLAR } from '../js/ayarlar.js';

// Tuşlu şakalar oyunda şimdilik kapalı (ayarlar.js saka.tuslarAcik). Kodları duruyor; burada açıp sınıyoruz.
AYARLAR.saka.tuslarAcik = true;
// Eski şakaların testi: 2. aşamanın el mekanikleri (ikinci el, çarpma, iki elle son parça) bu dosyada kapalı.
AYARLAR.eller.ikiElTutma = false;
AYARLAR.eller.carpmaHizi = Infinity;
AYARLAR.eller.sonParcaIkiEl = false;

// Bir odadaki olayları kaydet
function olayKaydi(oda) {
  const l = [];
  oda.dinle((o) => l.push(o));
  return l;
}

// çekişmede her tarafın tıklama sayısını yolla (gerçekte arayüz sayar)
function cekismeyeKatil(oda, sayi) {
  oda.dinle((o) => {
    if (o.tip === 'cekisme' && (o.sahip === oda.oyuncuId || o.kapan === oda.oyuncuId)) {
      oda.oturum.istekGonder({ tur: 'cekismeSayi', g: o.g, sayi: typeof sayi === 'function' ? sayi() : sayi });
    }
  });
}

test('kapma: çok tıklayan alır, eşitlikte tutan kalır, iki ekranda aynı (200 çekişme)', () => {
  const o = kur(21, 24);
  o.sim.ilerle(2000);
  let hSayi = 0;
  let mSayi = 0;
  cekismeyeKatil(o.host, () => hSayi);
  cekismeyeKatil(o.misafir, () => mSayi);
  let kazandi = 0;
  let kaybetti = 0;
  let esit = 0;
  for (let i = 0; i < 200; i++) {
    // her turda tutan ve kapan değişir
    const sahip = i % 2 ? o.host : o.misafir;
    const kapan = i % 2 ? o.misafir : o.host;
    const g = serbestGruplar(sahip.durum)[i % 5];
    tutGrup(sahip, g);
    o.sim.ilerle(800);
    assert.equal(o.host.host.durum.gruplar[g].t, sahip.oyuncuId);
    // kapan elini parçanın üstüne götürür ve tıklar
    kapan.oturum.elHareket(sahip.oturum.el.x + 10, sahip.oturum.el.y);
    const a = Math.floor(o.sim.rnd() * 12);
    const b = Math.floor(o.sim.rnd() * 12);
    if (kapan === o.host) {
      hSayi = a;
      mSayi = b;
    } else {
      mSayi = a;
      hSayi = b;
    }
    kapan.oturum.istekGonder({ tur: 'kap', g });
    o.sim.ilerle(3500);
    const tutan = o.host.host.durum.gruplar[g].t;
    assert.equal(o.misafir.durum.gruplar[g].t, tutan, 'iki ekranda aynı tutan');
    const beklenen = a > b ? kapan.oyuncuId : sahip.oyuncuId;
    assert.equal(tutan, beklenen, `tur ${i}: ${a} > ${b} ise kapan alır`);
    if (a > b) kazandi++;
    else if (a === b) esit++;
    else kaybetti++;
    const sonTutan = tutan === 'H' ? o.host : o.misafir;
    const digeri = tutan === 'H' ? o.misafir : o.host;
    assert.ok(sonTutan.oturum.tutma && sonTutan.oturum.tutma.g === g, 'tutanın elinde');
    assert.ok(!digeri.oturum.tutma || digeri.oturum.tutma.g !== g, 'diğerinin elinde değil');
    sonTutan.oturum.elHareket(sonTutan.oturum.el.x + 300, sonTutan.oturum.el.y);
    sonTutan.oturum.birak();
    // bekleme ve koruma bitsin
    o.sim.ilerle(10000);
    ozetlerAyni(o, `çekişme ${i}`);
  }
  console.log(`  kapan aldı ${kazandi}, kaptıramadı ${kaybetti}, eşit ${esit}`);
  assert.ok(kazandi > 30 && kaybetti > 30 && esit > 3);
});

test('kapma: bekleme süresi ve kapma sonrası koruma', () => {
  const o = kur(22, 24);
  o.sim.ilerle(2000);
  cekismeyeKatil(o.host, 0);
  cekismeyeKatil(o.misafir, 5);
  const g = serbestGruplar(o.host.durum)[0];
  tutGrup(o.host, g);
  o.sim.ilerle(800);
  o.misafir.oturum.istekGonder({ tur: 'kap', g });
  o.sim.ilerle(3500);
  assert.equal(o.host.host.durum.gruplar[g].t, 'M', 'misafir kaptı');
  // host hemen geri kapmak ister: misafir korumalı
  o.host.oturum.istekGonder({ tur: 'kap', g });
  o.sim.ilerle(3500);
  assert.equal(o.host.host.durum.gruplar[g].t, 'M', 'korumalıyken kapılamaz');
  // misafir bırakır, host tutar, misafir hemen tekrar kapmak ister: bekleme süresi
  o.misafir.oturum.birak();
  o.sim.ilerle(600);
  tutGrup(o.host, g);
  o.sim.ilerle(800);
  o.misafir.oturum.istekGonder({ tur: 'kap', g });
  o.sim.ilerle(3500);
  assert.equal(o.host.host.durum.gruplar[g].t, 'H', 'bekleme süresi dolmadan kapılamaz');
  ozetlerAyni(o);
});

test('ele vurma: tutarsa parça düşer ve kayar, kaçarsa ıskalar, sonuç iki ekranda aynı', () => {
  const o = kur(23, 24);
  o.sim.ilerle(2000);
  const kayitM = olayKaydi(o.misafir);
  const g = serbestGruplar(o.misafir.durum)[2];
  tutGrup(o.misafir, g);
  o.sim.ilerle(800);
  const once = { ...o.host.host.durum.gruplar[g] };
  // host elini misafirin eline götürür ve vurur
  o.host.oturum.elHareket(o.misafir.oturum.el.x + 20, o.misafir.oturum.el.y + 10);
  o.sim.ilerle(300);
  o.host.oturum.istekGonder({ tur: 'vur' });
  o.sim.ilerle(2000);
  const sonra = o.host.host.durum.gruplar[g];
  assert.equal(sonra.t, null, 'parça düştü');
  const kayma = Math.hypot(sonra.x - once.x, sonra.y - once.y);
  assert.ok(kayma > 0.3 * o.host.durum.yapboz.s, `parça kaydı: ${kayma}`);
  assert.equal(o.misafir.oturum.tutma, null, 'misafirin eli boş');
  const vurus = kayitM.find((e) => e.tip === 'vurus');
  assert.deepEqual(vurus.vurulan, ['M']);
  assert.ok(kayitM.some((e) => e.tip === 'vurusBasla'), 'misafir hazırlığı gördü');
  ozetlerAyni(o);

  // ikinci vuruş: korumalı ve bekleme süresinde, olmaz
  tutGrup(o.misafir, g);
  o.sim.ilerle(800);
  o.host.oturum.istekGonder({ tur: 'vur' });
  o.sim.ilerle(2000);
  assert.equal(o.host.host.durum.gruplar[g].t, 'M', 'bekleme süresinde vuramaz');

  // kaçma: vuruş hazırlığını görünce el uzaklaşır
  o.misafir.oturum.birak();
  o.sim.ilerle(9000);
  tutGrup(o.misafir, g);
  o.sim.ilerle(800);
  o.host.oturum.elHareket(o.misafir.oturum.el.x, o.misafir.oturum.el.y);
  o.sim.ilerle(300);
  o.misafir.dinle((e) => {
    if (e.tip === 'vurusBasla') o.misafir.oturum.elHareket(o.misafir.oturum.el.x + 600, o.misafir.oturum.el.y);
  });
  o.host.oturum.istekGonder({ tur: 'vur' });
  o.sim.ilerle(2000);
  assert.equal(o.host.host.durum.gruplar[g].t, 'M', 'kaçınca ıskalar');
  const son = kayitM.filter((e) => e.tip === 'vurus').pop();
  assert.deepEqual(son.vurulan, []);
  ozetlerAyni(o);
});

test('ters çevirme: ters parça birleşmez ve oturmaz, çift tıkla düzelir', () => {
  const o = kur(24, 12);
  o.sim.ilerle(2000);
  const g = serbestGruplar(o.host.durum).find((k) => o.host.durum.gruplar[k].p.length === 1);
  o.host.oturum.istekGonder({ tur: 'cevirSaka', g });
  o.sim.ilerle(1000);
  assert.equal(o.misafir.durum.gruplar[g].r, true);
  // misafir doğru yerine koyar: oturmaz
  tutGrup(o.misafir, g);
  o.sim.ilerle(600);
  const t = o.misafir.oturum.tutma;
  o.misafir.oturum.elHareket(t.ox, t.oy);
  o.misafir.oturum.birak();
  o.sim.ilerle(1000);
  assert.equal(o.host.host.durum.gruplar[g].o, false, 'ters parça oturmaz');
  // düzelt ve tekrar koy
  o.misafir.oturum.istekGonder({ tur: 'cevir', g });
  o.sim.ilerle(800);
  assert.equal(o.host.host.durum.gruplar[g].r, false);
  tutGrup(o.misafir, g);
  o.sim.ilerle(600);
  const t2 = o.misafir.oturum.tutma;
  o.misafir.oturum.elHareket(t2.ox, t2.oy);
  o.misafir.oturum.birak();
  o.sim.ilerle(1000);
  assert.equal(o.host.host.durum.gruplar[g].o, true, 'düzeltilince oturur');
  ozetlerAyni(o);
});

test('oturmuş parçaya hiçbir şaka dokunamaz; şakalar kapalıyken hiçbiri çalışmaz', () => {
  const o = kur(25, 12);
  o.sim.ilerle(2000);
  const g = serbestGruplar(o.host.durum)[0];
  tutGrup(o.host, g);
  const t = o.host.oturum.tutma;
  o.host.oturum.elHareket(t.ox, t.oy);
  o.host.oturum.birak();
  o.sim.ilerle(600);
  assert.equal(o.host.host.durum.gruplar[g].o, true);
  const once = durumOzeti(o.host.host.durum);
  for (const tur of ['cevirSaka', 'fiske', 'kap']) {
    o.misafir.oturum.elHareket(t.ox, t.oy);
    o.sim.ilerle(300);
    o.misafir.oturum.istekGonder({ tur, g });
    o.sim.ilerle(1500);
  }
  assert.equal(durumOzeti(o.host.host.durum), once, 'oturmuş parça değişmedi');

  // kapalı
  o.host.oturum.istekGonder({ tur: 'ayar', sakaSeviye: 'kapali' });
  o.sim.ilerle(1000);
  assert.equal(o.misafir.durum.sakaSeviye, 'kapali');
  const kayit = olayKaydi(o.host);
  const s2 = serbestGruplar(o.host.durum);
  tutGrup(o.host, s2[0]);
  o.sim.ilerle(600);
  o.misafir.oturum.elHareket(o.host.oturum.el.x, o.host.oturum.el.y);
  o.sim.ilerle(400);
  for (const ist of [{ tur: 'kap', g: s2[0] }, { tur: 'vur' }, { tur: 'cevirSaka', g: s2[1] }, { tur: 'fiske', g: s2[2] }, { tur: 'gidikla', hedef: 'H' }]) {
    o.misafir.oturum.istekGonder(ist);
    o.sim.ilerle(1500);
  }
  const sakaOlaylari = kayit.filter((e) => ['cekisme', 'vurusBasla', 'vurus', 'kaydir', 'gidik'].includes(e.tip) || (e.tip === 'ters' && e.saka));
  assert.deepEqual(sakaOlaylari, [], 'kapalıyken şaka olayı yok');
  ozetlerAyni(o);
});

test('fiske, gıdıklama ve beşlik iki ekranda aynı', () => {
  const o = kur(26, 24);
  o.sim.ilerle(2000);
  const kH = olayKaydi(o.host);
  const kM = olayKaydi(o.misafir);
  const g = serbestGruplar(o.host.durum)[3];
  tutGrup(o.misafir, g); // eli parçanın üstüne koymak için tut-bırak
  o.misafir.oturum.birak();
  o.sim.ilerle(800);
  const once = { ...o.host.host.durum.gruplar[g] };
  o.misafir.oturum.istekGonder({ tur: 'fiske', g });
  o.sim.ilerle(1500);
  const sonra = o.host.host.durum.gruplar[g];
  assert.ok(Math.hypot(sonra.x - once.x, sonra.y - once.y) > 0.3 * o.host.durum.yapboz.s, 'fiske parçayı kaydırdı');
  // gıdıklama: eller yakın
  o.host.oturum.elHareket(o.misafir.oturum.el.x + 10, o.misafir.oturum.el.y);
  o.sim.ilerle(400);
  o.host.oturum.istekGonder({ tur: 'gidikla', hedef: 'M' });
  o.sim.ilerle(1000);
  assert.ok(kM.some((e) => e.tip === 'gidik' && e.hedef === 'M'));
  // beşlik: ikisi de basar
  o.misafir.oturum.istekGonder({ tur: 'beslik' });
  o.sim.ilerle(300);
  o.host.oturum.istekGonder({ tur: 'beslik' });
  o.sim.ilerle(1000);
  assert.ok(kH.some((e) => e.tip === 'beslik') && kM.some((e) => e.tip === 'beslik'));
  ozetlerAyni(o);
});

test('şakalar dahil 500 karışık hamle sonrası iki taraf birebir aynı', () => {
  const o = kur(27, 60);
  o.sim.ilerle(2000);
  o.host.oturum.istekGonder({ tur: 'ayar', sakaSeviye: 'cok' });
  cekismeyeKatil(o.host, () => Math.floor(o.sim.rnd() * 10));
  cekismeyeKatil(o.misafir, () => Math.floor(o.sim.rnd() * 10));
  const sayac = {};
  for (let i = 0; i < 500; i++) {
    const oda = o.sim.rnd() < 0.5 ? o.host : o.misafir;
    const diger = oda === o.host ? o.misafir : o.host;
    const ot = oda.oturum;
    const d = oda.durum;
    const z = o.sim.rnd();
    let tur;
    if (d.asama !== 'oyun') {
      tur = 'bekle';
    } else if (!ot.tutma && z < 0.35) {
      const s = serbestGruplar(d);
      if (s.length) tutGrup(oda, s[Math.floor(o.sim.rnd() * s.length)]);
      tur = 'tut';
    } else if (ot.tutma && z < 0.6) {
      ot.elHareket(ot.el.x + (o.sim.rnd() - 0.5) * 400, ot.el.y + (o.sim.rnd() - 0.5) * 400);
      tur = 'tasi';
    } else if (ot.tutma && z < 0.75) {
      if (o.sim.rnd() < 0.3) ot.elHareket(ot.tutma.ox, ot.tutma.oy);
      ot.birak();
      tur = 'birak';
    } else {
      const s = serbestGruplar(d);
      const secenek = ['vur', 'kap', 'cevirSaka', 'cevir', 'fiske', 'gidikla', 'beslik'][Math.floor(o.sim.rnd() * 7)];
      tur = secenek;
      if (secenek === 'vur') {
        ot.elHareket(diger.oturum.el.x, diger.oturum.el.y);
        ot.istekGonder({ tur: 'vur' });
      } else if (secenek === 'kap' && diger.oturum.tutma) {
        ot.elHareket(diger.oturum.el.x, diger.oturum.el.y);
        ot.istekGonder({ tur: 'kap', g: diger.oturum.tutma.g });
      } else if (secenek === 'cevir') {
        const ters = Object.keys(d.gruplar).map(Number).find((k) => d.gruplar[k].r);
        if (ters !== undefined) ot.istekGonder({ tur: 'cevir', g: ters });
      } else if (s.length && (secenek === 'cevirSaka' || secenek === 'fiske')) {
        ot.istekGonder({ tur: secenek, g: s[Math.floor(o.sim.rnd() * s.length)] });
      } else if (secenek === 'gidikla') {
        ot.istekGonder({ tur: 'gidikla', hedef: diger.oyuncuId });
      } else if (secenek === 'beslik') {
        ot.istekGonder({ tur: 'beslik' });
      }
    }
    sayac[tur] = (sayac[tur] || 0) + 1;
    o.sim.ilerle(30 + o.sim.rnd() * 250);
  }
  o.host.oturum.birak();
  o.misafir.oturum.birak();
  o.sim.ilerle(6000);
  const ozet = ozetlerAyni(o, '500 karışık');
  assert.ok(Object.values(o.host.host.durum.gruplar).every((g) => g.t === null), 'tutulu parça kalmamalı');
  console.log(`  ${JSON.stringify(sayac)} özet ${ozet}`);
});
