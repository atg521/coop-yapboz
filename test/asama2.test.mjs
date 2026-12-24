// 2. aşama: eller çarpışır, iki elle tutma ve çekiştirme, ağır gruplar, son parça iki elle.
// Sahte ağ, sanal saat, 150 ms ± 50 ms gecikme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni, serbestGruplar, tutarlilik, baglan } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { dondur, grupOrtasi } from '../js/cekirdek/durum.js';
import { agirlik, yayAyari, yayAdimi, egim } from '../js/cekirdek/agirlik.js';

const E = AYARLAR.eller;

// her iki taraf için el boyu (dünya birimi): parça boyunun 0,8'i
function elBoyuAyarla(o) {
  const L = o.host.durum.yapboz.s * 0.8;
  o.host.elEk.b = L;
  o.misafir.elEk.b = L;
  return L;
}

// bir grubun ilk parçasının ortası (dünya)
function parcaOrtasi(d, gid) {
  const yb = d.yapboz;
  const g = d.gruplar[gid];
  const pid = g.p[0];
  const [x, y] = dondur(g.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
  return { x: x + g.x, y: y + g.y };
}

function tutOrtadan(oda, gid) {
  const p = parcaOrtasi(oda.durum, gid);
  oda.oturum.elHareket(p.x, p.y);
  return oda.oturum.tut(gid, p.x, p.y);
}

// eli (a -> b) hızla (dünya/sn) götür, 8 ms adımlarla
function eliGotur(o, oda, a, b, hiz) {
  a = { x: a.x, y: a.y }; // a, oturumun el nesnesi olabilir (hareketle değişir)
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  const sure = (L / hiz) * 1000;
  const adim = Math.max(1, Math.ceil(sure / 8));
  for (let i = 1; i <= adim; i++) {
    oda.oturum.elHareket(a.x + ((b.x - a.x) * i) / adim, a.y + ((b.y - a.y) * i) / adim);
    o.sim.ilerle(sure / adim);
  }
}

function olayKaydi(o) {
  const liste = [];
  const ilk = o.host.host.olay.bind(o.host.host);
  o.host.host.olay = (ol) => {
    liste.push(ol);
    return ilk(ol);
  };
  return liste;
}

test('ağırlık: küçük grupta hissedilmez, tek elle ağır grup geriden ve salınarak gelir, iki elle normal', () => {
  assert.equal(agirlik(1), 0);
  assert.equal(agirlik(E.agirlikBaslangic - 1), 0);
  assert.equal(agirlik(E.agirlikTam + 10), 1);
  // 100 birim adım: 100 ms sonra ne kadar yol alınmış
  const cevap = (n, el, ms = 100) => {
    const s = { x: 0, y: 0, vx: 0, vy: 0 };
    for (let t = 0; t < ms; t += 16) yayAdimi(s, 100, 0, 16, yayAyari(n, el));
    return s.x;
  };
  assert.ok(cevap(1, 1) > 95, `tek parça anında izlemeli: ${cevap(1, 1)}`);
  assert.ok(cevap(3, 1) > 95, 'küçük grup hissedilmemeli');
  const agirTek = cevap(60, 1);
  const agirCift = cevap(60, 2);
  assert.ok(agirTek < 45, `ağır grup tek elle geriden gelmeli: ${agirTek}`);
  assert.ok(agirCift > 85, `iki elle normal taşınmalı: ${agirCift}`);
  // salınır ama kopmaz: aşar, sonra hedefe yerleşir; hız sınırlı
  const s = { x: 0, y: 0, vx: 0, vy: 0 };
  let enCok = 0;
  for (let t = 0; t < 4000; t += 16) {
    yayAdimi(s, 100, 0, 16, yayAyari(60, 1));
    enCok = Math.max(enCok, s.x);
  }
  assert.ok(enCok > 105 && enCok < 160, `salınım: en çok ${enCok}`);
  assert.ok(Math.abs(s.x - 100) < 1, `yerleşmeli: ${s.x}`);
  // ters yöne çekme: yön değişince de patlamaz
  const t2 = { x: 0, y: 0, vx: 0, vy: 0 };
  for (let i = 0; i < 300; i++) {
    const hedef = i % 40 < 20 ? 300 : -300;
    yayAdimi(t2, hedef, 0, 16, yayAyari(80, 1));
    assert.ok(Number.isFinite(t2.x) && Math.abs(t2.x) < 900, 'kararsız');
  }
  // yatma sınırlı
  assert.ok(Math.abs(egim(10, 0, 0, 1e6)) <= E.enCokEgim + 1e-9);
  assert.equal(egim(0, 0, 5, 5), 0);
});

test('çarpışma: hızlı gelen el tutan eli düşürür, yavaş değme düşürmez; koruma ve bekleme; iki ekran aynı', () => {
  const o = kur(41, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const olaylar = olayKaydi(o);
  const g = serbestGruplar(o.host.durum)[0];
  assert.ok(tutOrtadan(o.host, g));
  o.sim.ilerle(400);
  const P = { ...o.host.oturum.el };
  const sol = { x: P.x - 4 * L, y: P.y + 0.05 * L };
  const sag = { x: P.x + 4 * L, y: P.y + 0.05 * L };
  // yavaş geçiş: 5 el boyu/sn
  o.misafir.oturum.elHareket(sol.x, sol.y);
  o.sim.ilerle(300);
  eliGotur(o, o.misafir, sol, sag, 5 * L);
  o.sim.ilerle(400);
  assert.equal(o.host.host.durum.gruplar[g].t, 'H', 'yavaş değme düşürmemeli');
  assert.ok(!olaylar.some((x) => x.tip === 'carpma'));
  // hızlı geçiş: 30 el boyu/sn
  const once = { ...o.host.host.durum.gruplar[g] };
  eliGotur(o, o.misafir, sag, sol, 30 * L);
  o.sim.ilerle(600);
  const c = olaylar.find((x) => x.tip === 'carpma');
  assert.ok(c, 'hızlı çarpma düşürmeli');
  assert.equal(c.h, 'H');
  assert.equal(c.o, 'M');
  const sonra = o.host.host.durum.gruplar[g];
  assert.equal(sonra.t, null);
  assert.equal(o.host.oturum.tutma, null, 'host elinden düşmeli');
  // çarpma yönünde (sola) kaydı
  assert.ok(sonra.x < once.x - 0.2 * o.host.durum.yapboz.s, `kaymadı: ${once.x} -> ${sonra.x}`);
  ozetlerAyni(o, 'çarpma sonrası');

  // koruma: hemen tekrar tutup tekrar çarpılırsa düşmez
  assert.ok(tutOrtadan(o.host, g));
  o.sim.ilerle(300);
  const P2 = { ...o.host.oturum.el };
  const sol2 = { x: P2.x - 4 * L, y: P2.y };
  const sag2 = { x: P2.x + 4 * L, y: P2.y };
  o.misafir.oturum.elHareket(sol2.x, sol2.y);
  o.sim.ilerle(200);
  eliGotur(o, o.misafir, sol2, sag2, 30 * L);
  o.sim.ilerle(300);
  assert.equal(o.host.host.durum.gruplar[g].t, 'H', 'korumalıyken düşmemeli');
  // koruma bitince düşer
  o.sim.ilerle(E.carpmaKorumasi);
  eliGotur(o, o.misafir, sag2, sol2, 30 * L);
  o.sim.ilerle(400);
  assert.equal(o.host.host.durum.gruplar[g].t, null, 'koruma bitince düşmeli');
  assert.equal(olaylar.filter((x) => x.tip === 'carpma').length, 2);

  // ters yön: host'un eli misafirin tuttuğu parçaya hızla çarpar (gecikme misafir tarafında)
  const g2 = serbestGruplar(o.misafir.durum)[3];
  assert.ok(tutOrtadan(o.misafir, g2));
  o.sim.ilerle(600);
  const M = { ...o.misafir.oturum.el };
  o.sim.ilerle(300);
  eliGotur(o, o.host, { x: M.x, y: M.y - 4 * L }, { x: M.x, y: M.y + 4 * L }, 30 * L);
  o.sim.ilerle(600);
  assert.equal(o.host.host.durum.gruplar[g2].t, null, 'misafirin parçası düşmeli');
  assert.equal(o.misafir.oturum.tutma, null);
  ozetlerAyni(o, 'ters yön');
  // oturmuş parçaya dokunulmaz: hiçbir çarpma oturmuş grubu değiştirmedi
  for (const x of olaylar.filter((y) => y.tip === 'carpma')) assert.ok(!o.host.host.durum.gruplar[x.g].o);
});

test('sıçrayan el (dokunmatikte yeni dokunuş) çarpma sayılmaz; hemen ardından gelen savurma sayılır', () => {
  const o = kur(42, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const olaylar = olayKaydi(o);
  const g = serbestGruplar(o.host.durum)[1];
  assert.ok(tutOrtadan(o.host, g));
  o.sim.ilerle(400);
  const P = { ...o.host.oturum.el };
  // misafir uzakta durur, sonra eli bir anda host'un elinin üstünde belirir
  o.misafir.oturum.elHareket(P.x - 10 * L, P.y);
  o.sim.ilerle(300);
  o.misafir.oturum.elHareket(P.x + 0.1 * L, P.y);
  o.sim.ilerle(500);
  assert.equal(o.host.host.durum.gruplar[g].t, 'H', 'sıçrama düşürmemeli');
  assert.ok(!olaylar.some((x) => x.tip === 'carpma'));
  // oradan gerçekten savurunca düşer (sıçramadan önceki yol hıza katılmaz)
  const a = { x: P.x + 4 * L, y: P.y };
  eliGotur(o, o.misafir, { ...o.misafir.oturum.el }, a, 10 * L);
  o.sim.ilerle(300);
  assert.equal(o.host.host.durum.gruplar[g].t, 'H', 'yavaş uzaklaşma düşürmemeli');
  eliGotur(o, o.misafir, a, { x: P.x - 4 * L, y: P.y }, 30 * L);
  o.sim.ilerle(500);
  assert.equal(o.host.host.durum.gruplar[g].t, null, 'savurma düşürmeli');
  ozetlerAyni(o);
});

test('aynı anda tutma: ikisi de tutar, aynı yöne taşırlar; ayrı yöne çekerlerse hızlı çeken alır', () => {
  const o = kur(43, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const s = o.host.durum.yapboz.s;
  const olaylar = olayKaydi(o);
  const g = serbestGruplar(o.host.durum)[2];
  // aynı anda bas
  assert.ok(tutOrtadan(o.host, g));
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(800);
  const gr = o.host.host.durum.gruplar[g];
  assert.ok(gr.t !== null && gr.t2 !== null && gr.t !== gr.t2, `iki el tutmalı: ${gr.t} ${gr.t2}`);
  ozetlerAyni(o, 'iki el');
  // birlikte aynı yöne taşı (yavaş): ikisi de tutmaya devam
  const h0 = { ...o.host.oturum.el };
  const m0 = { ...o.misafir.oturum.el };
  const x0 = gr.x;
  for (let i = 1; i <= 50; i++) {
    o.host.oturum.elHareket(h0.x + i * 8, h0.y);
    o.misafir.oturum.elHareket(m0.x + i * 8, m0.y);
    o.sim.ilerle(16);
  }
  o.sim.ilerle(500);
  assert.ok(gr.t !== null && gr.t2 !== null, 'birlikte taşırken bırakmamalı');
  assert.ok(Math.abs(gr.x - (x0 + 400)) < 5, `birlikte taşınmalı: ${gr.x - x0}`);
  // iki ekranda çizilen yer de aynı (karşı el ara değerli)
  const kh = o.host.oturum.grupKonumu(g, (k) => o.host.uzakEl(k));
  const km = o.misafir.oturum.grupKonumu(g, (k) => o.misafir.uzakEl(k));
  assert.ok(Math.hypot(kh.x - km.x, kh.y - km.y) < 0.05 * s, `iki ekran farklı: ${JSON.stringify([kh, km])}`);
  // misafir hızla uzağa çeker, host yerinde: misafir alır
  const mBas = { ...o.misafir.oturum.el };
  eliGotur(o, o.misafir, mBas, { x: mBas.x, y: mBas.y + 3 * s }, 25 * L);
  o.sim.ilerle(800);
  const c = olaylar.find((x) => x.tip === 'elCekti' && x.cekisme);
  assert.ok(c, 'çekiştirme olmalı');
  assert.equal(c.t, 'M', 'hızlı çeken almalı');
  assert.equal(gr.t, 'M');
  assert.equal(gr.t2, null);
  assert.equal(o.host.oturum.tutma, null, 'kaybeden bırakmış olmalı');
  // kaybeden hemen yeniden tutunamaz
  o.host.oturum.elHareket(o.misafir.oturum.el.x, o.misafir.oturum.el.y);
  o.host.oturum.tut(g, o.host.oturum.el.x, o.host.oturum.el.y);
  o.sim.ilerle(400);
  assert.equal(gr.t2, null, 'bekleme süresinde tutunmamalı');
  o.misafir.oturum.birak();
  o.sim.ilerle(800);
  ozetlerAyni(o, 'çekiştirme sonrası');
});

// Host oyuncusu grubu düzeltip (açı 0) tutar ve öteleme (tx, ty) olacak şekilde bırakır
function yerlestir(o, gid, tx, ty) {
  const h = o.host.host;
  const ot = o.host.oturum;
  const d = ot.durum;
  for (let i = 0; i < 4 && d.gruplar[gid].a; i++) ot.dondur(gid);
  const pen = h.pencere;
  h.pencere = () => 0;
  const p = parcaOrtasi(d, gid);
  ot.elHareket(p.x, p.y);
  const tuttu = ot.tut(gid, p.x, p.y);
  ot.elHareket(ot.tutma.ox + tx, ot.tutma.oy + ty);
  ot.birak();
  h.pencere = pen;
  return tuttu;
}

// Birçok parçayı doğru komşulukla masada birleştir: büyük grup
function buyukGrupKur(o, adet) {
  const d = o.host.host.durum;
  const yb = d.yapboz;
  for (let pid = 0; pid < adet; pid++) yerlestir(o, d.parcaGrup[pid], -yb.gen * 0.35, 80);
  o.sim.ilerle(1500);
  return d.parcaGrup[0];
}

test('ağır grup: iki kişi birlikte taşır ve bırakır; iki ekranda aynı yerde', () => {
  const o = kur(45, 100, undefined, { donuk: true });
  o.sim.ilerle(1500);
  elBoyuAyarla(o);
  const g = buyukGrupKur(o, 30);
  const d = o.host.host.durum;
  assert.ok(d.gruplar[g].p.length >= 20, `büyük grup olmalı: ${d.gruplar[g].p.length}`);
  assert.ok(agirlik(d.gruplar[g].p.length) > 0.3);
  ozetlerAyni(o, 'büyük grup');
  assert.ok(tutOrtadan(o.host, g));
  o.sim.ilerle(500);
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(600);
  assert.equal(d.gruplar[g].t2, 'M');
  const x0 = d.gruplar[g].x;
  const h0 = { ...o.host.oturum.el };
  const m0 = { ...o.misafir.oturum.el };
  for (let i = 1; i <= 40; i++) {
    o.host.oturum.elHareket(h0.x + i * 5, h0.y + i * 2);
    o.misafir.oturum.elHareket(m0.x + i * 5, m0.y + i * 2);
    o.sim.ilerle(20);
  }
  o.sim.ilerle(500);
  // biri bırakır: grup öbüründe kalır
  o.host.oturum.birak();
  o.sim.ilerle(600);
  assert.equal(d.gruplar[g].t, 'M');
  assert.equal(d.gruplar[g].t2, null);
  o.misafir.oturum.birak();
  o.sim.ilerle(800);
  assert.equal(d.gruplar[g].t, null);
  assert.ok(Math.abs(d.gruplar[g].x - (x0 + 200)) < 3, `taşınan yol: ${d.gruplar[g].x - x0}`);
  ozetlerAyni(o, 'birlikte taşıma');
  // iki elle tutulan grup dönmez
  assert.ok(tutOrtadan(o.host, g));
  o.sim.ilerle(300);
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(400);
  const a0 = d.gruplar[g].a;
  o.host.oturum.dondur(g);
  o.misafir.oturum.dondur(g);
  o.sim.ilerle(400);
  assert.equal(d.gruplar[g].a, a0);
  o.host.oturum.birak();
  o.misafir.oturum.birak();
  o.sim.ilerle(800);
  ozetlerAyni(o);
});

// son parça dışında hepsini host yerine koyar (son parça tek elle oturmadığı için kendiliğinden kalır)
function sonaKadarYerlestir(o) {
  const d = o.host.host.durum;
  for (const k of Object.keys(d.gruplar).map(Number)) {
    const g = d.gruplar[k];
    if (!g || g.o || g.t !== null) continue;
    yerlestir(o, k, 0, 0);
  }
  o.sim.ilerle(1500);
  return Object.keys(d.gruplar).map(Number).filter((k) => !d.gruplar[k].o);
}

test('son parça: tek elle oturmaz (geri itilir), iki elle oturur; biri kopunca tek elle oturur', () => {
  for (const durum of ['ikiEl', 'kopma']) {
    const o = kur(durum === 'ikiEl' ? 47 : 48, 24, undefined, { donuk: true });
    o.sim.ilerle(1500);
    elBoyuAyarla(o);
    const kalan = sonaKadarYerlestir(o);
    assert.equal(kalan.length, 1, `tek grup kalmalı: ${kalan}`);
    const g = kalan[0];
    const d = o.host.host.durum;
    // doğru açıya getir
    for (let i = 0; i < 4 && d.gruplar[g].a; i++) {
      o.misafir.oturum.dondur(g);
      o.sim.ilerle(500);
    }
    assert.equal(d.gruplar[g].a, 0);
    // misafir tek elle tam yerine koyar: oturmaz, geri itilir
    assert.ok(tutOrtadan(o.misafir, g));
    o.sim.ilerle(500);
    o.misafir.oturum.elHareket(o.misafir.oturum.tutma.ox, o.misafir.oturum.tutma.oy);
    o.sim.ilerle(100);
    o.misafir.oturum.birak();
    o.sim.ilerle(800);
    assert.equal(d.gruplar[g].o, false, 'tek elle oturmamalı');
    assert.ok(Math.hypot(d.gruplar[g].x, d.gruplar[g].y) > 0.3 * d.yapboz.s, 'geri itilmeli');
    assert.equal(d.asama, 'oyun');
    ozetlerAyni(o, 'son parça tek el');
    if (durum === 'ikiEl') {
      assert.ok(tutOrtadan(o.host, g));
      o.sim.ilerle(400);
      assert.ok(tutOrtadan(o.misafir, g));
      o.sim.ilerle(600);
      assert.equal(d.gruplar[g].t2, 'M');
      o.host.oturum.elHareket(o.host.oturum.tutma.ox, o.host.oturum.tutma.oy);
      o.misafir.oturum.elHareket(o.misafir.oturum.tutma.ox, o.misafir.oturum.tutma.oy);
      o.sim.ilerle(600);
      const pid = d.gruplar[g].p[0];
      o.host.oturum.birak();
      o.sim.ilerle(800);
      assert.equal(d.gruplar[d.parcaGrup[pid]].o, true, 'iki elle oturmalı');
      assert.equal(d.asama, 'bitti');
      assert.equal(o.misafir.oturum.tutma, null, 'misafirin eli de bırakmış olmalı');
      ozetlerAyni(o, 'son parça iki el');
    } else {
      // misafir kopar: host tek başına bitirebilir
      o.kanal[0].kop();
      o.sim.ilerle(1500);
      assert.equal(d.oyuncular.M.bagli, false);
      assert.ok(tutOrtadan(o.host, g));
      o.sim.ilerle(300);
      o.host.oturum.elHareket(o.host.oturum.tutma.ox, o.host.oturum.tutma.oy);
      o.sim.ilerle(100);
      o.host.oturum.birak();
      o.sim.ilerle(500);
      assert.equal(d.asama, 'bitti', 'yalnız kalan oyuncu bitirebilmeli');
      o.kanal = baglan(o);
      o.sim.ilerle(2000);
      ozetlerAyni(o, 'kopma sonrası');
    }
  }
});

test('kopma: iki elle tutulan grupta kopan bırakır, kalan tutmaya devam eder', () => {
  const o = kur(49, 60);
  o.sim.ilerle(1500);
  elBoyuAyarla(o);
  const d = o.host.host.durum;
  // misafir ilk tutan, host ikinci; misafir kopunca host tek tutan olur
  const g = serbestGruplar(d)[4];
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(600);
  assert.ok(tutOrtadan(o.host, g));
  o.sim.ilerle(300);
  assert.equal(d.gruplar[g].t, 'M');
  assert.equal(d.gruplar[g].t2, 'H');
  o.kanal[0].kop();
  o.sim.ilerle(1500);
  assert.equal(d.gruplar[g].t, 'H');
  assert.equal(d.gruplar[g].t2, null);
  assert.ok(o.host.oturum.tutma && o.host.oturum.tutma.g === g, 'host tutmaya devam etmeli');
  // host taşıyıp bırakır
  o.host.oturum.elHareket(o.host.oturum.el.x + 100, o.host.oturum.el.y);
  o.sim.ilerle(100);
  o.host.oturum.birak();
  o.sim.ilerle(300);
  assert.equal(d.gruplar[g].t, null);
  o.kanal = baglan(o);
  o.sim.ilerle(2000);
  ozetlerAyni(o, 'kopma sonrası');
});

// Rastgele oyuncu: bazen başkasının tuttuğuna tutunur, bazen hızlı savurur (çarpma), döndürür, bırakır
function bot(oda, rnd, sayac) {
  return () => {
    const d = oda.durum;
    const ot = oda.oturum;
    const yb = d.yapboz;
    if (!ot.tutma) {
      const adaylar = Object.keys(d.gruplar)
        .map(Number)
        .filter((g) => !d.gruplar[g].o && (d.gruplar[g].t === null || (d.gruplar[g].t !== ot.oyuncuId && d.gruplar[g].t2 === null)));
      if (!adaylar.length) return 'yok';
      const z = rnd();
      if (z < 0.15) {
        // hızlı savur (karşı ele çarpabilir)
        const uzak = oda.uzakEl([...Object.keys(d.oyuncular)].find((k) => k !== ot.oyuncuId));
        if (uzak) {
          const a = { x: uzak.x - 3 * yb.s, y: uzak.y + (rnd() - 0.5) * yb.s };
          ot.elHareket(a.x, a.y);
          sayac.savur++;
          return { savur: a, b: { x: uzak.x + 3 * yb.s, y: a.y } };
        }
      }
      // karşının tuttuğu grup varsa çoğu zaman ona tutun (iki el, çekiştirme)
      const tutulan = adaylar.filter((k) => d.gruplar[k].t !== null);
      const g = tutulan.length && rnd() < 0.5 ? tutulan[0] : adaylar[Math.floor(rnd() * adaylar.length)];
      if (z < 0.25 && d.gruplar[g].t === null) {
        ot.dondur(g);
        return 'don';
      }
      const k = ot.grupKonumu(g, (x) => oda.uzakEl(x)) || d.gruplar[g];
      const p = parcaOrtasi({ ...d, gruplar: { ...d.gruplar, [g]: { ...d.gruplar[g], x: k.x, y: k.y } } }, g);
      ot.elHareket(p.x, p.y);
      ot.tut(g, p.x, p.y, { x: k.x, y: k.y });
      if (d.gruplar[g].t !== null) sayac.ikinci++;
      return 'tut';
    }
    const z = rnd();
    if (z < 0.5) {
      ot.elHareket(ot.el.x + (rnd() - 0.5) * 300, ot.el.y + (rnd() - 0.5) * 300);
      return 'tasi';
    }
    if (z < 0.62) {
      const gr = ot.tutmaGorunumu();
      ot.elHareket(gr.ox + (rnd() - 0.5) * 0.3 * yb.s, gr.oy + (rnd() - 0.5) * 0.3 * yb.s);
    }
    ot.birak();
    return 'birak';
  };
}

test('500 rastgele hamle (iki el, çarpma, çekiştirme, döndürme), 150 ms ± 50 ms: iki taraf birebir aynı', () => {
  for (const [tohum, adet] of [[51, 24], [52, 60], [53, 100], [54, 12]]) {
    const o = kur(tohum, adet, undefined, { donuk: true });
    o.sim.ilerle(1500);
    const L = elBoyuAyarla(o);
    const sayac = { tut: 0, tasi: 0, birak: 0, don: 0, savur: 0, ikinci: 0 };
    const tipler = {};
    let oturan = 0;
    const hostOlay = o.host.host.olay.bind(o.host.host);
    o.host.host.olay = (ol) => {
      tipler[ol.tip] = (tipler[ol.tip] || 0) + 1;
      const r = hostOlay(ol);
      const d = o.host.host.durum;
      if (d.yapboz && ol.tip !== 'yapboz') {
        // ilerleme silinmez: oturan parça sayısı azalmaz
        const n = Object.values(d.gruplar).filter((g) => g.o).reduce((t, g) => t + g.p.length, 0);
        assert.ok(n >= oturan, `oturan azaldı: ${oturan} -> ${n} (${ol.tip})`);
        oturan = n;
        for (const g of Object.values(d.gruplar)) {
          if (g.t2 !== null) assert.ok(g.t !== null && g.t !== g.t2, 'ikinci tutan kuralı bozuldu');
          if (g.o) assert.ok(g.t === null, 'oturmuş grup tutulmuş');
        }
      } else oturan = 0;
      return r;
    };
    const botlar = { H: bot(o.host, o.sim.rnd, sayac), M: bot(o.misafir, o.sim.rnd, sayac) };
    let hamle = 0;
    let tur = 0;
    while (hamle < 500) {
      assert.ok(++tur < 6000, `ilerlemiyor ${JSON.stringify(sayac)}`);
      const kim = o.sim.rnd() < 0.5 ? 'H' : 'M';
      const oda = kim === 'H' ? o.host : o.misafir;
      const sonuc = botlar[kim]();
      if (sonuc === 'yok') {
        if (o.host.durum.asama === 'bitti') {
          const yb = o.host.durum.yapboz;
          o.host.host.yeniYapboz({ tohum: yb.tohum + 1, sutun: yb.sutun, satir: yb.satir, gen: yb.gen, yuk: yb.yuk, gorselHash: null, adet: yb.adet, donuk: true });
        }
        o.sim.ilerle(500);
        continue;
      }
      if (typeof sonuc === 'object') {
        o.sim.ilerle(60);
        eliGotur(o, oda, sonuc.savur, sonuc.b, 30 * L);
      } else sayac[sonuc]++;
      hamle++;
      o.sim.ilerle(20 + o.sim.rnd() * 120);
    }
    for (const oda of [o.host, o.misafir]) oda.oturum.birak();
    o.sim.ilerle(3000);
    const ozet = ozetlerAyni(o, `tohum ${tohum}`);
    tutarlilik(o.host.host.durum);
    const d = o.host.host.durum;
    assert.ok(Object.values(d.gruplar).every((g) => g.t === null && g.t2 === null), 'tutulu grup kalmamalı');
    console.log(`  ${adet} parça: ${JSON.stringify(sayac)} olaylar ${JSON.stringify(tipler)} özet ${ozet}`);
    assert.ok((tipler.tutuldu2 || 0) > 5, 'ikinci el olmadı');
    assert.ok((tipler.carpma || 0) > 0, 'çarpma olmadı');
  }
});

void grupOrtasi;
