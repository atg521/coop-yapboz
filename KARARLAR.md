# KARARLAR

Gece boyunca soru sormadan verilen kararlar ve nedenleri.

1. **Repo özel (private) açıldı.** Bu ortam sadece özel repo açabiliyor. GitHub Pages ücretsiz hesapta herkese açık repo istiyor; sabah repoyu herkese açık yapman gerekiyor (SABAH.md'de adımlar var).
2. **Derleme adımı yok, düz ES modülleri.** GitHub Pages'e dosyaları koymak yetsin, araç zinciri bozulmasın.
3. **Arayüz dili sade Türkçe.** Her düğme ve yazı sadece ne yaptığını söyler: "Oda kur", "Linki kopyala", "Bağlanıyor…", "Görsel seç", "Başla". Süslü, abartılı, "yapay zekâ yazmış gibi" kelime yok. Ünlem, emoji, pazarlama dili yok.
4. **TURN: PeerJS'in ücretsiz TURN'ü.** (24 Aralık'ta değişti.) İlk sürümde "TURN yok" kararı vardı ve gerekçesi yanlıştı: PeerJS hesapsız bir TURN ile gelir. Biz `config` verince PeerJS o varsayılanı bıraktığı için TURN siliniyordu. Şimdi aynı TURN `js/ayarlar.js` içinde açıkça yazılı, test de bunu denetliyor.
5. **Mesajlar JSON, görsel base64 parçalarla.** Kendi ilerleme yüzdemizi ve SHA-256 doğrulamamızı yapabilmek için PeerJS'in kendi ikili parçalamasına güvenmedik.
6. **Testler Node'da, gerçek WebRTC ile.** Tarayıcı indirmek bu ortamda kapalı. PeerJS'in aynı kodu `node-datachannel` (libdatachannel) ile Node'da gerçek DataChannel üstünden çalışıyor. İki ayrı Node süreci iki oyuncu.
7. **Parça sayısı tam olarak seçilen sayı.** Sütun×satır, görselin oranına en uygun bölen çifti.
8. **Tutulan parça ayrı konum mesajı taşımaz,** tutan elin konumuna bağlıdır. El ile parça hiç ayrışmaz.
9. **Misafir iyimser tutar.** 150 ms gecikmede bile basınca parça hemen ele gelir; host reddederse geri döner.
10. **Kendi elin alttan, karşı el üstten gelir.** Her ekranda kendi kolun sana yakın kenardan çıksın diye.
11. **Parça sayısı "yaklaşık" olabilir (en çok %10).** 16:9 görselde tam 100 parça kareye yakın olmuyor (10×10 parçalar 1,78 oranında, uzun dikdörtgen). Bu yüzden 13×8 = 104 gibi en yakın düzgün ızgara seçiliyor. Lobide gerçek sayı yazıyor ("104 parça (13 × 8)").
12. **Aynı anda tutma: kısa toplama penceresi.** İlk gelen kazansaydı host her yakın yarışı kazanırdı (misafirin isteği 75 ms yolda). Host, bir parça için gelen istekleri en yavaş oyuncunun tek yön gecikmesi kadar (en çok 250 ms) toplar, en erken basan kazanır. Her iki taraf da basınca parçayı hemen elinde görür; kaybedenin parçası geri döner. Testte kazananlar 21/29, 27/23 gibi dağıldı.
13. **Kilitli parça güvenliği.** Misafir saniyede bir "elimde şu var" der; host'a göre tuttuğu ama kendisinin tutmadığı bir parça varsa host onu serbest bırakır. Ayrıca istemci, kendisine verilmiş ama elinde olmayan tutmayı hemen bırakır. Bir parça hiç kimsede takılı kalmaz.
14. **Bağlantı 8 sn sessiz kalırsa kopmuş sayılır.** İki taraf saniyede 30 el mesajı yolluyor; 8 sn hiçbiri gelmezse bağlantı ölü. Sonra kendiliğinden yeniden bağlanır (0,5 sn'den 8 sn'ye artan bekleme).
15. **Görsel kayıt.** Host'un görseli ve misafire gelen görsel tarayıcının IndexedDB'sinde, oda bilgisi sekmenin sessionStorage'ında. Hiçbiri sunucuya gitmez. Host sayfayı yenilerse görsel oradan geri gelir; bulunamazsa lobi "yeni görsel seç" der.
16. **Görsel en çok 2048 px.** Daha büyükse tarayıcıda küçültülür. Saydamlık varsa PNG, yoksa JPEG (%90). 12 MP fotoğraf ~200-600 KB'ye iner, yerel testte 2 sn'nin altında gitti.
17. **Kol, ele en yakın kenardan gelir.** Kendi kolun tercihen alttan, karşı kol tercihen üstten. El başka bir kenara çok yaklaşırsa kol o kenardan gelir; yoksa kol ekranı boydan boya kesip parçaları kapatıyordu (ekran görüntüsünde gördüm, düzelttim).
18. **El tutarken vuramazsın.** Ele vurma boş elle yapılır. Vuran da parçayı bırakmadan vurabilse, vurulanın parçası düşer, vuranınki düşmez; haksız ve karmaşık.
19. **Çekişmede tutan da tıklayabilir.** Çekişme süresince fareyi bırakmak parçayı düşürmez; yoksa tutan taraf hızlı tıklayamazdı.
20. **Beşlik şaka sayılmaz.** Şakalar "kapalı"yken de çalışır; kimseye zararı yok.
21. **Karton arkası açık gri.** Masa ile aynı tonda olunca ters parça seçilmiyordu.
22. **Ters parça yerinde de taşınabilir** ama birleşmez ve oturmaz; çift tıkla düzelir (kim olursa).
23. **Fiske en çok 4 parçalık gruba atılır.** Büyük grupları kaydırmak ilerlemeyi bozmaz ama can sıkar.
24. **Testler Node'da, iki ayrı süreçte.** Gerçek tarayıcı indirilemiyor. Gerçek arayüz kodu (index.html + js/arayuz) happy-dom ile, tuval napi-rs/canvas ile, ağ gerçek WebRTC ile çalıştırıldı. Bu bir tarayıcı değil; CSS düzeni, gerçek fare, sürükle-bırak, Ctrl+V ve IndexedDB burada denenemedi.

## Şakalar: seçilenler ve elenenler

İstenenler: **parça kapma**, **ele vurma**, **ters çevirme**.

Benim eklediklerim (ARASTIRMA.md 6. bölümdeki kurallara göre: oyuncu tetikler, kısa, görünür, karşılığı var, ilerleme silmez):
- **Fiske (E):** elinin altındaki küçük parçayı (en çok 4 parça) kısa bir mesafe iter. Toparlaması bir hamle.
- **Gıdıklama (karşı ele tıkla):** karşı el yarım saniye titrer. Parça düşmez, sadece güldürür.
- **Beşlik (Q):** iki el yakınken ikisi de Q'ya basarsa çak, yıldız patlar. Tek kişi basarsa eli havada kalır ("ortada bırakılmak" da komik).

Elenenler:
- **Parçayı saklamak / cebe koymak:** yapbozu doğrudan engeller, karşı taraf ne olduğunu göremez.
- **Ekranı kapatmak, karartmak:** kontrolü elinden alır, komik değil sinir bozucu.
- **Kontrolleri ters çevirmek:** Moving Out incelemesindeki "neden oldu bilmiyorum" hissi; tutarsız kontrol bıktırıyor.
- **Oturmuş parçayı sökmek:** ilerleme siler, kural dışı.
- **Parçayı masanın öbür ucuna fırlatmak:** toparlaması uzun.
- **Karşı eli dondurmak:** kaçış yolu yok.

## 24 Aralık eklemeleri

25. **Aracı sunucu: Cloudflare TURN, küçük bir Worker ile.** (Emre'nin onayıyla.) PeerJS'in ücretsiz TURN'ü Emre'nin denemesinde hiç aracı yolu vermedi. "Kendi sunucumuz yok" kararı yalnız bu tek küçük parça için esnedi: Cloudflare hesabında çalışan bir Worker, TURN anahtarını saklar ve oyuna 6 saat geçerli kullanıcı adı/şifre verir (`https://coop-yapboz-turn.zlhwg82.workers.dev/turn`). Oyun yine GitHub Pages'te, anahtar repoda yok. Worker'ı kurup yükleyen ayrı bir oturum; kodu bu repoda değil.
26. **Worker'ın korunması tam değil.** Worker yalnız `https://atg521.github.io` ve yerel geliştirme adreslerinden gelen isteklere cevap verir. Ama `Origin` başlığını tarayıcı dışından herkes yazabilir; bu kontrol sadece başka sitelerin bir tarayıcıda kullanmasını zorlaştırır. Asıl sınırlar: IP başına dakikada 20 istek ve bilginin 6 saatte geçersiz olması. Biri bilgiyi alıp aracı sunucuyu kendi işi için kullanırsa Cloudflare'in ücretsiz kotası (ayda 1.000 GB) harcanır. Kotayı aşmak para tutabilir; Cloudflare panelinden kullanım takip edilmeli.
27. **Oyun tarafı:** PeerJS başlamadan (kuran ve misafir) bilgi Worker'dan alınır, en çok 5 sn beklenir. Gelirse PeerJS'in ücretsiz TURN'ü yerine Cloudflare'inki kullanılır; gelmezse eski ayarla sürer ve bir dakika sonra yeniden denenir. Bilgi süresinin dörtte üçünde yenilenir; misafir her bağlanma denemesinden önce süreye bakar. Tarayıcıların engellediği 53 numaralı kapı listeden çıkarılır.
28. **PeerJS "webrtc" hatasında misafir artık Peer'ı yıkmıyor.** Eskiden tek bir yolun eklenememesi bile bütün bağlantıyı baştan kurduruyordu.
