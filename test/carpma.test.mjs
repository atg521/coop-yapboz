// Çarpma (iyileştirilmiş): hızlı el, parça tutan ele çarpınca parça dönerek uzağa kayar; ağır grup daha az
// gider; masada kalır, oturmuş parçaların üstünde durmaz; iki ekranda aynı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni, serbestGruplar } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { dondur, grupOrtasi } from '../js/cekirdek/durum.js';

const E = AYARLAR.eller;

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

function eliGotur(o, oda, x, y, v) {
  const e = { ...oda.oturum.el };
  const L = Math.hypot(x - e.x, y - e.y);
  const n = Math.max(1, Math.ceil(L / v / 0.033));
  for (let i = 1; i <= n; i++) {
    oda.oturum.elHareket(e.x + ((x - e.x) * i) / n, e.y + ((y - e.y) * i) / n);
    o.sim.ilerle(33);
  }
}

// host gid'yi (x, y) civarında tutar; misafir v hızla soldan sağa elinin üstünden geçer
function vurus(o, gid, yer, v, L) {
  const d = o.host.host.durum;
  const c = ortasi(o.host.durum, gid);
  o.host.oturum.elHareket(c.x, c.y);
  assert.ok(o.host.oturum.tut(gid, c.x, c.y), 'tutamadı');
  o.sim.ilerle(400);
  eliGotur(o, o.host, yer.x, yer.y, 4 * L);
  o.sim.ilerle(400);
  o.misafir.oturum.elHareket(yer.x - 3 * L, yer.y);
  o.sim.ilerle(400);
  const once = ortasi(d, gid);
  eliGotur(o, o.misafir, yer.x + 3 * L, yer.y, v * L);
  o.sim.ilerle(1500);
  return once;
}

// beşlik oyunda kapalı; çarpmadan hemen sonra beşlik sayılmadığını yoklayan test için açık
AYARLAR.eller.beslikAcik = true;

test('çarpma: hızlı vuruşta tek parça dönerek uzağa kayar (eskisinin birkaç katı), daha hızlı vuruş daha uzağa; masada kalır', () => {
  const o = kur(401, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const kayit = olayKaydi(o);
  const [g1, g2] = serbestGruplar(d).filter((k) => d.gruplar[k].p.length === 1);
  // tahtanın ortasında vuruş: sağa doğru boş yer çok
  const yer = { x: yb.gen * 0.3, y: yb.yuk * 0.5 };
  const once1 = vurus(o, g1, yer, 16, L);
  const c1 = kayit.find((x) => x.tip === 'carpma');
  assert.ok(c1 && c1.g === g1 && !c1.kalan, 'çarpma olmadı');
  assert.equal(d.gruplar[g1].t, null);
  const yol1 = Math.hypot(ortasi(d, g1).x - once1.x, ortasi(d, g1).y - once1.y) / yb.s;
  assert.ok(yol1 >= 1.8, `az gitti: ${yol1.toFixed(2)} parça`);
  assert.ok(ortasi(d, g1).x > once1.x, 'vuruş yönünde gitmedi');
  assert.ok(Number.isInteger(c1.don) && Math.abs(c1.don) >= 1, `dönüş yok: ${c1.don}`);
  assert.ok(c1.sure >= 500, `kayma süresi kısa: ${c1.sure}`);
  ozetlerAyni(o, 'ilk vuruş');
  // daha hızlı vuruş (korumalar geçtikten sonra), başka parçayla
  o.sim.ilerle(E.carpmaKorumasi + E.carpmaBeklemesi);
  const yer2 = { x: yb.gen * 0.3, y: yb.yuk * 0.25 };
  const once2 = vurus(o, g2, yer2, 30, L);
  const c2 = kayit.filter((x) => x.tip === 'carpma').pop();
  assert.ok(c2 && c2.g === g2, 'ikinci çarpma olmadı');
  const yol2 = Math.hypot(ortasi(d, g2).x - once2.x, ortasi(d, g2).y - once2.y) / yb.s;
  assert.ok(yol2 > yol1, `hızlı vuruş daha uzağa gitmedi: ${yol1.toFixed(2)} / ${yol2.toFixed(2)}`);
  for (const g of [g1, g2]) {
    const p = ortasi(d, g);
    const m = yb.masa;
    assert.ok(p.x > m.x && p.x < m.x + m.w && p.y > m.y && p.y < m.y + m.h, 'masadan çıktı');
  }
  ozetlerAyni(o, 'ikinci vuruş');
});

test('çarpma: ağır kısım daha az gider', () => {
  const o = kur(402, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const hm = o.host.host;
  const d = hm.durum;
  const yb = d.yapboz;
  const kayit = olayKaydi(o);
  // 9 parçalık kısım
  const ids = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) ids.push(r * yb.sutun + c);
  hm.olay({ tip: 'birakildi', g: ids[0], hedef: ids[0], hx: yb.masa.x + yb.s, hy: yb.masa.y + yb.s, birlesen: [...new Set(ids.map((p) => d.parcaGrup[p]))].sort((a, b) => a - b), oturdu: false });
  const kisim = d.parcaGrup[ids[0]];
  o.sim.ilerle(500);
  const yer = { x: yb.gen * 0.4, y: yb.yuk * 0.5 };
  const once = vurus(o, kisim, yer, 16, L);
  const c = kayit.find((x) => x.tip === 'carpma');
  assert.ok(c && c.g === kisim, 'çarpma olmadı');
  const yol = Math.hypot(ortasi(d, kisim).x - once.x, ortasi(d, kisim).y - once.y) / yb.s;
  assert.ok(yol < E.carpmaKaymasi * 0.6, `ağır kısım çok gitti: ${yol.toFixed(2)}`);
  assert.ok(yol > 0.3, `ağır kısım hiç gitmedi: ${yol.toFixed(2)}`);
  ozetlerAyni(o, 'ağır vuruş');
});

test('çarpma: masa kenarına doğru vurulan parça kenarda durmaz, kenar boyunca kayar', () => {
  const o = kur(403, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const m = yb.masa;
  const kayit = olayKaydi(o);
  const [g1] = serbestGruplar(d).filter((k) => d.gruplar[k].p.length === 1);
  // masanın sağ kenarına bir parça kala, sağa doğru vuruş: düz gitse hemen kenara çarpar
  const yer = { x: m.x + m.w - 0.9 * yb.s, y: m.y + m.h * 0.5 };
  const once = vurus(o, g1, yer, 16, L);
  const c = kayit.find((x) => x.tip === 'carpma');
  assert.ok(c && c.g === g1 && !c.kalan, 'çarpma olmadı');
  const son = ortasi(d, g1);
  const yol = Math.hypot(son.x - once.x, son.y - once.y) / yb.s;
  assert.ok(yol >= 1.8, `kenarda kaldı: ${yol.toFixed(2)} parça`);
  assert.ok(son.x <= m.x + m.w && son.x >= m.x && son.y >= m.y && son.y <= m.y + m.h, 'masadan çıktı');
  assert.ok(ozetlerAyni(o), 'iki ekran farklı');
});

test('çarpmanın hemen ardından aynı geçiş beşlik ya da dürtme sayılmaz', () => {
  const o = kur(405, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  const h = o.host.host;
  const kayit = olayKaydi(o);
  const [a, b] = Object.keys(h.durum.oyuncular);
  const temas = { ax: 0, ay: 0, bx: L * 0.5, by: 0, ts: h.saat() };
  // hızla birbirine gelen iki boş el: normalde beşlik
  h.bosElTemasi(a, b, { vx: 40 * L, vy: 0, v: 40 * L }, L, temas);
  assert.ok(kayit.some((x) => x.tip === 'beslik'), 'beşlik olmadı (deneme kurulumu yanlış)');
  kayit.length = 0;
  o.sim.ilerle(E.beslikBeklemesi + 500);
  // a az önce çarptı: aynı geçiş beşlik olmaz
  h.carpmaZamani.set(a, h.saat() + E.carpmaBeklemesi);
  h.bosElTemasi(a, b, { vx: 40 * L, vy: 0, v: 40 * L }, L, { ...temas, ts: h.saat() });
  assert.ok(!kayit.some((x) => x.tip === 'beslik' || x.tip === 'durtme'), kayit.map((x) => x.tip).join(','));
});
