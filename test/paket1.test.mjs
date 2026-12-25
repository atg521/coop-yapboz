// 3. aşama, 1. paket: beşlik ve dürtme (iki boş el), fırlatma, masa sarsılması.
// Sahte ağ, sanal saat, 150 ms ± 50 ms gecikme. Kararlar host'ta; iki ekranda aynı durum.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni, serbestGruplar } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { dondur, grupOrtasi } from '../js/cekirdek/durum.js';
import { Oturum } from '../js/cekirdek/istemci.js';

const E = AYARLAR.eller;
const F = AYARLAR.firlatma;
const S = AYARLAR.sarsinti;
// beşlik oyunda kapalı (ayarlar.js); bu dosya kodunu açıp yoklar, kapalı hâlini ayrı bir test
E.beslikAcik = true;

function elBoyuAyarla(o) {
  const L = o.host.host.durum.yapboz.s * 0.8;
  for (const oda of [o.host, o.misafir]) {
    oda.elEk.b = L;
    oda.oturum.elBoyu = L;
  }
  return L;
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

function parcaOrtasi(d, gid) {
  const yb = d.yapboz;
  const g = d.gruplar[gid];
  const pid = g.p[0];
  const [x, y] = dondur(g.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
  return { x: x + g.x, y: y + g.y };
}

function grupMerkezi(d, gid) {
  const g = d.gruplar[gid];
  const [cx, cy] = grupOrtasi(d.yapboz, g);
  const [rx, ry] = dondur(g.a || 0, cx, cy);
  return { x: g.x + rx, y: g.y + ry };
}

function tutOrtadan(oda, gid) {
  const p = parcaOrtasi(oda.durum, gid);
  oda.oturum.elHareket(p.x, p.y);
  return oda.oturum.tut(gid, p.x, p.y);
}

// eli a'dan b'ye hızla (dünya/sn) götür, 8 ms adımlarla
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

// bas: kayıtta bakılacak ilk sıra (verilmezse şimdiden sonrası)
function bekleOlay(o, kayit, tip, sure = 1500, bas = kayit.length) {
  for (let t = 0; t < sure; t += 20) {
    o.sim.ilerle(20);
    const v = kayit.slice(bas).find((x) => x.tip === tip);
    if (v) return v;
  }
  return null;
}

// masanın ortasında, parçalardan uzak iki nokta (tahtanın üstü boş)
function bosNoktalar(d) {
  const yb = d.yapboz;
  return { a: { x: yb.gen * 0.3, y: yb.yuk * 0.5 }, b: { x: yb.gen * 0.7, y: yb.yuk * 0.5 } };
}

test('beşlik: iki boş el hızla buluşunca beşlik, çarpma yok; durum iki ekranda aynı', () => {
  const o = kur(71, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const { a, b } = bosNoktalar(d);
  // host eli b'de durur, misafir a'dan hızla gelir
  o.host.oturum.elHareket(b.x, b.y);
  o.misafir.oturum.elHareket(a.x, a.y);
  o.sim.ilerle(800);
  const bas = kayit.length;
  eliGotur(o, o.misafir, a, { x: b.x - L * 0.2, y: b.y }, L * 20);
  const bes = bekleOlay(o, kayit, 'beslik', 1500, bas);
  assert.ok(bes, `beşlik olmadı: ${kayit.map((x) => x.tip).join(',')}`);
  assert.deepEqual([...bes.o].sort(), ['H', 'M']);
  assert.ok(!kayit.some((x) => x.tip === 'carpma' || x.tip === 'durtme'), 'beşlikle birlikte çarpma ya da dürtme olmamalı');
  o.sim.ilerle(800);
  ozetlerAyni(o, 'beşlik sonrası');
  // iki ekran da olayı aldı (misafirin dinleyicisi)
});

test('beşlik: iki el birbirine doğru gelince de olur; bekleme süresi içinde ikinci kez olmaz', () => {
  const o = kur(72, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const { a, b } = bosNoktalar(d);
  o.host.oturum.elHareket(b.x, b.y);
  o.misafir.oturum.elHareket(a.x, a.y);
  o.sim.ilerle(800);
  // ikisi birden ortaya doğru, her biri 5 el boyu/sn: yaklaşma 10 el boyu/sn
  const orta = { x: (a.x + b.x) / 2, y: a.y };
  const L2 = Math.hypot(b.x - a.x, 0) / 2;
  const bas = kayit.length;
  const sure = (L2 / (L * 5)) * 1000;
  const adim = Math.ceil(sure / 8);
  for (let i = 1; i <= adim; i++) {
    const k = i / adim;
    o.misafir.oturum.elHareket(a.x + (orta.x - L * 0.15 - a.x) * k, a.y);
    o.host.oturum.elHareket(b.x + (orta.x + L * 0.15 - b.x) * k, b.y);
    o.sim.ilerle(sure / adim);
  }
  assert.ok(bekleOlay(o, kayit, 'beslik', 1500, bas), `beşlik olmadı: ${kayit.map((x) => x.tip).join(',')}`);
  // hemen ayrılıp tekrar çarpışırlar: bekleme süresi dolmadan ikinci beşlik yok
  const say = () => kayit.filter((x) => x.tip === 'beslik').length;
  const ilk = say();
  eliGotur(o, o.misafir, o.misafir.oturum.el, { x: a.x, y: a.y }, L * 20);
  eliGotur(o, o.misafir, o.misafir.oturum.el, { x: orta.x + L * 0.1, y: a.y }, L * 20);
  o.sim.ilerle(300);
  assert.equal(say(), ilk, 'bekleme süresinde ikinci beşlik oldu');
  ozetlerAyni(o);
});

test('beşlik kapalıyken (oyundaki ayar) iki boş el hızla buluşunca beşlik olmaz, dürtme olur', () => {
  E.beslikAcik = false;
  try {
    const o = kur(71, 60);
    o.sim.ilerle(1500);
    const L = elBoyuAyarla(o);
    const kayit = olayKaydi(o);
    const { a, b } = bosNoktalar(o.host.host.durum);
    o.host.oturum.elHareket(b.x, b.y);
    o.misafir.oturum.elHareket(a.x, a.y);
    o.sim.ilerle(800);
    const bas = kayit.length;
    eliGotur(o, o.misafir, a, { x: b.x - L * 0.2, y: b.y }, L * 20);
    const du = bekleOlay(o, kayit, 'durtme', 1500, bas);
    assert.ok(du, `dürtme olmadı: ${kayit.map((x) => x.tip).join(',')}`);
    assert.ok(!kayit.some((x) => x.tip === 'beslik' || x.tip === 'carpma'), kayit.map((x) => x.tip).join(','));
    o.sim.ilerle(800);
    ozetlerAyni(o, 'dürtme sonrası');
  } finally {
    E.beslikAcik = true;
  }
});

test('dürtme: boş el yavaşça değince dürtme olur, beşlik olmaz; sürekli değmek tekrar dürtmez', () => {
  const o = kur(73, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const { a, b } = bosNoktalar(d);
  o.host.oturum.elHareket(b.x, b.y);
  o.misafir.oturum.elHareket(a.x, a.y);
  o.sim.ilerle(800);
  // önce yaklaş (temas dışı), sonra yavaşça değ: 3 el boyu/sn
  eliGotur(o, o.misafir, a, { x: b.x - L * 1.2, y: b.y }, L * 20);
  o.sim.ilerle(400);
  const bas = kayit.length;
  eliGotur(o, o.misafir, o.misafir.oturum.el, { x: b.x - L * 0.3, y: b.y }, L * 3);
  const dur = bekleOlay(o, kayit, 'durtme', 1500, bas);
  assert.ok(dur, `dürtme olmadı: ${kayit.map((x) => x.tip).join(',')}`);
  assert.equal(dur.o, 'M');
  assert.equal(dur.h, 'H');
  assert.ok(!kayit.some((x) => x.tip === 'beslik'), 'yavaş değmede beşlik olmamalı');
  // değerken biraz kıpırdamak yeni dürtme saymaz (temas başlarken sayılır)
  const say = () => kayit.filter((x) => x.tip === 'durtme').length;
  const n = say();
  for (let i = 0; i < 20; i++) {
    o.misafir.oturum.elHareket(b.x - L * 0.3 + (i % 2) * L * 0.05, b.y);
    o.sim.ilerle(60);
  }
  assert.equal(say(), n, 'değmeye devam ederken yine dürtme oldu');
  ozetlerAyni(o);
});

test('beşlik ile çarpma karışmaz: karşı el parça tutuyorsa hızlı gelen el parçasını düşürür, beşlik olmaz', () => {
  const o = kur(74, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const g = serbestGruplar(d)[3];
  assert.ok(tutOrtadan(o.host, g));
  o.sim.ilerle(600);
  const h = o.host.oturum.el;
  const bas = { x: h.x - L * 6, y: h.y };
  o.misafir.oturum.elHareket(bas.x, bas.y);
  o.sim.ilerle(800);
  const ilk = kayit.length;
  eliGotur(o, o.misafir, bas, { x: h.x - L * 0.1, y: h.y }, L * 25);
  assert.ok(bekleOlay(o, kayit, 'carpma', 1500, ilk), `çarpma olmadı: ${kayit.map((x) => x.tip).join(',')}`);
  assert.ok(!kayit.some((x) => x.tip === 'beslik' || x.tip === 'durtme'));
  o.sim.ilerle(800);
  ozetlerAyni(o);
});

test('fırlatma: hızla bırakılan parça bırakıldığı yönde kayar, masada kalır, sonra tutulabilir', () => {
  const o = kur(75, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const g = serbestGruplar(d).find((k) => d.gruplar[k].p.length === 1);
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(600);
  // masanın sol kenarından sağa doğru, 25 el boyu/sn
  const el = o.misafir.oturum.el;
  const m = yb.masa;
  const bas = { x: m.x + m.w * 0.15, y: m.y + m.h * 0.85 };
  eliGotur(o, o.misafir, el, bas, L * 10);
  o.sim.ilerle(300);
  const son = { x: bas.x + L * 3, y: bas.y };
  eliGotur(o, o.misafir, bas, son, L * 25);
  const yer = o.misafir.oturum.birak();
  const b = bekleOlay(o, kayit, 'birakildi');
  assert.ok(b && b.firlat, `fırlatılmadı: ${JSON.stringify(b)}`);
  assert.ok(b.hx > yer.x + yb.s * F.enAzYol * 0.9, `sağa kaymadı: ${b.hx} / ${yer.x}`);
  assert.ok(Math.abs(b.hy - yer.y) < yb.s * 0.2, 'yön sapmış');
  assert.ok(b.hx - yer.x <= yb.s * F.enCokYol + 1e-6, 'çok uzağa gitti');
  assert.ok(b.firlat.sure > 0 && b.firlat.sure <= F.enCokSure);
  o.sim.ilerle(800);
  ozetlerAyni(o, 'fırlatma sonrası');
  // masada, kenar payıyla
  const hm = o.host.host;
  assert.ok(hm.masadaMi(hm.grupKutusu(d.gruplar[b.hedef]), d.gruplar[b.hedef].x, d.gruplar[b.hedef].y), 'masadan çıktı');
  // host durduğu yerden tutabilir
  assert.ok(tutOrtadan(o.host, b.hedef), 'fırlatılan parça tutulamadı');
  o.sim.ilerle(600);
  assert.equal(d.gruplar[b.hedef].t, 'H');
});

test('fırlatma: dikkatli bırakmada (durup bırakma, yavaş hareket) kaymaz', () => {
  const o = kur(76, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const m = yb.masa;
  const tekler = serbestGruplar(d).filter((k) => d.gruplar[k].p.length === 1);
  // 1) hızlı götürüp durup bırakmak
  let g = tekler[0];
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(600);
  const bas = { x: m.x + m.w * 0.2, y: m.y + m.h * 0.9 };
  eliGotur(o, o.misafir, o.misafir.oturum.el, bas, L * 10);
  eliGotur(o, o.misafir, bas, { x: bas.x + L * 3, y: bas.y }, L * 30);
  o.sim.ilerle(150); // durdu
  let yer = o.misafir.oturum.birak();
  let b = bekleOlay(o, kayit, 'birakildi');
  assert.ok(b && !b.firlat, 'durup bırakınca kaydı');
  assert.ok(Math.abs(d.gruplar[b.hedef].x - yer.x) < 1e-6 || b.birlesen.length > 1);
  // 2) eşiğin altında giderken bırakmak (8 el boyu/sn)
  g = tekler[1];
  o.sim.ilerle(500);
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(600);
  eliGotur(o, o.misafir, o.misafir.oturum.el, bas, L * 10);
  o.sim.ilerle(200);
  eliGotur(o, o.misafir, bas, { x: bas.x + L * 2, y: bas.y }, L * 8);
  yer = o.misafir.oturum.birak();
  b = bekleOlay(o, kayit, 'birakildi');
  assert.ok(b && !b.firlat, `eşik altında kaydı: ${JSON.stringify(b && b.firlat)}`);
  // 3) host da aynı kural: tutup ışınlanır gibi taşıyıp bırakmak kaydırmaz
  g = tekler[2];
  assert.ok(tutOrtadan(o.host, g));
  o.sim.ilerle(300);
  o.host.oturum.elHareket(bas.x, bas.y - yb.s * 2);
  const ilk = kayit.length;
  o.host.oturum.birak();
  b = bekleOlay(o, kayit, 'birakildi', 1500, ilk);
  assert.ok(b && !b.firlat, 'ışınlanmada kaydı');
  o.sim.ilerle(800);
  ozetlerAyni(o);
});

test('fırlatma: bırakıldığı yerde oturacak ya da birleşecek parça hızlı bırakılsa da kaymaz', () => {
  const o = kur(84, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const g = serbestGruplar(d).find((k) => d.gruplar[k].p.length === 1 && !d.gruplar[k].a);
  assert.ok(g !== undefined);
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(600);
  // doğru yer: öteleme 0; el = tutma noktası
  const t = o.misafir.oturum.tutma;
  const hedef = { x: t.ox, y: t.oy };
  eliGotur(o, o.misafir, o.misafir.oturum.el, { x: hedef.x - L * 3, y: hedef.y }, L * 10);
  o.sim.ilerle(200);
  eliGotur(o, o.misafir, o.misafir.oturum.el, hedef, L * 30);
  const ilk = kayit.length;
  o.misafir.oturum.birak();
  const b = bekleOlay(o, kayit, 'birakildi', 1500, ilk);
  assert.ok(b && !b.firlat && b.oturdu, `oturmadı ya da kaydı: ${JSON.stringify(b)}`);
  void yb;
  o.sim.ilerle(600);
  ozetlerAyni(o);
});

test('fırlatma: duvara doğru atılan parça masa kenarında durur; büyük grup ve iki elle tutulan grup kaymaz', () => {
  const o = kur(77, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const m = yb.masa;
  const g = serbestGruplar(d).find((k) => d.gruplar[k].p.length === 1);
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(600);
  const bas = { x: m.x + m.w * 0.5, y: m.y + yb.s * 1.2 };
  eliGotur(o, o.misafir, o.misafir.oturum.el, { x: bas.x, y: bas.y + yb.s * 2 }, L * 10);
  o.sim.ilerle(200);
  // yukarı, masanın üst kenarına doğru, çok hızlı
  eliGotur(o, o.misafir, o.misafir.oturum.el, bas, L * 60);
  o.misafir.oturum.birak();
  const b = bekleOlay(o, kayit, 'birakildi');
  assert.ok(b, 'bırakılmadı');
  const hm = o.host.host;
  const gr = d.gruplar[b.hedef];
  assert.ok(hm.masadaMi(hm.grupKutusu(gr), gr.x, gr.y), `masadan çıktı: ${JSON.stringify([gr.x, gr.y, m])}`);
  o.sim.ilerle(800);
  ozetlerAyni(o);
  // enCokParca'dan büyük grup hızla bırakılınca kaymaz
  const buyuk = buyukGrupKur(o, F.enCokParca + 2);
  o.sim.ilerle(800);
  assert.ok(tutOrtadan(o.misafir, buyuk));
  o.sim.ilerle(600);
  let ilk = kayit.length;
  eliGotur(o, o.misafir, o.misafir.oturum.el, { x: o.misafir.oturum.el.x + L * 3, y: o.misafir.oturum.el.y }, L * 30);
  o.misafir.oturum.birak();
  let bb = bekleOlay(o, kayit, 'birakildi', 1500, ilk);
  assert.ok(bb && !bb.firlat, 'büyük grup kaydı');
  // iki elle tutulan grup: biri hızla bırakınca kaymaz, öbür elde kalır
  const tek = serbestGruplar(d).find((k) => d.gruplar[k].p.length === 1);
  assert.ok(tutOrtadan(o.host, tek));
  o.sim.ilerle(600);
  assert.ok(tutOrtadan(o.misafir, tek));
  o.sim.ilerle(600);
  assert.equal(d.gruplar[tek].t2, 'M');
  ilk = kayit.length;
  eliGotur(o, o.misafir, o.misafir.oturum.el, { x: o.misafir.oturum.el.x + L * 0.3, y: o.misafir.oturum.el.y }, L * 30);
  o.misafir.oturum.birak();
  o.sim.ilerle(800);
  assert.ok(!kayit.slice(ilk).some((x) => x.firlat), 'iki elle tutulan grup kaydı');
  assert.equal(d.gruplar[tek].t, 'H', 'grup öbür elde kalmalı');
  ozetlerAyni(o);
});

test('fırlatma: oturmuş parçaların üstünde durmaz (biraz ileri ya da geri kayar)', () => {
  const o = kur(78, 60);
  o.sim.ilerle(1500);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const hm = o.host.host;
  // tahtanın orta satırını oturmuş say (yalnız host durumunda; bu bir birim testi)
  const satir = Math.floor(yb.satir / 2);
  for (let c = 0; c < yb.sutun; c++) for (let r = satir - 1; r <= satir + 1; r++) d.gruplar[d.parcaGrup[r * yb.sutun + c]].o = true;
  const g = Object.keys(d.gruplar).map(Number).find((k) => !d.gruplar[k].o);
  const gr = d.gruplar[g];
  // grubu tahtanın üstüne, oturmuş satırın üstünde duracak şekilde kaydıralım
  const [cx, cy] = grupOrtasi(yb, gr);
  const [rx, ry] = dondur(gr.a || 0, cx, cy);
  const x0 = yb.gen * 0.5 - rx;
  const y0 = (satir - 3) * yb.ph + yb.ph / 2 - ry;
  // aşağı doğru, tam oturmuş satırın ortasında duracak kadar
  const yol = 3 * yb.ph;
  const son = hm.kaymaSonu(gr, x0, y0, 0, 1, yol);
  assert.ok(!hm.oturmusUstunde(gr, son.x, son.y), `oturmuş parçanın üstünde durdu: ${JSON.stringify(son)}`);
  assert.ok(Math.abs(son.x - x0) < 0.01, 'yan kaydı');
  assert.ok(son.y > y0, 'hiç gitmedi');
});

// misafirin tuttuğu, en az n parçalık büyük bir grup kur (host olaylarıyla; iki tarafa da gider)
function buyukGrupKur(o, n) {
  const hm = o.host.host;
  const d = hm.durum;
  const yb = d.yapboz;
  const ids = [];
  for (let r = 0; r < yb.satir && ids.length < n; r++) for (let c = 0; c < Math.min(yb.sutun, 5); c++) if (ids.length < n) ids.push(r * yb.sutun + c);
  const m = yb.masa;
  // tahtanın solunda, masanın boş kenarına (grubun sol üst köşesi masanın sol üstünde)
  const hedef = ids[0];
  hm.olay({ tip: 'birakildi', g: hedef, hedef, hx: m.x + yb.s * 0.6, hy: m.y + yb.s * 0.6, birlesen: ids.map((p) => d.parcaGrup[p]).sort((a, b) => a - b), oturdu: false });
  return d.parcaGrup[ids[0]];
}

test('masa sarsılması: büyük grup hızla bırakılınca yakındaki gevşek küçük parçalar biraz kayar; oturmuşlar ve tutulanlar oynamaz', () => {
  const o = kur(79, 100);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const g = buyukGrupKur(o, S.enAzParca);
  o.sim.ilerle(800);
  assert.ok(d.gruplar[g].p.length >= S.enAzParca);
  // bir küçük grubu oturmuş say: oynamamalı (host olayı, iki tarafa gider)
  const tekler = serbestGruplar(d).filter((k) => d.gruplar[k].p.length === 1);
  // host bir parçayı tutsun: oynamamalı
  const tutulan = tekler[0];
  assert.ok(tutOrtadan(o.host, tutulan));
  o.sim.ilerle(600);
  // büyük grubu misafir tutar, gevşek parçaların arasına götürür, hızla bırakır
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(600);
  // gevşek parçaların çok olduğu yer: tahtanın sol altı (masa)
  const mer = grupMerkezi(d, tekler[5]);
  const el = o.misafir.oturum.el;
  const kayik = { x: mer.x - (grupMerkezi(d, g).x - el.x), y: mer.y - (grupMerkezi(d, g).y - el.y) };
  eliGotur(o, o.misafir, el, { x: kayik.x - L * 2, y: kayik.y }, L * 4);
  o.sim.ilerle(200);
  const onceYer = {};
  for (const [k, gg] of Object.entries(d.gruplar)) onceYer[k] = { x: gg.x, y: gg.y, o: gg.o, t: gg.t, n: gg.p.length };
  const oturanOnce = Object.values(d.gruplar).filter((x) => x.o).reduce((t, x) => t + x.p.length, 0);
  eliGotur(o, o.misafir, o.misafir.oturum.el, kayik, L * 12);
  o.misafir.oturum.birak();
  const sr = bekleOlay(o, kayit, 'sarsinti');
  assert.ok(sr, `sarsılma olmadı: ${kayit.slice(-5).map((x) => x.tip).join(',')}`);
  assert.ok(sr.kaymalar.length > 0, 'hiç parça kaymadı');
  for (const k of sr.kaymalar) {
    const once = onceYer[k.g];
    assert.ok(once, `olmayan grup kaydı: ${k.g}`);
    assert.ok(!once.o, 'oturmuş grup oynadı');
    assert.equal(once.t, null, 'tutulan grup oynadı');
    assert.ok(once.n <= S.enCokGrup, 'büyük grup oynadı');
    // altında kalan parça kenara itilir (en çok enCokItme), ötekiler en çok kayma kadar
    assert.ok(Math.hypot(k.x - once.x, k.y - once.y) <= Math.max(S.kayma, S.enCokItme + 0.25) * yb.s + 1e-6, 'çok kaydı');
    const hm = o.host.host;
    assert.ok(hm.masadaMi(hm.grupKutusu(d.gruplar[k.g]), k.x, k.y), 'masadan çıktı');
  }
  assert.ok(!sr.kaymalar.some((k) => k.g === tutulan), 'tutulan parça kaydı');
  assert.ok(sr.kaymalar.some((k) => Math.hypot(k.x - onceYer[k.g].x, k.y - onceYer[k.g].y) > S.kayma * yb.s), 'altta kalan parça itilmedi');
  // bırakılan grubun altında gevşek küçük parça kalmadı
  const hm0 = o.host.host;
  const darbe = hm0.parcaOrtalari(d.gruplar[g], d.gruplar[g].x, d.gruplar[g].y);
  for (const k of serbestGruplar(d)) {
    const gg = d.gruplar[k];
    if (k === g || gg.t !== null || gg.p.length > S.enCokGrup) continue;
    const m0 = grupMerkezi(d, k);
    const l = Math.min(...darbe.map((p) => Math.hypot(p.x - m0.x, p.y - m0.y)));
    assert.ok(l >= 0.6 * yb.s, `${k} grubun altında kaldı (${(l / yb.s).toFixed(2)} parça boyu)`);
  }
  // ilerleme azalmaz
  const oturanSonra = Object.values(d.gruplar).filter((x) => x.o).reduce((t, x) => t + x.p.length, 0);
  assert.ok(oturanSonra >= oturanOnce);
  o.sim.ilerle(800);
  ozetlerAyni(o, 'sarsılma sonrası');
  // bekleme: hemen tekrar hızla bırakmak sarsmaz
  assert.ok(tutOrtadan(o.misafir, d.parcaGrup[d.gruplar[g] ? d.gruplar[g].p[0] : 0]));
  o.sim.ilerle(600);
  const say = kayit.filter((x) => x.tip === 'sarsinti').length;
  eliGotur(o, o.misafir, o.misafir.oturum.el, { x: o.misafir.oturum.el.x + L * 3, y: o.misafir.oturum.el.y }, L * 12);
  o.misafir.oturum.birak();
  o.sim.ilerle(800);
  assert.equal(kayit.filter((x) => x.tip === 'sarsinti').length, say, 'bekleme süresinde yine sarsıldı');
});

test('masa sarsılması: kayan parçalar birbirinin üstüne yığılmaz', () => {
  // aynı kurulumu birkaç tohumla dene: kayma sonrası çok yakın (üst üste) gevşek parça çifti artmaz
  for (const tohum of [81, 82, 83]) {
    const o = kur(tohum, 100);
    o.sim.ilerle(1500);
    const L = elBoyuAyarla(o);
    const kayit = olayKaydi(o);
    const d = o.host.host.durum;
    const yb = d.yapboz;
    const g = buyukGrupKur(o, S.enAzParca + 4);
    o.sim.ilerle(800);
    assert.ok(tutOrtadan(o.misafir, g));
    o.sim.ilerle(600);
    const tekler = serbestGruplar(d).filter((k) => d.gruplar[k].p.length === 1);
    const mer = grupMerkezi(d, tekler[tohum % tekler.length]);
    const el = o.misafir.oturum.el;
    const gm = grupMerkezi(d, g);
    const hedef = { x: mer.x - (gm.x - el.x), y: mer.y - (gm.y - el.y) };
    eliGotur(o, o.misafir, el, { x: hedef.x, y: hedef.y - L * 2 }, L * 4);
    o.sim.ilerle(200);
    const ustUste = () => {
      const ortalar = serbestGruplar(d)
        .filter((k) => d.gruplar[k].p.length <= S.enCokGrup && d.gruplar[k].t === null)
        .map((k) => grupMerkezi(d, k));
      let n = 0;
      for (let i = 0; i < ortalar.length; i++) for (let j = i + 1; j < ortalar.length; j++) if (Math.hypot(ortalar[i].x - ortalar[j].x, ortalar[i].y - ortalar[j].y) < yb.s * 0.4) n++;
      return n;
    };
    const once = ustUste();
    eliGotur(o, o.misafir, o.misafir.oturum.el, hedef, L * 12);
    o.misafir.oturum.birak();
    const sr = bekleOlay(o, kayit, 'sarsinti');
    assert.ok(sr, `${tohum}: sarsılma olmadı`);
    o.sim.ilerle(600);
    assert.ok(ustUste() <= once, `${tohum}: üst üste gelen parça arttı ${once} -> ${ustUste()}`);
    ozetlerAyni(o);
  }
});

test('bırakma hızı: imleç örneklerinden ölçülür; durduysa, az örnekte ya da sıçramada sıfır', () => {
  let t = 0;
  const ot = new Oturum({ oyuncuId: 'A', gonder: () => {}, yerelSaat: () => t });
  ot.elBoyu = 50;
  // 8 ms adımla 1000 birim/sn
  for (let i = 0; i < 12; i++) {
    ot.elHareket(i * 8, 0);
    t += 8;
  }
  t -= 8;
  let h = ot.birakmaHizi();
  assert.ok(Math.abs(h.vx - 1000) < 1 && Math.abs(h.vy) < 1e-9, JSON.stringify(h));
  // 80 ms durdu
  t += 80;
  h = ot.birakmaHizi();
  assert.deepEqual(h, { vx: 0, vy: 0 });
  // iki örnek (ışınlanma)
  t += 500;
  ot.elHareket(0, 0);
  ot.elHareket(500, 0);
  h = ot.birakmaHizi();
  assert.deepEqual(h, { vx: 0, vy: 0 });
  // hızlı hareket ama son örnek büyük bir sıçrama: sıçramadan sonrası tek örnek, sıfır
  t += 500;
  for (let i = 0; i < 10; i++) {
    ot.elHareket(i * 8, 0);
    t += 8;
  }
  ot.elHareket(2000, 0);
  h = ot.birakmaHizi();
  assert.deepEqual(h, { vx: 0, vy: 0 });
  // yavaş cihaz: saniyede 30 örnek de yeter
  t += 500;
  for (let i = 0; i < 4; i++) {
    ot.elHareket(i * 33, 0);
    t += 33;
  }
  t -= 33;
  h = ot.birakmaHizi();
  assert.ok(Math.abs(h.vx - 1000) < 1, `30 Hz: ${JSON.stringify(h)}`);
});
