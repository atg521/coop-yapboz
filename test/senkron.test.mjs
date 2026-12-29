// Senkron testleri: sahte ağ, sanal saat, 150 ms ± 50 ms gecikme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AYARLAR } from '../js/ayarlar.js';
import { Simulasyon, kanalCifti } from './yardimci/sahte-ag.mjs';
import { HostOda, MisafirOda } from '../js/ag/oda.js';
import { durumOzeti, kopya } from '../js/cekirdek/durum.js';
import { parcaDuzeni } from '../js/cekirdek/kesim.js';

const AG = { gecikme: 150, dalga: 50 };

function kur(tohum, adet = 12, ag = AG) {
  const sim = new Simulasyon(tohum);
  const kayit = { d: null };
  const host = new HostOda({ oyuncuId: 'H', saat: sim.saat, zamanla: (ms, f) => sim.zamanla(ms, f), kaydet: (d) => (kayit.d = kopya(d)) });
  const misafir = new MisafirOda({ oyuncuId: 'M', saat: sim.saat });
  const ortam = { sim, host, misafir, kayit, ag, kanal: null };
  ortam.kanal = baglan(ortam);
  sim.ilerle(1000);
  const dz = parcaDuzeni(1600, 1200, adet);
  host.host.yeniYapboz({ tohum: tohum * 31 + 7, sutun: dz.sutun, satir: dz.satir, gen: 1600, yuk: 1200, gorselHash: null, adet: dz.adet });
  sim.ilerle(1000);
  // el gönderme ve ping döngüsü
  const tik = () => {
    ortam.host.elGonder();
    ortam.misafir.elGonder();
    sim.zamanla(33, tik);
  };
  sim.zamanla(33, tik);
  const ping = () => {
    ortam.misafir.pingAt();
    sim.zamanla(1000, ping);
  };
  sim.zamanla(1000, ping);
  return ortam;
}

function baglan(ortam) {
  const [a, b] = kanalCifti(ortam.sim, ortam.ag);
  ortam.host.kanalEkle(a);
  ortam.misafir.kanalBagla(b);
  return [a, b];
}

function tutarlilik(d) {
  const gorulen = new Set();
  for (const [k, g] of Object.entries(d.gruplar)) {
    for (const p of g.p) {
      assert.ok(!gorulen.has(p), `parça ${p} iki grupta`);
      gorulen.add(p);
      assert.equal(d.parcaGrup[p], Number(k));
    }
  }
  assert.equal(gorulen.size, d.yapboz.adet);
}

function ozetlerAyni(ortam, mesaj = '') {
  // yolda olay varken (host az önce kendiliğinden bir şey yaptı, örneğin düşen balon patladı) karşılaştırmak yarışı
  // değil gecikmeyi ölçer: yetişmesini bekle (en çok 1 sn; yetişmezse karşılaştırma yine yapılır, fark varsa düşer)
  for (let i = 0; i < 20 && (ortam.host.durum.sira !== ortam.host.host.durum.sira || ortam.misafir.durum.sira !== ortam.host.host.durum.sira); i++) ortam.sim.ilerle(50);
  const a = durumOzeti(ortam.host.host.durum);
  const b = durumOzeti(ortam.host.durum);
  const c = durumOzeti(ortam.misafir.durum);
  assert.equal(a, b, `host kendi kopyası farklı ${mesaj}`);
  assert.equal(a, c, `misafir farklı ${mesaj}`);
  tutarlilik(ortam.host.host.durum);
  tutarlilik(ortam.misafir.durum);
  return a;
}

function birBot(ortam, oda, rnd) {
  const d = () => oda.durum;
  return () => {
    const ot = oda.oturum;
    const yb = d().yapboz;
    if (!ot.tutma) {
      const bos = Object.keys(d().gruplar)
        .map(Number)
        .filter((g) => d().gruplar[g].t === null && !d().gruplar[g].o);
      if (!bos.length) return 'yok';
      const g = bos[Math.floor(rnd() * bos.length)];
      const gr = d().gruplar[g];
      const pid = gr.p[0];
      const c = pid % yb.sutun;
      const r = (pid - c) / yb.sutun;
      const hx = gr.x + c * yb.pw + rnd() * yb.pw;
      const hy = gr.y + r * yb.ph + rnd() * yb.ph;
      ot.elHareket(hx, hy);
      ot.tut(g, hx, hy);
      return 'tut';
    }
    const z = rnd();
    if (z < 0.55) {
      ot.elHareket(ot.el.x + (rnd() - 0.5) * 300, ot.el.y + (rnd() - 0.5) * 300);
      return 'tasi';
    }
    // bırak: bazen doğru yere yakın, bazen bir komşunun yanına, bazen rastgele
    const t = ot.tutma;
    if (z < 0.62) {
      ot.elHareket(t.ox + (rnd() - 0.5) * 0.3 * yb.s, t.oy + (rnd() - 0.5) * 0.3 * yb.s);
    } else if (z < 0.9) {
      const g = d().gruplar[t.g];
      const pid = g ? g.p[0] : 0;
      const komsu = d().gruplar[d().parcaGrup[pid + 1 < yb.adet ? pid + 1 : pid - 1]];
      if (komsu) ot.elHareket(komsu.x + t.ox + (rnd() - 0.5) * 0.3 * yb.s, komsu.y + t.oy + (rnd() - 0.5) * 0.3 * yb.s);
    }
    ot.birak();
    return 'birak';
  };
}

test('bağlanma: misafir katılır, iki taraf aynı durum', () => {
  const o = kur(1);
  o.sim.ilerle(2000);
  ozetlerAyni(o);
  assert.equal(o.misafir.durum.oyuncular.M.yer, 1);
  assert.equal(o.misafir.durum.oyuncular.H.yer, 0);
  assert.equal(o.misafir.durum.asama, 'oyun');
  assert.ok(o.misafir.rtt() > 200 && o.misafir.rtt() < 420, `rtt ${o.misafir.rtt()}`);
});

for (const ikiEl of [false, true]) {
test(`aynı parçayı aynı anda tutma: ${ikiEl ? 'önce basan tutar, öbürü ikinci el' : 'ikinci el kapalıyken tek kazanan'}, iki ekranda aynı (200 tekrar)`, () => {
  AYARLAR.eller.ikiElTutma = ikiEl;
  // bu test tutma yarışını sınar: eller parçadan parçaya ışınlandığı için çarpma burada kapalı
  const carpmaHizi = AYARLAR.eller.carpmaHizi;
  AYARLAR.eller.carpmaHizi = Infinity;
  const o = kur(2);
  o.sim.ilerle(2000);
  const kazananlar = { H: 0, M: 0 };
  for (let i = 0; i < 200; i++) {
    const bos = Object.keys(o.host.durum.gruplar)
      .map(Number)
      .filter((g) => o.host.durum.gruplar[g].t === null && !o.host.durum.gruplar[g].o);
    const g = bos[i % bos.length];
    const gr = o.host.durum.gruplar[g];
    // misafirin isteği bazen önce yola çıkar
    const fark = (o.sim.rnd() - 0.5) * 300;
    const hTut = () => {
      o.host.oturum.elHareket(gr.x + 10, gr.y + 10);
      o.host.oturum.tut(g, gr.x + 10, gr.y + 10);
    };
    const mTut = () => {
      const mg = o.misafir.durum.gruplar[g];
      o.misafir.oturum.elHareket(mg.x + 10, mg.y + 10);
      o.misafir.oturum.tut(g, mg.x + 10, mg.y + 10);
    };
    if (fark > 0) {
      mTut();
      o.sim.zamanla(fark, hTut);
    } else {
      hTut();
      o.sim.zamanla(-fark, mTut);
    }
    o.sim.ilerle(1200);
    const tutan = o.host.host.durum.gruplar[g].t;
    assert.ok(tutan === 'H' || tutan === 'M', 'biri tutmalı');
    assert.equal(o.misafir.durum.gruplar[g].t, tutan, 'iki ekranda aynı tutan');
    const kazanan = tutan === 'H' ? o.host.oturum : o.misafir.oturum;
    const kaybeden = tutan === 'H' ? o.misafir.oturum : o.host.oturum;
    assert.ok(kazanan.tutma && kazanan.tutma.onayli, 'kazananın eli parçayı tutuyor');
    const ikinci = o.host.host.durum.gruplar[g].t2;
    assert.equal(o.misafir.durum.gruplar[g].t2, ikinci, 'iki ekranda aynı ikinci el');
    if (ikiEl) {
      assert.equal(ikinci, tutan === 'H' ? 'M' : 'H', 'öbürü ikinci el olmalı');
      assert.ok(kaybeden.tutma && kaybeden.tutma.onayli, 'ikinci elin eli de tutuyor');
      kazanan.birak();
      o.sim.ilerle(600);
      assert.equal(o.host.host.durum.gruplar[g].t, ikinci, 'bırakınca grup ikinci elde kalmalı');
      kaybeden.elHareket(kaybeden.el.x + 400, kaybeden.el.y);
      kaybeden.birak();
    } else {
      assert.equal(ikinci, null);
      assert.equal(kaybeden.tutma, null, 'kaybedenin eli boş');
      kazanan.elHareket(kazanan.el.x + 400, kazanan.el.y);
      kazanan.birak();
    }
    kazananlar[tutan]++;
    o.sim.ilerle(1200);
    ozetlerAyni(o, `tekrar ${i}`);
  }
  assert.ok(kazananlar.H > 20 && kazananlar.M > 20, `iki taraf da kazanabilmeli: ${JSON.stringify(kazananlar)}`);
  AYARLAR.eller.ikiElTutma = true;
  AYARLAR.eller.carpmaHizi = carpmaHizi;
});
}

test('500 rastgele hamle, 150 ms ± 50 ms: iki taraf birebir aynı', () => {
  const turlar = [[3, 12], [4, 60], [5, 100]];
  // ek stres: farklı tohumlarla, yarışları sık tetikleyen küçük yapbozlar
  for (let t = 100; t < 112; t++) turlar.push([t, t % 2 ? 12 : 24]);
  for (const [tohum, adet] of turlar) {
    const o = kur(tohum, adet);
    o.sim.ilerle(2000);
    const botH = birBot(o, o.host, o.sim.rnd);
    const botM = birBot(o, o.misafir, o.sim.rnd);
    let hamle = 0;
    let tur = 0;
    const sayac = { tut: 0, tasi: 0, birak: 0 };
    // birleşmeleri tüm koşu boyunca say (son yapboz yeni başlamış olabilir)
    let birlesme = 0;
    const hostOlay = o.host.host.olay.bind(o.host.host);
    o.host.host.olay = (ol) => {
      if (ol.tip === 'birakildi' && ol.birlesen && ol.birlesen.length > 1) birlesme++;
      return hostOlay(ol);
    };
    while (hamle < 500) {
      if (++tur > 5000) {
        const tutulan = Object.entries(o.host.host.durum.gruplar).filter(([, g]) => g.t !== null || !g.o).map(([k, g]) => `${k}:t=${g.t},o=${g.o}`);
        assert.fail(`ilerlemiyor: ${JSON.stringify(sayac)} aşama ${o.host.durum.asama} gruplar ${tutulan.join(' ')} Htutma=${JSON.stringify(o.host.oturum.tutma)} Mtutma=${JSON.stringify(o.misafir.oturum.tutma)} bekleyen=${JSON.stringify([...o.host.host.bekleyenTut])}`);
      }
      const sonuc = (o.sim.rnd() < 0.5 ? botH : botM)();
      if (sonuc === 'yok') {
        // hepsi bitti: aynı odada yeni yapboz
        if (o.host.durum.asama === 'bitti') {
          const yb = o.host.durum.yapboz;
          o.host.host.yeniYapboz({ tohum: yb.tohum + 1, sutun: yb.sutun, satir: yb.satir, gen: yb.gen, yuk: yb.yuk, gorselHash: null, adet: yb.adet });
          sayac.yeni = (sayac.yeni || 0) + 1;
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
    const d = o.host.host.durum;
    assert.ok(Object.values(d.gruplar).every((g) => g.t === null), 'bırakılmış hiçbir parça tutulu kalmamalı');
    const oturan = Object.values(d.gruplar).filter((g) => g.o).reduce((t, g) => t + g.p.length, 0);
    const grup = Object.keys(d.gruplar).length;
    console.log(`  ${adet} parça: ${hamle} hamle ${JSON.stringify(sayac)}, ${birlesme} birleşme, ${grup} grup, ${oturan} parça oturdu, özet ${ozet}`);
    assert.ok(sayac.birak > 50);
    assert.ok(birlesme > 0, 'en az bir birleşme olmalı');
    if (!sayac.yeni) assert.ok(grup < d.yapboz.adet, 'yeni yapboz açılmadıysa masada birleşmiş grup olmalı');
  }
});

test('kopma: kopanın tuttuğu parça serbest kalır, yeniden bağlanınca tam eşitleme', () => {
  const o = kur(6);
  o.sim.ilerle(2000);
  const g = Object.keys(o.misafir.durum.gruplar).map(Number)[3];
  const gr = o.misafir.durum.gruplar[g];
  o.misafir.oturum.elHareket(gr.x + 5, gr.y + 5);
  o.misafir.oturum.tut(g, gr.x + 5, gr.y + 5);
  o.sim.ilerle(1000);
  assert.equal(o.host.host.durum.gruplar[g].t, 'M');
  // ani kopma
  o.kanal[0].kop();
  // kopukken host oynamaya devam eder
  o.sim.ilerle(1000);
  assert.equal(o.host.host.durum.gruplar[g].t, null, 'parça serbest kalmalı');
  assert.equal(o.host.host.durum.oyuncular.M.bagli, false);
  const g2 = Object.keys(o.host.durum.gruplar).map(Number)[5];
  const h2 = o.host.durum.gruplar[g2];
  o.host.oturum.elHareket(h2.x + 5, h2.y + 5);
  o.host.oturum.tut(g2, h2.x + 5, h2.y + 5);
  o.host.oturum.elHareket(h2.x + 205, h2.y + 5);
  o.host.oturum.birak();
  o.sim.ilerle(500);
  // yeniden bağlan
  o.kanal = baglan(o);
  o.sim.ilerle(2000);
  ozetlerAyni(o);
  assert.equal(o.misafir.durum.oyuncular.M.bagli, true);
});

test('misafir sayfayı yeniler: aynı oyuncu olarak döner', () => {
  const o = kur(7);
  o.sim.ilerle(2000);
  const yer = o.misafir.durum.oyuncular.M.yer;
  o.kanal[1].kop();
  o.sim.ilerle(500);
  o.misafir = new MisafirOda({ oyuncuId: 'M', saat: o.sim.saat });
  o.kanal = baglan(o);
  o.sim.ilerle(2000);
  ozetlerAyni(o);
  assert.equal(Object.keys(o.host.host.durum.oyuncular).length, 2, 'yeni oyuncu açılmamalı');
  assert.equal(o.misafir.durum.oyuncular.M.yer, yer);
});

test('host sayfayı yeniler: kayıttan aynı oda açılır, misafir döner', () => {
  const o = kur(8);
  o.sim.ilerle(2000);
  // birkaç parçayı yerine koy
  for (let i = 0; i < 4; i++) {
    const g = Object.keys(o.host.durum.gruplar).map(Number).find((k) => !o.host.durum.gruplar[k].o);
    const gr = o.host.durum.gruplar[g];
    o.host.oturum.elHareket(gr.x + 5, gr.y + 5);
    o.host.oturum.tut(g, gr.x + 5, gr.y + 5);
    o.host.oturum.elHareket(5, 5);
    o.host.oturum.birak();
    o.sim.ilerle(300);
  }
  o.sim.ilerle(1500);
  const once = ozetlerAyni(o);
  const kayit = kopya(o.kayit.d);
  o.kanal[0].kop();
  o.sim.ilerle(500);
  o.host = new HostOda({ oyuncuId: 'H', saat: o.sim.saat, zamanla: (ms, f) => o.sim.zamanla(ms, f), durum: kayit, kaydet: (d) => (o.kayit.d = kopya(d)) });
  o.sim.ilerle(800);
  o.kanal = baglan(o);
  o.sim.ilerle(2000);
  const sonra = ozetlerAyni(o);
  assert.equal(once, sonra, 'oyun kaldığı yerden sürmeli');
  const oturan = Object.values(o.host.durum.gruplar).filter((g) => g.o).reduce((t, g) => t + g.p.length, 0);
  assert.ok(oturan >= 4);
});
