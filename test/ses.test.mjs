// Sesler yalnız kayıtlardan çalar: liste boşsa hiç ses yok (kodla üretilen ses kalmadı).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ses, ses } from '../js/ses/ses.js';
import LISTE from '../assets/ses/sesler.js';
import fs from 'node:fs';

test('ses: kayıt listesi, seçim, çalma isteği', () => {
  // şu an kayıt yok: ses yok, istek yine kaydedilir, hata vermez
  assert.equal(ses.varMi(), Object.values(LISTE).some((l) => l.length > 0));
  ses.saplak(0.8);
  ses.kayma(600, 0.5, 70);
  assert.deepEqual(ses.calinan.slice(-2), ['saplak', 'kayma']);
  // listedeki her dosya gerçekten var
  for (const l of Object.values(LISTE)) for (const k of l) assert.ok(fs.existsSync(new URL(`../assets/ses/${k.dosya}`, import.meta.url)), k.dosya);
  const s = new Ses({ saplak: [{ dosya: 'a.ogg' }, { dosya: 'b.ogg' }], kayma: [] });
  assert.equal(s.varMi(), true);
  assert.equal(s.varMi('saplak'), true);
  assert.equal(s.varMi('kayma'), false);
  s.sec('saplak', 1);
  assert.equal(s.secim.saplak, 1);
  s.cal('saplak');
  assert.equal(s.calinan.at(-1), 'saplak');
  // kodla ses üreten parça kalmadı
  const kod = fs.readFileSync(new URL('../js/ses/ses.js', import.meta.url), 'utf8');
  assert.ok(!/createOscillator|createBiquadFilter|getChannelData/.test(kod), 'kodla ses üretimi kalmış');
});
