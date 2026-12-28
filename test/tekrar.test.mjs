// Hızlı tekrar: host oyun sürerken masanın ve ellerin hâlini kısa kayda geçirir; yapboz bitince kayıt iki
// ekrana gider. Kayıt uzun oyunda sınırı aşmaz; yarım kalan yapboza dönülünce kaldığı yerden sürer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur } from './yardimci/kurulum.mjs';
import { Simulasyon } from './yardimci/sahte-ag.mjs';
import { HostOda } from '../js/ag/oda.js';
import { kaliciKaydet, kalicidanAc, kaliciAnahtar, tekrarAnahtari } from '../js/ag/oyun-baglantisi.js';
import { dondur, gecenSure, sahteGrupMu } from '../js/cekirdek/durum.js';
import { TekrarKaydi, TekrarOynatici, grupAnahtari } from '../js/cekirdek/tekrar.js';
import { rastgeleUret } from '../js/cekirdek/rastgele.js';
import { AYARLAR } from '../js/ayarlar.js';

const T = AYARLAR.tekrar;

function depo() {
  const m = new Map();
  return { al: (k) => (m.has(k) ? m.get(k) : null), koy: (k, v) => m.set(k, v), sil: (k) => m.delete(k), m };
}

function tut(oda, gid) {
  const d = oda.durum;
  const yb = d.yapboz;
  const g = d.gruplar[gid];
  const pid = g.p[0];
  const [px, py] = dondur(g.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
  oda.oturum.elHareket(px + g.x, py + g.y);
  return oda.oturum.tut(gid, px + g.x, py + g.y);
}

// eli adım adım götür (gerçek fare gibi)
function gotur(sim, oda, x, y, sure = 1200) {
  const e = { ...oda.oturum.el };
  const n = Math.ceil(sure / 50);
  for (let i = 1; i <= n; i++) {
    oda.oturum.elHareket(e.x + ((x - e.x) * i) / n, e.y + ((y - e.y) * i) / n);
    sim.ilerle(50);
  }
}

function konumlar(d) {
  const m = new Map();
  for (const g of Object.values(d.gruplar)) m.set(grupAnahtari(g), { x: Math.round(g.x), y: Math.round(g.y), o: !!g.o, n: g.p.length });
  return m;
}

function bitir(o) {
  const hm = o.host.host;
  const d = o.host.durum;
  const kalan = hm.sonaGetir();
  assert.notEqual(kalan, null);
  o.sim.ilerle(800);
  assert.ok(tut(o.host, kalan));
  o.sim.ilerle(400);
  assert.ok(tut(o.misafir, kalan), 'ikinci el tutamadı');
  o.sim.ilerle(600);
  const t1 = o.host.oturum.tutma;
  o.host.oturum.elHareket(t1.ox, t1.oy);
  const t2 = o.misafir.oturum.tutma;
  o.misafir.oturum.elHareket(t2.ox, t2.oy);
  o.sim.ilerle(600);
  o.misafir.oturum.birak();
  o.sim.ilerle(1500);
  assert.equal(d.asama, 'bitti');
}

test('hızlı tekrar: oyun kaydedilir, bitince iki ekrana gider; tekrar baştaki dağınık masadan bitmiş resme gider, iki el de görünür', () => {
  const o = kur(5151, 60);
  o.sim.ilerle(1500);
  const d = o.host.durum;
  const bas = konumlar(d);
  // iki oyuncu da birer parça taşır
  o.host.oturum.elHareket(0, 0);
  o.misafir.oturum.elHareket(10, 10);
  o.sim.ilerle(1200);
  const tasinan = [];
  for (const oda of [o.host, o.misafir]) {
    const gid = Object.entries(d.gruplar).find(([k, g]) => !g.o && g.p.length === 1 && !sahteGrupMu(d, g) && !tasinan.includes(Number(k)) && oda.durum.gruplar[k].t === null)[0];
    tasinan.push(Number(gid));
    assert.ok(tut(oda, Number(gid)), 'tutamadı');
    o.sim.ilerle(300);
    gotur(o.sim, oda, oda.oturum.el.x + 300, oda.oturum.el.y + 200, 3000);
    oda.oturum.birak();
    o.sim.ilerle(1500);
  }
  bitir(o);
  const kayit = d.tekrar;
  if (process.env.TK_YAZ) console.log('oyun', kayit.kare.length, JSON.stringify(kayit).length, kayit.kare.map((k) => k.g.length).join(','));
  assert.ok(kayit && kayit.kare.length >= 4, `kayıt yok ya da kısa: ${kayit && kayit.kare.length}`);
  assert.deepEqual(o.misafir.durum.tekrar, kayit, 'misafirdeki kayıt farklı');
  // iki elin ikisi de kayıtta (renkleriyle)
  assert.ok(kayit.kare.some((k) => k.e.length === 2 && k.e[0] && k.e[1]), 'iki el birlikte görünmüyor');
  assert.equal(kayit.renk.length, 2);
  assert.ok(kayit.kare.some((k) => k.e.some((e) => e && e[2] === 1)), 'tutan el kayıtta yok');
  const oy = new TekrarOynatici(kayit);
  // başta: ilk dağılım
  const ilk = oy.durum(0);
  for (const [k, b] of bas) {
    const g = ilk.gruplar[k];
    assert.ok(g, `başta ${k} yok`);
    assert.ok(Math.abs(g.x - b.x) <= T.esik && Math.abs(g.y - b.y) <= T.esik && g.o === b.o, `başta ${k} yerinde değil`);
  }
  // sonda: bitmiş hâl
  const son = oy.durum(oy.n - 1);
  const bitmis = konumlar(d);
  assert.equal(Object.keys(son.gruplar).length, bitmis.size);
  for (const [k, b] of bitmis) {
    const g = son.gruplar[k];
    assert.ok(g && g.o === b.o && g.p.length === b.n && Math.abs(g.x - b.x) <= T.esik && Math.abs(g.y - b.y) <= T.esik, `sonda ${k} farklı`);
  }
  // taşınan parça yolda ara yerlerden geçer (sıçramaz)
  const k0 = tasinan[0]; // tek parçalı grubun anahtarı parçasının numarası
  const yollar = [];
  for (let f = 0; f <= oy.n - 1; f += 0.25) {
    const g = oy.durum(f).gruplar[k0];
    if (g) yollar.push(Math.round(g.x));
  }
  assert.ok(new Set(yollar).size > 4, `parça kaymıyor: ${new Set(yollar).size}`);
  // geri sarınca baştan kurar
  assert.deepEqual(Object.keys(oy.durum(0).gruplar).length, bas.size);
});

test('hızlı tekrar: çok uzun oyunda kayıt sınırı aşmaz, baş ve son yine doğru', () => {
  const rnd = rastgeleUret(77);
  const kd = new TekrarKaydi();
  // 150 parça; zamanla birleşir, oturur
  let gruplar = [];
  for (let i = 0; i < 150; i++) gruplar.push({ k: i, p: [i], x: rnd() * 3000, y: rnd() * 2000, a: 0, o: false });
  const ilk = new Map(gruplar.map((g) => [g.k, { x: Math.round(g.x), y: Math.round(g.y) }]));
  let an = 0;
  for (let adim = 0; adim < 6 * 3600; adim++) {
    an += 1000;
    const e = [{ x: rnd() * 3000, y: rnd() * 2000, tut: rnd() < 0.5 }, { x: rnd() * 3000, y: rnd() * 2000, tut: false }];
    if (rnd() < 0.4) {
      const g = gruplar[Math.floor(rnd() * gruplar.length)];
      if (!g.o) {
        g.x = rnd() * 3000;
        g.y = rnd() * 2000;
      }
    }
    // ara ara iki grup birleşir ya da biri oturur
    if (rnd() < 0.006 && gruplar.length > 2) {
      const i = Math.floor(rnd() * gruplar.length);
      const j = (i + 1) % gruplar.length;
      const a = gruplar[i];
      const b = gruplar[j];
      const y = { k: Math.min(a.k, b.k), p: [...a.p, ...b.p], x: a.x, y: a.y, a: 0, o: a.o && b.o };
      gruplar = gruplar.filter((g) => g !== a && g !== b);
      gruplar.push(y);
    }
    if (rnd() < 0.004) {
      const g = gruplar[Math.floor(rnd() * gruplar.length)];
      g.o = true;
      g.x = 0;
      g.y = 0;
    }
    kd.ornek(gruplar, e, an, adim === 0);
  }
  kd.ornek(gruplar, [null, null], an + 1000, true);
  const metin = JSON.stringify(kd.disa());
  if (process.env.TK_YAZ) console.log('uzun oyun', kd.kare.length, metin.length, kd.ara);
  assert.ok(kd.kare.length <= T.enCokKare, `kare: ${kd.kare.length}`);
  assert.ok(metin.length <= T.enCokBayt * 1.2, `boy: ${metin.length}`);
  const oy = new TekrarOynatici(JSON.parse(metin));
  const bas = oy.durum(0).gruplar;
  for (const [k, b] of ilk) assert.ok(bas[k] && bas[k].x === b.x && bas[k].y === b.y, `başta ${k}`);
  const son = oy.durum(oy.n - 1).gruplar;
  assert.equal(Object.keys(son).length, gruplar.length);
  for (const g of gruplar) {
    const s = son[g.k];
    assert.ok(s, `sonda ${g.k} yok`);
    assert.deepEqual([...s.p].sort((a, b) => a - b), [...g.p].sort((a, b) => a - b), `sonda ${g.k} parçaları`);
    assert.ok(Math.abs(s.x - g.x) <= 1 && Math.abs(s.y - g.y) <= 1 && s.o === g.o, `sonda ${g.k} yeri`);
  }
});

test('hızlı tekrar: yarım kalan yapboza dönülünce kayıt kaldığı yerden sürer; yapboz bitince silinir', () => {
  const o = kur(5152, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  const d = hm.durum;
  o.host.oturum.elHareket(0, 0);
  o.sim.ilerle(1200);
  const gid = Number(Object.entries(d.gruplar).find(([, g]) => !g.o && g.p.length === 1 && !sahteGrupMu(d, g))[0]);
  assert.ok(tut(o.host, gid));
  o.sim.ilerle(300);
  gotur(o.sim, o.host, o.host.oturum.el.x + 400, o.host.oturum.el.y, 2500);
  o.host.oturum.birak();
  o.sim.ilerle(2000);
  const once = hm.tekrarKaydi.kare.length;
  assert.ok(once >= 3);
  const kd = depo();
  kaliciKaydet(kd, 'cyb-tk', d, gecenSure(d.sure, o.sim.saat()), JSON.stringify(hm.tekrarKaydi.disa()));
  assert.ok(kd.al(tekrarAnahtari('cyb-tk')), 'tekrar kaydı yazılmadı');
  // kayıt değişmediyse yeniden yazılmaz, eski kalır
  kaliciKaydet(kd, 'cyb-tk', d, 0, null);
  assert.ok(kd.al(tekrarAnahtari('cyb-tk')));
  // tarayıcı kapandı, yarım kalana dönüldü
  const k = kalicidanAc(JSON.parse(kd.al(kaliciAnahtar('cyb-tk'))));
  const sim = new Simulasyon(5);
  const host = new HostOda({ oyuncuId: 'H2', saat: sim.saat, zamanla: (ms, f) => sim.zamanla(ms, f), durum: k, tekrar: JSON.parse(kd.al(tekrarAnahtari('cyb-tk'))) });
  const yeni = host.host.tekrarKaydi;
  assert.equal(yeni.kare.length, once, 'kayıt geri gelmedi');
  // başı hâlâ ilk dağılım: tekrarı baştan oynar
  const ilkOnce = new TekrarOynatici(hm.tekrarKaydi.disa()).durum(0).gruplar;
  assert.deepEqual(new TekrarOynatici(yeni.disa()).durum(0).gruplar, ilkOnce);
  // oyun sürer: yeni hareket kayda eklenir
  host.host.olay({ tip: 'birakildi', g: gid, hedef: gid, birlesen: [gid], hx: d.gruplar[gid].x + 300, hy: d.gruplar[gid].y, oturdu: false, o: 'H2' });
  sim.ilerle(T.ara * 3);
  assert.ok(yeni.kare.length > once, 'dönünce kayıt sürmedi');
  // yapboz bitince kalıcı depodan silinir
  kaliciKaydet(kd, 'cyb-tk', { ...d, asama: 'bitti' }, 0, null);
  assert.equal(kd.al(tekrarAnahtari('cyb-tk')), null);
  assert.equal(kd.al(kaliciAnahtar('cyb-tk')), null);
});
