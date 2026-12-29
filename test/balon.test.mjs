// Balon: masaya iner; iki el vurup havada tutar; masaya değerse patlar, yanındaki tek ve gevşek parçalar
// dağılır (oturmuş ve birleşmiş olanlar yerinde kalır); uzun tutulursa uçup gider. İki ekranda aynı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { rastgeleUret } from '../js/cekirdek/rastgele.js';
import { balonAn, balonGorunen, inisSuresi } from '../js/cekirdek/balon.js';
import LISTE from '../assets/ses/sesler.js';

const BL = AYARLAR.balon;

function olayKaydi(hm) {
  const liste = [];
  const ilk = hm.olay.bind(hm);
  hm.olay = (ol) => {
    liste.push(ol);
    return ilk(ol);
  };
  return liste;
}

function orta(yb, pid) {
  return [(pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2];
}

test('balon formülü: kendi hâlinde iner, vurulunca yükselip yine iner; masadan çıkmaz', () => {
  const b = { x: 0, y: 0, h: BL.basH, vx: 0, vy: 0, vh: -BL.dusus };
  const t = inisSuresi(b);
  assert.ok(t > 4 && t < 9, `iniş ${t}`);
  assert.ok(Math.abs(balonAn(b, t).h) < 1e-6);
  const v = { x: 0, y: 0, h: 0.4, vx: 500, vy: 0, vh: BL.vurH };
  let tepe = 0;
  for (let s = 0; s < 3; s += 0.01) tepe = Math.max(tepe, balonAn(v, s).h);
  assert.ok(tepe > 0.6 && tepe < 1.2, `tepe ${tepe}`);
  assert.ok(inisSuresi(v) > 2.5);
  const sinir = { x: -100, y: -100, w: 200, h: 200 };
  assert.ok(balonAn(v, 20, sinir).x <= 100);
});

test('balon: iki el de başındayken iner; dokunulmazsa masaya değip patlar, yalnız yanındaki tek gevşek parçalar dağılır', () => {
  const o = kur(4242, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(3);
  const d = hm.durum;
  const yb = d.yapboz;
  const s = yb.s;
  const kayit = olayKaydi(hm);
  // 20 sn kimse eli kıpırdatmadıysa inmez
  o.sim.ilerle(21000);
  hm.balonGetir();
  assert.equal(d.balon, null, 'kimse yokken indi');
  // eller kıpırdar: iner
  o.host.oturum.elHareket(yb.masa.x + 10, yb.masa.y + 10);
  o.misafir.oturum.elHareket(yb.masa.x + 30, yb.masa.y + 30);
  o.sim.ilerle(300);
  o.host.oturum.elHareket(yb.masa.x + 60, yb.masa.y + 10);
  o.misafir.oturum.elHareket(yb.masa.x + 90, yb.masa.y + 30);
  o.sim.ilerle(300);
  hm.balonGetir();
  assert.ok(d.balon, 'inmedi');
  o.sim.ilerle(300);
  assert.deepEqual(o.misafir.durum.balon, d.balon);
  // yanına üç şey: bir parça tahtada yerinde, iki parça birleşik, bir parça tek başına
  const gs = Object.keys(d.gruplar).map(Number).filter((k) => !d.gruplar[k].o && d.gruplar[k].p.length === 1 && !(d.gruplar[k].p[0] >= yb.adet));
  const S = gs.find((k) => d.gruplar[k].p[0] % yb.sutun < yb.sutun - 2 && Math.floor(d.gruplar[k].p[0] / yb.sutun) > 0);
  const sp = d.gruplar[S].p[0];
  hm.olay({ tip: 'yerlestir', gruplar: [S] });
  const [sx, sy] = orta(yb, sp);
  const P = gs.find((k) => k !== S && d.gruplar[k].p[0] !== sp + 1);
  const pp = d.gruplar[P].p[0];
  const [ppx, ppy] = orta(yb, pp);
  hm.olay({ tip: 'birakildi', g: P, hedef: P, birlesen: [P], hx: sx + 0.9 * s - ppx, hy: sy - ppy, oturdu: false, o: o.host.oturum.oyuncuId });
  // birleşik: A ve yanındaki parça
  const A = gs.find((k) => k !== S && k !== P && d.gruplar[k].p[0] % yb.sutun < yb.sutun - 1 && d.gruplar[k].p[0] + 1 !== sp && d.gruplar[k].p[0] + 1 !== pp);
  const ap = d.gruplar[A].p[0];
  const B = d.parcaGrup[ap + 1];
  const [apx, apy] = orta(yb, ap);
  hm.olay({ tip: 'birakildi', g: A, hedef: A, birlesen: [A, B], hx: sx - 0.4 * s - apx, hy: sy + 1.0 * s - apy, oturdu: false, o: o.host.oturum.oyuncuId });
  o.sim.ilerle(200);
  const once = JSON.parse(JSON.stringify(d.gruplar));
  // balon S'nin üstünde, alçakta
  hm.balon.b = { x: sx, y: sy, h: 0.3, vx: 0, vy: 0, vh: -BL.dusus };
  hm.balon.an = hm.saat();
  o.sim.ilerle(inisSuresi(hm.balon.b) * 1000 + 400);
  const pat = kayit.find((x) => x.tip === 'balon' && x.h === 'pat');
  assert.ok(pat, 'patlamadı');
  assert.equal(d.balon, null);
  assert.equal(o.misafir.durum.balon, null);
  const kayan = new Set(pat.kaymalar.map((k) => k.g));
  assert.ok(kayan.has(P), 'yanındaki tek parça dağılmadı');
  assert.ok(!kayan.has(S) && !kayan.has(A), 'oturmuş ya da birleşik parça dağıldı');
  for (const [k, g] of Object.entries(d.gruplar)) {
    if (kayan.has(Number(k))) continue;
    assert.ok(g.x === once[k].x && g.y === once[k].y, `kıpırdamaması gereken ${k} kıpırdadı`);
  }
  assert.ok(Math.hypot(d.gruplar[P].x - once[P].x, d.gruplar[P].y - once[P].y) > 0.8 * s, 'parça yeterince uzağa gitmedi');
  for (const k of kayan) assert.equal(d.gruplar[k].p.length, 1);
  o.sim.ilerle(800);
  ozetlerAyni(o, 'patladıktan sonra');
  // bir süre sonra yine gelir
  o.host.oturum.elHareket(yb.masa.x + 10, yb.masa.y + 10);
  o.misafir.oturum.elHareket(yb.masa.x + 30, yb.masa.y + 30);
  o.sim.ilerle(BL.ara[1] + 1000);
});

test('balon: iki el vurdukça havada kalır, uzun tutulunca uçup gider; basınca da vurulur, o basış parça tutmaz', () => {
  const o = kur(4243, 60);
  o.sim.ilerle(1500);
  const hm = o.host.host;
  hm.srnd = rastgeleUret(5);
  const d = hm.durum;
  const yb = d.yapboz;
  const s = yb.s;
  const kayit = olayKaydi(hm);
  hm.balonGetir(true);
  assert.ok(d.balon);
  const odalar = [o.host, o.misafir];
  let sira = 0;
  const bas = hm.saat();
  // sırayla biri balonun çizildiği yere elini götürür
  while (hm.saat() - bas < BL.omur + 8000 && !kayit.some((x) => x.tip === 'balon' && (x.h === 'pat' || x.h === 'git'))) {
    if (hm.balon) {
      const p = hm.balonSimdi();
      if (p.h < 0.55) {
        const g = balonGorunen(p, s);
        const oda = odalar[sira % 2];
        // el yandan gelip balona değer (ağdan el yeri ara ara gider: birkaç adım)
        for (let i = 0; i <= 4; i++) {
          oda.oturum.elHareket(g.x - (1.6 - 0.4 * i) * s, g.y + 0.3 * s * (1 - i / 4));
          o.sim.ilerle(50);
        }
        o.sim.ilerle(100);
        sira++;
      }
    }
    o.sim.ilerle(100);
  }
  const vur = kayit.filter((x) => x.tip === 'balon' && x.h === 'vur');
  assert.ok(!kayit.some((x) => x.tip === 'balon' && x.h === 'pat'), 'tutulurken patladı');
  assert.ok(kayit.some((x) => x.tip === 'balon' && x.h === 'git'), 'uçup gitmedi');
  assert.ok(vur.length >= 6, `az vuruş: ${vur.length}`);
  assert.deepEqual(new Set(vur.map((x) => x.o)), new Set([o.host.oturum.oyuncuId, o.misafir.oturum.oyuncuId]), 'iki el de vurmadı');
  o.sim.ilerle(300);
  assert.equal(o.misafir.durum.balon, null);
  // basma isteği: el balonun üstündeyse vurur
  hm.balonGetir(true);
  o.sim.ilerle(300);
  // balon alçalana kadar bekle
  while (hm.balonSimdi().h > 0.6) o.sim.ilerle(100);
  const g = balonGorunen(hm.balonSimdi(), s);
  o.misafir.oturum.elHareket(g.x, g.y);
  o.sim.ilerle(150);
  const n0 = kayit.length;
  o.misafir.oturum.istekGonder({ tur: 'balon', h: 'vur' });
  o.sim.ilerle(200);
  assert.ok(kayit.slice(n0 - 3).some((x) => x.tip === 'balon' && x.h === 'vur' && x.o === o.misafir.oturum.oyuncuId), 'basınca vurmadı');
  o.misafir.oturum.elHareket(yb.masa.x + 5, yb.masa.y + 5);
  o.sim.ilerle(600);
  assert.deepEqual(o.misafir.durum.balon, d.balon);
});

test('balon sesleri: gerçek kayıt, Sessiz de seçilebilir', () => {
  assert.equal(LISTE.balonPat[0].ad, 'Yumuşak patlama');
  assert.ok(LISTE.balonPat.some((x) => x.ad === 'Sessiz'));
  assert.ok(LISTE.balonVur.some((x) => x.ad === 'Sessiz'));
  for (const x of [...LISTE.balonPat, ...LISTE.balonVur]) for (const f of x.dosyalar) assert.match(f, /^(wubitog-pop-\d|kenney-impactSoft_medium_00\d)\.mp3$/);
});
