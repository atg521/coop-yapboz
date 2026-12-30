// Sürprizler (oyunda yazıyla söylenmez): her biri iki ekranda aynı başlar ve biter; masada başka bir
// kendiliğinden gelen varken başlamaz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { rastgeleUret } from '../js/cekirdek/rastgele.js';

const SP = AYARLAR.surpriz;

export function olayKaydi(hm) {
  const liste = [];
  const ilk = hm.olay.bind(hm);
  hm.olay = (ol) => {
    liste.push(ol);
    return ilk(ol);
  };
  return liste;
}

test('kelebekler: el ele tutuşunca gelir, ayrılınca dağılıp gider; sık gelmez; masada başka şey varken gelmez', () => {
  const o = kur(5151, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(5);
  const d = hm.durum;
  const kayit = olayKaydi(hm);
  const sp = () => kayit.filter((x) => x.tip === 'surpriz' && x.ad === 'kelebekler' && x.h === 'bas');
  const tum = () => kayit.filter((x) => x.tip === 'surpriz' && x.ad === 'kelebekler');
  hm.olay({ tip: 'elele', o: ['H', 'M'], x: 0, y: 0 });
  o.sim.ilerle(400);
  assert.equal(sp().length, 1, 'gelmedi');
  assert.deepEqual(sp()[0].o, ['H', 'M']);
  assert.deepEqual(d.surpriz, { ad: 'kelebekler', no: sp()[0].no });
  assert.deepEqual(o.misafir.durum.surpriz, d.surpriz);
  // kelebekler varken ördek gelmez
  hm.ordekGetir();
  assert.equal(d.ordek, null);
  hm.olay({ tip: 'eleleBitti', o: ['H', 'M'], neden: 'test' });
  o.sim.ilerle(300);
  assert.ok(tum().some((x) => x.h === 'dagil'));
  o.sim.ilerle(SP.kelebekler.dagilma + 300);
  assert.equal(d.surpriz, null, 'gitmedi');
  assert.equal(o.misafir.durum.surpriz, null);
  // hemen yeniden tutuşunca gelmez
  hm.olay({ tip: 'elele', o: ['H', 'M'], x: 0, y: 0 });
  o.sim.ilerle(300);
  assert.equal(sp().length, 1, 'çok sık geldi');
  hm.olay({ tip: 'eleleBitti', o: ['H', 'M'], neden: 'test' });
  // ara dolunca, ama masada ördek varken gelmez
  o.sim.ilerle(SP.kelebekler.ara);
  hm.ordekGetir(true);
  hm.olay({ tip: 'elele', o: ['H', 'M'], x: 0, y: 0 });
  o.sim.ilerle(300);
  assert.equal(sp().length, 1, 'ördek varken geldi');
  hm.olay({ tip: 'eleleBitti', o: ['H', 'M'], neden: 'test' });
  hm.ordekGit();
  o.sim.ilerle(2000);
  // uzun el ele: enCok sonra kendiliğinden dağılır
  hm.olay({ tip: 'elele', o: ['H', 'M'], x: 0, y: 0 });
  o.sim.ilerle(SP.kelebekler.enCok + SP.kelebekler.dagilma + 500);
  assert.equal(sp().length, 2);
  assert.equal(d.surpriz, null, 'uzun el elede gitmedi');
  ozetlerAyni(o, 'kelebeklerden sonra');
});

test('sürpriz sürerken host sayfası yenilenirse sürpriz biter', async () => {
  const { HostOda } = await import('../js/ag/oda.js');
  const { kopya } = await import('../js/cekirdek/durum.js');
  const o = kur(5152, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.olay({ tip: 'elele', o: ['H', 'M'], x: 0, y: 0 });
  o.sim.ilerle(300);
  assert.ok(hm.durum.surpriz);
  // ördek, balon, top da masadayken yenilenebilir
  hm.durum.ordek = { x: 0, y: 0, no: 1 };
  const yeni = new HostOda({ oyuncuId: 'H', saat: () => 0, zamanla: () => {}, durum: kopya(hm.durum) });
  assert.equal(yeni.host.durum.surpriz, null);
  assert.equal(yeni.host.durum.ordek, null);
  assert.equal(yeni.durum.surpriz, null);
});

test('bitiş balonları: yapboz bitince (tekrardan sonra) yükselir, dokunan el patlatır, sonra gider; iki ekranda aynı', async () => {
  const { bitisBalonYeri } = await import('../js/cekirdek/surpriz-balon.js');
  const { balonGorunen } = await import('../js/cekirdek/balon.js');
  const o = kur(5153, 12);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(8);
  const d = hm.durum;
  const kayit = olayKaydi(hm);
  // yapbozu bitir
  hm.olay({ tip: 'yerlestir', gruplar: Object.keys(d.gruplar).map(Number) });
  if (d.asama !== 'bitti') hm.olay({ tip: 'asama', asama: 'bitti' });
  o.sim.ilerle(1000);
  assert.equal(d.asama, 'bitti');
  assert.equal(d.surpriz, null, 'tekrardan önce geldi');
  o.sim.ilerle(30000);
  const bas = kayit.find((x) => x.tip === 'surpriz' && x.ad === 'bitisBalon' && x.h === 'bas');
  assert.ok(bas, 'balonlar gelmedi');
  assert.equal(bas.balonlar.length, SP.bitisBalon.adet);
  assert.deepEqual(o.misafir.durum.surpriz, d.surpriz);
  // ilk balon yükselmişken üstüne el
  const t0 = hm.bitisBalon.bas;
  const b0 = bas.balonlar[0];
  o.sim.ilerle(Math.max(0, t0 + b0.gecik + b0.yukselme - o.sim.saat()));
  const p = bitisBalonYeri(b0, o.sim.saat() - t0);
  const g = balonGorunen(p, d.yapboz.s);
  o.misafir.oturum.elHareket(g.x - 300, g.y);
  o.sim.ilerle(200);
  for (let i = 1; i <= 10; i++) {
    const pp = balonGorunen(bitisBalonYeri(b0, o.sim.saat() - t0), d.yapboz.s);
    o.misafir.oturum.elHareket(pp.x - 300 + 30 * i, pp.y);
    o.sim.ilerle(40);
  }
  o.sim.ilerle(300);
  const pat = kayit.filter((x) => x.tip === 'surpriz' && x.h === 'pat');
  assert.ok(pat.some((x) => x.i === 0 && x.o === 'M'), `patlamadı: ${JSON.stringify(pat)}`);
  // aynı balon iki kez patlamaz
  assert.equal(pat.filter((x) => x.i === 0).length, 1);
  o.sim.ilerle(SP.bitisBalon.omur + 8000);
  assert.equal(d.surpriz, null, 'gitmedi');
  assert.equal(o.misafir.durum.surpriz, null);
  // yeni yapbozda kalmaz
  ozetlerAyni(o, 'balonlardan sonra');
});

test('yavrular: ördek bir yapbozda birkaç kez sıkılınca bir kez yavrular çıkar, yürüyüp gider', () => {
  const o = kur(5154, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(11);
  const d = hm.durum;
  const kayit = olayKaydi(hm);
  hm.ordekGetir(true);
  o.sim.ilerle(1000);
  const Y = SP.yavrular;
  for (let i = 0; i < Y.kac - 1; i++) {
    o.misafir.oturum.istekGonder({ tur: 'ordek', h: 'sik' });
    o.sim.ilerle(500);
  }
  assert.equal(d.surpriz, null, 'erken çıktı');
  o.misafir.oturum.istekGonder({ tur: 'ordek', h: 'sik' });
  o.sim.ilerle(500);
  const bas = kayit.find((x) => x.tip === 'surpriz' && x.ad === 'yavrular' && x.h === 'bas');
  assert.ok(bas, 'yavrular çıkmadı');
  assert.equal(bas.n, Y.adet);
  assert.deepEqual(o.misafir.durum.surpriz, d.surpriz);
  o.sim.ilerle(20000);
  assert.equal(d.surpriz, null, 'gitmedi');
  for (let i = 0; i < 2 * Y.kac; i++) {
    o.misafir.oturum.istekGonder({ tur: 'ordek', h: 'sik' });
    o.sim.ilerle(500);
  }
  assert.equal(kayit.filter((x) => x.tip === 'surpriz' && x.ad === 'yavrular' && x.h === 'bas').length, 1, 'ikinci kez çıktı');
  ozetlerAyni(o, 'yavrulardan sonra');
});

test('kullanılmayan top giderken bir lastik ördek ateşler (yapbozda bir kez); kullanılan top ateşlemez', () => {
  const o = kur(5155, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(12);
  const d = hm.durum;
  const kayit = olayKaydi(hm);
  hm.topGetir(true);
  o.sim.ilerle(AYARLAR.top.omur + 500);
  const at = kayit.find((x) => x.tip === 'top' && x.h === 'ordekAt');
  assert.ok(at, 'ördek atmadı');
  o.sim.ilerle(SP.topOrdek.sure + 1500);
  assert.equal(d.top, null, 'top gitmedi');
  assert.ok(d.ordek, 'ördek masada değil');
  assert.equal(d.ordek.x, at.x);
  assert.deepEqual(o.misafir.durum.ordek, d.ordek);
  const m = d.yapboz.masa;
  assert.ok(d.ordek.x > m.x && d.ordek.x < m.x + m.w && d.ordek.y > m.y && d.ordek.y < m.y + m.h, 'ördek masanın dışında');
  hm.ordekGit();
  o.sim.ilerle(2000);
  hm.topGetir(true);
  o.sim.ilerle(AYARLAR.top.omur + SP.topOrdek.sure + 2000);
  assert.equal(kayit.filter((x) => x.tip === 'top' && x.h === 'ordekAt').length, 1, 'ikinci kez attı');
  assert.equal(d.top, null);
  ozetlerAyni(o, 'top ördekten sonra');
});

test('kaplumbağa muz kabuğuna basınca kabuğuna çekilip kayar, sonra çıkar; kabuk gider', () => {
  const o = kur(5156, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(13);
  const d = hm.durum;
  const kayit = olayKaydi(hm);
  hm.sinekGetir(true, 'kaplumbaga');
  o.sim.ilerle(6000);
  const sn = hm.sinek;
  assert.ok(sn, 'kaplumbağa gelmedi');
  // kabuk tam önüne konur: bir sonraki yürüyüşünün yolu kabuktan geçsin diye host'un yer seçimine kabuğu verelim
  const ilk = hm.sinekYeri.bind(hm);
  const s = d.yapboz.s;
  const k = { x: Math.round(sn.x + 1.2 * s), y: Math.round(sn.y) };
  o.host.oturum.elHareket(k.x + 8 * s, k.y + 8 * s);
  o.sim.ilerle(300);
  hm.olay({ tip: 'muz', h: 'koy', no: 77, o: 'M', x: k.x, y: k.y, a: 0 });
  hm.sinekYeri = (sn2, a, b, c) => (sn2.tur === 'kaplumbaga' && !sn2.muzHedef ? { x: k.x + 1.5 * s, y: k.y } : ilk(sn2, a, b, c));
  o.sim.ilerle(30000);
  const kay = kayit.find((x) => x.tip === 'sinek' && x.h === 'kay');
  assert.ok(kay, 'kaymadı');
  assert.ok(kayit.some((x) => x.tip === 'muz' && x.h === 'kaydi' && x.kaplumbaga), 'kabuk gitmedi');
  assert.equal(d.muzlar[77], undefined);
  assert.ok(kayit.findIndex((x) => x.tip === 'sinek' && x.h === 'cik') > kayit.indexOf(kay), 'kabuğundan çıkmadı');
  ozetlerAyni(o, 'kaplumbağa kayınca');
});

test('uğur böceği elden inince bir parçaya, sonra onun gerçek komşusuna yürür', () => {
  const o = kur(5157, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(14);
  const d = hm.durum;
  const yb = d.yapboz;
  const kayit = olayKaydi(hm);
  hm.sinekGetir(true, 'ugur');
  o.sim.ilerle(3000);
  const sn = hm.sinek;
  assert.ok(sn);
  hm.eldenKalk(sn, 'H');
  o.sim.ilerle(100);
  assert.ok(sn.ipucu, 'ipucu yolu yok');
  const kac = kayit.filter((x) => x.tip === 'sinek' && x.h === 'kac').pop();
  const b = { ...sn.ipucu };
  // A ve B'nin altındaki parçalar komşu
  const altta = (x, y) => {
    for (const g of Object.values(d.gruplar)) for (const pid of g.p) {
      const hx = (pid % yb.sutun) * yb.pw + yb.pw / 2;
      const hy = Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
      const a = (((g.a || 0) % 4) + 4) % 4;
      const [rx, ry] = a === 0 ? [hx, hy] : a === 1 ? [-hy, hx] : a === 2 ? [-hx, -hy] : [hy, -hx];
      if (Math.hypot(g.x + rx - x, g.y + ry - y) < 2) return pid;
    }
    return null;
  };
  const pa = altta(kac.x, kac.y);
  const pb = altta(b.x, b.y);
  assert.ok(pa !== null && pb !== null, 'parçaların ortasına gitmedi');
  assert.ok(Math.abs(pa - pb) === 1 || Math.abs(pa - pb) === yb.sutun, `komşu değil: ${pa} ${pb}`);
  o.sim.ilerle(20000);
  const yuru = kayit.find((x) => x.tip === 'sinek' && x.h === 'yuru' && x.x === b.x && x.y === b.y);
  assert.ok(yuru, 'komşuya yürümedi');
});
