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

25. **Aracı sunucu: Cloudflare TURN, küçük bir Worker ile.** (Proje sahibinin onayıyla.) PeerJS'in ücretsiz TURN'ü proje sahibinin denemesinde hiç aracı yolu vermedi. "Kendi sunucumuz yok" kararı yalnız bu tek küçük parça için esnedi: Cloudflare hesabında çalışan bir Worker, TURN anahtarını saklar ve oyuna 6 saat geçerli kullanıcı adı/şifre verir (`https://coop-yapboz-turn.zlhwg82.workers.dev/turn`). Oyun yine GitHub Pages'te, anahtar repoda yok. Worker'ı kurup yükleyen ayrı bir oturum; kodu bu repoda değil.
26. **Worker'ın korunması tam değil.** Worker yalnız `https://atg521.github.io` ve yerel geliştirme adreslerinden gelen isteklere cevap verir. Ama `Origin` başlığını tarayıcı dışından herkes yazabilir; bu kontrol sadece başka sitelerin bir tarayıcıda kullanmasını zorlaştırır. Asıl sınırlar: IP başına dakikada 20 istek ve bilginin 6 saatte geçersiz olması. Biri bilgiyi alıp aracı sunucuyu kendi işi için kullanırsa Cloudflare'in ücretsiz kotası (ayda 1.000 GB) harcanır. Kotayı aşmak para tutabilir; Cloudflare panelinden kullanım takip edilmeli.
27. **Oyun tarafı:** PeerJS başlamadan (kuran ve misafir) bilgi Worker'dan alınır, en çok 5 sn beklenir. Gelirse PeerJS'in ücretsiz TURN'ü yerine Cloudflare'inki kullanılır; gelmezse eski ayarla sürer ve bir dakika sonra yeniden denenir. Bilgi süresinin dörtte üçünde yenilenir; misafir her bağlanma denemesinden önce süreye bakar. Tarayıcıların engellediği 53 numaralı kapı listeden çıkarılır.
28. **PeerJS "webrtc" hatasında misafir artık Peer'ı yıkmıyor.** Eskiden tek bir yolun eklenememesi bile bütün bağlantıyı baştan kurduruyordu.

## 24 Aralık, 1. aşama (onaylanan: el, sağdaki resim, 60/100/150, döndürme, yakınlaştırma)

29. **El:** generic-hand modeli (MIT). Tarayıcıda 3B çizim yok; model önceden 11 kare olarak resme basılır (açık → uzanan → tutan). El boyu tek ayar: `AYARLAR.el.boy` (ekranda px, bilekten orta parmak ucuna, şimdi 64; eskisinin yaklaşık yarısı). Yakınlaştırmayla değişmez. İki oyuncu da sağ el; kazak kolunun ve manşetin rengi oyuncunun rengi. Kol ekranın en yakın kenarından gelir, bileğe doğru daralır, kesik bilek manşetle örtülür. Tutarken parmaklar grubun kola bakan kenarına gelir, el parçanın üstünü kapatmaz (grup çok büyükse el imleçte kalır).
30. **Döndürme:** parçalar 0/90/180/270° dönük gelir (lobide "Döndürme: Açık/Kapalı", varsayılan açık). Grup durumu `a` (çeyrek tur) taşır; dünya noktası = döndür(a, doğru yerdeki nokta) + (x, y). Yalnız tam sayı çeyrek tur, kayan nokta açı yok, iki tarafta aynı sonuç. Aynı açıdaki komşular birleşir; yalnız `a = 0` olan grup yerine oturur. Boştaki grup kendi ortası etrafında, tutulan grup elin etrafında döner. Tutarken döndürme kendi ekranımda hemen görünür, host onaylar. Başkasının tuttuğu grup dönmez.
31. **Girdi:** basınca parça hemen tutulmaz; 4 px kayınca ya da 220 ms basılı kalınca tutulur. Kaymadan bırakılan basış "tık"tır ve döndürür. Tutarken R ya da sağ tık döndürür; dokunmada tutarken ikinci parmakla dokunmak döndürür. Boş yere basıp sürüklemek masayı kaydırır.
32. **Yakınlaştırma:** tekerlek (imlecin altı yerinde kalır), iki parmak, sağ alttaki +, −, Tümü düğmeleri, 0 tuşu. En çok 6 kat. Parça resimleri kademeli ölçeklerde yeniden çizilir, toplam piksel sınırı var (bellek). Eller dünya koordinatında gider, her ekran kendi kamerasıyla çizer; karşı el yakınlaşınca da doğru yerde (testte ölçüldü).
33. **Düzensiz kesim:** iç köşeler parça kısa kenarının %9'u kadar kayar, diş yeri, boyu, boynu ve eğimi parçadan parçaya daha çok değişir, kenar omuzları hafif dalgalı. Oyun durumu (birleşme, oturma) yine ızgaraya göre; kesim yalnız çizimi değiştirir.
34. **Referans resim** sağ üstte hep görünür, küçük (genişlik 90-220 px). Masa, resmin solunda kalan alana sığdırılır, resim masayı kapatmaz. "Resmi büyüt" düğmesi büyütür ve küçültür. Üst çubukta "Yerinde: n / toplam".
35. **Parça sayısı 60, 100, 150.** Görselin en-boy oranına göre ızgara seçilir, sayı tam tutmayabilir (4:3 görselde 60 → 63). Lobide ve üst çubukta gerçek sayı yazar.
36. **Eski tuşlu şakalar kapalı** (`AYARLAR.saka.tuslarAcik = false`): kapma, vurma, fiske, gıdıklama, beşlik, ters çevirme. Ekranda düğmesi yok, tuşları bir şey yapmaz, host bu istekleri yok sayar. Kod duruyor; testleri `saka.test.mjs` içinde ayar açılarak çalışıyor. Lobideki şaka ayarı kalktı.
37. **Sekme çoğaltma:** tarayıcının "sekmeyi çoğalt" komutu sekme deposunu kopyalıyordu, kopya sekme kendini aynı oyuncu ve host sanıyordu. Açılışta aynı tarayıcının açık sekmelerine BroadcastChannel ile sorulur; aynı oyuncu kimliğiyle açık bir sekme 250 ms içinde cevap verirse yeni sekme kendine yeni kimlik alır ve misafir olarak girer. Yenilenen sekmede eski sayfa kapandığı için cevap gelmez, host kalır.
38. **Test değişikliği:** `senkron.test.mjs` 500 hamle testindeki "en az bir birleşme" şartı artık bütün koşu boyunca sayılıyor. Eskiden yalnız son açılan yapboza bakıyordu; o yapboz yeni açılmışsa (koşuda 4 yapboz bitti) şart rastlantıyla tutmuyordu. Yeni yapboz açılmadıysa eski şart da duruyor.

## 24 Aralık, 2. aşama (onaylanan: eller çarpışır, büyük kısımlar ağır, son parça iki elle)

39. **İki elle tutma.** Başkasının tuttuğu gruba ikinci el olarak tutunulur (grup durumunda `t2`, `ox2`, `oy2`). Grup iki elin istediği yerlerin ortasında durur. Biri bırakınca öbürü tek başına tutmaya devam eder. Aynı anda basılırsa önce basan tutar, öbürü ikinci el olur. İki elle tutulan grup dönmez.
40. **Çekiştirme.** İki elin istediği yerler parça boyunun 0,9 katından fazla ayrılır ve bu 160 ms sürerse, son 250 ms'de eli daha hızlı giden alır, öbürünün eli boşalır. Kaybeden 0,9 sn o gruba yeniden tutunamaz. Ayrı tuş yok, sonuç hareketten çıkar. Karşılaştırma iki elin aynı andaki yeriyle yapılır (host, misafirin el örneklerini host saatiyle tutar).
41. **Çarpışma.** Host her elin son 0,7 sn'lik geçmişini tutar; misafirin örnekleri gönderildiği anın host saatiyle işaretlidir. Bir elin son hareketi, karşı elin aynı andaki yerleriyle karşılaştırılır; böylece 150 ms gecikmede de iki taraf için aynı kural geçer. Hız el boyu/sn ile ölçülür (ekrandaki el boyuna göre, yakınlaştırmadan bağımsız). Sınırlar: 14 el boyu/sn (normal ekranda yaklaşık 900 px/sn, hızlı bir savurma); temas mesafesi 0,6 el boyu. Altındaki değme yalnız eli sarsar. Düşen grup çarpma yönünde 0,45-0,9 parça boyu kayar, oturmaz, birleşmez. İki elle tutuluyorsa yalnız çarpılan bırakır. Çarpılan 2,5 sn korunur, çarpan 1,5 sn yeniden düşüremez. Oturmuş gruba dokunulmaz.
42. **Eller birbirinin içinden geçmez:** çizimde iki el temas mesafesinden yakınsa ikisi de yarı yarıya itilir (yalnız görüntü; imleç yerinde).
43. **Ağırlık.** Yalnız çizimde ve bırakma yerinde: tutulan grup ele yay gibi bağlıdır. 5 parçanın altında hissedilmez (14 Hz, salınımsız). Tek elle ağırlaştıkça frekans 1,5 Hz'e iner ve sönüm 0,32'ye düşer. Ölçülen (el bir anda yer değiştirince): 20 parçalık grup yolun yarısına 0,06 sn'de, onda dokuzuna 0,11 sn'de gelir; 40+ parçalık grup 0,13 ve 0,19 sn'de gelir, %34 aşıp bir iki kez salınır, en çok 13° yatar. İki elle 40 parçalık grup 0,03 ve 0,08 sn, salınımsız. Kaynak olarak bakılanlar: Human: Fall Flat'te büyük cisimler tek kişiyle zor, iki kişiyle kolay taşınır (https://www.pcgamer.com/uk/15-ways-to-solve-human-fall-flats-ridiculous-physics-puzzles/). Sayılar bu oyunlardan ölçülmedi; elle denenerek seçildi, `AYARLAR.eller` içinde.
44. **Son parça.** Bırakıldığında yapbozu bitirecek grup, iki kişi bağlıyken yalnız iki el birlikte tutarken oturur (iki tutandan biri doğru yerde bırakınca). Tek elle bırakılırsa oturmaz, tahtanın dışına doğru yarım parça boyu itilir ve "Son parça. İkiniz birlikte tutup yerine koyun." yazar. Bağlı tek kişi varsa tek elle oturur, oyun kilitlenmez.
45. **İpuçları** her tür için bu sekmede ilk olduğunda bir kez çıkar (çarpma, ağır parça, iki el, çekiştirme, son parça).
46. **Tüm ayarlar** `js/ayarlar.js` içinde `eller` başlığında. Şakaların testinde (`saka.test.mjs`) bu mekanikler kapatılır; eski tuşlu şakalar kapalı kalmaya devam ediyor.
47. **Sıçrayan el çarpmaz.** El tek örnekte 3 el boyundan uzağa geçerse (30 Hz'de 90 el boyu/sn; dokunmatikte yeni dokunuş, imlecin pencereye başka yerden girmesi) bu savurma sayılmaz; hız ölçümü o örnekten yeniden başlar. Bulunuşu: gerçek WebRTC testinde misafirin eli parçaya "ışınlanınca" host'un parçasını düşürüyordu.
48. **Entegrasyon testi düzeltmesi:** "aynı anda tutma" testi, misafir görsel aktarımı bittiği haberini almadan basıyordu; oyun bu tıklamayı doğru olarak yok sayıyordu. Test artık iki ekran da oyundayken başlıyor. Beklenen sonuç değişmedi (önce basan tutar, öbürü ikinci el, iki ekran aynı).

## 24 Aralık, 3. aşama 1. paket (onaylanan: boştaki el, beşlik, fırlatma, masa sarsılması, birleşme hissi)

49. **Şakaların tuşu yok.** Hepsi normal oynarken kendiliğinden olur. Her biri bu sekmede ilk olduğunda altta bir kez sade bir satır çıkar (beşlik, dürtme, fırlatma, sarsılma, karşı elin uyuması).
50. **Yeni el pozları aynı modelden.** `araclar/el-bas.mjs` generic-hand modelinden 6 yeni kare daha basar: açık avuç (beşlik, fırlatma, gerinme, irkilme), gevşek el (uyku), dört tıkırdatma karesi (sırayla serçe, yüzük, orta, işaret parmağı avuca iner). Işık, çizgi ve gölge öbür karelerle aynı. Bilek her karede aynı yerde.
51. **Boştaki el.** 20 sn kıpırdamayan el parmaklarını tıkırdatır, 60 sn'de masaya yan yatıp uyur (yavaş nefes, yükselen "z"). Kıpırdayınca, tıklayınca, tekerlekte ya da tuşta hemen uyanır ve kısa gerinir. Poz elin sahibinde hesaplanır ve el mesajıyla gider; iki ekran aynı pozu çizer. Sekme arkadayken çizim durur ama poz yine ilerler. Parça tutan el boşta sayılmaz.
52. **Beşlik ve dürtme (iki boş el).** Host iki elin temasını 2. aşamadaki gibi zaman hizalı bulur; yalnız temas başlarken sayılır. Yaklaşma hızı 7 el boyu/sn ve üstüyse beşlik (iki el açılır, geri seker, ortada parıltı), daha yavaşsa ve değen el en az 1,2 el boyu/sn gidiyorsa dürtme (değilen el irkilir; uyuyorsa uyanır). Beşlik 1,5 sn, dürtme 0,9 sn bekler. Biri parça tutuyorsa 2. aşamadaki çarpma geçerli, beşlik olmaz. Karşı elin hızı temas anında ölçülür (örnekleri gecikmeli gelir); hızlı gelen elin hızı son hareket parçasından da ölçülür (örnek seyrekse).
53. **Fırlatma.** Bırakma hızını bırakan taraf ölçer (son 100 ms'lik imleç hareketi, örnek seyrekse 150 ms) ve isteğe ekler; kayıp kaymayacağına ve nereye kadar kayacağına host karar verir. 12 el boyu/sn altında ya da bırakmadan önce durulduysa kaymaz. En çok 4 parçalık grup kayar; iki elle tutulan grup kaymaz. Yol hızla artar (0,8-6 parça boyu), parça masadan çıkmaz (kenarda durur), oturmuş parçaların üstünde durmaz (biraz ileri ya da geri). Bırakılan yerde oturacak ya da birleşecek parça kaymaz (oyuncu oraya nişan almıştır). Kayma bitince birleşebilir. İki ekran aynı süreyle, yavaşlayarak kaydırır.
54. **Masa sarsılması.** 20+ parçalık grup 5 el boyu/sn üstünde bırakılınca masa kısa titrer; grubun parçalarına 4 parça boyundan yakın, en çok 3 parçalık gevşek gruplar biraz zıplayıp uzağa kayar (en çok 0,35 parça boyu). Grubun altında kalanlar kenara itilir (en çok 4 parça boyu), gömülü kalmaz. Yeni yer birkaç yön denenerek, başka parçaların üstüne gelmeyecek şekilde seçilir. Oturmuş ve tutulan parçalar oynamaz, ilerleme azalmaz. 8 sn'de en çok bir kez.
55. **Birleşme hissi.** Birleşen ya da yerine oturan grup kısa bir kalkıp yerine iner, kenarları bir an parlar; büyük birleşmede daha uzun ve belirgin. Yalnız görüntü, olaydan çıkar.
56. **Yolda bulunan hata: sahte çekiştirme.** İkinci el tutunduğunda host, iki elin aynı andaki yerini karşılaştırırken ikinci elin tutunmadan önceki (başka yerdeki) örneğine bakabiliyordu; gecikmeyle bu, tutunur tutunmaz çekiştirme sayılıyordu. Artık ikinci elin tutunduğu andan öncesine bakılmıyor.
57. **Test yardımcısı düzeltmesi:** `asama2.test.mjs` ve yeni testlerdeki `eliGotur`, başlangıç noktası olarak oturumun el nesnesini alınca yol boyunca kayan bir başlangıçla hareket ediyordu (el beklenenden yavaş gidiyordu). Başlangıç artık kopyalanıyor. Testlerin beklediği sonuç değişmedi.
58. **Ayarlar:** `AYARLAR.el.bosta`, `AYARLAR.eller` (beslik, durtme), `AYARLAR.firlatma`, `AYARLAR.sarsinti`, `AYARLAR.birlesme`.

## 24 Aralık, 3. aşama 2. paket (onaylanan: zorla oturtma, yorulan el, parmakla gösterme, süre ve durdurma, tam ekran)
59. **Zorla oturtma:** tek bir parça, kendi yeri olmayan, henüz dolmamış bir hücreye 2,5 sn içinde üç kez aynı açıyla bırakılırsa (her seferinde hücre ortasına 0,3 parça boyu kadar yakın) parça o hücreye yamuk oturur. İkinci bastırmada "bastırıyorsun" yazar. Normal deneme yanılmada üçüncüye gelinmez: her bastırma tam aynı hücreye, kısa arayla olmalı. Yamuk parça yerinde sayılmaz, sayacı artırmaz, kimseyle birleşmez, gerçek parçanın yerini kalıcı tutmaz.
60. **Fırlama:** yamuk parça 4 sn sonra, biri onu tutmaya çalışınca ya da üstüne parça bırakılınca fırlar: tahtanın ortasından dışa doğru 1,4–2,4 parça boyu, dönerek, masada kalacak bir yere. Gerekirse ters yöne. Durdurulunca da fırlar. Host sayfası yenilenince yamukluk kalkar, parça olduğu yerde düz durur.
61. **Yorulan el:** yalnız iki kişi bağlıyken ve en az 25 parçalık bir kısım tek elle taşınırken. 10 sn'de el titrer, ter damlası çıkar, "elin yoruldu" yazar; 16 sn'de bırakır. Kısım dağılmaz, birleşmeler kalır, bıraktığı yerde durur. İkinci el tutunca sayaç hemen biter, bırakıp tekrar tutunca baştan başlar. 2. aşamadaki ağırlık (geriden ve salınarak gelme) değişmedi; yorgunluk ona ek bir yük koymaz, yalnız süre sınırı koyar.
62. **Parmakla gösterme:** boş elle masaya 0,6 sn basılı tutup kıpırdatmayınca el işaret parmağı pozuna geçer, iki ekranda da o yerde oyuncunun renginde halka çıkar; bırakınca biter. 4 pikselden fazla kayınca normal masa kaydırmadır, gösterme olmaz. İkinci parmak (dokunmatik iki parmak) göstermeyi bitirir. El modelinden yeni bir kare basıldı (toplam 18).
63. **Süre:** host tutar, olay günlüğüyle iki tarafa gider, ikisi de kendi saatine göre aynı süreyi gösterir. Oyun başlayınca başlar, bitince durur ("Bitti. Süre: m:ss"). Sayfa yenilenince geçen süre duvar saatinden eklenir (en çok 6 saat).
64. **Durdurma:** "Durdur" düğmesine iki taraf da basabilir; ikisi de "Devam et" diyebilir. Dururken parça tutulamaz, döndürülemez, tutulan parçalar bırakılır. Ekranda "Oyun durdu." ve "Devam et" düğmesi çıkar.
65. **Tam ekran:** tarayıcı desteklemiyorsa (iPhone Safari gibi) düğme hiç görünmez.
66. **Olay sırası düzeltmesi:** host bir olayın ardından çıkan olayı (süre) artık ilk olayı gönderdikten sonra üretiyor. Önce tersine yapılınca istemciler olayları yanlış sırada alıyordu.
67. **Metin değişikliği:** bitiş yazısı "Bitti." yerine "Bitti. Süre: m:ss". Arayüz testi buna göre güncellendi.
68. **Ayarlar:** `AYARLAR.zorla`, `AYARLAR.yorgunluk`, `AYARLAR.el.gostermeSuresi`.
