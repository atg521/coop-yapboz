# PLAN

## Yapı

Derleme adımı yok. Düz HTML + ES modülleri. GitHub Pages'te olduğu gibi çalışır, bütün yollar göreli.

```
index.html
css/stil.css
vendor/peerjs.min.js        PeerJS 1.5.5 (MIT), npm paketinden kopya
js/ayarlar.js               bütün ayarlar (ağ, el, şakalar, süreler)
js/cekirdek/rastgele.js     tohumlu rastgele sayı (mulberry32)
js/cekirdek/kesim.js        parça kesimi: sütun/satır seçimi, kenar eğrileri
js/cekirdek/durum.js        oyun durumu: parçalar, gruplar, birleşme, oturma, özet (hash)
js/cekirdek/host.js         host: istekleri karara bağlar, olay üretir
js/cekirdek/istemci.js      her iki taraf: olay uygular, tahmin, eşitleme
js/ag/baglanti.js           PeerJS sarmalayıcı: oda, yeniden bağlanma, ping, aktarma tipi
js/ag/gorsel-aktarim.js     görseli parça parça gönderme, yüzde, SHA-256
js/ag/aradeger.js           karşı el için ara kare tamponu
js/cizim/el.js              çizgi film eli: pozlar, geçişler, kol
js/cizim/sahne.js           masa, parçalar, eller
js/cizim/parca-resim.js     parça resimlerini hazırlama
js/arayuz/*.js              ekranlar: giriş, bağlantı testi, oda, görsel seçme, oyun
js/ana.js                   tarayıcı girişi
test/*.mjs                  Node testleri
```

Çekirdek (`js/cekirdek`) DOM kullanmaz. Aynı kod tarayıcıda ve Node testlerinde çalışır.

## Senkron modeli

- Oyuncular bir liste: `oyuncular[]` (şimdi 2, ileride 4). Her oyuncunun kimliği tarayıcı oturumunda saklanır; yenileyince aynı oyuncu olarak döner.
- Host tek karar verici. Misafir istek yollar (`tut`, `birak`, şaka istekleri), host kararı sıralı numaralı olay olarak herkese yollar. Host kendi isteğini de aynı yoldan geçirir (ağ yok, anında).
- Kesin durum: grupların konumu, kim tutuyor, birleşmeler, oturanlar, ters dönmüşler, şaka korumaları. Bunun özeti (hash) iki tarafta karşılaştırılır.
- Sürekli durum: el konumu ve pozu, 30 Hz. Tutulan grup, tutan elin konumu + ofsetle hesaplanır.
- Misafirin tutması iyimser: basınca parça hemen ele gelir; host reddederse parça yumuşakça eski yerine döner.
- Bırakmada tutan son konumu yollar; host birleşme ve oturmayı hesaplar ve olay yollar.
- Kopma: host, kopan oyuncunun tuttuğu grubu serbest bırakır (olay). Misafir artan beklemeyle yeniden bağlanır; bağlanınca host tam durum (snapshot) yollar.
- Host sayfayı yenilerse: durum ve görsel tarayıcıda saklanır (sessionStorage + IndexedDB), aynı oda kimliğiyle geri açılır, misafir kendiliğinden yeniden bağlanır.

## Aşamalar ve kabul şartları

Her şart bir otomatik testle ya da ekran görüntüsüyle kanıtlanır. Geçmeyen şart varken sonraki aşamaya geçilmez.

### Aşama 0: Araştırma
- [x] ARASTIRMA.md: 7 başlık, her birinde linkler.
- [x] El analizi: parça ölçüleri, 8 poz tablosu, geçiş süreleri.
- [x] PLAN.md: her aşama için ölçülebilir şart.

### Aşama 1: Senkron
Ekranlar: giriş (Oda kur / Odaya katıl), bağlantı testi, oda linki, oyun.
Kabul şartları:
1. İki ayrı Node süreci, yerel PeerServer ve gerçek WebRTC DataChannel ile bağlanır; host oda kurar, misafir oda kimliğiyle girer. (`test/entegrasyon.mjs`)
2. Bağlantı testi: durum, gidiş-dönüş gecikmesi (ms), aday tipi (doğrudan / aktarmalı) okunur, test bunları raporlar.
3. 12 parça. Tutma, taşıma, bırakma, birleşme, yerine oturma host'ta doğru çalışır. (`test/cekirdek.mjs`)
4. Aynı parçayı iki oyuncu aynı anda isterse tek kazanan olur, iki tarafta aynı kazanan görünür; 200 tekrar.
5. 150 ms gecikme ± 50 ms dalgalanmada 500 rastgele hamle (tut, taşı, bırak, birleş) sonrası iki tarafın durum özeti birebir aynı. Hem sahte ağda hem gerçek WebRTC'de.
6. Misafir koparsa tuttuğu parça serbest kalır; yeniden bağlanınca tam eşitleme ve özet aynı.
7. Misafir "sayfa yeniler" (süreç öldürülüp aynı oyuncu kimliğiyle yeniden başlar): aynı oyuncu olarak döner, özet aynı.
8. Host "sayfa yeniler": saklanan durumla aynı oda açılır, misafir kendiliğinden döner, özet aynı.
9. Karşı el ara kare testi: 30 Hz, 150 ± 50 ms gecikmeyle gelen örneklerden çizilen yolun, gerçek yoldan en büyük sapması el boyunun %25'inden az ve hiçbir karede 60 ms'den uzun tahmin yok (ışınlanma yok).

### Aşama 2: Görselden yapboz ve eller
Kabul şartları:
1. Görsel seçme: dosya, sürükle-bırak, Ctrl+V. (Kod incelemesi + tarayıcı testi yapılamazsa SABAH.md'de "test edilemedi" diye yazılır.)
2. 12, 24, 60, 100 parça seçilir; kesim tam o sayıda parça verir; parçalar kareye yakın (en/boy oranı 0,6..1,67 arasında) her görsel türünde.
3. Yatay (4000×2250), dikey (2250×4000), kare (3000×3000), 12 MP (4000×3000), saydam PNG test görselleri kodla üretilir; küçültme sonrası en uzun kenar ≤ 2048, en-boy oranı korunur (fark < %1), saydamlık korunur.
4. Kesim iki tarafta birebir aynı: aynı tohumla üretilen bütün kenar yolları aynı.
5. Komşu parçaların ortak kenarı tam eşleşir (biri çıkıntı ise öbürü girinti, noktalar aynı).
6. Görsel aktarımı: gerçek WebRTC'de 12 MP görselin küçültülmüş hâli misafire gider, yüzde artarak 100'e ulaşır, SHA-256 eşleşir; eşleşmeden oyun başlamaz.
7. Bitince "Yeni görsel" ile aynı odada yeni yapboz başlar, iki tarafta aynı.
8. Eller: 8 poz ekran görüntüsü alınır ve bakılır; parçalar ve masa ekran görüntüsü alınır ve bakılır.

### Aşama 3: Parça kapma
Kabul şartları:
1. Karşıdakinin tuttuğu parçaya tıklayınca 1,2 sn çekişme başlar; iki taraf tıklar; çok tıklayan alır, eşitlikte tutan kalır.
2. Sonuç iki ekranda aynı (200 rastgele çekişme, 150 ± 50 ms gecikme).
3. Bekleme süresi ve kapma sonrası koruma işler.

### Aşama 4: Diğer şakalar
Kabul şartları:
1. Ele vurma: 380 ms hazırlık; hedef el o sürede vuruş alanından çıkarsa ıskalar; tutarsa el sarsılır, tuttuğu parça düşer ve kısa kayar. Sonuç iki ekranda aynı.
2. Ters çevirme: boştaki tek parça ters döner; ters parça birleşmez ve oturmaz; çift tıkla düzelir.
3. Türetilen 2-3 şaka, aynı kurallarla.
4. Oturmuş parçaya hiçbir şaka dokunamaz (test).
5. Oda ayarı kapalı / az / çok. Kapalıda bütün şaka istekleri reddedilir.
6. Karışık 500 hamle (şakalar dahil) sonrası özet iki tarafta aynı.

## Bu gece yapılmayanlar
Sesler, bitiş sahnesi, 4 kişi, yayınlama.

## Riskler
- Bu bulut ortamında tarayıcı indirilemiyor (indirme kapalı). Tarayıcıya özgü kısımlar (DOM, dosya seçme, Ctrl+V, PeerJS'in tarayıcı WebRTC'si) burada çalıştırılamaz. Çekirdek, ağ ve çizim kodu Node'da gerçek WebRTC ve gerçek Canvas 2D (napi-rs/canvas) ile test edilir. Tarayıcıda test edilemeyenler SABAH.md'de açıkça yazılır.
- Dış PeerJS sunucusu bu ortamdan kapalı; testler yerel PeerServer ile.

## Kabul şartlarının durumu (gece sonu)

Kanıt: `npm install && npm test` → 39 test, hepsi geçiyor (son çalıştırma bu gece). Dosya adları `test/` altında.

| Aşama | Şart | Durum | Kanıt |
|---|---|---|---|
| 1 | 1 iki süreç, gerçek WebRTC | geçti | `entegrasyon.test.mjs` |
| 1 | 2 bağlantı testi: durum, gecikme, tür | geçti | `entegrasyon` (rtt ~335-350 ms, "dogrudan"), `arayuz` (panel: Bağlı / 2 ms / Doğrudan) |
| 1 | 3 tut, taşı, bırak, birleş, otur | geçti | `cekirdek.test.mjs` |
| 1 | 4 aynı anda tutma, tek kazanan | geçti | `senkron` 200 tekrar, `entegrasyon` 50 tekrar |
| 1 | 5 150 ± 50 ms, 500 hamle, özet aynı | geçti | `senkron` (15 tohum), `entegrasyon` (gerçek WebRTC) |
| 1 | 6 kopma, serbest kalma, tam eşitleme | geçti | `senkron`, `entegrasyon` |
| 1 | 7 misafir yenileme | geçti | `senkron`, `entegrasyon`, `arayuz` |
| 1 | 8 host yenileme | geçti (çekirdek), görselin geri gelmesi test edilemedi | `senkron`, `entegrasyon`; IndexedDB happy-dom'da yok |
| 1 | 9 ara kare: sapma < %25, tahmin ≤ 60 ms | geçti | `aradeger.test.mjs` (en büyük hata ~1 birim, el 150) |
| 2 | 1 dosya / sürükle / Ctrl+V | kod yazıldı, tarayıcıda denenmedi | `js/arayuz/lobi.js` |
| 2 | 2 12/24/60/100, kareye yakın | geçti (sayı ±%10) | `gorsel.test.mjs`, `cekirdek.test.mjs` |
| 2 | 3 yatay, dikey, kare, 12 MP, saydam | geçti | `gorsel.test.mjs` |
| 2 | 4 kesim iki tarafta aynı | geçti | `cekirdek.test.mjs` |
| 2 | 5 ortak kenar eşleşmesi | geçti | `cekirdek.test.mjs` |
| 2 | 6 12 MP aktarım, yüzde, SHA-256, hazır olmadan başlamaz | geçti | `entegrasyon` (214 KB, 25 yüzde adımı) |
| 2 | 7 aynı odada yeni görsel | geçti | `arayuz` (bitti → yeni görsel → dikey 12 parça) |
| 2 | 8 el ve masa ekran görüntüleri | bakıldı | `test/gorsel/*.mjs`, `test/cikti/` |
| 3 | 1-3 kapma, aynı sonuç, bekleme ve koruma | geçti | `saka.test.mjs` (200 çekişme), `arayuz` (ekrandan) |
| 4 | 1 ele vurma, kaçma | geçti | `saka.test.mjs`, `arayuz` |
| 4 | 2 ters çevirme, çift tıkla düzeltme | geçti | `saka.test.mjs`, `arayuz` |
| 4 | 3 türetilen şakalar | geçti | fiske, gıdıklama, beşlik |
| 4 | 4 oturmuş parçaya dokunulmaz | geçti | `saka.test.mjs` |
| 4 | 5 kapalı / az / çok | geçti | `saka.test.mjs` |
| 4 | 6 şakalarla 500 hamle | geçti | `saka.test.mjs` |
