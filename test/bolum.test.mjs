// Büyük mesajlar: PeerJS'in JSON kanalı 16300 bayttan büyük tek mesajı göndermez (kanal kapanır). 150 parçalık
// yapbozun durumu bundan büyük; kanal bölüp gönderir, öbür uç birleştirir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kanalSar, mesajBol, bolumBirlestirici } from '../js/ag/baglanti.js';
import { yapbozKur } from '../js/cekirdek/durum.js';

// PeerJS gibi: 16300 bayttan büyük JSON mesajında hata
function sahteBaglanti() {
  const dinle = {};
  const c = {
    open: true,
    giden: [],
    on: (ad, f) => (dinle[ad] = f),
    send(m) {
      const n = new TextEncoder().encode(JSON.stringify(m)).length;
      if (n >= 16300) {
        dinle.error && dinle.error(new Error('Message too big for JSON channel'));
        return;
      }
      c.giden.push(m);
    },
    al: (m) => dinle.data(m),
  };
  return c;
}

test('büyük mesaj: 150 parçalık yapboz bölünüp gider, öbür uçta aynı gelir; küçük mesaj bölünmez', () => {
  const kur = yapbozKur({ tohum: 5, sutun: 15, satir: 10, gen: 1500, yuk: 1000, adet: 150, donuk: true, paylasim: true, sahte: true });
  const m = { t: 'olay', o: { tip: 'yapboz', ...kur, yapbozNo: 3, asama: 'oyun' }, ş: 'çğüşöı' };
  assert.ok(new TextEncoder().encode(JSON.stringify(m)).length > 16300);
  const a = sahteBaglanti();
  const ka = kanalSar(a);
  ka.gonder(m);
  ka.gonder({ t: 'el', x: 1 });
  assert.ok(ka.acik, 'kanal kapandı');
  assert.ok(a.giden.length > 2);
  const b = sahteBaglanti();
  const kb = kanalSar(b);
  const gelen = [];
  kb.onMesaj = (x) => gelen.push(x);
  // karışık sırayla da birleşir
  const bolumler = a.giden.filter((x) => x.t === '_bolum').reverse();
  for (const x of bolumler) b.al(x);
  b.al(a.giden.find((x) => x.t === 'el'));
  assert.deepEqual(gelen[0], JSON.parse(JSON.stringify(m)));
  assert.deepEqual(gelen[1], { t: 'el', x: 1 });
  assert.equal(mesajBol({ t: 'el', x: 1 }).length, 1);
  clearInterval(ka.nabiz);
  clearInterval(kb.nabiz);
});

test('büyük mesaj: bozuk bölüm yok sayılır, kanal çalışmaya devam eder', () => {
  const al = bolumBirlestirici();
  assert.equal(al({ t: '_bolum', id: 'x', i: 5, n: 2, v: 'a' }), null);
  assert.equal(al({ t: '_bolum', id: 'y', i: 0, n: 1, v: '{bozuk' }), null);
  assert.deepEqual(al({ t: 'el', x: 2 }), { t: 'el', x: 2 });
  const p = mesajBol({ uzun: 'a'.repeat(40000) });
  let son = null;
  for (const x of p) son = al(x);
  assert.equal(son.uzun.length, 40000);
});
