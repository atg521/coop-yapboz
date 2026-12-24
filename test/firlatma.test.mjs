// Fırlatma (iyileştirilmiş): sert atılan parça masanın öbür ucuna kadar kayabilir, yol atış hızıyla
// artar; yolda boş bir el değerse parça orada durur ve tutulabilir; yavaşlayarak bırakılan parça fırlamaz.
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

function at(o, oda, g, bas, yon, hiz) {
  const L = oda.oturum.elBoyu;
  assert.ok(tutOrtadan(oda, g), 'tutamadı');
  o.sim.ilerle(600);
  eliGotur(o, oda, oda.oturum.el, bas, L * 10);
  o.sim.ilerle(300);
  eliGotur(o, oda, bas, { x: bas.x + yon.x * L * 3, y: bas.y + yon.y * L * 3 }, L * hiz);
  return oda.oturum.birak();
}

test('fırlatma: sert atış masanın öbür ucuna kadar gider, daha sert atış daha uzağa', () => {
  const o = kur(91, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const m = yb.masa;
  const tekler = serbestGruplar(d).filter((k) => d.gruplar[k].p.length === 1);
  const yollar = [];
  for (const [i, hiz] of [[0, 16], [1, 26], [2, 45]]) {
    const bas = { x: m.x + m.w * 0.08, y: m.y + m.h * (0.25 + 0.25 * i) };
    const yer = at(o, o.misafir, tekler[i], bas, { x: 1, y: 0 }, hiz);
    const b = bekleOlay(o, kayit, 'birakildi');
    assert.ok(b && b.firlat, `fırlatılmadı (${hiz})`);
    yollar.push((b.hx - yer.x) / yb.s);
    assert.ok(b.firlat.sure >= F.enAzSure && b.firlat.sure <= F.enCokSure);
    o.sim.ilerle(b.firlat.sure + 300);
    assert.ok(o.host.host.masadaMi(o.host.host.grupKutusu(d.gruplar[b.hedef]), d.gruplar[b.hedef].x, d.gruplar[b.hedef].y), 'masadan çıktı');
  }
  assert.ok(yollar[0] < yollar[1] && yollar[1] < yollar[2], `hızla artmıyor: ${yollar.map((v) => v.toFixed(1))}`);
  // en sert atış masanın genişliğinin yarısından çok gider (eskisi en çok 6 parça boyuydu)
  assert.ok(yollar[2] > Math.max(6.5, (m.w / yb.s) * 0.5), `sert atış az gitti: ${yollar[2].toFixed(1)} parça (masa ${(m.w / yb.s).toFixed(1)})`);
  ozetlerAyni(o, 'fırlatma');
});

test('fırlatma: kayan parçanın önüne konan boş el onu durdurur, durduğu yerden tutulur', () => {
  const o = kur(92, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const m = yb.masa;
  const g = serbestGruplar(d).filter((k) => d.gruplar[k].p.length === 1)[0];
  const bas = { x: m.x + m.w * 0.08, y: m.y + m.h * 0.5 };
  // host'un boş eli yolda, atılan yerden 5 el boyu ötede
  const engel = { x: bas.x + L * 3 + L * 5, y: bas.y };
  o.host.oturum.elHareket(engel.x, engel.y - L * 2);
  o.sim.ilerle(300);
  eliGotur(o, o.host, o.host.oturum.el, engel, L * 4);
  const yer = at(o, o.misafir, g, bas, { x: 1, y: 0 }, 40);
  const b = bekleOlay(o, kayit, 'birakildi');
  assert.ok(b && b.firlat, 'fırlatılmadı');
  const durdu = bekleOlay(o, kayit, 'durduruldu', 3000);
  assert.ok(durdu, `durmadı (gideceği yer ${((b.hx - yer.x) / yb.s).toFixed(1)} parça)`);
  assert.equal(durdu.o, 'H');
  assert.equal(durdu.g, b.hedef);
  // el yerinde durdu: ortası elden en çok bir el boyu ötede, atılan yönde gideceği yerden önce
  const mer = grupMerkezi(d, b.hedef);
  assert.ok(Math.hypot(mer.x - engel.x, mer.y - engel.y) < L * 1.2, `elden uzakta durdu: ${(Math.hypot(mer.x - engel.x, mer.y - engel.y) / L).toFixed(2)} el boyu`);
  assert.ok(d.gruplar[b.hedef].x < b.hx - yb.s, 'gideceği yere gitti');
  o.sim.ilerle(400);
  ozetlerAyni(o, 'durduktan sonra');
  assert.ok(tutOrtadan(o.host, b.hedef), 'durdurulan parça tutulamadı');
  o.sim.ilerle(400);
  assert.equal(d.gruplar[b.hedef].t, 'H');
  // atan el kendi attığını hemen durduramaz: atan elin yolunda başlayan kayma durmaz
  const g2 = serbestGruplar(d).filter((k) => d.gruplar[k].p.length === 1 && d.gruplar[k].t === null)[1];
  o.host.oturum.birak();
  o.sim.ilerle(400);
  o.host.oturum.elHareket(m.x + m.w * 0.9, m.y + m.h * 0.1);
  at(o, o.misafir, g2, { x: m.x + m.w * 0.08, y: m.y + m.h * 0.8 }, { x: 1, y: 0 }, 30);
  const b2 = bekleOlay(o, kayit, 'birakildi');
  assert.ok(b2 && b2.firlat);
  o.sim.ilerle(b2.firlat.sure + 200);
  assert.ok(!kayit.slice(kayit.indexOf(b2)).some((x) => x.tip === 'durduruldu'), 'atan el kendi parçasını durdurdu');
});

test('fırlatma: hızla getirip yavaşlayarak bırakılan parça fırlamaz', () => {
  const o = kur(93, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const m = d.yapboz.masa;
  const g = serbestGruplar(d).filter((k) => d.gruplar[k].p.length === 1)[0];
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(600);
  const bas = { x: m.x + m.w * 0.2, y: m.y + m.h * 0.5 };
  eliGotur(o, o.misafir, o.misafir.oturum.el, bas, L * 10);
  o.sim.ilerle(300);
  // hızlı (30 el boyu/sn), son anda yavaşlayarak (4 el boyu/sn) yerine koyar
  const ara = { x: bas.x + L * 3, y: bas.y };
  eliGotur(o, o.misafir, bas, ara, L * 30);
  eliGotur(o, o.misafir, ara, { x: ara.x + L * 0.25, y: ara.y }, L * 4);
  o.misafir.oturum.birak();
  const b = bekleOlay(o, kayit, 'birakildi');
  assert.ok(b && !b.firlat, `yavaşlayarak bırakınca fırladı: ${JSON.stringify(b && b.firlat)}`);
});
