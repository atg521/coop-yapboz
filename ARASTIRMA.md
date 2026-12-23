# ARAŞTIRMA

Aşama 0. Kod yazılmadan önce yapılan araştırma. Her başlığın altında bulunan, kaynak ve bu oyun için çıkan sonuç var.

## 1. Online oyunlarda senkron ve ara kare (interpolasyon)

Kaynaklar:
- Gabriel Gambetta, "Entity Interpolation": https://gabrielgambetta.com/entity-interpolation.html
- Gabriel Gambetta, "Client-Side Prediction and Server Reconciliation": https://gabrielgambetta.com/client-side-prediction-server-reconciliation.html
- Glenn Fiedler, "Snapshot Interpolation": https://gafferongames.com/post/snapshot_interpolation
- Mirror Networking, snapshot interpolation: https://mirror-networking.gitbook.io/docs/guides/snapshot-interpolation
- Unity Netcode, interpolation: https://docs.unity3d.com/Packages/com.unity.netcode@1.6/manual/interpolation.html
- Photon Bolt, interpolation vs extrapolation: https://doc.photonengine.com/bolt/v1/in-depth/interpolation-vs-extrapolation

Bulunan:
- Karşı oyuncu biraz geçmişte gösterilir (Gambetta örneğinde ~100 ms). Gelen konumlar zaman damgasıyla bir tampona yazılır, çizim zamanı = şimdi − gecikme; bu zamanın iki yanındaki örnek arasında doğrusal ara değer alınır. Böylece paketler düzensiz gelse de hareket düzgün akar.
- Gecikme, paket aralığından ve dalgalanmadan (jitter) büyük olmalı. Fiedler: tampon yetmezse ya beklersin (donma) ya tahmin edersin (hata). Mirror ve Unity tamponu dalgalanmaya göre büyütüp küçültüyor.
- Kendi karakterin için beklenmez, giriş anında uygulanır (client-side prediction); sunucu cevabı farklıysa düzeltilir.
- Saat farkı: gönderenin zaman damgasını kendi saatine çevirmek için ping/pong ile saat farkı tahmin edilir.

Bu oyun için sonuç:
- Kendi elim: fare olayında anında çizilir, ağ beklenmez.
- Karşı el: 33 ms'de bir örnek (30 Hz). Çizim gecikmesi uyarlamalı: `aralık + 2 × dalgalanma`, en az 70 ms, en çok 250 ms. Tampon bitince en fazla 60 ms ileri tahmin, sonra durur (ışınlanma yok).
- Tutulan parça ayrı mesajla taşınmaz: tutan elin konumu + tutma ofseti. Böylece el ile parça hiç ayrışmaz.
- Kesin olaylar (tutma, bırakma, birleşme, yerine oturma, şakalar) host'ta sırayla numaralanır, misafir aynı sırayla uygular. Hareket sürekli (30 Hz), olaylar tek tek ve güvenilir.

## 2. Açık kaynak online yapboz örnekleri

- jigly: https://github.com/calvincheng/jigly
- Puzz (Angular + WebRTC, GPL-3.0): https://github.com/dov-vai/Puzz
- muchmala: https://github.com/borbit/muchmala
- glasser/jigsaw: https://www.github.com/glasser/jigsaw
- Tsourdox/puzzle: https://github.com/Tsourdox/puzzle
- jigsawpuzzles.io (çok oyunculu, kapalı kaynak): https://jigsawpuzzles.io , geliştirici notu: https://html5gamedevs.com/topic/42049-jigsawpuzzlesio-multiplayer-jigsaw-puzzles
- Puzzle Together (Steam): https://store.steampowered.com/app/1478220/Puzzle_Together
- headbreaker (yapboz kütüphanesi, parça kenarı Tab/Slot modeli): https://www.npmjs.com/package/headbreaker

Bulunan:
- Puzz bile NAT arkasında bağlanamayanlar için TURN (Coturn) öneriyor. WebRTC'de doğrudan bağlantı her ağda kurulmuyor.
- headbreaker kenarı "çıkıntı / girinti / düz" diye üç tipe ayırıyor, komşu parçaların karşılıklı kenarı ters tipte. Yakınlık eşiğiyle (`proximity`) otomatik birleştiriyor.
- Hazır kodu kopyalamıyoruz (Puzz GPL, diğerlerinin lisansı karışık). Yaklaşımları öğrenip sıfırdan yazıyoruz.

Bu oyun için sonuç:
- Her parça bir grupta. Gruplar bütün olarak taşınır. Bırakınca: komşu parça doğru göreli konuma eşik içinde yakınsa iki grup birleşir; grup tahtadaki doğru yerine eşik içindeyse oturur ve kilitlenir.
- Kilit sahibi host: "kim tutuyor" bilgisi tek yerde.

## 3. PeerJS'in güncel hâli ve TURN

Kaynaklar:
- PeerJS belgeleri: https://www.peerjs.com/docs , DataConnection: https://peerjs.com/client/api/data-connection , Peer: https://peerjs.com/client/api/peer , SSS: https://peerjs.com/client/faq
- PeerJS 1.5.5 tip dosyası: https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/types.d.ts
- npm: peerjs 1.5.5 (2025'te son sürüm), peer (PeerServer) 1.0.2
- PeerJS alternatifleri yazısı (bir TURN satıcısının yazısı, ona göre okunmalı): https://dev.to/alakkadshaw/peerjs-alternatives-in-2026-free-turn-auto-reconnect-and-which-webrtc-library-to-actually-pick-14ad
- PeerJS ile TURN: https://dev.to/alakkadshaw/how-to-use-turn-server-with-peerjs-6eb , https://www.expressturn.com/docs/peerjs
- Cloudflare TURN SSS: https://developers.cloudflare.com/realtime/turn/faq/
- webrtc.org TURN: https://webrtc.org/getting-started/turn-server

Bulunan:
- PeerJS bakımda, 1.5.5 güncel. Bağlantı sunucusu (0.peerjs.com) bağışla dönen ücretsiz bir hizmet, garanti yok; geçmişte kesintiler olmuş.
- `peer.reconnect()` tek deneme yapar. Tekrar deneme ve bekleme süresini uygulama yazmalı. ICE koparsa bağlantı kapanır, yeniden kurulmalı.
- Seri hâle getirme: `binary` (varsayılan), `binary-utf8`, `json`, `none`. Büyük ikili veri 16300 baytlık parçalara bölünüyor (types.d.ts, `chunkedMTU = 16300`).
- PeerJS TURN içermez. Ücretsiz TURN seçenekleri hesap ister: Metered/Open Relay (hesap), Cloudflare (1000 GB ücretsiz ama kimlik bilgisi API anahtarıyla bir sunucuda ya da Worker'da üretilmeli), ExpressTURN (hesap).

Bu oyun için sonuç:
- Varsayılan: PeerJS bulut sunucusu + herkese açık STUN (Google, Cloudflare). Hesap açmak yasak olduğu için TURN varsayılan olarak yok. `js/ayarlar.js` içinde TURN için boş bir yer var.
- Bağlantı testi ekranı bağlantının doğrudan mı aktarmalı mı (relay) olduğunu `getStats()` ile gösterir; bağlanamazsa "ağınız doğrudan bağlantıya izin vermiyor olabilir" der.
- Yeniden bağlanma kendi yazılır: artan bekleme (0,5 s → 8 s), sınırsız deneme, durum yazısı.
- Mesajlar `json`. Görsel base64 parçalar hâlinde, kendi ilerleme ve doğrulama (SHA-256) mantığımızla gider.
- Test ortamında dış PeerJS sunucusu kapalı (vekil sunucu reddediyor). Testler yerel PeerServer (`peer` paketi) ve Node içinde gerçek WebRTC (`node-datachannel`, libdatachannel) ile yapılıyor. Aynı PeerJS kodu, gerçek DataChannel.

## 4. Parça kesme ve birleşen gruplar

Kaynaklar:
- samchristywork/jigsaw-puzzle-generator: https://github.com/samchristywork/jigsaw-puzzle-generator
- Procedural jigsaw (organik, fraktal kenarlar): https://proceduraljigsaw.github.io/OrganicPuzzleJs
- Inkscape jigsaw eklentisi: https://github.com/Neon22/inkscape-jigsaw
- CodeProject HTML5 Jigsaw: https://www.codeproject.com/Articles/395453/Html-Jigsaw-Puzzle
- Frontend Masters, CSS ile parça: https://frontendmasters.com/blog/creating-puzzle-peices-in-css/
- Rust puzzle-paths: https://docs.rs/puzzle-paths/latest/src/puzzle_paths/lib.rs.html
- Escher tarzı kilitlenen kenarlar: https://github.com/kach/jigsaw

Bulunan:
- Klasik yöntem: ızgara, her iç kenar için rastgele yön (içe/dışa) ve küçük oynamalarla Bezier eğrisiyle "boyun + kafa" şekli. Kenar komşu iki parçada ortak; birinde çıkıntı, ötekinde aynı eğrinin tersi.
- Çıkıntı parça kenarının ~%20-25'i kadar dışarı taşar, bu yüzden parça kutusu her yönde bu kadar pay bırakılarak çizilir.
- Aynı tohum (seed) ile aynı rastgele sayı üreteci aynı kesimi verir. İki tarafa sadece tohum, sütun ve satır gönderilir.

Bu oyun için sonuç:
- Kendi kenar eğrimizi yazıyoruz: 3 kübik Bezier, tohumdan gelen oynama (boyun yeri, kafa genişliği, yükseklik).
- Parça sayısı tam 12, 24, 60, 100. Sütun×satır, görselin en-boy oranına en uygun bölen çifti seçilir (parçalar kareye en yakın olur).
- Rastgele sayı üreteci mulberry32, tamsayı tohum. Konum hesapları sabit sırayla, iki tarafta aynı.

## 5. Oyunlarda çizgi film eli animasyonu

Kaynaklar:
- 12 animasyon ilkesi oyun için: https://www.gamedeveloper.com/game-platforms/12-principles-for-game-animation
- Rubber hose (lastik hortum) tarzı: https://www.adobe.com/uk/creativecloud/animation/discover/rubber-hose-animation.html
- Animasyon ilkeleri (Lasseter): https://courses.cs.washington.edu/courses/cse557/08wi/projects/animator/linkedItems/lasseter.pdf
- Birinci şahıs oyunlarda el animasyonları: https://www.pcgamer.com/the-best-hand-animations-in-first-person-games
- Untitled Hand Game izlenimi: https://www.vice.com/en/article/i-went-hands-on-with-untitled-hand-game-titled-edition-and-became-a-claw-machine-in-the-most-literal-sense-demo-impression
- Grabby Hands (itch.io): https://forteller11.itch.io/grabby-hands

Bulunan:
- Oyuncunun kontrol ettiği karakterde hazırlık (anticipation) girişi geciktirir; hazırlık hareketin içine gömülmeli. Kısa takip (follow-through) canlılık verir ama kontrolü kilitlememeli.
- Ezilip uzama hacmi korumalı (bir eksende uzarsa öbüründe incelmeli).
- Rubber hose: kol kemiksiz, yumuşak bir eğri; el büyük, 4 parmaklı (başparmak + 3), kalın dış çizgi. Abartılı ama okunaklı pozlar.
- Karşı oyuncunun hamlesi (NPC gibi) tam hazırlıkla gösterilebilir: ele vurmada elin kalkması karşı tarafa kaçma fırsatı verir.

## 6. Friend slop ve co-op oyunlarda küçük şakalar

Kaynaklar:
- Peak geliştiricileri, friendslop üzerine: https://www.gamesradar.com/games/co-op/we-proudly-wear-the-friendslop-badge-peak-studio-unpacks-one-of-the-biggest-trends-on-steam-and-beyond-after-studying-games-like-repo-to-find-out-what-makes-them-fun
- https://www.gamesradar.com/games/co-op/peak-lead-knows-youre-a-friendslop-hater-but-remember-these-games-arent-trying-to-be-game-of-the-year-these-are-games-that-emphasize-teamwork
- https://pcgamer.com/games/adventure/peak-boss-doesnt-mind-us-calling-it-friendslop-why-not-make-a-game-where-the-point-is-to-hang-out-with-your-friends
- Fiziksel komedi üzerine geliştiriciler (Overcooked, Moving Out, Goat Simulator ekipleri): https://www.gamesradar.com/if-you-try-to-be-funny-itll-either-work-or-it-wont-exploring-the-games-that-are-trying-to-turn-everyday-life-into-a-slapstick-comedy
- Moving Out incelemesi (ne bıktırıyor): https://www.gameinformer.com/review/moving-out/moving-out-review-packed-with-frustration
- Co-op tasarım rehberi: https://app.cinevva.com/guides/co-op-game-design
- Griefing tanımı ve geliştiricilerin önlemleri: https://digitaltrends.com/gaming/how-developers-deal-with-griefers , https://EN.wikipedia.com/wiki/Griefer
- Toksiklik bağlama bağlı (arkadaşlar arası takılma ile yabancıya zarar farklı): https://par.nsf.gov/servlets/purl/10552300

Ne güldürüyor:
- Komik olan oyuncunun kendi yaptığı şey, senaryolu espri değil ("oyuncu bir şey yapmadan komik bir şey olmuyor"). Şaka bir araç olmalı, kendiliğinden tetiklenen olay değil.
- Herkesin bildiği sıradan bir zemin (mutfak, taşınma, burada masada yapboz) ve tek bir saçma öğe.
- Fiziksel tepki: sarsılma, kayma, abartılı el hareketi. Kısa ve görünür.
- Basit ortak hedef, ilerleme kaybı yok, istediğin an girip çık.

Ne bıktırıyor:
- Tutarsız fizik ve kontrol: "neden oldu bilmiyorum" hissi (Moving Out incelemesi). Şakanın sonucu öngörülebilir olmalı.
- İlerlemeyi silen ya da uzun süre engelleyen şeyler. Griefing'in tanımı zaten "başkasının oyununu bozmak".
- Sürekli tekrar: bekleme süresi yoksa şaka gürültüye döner.
- Kaçış yolu olmayan şaka: kurban hiçbir şey yapamıyorsa komik değil, sinir bozucu.

Bu oyun için kurallar:
- Her şakanın görünür bir hazırlığı ve bir karşılığı var (kaçmak, düzeltmek, geri kapmak).
- Oturmuş parçaya dokunulmaz. İlerleme hiçbir şakayla silinmez.
- Bekleme süresi + vurulana kısa koruma. "Kapalı / az / çok" oda ayarı.
- Bütün süreler ve oranlar tek dosyada: `js/ayarlar.js`.

## 7. El için ayrıntılı analiz

Görünüm: yukarıdan bakılan masa. El avuç aşağı, bilek kola bağlı, kol ekran kenarından gelen kemiksiz yumuşak bir eğri (rubber hose). Kendi elim alttan, karşı el üstten gelir (dört kişide yanlardan da gelecek). Kalın koyu dış çizgi (~3 px), açık renkli eldiven, oyuncu rengi bilek bandı ve kol.

### Parçalar
- Avuç: yuvarlatılmış, hafif yamuk (bilek tarafı dar, parmak tarafı geniş). Boy ≈ 1,0 birim, en ≈ 0,9 birim.
- Parmaklar: başparmak + 3 parmak (işaret, orta, yüzük). Çizgi filmde 4 parmak okunaklı, 5 kalabalık.
  - Her parmak iki bölüm (kök + uç), kapsül şekli, kalınlık 0,22 birim.
  - Uzunluk: işaret 0,55, orta 0,62, yüzük 0,52; başparmak 0,45 ve yana açılı (~55°).
  - Bükülme (0..1): yukarıdan bakınca bükülen parmak kısalır (uç bölüm avucun altına girer) ve boğum yuvarlaklaşır. 0 = düz, 1 = yumruk.
  - Yayılma (0..1): parmaklar arası açı 4°..16°.
- Bilek: avucun dar ucu; bilek bandı (oyuncu rengi) 0,25 birim kalınlıkta.
- Kol: bilekten ekran kenarındaki çapa noktasına kübik Bezier. Kalınlık 0,5 birim, sabit. Bir kontrol noktası hareketin tersine sarkar (gecikmeli takip), kol böylece canlı durur.
- Gölge: elin altında, masaya düşen yumuşak elips. El yükseldikçe gölge uzaklaşır ve büyür; yükseklik buradan okunur.

### Ölçek ve yükseklik
- `z` (yükseklik) 0..1: 0 masaya değiyor, 1 iyice kalkık. Çizim ölçeği `1 + 0,25·z`, gölge kayması `6 + 18·z` px.

### Pozlar (hedef değerler)
| Poz | bükülme | yayılma | başparmak | z | not |
|---|---|---|---|---|---|
| açık (boşta) | 0,15 | 0,45 | açık | 0,35 | 3 sn'de bir hafif nefes (ölçek ±%1,5), arada bir parmak tıklatma |
| uzanan | 0,0 | 0,75 | açık | 0,2 | tutulabilir parçanın üstünde; parmaklar öne uzar, el hafif alçalır |
| tutan | 0,6 | 0,25 | kapalı | 0,6 | parça kaldırılmış, parmaklar kenarı kavrar |
| çeken | 0,75 | 0,15 | kapalı | 0,7 | tutarken hızlı hareket; el hareketin tersine yatar, hız yönünde uzar |
| kalkık (vurma hazırlığı) | 0,0 | 0,9 | açık | 1,0 | ele vurmanın hazırlığı, karşı taraf bunu görüp kaçar |
| vuran | 0,0 | 0,8 | açık | 0,0 | anlık, hız yönünde ezilme |
| sarsılan | 0,1 | 1,0 | açık | 0,4 | titreme + parmaklar açılır |
| çekişen | 0,8 | 0,1 | kapalı | 0,6 | kapmada iki el parçayı çekiştirir, ileri geri sallanır |

### Geçiş süreleri
- açık → uzanan: 90 ms (fare parçanın üstüne gelince)
- uzanan → tutan: 60 ms. Basış anında parça hemen tutulur, hazırlık hareketin içinde (giriş gecikmesi yok).
- tutan → açık (bırakma): 140 ms, küçük taşma (parmaklar %10 fazla açılıp geri gelir). Takip hareketi.
- tutan ↔ çeken: hıza bağlı, 100 ms yumuşatma.
- vurma: hazırlık 380 ms (kalkık), iniş 70 ms, toparlanma 260 ms.
- sarsılma: 450 ms, 22 Hz titreme, genlik sönerek.
- Bütün sayısal pozlar yay benzeri üstel yumuşatmayla hedefe gider: `değer += (hedef − değer)·(1 − e^(−dt/τ))`, τ = süre/3.

### Hız tepkisi (ezilip uzama)
- El hızı v (px/sn) yumuşatılır. Uzama = `min(0,18, v/4000)` hız yönünde, dik eksende `1/(1+uzama)` (hacim korunur).
- Yatma açısı: hız yönünün tersine en çok 12°.
- Kol eğrisi hızın tersine sarkar (gecikmeli takip).

### Karşı el
- Ağdan gelen poz adı + konum. Poz geçişleri yerelde aynı sürelerle oynatılır, yani karşı el de aynı canlılıkta.
- Konum 1. bölümdeki ara kare tamponundan.
