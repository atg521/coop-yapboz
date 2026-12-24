# Düzeltme 1: ikinci oyuncu bağlanamıyor (24 Aralık)

## Belirti
GitHub Pages'te, aynı bilgisayarda iki Chrome penceresi (biri gizli) ve Chrome + başka tarayıcı:
iki taraf da "Sunucu: Bağlı", misafir "Bağlantı kurulamadı…", host "Arkadaşın bekleniyor".

## Kanıtlanan
1. **TURN siliniyordu.** PeerJS 1.5.5'in varsayılan ayarı STUN + ücretsiz TURN içerir (`vendor/peerjs.min.js` içinde `turn:eu-0.turn.peerjs.com:3478`, kullanıcı `peerjs`). `js/ag/baglanti.js` `config: { iceServers }` verince PeerJS bu varsayılanı tamamen bırakıyordu; bizim listede TURN yoktu. Doğrudan yol bulunamayan her durumda bağlantı kurulamaz.
2. **Hata yazısı kayboluyordu.** Zaman aşımından sonraki yeni deneme durumu "bağlanıyor"a çevirdiği için hata 0,5-8 sn sonra siliniyordu. Ekranda neden yazmıyordu.
3. **Ekran hangi adımda takıldığını söylemiyordu.** "Bağlantı kurulamadı" hem "oda kuran hiç cevap vermedi" hem "cevap verdi ama yol yok" durumunda çıkıyordu.

## Tahmin (kanıt değil)
Aynı bilgisayarda bile doğrudan yolun bulunamaması: Chrome yerel adresleri `.local` adıyla gizler (mDNS). Bu adın çözülememesi (güvenlik duvarı, VPN, bazı ağ sürücüleri) ve modemin kendi dış adresine geri dönüşe (hairpin) izin vermemesi birleşince hiçbir yol kalmaz. TURN bu durumda veriyi aracı sunucudan geçirir. Bunu buradan deneyemedim; yeni panel bir sonraki denemede gösterecek.

## Yapılan
- `js/ayarlar.js`: PeerJS'in ücretsiz TURN'ü (UDP ve TCP) açıkça eklendi. Zaman aşımı 12 → 20 sn.
- `js/ag/baglanti.js`: `Teshis` sınıfı. Her denemede ICE durumu, bu taraftaki ve karşı taraftaki yol türleri (yerel, gizli yerel, internet/STUN, aktarma/TURN) kaydedilir. "Cevap gelmedi" ile "cevap geldi, yol yok" ayrılır. ICE "kurulamadı" olunca zaman aşımı beklenmez.
- Host da arkadaşın denediğini ve bağlanamadığını görür (lobi ve panel).
- Hata yazısı bağlanana kadar ekranda kalır.
- Bağlantı paneline satırlar: Son adım, Deneme, ICE durumu, Bu taraftaki yollar, Karşı taraftaki yollar; "Bilgileri kopyala" düğmesi.

## Testler neden yakalamadı
- Bütün testler aynı makinede (127.0.0.1) çalışıyor; orada yerel adres her zaman ulaşılabilir, TURN hiç gerekmez.
- Testler ICE listesini kendileri boşaltıyordu; uygulamanın kendi listesinde TURN olup olmadığını denetleyen test yoktu.
- Yol bulunamayan bir ağ hiç denenmemişti.

## Eklenen testler
- `test/baglanti.test.mjs`: ayarlarda TURN olmalı (eski kodda kalırdı); aday türü ayrımı; sahte Peer ile "cevap gelmedi", "yol yok" (ICE başarısızlığı zaman aşımından önce yakalanır), "bağlandı".
- `test/arayuz.test.mjs` yeni test: misafir hiçbir yol bulamaz (gerçek WebRTC, adaylar süzülür). Misafir ekranı doğru hatayı gösterir, hata yeni denemede silinmez, host "Arkadaşın bağlanmaya çalışıyor" görür.

Gerçek TURN sunucusuna bağlanmak bu ortamda denenemez (dış ağ kapalı).

## Bulunan ama bu belirtinin sebebi olmayan bir hata
Sekmeyi "Çoğalt" ile kopyalamak (Chrome sekme oturum deposunu kopyalar) ikinci sekmeyi de oda kuran sanar. Senin ekranında misafir paneli göründüğü için sebep bu değil. Sıradaki işe yazıldı.

## İkinci deneme (24 Aralık, 06:00)
Yeni panelde misafir: ICE "deneniyor", bu tarafta yerel (gizli), STUN ve yerel adres; karşıdan yalnız STUN adresi; aracı (TURN) yolu hiç yok.
- **Kanıt:** PeerJS'in ücretsiz TURN'ü aracı yolu vermedi.
- **Tahmin:** aynı modemin arkasındaki iki taraf birbirinin dış adresine ulaşamıyor (modem kendine dönen bağlantıyı geçirmiyor) ve karşının gizli yerel adresi çözülemiyor.

Yapılan:
- Aracı sunucu Cloudflare TURN'e geçti (KARARLAR 25-27).
- Panel: "Aracı sunucu bilgisi" (hazır / alınamadı), "Aracı sunucu" (çalışıyor / cevap vermedi (hata kodu) / reddetti (hata kodu) / yol vermedi), "Karşıdan gelen yollar" artık sinyalden gelen her yolu sayar (eklenemeyen varsa söyler), "Denenen yollar" (denenen ve başarılı yol çifti sayısı).
- Testler: `test/araci.test.mjs` (sahte Worker: başarı, boş adres, 502, ağ hatası, cevapsız, süre dolumu, misafirin her denemeden önce yenilemesi), `test/arayuz.test.mjs` (gerçek arayüz, sahte Worker; biri bilgi alır, öbürü alamaz, ikisi yine bağlanır).
