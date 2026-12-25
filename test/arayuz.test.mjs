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
  await host.komut('parcaSec', { n: 60 });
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

  // eski tuşlu şakalar (vurma, beşlik, ters çevirme, kapma) şimdilik kapalı: tuşlar bir şey yapmaz.
  // El karşı ele yavaşça gider: bir anda ışınlanırsa iki boş elin hızla buluşması sayılır ve oyunun kendi
  // beşliği (tuşsuz, 1. paket) çıkar; bu test yalnız tuşlu şakaları yokluyor.
  await misafir.komut('eliKarsiyaGotur', { yavas: true });
  await bekle(300);
  await misafir.komut('tus', { tus: ' ' });
  await misafir.komut('tus', { tus: 'q' });
  await host.komut('tus', { tus: 'q' });
  await host.komut('eliParcayaGotur', { yavas: true });
  await host.komut('tus', { tus: 'f' });
  await host.komut('tus', { tus: 'e' });
  await bekle(1200);
  h = await host.komut('bilgi');
  m = await misafir.komut('bilgi');
  for (const t of ['vurusBasla', 'vurus', 'ters', 'fiske']) {
    assert.ok(!h.olaylar.includes(t) && !m.olaylar.includes(t), `kapalı şaka çalıştı: ${t}`);
  }
  // tuşlu beşlik kapalı. Oyunun kendi beşliği (iki boş el hızla buluşunca, 1. paket) açık: o çarpışma
  // yönünü (dx, dy) taşır, tuşlu beşlik taşımaz. Testin elleri bir yerden bir yere ışınlandığı için
  // yükte arada bir gerçek beşlik çıkıyordu; o, kapalı şaka değildir.
  for (const b of [...(h.olayAyrinti || []), ...(m.olayAyrinti || [])])
    if (b.tip === 'beslik') assert.ok(b.dx !== undefined, `kapalı tuşlu beşlik çalıştı: ${JSON.stringify(b)}`);
  assert.equal(h.tersSayisi, 0);
  assert.equal(m.dokunmatikGorunur, false, 'şaka düğmeleri görünmemeli');
  assert.ok(!/Şaka/i.test(h.sayfaYazisi), 'sayfada şaka ayarı kalmamalı');

  // sağ üstte küçük resim ve parça sayacı; masa resmin solunda kalır
  assert.ok(h.resimGorunur && m.resimGorunur, 'resim görünmüyor');
  assert.match(h.sayac, /^Yerinde: \d+ \/ (5[6-9]|6[0-4])$/, "60 seçilince yaklaşık 60 parça");
  assert.ok(h.alanGen <= h.w - 90 && h.masaSag <= h.alanGen + 1, `masa resmin altına giriyor: ${h.masaSag} / ${h.alanGen}`);
  await host.komut('tikla', { el: 'd-resim' });
  assert.equal((await host.komut('bilgi')).resimBuyuk, true);
  await host.komut('tikla', { el: 'd-resim' });

  // döndürme: misafir bir parçaya tıklar (sürüklemeden), iki ekranda da 90° döner
  const don = await misafir.komut('parcayaTikla');
  await kosulBekle(async () => {
    const gh = await host.komut('grup', { g: don.gid });
    const gm = await misafir.komut('grup', { g: don.gid });
    return { tamam: gh.a === (don.once + 1) % 4 && gm.a === gh.a && gm.cizim.a === gh.a, gh: gh.a, gm: gm.a, once: don.once };
  }, 5000, 'tıkla döndürme olmadı');
  // tutarken R: kendi ekranımda hemen, karşıda biraz sonra döner
  const tutR = await host.komut('parcaSurukle', { birakma: true });
  assert.ok(tutR.tutuyor);
  await bekle(400);
  const a0 = (await host.komut('grup', { g: tutR.gid })).cizim.a;
  await host.komut('tus', { tus: 'r' });
  assert.equal((await host.komut('grup', { g: tutR.gid })).cizim.a, (a0 + 1) % 4, 'R hemen döndürmedi');
  await kosulBekle(async () => ({ tamam: (await misafir.komut('grup', { g: tutR.gid })).cizim.a === (a0 + 1) % 4 }), 5000, 'karşı ekranda dönmedi');
  await host.komut('goruntu', { dosya: path.join(cikti, 'arayuz-tutan-el.png') });
  await host.komut('birak');
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.ozet === mm.ozet && !hh.tutma, a: [hh.ozet, mm.ozet] };
  }, 10000, 'döndürme sonrası özetler eşitlenmedi');

  // yakınlaştırma: tekerlek; yakındayken de parça tutulur, karşı el doğru yerde görünür
  h = await host.komut('bilgi');
  const k0 = h.kam.k;
  // serbest bir parçanın üstünde yakınlaştır (yakınlaşılan nokta yerinde kalır)
  const p0 = await host.komut('eliParcayaGotur');
  const z = await host.komut('tekerlek', { sx: p0.sx, sy: p0.sy, dy: -600 });
  assert.ok(z.kam.k > k0 * 2, `yakınlaşmadı: ${k0} -> ${z.kam.k}`);
  const tutZ = await host.komut('parcaSurukle', {});
  assert.ok(tutZ.tutuyor, 'yakınken parça tutulamadı');
  await misafir.komut('imlec', { sx: 400, sy: 300 });
  await bekle(900);
  h = await host.komut('bilgi');
  m = await misafir.komut('bilgi');
  const karsi = h.eller.find((e) => !e.ben);
  assert.ok(karsi, 'karşı el görünmüyor');
  assert.ok(Math.hypot(karsi.x - m.el.x, karsi.y - m.el.y) < h.pw * 0.02, `karşı el yanlış yerde: ${JSON.stringify(karsi)} / ${JSON.stringify(m.el)}`);
  await host.komut('goruntu', { dosya: path.join(cikti, 'arayuz-yakin.png') });
  // boş yeri sürüklemek masayı kaydırır
  const bos = await host.komut('bosYer');
  assert.ok(bos.sx !== undefined, 'boş yer bulunamadı');
  const kOnce = (await host.komut('bilgi')).kam;
  const kk = await host.komut('masaSurukle', { sx: bos.sx, sy: bos.sy, dx: 60, dy: 30 });
  assert.ok(Math.abs(kk.kam.ox - kOnce.ox - 60) < 1 && Math.abs(kk.kam.oy - kOnce.oy - 30) < 1, `masa kaymadı: ${JSON.stringify([kOnce, kk.kam])}`);
  // 0: masanın tamamı
  await host.komut('tus', { tus: '0' });
  h = await host.komut('bilgi');
  assert.ok(Math.abs(h.kam.k - k0) < 1e-9, 'tamamı görünmedi');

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

  // bitir: son parça dışında hepsi yerine; son parça tek elle oturmaz, iki elle oturur
  await host.komut('hepsiniYerlestir');
  const kalan = await kosulBekle(async () => {
    const x = await host.komut('kalanGruplar');
    return { tamam: x.gruplar.length === 1, ...x };
  }, 10000, 'son parça kalmadı');
  const son = kalan.gruplar[0];
  assert.ok((await host.komut('oturumTut', { g: son })).tuttu);
  await bekle(300);
  await host.komut('oturumDogruYere');
  await host.komut('oturumBirak');
  await kosulBekle(async () => {
    const mm = await misafir.komut('bilgi');
    return { tamam: mm.ipucu === 'Son parça. İkiniz birlikte tutup yerine koyun.', i: mm.ipucu };
  }, 5000, 'son parça ipucu görünmedi');
  h = await host.komut('bilgi');
  assert.equal(h.asama, 'oyun', 'son parça tek elle oturdu');
  assert.ok((await host.komut('oturumTut', { g: son })).tuttu);
  await bekle(500);
  assert.ok((await misafir.komut('oturumTut', { g: son })).tuttu, 'misafir ikinci el olarak tutamadı');
  await kosulBekle(async () => {
    const hh = await host.komut('bilgi');
    const mm = await misafir.komut('bilgi');
    return { tamam: hh.tutma2.length === 1 && mm.tutma2.length === 1, h: hh.tutma2, m: mm.tutma2 };
  }, 5000, 'iki el tutmadı');
  await host.komut('oturumDogruYere');
  await misafir.komut('oturumDogruYere');
  await bekle(600);
  await misafir.komut('oturumBirak');
  await kosulBekle(async () => {
    const mm = await misafir.komut('bilgi');
    const hh = await host.komut('bilgi');
    return { tamam: mm.asama === 'bitti' && mm.kaplama && mm.kaplama.startsWith('Bitti.'), k: mm.kaplama, a: [hh.asama, mm.asama, hh.oturan, mm.oturan, hh.tutma, hh.hatalar] };
  }, 15000, 'bitti görünmedi');
  h = await host.komut('bilgi');
  assert.match(h.kaplama, /^Bitti\. Süre: \d+:\d\d$/);
  const once = h.yapbozNo;
  await host.komut('tikla', { el: 'kaplama-dugme' });
  h = await host.komut('bilgi');
  assert.equal(h.gorunenEkran, 'ekran-lobi');
  await host.komut('gorselVer', { w: 1200, h: 2000 }, 60000);
  await host.komut('parcaSec', { n: 100 });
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

test('arayüz: çoğaltılan sekme kendini host sanmaz, yeni oyuncu olarak girer; yenilenen sekme host kalır', { timeout: 120000 }, async () => {
  const sunucu = baslat('peer-sunucu.mjs', ['0']);
  const { port } = await sunucu.hazir;
  const tmp = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'cy-sekme-'));
  const depoA = path.join(tmp, 'a.json');
  const ortak = { PORT: String(port), SEKME_GRUBU: 'tarayici1' };
  const a = baslat('tarayici-sureci.mjs', [], { URL: 'http://localhost:8080/oyun/index.html', DEPO_DOSYA: depoA, ...ortak });
  await a.hazir;
  await a.komut('tikla', { el: 'oda-kur' });
  const ba = await kosulBekle(async () => {
    const x = await a.komut('bilgi');
    return { tamam: x.ekran[0] === 'ekran-lobi' && x.link.includes('#oda=') && x.ben, ...x };
  }, 10000, 'lobi açılmadı');
  await bekle(500);
  // "sekmeyi çoğalt": aynı adres, sekme deposunun kopyası
  const depoB = path.join(tmp, 'b.json');
  fs.copyFileSync(depoA, depoB);
  assert.ok(JSON.parse(fs.readFileSync(depoB, 'utf8'))['cy:hostOda'], 'kopya depoda oda kuran bilgisi olmalı (sınama koşulu)');
  const b = baslat('tarayici-sureci.mjs', [], { URL: ba.link, DEPO_DOSYA: depoB, ...ortak });
  await b.hazir;
  const bb = await kosulBekle(async () => {
    const x = await b.komut('bilgi');
    return { tamam: x.rol && x.bekleme === 'Bağlandı. Oda kuran görsel seçiyor.', ...x };
  }, 30000, 'kopya sekme misafir olarak bağlanmadı');
  assert.equal(bb.rol, 'misafir');
  assert.notEqual(bb.ben, ba.ben, 'kopya sekme aynı oyuncu kimliğini kullanıyor');
  const ha = await kosulBekle(async () => {
    const x = await a.komut('bilgi');
    return { tamam: x.lobiArkadas === 'Arkadaşın bağlandı', ...x };
  }, 15000, 'ilk sekme kopyayı arkadaş olarak görmedi');
  assert.equal(ha.rol, 'host');

  // ilk sekme yenilenir (kapanıp aynı depoyla açılır): başka sekme aynı kimlikle açık değil, host kalır
  a.kill('SIGKILL');
  await bekle(800);
  const a2 = baslat('tarayici-sureci.mjs', [], { URL: ba.link, DEPO_DOSYA: depoA, ...ortak });
  await a2.hazir;
  const x2 = await kosulBekle(async () => {
    const x = await a2.komut('bilgi');
    return { tamam: !!x.rol, ...x };
  }, 15000, 'yenilenen sekme açılmadı');
  assert.equal(x2.rol, 'host');
  assert.equal(x2.ben, ba.ben, 'yenilenen sekme kimliğini korumalı');
  const hb = await b.komut('bilgi');
  assert.deepEqual(hb.hatalar, [], `kopya sekme hataları: ${hb.hatalar.join('\n')}`);
});
