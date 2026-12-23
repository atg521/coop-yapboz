// Görsel testleri: yatay, dikey, kare, 12 MP, saydam PNG. Hepsi kodla üretilir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import { testGorseli } from './yardimci/test-gorseli.mjs';
import { gorselHazirla } from '../js/cizim/gorsel.js';
import { parcaDuzeni, kesimOlustur } from '../js/cekirdek/kesim.js';
import { yapbozKur } from '../js/cekirdek/durum.js';
import { parcaResimleri, parcaYollari } from '../js/cizim/parca-resim.js';
import { sha256 } from '../js/ag/gorsel-aktarim.js';

const kodla = async (c, mime, q) => new Uint8Array(mime === 'image/png' ? c.toBuffer('image/png') : c.toBuffer('image/jpeg', Math.round(q * 100)));
const ortam = { canvasOlustur: (w, h) => createCanvas(w, h), kodla };

const ORNEKLER = [
  { ad: 'yatay', w: 4000, h: 2250 },
  { ad: 'dikey', w: 2250, h: 4000 },
  { ad: 'kare', w: 3000, h: 3000 },
  { ad: '12MP', w: 4000, h: 3000 },
  { ad: 'saydam', w: 1800, h: 1200, saydam: true },
  { ad: 'kucuk', w: 640, h: 480 },
];

for (const o of ORNEKLER) {
  test(`görsel: ${o.ad} ${o.w}x${o.h}`, async () => {
    const kaynak = testGorseli(o.w, o.h, { saydam: o.saydam, tohum: o.w });
    const g = await gorselHazirla(kaynak, o.w, o.h, ortam);
    assert.ok(Math.max(g.gen, g.yuk) <= 2048, 'en uzun kenar ≤ 2048');
    if (Math.max(o.w, o.h) <= 2048) assert.deepEqual([g.gen, g.yuk], [o.w, o.h], 'küçük görsel büyütülmez');
    const oranFark = Math.abs(g.gen / g.yuk - o.w / o.h) / (o.w / o.h);
    assert.ok(oranFark < 0.01, `oran korunmalı: ${oranFark}`);
    assert.equal(g.mime, o.saydam ? 'image/png' : 'image/jpeg');
    // kodlanan dosya tekrar açılınca aynı boyutta
    const geri = await loadImage(Buffer.from(g.baytlar));
    assert.deepEqual([geri.width, geri.height], [g.gen, g.yuk]);
    if (o.saydam) {
      const c = createCanvas(geri.width, geri.height);
      c.getContext('2d').drawImage(geri, 0, 0);
      const px = c.getContext('2d').getImageData(5, 5, 1, 1).data;
      assert.ok(px[3] < 10, 'saydamlık korunmalı');
    }
    // her parça sayısında kesim ve ilk dağılım
    for (const adet of [12, 24, 60, 100]) {
      const dz = parcaDuzeni(g.gen, g.yuk, adet);
      assert.ok(Math.abs(dz.adet - adet) <= adet * 0.1);
      assert.ok(dz.parcaOrani > 0.6 && dz.parcaOrani < 1.67, `${o.ad} ${adet}: parça oranı ${dz.parcaOrani}`);
      const kur = yapbozKur({ tohum: 3, sutun: dz.sutun, satir: dz.satir, gen: g.gen, yuk: g.yuk, gorselHash: 'x', adet: dz.adet });
      assert.equal(Object.keys(kur.gruplar).length, dz.adet);
      const m = kur.yapboz.masa;
      assert.ok(m.w / m.h > 1.5 && m.w / m.h < 1.7, 'masa ekrana uygun oranda');
    }
    // parça resimleri üretilebiliyor (100 parça)
    const dz = parcaDuzeni(g.gen, g.yuk, 100);
    const kesim = kesimOlustur({ tohum: 5, sutun: dz.sutun, satir: dz.satir, gen: g.gen, yuk: g.yuk });
    const r = parcaResimleri({ kesim, gorsel: geri, olcek: 0.4, canvasOlustur: ortam.canvasOlustur, yollar: parcaYollari(kesim, Path2D) });
    assert.equal(r.length, dz.adet);
    void sha256;
  });
}
