// 3. aşama, 3. paket: parçaları ayır, avuçla süpürme, el ele, parça saklama, sinek.
// Sahte ağ, sanal saat, 150 ms ± 50 ms gecikme. Kararlar host'ta; iki ekranda aynı durum.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni, serbestGruplar } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { dondur, grupOrtasi, kopya } from '../js/cekirdek/durum.js';
import { HostOda } from '../js/ag/oda.js';
import { rastgeleUret } from '../js/cekirdek/rastgele.js';

const AY = AYARLAR.ayir;
const EE = AYARLAR.elele;
const SK = AYARLAR.saklama;
const SN = AYARLAR.sinek;
// bu dosya karasineğin kurallarını yoklar (vurulma, yürüme): oyunda şu an kelebek geliyor
SN.tur = 'karasinek';
// el ele ve saklama oyunda kapalı (ayarlar.js); bu dosya kodlarını açıp yoklar, kapalı hâlini en sondaki test
EE.acik = true;
// eski el ele (yan yana bekleyen iki boş el) yeni avuç açmayla birlikte çalışmaz; bu dosya eskisini yoklar
EE.avuc = false;
SK.acik = true;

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

function ortasi(d, gid) {
  const yb = d.yapboz;
  const g = d.gruplar[gid];
  const [cx, cy] = grupOrtasi(yb, g);
  const [x, y] = dondur(g.a || 0, cx, cy);
  return { x: x + g.x, y: y + g.y };
}

function parcaOrtalari(d, g) {
  const yb = d.yapboz;
  return g.p.map((pid) => {
    const [x, y] = dondur(g.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
    return { x: x + g.x, y: y + g.y };
  });
}

function tutOrtadan(oda, gid) {
  const p = ortasi(oda.durum, gid);
  oda.oturum.elHareket(p.x, p.y);
  return oda.oturum.tut(gid, p.x, p.y);
}

// tek parçalı grubu ortası (hx, hy)'ye gelecek şekilde götürüp bırak
function yereBirak(o, oda, gid, hx, hy, sakla = false) {
  assert.ok(tutOrtadan(oda, gid), 'tutamadı');
  o.sim.ilerle(500);
  const t = oda.oturum.tutma;
  const g = oda.durum.gruplar[gid];
  const c = ortasi(oda.durum, gid);
  oda.oturum.elHareket(hx - c.x + g.x + t.ox, hy - c.y + g.y + t.oy);
  o.sim.ilerle(250);
  return oda.oturum.birak(undefined, sakla);
}

// eli (x, y)'ye v (dünya/sn) hızla, 33 ms adımlarla götür
function eliGotur(o, oda, x, y, v) {
  const e = { ...oda.oturum.el };
  const L = Math.hypot(x - e.x, y - e.y);
  const n = Math.max(1, Math.ceil(L / v / 0.033));
  for (let i = 1; i <= n; i++) {
    oda.oturum.elHareket(e.x + ((x - e.x) * i) / n, e.y + ((y - e.y) * i) / n);
    o.sim.ilerle(33);
  }
}

// birleşmiş büyük bir kısım (doğrudan host olayıyla; yalnız test kurulumu)
function grupKur(o, n, hx, hy) {
  const hm = o.host.host;
  const d = hm.durum;
  const yb = d.yapboz;
  const ids = [];
  for (let r = 0; r < yb.satir && ids.length < n; r++) for (let c = 0; c < Math.min(yb.sutun, 4); c++) if (ids.length < n) ids.push(r * yb.sutun + c);
  hm.olay({ tip: 'birakildi', g: ids[0], hedef: ids[0], hx, hy, birlesen: [...new Set(ids.map((p) => d.parcaGrup[p]))].sort((a, b) => a - b), oturdu: false });
  return d.parcaGrup[ids[0]];
}

const tekler = (d) => serbestGruplar(d).filter((g) => d.gruplar[g].p.length === 1 && !d.gruplar[g].s);

test('parçaları ayır: üst üste binen gevşek parçalar boş yere açılır; birleşmiş, tutulan ve oturmuş parçalar oynamaz', () => {
  const o = kur(301, 60);
  o.sim.ilerle(1500);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const s = yb.s;
  const kayit = olayKaydi(o);
  // bir kısım (birleşmiş), oturmuş bir parça, tutulan bir parça
  const kisim = grupKur(o, 4, yb.masa.x + s, yb.masa.y + s);
  o.sim.ilerle(400);
  const liste = tekler(d);
  const [a, b, c, otur] = liste;
  // üç parça üst üste (tahtanın dışında bir yere)
  const yer = { x: yb.gen + 1.6 * s, y: yb.yuk / 2 };
  for (const g of [a, b, c]) {
    yereBirak(o, o.misafir, g, yer.x + (g % 3) * 0.05 * s, yer.y);
    o.sim.ilerle(500);
  }
  // oturt
  {
    const pid = d.gruplar[otur].p[0];
    yereBirak(o, o.host, otur, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
    o.sim.ilerle(500);
    assert.ok(d.gruplar[d.parcaGrup[pid]].o, 'oturmadı');
  }
  // misafir bir parça tutuyor
  const tutulan = tekler(d).find((g) => ![a, b, c].includes(g));
  assert.ok(tutOrtadan(o.misafir, tutulan));
  o.sim.ilerle(500);
  const once = JSON.parse(JSON.stringify(d.gruplar));
  // durdurulmuşken ayırma olmaz
  o.host.oturum.istekGonder({ tur: 'durdur' });
  o.sim.ilerle(400);
  o.misafir.oturum.istekGonder({ tur: 'ayir' });
  o.sim.ilerle(600);
  assert.ok(!kayit.some((x) => x.tip === 'ayrildi'), 'dururken ayırdı');
  o.misafir.oturum.istekGonder({ tur: 'devam' });
  o.sim.ilerle(600);
  // misafir parçayı yeniden tutar (durunca bırakılmıştı)
  assert.ok(tutOrtadan(o.misafir, tutulan));
  o.sim.ilerle(500);
  const once2 = JSON.parse(JSON.stringify(d.gruplar));
  o.misafir.oturum.istekGonder({ tur: 'ayir' });
  o.sim.ilerle(800);
  const ay = kayit.find((x) => x.tip === 'ayrildi');
  assert.ok(ay && ay.o === 'M', 'ayırmadı');
  const tasinan = new Set(ay.kaymalar.map((k) => k.g));
  // üç parçadan en az ikisi taşındı (biri yerinde kalabilir), artık hiçbiri ötekine binmiyor
  assert.ok([a, b, c].filter((g) => tasinan.has(g)).length >= 2, `taşınan: ${[...tasinan]}`);
  const ortalar = [a, b, c].map((g) => ortasi(d, g));
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(Math.hypot(ortalar[i].x - ortalar[j].x, ortalar[i].y - ortalar[j].y) >= AY.ust * s, 'hâlâ üst üste');
  // taşınan her parça masada, tahtanın dışında ve başka hiçbir parçaya binmiyor
  for (const g of tasinan) {
    const p = ortasi(d, g);
    assert.ok(p.x > yb.masa.x && p.y > yb.masa.y && p.x < yb.masa.x + yb.masa.w && p.y < yb.masa.y + yb.masa.h, 'masa dışı');
    assert.ok(!(p.x > 0 && p.x < yb.gen && p.y > 0 && p.y < yb.yuk), 'tahtanın üstüne kondu');
    for (const [k, gr] of Object.entries(d.gruplar)) {
      if (Number(k) === g || gr.t !== null) continue;
      for (const q of parcaOrtalari(d, gr)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= AY.ust * s - 1e-6, `${g} ${k} grubuna biniyor`);
    }
  }
  // kısım, oturmuşlar ve tutulan yerinde
  assert.equal(d.gruplar[kisim].x, once2[kisim].x);
  assert.equal(d.gruplar[kisim].y, once2[kisim].y);
  assert.ok(!tasinan.has(kisim) && !tasinan.has(tutulan));
  for (const [k, gr] of Object.entries(once2)) if (gr.o) assert.deepEqual([d.gruplar[k].x, d.gruplar[k].y], [gr.x, gr.y], 'oturmuş parça kaydı');
  assert.equal(d.gruplar[tutulan].t, 'M', 'tutulan bırakıldı');
  assert.ok(once);
  o.misafir.oturum.birak();
  o.sim.ilerle(600);
  ozetlerAyni(o, 'ayırdıktan sonra');
});

test('avuçla süpürme: süpüren el önündeki gevşek küçük parçaları iter; oturmuş ve büyük kısımlar oynamaz; normal elle olmaz', () => {
  const o = kur(302, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const s = yb.s;
  const kayit = olayKaydi(o);
  // sağdaki boş masada bir sıra: tek parça, büyük kısım
  const y0 = yb.yuk / 2;
  const x0 = yb.gen + 1.2 * s;
  const kisim = grupKur(o, 8, x0 + 4.5 * s, y0 - yb.ph);
  o.sim.ilerle(500);
  const [p1, p2] = tekler(d);
  yereBirak(o, o.host, p1, x0 + 1.5 * s, y0);
  o.sim.ilerle(500);
  yereBirak(o, o.host, p2, x0 + 3 * s, y0 + 0.1 * s);
  o.sim.ilerle(500);
  const k0 = { x: d.gruplar[kisim].x, y: d.gruplar[kisim].y };
  const once1 = ortasi(d, p1);
  // normal (süpürmeyen) el aynı yoldan geçince hiçbir şey olmaz
  o.host.oturum.elHareket(x0, y0);
  o.sim.ilerle(300);
  eliGotur(o, o.host, x0 + 5 * s, y0, 2.5 * L);
  o.sim.ilerle(400);
  assert.ok(!kayit.some((x) => x.tip === 'supurdu'), 'normal el süpürdü');
  assert.deepEqual(ortasi(d, p1), once1);
  // süpüren el: geri dön, sonra pozu 'supuren' yap ve geç
  eliGotur(o, o.host, x0, y0, 5 * L);
  o.sim.ilerle(300);
  o.host.elEk.p = 'supuren';
  o.sim.ilerle(100);
  eliGotur(o, o.host, x0 + 5 * s, y0, 2.5 * L);
  o.host.elEk.p = 'acik';
  o.sim.ilerle(600);
  const sp = kayit.filter((x) => x.tip === 'supurdu');
  assert.ok(sp.length, 'süpürmedi');
  const sonra1 = ortasi(d, p1);
  assert.ok(sonra1.x - once1.x > 1 * s, `parça itilmedi: ${sonra1.x - once1.x}`);
  // büyük kısım ve oturmuş parçalar oynamadı
  assert.deepEqual({ x: d.gruplar[kisim].x, y: d.gruplar[kisim].y }, k0, 'büyük kısım kaydı');
  for (const x of sp) for (const k of x.kaymalar) assert.ok(!d.gruplar[k.g].o && d.gruplar[k.g].p.length <= AYARLAR.supurme.enCokParca);
  // itilen parça masada kaldı
  const m = yb.masa;
  assert.ok(sonra1.x < m.x + m.w && sonra1.y < m.y + m.h);
  ozetlerAyni(o, 'süpürdükten sonra');
});

test('el ele: iki boş el yavaşça üst üste bekleyince tutuşur; beşlik ve dürtme olmaz; ayrılınca ya da parça tutunca bırakır', () => {
  const o = kur(303, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const kayit = olayKaydi(o);
  // başta (oyun açılınca) aynı yerde duran eller tutuşmuş sayılmaz
  assert.deepEqual(o.host.oturum.el, o.misafir.oturum.el);
  o.sim.ilerle(EE.sure + 1500);
  assert.ok(!kayit.some((x) => x.tip === 'elele'), 'başta tutuştu');
  const yer = { x: yb.gen + 2 * yb.s, y: yb.yuk / 2 };
  o.host.oturum.elHareket(yer.x, yer.y);
  o.misafir.oturum.elHareket(yer.x + 3 * L, yer.y);
  o.sim.ilerle(600);
  assert.ok(!kayit.some((x) => x.tip === 'elele'), 'başta tutuştu');
  // ayrılıp yavaşça buluşurlar
  eliGotur(o, o.misafir, yer.x + 3 * L, yer.y, 4 * L);
  o.sim.ilerle(400);
  // yakın ama üst üste değil: tutuşmaz
  eliGotur(o, o.misafir, yer.x + 1.0 * L, yer.y, 0.6 * L);
  o.sim.ilerle(EE.sure + 1000);
  assert.ok(!kayit.some((x) => x.tip === 'elele'), 'yan yana dururken tutuştu');
  eliGotur(o, o.misafir, yer.x + 0.1 * L, yer.y, 0.6 * L);
  o.sim.ilerle(EE.sure + 500);
  const e = kayit.find((x) => x.tip === 'elele');
  assert.ok(e, 'tutuşmadı');
  assert.deepEqual(e.o, ['H', 'M']);
  assert.ok(!kayit.some((x) => x.tip === 'beslik' || x.tip === 'durtme'), 'beşlik ya da dürtme oldu');
  o.sim.ilerle(300);
  assert.deepEqual(o.misafir.durum.elele, ['H', 'M']);
  // birlikte gezerler (ikisi de yavaşça)
  for (let i = 0; i < 20; i++) {
    o.host.oturum.elHareket(yer.x + i * 0.05 * L, yer.y);
    o.misafir.oturum.elHareket(yer.x + 0.1 * L + i * 0.05 * L, yer.y);
    o.sim.ilerle(33);
  }
  assert.ok(!kayit.some((x) => x.tip === 'eleleBitti'), 'birlikte gezerken bıraktı');
  // ayrılınca bırakır
  eliGotur(o, o.misafir, yer.x + 4 * L, yer.y, 5 * L);
  o.sim.ilerle(300);
  const b = kayit.find((x) => x.tip === 'eleleBitti');
  assert.ok(b && b.neden === 'ayrildi', 'ayrılınca bırakmadı');
  o.sim.ilerle(300);
  assert.equal(o.misafir.durum.elele, null);
  // yeniden tutuşup biri (altlarındaki) parçayı tutunca bırakırlar
  o.sim.ilerle(EE.bekleme);
  const g = tekler(d)[0];
  const yer2 = { x: yer.x, y: yer.y + 3 * yb.s };
  yereBirak(o, o.host, g, yer2.x, yer2.y);
  o.sim.ilerle(600);
  o.misafir.oturum.elHareket(yer2.x + 3 * L, yer2.y);
  o.sim.ilerle(300);
  eliGotur(o, o.host, yer2.x, yer2.y, 3 * L);
  eliGotur(o, o.misafir, yer2.x + 0.1 * L, yer2.y, 0.6 * L);
  o.sim.ilerle(EE.sure + 800);
  assert.equal(kayit.filter((x) => x.tip === 'elele').length, 2, 'yeniden tutuşmadı');
  assert.ok(tutOrtadan(o.host, g));
  o.sim.ilerle(600);
  assert.equal(kayit.filter((x) => x.tip === 'eleleBitti').pop().neden, 'tuttu');
  assert.equal(d.gruplar[g].t, 'H', 'tutamadı');
  o.host.oturum.birak();
  o.sim.ilerle(500);
  ozetlerAyni(o, 'el eleden sonra');
});

test('parça saklama: alt kenardan bırakılan tek parça kola girer; kimse tutamaz; değince, sallayınca, kopunca ve süre dolunca masaya düşer', () => {
  const o = kur(304, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const kayit = olayKaydi(o);
  const sayac = () => Object.values(d.gruplar).filter((g) => g.o).reduce((t, g) => t + g.p.length, 0);
  const [g, g2] = tekler(d);
  // misafir saklar
  const yer = { x: yb.gen + 2 * yb.s, y: yb.yuk / 2 };
  yereBirak(o, o.misafir, g, yer.x, yer.y, true);
  o.sim.ilerle(500);
  assert.equal(d.gruplar[g].s, 'M', 'saklanmadı');
  assert.equal(o.misafir.durum.gruplar[g].s, 'M');
  assert.equal(o.misafir.oturum.tutma, null);
  ozetlerAyni(o, 'saklayınca');
  // ikinci parça saklanamaz (aynı anda bir tane): normal bırakılır
  yereBirak(o, o.misafir, g2, yer.x + 2 * yb.s, yer.y, true);
  o.sim.ilerle(500);
  assert.ok(!d.gruplar[g2].s && d.gruplar[g2].t === null, 'ikinci parça saklandı ya da elde kaldı');
  // host saklı parçayı tutamaz
  const p = ortasi(d, g);
  o.host.oturum.elHareket(p.x, p.y);
  assert.equal(o.host.oturum.tut(g, p.x, p.y), false, 'saklı parça tutuldu');
  const sayac0 = sayac();
  // host'un eli misafirin eline değer: parça düşer
  o.host.oturum.elHareket(o.misafir.oturum.el.x + 3 * L, o.misafir.oturum.el.y);
  o.sim.ilerle(400);
  eliGotur(o, o.host, o.misafir.oturum.el.x + 0.2 * L, o.misafir.oturum.el.y, 1 * L);
  o.sim.ilerle(500);
  let c = kayit.filter((x) => x.tip === 'cikti').pop();
  assert.ok(c && c.g === g && c.neden === 'bulundu' && c.bulan === 'H', `bulunmadı: ${JSON.stringify(c)}`);
  assert.equal(d.gruplar[g].s, null);
  assert.equal(sayac(), sayac0, 'sayaç değişti');
  const q = ortasi(d, g);
  const m = yb.masa;
  assert.ok(q.x > m.x && q.x < m.x + m.w && q.y > m.y && q.y < m.y + m.h, 'masa dışına düştü');
  o.sim.ilerle(400);
  ozetlerAyni(o, 'bulununca');
  // yeniden saklar, elini sallar: düşer
  eliGotur(o, o.host, yer.x - 6 * L, yer.y, 6 * L);
  o.sim.ilerle(EE.bekleme);
  yereBirak(o, o.misafir, g, yer.x + 4 * yb.s, yer.y + 2 * yb.s, true);
  o.sim.ilerle(500);
  assert.equal(d.gruplar[g].s, 'M');
  const e0 = { ...o.misafir.oturum.el };
  for (let i = 0; i < 8; i++) {
    eliGotur(o, o.misafir, e0.x + (i % 2 ? -1 : 1) * 1.2 * L, e0.y, 12 * L);
  }
  o.sim.ilerle(500);
  c = kayit.filter((x) => x.tip === 'cikti').pop();
  assert.ok(c && c.neden === 'salladi', `sallayınca düşmedi: ${JSON.stringify(c)}`);
  // yavaş gezinmek düşürmez
  yereBirak(o, o.misafir, g, yer.x + 4 * yb.s, yer.y - 2 * yb.s, true);
  o.sim.ilerle(500);
  eliGotur(o, o.misafir, o.misafir.oturum.el.x - 3 * L, o.misafir.oturum.el.y, 1.5 * L);
  eliGotur(o, o.misafir, o.misafir.oturum.el.x + 3 * L, o.misafir.oturum.el.y, 1.5 * L);
  o.sim.ilerle(500);
  assert.equal(d.gruplar[g].s, 'M', 'yavaş gezinince düştü');
  // süre dolunca kendiliğinden düşer
  o.sim.ilerle(SK.enUzun + SK.kontrol + 200);
  c = kayit.filter((x) => x.tip === 'cikti').pop();
  assert.ok(c && c.neden === 'sure', 'süre dolunca düşmedi');
  // saklayan kopunca düşer
  yereBirak(o, o.misafir, g, yer.x + 4 * yb.s, yer.y, true);
  o.sim.ilerle(500);
  assert.equal(d.gruplar[g].s, 'M');
  o.kanal[0].kapat();
  o.sim.ilerle(3000);
  c = kayit.filter((x) => x.tip === 'cikti').pop();
  assert.ok(c && c.neden === 'gitti', 'kopunca düşmedi');
  assert.equal(d.gruplar[g].s, null);
});

test('parça saklama: yalnız birkaç parça kalınca saklı parça masaya döner; o sırada yeni parça saklanamaz (oyun kilitlenmez)', () => {
  const o = kur(305, 12);
  o.sim.ilerle(1500);
  elBoyuAyarla(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const kayit = olayKaydi(o);
  const [g] = tekler(d);
  yereBirak(o, o.misafir, g, yb.gen + 2 * yb.s, yb.yuk / 2, true);
  o.sim.ilerle(500);
  assert.equal(d.gruplar[g].s, 'M');
  // geri kalanları host oturtur; kalan az olunca saklı parça düşer
  for (const h of tekler(d)) {
    if (h === g || !d.gruplar[h] || d.gruplar[h].s) continue;
    const pid = d.gruplar[h].p[0];
    yereBirak(o, o.host, h, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
    o.sim.ilerle(500);
  }
  const c = kayit.find((x) => x.tip === 'cikti');
  assert.ok(c && c.neden === 'son', 'son parçalarda düşmedi');
  assert.ok(Object.values(d.gruplar).every((x) => !x.s), 'saklı parça kaldı');
  // o sırada saklamak normal bırakmaya döner
  const kalan = Object.keys(d.gruplar).map(Number).find((k) => !d.gruplar[k].o && d.gruplar[k].p.length === 1);
  if (kalan !== undefined) {
    yereBirak(o, o.misafir, kalan, yb.gen + 2 * yb.s, yb.yuk / 2, true);
    o.sim.ilerle(500);
    assert.ok(!d.gruplar[kalan] || !d.gruplar[kalan].s, 'az parça varken saklandı');
  }
  ozetlerAyni(o, 'sonda');
});

test('sinek: gelir, kısa uçar ve yürür; el yaklaşınca kaçar, çok hızlı el değerse vurulur; dururken gider; iki ekranda aynı', () => {
  const o = kur(306, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(4242);
  const d = hm.durum;
  const kayit = olayKaydi(o);
  // kendiliğinden erken gelmez
  o.sim.ilerle(SN.ilk[0] - 5000);
  assert.ok(!kayit.some((x) => x.tip === 'sinek'), 'erken geldi');
  hm.sinekGetir(true); // ördek masada olabilir: aynı anda bir tane kuralını bu test sınamıyor
  o.sim.ilerle(8000);
  const s1 = kayit.filter((x) => x.tip === 'sinek');
  assert.ok(s1.length >= 3 && s1[0].h === 'gel', `sinek hareket etmedi: ${s1.map((x) => x.h)}`);
  assert.deepEqual(o.misafir.durum.sinek, d.sinek, 'sinek iki ekranda farklı');
  // parçaları engellemez: altındaki parça tutulabilir
  const altta = Object.keys(d.gruplar).map(Number).find((k) => !d.gruplar[k].o && d.gruplar[k].t === null);
  assert.ok(tutOrtadan(o.misafir, altta));
  o.sim.ilerle(400);
  o.misafir.oturum.birak();
  o.sim.ilerle(400);
  // yavaş yaklaşan el: sinek kaçar, vurulmaz
  const bekleDur = () => {
    for (let i = 0; i < 100 && hm.sinek && hm.saat() < hm.sinek.hareketBitis + 50; i++) o.sim.ilerle(50);
  };
  bekleDur();
  // (sinek kendi sırası gelince de yürüyüp uçar; kaçışı görmek için birkaç deneme)
  let yeni = [];
  for (let deneme = 0; deneme < 6 && !yeni.some((x) => x.h === 'kac'); deneme++) {
    bekleDur();
    const sn = hm.sinek;
    assert.ok(sn, 'sinek gitti');
    o.host.oturum.elHareket(sn.x + 2 * L, sn.y);
    o.sim.ilerle(100);
    bekleDur();
    const n0 = kayit.length;
    eliGotur(o, o.host, hm.sinek.x + 0.2 * L, hm.sinek.y, 2.5 * L);
    o.sim.ilerle(800);
    yeni = kayit.slice(n0).filter((x) => x.tip === 'sinek');
    assert.ok(!yeni.some((x) => x.h === 'vuruldu'), 'yavaş el vurdu');
  }
  assert.ok(yeni.some((x) => x.h === 'kac'), `kaçmadı: ${yeni.map((x) => x.h)}`);
  // çok hızlı gelen el: vurulur
  let vuruldu = false;
  for (let deneme = 0; deneme < 6 && !vuruldu; deneme++) {
    bekleDur();
    if (!hm.sinek) break;
    const h = hm.sinek;
    o.host.oturum.elHareket(h.x + 1.6 * L, h.y);
    o.sim.ilerle(40);
    eliGotur(o, o.host, h.x - 0.5 * L, h.y, 14 * L);
    o.sim.ilerle(300);
    vuruldu = kayit.some((x) => x.tip === 'sinek' && x.h === 'vuruldu');
  }
  assert.ok(vuruldu, 'hızlı el vuramadı');
  o.sim.ilerle(2500);
  assert.ok(kayit.some((x) => x.tip === 'sinek' && x.h === 'git'), 'vurulunca gitmedi');
  assert.equal(d.sinek, null);
  assert.equal(o.misafir.durum.sinek, null);
  // yeniden gelir, durdurunca gider
  hm.sinekGetir(true);
  o.sim.ilerle(1500);
  assert.ok(d.sinek);
  o.host.oturum.istekGonder({ tur: 'durdur' });
  o.sim.ilerle(1500);
  assert.equal(d.sinek, null, 'dururken kaldı');
  o.host.oturum.istekGonder({ tur: 'devam' });
  o.sim.ilerle(800);
  // ömrü dolunca kendiliğinden gider
  hm.sinekGetir(true);
  o.sim.ilerle(SN.omur[1] + 6000);
  assert.equal(d.sinek, null, 'ömrü dolunca gitmedi');
  ozetlerAyni(o, 'sinekten sonra');
});

test('host sayfası yenilenince saklı parça masaya döner, el ele ve sinek kalmaz', () => {
  const o = kur(307, 60);
  o.sim.ilerle(1500);
  elBoyuAyarla(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const [g] = tekler(d);
  yereBirak(o, o.misafir, g, yb.gen + 2 * yb.s, yb.yuk / 2, true);
  o.sim.ilerle(500);
  o.host.host.sinekGetir();
  o.sim.ilerle(1500);
  assert.equal(d.gruplar[g].s, 'M');
  assert.ok(d.sinek);
  const k = kopya(d);
  const yeni = new HostOda({ oyuncuId: 'H', saat: () => 0, durum: k });
  const yd = yeni.host.durum;
  assert.equal(yd.gruplar[g].s, null, 'saklı kaldı');
  assert.equal(yd.sinek, null);
  assert.equal(yd.elele, null);
});

test('el ele ve saklama kapalıyken (oyundaki ayar): üst üste bekleyen eller tutuşmaz, alttan saklanan parça normal bırakılır', () => {
  EE.acik = false;
  SK.acik = false;
  try {
    const o = kur(305, 60);
    o.sim.ilerle(1500);
    const L = elBoyuAyarla(o);
    const d = o.host.host.durum;
    const yb = d.yapboz;
    const kayit = olayKaydi(o);
    const yer = { x: yb.gen + 2 * yb.s, y: yb.yuk / 2 };
    o.host.oturum.elHareket(yer.x, yer.y);
    o.misafir.oturum.elHareket(yer.x + 3 * L, yer.y);
    o.sim.ilerle(600);
    eliGotur(o, o.misafir, yer.x + 0.1 * L, yer.y, 0.6 * L);
    o.sim.ilerle(EE.sure + 1500);
    assert.ok(!kayit.some((x) => x.tip === 'elele'), 'tutuştu');
    assert.equal(d.elele ?? null, null);
    const [g] = tekler(d);
    yereBirak(o, o.misafir, g, yer.x + 2 * yb.s, yer.y + yb.s, true);
    o.sim.ilerle(500);
    assert.ok(!d.gruplar[g].s, 'saklandı');
    assert.equal(d.gruplar[g].t, null, 'elde kaldı');
    assert.ok(!kayit.some((x) => x.tip === 'saklandi'));
    ozetlerAyni(o, 'kapalıyken');
  } finally {
    EE.acik = true;
    SK.acik = true;
  }
});
