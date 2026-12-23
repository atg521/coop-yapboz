# KARARLAR

Gece boyunca soru sormadan verilen kararlar ve nedenleri.

1. **Repo özel (private) açıldı.** Bu ortam sadece özel repo açabiliyor. GitHub Pages ücretsiz hesapta herkese açık repo istiyor; sabah repoyu herkese açık yapman gerekiyor (SABAH.md'de adımlar var).
2. **Derleme adımı yok, düz ES modülleri.** GitHub Pages'e dosyaları koymak yetsin, araç zinciri bozulmasın.
3. **Arayüz dili sade Türkçe.** Her düğme ve yazı sadece ne yaptığını söyler: "Oda kur", "Linki kopyala", "Bağlanıyor…", "Görsel seç", "Başla". Süslü, abartılı, "yapay zekâ yazmış gibi" kelime yok. Ünlem, emoji, pazarlama dili yok.
4. **TURN varsayılan yok.** Ücretsiz TURN'lerin hepsi hesap istiyor, hesap açmak yasak. `js/ayarlar.js` içinde TURN için yer bırakıldı. Bağlantı testi ekranı bağlantının doğrudan mı aktarmalı mı olduğunu ve bağlanamazsa nedenini söyler.
5. **Mesajlar JSON, görsel base64 parçalarla.** Kendi ilerleme yüzdemizi ve SHA-256 doğrulamamızı yapabilmek için PeerJS'in kendi ikili parçalamasına güvenmedik.
6. **Testler Node'da, gerçek WebRTC ile.** Tarayıcı indirmek bu ortamda kapalı. PeerJS'in aynı kodu `node-datachannel` (libdatachannel) ile Node'da gerçek DataChannel üstünden çalışıyor. İki ayrı Node süreci iki oyuncu.
7. **Parça sayısı tam olarak seçilen sayı.** Sütun×satır, görselin oranına en uygun bölen çifti.
8. **Tutulan parça ayrı konum mesajı taşımaz,** tutan elin konumuna bağlıdır. El ile parça hiç ayrışmaz.
9. **Misafir iyimser tutar.** 150 ms gecikmede bile basınca parça hemen ele gelir; host reddederse geri döner.
10. **Kendi elin alttan, karşı el üstten gelir.** Her ekranda kendi kolun sana yakın kenardan çıksın diye.
