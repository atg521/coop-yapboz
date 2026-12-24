# DURUM

Son güncelleme: 2026-12-24 ~11:30 (TR)

## Biten
- Aşama 0: araştırma ve plan.
- Aşama 1 (ilk gece): senkron (host karar verir, sıralı olaylar, iyimser tutma, adil tutma yarışı, ara kare, yeniden bağlanma, yenileme).
- Aşama 2 (ilk gece): görsel seçme, küçültme, kesim önizlemesi, girinti-çıkıntı, birleşen gruplar, bağlantıdan aktarım (yüzde + SHA-256), aynı odada yeni görsel.
- Bağlantı (24 Aralık): Cloudflare TURN aracı sunucusu, bağlantı paneli. İki ayrı bilgisayarda bağlandı.
- **Yeni plan, 1. aşama (24 Aralık, PLAN-2):**
  - El: generic-hand modeli (MIT), önceden basılmış 11 kare, boy tek ayar (`AYARLAR.el.boy`). Yakınlaşınca biraz büyür.
  - Kol: kumaş kazak kolu, dirseğe doğru genişler, kıvrımlı, mat oyuncu rengi, örgü manşet; ışık ve çizgi el resmiyle aynı.
  - Parçalar 60/100/150, düzensiz kesim, dönük gelir (tık, R, sağ tık, dokunmada ikinci parmak). Yalnız düz duran parça oturur, aynı açıdakiler birleşir.
  - Yakınlaştırma ve kaydırma: tekerlek, iki parmak, +/−/Tümü, 0.
  - Referans resim sağ üstte hep görünür; masa onun solunda kalan alana sığar. Üst çubukta "Yerinde: n / toplam".
  - Lobideki şaka ayarı kalktı. Eski tuşlu şakalar (kapma, vurma, fiske, gıdıklama, beşlik, ters çevirme) kapalı, kodları duruyor.
  - Çoğaltılan sekme kendini host sanmıyor.
- **Yeni plan, 2. aşama (24 Aralık):** eller çarpışır (hızlı gelen el tutan eli düşürür, yavaş değme düşürmez, koruma var), aynı gruba iki el tutunur, ayrı yöne çekince hızlı çeken alır, büyük grup tek elle geriden ve salınarak gelir, iki elle normal, son parça yalnız iki elle oturur. Ayarlar `AYARLAR.eller`.
- Testler: `npm test`.

## Sıradaki
- 2. aşamanın gerçek tarayıcıda iki kişiyle denenmesi.
- 3. aşama (kedi, parça saklama, çay bardağı, rüzgâr, zorla oturtma) ayrı onay bekler.

## Bilinen sorunlar ve riskler
- Bu ortamda tarayıcı yok: DOM akışı happy-dom ile, çizim napi-rs/canvas ile denendi. Gerçek tarayıcıda bağlantı, el boyu ve senkron denendi (iyi).
- Dokunmatik (iki parmak, ikinci parmakla döndürme) gerçek cihazda denenmedi.
- Parça sayısı görselin en-boy oranına göre yakın bir ızgara olur (4:3'te 60 → 63).
- Host yenilemede görselin IndexedDB'den geri gelmesi denenmedi.
