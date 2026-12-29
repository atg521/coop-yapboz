// Top: masaya gelir; üstüne bırakılan tek parçayı arkadaşının elinin önüne ateşler; boş el üstünde bekleyince
// eli fırlatır; bir süre sonra gider. İki ekranda aynı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni, tutGrup, serbestGruplar } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { rastgeleUret } from '../js/cekirdek/rastgele.js';
import { sahteGrupMu, grupOrtasi, dondur } from '../js/cekirdek/durum.js';
import LISTE from '../assets/ses/sesler.js';

const TP = AYARLAR.top;

function olayKaydi(hm) {
  const liste = [];
  const ilk = hm.olay.bind(hm);
  hm.olay = (ol) => {
    liste.push(ol);
    return ilk(ol);
  };
  return liste;
}

function gotur(o, oda, x1, y1, sure) {
  const e = { ...oda.oturum.el };
  const n = Math.max(2, Math.ceil(sure / 40));
  for (let i = 1; i <= n; i++) {
    oda.oturum.elHareket(e.x + ((x1 - e.x) * i) / n, e.y + ((y1 - e.y) * i) / n);
    o.sim.ilerle(sure / n);
  }
}

test('top: üstüne bırakılan parçayı arkadaşının eline doğru ateşler; boş el üstünde bekleyince eli fırlatır; sonra gider', () => {
  const o = kur(8181, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(4);
  const d = hm.durum;
  const yb = d.yapboz;
  const s = yb.s;
  const kayit = olayKaydi(hm);
  const H = o.host.oturum.oyuncuId;
  const Mi = o.misafir.oturum.oyuncuId;
  hm.topGetir(true);
  assert.ok(d.top, 'top gelmedi');
  o.sim.ilerle(300);
  assert.deepEqual(o.misafir.durum.top, d.top);
  const tp = { ...d.top };
  // misafirin eli bir köşede
  const m = yb.masa;
  const mh = { x: m.x + m.w - 3 * s, y: m.y + m.h - 3 * s };
  gotur(o, o.misafir, mh.x, mh.y, 600);
  // host bir parçayı topun üstüne bırakır
  const G = serbestGruplar(d).find((k) => d.gruplar[k].p.length === 1 && !sahteGrupMu(d, d.gruplar[k]));
  assert.ok(tutGrup(o.host, G));
  o.sim.ilerle(400);
  gotur(o, o.host, tp.x, tp.y, 1200);
  o.sim.ilerle(300);
  o.host.oturum.birak();
  o.sim.ilerle(600);
  const at = kayit.find((x) => x.tip === 'top' && x.h === 'atis');
  assert.ok(at, 'ateşlemedi');
  assert.equal(at.o, H);
  assert.equal(at.k, Mi);
  const g = d.gruplar[G];
  assert.equal(g.t, null);
  const [cx, cy] = grupOrtasi(yb, g);
  const [rx, ry] = dondur(g.a || 0, cx, cy);
  const l = Math.hypot(g.x + rx - mh.x, g.y + ry - mh.y);
  assert.ok(l < 3 * s, `arkadaşının eline varmadı: ${l / s}`);
  assert.ok(Math.hypot(g.x + rx - tp.x, g.y + ry - tp.y) > 3 * s, 'uzağa gitmedi');
  o.sim.ilerle(1200);
  ozetlerAyni(o, 'atıştan sonra');
  // boş el topun üstünde durur: el fırlar
  gotur(o, o.host, tp.x + 0.2 * s, tp.y, 600);
  for (let i = 0; i < 12; i++) {
    o.host.oturum.elHareket(tp.x + 0.2 * s + (i % 2) * 2, tp.y);
    o.sim.ilerle(100);
  }
  assert.ok(kayit.some((x) => x.tip === 'top' && x.h === 'el' && x.o === H), 'eli fırlatmadı');
  // ömrü dolunca gider
  o.sim.ilerle(TP.omur + 1000);
  assert.equal(d.top, null);
  assert.equal(o.misafir.durum.top, null);
});

test('top sesi: yumuşak kayıt, Sessiz de var', () => {
  assert.ok(LISTE.topAtis.some((x) => x.ad === 'Sessiz'));
  for (const x of LISTE.topAtis) for (const f of x.dosyalar) assert.match(f, /^kenney-impactSoft_heavy_00\d\.mp3$/);
});
