# NOTLAR

Proje sahibinin bu iş için verdiği talimat, kelimesi kelimesine. Her aşama başında yeniden okunur.

Mesajın ilk satırı (kod bloğunun dışında):

> oyundaki arayüzü, çok ai duran bi şekilde yapma oyun türkçe olabilir dedim ama türkçe olacaksa sade bir türkçe kullan abartı kelimeler kullanma. her kelime sadece ne yaptığını basitçe anlatsın arayüzde.

Kod bloğu:

```
Bu mesaj, bu projeyle ilgili önceki tüm mesajlarımın yerine geçer.

Bu gece uzun bir kodlama işi yapacaksın, ben uyuyorum. İşi KENDİ görevinde yap. Claude Code ya da Cowork oturumu BAŞLATMA, hızlı modu açma; kredim onları karşılamıyor.

İLK İŞ
GitHub hesabımda "coop-yapboz" adında yeni, herkese açık bir repo oluştur (doluysa "coop-yapboz-2"). main'e sadece README koy, "gece-1" dalını aç, DURUM.md push et. Repo açmana ve bu dala commit/push yapmana izin veriyorum. Onay ya da erişim gerekiyorsa HEMEN söyle, hâlâ uyanığım. Cevap vermezsem yerel git ile devam et, sonunda zip ver. Sonrasında soru sorma: makul olanı seç, nedenini KARARLAR.md'ye yaz.

HEDEF
Kız arkadaşımla ayrı bilgisayarlardan, tarayıcıda oynayacağımız iki kişilik online yapboz. İkimizin de ekranda animasyonlu bir eli var; o bir parçayı tutarken ben başkasını tutabiliyorum. Önce güzel ve keyifli bir yapboz. Trolleme oyunun kalbi değil, tadı tuzu: arada güldürür, yapbozu engellemez.
Öncelik: 1) akıcı ve tutarlı senkron 2) her görselden yapboz 3) canlı duran eller 4) şakalar.
Daha önce internetten hazır bir oyun denedik: güzeldi ama senkron çalışmıyordu. Sıfırdan yaz.

KESİN KARARLAR
- Statik site, GitHub Pages'te çalışacak. Kendi sunucumuz yok. Dosya yolları göreli.
- Bağlantı PeerJS (WebRTC). Ben oda kurarım, o linkle girer.
- Tek karar verici oda kuranın tarayıcısı. Misafir istek yollar, sonucu host belirler; şakalar dahil.
- Tutulan parça tutana kilitli. Aynı anda istenirse host tek kazanan seçer.
- Karşı tarafın eli ara kare doldurularak akar, ışınlanmaz. Kendi elim gecikmesiz.
- Kopunca otomatik yeniden bağlanma ve tam durum eşitleme. Kopanın tuttuğu parça serbest kalır.
- Çizgi film tarzı eller. Arayüz Türkçe. Bilgisayar öncelikli, dokunmatik de çalışsın.
- Şimdilik 2 kişi, ama oyuncular kodda liste olarak dursun; ileride 4 kişi olabilir.

AŞAMA 0: ARAŞTIRMA (kod yok)
- Linkleriyle araştır: online yapbozlarda senkron ve interpolasyon, açık kaynak örnekler, PeerJS'in güncel hâli ve TURN seçenekleri, parça kesme ve birleşen gruplar, oyunlarda çizgi film eli animasyonu.
- Friend slop ve co-op oyunlarda küçük şakaları araştır: ne güldürüyor, ne bıktırıyor?
- El için ayrıntılı analiz yaz: parmak, avuç, bilek, kol, her poz, geçiş süreleri.
- ARASTIRMA.md ve PLAN.md yaz. Her aşamaya ölçülebilir kabul şartı koy.

AŞAMA 1: SENKRON
Bağlantı testi ekranı (durum, gecikme, doğrudan mı aktarmalı mı, anlaşılır hata), oda ve link, 12 parça, basit el, tutma, bırakma, yerine oturma, yeniden bağlanma.

AŞAMA 2: GÖRSELDEN YAPBOZ VE ELLER
- Oda kuran görselini dosya seçerek, sürükleyerek ya da Ctrl+V ile verir. Hazır yapboz listesi yok.
- 12, 24, 60 ya da 100 parça. Kesim önizlemesi. Gerçek girinti çıkıntılar, birleşen gruplar.
- Yatay, dikey, kare görseller bozulmaz. Büyük görsel tarayıcıda küçültülür.
- Görsel misafire bağlantıdan gider, yüzdesi görünür, iki tarafta tam yüklenmeden oyun başlamaz. Kesim iki tarafta birebir aynı.
- Görsel hiçbir sunucuya ya da repoya yüklenmez. Testte kodla üretilmiş resim kullan.
- Bitince aynı odada yeni görselle devam edilir.
- İki animasyonlu el: açık, uzanan, tutan, çeken. Kol ekran kenarından gelir.

AŞAMA 3: PARÇA KAPMA
Karşıdakinin parçasına asıl, kısa çekişme, hızlı tıklayan alır.

AŞAMA 4: DİĞER ŞAKALAR
- Ele vurma: kısa bir el kaldırma, karşıdaki kaçabilir. Tutarsa el sarsılır, parça düşüp biraz kayar.
- Ters çevirme: masadaki boş parçanın karton arkası görünür, düzeltilmeden yerine oturmaz.
- Araştırmandan 2-3 küçük şaka da sen türet. Seçtiklerini, elediklerini ve nedenini yaz.
- Her şaka kısa, komik ve kolay toparlanır olsun. Oturmuş parçaya dokunulmaz, ilerleme silinmez.
- Bekleme süresi ve vurulana kısa koruma koy. Ayarlar tek dosyada dursun.
- Oda ayarı: kapalı / az / çok. Varsayılan "az".

BU GECE YOK: sesler, bitiş sahnesi, 4 kişi, yayınlama.

KENDİNİ DOĞRULA (her aşamada)
- İki ayrı tarayıcı oturumunu gerçekten bağlayan otomatik testler yaz. Dış bağlantı engelliyse yerel PeerServer kullan.
- Test et: aynı parçayı aynı anda tutma, 150 ms gecikme ve dalgalanma, kopma, sayfa yenileme, şakaların iki ekranda aynı sonuçlanması, 500 rastgele hamleden sonra iki tarafın birebir aynı olması.
- Görsel testleri: yatay, dikey, kare, 12 MP, saydam PNG.
- Ekran görüntüsü al ve gerçekten bak. Eller bozuk ya da ucuz duruyorsa düzelt.
- Aşama bitince kodu, hata arayan biri gibi baştan incele.
- Şartlar geçmeden ilerleme. Testi gevşetme ya da silme. Çalıştırmadığın şeye "çalışıyor" deme.

YOLUNU KAYBETME
- NOTLAR.md'ye bu mesajın tamamını kaydet.
- DURUM.md'yi her adımda güncelle: biten, yapılan, sıradaki, bilinen hatalar.
- Her aşama başında NOTLAR, PLAN ve DURUM'u yeniden oku.
- Aynı hatada 3 deneme başarısızsa nedenini araştır, başka yol dene. Olmazsa yaz, bağımsız işe geç.
- Acele etme. 4 aşamayı yarım yapmaktansa 2 aşamayı sağlam yap.

GIT VE GÜVENLİK
- Sadece gece-1 dalında çalış. Force push yapma. Her çalışan adımda push yap.
- Şifre, anahtar, kişisel fotoğraf, özel isim commit etme.
- Lisansı belirsiz kod, görsel, font kullanma. Kullandıklarını KAYNAKLAR.md'ye yaz.
- Hesap açma, ödeme yapma, oyunu hiçbir yerde yayınlama.

BİTİNCE
SABAH.md yaz ve buraya özetle: ne çalışıyor (test kanıtıyla), ne çalışmıyor, ne test edilemedi, verdiğin kararlar, hangi şakaları neden seçtiğin, ikimizin gerçek ağda deneyeceği 5 adım, GitHub Pages'i açma adımları, sıradaki iş.
```

## Ek not (koordinatörden aktarılan)

Arayüz "yapay zekâ yazmış" gibi durmasın. Türkçe sade; her düğme ve yazı sadece ne yaptığını söylesin (ör. "Oda kur", "Linki kopyala", "Bağlanıyor…", "Görsel seç").
