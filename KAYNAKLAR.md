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
- Ses: kodla üretilen ses yok. Oyundaki bütün sesler gerçek kayıt ve CC0 1.0 (kamu malı, ad verme gerekmez). Liste `assets/ses/sesler.js`. Dosyaların hepsi npm'deki `game-sound-effects` 0.2.6 paketinden (https://www.npmjs.com/package/game-sound-effects; paketin kodu MIT, `public/sounds` altındaki sesleri README ve LICENSE'a göre CC0 1.0; Kenney'in paketlerinden, sessizliği kesilmiş, ses düzeyi eşitlenmiş tek kanallı MP3). Kaynak sayfa kenney.nl bu çalışma ortamından açılamadı; lisans paketin kendi lisans yazısından doğrulandı. Burada her dosyanın ses düzeyi yeniden eşitlendi (200 Hz üstü, sessizlik hariç -22 dBFS RMS, tepe en çok -1 dBFS); başka değişiklik yok.
  - `kenney-cloth1.mp3` ... `kenney-cloth4.mp3`, `kenney-handleSmallLeather.mp3`, `kenney-dropLeather.mp3`, `kenney-bookPlace1.mp3`, `kenney-bookPlace2.mp3`, `kenney-bookPlace3.mp3`, `kenney-bookClose.mp3`: Kenney, "RPG Audio" (https://kenney.nl/assets/rpg-audio, CC0). Paketteki `rpg-audio/cloth1..4`, `handleSmallLeather`, `dropLeather`, `bookPlace1..3`, `bookClose`. (Dosya adları: `kenney-cloth1.mp3`, `kenney-cloth2.mp3`, `kenney-cloth3.mp3`, `kenney-cloth4.mp3`.)
  - `kenney-card-slide-1.mp3`, `kenney-card-slide-2.mp3`, `kenney-card-slide-3.mp3`: Kenney, "Casino Audio" (https://kenney.nl/assets/casino-audio, CC0). Paketteki `casino-audio/card-slide-1..3`.
  - `kenney-impactWood_light_000.mp3`, `kenney-impactWood_light_001.mp3`, `kenney-impactWood_light_002.mp3`, `kenney-impactWood_light_003.mp3`, `kenney-impactWood_light_004.mp3`, `kenney-impactSoft_medium_000.mp3`, `kenney-impactSoft_medium_001.mp3`, `kenney-impactSoft_medium_002.mp3`, `kenney-impactSoft_medium_003.mp3`, `kenney-impactSoft_medium_004.mp3`: Kenney, "Impact Sounds" (https://kenney.nl/assets/impact-sounds, CC0). Paketteki `impact-sounds/`.
  - `kenney-drop_002.mp3`, `kenney-drop_003.mp3`, `kenney-drop_004.mp3`: Kenney, "Interface Sounds" (https://kenney.nl/assets/interface-sounds, CC0). Paketteki `interface-sounds/drop_002..004`.
- Önceki sürümde olan ve çıkarılan kayıtlar (repoda yok): OwlishMedia şaplak, qubodup yumruk, TokyoGeisha el çırpma, Luckius ve rubberduck kâğıt, BMacZero kart, Kenney kart koyma/itme ve kart kayması 4-8. Proje sahibi sert ve tiz buldu.
- Vuruş hissi için bakılan yazılar (kod ya da görsel alınmadı): "Godot 4 screen shake and hit stop in one script" (https://dev.to/saltmire/godot-4-screen-shake-and-hit-stop-in-one-script-11eh: 60-120 ms duraklama, sönen sarsıntı), "Making a game feel juicy with simple effects" (https://itch.io/blog/1059831/making-a-game-feel-juicy-with-simple-effects: kısa sarsıntı, katmanlı ve her seferinde biraz değişen ses).

## Canlı el
- Model: generic-hand, `@webxr-input-profiles/assets` 1.0.20 (MIT, Copyright 2019 Amazon), `assets/el/el-sag.glb` olarak kopyalandı; lisans `assets/el/LISANS-generic-hand.md`.
- Yaylı hareket (frekans, sönüm, tepki) için bakılanlar (kod alınmadı, formül kendi kodumuzda yazıldı): "Giving Personality to Procedural Animations using Math" videosunun anlatıldığı yazı (https://hackaday.com/2022/06/30/a-math-based-personality-for-games) ve aynı formülün örnek kodu (https://gist.github.com/Andicraft/ab605dda924a0321e755abf8f573ebd7).
- Parmak hareketi: Wheatland ve ark., "State of the Art in Hand and Finger Modeling and Animation" (https://www.cs.ucdavis.edu/~neff/papers/Fingers_STAR_final.pdf): el ile parmak arasındaki 0,1 sn'lik gecikme fark ediliyor; uç eklem orta eklemin kabaca üçte ikisi kadar bükülür.
- Kare kare kontrol için gerçek tarayıcı: puppeteer-core ve @sparticuz/chromium (ikisi de projeye eklenmedi, yalnız `test/gorsel/canli-el-dizi.mjs` bunları dışarıdan kullanır).

## Yüzük
- `assets/el/yuzuk-paul-wortmann.obj`: Paul Wortmann, "Ring" (https://opengameart.org/content/ring-0, CC0). zuujis-cc0/opengameart-3d-art-10 aynasındaki `ring_1/obj_export/ring_1_001.obj`. Paketin kendi `credits.txt` dosyası (aynı klasörde `yuzuk-paul-wortmann-credits.txt` olarak duruyor) dosyaların CC0 olduğunu yazıyor. Modelin dokuları kullanılmadı; biçimi parmağa oturtulur, rengi ve parlaması el ile aynı ışıkla çizilir (`js/cizim/canli-el/yuzuk.js`).

## Kelebek
- `assets/canli/kelebek.png`, `kelebek.json`: Čestmír Dammer (CDmir), "Butterfly (animated)" (https://opengameart.org/content/butterfly-animated, CC0). Paketin kendi `license.txt` dosyası (`assets/canli/kelebek-lisans.txt` olarak duruyor): "Author: Čestmír Dammer, License: CC0"; kanat dokusu, Rick Hoppmann'ın fotoğraflarından türetilmiş (paketin notu). zuujis-cc0/opengameart-3d-art-23 aynasındaki `butterfly.blend` ve `butterfly-skin.png` alındı, `araclar/kelebek-bas.py` ile Blender'da (pip `bpy` 5.3.1, yalnız bu araç için; oyunla gitmez) modelin kendi kanat çırpma ve konma animasyonundan yukarıdan 12 kare basıldı. Modelin eski malzemesi dokuyu göstermediği için doku yeni bir malzemeye bağlandı; biçim ve animasyon modelin kendisi.

## Karınca
- `assets/canli/karinca.png`, `karinca.json`: mujtaba-io, "Ant 3D Model + Rigging + Animated (Low-poly-ish)" (https://opengameart.org/content/ant-3d-model-rigging-animated-low-poly-ish, CC0). Yalnız CC0 girişleri tutan zuujis-cc0/opengameart-3d-art-4 aynasından `ant.blend` alındı (sha256 aynanın listesindekiyle aynı). `araclar/karinca-bas.py` ile Blender'da modelin kendi yürüme animasyonundan yukarıdan 9 kare basıldı. Modelin dokusu dosyada yok (başka bir bilgisayarın yolunu gösteriyor); karınca zaten siyah olduğu için koyu, hafif parlak tek renk malzeme verildi. Not: `assets/canli/karinca-lisans.txt`.

## Bakılıp konmayanlar (25 Aralık)
- Kedi: Quaternius "Animal Pack Vol.2" kedisi (CC0; nrknithin/html-anime deposundaki kopyası) yukarıdan bakınca bacaksız gri bir çubuk gibi görünüyor, eğik bakınca da kaba köşeli. Drummyfish "Simple Cat" (CC0) dokusu bozuk. "Cat pilot" (gözlüklü, başlıklı), "Toon cat humanoid" (insan gibi ayakta) şaka gibi duruyor. Hiçbiri konmadı.
- Arı: MarshReaper "Bee" (CC0) ve Quaternius arısı (CC0) çizgi film karakteri (yüz, kol, diş). Eşekarısı modelleri (MikeMoon, Gary Monsey; CC0) ya hareketsiz ya köşeli, üstelik masaya gelen eşekarısı korkutucu. miziziziz "Butterfly mesh" iki dörtgenlik, çok kaba. Konmadı.

## Hareketli yapboz (örnek video)
- `assets/video/cicek.webm`, `assets/video/cicek.mp4`: açan bir çiçeğin gerçek hızlandırılmış çekimi. MDN'in örnek deposundan (mdn/interactive-examples, `live-examples/media/cc0-videos/flower.webm` ve `flower.mp4`; https://github.com/mdn/interactive-examples/tree/main/live-examples/media/cc0-videos). Klasör yalnız CC0 videoları tutar; deponun lisansı CC0 1.0 Universal. Ses izi çıkarıldı, görüntüye dokunulmadı.

## Ortak şarkı (oda seçeneği)
- YouTube IFrame Player API (`https://www.youtube.com/iframe_api`), Google'ın kendi betiği: repoya konmaz, oyun açıkken YouTube'dan yüklenir, YouTube'un kendi oynatıcısını gösterir. Video ve ses YouTube'dan, oyunla gitmez. Kurallar: YouTube API Services Terms of Service ve Required Minimum Functionality (https://developers.google.com/youtube/terms/required-minimum-functionality): oynatıcı en az 200 × 200 ve görünür, üstüne hiçbir şey konmaz, oynatıcı değiştirilmez, kendiliğinden oynatma yalnız görünürken. API başvurusu: https://developers.google.com/youtube/iframe_api_reference (hata kodları 2, 5, 100, 101, 150, 153).
- `test/yardimci/sahte-youtube.js`: bu repoda yazıldı, yalnız tarayıcı denemelerinde YouTube'un yerine geçen sahte oynatıcı; oyunla gitmez.
