// Hareketli yapboz: parçaların atlas yerleşimi ve her karede videonun doğru parçasının alınması.
import test from 'node:test';
import assert from 'node:assert/strict';
import { VideoParcalar } from '../js/cizim/video-parca.js';

// çizim çağrılarını kaydeden sahte tuval
function sahteTuval(w, h) {
  const cagri = [];
  const ctx = new Proxy(
    { cagri },
    {
      get(o, k) {
        if (k in o) return o[k];
        return (...a) => cagri.push([k, ...a]);
      },
      set(o, k, v) {
        o[k] = v;
        return true;
      },
    },
  );
  return { width: w, height: h, getContext: () => ctx };
}

function kur(n, olcek = 1.2) {
  const parcalar = [];
  const resimler = [];
  const sutun = 10;
  const pw = 40;
  const ph = 30;
  for (let i = 0; i < n; i++) {
    const kx = (i % sutun) * pw - 10;
    const ky = Math.floor(i / sutun) * ph - 10;
    const w = Math.ceil((pw + 20) * olcek) + 4 + (i % 3);
    const h = Math.ceil((ph + 20) * olcek) + 4 + (i % 2);
    parcalar.push({ id: i, kutu: { x: kx, y: ky } });
    resimler.push({ kx, ky, olcek, on: { width: w, height: h }, golge: {}, tuvalYap: sahteTuval });
  }
  const kesim = { parcalar, gen: sutun * pw, yuk: Math.ceil(n / sutun) * ph };
  const yollar = Object.fromEntries(parcalar.map((p) => [p.id, {}]));
  return { kesim, resimler, yollar };
}

test('atlas: parça yerleri üst üste binmez ve atlasın içinde kalır', () => {
  for (const n of [60, 100, 150]) {
    const { kesim, resimler, yollar } = kur(n);
    const v = new VideoParcalar({ kesim, resimler, yollar });
    const W = v.atlas.width;
    const H = v.atlas.height;
    const kutular = resimler.map((r) => r.atlas);
    for (const a of kutular) {
      assert.equal(a.c, v.atlas);
      assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= W && a.y + a.h <= H, `${n}: dışarı taşan yer`);
    }
    for (let i = 0; i < kutular.length; i++)
      for (let j = i + 1; j < kutular.length; j++) {
        const a = kutular[i];
        const b = kutular[j];
        const ayri = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        assert.ok(ayri, `${n}: ${i} ile ${j} üst üste`);
      }
  }
});

test('her karede her parçaya videonun ona düşen dikdörtgeni çizilir', () => {
  const { kesim, resimler, yollar } = kur(60);
  const v = new VideoParcalar({ kesim, resimler, yollar });
  const kare = { width: kesim.gen * 2, height: kesim.yuk * 3 };
  const c = v.atlas.getContext('2d');
  c.cagri.length = 0;
  v.guncelle(kare);
  const cizim = c.cagri.filter((a) => a[0] === 'drawImage' && a[1] === kare);
  assert.equal(cizim.length, 60);
  cizim.forEach(([, , sx, sy, sw, sh, dx, dy, dw, dh], i) => {
    const r = resimler[i];
    const k = r.olcek;
    assert.ok(Math.abs(sx - (r.kx - 2 / k) * 2) < 1e-9);
    assert.ok(Math.abs(sy - (r.ky - 2 / k) * 3) < 1e-9);
    assert.ok(Math.abs(sw - (r.on.width / k) * 2) < 1e-9);
    assert.ok(Math.abs(sh - (r.on.height / k) * 3) < 1e-9);
    assert.deepEqual([dx, dy, dw, dh], [r.atlas.x, r.atlas.y, r.atlas.w, r.atlas.h]);
    assert.equal(r.surum, 1);
  });
  // en sonda bir kez siluetle kırpma, bir kez kenar kabartması
  const son = c.cagri.filter((a) => a[0] === 'drawImage').slice(-2);
  assert.equal(son[0][1], v.maske);
  assert.equal(son[1][1], v.ust);
});
