# DURUM

Son güncelleme: 2026-12-24 ~01:40 (TR)

## Biten
- Aşama 0: araştırma ve plan.
- Aşama 1: senkron (host karar verir, sıralı olaylar, iyimser tutma, adil tutma yarışı, ara kare, yeniden bağlanma, yenileme).
- Aşama 2: görsel seçme, küçültme, kesim önizlemesi, gerçek girinti-çıkıntı, birleşen gruplar, bağlantıdan aktarım (yüzde + SHA-256), aynı odada yeni görsel, animasyonlu eller.
- Aşama 3: parça kapma (çekişme, hızlı tıklayan alır).
- Aşama 4: ele vurma, ters çevirme, fiske, gıdıklama, beşlik; bekleme süreleri, koruma, kapalı/az/çok.
- 39 test geçiyor (`npm test`).

## Sıradaki
- Gerçek tarayıcıda iki bilgisayarla deneme (SABAH.md'deki 5 adım).
- Repo herkese açık yapılıp GitHub Pages açılması (Emre yapacak).

## Bilinen sorunlar ve riskler
- Gerçek tarayıcıda hiç çalıştırılmadı (bu ortamda tarayıcı yok). DOM akışı happy-dom ile, çizim napi-rs/canvas ile denendi.
- TURN: PeerJS'in ücretsiz TURN'ü eklendi (24 Aralık). Bağlantı paneli artık son adımı, ICE durumunu ve iki taraftaki yol türlerini gösterir.
- Host yenilemede görselin IndexedDB'den geri gelmesi denenmedi.
- Yakınlaştırma/kaydırma yok; 100 parça küçük ekranda küçük kalır.
