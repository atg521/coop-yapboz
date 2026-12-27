// Hareketli yapboz normal oyunda: yapboz videolu olduğunu iki ekrana taşır (aktarım yazısı ve düğme bunu bilir);
// videosuz yapboz eskisiyle aynı. Video dosyasının kendisi görselle aynı yoldan (gorsel-aktarim) gider.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur } from './yardimci/kurulum.mjs';
import { yapbozKur } from '../js/cekirdek/durum.js';

test('hareketli yapboz: video işareti iki ekranda; kapalıyken alan bile yok', () => {
  const a = yapbozKur({ tohum: 9, sutun: 4, satir: 3, gen: 960, yuk: 540, adet: 12, donuk: true });
  const b = yapbozKur({ tohum: 9, sutun: 4, satir: 3, gen: 960, yuk: 540, adet: 12, donuk: true, video: true });
  assert.equal('video' in a.yapboz, false);
  assert.equal(b.yapboz.video, true);
  assert.deepEqual(a.gruplar, b.gruplar);
  const o = kur(611, 12);
  o.sim.ilerle(1500);
  o.host.host.yeniYapboz({ tohum: 77, sutun: 4, satir: 3, gen: 960, yuk: 540, gorselHash: null, adet: 12, donuk: true, video: true });
  o.sim.ilerle(1500);
  assert.equal(o.misafir.durum.yapboz.video, true);
  assert.equal(o.host.durum.yapboz.video, true);
});
