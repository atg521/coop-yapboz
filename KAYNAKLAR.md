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
- Ses: kodla üretilen ses yok. Oyundaki bütün sesler gerçek kayıt ve CC0 1.0 (kamu malı, ad verme gerekmez). Liste `assets/ses/sesler.js`. Burada yapılan: kayıttan bir parça kesildi, 120 Hz altı kesildi, başa 12 ms ve sona kısa yumuşak geçiş kondu, ses düzeyi eşitlendi (sessizlik hariç -24 dBFS RMS, tepe en çok -4 dBFS; Kenney dosyaları -22 dBFS), tek kanal MP3. Başka değişiklik yok. Kesim listesi (dosya, saniye aralığı) bu çalışmanın notlarında; aynı kesim yeniden yapılabilir.
- Battaniye kayıtları: OwlStorm (Ashe Kirk, Owlish Media), Freesound "Blanket Movement 1-6" (https://freesound.org/s/320137, 320138, 320141, 320142, 320143, 320144), her birinin sayfasında lisans "Creative Commons 0" (2026-12-28'de tek tek bakıldı). Dosyaları zuujis-cc0/opengameart-sound-effect-10 aynasındaki `sound-effects-pack/Owlish Media Sound Effects/Cloth, Rustle/` klasöründen alındı.
  - `owlstorm-battaniye-1.mp3` (Blanket Movement 6, 0,26-0,70 sn), `owlstorm-battaniye-2.mp3` (4, 0,29-1,00), `owlstorm-battaniye-3.mp3` (5, 1,49-1,74), `owlstorm-battaniye-4.mp3` (5, 2,04-2,66), `owlstorm-battaniye-dokunus-1.mp3` (2), `owlstorm-battaniye-dokunus-2.mp3` (5, 1,54-1,70).
- Yün kayıtları: Iochi Glaucus, OpenGameArt "Fabric Rustling" (https://opengameart.org/content/fabric-rustling, lisans CC0; bir bacak ısıtıcısının hışırtısı, AT2020 mikrofonla). zuujis-cc0/opengameart-sound-effect-9 aynasındaki `fabric-rustling/rustling.ogg`.
  - `iochi-yun-2.mp3` (11,47-11,88 sn), `iochi-yun-3.mp3` (16,63-17,14), `iochi-yun-uzun-1.mp3` (5,26-5,93).
- Kumaş, sayfa ve hışırtı kayıtları: Ben Burnes (Abstraction), "Retail Therapy Sample Pack" ve "Micro Pack - Organic Wooshes"; paketlerin kendi beni-oku yazısında "These sounds are public domain (Creative Commons 0)". GitHub'da lavenderdotpet/CC0-Public-Domain-Sounds deposundaki kopyalarından (https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds), npm'deki `media-cut-workbench-sounds-sfx` paketi de bu dosyaları "recorded" ve CC0 diye listeliyor.
  - `burnes-kumas-1.mp3` (Course Fabric 2, 0-0,62 sn), `burnes-kumas-2.mp3` (Course Fabric 3, 0,70-0,99), `burnes-kumas-3.mp3` (Course Fabric 3, 1,10-1,54), `burnes-kumas-4.mp3` (Course Fabric 1, 0,06-0,64), `burnes-kumas-uzun-1.mp3` (Course Fabric 4, 1,21-1,93).
  - `burnes-sayfa-1.mp3` (Flipping Pages 3, 0,70-1,33), `burnes-sayfa-2.mp3` (Flipping Pages 4, 0,08-0,65), `burnes-sayfa-3.mp3` (Flipping Pages 4, 1,46-1,91), `burnes-sayfa-dokunus-1.mp3` (Flipping Pages 3, 0,07-0,40), `burnes-sayfa-dokunus-2.mp3` (Flipping Pages 4, 0,44-0,65).
  - `burnes-savrulma-1.mp3`, `burnes-savrulma-2.mp3`, `burnes-savrulma-3.mp3` (Organic Wooshes: Twirl Smol 1, 3, 4), `burnes-hisirti-1.mp3`, `burnes-hisirti-2.mp3`, `burnes-hisirti-3.mp3` (Swish 2, 3, 4), `burnes-tik-1.mp3` (Thunk 1).
- Kenney kayıtları: npm'deki `game-sound-effects` 0.2.6 paketinden (https://www.npmjs.com/package/game-sound-effects; paketin kodu MIT, `public/sounds` altındaki sesleri README ve LICENSE'a göre CC0 1.0).
  - `kenney-bookPlace1.mp3`, `kenney-bookPlace2.mp3`, `kenney-bookPlace3.mp3`, `kenney-handleSmallLeather.mp3`, `kenney-dropLeather.mp3`: Kenney, "RPG Audio" (https://kenney.nl/assets/rpg-audio, CC0).
  - `kenney-impactWood_light_000.mp3`, `kenney-impactWood_light_001.mp3`, `kenney-impactWood_light_002.mp3`, `kenney-impactWood_light_003.mp3`, `kenney-impactWood_light_004.mp3`: Kenney, "Impact Sounds" (CC0).
  - `kenney-drop_002.mp3`, `kenney-drop_003.mp3`, `kenney-drop_004.mp3`: Kenney, "Interface Sounds" (CC0).
- Bakılıp alınmayanlar: Wyzowl "SFX Kit" (npm `@fastmotion/sfx`): CC0 ama README'sine göre bütün sesleri kodla üretilmiş, kural gereği alınmadı. OwlishMedia "202 More Sound Effects" ve "Sound Effects Pack"in Freesound numarası olmayan dosyaları, card-game-sounds: dosya bazında lisans doğrulanamadı. Ölçümde tiz, sert başlayan ya da gürültülü çıkan parçalar (kâğıt hışırtılarının çoğu, kuru yaprak, yankılı kayıtlar) elendi.
- Önceki sürümlerde olan ve çıkarılan kayıtlar (repoda yok): OwlishMedia şaplak, qubodup yumruk, TokyoGeisha el çırpma, Luckius ve rubberduck kâğıt, BMacZero kart, Kenney kart sesleri, Kenney kumaş (cloth1-4), kitap kapanma, yumuşak vuruş (impactSoft). Proje sahibi sert, tiz ya da tahta gibi buldu.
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

## Uğur böceği
- `assets/canli/ugur.png`, `ugur.json`: Henry Luo, PolyAnimal kütüphanesi, "Seven-spot ladybird" (https://github.com/henry-luo/polyanimal, `models/insect/seven-spot.lod1.glb`, sha256 842589c8…de99, kütüphanenin kataloğundakiyle aynı). Lisans MIT; katalogdaki model notu "Henry Luo · MIT for original work." (bu modelde başkasına ait fotoğraf ya da tarama yok; kütüphanenin NOTICE.md dosyasında CC BY 4.0 olanlar kelebek kanatları ve bazı karıncalar). MIT metni `assets/canli/ugur-lisans.txt` içinde. Kütüphanenin kendi notuna göre modeller yazarının yordamsal (kodla kurulmuş) modelleridir ve fotoğraflarla karşılaştırılarak gözle kontrol edilmiştir; biçim, doku ve yürüme animasyonu modelin kendisi, bu projede bir şey eklenmedi. `araclar/karinca-bas.py` gibi `araclar/ugur-bas.py` ile Blender'da modelin kendi "walk" animasyonundan yukarıdan 11 kare basıldı.
- `assets/canli/kaplumbaga.png`, `kaplumbaga.json`: aynı kütüphaneden "Greek tortoise" (Testudo graeca, `models/reptile/greek-tortoise.lod1.glb`, sha256 2cfdacc1…a60f, katalogdakiyle aynı; MIT, model notu "Henry Luo · MIT for original work."). MIT metni `assets/canli/kaplumbaga-lisans.txt` içinde. `araclar/kaplumbaga-bas.py` ile modelin kendi "walk" animasyonundan 12, "retract" (başını ve bacaklarını kabuğa çekme) animasyonunun en içeri çekildiği yere kadar olan kısmından 7 kare basıldı.
- Bakılıp konmayanlar (28 Aralık): PolyAnimal bahçe salyangozu (MIT): yukarıdan kabuğu benekli bir top gibi duruyor, "retract" animasyonunda baş neredeyse hiç içeri girmiyor.
- Bakılıp konmayanlar (28 Aralık): Quaternius kurbağası (Poly Pizza sayfası "Public Domain (CC0)", @netforge/asset-library-files kopyası): yukarıdan bakınca yüzü görünmüyor, sırtında basamaklı gölge var. Quaternius kedi, arı, kuş, tilki: çizgi film karakteri ya da yukarıdan çubuk gibi. OpenGameArt kaplumbağa, ördek yavrusu, arı, kurbağa (CC0): kaba. TinyWorlds salyangozu (CC0): yalnız kabuk. pistachio ötücü kuşu (CC0): animasyonu yok.

## Lastik ördek
- `assets/canli/ordek.png`, `ordek.json`: Isa Lousberg, "Tiny Treats - Bubbly Bathroom set" içindeki `ducky` modeli (https://opengameart.org/content/tiny-treats-bubbly-bathroom-set). Paketin kendi `License.txt` dosyası (`assets/canli/ordek-lisans.txt` olarak duruyor): "License: (Creative Commons Zero, CC0)". Yalnız CC0 girişleri tutan zuujis-cc0/opengameart-3d-art-7 aynasından `Assets/gltf/ducky.gltf`, `ducky.bin`, `tiny_treats_texture_1.png` alındı. `araclar/ordek-bas.py` ile Blender'da masaya eğik bakıştan 4 kare basıldı: duruş ve üç sıkılma karesi (model yukarıdan basılıp yanlara genişletildi; biçim ve doku modelin kendisi).
- `assets/ses/bart-ordek-1.mp3`, `bart-ordek-2.mp3`, `bart-ordek-3.mp3`, `bart-ordek-5.mp3`: bart, "Squeak toy sounds" (https://opengameart.org/content/squeak-toy-sounds, CC0), zuujis-cc0/opengameart-sound-effect-12 aynasından `squeak toy - squeak1/2/3/5.wav`. Gerçek bir oyuncağın kaydı (kayıtlarda oda gürültüsü ve yankı kuyruğu var, kodla üretilmiş değil). Ötekiler gibi kesildi, 120 Hz altı alındı; kulağı tırmalamasın diye ayrıca 5,5 kHz üstü yumuşatıldı; düzeyler eşitlendi.
- Bakılıp alınmayanlar (28 Aralık): "18 random video game sound effects" (bart) ve "Attack of The Enormous Mutant Badgers" içindeki squeak dosyaları çok kısa, oyun sesi gibi; BigSoundBank oyuncak sesleri (CC0) bu ortamdan indirilemedi; uppbeat, artlist, soundstripe kayıtları CC0 değil. Ördek modeli için OpenGameArt "Rigged Duck" ve "Rigged Duckling" (gerçek ördek, kaba) ve "Inflatables" şişme ördekleri (yalnız Godot sahnesi) alınmadı.

## Balon
- `assets/canli/balon.png`, `balon.json`: loafbrr, "Balloons" (https://opengameart.org/content/balloons-2) paketindeki `Balloon_Balloon` modeli. Paketin kendi `README.txt` dosyası (`assets/canli/balon-lisans.txt` olarak duruyor): "LICENSE: Creative Commons 0/ CC0". Yalnız CC0 girişleri tutan zuujis-cc0/opengameart-3d-art-4 aynasından `balloons_blend_fbx_glb/glb/Balloon.glb` alındı. `araclar/balon-bas.py` ile Blender'da masaya eğik bakıştan 3 kare basıldı (duruş ve iki basılma karesi). Biçim modelin kendisi; modelin ayrık köşeleri birleştirilip Blender'ın yumuşatma değiştiricisiyle pürüzsüzleştirildi, kırmızı lastik malzeme verildi.
- `assets/ses/wubitog-pop-1.mp3`, `wubitog-pop-2.mp3`, `wubitog-pop-3.mp3`: wubitog, "3 Pop Sounds" (https://opengameart.org/content/3-pop-sounds, CC0), zuujis-cc0/opengameart-sound-effect-11 aynasından `pop1/2/3.ogg`. Ağızla yapılmış yumuşak "pop" kayıtları (kayıtlarda oda gürültüsü var, kodla üretilmiş değil). Ötekiler gibi kesildi, 120 Hz altı alındı, 5,5 kHz üstü yumuşatıldı, düzeyler eşitlendi.
- `assets/ses/kenney-impactSoft_medium_000.mp3`, `kenney-impactSoft_medium_001.mp3`, `kenney-impactSoft_medium_002.mp3`, `kenney-impactSoft_medium_003.mp3`, `kenney-impactSoft_medium_004.mp3`: Kenney, "Impact Sounds" (https://kenney.nl/assets/impact-sounds, CC0), yukarıdaki npm `game-sound-effects` 0.2.6 paketinden olduğu gibi.
- Bakılıp alınmayanlar (29 Aralık): "War on Water" pop kayıtları (çok kısa, tık gibi), "Various Sound Effects" pop.wav (uzun, oyun sesi gibi), "bubbles pop" (çok kısa). Ses dosyası olarak sert, gerçek balon patlaması kaydı bilerek alınmadı (kulağı tırmalar).

## Muz kabuğu
- `assets/canli/muz.png`, `muz.json`: Teh_Bucket, "Banana" (https://opengameart.org/content/banana-1) modelindeki `banana_peel` nesnesi (soyulmuş muzun kabuğu; içindeki muz basılmadı). Yalnız CC0 girişleri tutan zuujis-cc0/opengameart-3d-art-23 aynasından `banana-1/banana.blend` alındı (OpenGameArt'ta CC0). `araclar/muz-bas.py` ile Blender'da masaya neredeyse yukarıdan tek kare basıldı; biçim ve malzeme modelin kendisi.
- Bakılıp alınmayan (29 Aralık): Kenney "Toy Car Kit" içindeki `item-banana` (CC0) çok köşeli, öbür modellerin yanında kaba duruyor.

## Top
- `assets/canli/top.png`, `top.json`: JamesWhite, "Ship Cannon" (https://opengameart.org/content/ship-cannon) modeli ve kendi dokusu `cannon_diffuse.png`. Yalnız CC0 girişleri tutan zuujis-cc0/opengameart-3d-art-27 aynasından `ship-cannon/002_ship_cannon_0/Mesh/cannon_mesh.blend` ve `Texture/cannon_diffuse.png` alındı (OpenGameArt'ta CC0). `araclar/top-bas.py` ile Blender'da masaya neredeyse yukarıdan tek kare basıldı; eski malzeme yerine modelin kendi dokusunu kullanan bir malzeme kuruldu, yüzeyler yumuşak gölgelendi.
- `assets/ses/kenney-impactSoft_heavy_000.mp3`, `kenney-impactSoft_heavy_001.mp3`, `kenney-impactSoft_heavy_002.mp3`, `kenney-impactSoft_heavy_003.mp3`, `kenney-impactSoft_heavy_004.mp3`: Kenney, "Impact Sounds" (CC0), npm `game-sound-effects` 0.2.6 paketinden olduğu gibi. Topun sesi olarak boğuk, yumuşak bir gümleme; sert top patlaması kaydı bilerek alınmadı.
- Bakılıp alınmayanlar (29 Aralık): Kenney "Pirate Kit" ve "Tower Defense Kit" topları (CC0) oyuncak gibi köşeli; "Low-poly cannon" (TMPxyz) top gibi durmuyor.

## Bakılıp konmayanlar (25 Aralık)
- Kedi: Quaternius "Animal Pack Vol.2" kedisi (CC0; nrknithin/html-anime deposundaki kopyası) yukarıdan bakınca bacaksız gri bir çubuk gibi görünüyor, eğik bakınca da kaba köşeli. Drummyfish "Simple Cat" (CC0) dokusu bozuk. "Cat pilot" (gözlüklü, başlıklı), "Toon cat humanoid" (insan gibi ayakta) şaka gibi duruyor. Hiçbiri konmadı.
- Arı: MarshReaper "Bee" (CC0) ve Quaternius arısı (CC0) çizgi film karakteri (yüz, kol, diş). Eşekarısı modelleri (MikeMoon, Gary Monsey; CC0) ya hareketsiz ya köşeli, üstelik masaya gelen eşekarısı korkutucu. miziziziz "Butterfly mesh" iki dörtgenlik, çok kaba. Konmadı.

## Hareketli yapboz (örnek video)
- `assets/video/cicek.webm`, `assets/video/cicek.mp4`: açan bir çiçeğin gerçek hızlandırılmış çekimi. MDN'in örnek deposundan (mdn/interactive-examples, `live-examples/media/cc0-videos/flower.webm` ve `flower.mp4`; https://github.com/mdn/interactive-examples/tree/main/live-examples/media/cc0-videos). Klasör yalnız CC0 videoları tutar; deponun lisansı CC0 1.0 Universal. Ses izi çıkarıldı, görüntüye dokunulmadı.

## Ortak şarkı (oda seçeneği)
- YouTube IFrame Player API (`https://www.youtube.com/iframe_api`), Google'ın kendi betiği: repoya konmaz, oyun açıkken YouTube'dan yüklenir, YouTube'un kendi oynatıcısını gösterir. Video ve ses YouTube'dan, oyunla gitmez. Kurallar: YouTube API Services Terms of Service ve Required Minimum Functionality (https://developers.google.com/youtube/terms/required-minimum-functionality): oynatıcı en az 200 × 200 ve görünür, üstüne hiçbir şey konmaz, oynatıcı değiştirilmez, kendiliğinden oynatma yalnız görünürken. API başvurusu: https://developers.google.com/youtube/iframe_api_reference (hata kodları 2, 5, 100, 101, 150, 153).
- `test/yardimci/sahte-youtube.js`: bu repoda yazıldı, yalnız tarayıcı denemelerinde YouTube'un yerine geçen sahte oynatıcı; oyunla gitmez.
