// Oyun ekranının görüntüleri (60 ve 150 parça, iki el, tutan el, sağdaki resim): test/cikti/oyun-*.png
// Tuval gerçek çizim kodu; üst çubuk ve resim kutusu HTML olduğu için CSS ölçüsüne göre eklenir.
// Bir tarayıcı değildir (happy-dom + napi-rs/canvas).
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { baslat, surecler, kosulBekle, bekle } from '../yardimci/surec.mjs';

const cikti = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'cikti');
fs.mkdirSync(cikti, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cy-gor-'));
try {
  const sunucu = baslat('peer-sunucu.mjs', ['0']);
  const { port } = await sunucu.hazir;
  const host = baslat('tarayici-sureci.mjs', [], { URL: 'http://localhost:8080/oyun/index.html', PORT: String(port), DEPO_DOSYA: path.join(tmp, 'h.json') });
  await host.hazir;
  await host.komut('tikla', { el: 'oda-kur' });
  const b = await kosulBekle(async () => {
    const x = await host.komut('bilgi');
    return { tamam: x.link.includes('#oda='), ...x };
  }, 10000, 'lobi');
  const misafir = baslat('tarayici-sureci.mjs', [], { URL: b.link, PORT: String(port), DEPO_DOSYA: path.join(tmp, 'm.json') });
  await misafir.hazir;
  await kosulBekle(async () => ({ tamam: (await host.komut('bilgi')).lobiArkadas === 'Arkadaşın bağlandı' }), 30000, 'bağlantı');

  for (const [n, w, h] of [[60, 4000, 3000], [150, 3000, 2000]]) {
    await host.komut('gorselVer', { w, h }, 60000);
    await host.komut('parcaSec', { n });
    await host.komut('tikla', { el: 'basla' });
    await kosulBekle(async () => {
      const hh = await host.komut('bilgi');
      const mm = await misafir.komut('bilgi');
      return { tamam: hh.asama === 'oyun' && mm.gorselHazir && hh.ozet === mm.ozet };
    }, 60000, 'oyun');
    await bekle(1200);
    // misafir bir parça tutar, host'un eli başka bir parçaya uzanır
    const t = await misafir.komut('parcaSurukle', { birakma: true });
    if (!t.tutuyor) throw new Error('misafir tutamadı');
    await host.komut('eliParcayaGotur');
    await bekle(900);
    await host.komut('birlesikGoruntu', { dosya: path.join(cikti, `oyun-${n}-host.png`) });
    await misafir.komut('birlesikGoruntu', { dosya: path.join(cikti, `oyun-${n}-misafir.png`) });
    // host da bir parça tutar
    const t2 = await host.komut('parcaSurukle', { birakma: true });
    if (!t2.tutuyor) throw new Error('host tutamadı');
    await bekle(900);
    await host.komut('birlesikGoruntu', { dosya: path.join(cikti, `oyun-${n}-iki-tutan.png`) });
    await host.komut('birak');
    await misafir.komut('birak');
    await bekle(500);
    // yakın görünüm
    const p0 = await host.komut('eliParcayaGotur');
    await host.komut('tekerlek', { sx: p0.sx, sy: p0.sy, dy: -500 });
    await bekle(600);
    await host.komut('birlesikGoruntu', { dosya: path.join(cikti, `oyun-${n}-yakin.png`) });
    await host.komut('tus', { tus: '0' });
    const hb = await host.komut('bilgi');
    const mb = await misafir.komut('bilgi');
    if (hb.hatalar.length || mb.hatalar.length) throw new Error(`hatalar: ${hb.hatalar.join('\n')} ${mb.hatalar.join('\n')}`);
    console.log(`${n} parça: ${hb.sayac}`);
    // yeni görsel için lobiye dön
    await host.komut('tikla', { el: 'd-yeni' });
    await bekle(300);
  }
  console.log('yazıldı');
} finally {
  for (const p of surecler) p.kill('SIGKILL');
}
