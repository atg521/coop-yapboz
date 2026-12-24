# KAYNAKLAR

## Oyunla giden (GitHub Pages'e çıkacak) dış kod

| Ne | Sürüm | Lisans | Nerede | Not |
|---|---|---|---|---|
| PeerJS | 1.5.5 | MIT | `vendor/peerjs.min.js` | npm paketinden kopya, lisans metni `vendor/PEERJS-LICENSE` |

| El resimleri (generic-hand modelinden) | @webxr-input-profiles/assets 1.0.20 | MIT, Copyright (c) 2019 Amazon | `assets/el/el.png`, `el-golge.png`, `el-veri.js` | Lisans metni `assets/el/LISANS-generic-hand.md` (aşağıda da var) |

El: WebXR Input Profiles projesinin `generic-hand` 3B el modeli (`profiles/generic-hand/right.glb`). Model oyunla gitmez; `araclar/el-bas.mjs` modeli açık, uzanan ve tutan pozlara büküp yukarıdan bakan 11 kare halinde resme basar (3. aşamada aynı modelden 6 kare daha: açık avuç, gevşek el, dört tıkırdatma karesi; 2. pakette işaret parmağı karesi; toplam 18), oyunla bu resimler gider. Kaynak: https://github.com/immersive-web/webxr-input-profiles (paket: https://www.npmjs.com/package/@webxr-input-profiles/assets).

Kol ve manşet kodla çiziliyor (`js/cizim/kol.js`). Çizim kurallarında bakılanlar (kod ya da görsel alınmadı): örgü manşetin iki eğri arasında kısa düz çizgilerle çizilmesi (https://www.dummies.com/article/academics-the-arts/art-architecture/drawing/fashion-drawing/how-to-draw-fashion-sweaters-and-sweatshirts-205061/), ön kolda sarmal kıvrımlar (https://www.proko.com/lesson/spiral-folds).

Başka dış kod, görsel ya da font yok. Yazı tipi: sistem yazı tipleri (`system-ui`). Kol, manşet, masa, parça kenarları, karton arkası kodla çiziliyor (`js/cizim/`).

### generic-hand lisans metni

```
MIT License

Copyright (c) 2019 Amazon

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is furnished
to do so, subject to the following conditions:

The above copyright notice and this permission notice (including the next
paragraph) shall be included in all copies or substantial portions of the
Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS
OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF
OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## Sadece testlerde kullanılan (oyunla gitmez, `devDependencies`)

| Ne | Sürüm | Lisans | Ne için |
|---|---|---|---|
| peer (PeerServer) | 1.0.2 | MIT | yerel sinyal sunucusu |
| peerjs | 1.5.5 | MIT | Node içinde aynı PeerJS |
| node-datachannel | 0.32.3 | MPL-2.0 | Node içinde gerçek WebRTC (libdatachannel) |
| @napi-rs/canvas | 0.1.80 | MIT | Node içinde Canvas 2D, ekran görüntüleri |
| happy-dom | 21.0.4 | MIT | Node içinde DOM, gerçek arayüz kodunu çalıştırmak için |
| express | 4.x (peer ile gelir) | MIT | yerel sinyal sunucusu |
| @webxr-input-profiles/assets | 1.0.20 | MIT | el modelini resme basmak için (`araclar/el-bas.mjs`) |

## Test görselleri
Hepsi `test/yardimci/test-gorseli.mjs` ile kodla üretiliyor (degrade, tepeler, daireler). Kişisel fotoğraf yok. Ekran görüntüleri `test/cikti/` altına yazılır ve repoya girmez (`.gitignore`).

## Okunan ama kodu kullanılmayan projeler
ARASTIRMA.md'de linkleriyle. Kod kopyalanmadı (Puzz GPL, diğerlerinin lisansı karışık).

## Hizmetler
- PeerJS bulut sinyal sunucusu (0.peerjs.com) ve PeerJS'in ücretsiz TURN sunucuları (eu-0/us-0.turn.peerjs.com). İkisi de PeerJS kütüphanesinin varsayılan ayarında hesapsız gelir; TURN kullanıcı adı ve şifresi kütüphanenin içinde herkese açıktır. Kaynak: https://github.com/peers/peerjs (lib/util.ts, varsayılan ayar).
- Cloudflare Realtime TURN (aracı sunucu), proje sahibinin Cloudflare hesabında; bilgi bir Worker üzerinden alınır. Belge: https://developers.cloudflare.com/realtime/turn/generate-credentials/

## 3. aşama, 3. paket
- Sinek çizimi kod ile (resim dosyası yok, `js/cizim/sinek.js`). Görünüş ve davranış bilgisi: Vikipedi "Housefly" (https://en.wikipedia.org/wiki/Housefly: boy, dört koyu çizgili gri göğüs, kırmızı bileşik gözler, sarımsı gri karın, üçer bacakla yürüme, bacak sürterek temizlenme, hızlı görme ile kaçma) ve UWM Field Station "House Fly" (https://uwm.edu/field-station/bug-of-the-week/house-fly/). Metin ya da görsel kopyalanmadı.
- Saklı parça kabarıklığı, el ele ve süpürme pozu: mevcut el karelerinden (generic-hand, MIT) ve kod ile; yeni kare basılmadı.

## Çarpma ve ses
- Ses: kodla üretilen sesler kaldırıldı (proje sahibi beğenmedi). Yerine kaydedilmiş, serbest lisanslı (CC0) şaplak ve kayma sesleri gelecek; listesi `assets/ses/sesler.js`, her dosyanın kaynağı ve lisansı buraya yazılacak. Şu an kayıt yok, oyun sessiz: çalışılan ortamdan freesound.org, cdn.freesound.org, kenney.nl, opengameart.org ve pixabay.com açılamadı (ağ ayarı izin vermiyor).
- Vuruş hissi için bakılan yazılar (kod ya da görsel alınmadı): "Godot 4 screen shake and hit stop in one script" (https://dev.to/saltmire/godot-4-screen-shake-and-hit-stop-in-one-script-11eh: 60-120 ms duraklama, sönen sarsıntı), "Making a game feel juicy with simple effects" (https://itch.io/blog/1059831/making-a-game-feel-juicy-with-simple-effects: kısa sarsıntı, katmanlı ve her seferinde biraz değişen ses).

## Canlı el
- Model: generic-hand, `@webxr-input-profiles/assets` 1.0.20 (MIT, Copyright 2019 Amazon), `assets/el/el-sag.glb` olarak kopyalandı; lisans `assets/el/LISANS-generic-hand.md`.
- Yaylı hareket (frekans, sönüm, tepki) için bakılanlar (kod alınmadı, formül kendi kodumuzda yazıldı): "Giving Personality to Procedural Animations using Math" videosunun anlatıldığı yazı (https://hackaday.com/2022/06/30/a-math-based-personality-for-games) ve aynı formülün örnek kodu (https://gist.github.com/Andicraft/ab605dda924a0321e755abf8f573ebd7).
- Parmak hareketi: Wheatland ve ark., "State of the Art in Hand and Finger Modeling and Animation" (https://www.cs.ucdavis.edu/~neff/papers/Fingers_STAR_final.pdf): el ile parmak arasındaki 0,1 sn'lik gecikme fark ediliyor; uç eklem orta eklemin kabaca üçte ikisi kadar bükülür.
- Kare kare kontrol için gerçek tarayıcı: puppeteer-core ve @sparticuz/chromium (ikisi de projeye eklenmedi, yalnız `test/gorsel/canli-el-dizi.mjs` bunları dışarıdan kullanır).
