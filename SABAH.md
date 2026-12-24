# SABAH

Gece-1 sonucu. Kod `gece-1` dalında: https://github.com/atg521/coop-yapboz/tree/gece-1

## Ne çalışıyor (test kanıtıyla)

Komut: `npm install` sonra `npm test`. Son çalıştırma: **39 test, 39 geçti, 0 kaldı.** Gerçek WebRTC testi 5 kez üst üste geçti.

Testler üç katmanda:
1. **Sahte ağ (sanal saat):** 150 ms ± 50 ms gecikme.
   - aynı parçayı aynı anda tutma, 200 tekrar: her seferinde tek kazanan, iki ekranda aynı; iki taraf da kazanabiliyor
   - 500 rastgele hamle, 15 farklı tohum: üç kopya (host, host'un kendi görüntüsü, misafir) birebir aynı özet
   - kopma, misafir yenileme, host yenileme
   - şakalar: 200 çekişme, vurma ve kaçma, ters çevirme, kapalı/az/çok, şakalarla 500 karışık hamle
2. **Gerçek WebRTC:** iki ayrı Node süreci, gerçek PeerJS 1.5.5, gerçek DataChannel (libdatachannel), yerel PeerServer, uygulama katmanında 150 ± 50 ms gecikme.
   - bağlantı, gidiş-dönüş ~335-350 ms ölçüldü, tür "doğrudan"
   - 12 MP görsel 2048×1536'ya küçülüp (214 KB) bağlantıdan gitti, yüzde 25 adımda 100'e çıktı, SHA-256 aynı, misafir hazır olmadan oyun başlamadı
   - 50 eşzamanlı tutma (kazananlar 21/29), 500 rastgele hamle sonrası özet aynı
   - misafirin bağlantısı sertçe kesildi: tuttuğu parça serbest kaldı, kendiliğinden bağlandı, tam eşitlendi
   - misafir süreci öldürülüp aynı kimlikle başlatıldı: aynı oyuncu olarak döndü
   - host süreci öldürülüp kayıttan başlatıldı: aynı oda açıldı, misafir kendiliğinden döndü, oyun kaldığı yerden sürdü
3. **Gerçek arayüz kodu:** `index.html` + `js/arayuz` iki ayrı süreçte (happy-dom ile DOM, napi-rs/canvas ile tuval, gerçek WebRTC). Sırayla:
   giriş → "Oda kur" → link → misafir linkle girer → "Arkadaşın bağlandı" → 12 MP görsel → 24 parça önizleme → "Başla" → iki ekranda oyun → fareyle parça sürükleme → bağlantı paneli (Bağlı / 2 ms / Doğrudan) → Boşluk ile ele vurma → Q ile beşlik → F ile ters çevirme, çift tık ile düzeltme → karşının parçasına tıklayıp hızlı tıklayarak kapma → misafir yenileme → bitirme → "Yeni görsel" → dikey görselle 12 parça → host yenileme.

Ekran görüntülerine baktım (`node test/gorsel/el-pozlari.mjs`, `node test/gorsel/sahne.mjs`, `test/cikti/`): eller 9 pozda, parçalar kabartmalı, girinti çıkıntılar gerçek, karton arkası, saydam PNG, 100 parça. Bakınca düzelttiklerim: başparmak öbür parmaklarla aynı yöne bakıyordu; kol ekranı boydan boya kesiyordu; karton arkası masayla aynı renkteydi.

Testler bu hataları da yakaladı, düzelttim: kurulum sırasında gelen olayda çökme, "bağlantı koptu" uyarısının bir saniye sonra kaybolması, yenilenen misafire görselin tekrar gitmemesi, ağ yarışında bir parçanın kimsenin elinde olmadan kilitli kalması (üç farklı yol), görsel aktarımının ara sıra hiç başlamaması.

## Ne çalışmıyor / eksik
- **[24 Aralık düzeltme]** İlk sürümde TURN yoktu ve "ücretsiz TURN'ler hesap istiyor" yazmıştım. Yanlıştı: PeerJS kendi ücretsiz TURN'üyle (hesapsız) gelir, ama ayarlarda STUN listesi verdiğimiz için PeerJS o TURN'ü bırakıyordu. Gerçek denemede iki taraf sunucuya bağlandı, birbirine bağlanamadı. Şimdi TURN `js/ayarlar.js` içinde açıkça var. Ayrıntı: `DUZELTME-1.md`.
- Yakınlaştırma ve kaydırma yok. 100 parça küçük ekranda küçük kalır.
- Bu gece yapılmayanlar (planlı): ses, bitiş sahnesi, 4 kişi. Oyuncular kodda liste; 4 kişi için kol kenarları ve renkler hazır.
- Host yenilerse ve görsel bu tarayıcının deposunda yoksa, lobi "yeni görsel seç" der; yapboz baştan başlar.

## Ne test edilemedi
Bu ortamda tarayıcı yok (indirmesi kapalı) ve dış PeerJS sunucusuna çıkış kapalı. O yüzden:
- Gerçek Chrome/Firefox/Safari'de hiç açılmadı. CSS düzeni, gerçek fare ve dokunma, imleç gizleme, sürükle-bırak, Ctrl+V, dosya seçme penceresi bir tarayıcıda denenmedi.
- PeerJS'in ücretsiz bulut sunucusu (0.peerjs.com) ve STUN gerçek internette denenmedi.
- IndexedDB (yenilemede görselin geri gelmesi) denenmedi.
- Telefon/dokunmatik denenmedi.
- Arka plandaki sekmede (tarayıcı zamanlayıcıları yavaşlatır) davranış denenmedi.

## Verdiğim kararlar
Hepsi nedenleriyle `KARARLAR.md`'de (24 madde). Önemlileri:
- Repo özel açıldı; bu ortam herkese açık repo açamıyor.
- Arayüz sade Türkçe; her yazı ne yaptığını söylüyor ("Oda kur", "Linki kopyala", "Görsel seç", "Başla", "Bağlanıyor…"). Bütün yazılar `js/arayuz/metin.js` içinde, istediğin gibi değiştirebilirsin.
- Parça sayısı ±%10 (16:9 görselde 100 yerine 104), parçalar kare kalsın diye.
- Aynı anda tutmada host kısa bir pencerede istekleri toplayıp en erken basana verir; ilk geleni seçseydi host hep kazanırdı.
- Saniyelik "elimde ne var" raporu: hiçbir parça kimsede kilitli kalmaz.
- Tutarken ele vurulamaz; beşlik şaka sayılmaz (kapalıyken de çalışır).

## Hangi şakaları neden seçtim
- **İstenenler:** parça kapma (çekişme 1,2 sn, çok tıklayan alır, eşitlikte tutan kalır), ele vurma (Boşluk ya da sağ tık; el 0,38 sn havada kalır, karşı taraf görüp kaçabilir; tutarsa el sarsılır, parça düşüp kayar), ters çevirme (F; karton arkası görünür, çift tıkla düzelir, düzelmeden birleşmez ve oturmaz).
- **Eklediklerim:** fiske (E, küçük parçayı biraz iter), gıdıklama (karşı ele tıkla, el titrer, parça düşmez), beşlik (Q, ikisi basınca çak; tek kişi basarsa eli havada kalır).
- **Neden bunlar:** araştırmada (Overcooked, Moving Out, Peak geliştiricileri) güldüren şey oyuncunun kendi yaptığı kısa fiziksel şaka; bıktıran şey ilerlemenin silinmesi, kontrolün elinden alınması ve kaçış yolu olmaması. Seçtiklerimin hepsinin görünür bir hazırlığı ya da kolay bir karşılığı var; hiçbiri oturmuş parçaya dokunmuyor. Bekleme süreleri ve koruma `js/ayarlar.js` içinde (`saka`).
- **Elediklerim:** parça saklama, ekranı kapatma, kontrolleri ters çevirme, oturmuş parçayı sökme, parçayı uzağa fırlatma, eli dondurma (nedenleri KARARLAR.md'de).

## İkimizin gerçek ağda deneyeceği 5 adım
1. **Tek bilgisayar, iki sekme.** GitHub Pages açıldıktan sonra linki aç (ya da klasörde `npx serve .` çalıştırıp çıkan `http://localhost:...` adresi; dosyayı çift tıklayıp açmak çalışmaz). "Oda kur", linki kopyala, ikinci sekmede aç. Görsel seç, 24 parça, Başla. İki sekmede de parça taşı.
2. **Aynı Wi-Fi, iki bilgisayar.** Sen oda kur, o linki açsın. Üst çubuktaki "Bağlantı"ya bas: Sunucu "Bağlı", Bağlantı türü "Doğrudan", gecikme kaç ms bak.
3. **Farklı ağlar.** O evdeki Wi-Fi'de, sen telefonun hotspot'unda. Panelde ne yazdığını not al. Bağlanamazsa bağlantı panelinin ekran görüntüsünü iki taraftan da al.
4. **Asıl oyun.** 60 parçalık bir resim. Aynı parçaya aynı anda tıklayın, birbirinizin parçasını kapın, Boşluk ile ele vurun, F ile ters çevirin, Q ile beşlik çakın. İki ekranda aynı şey oluyor mu bakın.
5. **Kopma.** Oyunun ortasında o sayfayı yenilesin; sonra Wi-Fi'ını 10 sn kapatıp açsın; sonra sen sayfanı yenile. Her seferinde kaldığınız yerden devam ediyor mu bakın.

Bir şey bozulursa: F12 ile konsolu aç, kırmızı satırları kopyala. Konsolda `__yapboz.oda.durum` yazınca oyunun durumu görünür.

## GitHub Pages'i açma
1. https://github.com/atg521/coop-yapboz → **Settings** → **General** → en altta **Change repository visibility** → **Make public**. (Ücretsiz hesapta Pages sadece herkese açık repoda çalışıyor.)
2. **Settings** → **Pages** → **Build and deployment** → Source: **Deploy from a branch** → Branch: **gece-1**, klasör **/ (root)** → **Save**. (İstersen önce gece-1'i main'e birleştirip main'i seç.)
3. 1-2 dakika sonra adres: https://atg521.github.io/coop-yapboz/
4. Arkadaşına bu adresi değil, "Oda kur"dan sonra çıkan linki gönder.

Not: Repoda kişisel bilgi, anahtar ya da fotoğraf yok. Görseller oyun sırasında da hiçbir sunucuya gitmez; doğrudan iki tarayıcı arasında gider (PeerJS sunucusu sadece tanıştırır).

## Sıradaki iş
1. Senin 5 adımlık denemenden çıkan hataları düzeltmek (gerçek tarayıcıda ilk kez açılacak, küçük düzen hataları çıkabilir).
2. TURN: PeerJS'in ücretsiz TURN'ü yavaş ya da kapalı çıkarsa kendi TURN'ümüz gerekir (hesap ister, karar senin).
3. Yakınlaştırma/kaydırma (100 parça için).
4. Ses ve bitiş sahnesi.
5. 4 kişi.

## Dosyalar
- Oyun: `index.html`, `css/`, `js/`, `vendor/`
- Belgeler: `NOTLAR.md` (mesajının tamamı), `ARASTIRMA.md`, `PLAN.md` (kabul şartları ve durumları), `KARARLAR.md`, `KAYNAKLAR.md`, `DURUM.md`
- Testler: `test/`, ekran görüntüsü betikleri `test/gorsel/`
