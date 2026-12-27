// Karanlık masa: oda seçeneği yapbozla birlikte iki ekrana gider; kapalıyken yapbozda hiç yok (eski oyun aynı).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur } from './yardimci/kurulum.mjs';
import { yapbozKur } from '../js/cekirdek/durum.js';

test('karanlık masa: açıkken iki ekranda da yapbozda, kapalıyken yapbozda alan bile yok', () => {
  const acik = kur(51, 12, undefined, { karanlik: true });
  acik.sim.ilerle(1500);
  assert.equal(acik.host.durum.yapboz.karanlik, true);
  assert.equal(acik.misafir.durum.yapboz.karanlik, true);
  const kapali = kur(51, 12);
  kapali.sim.ilerle(1500);
  assert.equal('karanlik' in kapali.host.durum.yapboz, false);
  assert.equal('karanlik' in kapali.misafir.durum.yapboz, false);
  // parçaların yeri seçenekten etkilenmez
  const a = yapbozKur({ tohum: 9, sutun: 4, satir: 3, gen: 1600, yuk: 1200, adet: 12, donuk: true });
  const b = yapbozKur({ tohum: 9, sutun: 4, satir: 3, gen: 1600, yuk: 1200, adet: 12, donuk: true, karanlik: true });
  assert.deepEqual(a.gruplar, b.gruplar);
});
