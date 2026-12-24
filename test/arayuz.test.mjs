// Arayüz uçtan uca: iki ayrı süreçte gerçek index.html + js/arayuz (happy-dom), gerçek WebRTC.
// Bir tarayıcı değil; DOM akışının ve çizim kodunun çalıştığını gösterir.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { baslat, surecler, kosulBekle, bekle } from './yardimci/surec.mjs';

const cikti = path.join(path.dirname(fileURLToPath(import.meta.url)), 'cikti');
fs.mkdirSync(cikti, { recursive: true });
after(() => {
  for (const p of surecler) p.kill('SIGKILL');
});

test('arayüz: oda kur, link, katıl, görsel seç, başla, parça taşı', { timeout: 240000 }, async () => {
  const sunucu = baslat('peer-sunucu.mjs', ['0']);
  const { port } = await sunucu.hazir;
  const tmp = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'cy-ui-'));
  const hostDepo = path.join(tmp, 'host.json');
  const misafirDepo = path.join(tmp, 'misafir.json');
  let host = baslat('tarayici-sureci.mjs', [], { URL: 'http://localhost:8080/oyun/index.html', PORT: String(port), DEPO_DOSYA: hostDepo });
  await host.hazir;
  let b = await host.komut('bilgi');
  assert.deepEqual(b.ekran, ['ekran-giris']);
  await host.komut('tikla', { el: 'oda-kur' });
  b = await kosulBekle(async () => {
    const x = await host.komut('bilgi');
    return { tamam: x.ekran[0] === 'ekran-lobi' && x.link.includes('#oda='), ...x };
  }, 10000, 'lobi açılmadı');
  console.log(`  link: ${b.link}`);
  assert.ok(b.baslaKapali, 'görsel yokken başla kapalı');
  assert.equal(b.baslaIpucu, 'Önce bir görsel seç.');

  const link = b.link;
  let misafir = baslat('tarayici-sureci.mjs', [], { URL: link, PORT: String(port), DEPO_DOSYA: misafirDepo });
  await misafir.hazir;
  await kosulBekle(async () => {
    const x = await misafir.komut('bilgi');
    return { tamam: x.bekleme === 'Bağlandı. Oda kuran görsel seçiyor.', ...x };
  }, 30000, 'misafir bağlanmadı');
  await kosulBekle(async () => {
    const x = await host.komut('bilgi');
    return { tamam: x.lobiArkadas === 'Arkadaşın bağlandı', ...x };
  }, 15000, 'host misafiri görmedi');

  await host.komut('gorselVer', { w: 4000, h: 3000 }, 60000);
  await host.komut('parcaSec', { n: 24 });
  b = await host.komut('bilgi');
  console.log(`  ${b.gorselDurum}, ${b.parcaBilgi}`);
  assert.equal(b.baslaKapali, false);
  assert.match(b.parcaBilgi, /parça/);
  await host.komut('onizleme', { dosya: path.join(cikti, 'arayuz-onizleme.png') });
  await host.komut('tikla', { el: 'basla' });

  await kosulBekle(async () => {
    const h = await host.komut('bilgi');
    const m = await misafir.komut('bilgi');
    return { tamam: h.asama === 'oyun' && m.asama === 'oyun' && m.gorselHazir && h.ozet === m.ozet && m.ekran[0] === 'ekran-oyun', h, m };
  }, 60000, 'oyun başlamadı');
  await bekle(1500);
  const surukle = await misafir.komut('parcaSurukle', { birakma: true });
  assert.ok(surukle.tutuyor, 'misafir parçayı tuttu');
  await bekle(800);
  await host.komut('goruntu', { dosya: path.join(cikti, 'arayuz-host.png') });
  await misafir.komut('goruntu', { dosya: path.join(cikti, 'arayuz-misafir.png') });
  await misafir.komut('birak');
  const s2 = await host.komut('parcaSurukle', { yerine: true });
  assert.ok(s2.tutuyor, 'host parçayı tuttu');
  await kosulBekle(async () => {
    const h = await host.komut('bilgi');
    const m = await misafir.komut('bilgi');
    return { tamam: h.ozet === m.ozet && !h.tutma, h: h.ozet, m: m.ozet };
  }, 15000, 'özetler eşitlenmedi');
  let h = await host.komut('bilgi');
  let m = await misafir.komut('bilgi');
  console.log(`  üst çubuk: host "${h.ustDurum}", misafir "${m.ustDurum}"`);
  assert.match(h.ustDurum, /^Bağlı/);
  assert.match(m.ustDurum, /^Bağlı/);

  // bağlantı paneli
  const p = await misafir.komut('panel');
  console.log(`  panel: ${JSON.stringify(p)}`);
  assert.equal(p.sunucu, 'Bağlı');
  assert.equal(p.arkadas, 'Bağlı');
  assert.match(p.gecikme, /ms$/);
  assert.equal(p.tur, 'Doğrudan');

  // şaka: misafir elini host'un eline götürüp boşluğa basar
  await misafir.komut('eliKarsiyaGotur');
  await bekle(500);
  await misafir.komut('tus', { tus: ' ' });
  await bekle(1200);
  h = await host.komut('bilgi');
  assert.ok(h.olaylar.includes('vurusBasla') && h.olaylar.includes('vurus'), `host vuruşu gördü: ${h.olaylar.join(',')}`);
  await host.komut('goruntu', { dosya: path.join(cikti, 'arayuz-vurus.png') });
  // beşlik
  await host.komut('eliKarsiyaGotur');
  await bekle(400);
  await host.komut('tus', { tus: 'q' });
  await bekle(150);
  await misafir.komut('tus', { tus: 'q' });
  await bekle(800);
  m = await misafir.komut('bilgi');
  assert.ok(m.olaylar.includes('beslik'), `beşlik: ${m.olaylar.join(',')}`);

  // ters çevirme: host F'ye basar, misafir çift tıklayıp düzeltir
  const hedef = await host.komut('eliParcayaGotur');
  await bekle(300);
  await host.komut('tus', { tus: 'f' });
  await kosulBekle(async () => ({ tamam: (await misafir.komut('bilgi')).tersSayisi === 1 }), 5000, 'parça ters dönmedi');
  await host.komut('eliKarsiyaGotur');
  await bekle(300);
  await host.komut('goruntu', { dosya: path.join(cikti, 'arayuz-ters.png') });
  console.log(`  ters çevrilen parça ekranda: ${Math.round(hedef.sx)},${Math.round(hedef.sy)}`);
  const mHedef = await misafir.komut('eliParcayaGotur');
  void mHedef;
  // misafir aynı (ters) parçaya gitsin: ters olanı bulamaz, bu yüzden host'un koordinatına göre değil kendi kamerasıyla
  await misafir.komut('ciftTikla', { sx: hedef.sx, sy: hedef.sy });
  await kosulBekle(async () => ({ tamam: (await host.komut('bilgi')).tersSayisi === 0 }), 5000, 'çift tıkla düzelmedi');

  // kapma: host bir parça tutar, misafir parçaya tıklayıp hızlı tıklar
  await bekle(1200);
  const tut = await host.komut('parcaSurukle', { birakma: true });
  assert.ok(tut.tutuyor);
  await bekle(600);
  await misafir.komut('eliKarsiyaGotur');
  await bekle(400);
  await misafir.komut('karsininParcasinaTikla', { tik: 12 });
  await bekle(2500);
  h = await host.komut('bilgi');
  m = await misafir.komut('bilgi');
  assert.ok(m.olaylar.includes('cekisme') && m.olaylar.includes('cekismeSonu'), `çekişme: ${m.olaylar.join(',')}`);
  assert.ok(m.tutma && m.tutma.g === tut.gid, 'hızlı tıklayan misafir parçayı aldı');
  assert.ok(!h.tutma, 'host parçayı kaptırdı');
  await misafir.komut('birak');
  await bekle(500);

  // misafir sayfayı yeniler: aynı oyuncu olarak döner, görsel tekrar gelir
  misafir.kill('SIGKILL');
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    return { tamam: hh.uyari === 'Arkadaşının bağlantısı koptu', u: hh.uyari };
  }, 20000, 'host kopmayı göstermedi');
  misafir = baslat('tarayici-sureci.mjs', [], { URL: link, PORT: String(port), DEPO_DOSYA: misafirDepo });
  await misafir.hazir;
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: mm.gorselHazir && hh.ozet === mm.ozet && mm.gorunenEkran === 'ekran-oyun' && !hh.uyari, hh: [hh.oyuncuSayisi, hh.uyari, hh.ozet], mm: [mm.gorunenEkran, mm.gorselHazir, mm.ozet, mm.kaplama] };
  }, 40000, 'misafir yenileme sonrası dönmedi');
  h = await host.komut('bilgi');
  assert.equal(h.oyuncuSayisi, 2, 'yeni oyuncu açılmadı');

  // bitir ve aynı odada yeni görselle devam
  await host.komut('hepsiniYerlestir');
  await kosulBekle(async () => {
    const mm = await misafir.komut('bilgi');
    const hh = await host.komut('bilgi');
    return { tamam: mm.asama === 'bitti' && mm.kaplama && mm.kaplama.startsWith('Bitti.'), k: mm.kaplama, a: [hh.asama, mm.asama, hh.oturan, mm.oturan, hh.tutma, hh.hatalar] };
  }, 15000, 'bitti görünmedi');
  h = await host.komut('bilgi');
  assert.equal(h.kaplama, 'Bitti.');
  const once = h.yapbozNo;
  await host.komut('tikla', { el: 'kaplama-dugme' });
  h = await host.komut('bilgi');
  assert.equal(h.gorunenEkran, 'ekran-lobi');
  await host.komut('gorselVer', { w: 1200, h: 2000 }, 60000);
  await host.komut('parcaSec', { n: 12 });
  await host.komut('tikla', { el: 'basla' });
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.asama === 'oyun' && mm.asama === 'oyun' && mm.yapbozNo === once + 1 && hh.ozet === mm.ozet && mm.gorselHazir, a: [hh.asama, mm.asama, mm.yapbozNo] };
  }, 60000, 'yeni yapboz başlamadı');
  await bekle(800);
  await misafir.komut('goruntu', { dosya: path.join(cikti, 'arayuz-dikey.png') });

  // host sayfayı yeniler: aynı oda açılır, görsel olmadığı için (happy-dom'da IndexedDB yok) lobi açılır
  host.kill('SIGKILL');
  await bekle(1000);
  host = baslat('tarayici-sureci.mjs', [], { URL: link, PORT: String(port), DEPO_DOSYA: hostDepo });
  await host.hazir;
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.ozet && hh.ozet === mm.ozet && mm.ustDurum.startsWith('Bağlı'), hh: hh.gorunenEkran, mm: mm.ustDurum };
  }, 40000, 'host yenileme sonrası misafir dönmedi');
  h = await host.komut('bilgi');
  console.log(`  host yenileme sonrası ekran: ${h.gorunenEkran}, yazı: ${h.gorselDurum}`);

  m = await misafir.komut('bilgi');
  assert.deepEqual(h.hatalar, [], `host hataları: ${h.hatalar.join('\n')}`);
  assert.deepEqual(m.hatalar, [], `misafir hataları: ${m.hatalar.join('\n')}`);
});

test('arayüz: yol bulunamayınca misafir ekranı takılan adımı ve yolları gösterir', { timeout: 120000 }, async () => {
  // Misafir hiçbir yol (aday) bulamaz ve karşınınkileri görmez: sunucuya ikisi de bağlanır,
  // aralarındaki bağlantı kurulamaz. Gerçek tarayıcıda yaşanan durum bu.
  const sunucu = baslat('peer-sunucu.mjs', ['0']);
  const { port } = await sunucu.hazir;
  const tmp = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'cy-yol-'));
  const host = baslat('tarayici-sureci.mjs', [], { URL: 'http://localhost:8080/oyun/index.html', PORT: String(port), DEPO_DOSYA: path.join(tmp, 'h.json'), ZAMAN_ASIMI: '3000' });
  await host.hazir;
  await host.komut('tikla', { el: 'oda-kur' });
  const { link } = await kosulBekle(async () => {
    const x = await host.komut('bilgi');
    return { tamam: x.link.includes('#oda=') && x.teshis && x.teshis.sunucu, ...x };
  }, 10000, 'oda kurulmadı');
  const misafir = baslat('tarayici-sureci.mjs', [], { URL: link, PORT: String(port), DEPO_DOSYA: path.join(tmp, 'm.json'), YOL_YOK: '1', ZAMAN_ASIMI: '3000' });
  await misafir.hazir;
  const m = await kosulBekle(async () => {
    const x = await misafir.komut('bilgi');
    return { tamam: !!x.beklemeHata && x.teshis.deneme >= 2, ...x };
  }, 40000, 'misafir hata göstermedi');
  console.log(`  misafir: "${m.bekleme}" / "${m.beklemeHata}" / ${JSON.stringify(m.teshis)}`);
  assert.equal(m.teshis.sunucu, true, 'misafir sunucuya bağlı');
  assert.equal(m.teshis.cevapGeldi, true, 'oda kuran cevap verdi');
  assert.equal(m.beklemeHata, 'Oda kuran cevap verdi ama aranızda bağlantı kurulamadı. Tekrar deneniyor.');
  assert.deepEqual(m.teshis.yerel, [], 'bu tarafta yol yok');
  // hata yazısı yeni deneme başlayınca silinmez
  for (let i = 0; i < 6; i++) {
    await bekle(500);
    const x = await misafir.komut('bilgi');
    assert.ok(x.beklemeHata, `hata yazısı kayboldu (adım ${x.teshis.adim})`);
  }
  const h = await host.komut('bilgi');
  console.log(`  host: "${h.lobiArkadas}" / ${JSON.stringify(h.teshis)}`);
  assert.ok(['arkadasDeniyor', 'arkadasBaglanamadi'].includes(h.teshis.adim), h.teshis.adim);
  assert.match(h.lobiArkadas, /Arkadaşın bağlanmaya çalış/);
  host.kill('SIGKILL');
  misafir.kill('SIGKILL');
  sunucu.kill('SIGKILL');
});

test('arayüz: aracı sunucu bilgisi Worker\'dan alınır; alınamazsa oyun eski ayarla bağlanır', { timeout: 120000 }, async () => {
  // Sahte Worker: /iyi Cloudflare biçiminde bilgi verir, /kotu 502 döner.
  const http = await import('node:http');
  const istekler = { iyi: 0, kotu: 0 };
  const worker = http.createServer((q, r) => {
    if (q.url === '/iyi') {
      istekler.iyi++;
      r.writeHead(200, { 'Content-Type': 'application/json' });
      r.end(JSON.stringify({ iceServers: [{ urls: ['turn:127.0.0.1:9?transport=udp'], username: 'k', credential: 's' }], sureSn: 21600 }));
    } else {
      istekler.kotu++;
      r.writeHead(502, { 'Content-Type': 'application/json' });
      r.end(JSON.stringify({ hata: 'turn alinamadi', kod: 500 }));
    }
  });
  await new Promise((c) => worker.listen(0, '127.0.0.1', c));
  const wp = worker.address().port;
  const sunucu = baslat('peer-sunucu.mjs', ['0']);
  const { port } = await sunucu.hazir;
  const tmp = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'cy-araci-'));
  const host = baslat('tarayici-sureci.mjs', [], { URL: 'http://localhost:8080/oyun/index.html', PORT: String(port), DEPO_DOSYA: path.join(tmp, 'h.json'), ARACI_ADRES: `http://127.0.0.1:${wp}/iyi` });
  await host.hazir;
  await host.komut('tikla', { el: 'oda-kur' });
  const { link } = await kosulBekle(async () => {
    const x = await host.komut('bilgi');
    return { tamam: x.link.includes('#oda=') && x.teshis && x.teshis.sunucu, ...x };
  }, 15000, 'oda kurulmadı');
  const misafir = baslat('tarayici-sureci.mjs', [], { URL: link, PORT: String(port), DEPO_DOSYA: path.join(tmp, 'm.json'), ARACI_ADRES: `http://127.0.0.1:${wp}/kotu` });
  await misafir.hazir;
  await kosulBekle(async () => {
    const x = await misafir.komut('bilgi');
    return { tamam: x.bekleme === 'Bağlandı. Oda kuran görsel seçiyor.', ...x };
  }, 40000, 'misafir bağlanmadı');
  const h = await host.komut('bilgi');
  const m = await misafir.komut('bilgi');
  console.log(`  host aracı: ${JSON.stringify(h.teshis.araci)}, misafir aracı: ${JSON.stringify(m.teshis.araci)}, istek: ${JSON.stringify(istekler)}`);
  assert.equal(h.teshis.araci.durum, 'hazir');
  assert.ok(h.teshis.araci.kalanSn > 21000);
  assert.equal(m.teshis.araci.durum, 'alinamadi');
  assert.match(m.teshis.araci.hata, /502/);
  assert.ok(istekler.iyi >= 1 && istekler.kotu >= 1);
  await misafir.komut('tikla', { el: 'bekleme-baglanti' });
  host.kill('SIGKILL');
  misafir.kill('SIGKILL');
  sunucu.kill('SIGKILL');
  worker.close();
});
