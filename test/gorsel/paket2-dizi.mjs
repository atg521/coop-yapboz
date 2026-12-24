// 3. aşama, 2. paket görüntü dizileri (happy-dom + napi-rs/canvas; bir tarayıcı değildir): zorla oturtma
// ve fırlama, yorulan el, bir yeri gösterme. test/cikti/paket2-<ad>-ozet.png
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { baslat, surecler, kosulBekle, bekle } from '../yardimci/surec.mjs';
import { AYARLAR } from '../../js/ayarlar.js';

const require = createRequire(import.meta.url);
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const cikti = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'cikti');
fs.mkdirSync(cikti, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cy-p2d-'));

async function ozet(ad, kareler, merkez, kw = 440, kh = 300) {
  const n = kareler.length;
  const kolon = Math.min(n, 4);
  const satir = Math.ceil(n / kolon);
  const sayfa = createCanvas(kw * kolon, (kh + 22) * satir);
  const s = sayfa.getContext('2d');
  s.fillStyle = '#fff';
  s.fillRect(0, 0, sayfa.width, sayfa.height);
  for (let i = 0; i < n; i++) {
    const im = await loadImage(kareler[i].dosya);
    const x0 = Math.max(0, Math.min(im.width - kw, merkez[0] - kw / 2));
    const y0 = Math.max(0, Math.min(im.height - kh, merkez[1] - kh / 2));
    const ox = (i % kolon) * kw;
    const oy = Math.floor(i / kolon) * (kh + 22);
    s.drawImage(im, x0, y0, kw, kh, ox, oy + 22, kw, kh);
    s.fillStyle = '#222';
    s.font = '15px sans-serif';
    s.fillText(kareler[i].ad, ox + 6, oy + 16);
  }
  const dosya = path.join(cikti, `paket2-${ad}-ozet.png`);
  fs.writeFileSync(dosya, sayfa.toBuffer('image/png'));
  console.log(`yazıldı: ${dosya}`);
}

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
  await host.komut('gorselVer', { w: 4000, h: 3000 }, 60000);
  await host.komut('parcaSec', { n: 60 });
  await host.komut('tikla', { el: 'basla' });
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.asama === 'oyun' && mm.gorselHazir && hh.ozet === mm.ozet && mm.gorunenEkran === 'ekran-oyun' };
  }, 60000, 'oyun');
  await bekle(1000);
  const kaydet = async (oda, ad, liste, on) => {
    const dosya = path.join(cikti, `paket2-${on}-${String(liste.length).padStart(2, '0')}.png`);
    await oda.komut('birlesikGoruntu', { dosya });
    liste.push({ dosya, ad });
  };
  await host.komut('birlesikGoruntu', { dosya: path.join(cikti, 'paket2-ust-cubuk.png') });

  // 1) zorla oturtma: tahtanın ortasındaki bir hücreye üç kez bastır, eğreti dursun, sonra fırlasın
  {
    const kareler = [];
    const hb = await host.komut('bilgi');
    const satir = 3;
    const hucre = satir * 9 + 4;
    let r = await host.komut('hucreyeBirak', { h: hucre });
    const g = r.gid;
    // kendi hücresiyse bir yan hücre
    await bekle(400);
    for (let i = 0; i < 2; i++) {
      r = await host.komut('hucreyeBirak', { g, h: hucre });
      await bekle(250);
      await kaydet(host, `${i + 2}. bastırma`, kareler, 'zorla');
      await bekle(250);
    }
    await bekle(500);
    await kaydet(host, 'eğreti', kareler, 'zorla');
    await bekle(AYARLAR.zorla.sure - 1300);
    for (let i = 0; i < 5; i++) {
      await kaydet(host, `fırlama ${i * 150} ms`, kareler, 'zorla');
      await bekle(150);
    }
    const son = await host.komut('bilgi');
    console.log(`zorla olayları: ${son.olaylar.filter((x) => ['bastirma', 'zorla', 'firladi'].includes(x)).join(',')}; hb ${hb.w}`);
    await ozet('zorla', kareler, [r.ekran[0], r.ekran[1] + 40], 460, 320);
  }

  // 2) yorulan el: misafir ağır kısmı tek elle tutar (host ekranından)
  {
    const kareler = [];
    const gk = await host.komut('buyukGrup', { n: 27, sutun: 7, sag: 2.5, asagi: 1.5 });
    await bekle(700);
    const t = await misafir.komut('oturumTut', { g: gk.g });
    if (!t.tuttu) throw new Error('misafir tutamadı');
    await bekle(AYARLAR.yorgunluk.uyari - 600);
    await kaydet(host, 'yorulmadan önce', kareler, 'yorgun');
    await bekle(900);
    for (let i = 0; i < 3; i++) {
      await kaydet(host, `yoruldu +${i * 1500} ms`, kareler, 'yorgun');
      await bekle(1500);
    }
    await bekle(AYARLAR.yorgunluk.dusurme - AYARLAR.yorgunluk.uyari - 4300);
    for (let i = 0; i < 4; i++) {
      await kaydet(host, `düşürme ${i * 500} ms`, kareler, 'yorgun');
      await bekle(500);
    }
    const hb = await host.komut('bilgi');
    const k = hb.eller.find((e) => !e.ben);
    console.log(`yorgun olayları: ${hb.olaylar.filter((x) => ['yoruldu', 'dusurdu'].includes(x)).join(',')}`);
    await ozet('yorgun', kareler, [k.x * hb.kam.k + hb.kam.ox + 60, k.y * hb.kam.k + hb.kam.oy + 40], 360, 260);
  }

  // 3) bir yeri gösterme (misafir ekranında host'un eli)
  {
    const kareler = [];
    const bos = await host.komut('bosYer');
    await host.komut('basiliTut', { sx: bos.sx, sy: bos.sy, ms: 800 });
    for (let i = 0; i < 3; i++) {
      await kaydet(misafir, `gösteriyor ${i * 300} ms`, kareler, 'gosterme');
      await bekle(300);
    }
    await host.komut('birak');
    const m = await misafir.komut('bilgi');
    const k = m.eller.find((e) => !e.ben);
    await ozet('gosterme', kareler, [k.x * m.kam.k + m.kam.ox, k.y * m.kam.k + m.kam.oy], 360, 280);
  }
} finally {
  for (const p of surecler) p.kill('SIGKILL');
}
