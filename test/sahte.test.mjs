// Sahte parçalar: oda seçeneği, varsayılan kapalı. Masaya aynı resmin aynalanmış bir yerinden kesilmiş birkaç
// parça karışır; biçimleri gerçek parçaların kopyası. Hiçbir yere oturmaz, hiçbir şeyle birleşmez; masanın
// kenarından dışarı fırlatılınca oyundan çıkar. Sayaç, bitiş ve yarım kalan kaydı yalnız gerçek parçaları sayar.
// Gerçek parça aynı şekilde fırlatılınca masada kalır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni, serbestGruplar } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { yapbozKur, birakmaSonucu, hepsiOturdu, sahteGrupMu, dondur, gecenSure, sahipKilidi } from '../js/cekirdek/durum.js';
import { kesimOlustur, komsular } from '../js/cekirdek/kesim.js';
import { kaliciKaydet, kalicidanAc, kaliciAnahtar, SON_ODA } from '../js/ag/oyun-baglantisi.js';

const S = AYARLAR.sahte;

function olayKaydi(o) {
  const liste = [];
  const ilk = o.host.host.olay.bind(o.host.host);
  o.host.host.olay = (ol) => {
    liste.push(ol);
    return ilk(ol);
  };
  return liste;
}

function elBoyuAyarla(o) {
  const L = o.host.host.durum.yapboz.s * 0.8;
  for (const oda of [o.host, o.misafir]) {
    oda.elEk.b = L;
    oda.oturum.elBoyu = L;
  }
  return L;
}

function parcaOrtasi(d, gid) {
  const yb = d.yapboz;
  const g = d.gruplar[gid];
  const pid = g.p[0];
  const [x, y] = dondur(g.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
  return { x: x + g.x, y: y + g.y };
}

function eliGotur(o, oda, a, b, hiz) {
  a = { x: a.x, y: a.y };
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  const sure = (L / hiz) * 1000;
  const adim = Math.max(1, Math.ceil(sure / 8));
  for (let i = 1; i <= adim; i++) {
    oda.oturum.elHareket(a.x + ((b.x - a.x) * i) / adim, a.y + ((b.y - a.y) * i) / adim);
    o.sim.ilerle(sure / adim);
  }
}

function bekleOlay(o, kayit, tip, sure = 1500, bas = kayit.length) {
  for (let t = 0; t < sure; t += 20) {
    o.sim.ilerle(20);
    const v = kayit.slice(bas).find((x) => x.tip === tip);
    if (v) return v;
  }
  return null;
}

// parçayı tut, bas noktasına götür, yon yönünde hız el boyu/sn ile at
function at(o, oda, g, bas, yon, hiz) {
  const L = oda.oturum.elBoyu;
  const p = parcaOrtasi(oda.durum, g);
  oda.oturum.elHareket(p.x, p.y);
  assert.ok(oda.oturum.tut(g, p.x, p.y), 'tutamadı');
  o.sim.ilerle(600);
  eliGotur(o, oda, oda.oturum.el, bas, L * 10);
  o.sim.ilerle(300);
  eliGotur(o, oda, bas, { x: bas.x + yon.x * L * 3, y: bas.y + yon.y * L * 3 }, L * hiz);
  return oda.oturum.birak();
}

function sahteGruplar(d) {
  return Object.keys(d.gruplar)
    .map(Number)
    .filter((k) => sahteGrupMu(d, d.gruplar[k]));
}

test('sahte parçalar: kapalıyken yapboz eskisiyle aynı; açıkken sayı oranla, iki ekranda da aynı', () => {
  const a = yapbozKur({ tohum: 9, sutun: 10, satir: 6, gen: 1600, yuk: 960, adet: 60, donuk: true });
  const b = yapbozKur({ tohum: 9, sutun: 10, satir: 6, gen: 1600, yuk: 960, adet: 60, donuk: true, sahte: false });
  assert.deepEqual(a, b);
  assert.equal('sahte' in a.yapboz, false);
  for (const [adet, sutun, satir] of [
    [60, 10, 6],
    [100, 10, 10],
    [150, 15, 10],
  ]) {
    const k = yapbozKur({ tohum: 3, sutun, satir, gen: 1600, yuk: 1200, adet, donuk: true, sahte: true });
    const beklenen = Math.max(S.enAz, Math.min(S.enCok, Math.round(adet * S.oran)));
    assert.equal(k.yapboz.sahte.length, beklenen);
    assert.equal(Object.keys(k.gruplar).length, adet + beklenen);
    // sahteler tahtanın altındaki hücrelerde, biçim kaynağı gerçek bir parça
    for (const sp of k.yapboz.sahte) {
      assert.ok(sp.p >= adet && sp.k >= 0 && sp.k < adet);
      assert.ok(sp.u > 0 && sp.u < 1600 && sp.v > 0 && sp.v < 1200);
    }
  }
  const o = kur(301, 60, undefined, { sahte: true });
  o.sim.ilerle(1500);
  assert.deepEqual(o.misafir.durum.yapboz.sahte, o.host.host.durum.yapboz.sahte);
  ozetlerAyni(o, 'kurulum');
});

test('sahte parçalar: biçim gerçek bir parçanın kopyası, komşusu yok, hiçbir yere oturmaz ve birleşmez', () => {
  const yk = { tohum: 77, sutun: 10, satir: 6, gen: 1600, yuk: 960, adet: 60, donuk: true, sahte: true };
  const kur0 = yapbozKur(yk);
  const yb = kur0.yapboz;
  const kesim = kesimOlustur({ tohum: yb.tohum, sutun: yb.sutun, satir: yb.satir, gen: yb.gen, yuk: yb.yuk, sahte: yb.sahte });
  assert.equal(kesim.parcalar.length, 60 + yb.sahte.length);
  for (const sp of yb.sahte) {
    const f = kesim.parcalar[sp.p];
    const k = kesim.parcalar[sp.k];
    assert.equal(f.id, sp.p);
    assert.ok(f.sahte);
    assert.equal(f.yol.length, k.yol.length);
    // aynı biçim, yalnız yeri farklı
    const dx = f.x - k.x;
    const dy = f.y - k.y;
    f.yol.forEach((kom, i) => {
      assert.equal(kom[0], k.yol[i][0]);
      for (let j = 1; j < kom.length; j++) assert.ok(Math.abs(kom[j] - (k.yol[i][j] + (j % 2 ? dx : dy))) < 1e-9);
    });
    assert.deepEqual(komsular(yb.sutun, yb.satir, sp.p), []);
  }
  // gerçek parçaların biçimi sahteden etkilenmez
  const duz = kesimOlustur({ tohum: yb.tohum, sutun: yb.sutun, satir: yb.satir, gen: yb.gen, yuk: yb.yuk });
  for (let i = 0; i < 60; i++) assert.deepEqual(kesim.parcalar[i].yol, duz.parcalar[i].yol);
  // sahte parça biçim kaynağının yerine (ya da her yere) bırakılsa oturmaz; komşu bir gerçeğin yanına
  // bırakılsa birleşmez
  const d = { ...kur0, oyuncular: {}, asama: 'oyun' };
  for (const sp of yb.sahte) {
    const gid = d.parcaGrup[sp.p];
    const c = sp.p % yb.sutun;
    const r = Math.floor(sp.p / yb.sutun);
    const kc = sp.k % yb.sutun;
    const kr = Math.floor(sp.k / yb.sutun);
    for (const [x, y] of [
      [(kc - c) * yb.pw, (kr - r) * yb.ph],
      [0, 0],
      [-c * yb.pw, -r * yb.ph],
    ]) {
      const s = birakmaSonucu(d, gid, x, y);
      assert.equal(s.oturdu, false);
      assert.deepEqual(s.birlesen, [gid]);
    }
  }
  // gerçek bir parça tahtanın alt satırında, hemen altındaki sahte hücreyle birleşmez
  const alt = (yb.satir - 1) * yb.sutun;
  const gAlt = d.parcaGrup[alt];
  const sahteAlti = yb.sahte.find((sp) => sp.p === 60);
  if (sahteAlti) {
    const gs = d.parcaGrup[60];
    d.gruplar[gs].x = 300;
    d.gruplar[gs].y = 300;
    const s = birakmaSonucu(d, gAlt, 300, 300);
    assert.ok(!s.birlesen.includes(gs), 'gerçek parça sahteyle birleşti');
  }
});

test('sahte parçalar: masanın kenarından fırlatılan sahte iki ekrandan da çıkar, gerçek parça masada kalır', () => {
  const o = kur(311, 60, undefined, { sahte: true });
  o.sim.ilerle(1500);
  elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const m = yb.masa;
  const sahte = sahteGruplar(d);
  const gercek = serbestGruplar(d).filter((k) => !sahteGrupMu(d, d.gruplar[k]) && d.gruplar[k].p.length === 1);
  const sayiOnce = Object.keys(d.gruplar).length;
  // sağ kenara yakın bir yerden sağa sert at
  const bas = { x: m.x + m.w * 0.75, y: m.y + m.h * 0.5 };
  at(o, o.misafir, sahte[0], bas, { x: 1, y: 0 }, 40);
  const b = bekleOlay(o, kayit, 'birakildi');
  assert.ok(b && b.firlat && b.dusus, 'sahte düşmedi');
  // gittiği yer masanın dışında
  assert.equal(o.host.host.masadaMi(o.host.host.grupKutusu(d.gruplar[sahte[0]]), b.hx, b.hy), false);
  const cikti = bekleOlay(o, kayit, 'sahteCikti', b.firlat.sure + 500);
  assert.ok(cikti, 'oyundan çıkmadı');
  assert.equal(cikti.o, 'M');
  o.sim.ilerle(800);
  assert.equal(d.gruplar[sahte[0]], undefined);
  assert.equal(o.misafir.durum.gruplar[sahte[0]], undefined, 'misafirde duruyor');
  assert.equal(Object.keys(d.gruplar).length, sayiOnce - 1);
  ozetlerAyni(o, 'sahte çıktı');
  // gerçek parça aynı yerden aynı hızla atılınca masada kalır
  const bas2 = { x: m.x + m.w * 0.75, y: m.y + m.h * 0.3 };
  const ilk = kayit.length;
  at(o, o.host, gercek[0], bas2, { x: 1, y: 0 }, 40);
  const b2 = bekleOlay(o, kayit, 'birakildi', 1500, ilk);
  assert.ok(b2 && b2.firlat && !b2.dusus);
  o.sim.ilerle(b2.firlat.sure + 500);
  const g2 = d.gruplar[b2.hedef];
  assert.ok(g2, 'gerçek parça kayboldu');
  assert.ok(o.host.host.masadaMi(o.host.host.grupKutusu(g2), g2.x, g2.y), 'gerçek parça masadan çıktı');
  assert.equal(kayit.slice(ilk).filter((x) => x.tip === 'sahteCikti').length, 0);
  // el masanın kenarından taşarken dışarı atılan sahte de düşer; kenardan içeri atılan masada kalır
  const ilk4 = kayit.length;
  const s2 = sahte[2];
  at(o, o.misafir, s2, { x: m.x + m.w - 0.2 * yb.s, y: m.y + m.h * 0.55 }, { x: 1, y: 0 }, 40);
  const b4 = bekleOlay(o, kayit, 'birakildi', 1500, ilk4);
  assert.ok(b4 && b4.dusus, 'kenardan dışarı atılan düşmedi');
  assert.ok(bekleOlay(o, kayit, 'sahteCikti', b4.firlat.sure + 500, ilk4));
  const ilk5 = kayit.length;
  const s3 = sahte[3];
  at(o, o.misafir, s3, { x: m.x + m.w + 0.4 * yb.s, y: m.y + m.h * 0.2 }, { x: -1, y: 0 }, 40);
  const b5 = bekleOlay(o, kayit, 'birakildi', 1500, ilk5);
  o.sim.ilerle(3000);
  assert.ok(b5 && !b5.dusus, 'kenardan içeri atılan düştü');
  assert.ok(d.gruplar[s3]);
  // yavaş bırakılan ya da kısa atılan sahte masada kalır (yalnız kenardan düşen çıkar)
  const ilk3 = kayit.length;
  at(o, o.misafir, sahte[1], { x: m.x + m.w * 0.3, y: m.y + m.h * 0.7 }, { x: 1, y: 0 }, 14);
  const b3 = bekleOlay(o, kayit, 'birakildi', 1500, ilk3);
  o.sim.ilerle(3000);
  assert.ok(b3 && !b3.dusus);
  assert.ok(d.gruplar[sahte[1]], 'kısa atılan sahte çıktı');
  ozetlerAyni(o, 'son');
});

test('sahte parçalar: sayaç ve bitiş yalnız gerçek parçaları sayar; sahteler masada kalsa da yapboz biter', () => {
  const o = kur(321, 60, undefined, { sahte: true });
  o.sim.ilerle(1500);
  const kayit = olayKaydi(o);
  const hm = o.host.host;
  const d = hm.durum;
  const kalan = hm.sonaGetir();
  assert.notEqual(kalan, null);
  assert.equal(sahteGrupMu(d, d.gruplar[kalan]), false, 'kalan parça sahte');
  o.sim.ilerle(1000);
  // sahteler yerine konmadı
  for (const g of sahteGruplar(d)) assert.equal(d.gruplar[g].o, false);
  assert.equal(hepsiOturdu(d), false);
  let yerinde = 0;
  for (const g of Object.values(d.gruplar)) if (g.o) yerinde += g.p.length;
  assert.equal(yerinde, d.yapboz.adet - 1);
  // son gerçek parça yerine: bitti (iki kişi bağlı; son parçada iki el kuralı olmasın diye tek parça olayla)
  hm.olay({ tip: 'yerlestir', gruplar: [kalan] });
  assert.equal(hepsiOturdu(d), true, 'sahteler bitişi tutuyor');
  // host bırakma yolundan da: tamamlarMi sahteyi saymaz
  assert.equal(hm.tamamlarMi({ birlesen: [kalan], hedef: kalan }), true);
  void kayit;
});

test('sahte parçalar: paylaşılmış parçalarla da sahteler ikiye bölünür, yalnız sahibi tutar', () => {
  const o = kur(331, 60, undefined, { sahte: true, paylasim: true });
  o.sim.ilerle(1500);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  assert.equal(yb.sahip.length, yb.adet + yb.sahte.length);
  const sahte = sahteGruplar(d);
  const sahipler = new Set(sahte.map((g) => yb.sahip[d.gruplar[g].p[0]]));
  assert.ok(sahte.length >= 3);
  // her sahte birinin tarafında, öbürü tutamaz
  for (const g of sahte) {
    const s = yb.sahip[d.gruplar[g].p[0]];
    const yabanci = s === 0 ? 'M' : 'H';
    assert.ok(sahipKilidi(d, yabanci, g), 'yabancı tutabiliyor');
  }
  // gerçek parçaların yarısı yine bir tarafta (sahte eklenince denge bozulmasın)
  const gercekSol = [...Array(yb.adet).keys()].filter((p) => yb.sahip[p] === 0).length;
  assert.ok(Math.abs(gercekSol - yb.adet / 2) <= yb.sahte.length, `gerçeklerin ${gercekSol}/${yb.adet}'i bir tarafta`);
  void sahipler;
  ozetlerAyni(o, 'paylaşım');
});

test('sahte parçalar: yarım kalan kayıt gerçek parçaları sayar, çıkan sahte geri dönünce de yok', async () => {
  const { Simulasyon, kanalCifti } = await import('./yardimci/sahte-ag.mjs');
  const { HostOda, MisafirOda } = await import('../js/ag/oda.js');
  const o = kur(341, 60, undefined, { sahte: true });
  o.sim.ilerle(1500);
  const hm = o.host.host;
  const d = hm.durum;
  const sahte = sahteGruplar(d);
  hm.olay({ tip: 'sahteCikti', g: sahte[0], o: 'H' });
  o.sim.ilerle(1000);
  const m = new Map();
  const kd = { al: (k) => (m.has(k) ? m.get(k) : null), koy: (k, v) => m.set(k, v), sil: (k) => m.delete(k) };
  kaliciKaydet(kd, 'cyb-sahte', d, gecenSure(d.sure, o.sim.saat()));
  const bilgi = JSON.parse(kd.al(SON_ODA));
  assert.equal(bilgi.toplam, d.yapboz.adet);
  assert.equal(bilgi.yerinde, 0);
  const k = kalicidanAc(JSON.parse(kd.al(kaliciAnahtar('cyb-sahte'))));
  k.yapboz.gorselHash = 'gorsel-1';
  const sim = new Simulasyon(6);
  const host = new HostOda({ oyuncuId: 'H2', saat: sim.saat, zamanla: (ms, f) => sim.zamanla(ms, f), durum: k });
  const misafir = new MisafirOda({ oyuncuId: 'M2', saat: sim.saat });
  const [a, b] = kanalCifti(sim, { gecikme: 100, dalga: 20 });
  host.kanalEkle(a);
  misafir.kanalBagla(b);
  sim.ilerle(2000);
  const yd = host.host.durum;
  assert.equal(yd.gruplar[sahte[0]], undefined, 'çıkan sahte geri geldi');
  assert.ok(yd.gruplar[sahte[1]], 'kalan sahte kayboldu');
  assert.deepEqual(misafir.durum.yapboz.sahte, d.yapboz.sahte);
  assert.equal(misafir.durum.gruplar[sahte[0]], undefined);
  assert.equal(Object.keys(yd.gruplar).length, Object.keys(d.gruplar).length);
});
