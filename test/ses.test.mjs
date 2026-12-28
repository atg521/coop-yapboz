// Sesler yalnız kayıtlardan çalar (kodla üretilen ses yok). Her türün seçenekleri, her seçeneğin birkaç
// kaydı var; her çalışta biri gelir, art arda aynısı gelmez. Listedeki her dosya gerçekten var ve
// KAYNAKLAR.md'de adı geçiyor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ses, ses } from '../js/ses/ses.js';
import LISTE from '../assets/ses/sesler.js';
import fs from 'node:fs';

test('ses: kayıt listesi, seçim, çalma isteği', () => {
  assert.equal(ses.varMi(), true);
  for (const tur of ['kayma', 'oturma', 'carpma', 'alkis', 'dokunma']) assert.ok(ses.varMi(tur), tur);
  ses.carpma(0.8);
  ses.kayma(600, 0.5, 70);
  assert.deepEqual(ses.calinan.slice(-2), ['carpma', 'kayma']);
  // listedeki her dosya var, KAYNAKLAR.md'de yazıyor, adı ve düzeyi var
  const kaynak = fs.readFileSync(new URL('../KAYNAKLAR.md', import.meta.url), 'utf8');
  for (const [tur, l] of Object.entries(LISTE))
    for (const k of l) {
      // yalnız "Sessiz" seçeneğinde kayıt yok
      if (k.ad === 'Sessiz') {
        assert.equal(k.dosyalar.length, 0, tur);
        continue;
      }
      assert.ok(k.ad && k.dosyalar.length > 0, tur);
      assert.ok(k.duzey > 0 && k.duzey <= 1, tur);
      for (const d of k.dosyalar) {
        assert.ok(fs.existsSync(new URL(`../assets/ses/${d}`, import.meta.url)), d);
        assert.ok(kaynak.includes(d), `KAYNAKLAR.md'de yok: ${d}`);
      }
    }
  // sert ve tiz kayıtlar çıkarıldı (proje sahibi istemedi): şaplak, yumruk, el çırpma, kâğıt
  for (const l of Object.values(LISTE))
    for (const k of l) for (const d of k.dosyalar) assert.ok(!/slap|punch|clap|paper/i.test(d), `sert ses kalmış: ${d}`);
  assert.ok(!('saplak' in LISTE));
  // oyunda çalan (ilk) seçenek proje sahibinin seçtiği: fırlatma Sessiz, oturma Kitap koyma, çarpma ve
  // durdurma Hafif hışırtı; her listede Sessiz de var
  assert.deepEqual(['kayma', 'oturma', 'carpma', 'dokunma'].map((tur) => LISTE[tur][0].ad), ['Sessiz', 'Kitap koyma', 'Hafif hışırtı', 'Hafif hışırtı']);
  for (const tur of ['carpma', 'kayma', 'dokunma', 'oturma']) assert.ok(LISTE[tur].some((k) => k.ad === 'Sessiz'), tur);
  // durdurma (dürtme de) çarpmanın kayıtlarından, daha kısık
  assert.ok(LISTE.dokunma[0].dosyalar.every((d) => LISTE.carpma[0].dosyalar.includes(d)));
  assert.ok(LISTE.dokunma[0].duzey < LISTE.carpma[0].duzey);
  // çarpma ve fırlatma için en az 4 seçenek (Sessiz dışında), adları ayrı
  for (const tur of ['carpma', 'kayma']) {
    const adlar = LISTE[tur].map((k) => k.ad);
    assert.ok(adlar.length - 1 >= 4, tur);
    assert.equal(new Set(adlar).size, adlar.length, tur);
  }
  // klasördeki her kayıt listede kullanılıyor (kullanılmayan dosya kalmadı)
  const kullanilan = new Set(Object.values(LISTE).flatMap((l) => l.flatMap((k) => k.dosyalar)));
  for (const f of fs.readdirSync(new URL('../assets/ses/', import.meta.url)).filter((x) => x.endsWith('.mp3'))) assert.ok(kullanilan.has(f), `kullanılmayan ses dosyası: ${f}`);
  const s = new Ses({ carpma: [{ ad: 'a', duzey: 1, dosyalar: ['a.mp3'] }, { ad: 'b', duzey: 1, dosyalar: ['b1.mp3', 'b2.mp3', 'b3.mp3'] }], kayma: [] });
  assert.equal(s.varMi(), true);
  assert.equal(s.varMi('carpma'), true);
  assert.equal(s.varMi('kayma'), false);
  s.sec('carpma', 1);
  assert.equal(s.secim.carpma, 1);
  s.cal('carpma');
  assert.equal(s.calinan.at(-1), 'carpma');
  // art arda aynı kayıt gelmez, zamanla hepsi gelir
  const gelen = new Set();
  let onceki = null;
  for (let i = 0; i < 60; i++) {
    const d = s.dosyaSec('carpma', s.liste.carpma[1]);
    assert.notEqual(d, onceki);
    onceki = d;
    gelen.add(d);
  }
  assert.equal(gelen.size, 3);
  assert.equal(s.dosyaSec('carpma', s.liste.carpma[0]), 'a.mp3');
  // kodla ses üreten parça kalmadı
  const kod = fs.readFileSync(new URL('../js/ses/ses.js', import.meta.url), 'utf8');
  assert.ok(!/createOscillator|createBiquadFilter|getChannelData/.test(kod), 'kodla ses üretimi kalmış');
});

test('ses: çalma tarayıcı kurallarına uyar (stop, start\'tan sonra), hata oyunu durdurmaz', () => {
  // tarayıcıdaki gibi: başlamamış kaynak durdurulamaz
  const olaylar = [];
  const ctx = {
    state: 'running',
    currentTime: 1,
    destination: {},
    createBufferSource() {
      let basladi = false;
      return {
        playbackRate: { value: 1 },
        connect: (x) => x,
        start() {
          basladi = true;
          olaylar.push('start');
        },
        stop() {
          if (!basladi) throw new Error('InvalidStateError: stop before start');
          olaylar.push('stop');
        },
      };
    },
    createGain() {
      return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (x) => x };
    },
  };
  const s = new Ses({ kayma: [{ ad: 'k', duzey: 1, dosyalar: ['k.mp3'] }] });
  s.ctx = ctx;
  s.tamponlar.set('k.mp3', { duration: 0.6 });
  s.kayma(300, 0.5); // kaydın ortasında kısılır
  assert.deepEqual(olaylar, ['start', 'stop']);
  s.kayma(2000, 0.5); // kayıt zaten kısa: durdurmaya gerek yok
  assert.deepEqual(olaylar, ['start', 'stop', 'start']);
  // "Sessiz" seçiliyken hiçbir kaynak başlamaz
  const sessiz = new Ses({ kayma: [{ ad: 'Sessiz', duzey: 0, dosyalar: [] }, { ad: 'k', duzey: 1, dosyalar: ['k.mp3'] }] });
  sessiz.ctx = ctx;
  sessiz.tamponlar.set('k.mp3', { duration: 0.6 });
  sessiz.acik = true;
  const n0 = olaylar.length;
  sessiz.kayma(300, 0.5);
  assert.equal(olaylar.length, n0, 'sessizken ses çaldı');
  sessiz.sec('kayma', 1);
  sessiz.kayma(300, 0.5);
  assert.equal(olaylar.length, n0 + 2, 'seçilince çalmadı');
  // ses düğümü hata verse de çağıran hata görmez
  ctx.createBufferSource = () => {
    throw new Error('bozuk');
  };
  assert.doesNotThrow(() => s.kayma(300));
});
