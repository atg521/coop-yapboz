// Yüzük: açık lisanslı (CC0) yüzük modeli yüzük parmağının ilk boğumuna oturur, parmağın içine girmez,
// parmakla birlikte döner. Seçim host'a gider, iki ekranda da aynı yüzük görünür.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { kur } from './yardimci/kurulum.mjs';
import { glbOku } from '../js/cizim/canli-el/model.js';
import { objOku, yuzukYap } from '../js/cizim/canli-el/yuzuk.js';

function model() {
  const b = fs.readFileSync(new URL('../assets/el/el-sag.glb', import.meta.url));
  return glbOku(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

test('yüzük: model okunur, yüzük parmağına oturur, parmağın içine girmez', () => {
  const m = model();
  const obj = objOku(fs.readFileSync(new URL('../assets/el/yuzuk-paul-wortmann.obj', import.meta.url), 'utf8'));
  assert.ok(obj.P.length / 3 > 100 && obj.I.length % 3 === 0);
  const y = yuzukYap(m, obj);
  assert.ok(y, 'yüzük yapılamadı');
  const { O, d, e1, e2, r1, r2, ji, L } = y.yer;
  assert.equal(m.adlar[ji], 'ring-finger-phalanx-proximal');
  // halka parmağın kesitini sarıyor: her köşe eksene parmağın yarıçapından uzak, bant dar
  const ic = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let enYakin = Infinity;
  let enUzunEksen = 0;
  for (let i = 0; i < y.P.length; i += 3) {
    const p = [y.P[i] - O[0], y.P[i + 1] - O[1], y.P[i + 2] - O[2]];
    const x = ic(p, e1) / r1;
    const z = ic(p, e2) / r2;
    enYakin = Math.min(enYakin, Math.hypot(x, z));
    enUzunEksen = Math.max(enUzunEksen, Math.abs(ic(p, d)));
  }
  assert.ok(enYakin >= 1.0, `yüzük parmağın içine giriyor: ${enYakin.toFixed(2)}`);
  assert.ok(enYakin < 1.15, `yüzük parmaktan çok bol: ${enYakin.toFixed(2)}`);
  assert.ok(enUzunEksen < L * 0.25, 'bant çok geniş');
  // her köşe o boğuma (en az kısmen) bağlı, ağırlıklar toplamı 1
  for (let i = 0; i < y.J.length; i += 4) {
    let w = 0;
    let bagli = false;
    for (let k = 0; k < 4; k++) {
      w += y.W[i + k];
      if (y.J[i + k] === ji && y.W[i + k] > 0) bagli = true;
    }
    assert.ok(bagli && Math.abs(w - 1) < 1e-3, 'yüzük köşesi boğuma bağlı değil');
  }
});

test('yüzük: seçim host\'a gider, iki ekranda aynı; geçersiz değer yok sayılır', () => {
  const o = kur(95, 60);
  o.sim.ilerle(1500);
  const d1 = o.host.host.durum;
  const mid = o.misafir.oturum.oyuncuId;
  o.misafir.oturum.istekGonder({ tur: 'yuzuk', yuzuk: 'altin' });
  o.sim.ilerle(600);
  assert.equal(d1.oyuncular[mid].yuzuk, 'altin');
  assert.equal(o.misafir.oturum.durum.oyuncular[mid].yuzuk, 'altin');
  o.misafir.oturum.istekGonder({ tur: 'yuzuk', yuzuk: 'elmas' });
  o.sim.ilerle(600);
  assert.equal(d1.oyuncular[mid].yuzuk, 'altin');
  o.misafir.oturum.istekGonder({ tur: 'yuzuk', yuzuk: 'yok' });
  o.sim.ilerle(600);
  assert.equal(d1.oyuncular[mid].yuzuk, null);
  assert.equal(o.misafir.oturum.durum.oyuncular[mid].yuzuk, null);
});
