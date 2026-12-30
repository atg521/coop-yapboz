// Bütün ayarlar tek yerde. Süreler milisaniye, uzunluklar aksi yazmadıkça parça boyuna oranla.

export const AYARLAR = {
  ag: {
    // PeerJS bağlantı sunucusu. Boş bırakılırsa PeerJS'in ücretsiz bulut sunucusu kullanılır.
    peerSunucu: null, // örnek: { host: 'ornek.com', port: 443, path: '/', secure: true }
    // STUN: herkese açık, hesap istemez.
    iceSunuculari: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
    ],
    // TURN (aktarma sunucusu): doğrudan yol bulunamazsa veri bunun üzerinden gider.
    // PeerJS kütüphanesinin kendi ücretsiz TURN sunucuları; hesap istemez, PeerJS'in varsayılan ayarında
    // bu bilgilerle gelir (kullanıcı adı ve şifre herkese açıktır, gizli değildir).
    // Kendi TURN'ünü eklemek için: { urls: 'turn:ornek.com:3478', username: '...', credential: '...' }
    turnSunuculari: [
      {
        urls: [
          'turn:eu-0.turn.peerjs.com:3478',
          'turn:us-0.turn.peerjs.com:3478',
          'turn:eu-0.turn.peerjs.com:3478?transport=tcp', // UDP kapalı ağlar için
        ],
        username: 'peerjs',
        credential: 'peerjsp',
      },
    ],
    // Aracı sunucu (Cloudflare TURN) bilgisini veren Worker. Boşsa yukarıdaki TURN listesi kullanılır.
    araciAdresi: 'https://coop-yapboz-turn.zlhwg82.workers.dev/turn',
    araciZamanAsimi: 5000, // ms
    icePolitikasi: 'all', // 'relay' sadece TURN kullanır (test ve hata ayıklama için)
    odaOnEki: 'cyb-',
    yarimKalanGun: 14, // yarım kalan yapboz bu kadar gün giriş ekranında dönülebilir durur
    elGondermeAraligi: 33, // ms, 30 Hz
    pingAraligi: 1000,
    yenidenBaglanmaIlk: 500,
    yenidenBaglanmaEnCok: 8000,
    baglantiZamanAsimi: 20000, // aktarmalı bağlantı biraz daha uzun sürebilir
    gorselParcaBoyu: 12000, // base64 karakter
    gorselAyniAndaParca: 8, // onay beklemeden gönderilebilecek parça sayısı
  },
  aradeger: {
    enAzGecikme: 50,
    enCokGecikme: 250,
    pencere: 1500, // gecikme ölçümü için bakılan süre
    enCokIleriTahmin: 60,
    gecikmeUyumHizi: 0.08, // her karede hedef gecikmeye yaklaşma oranı
  },
  yapboz: {
    parcaSayilari: [60, 100, 150],
    varsayilanParca: 60,
    donukVarsayilan: true, // parçalar dönük (0/90/180/270°) gelir
    enBuyukKenar: 2048, // görsel bundan büyükse küçültülür
    birlesmeEsigi: 0.22, // parça kısa kenarına oranla
    oturmaEsigi: 0.22,
    masaPayi: 0.55, // tahta çevresindeki masa boşluğu, uzun kenara oranla
  },
  kamera: {
    enCokYakin: 6, // masaya sığan görünüşün en çok 6 katı
    enCokUzak: 1,
    // yakınlaşınca parça resimleri yeniden çizilir; hepsinin toplam piksel sayısı bunu aşmaz (bellek)
    resimButcesi: 36e6,
  },
  el: {
    boy: 64, // elin ekrandaki boyu, px (bilekten orta parmağın ucuna), masanın tamamı görünürken
    // yakınlaşınca el de büyür ama parçalardan yavaş: boy * yakınlık^uslu (en çok enCokKat kat)
    yakinlikUssu: 0.5,
    enCokKat: 2.2,
    gecis: {
      acikUzanan: 90,
      uzananTutan: 60,
      tutanAcik: 140,
      cekme: 100,
      vurmaHazirlik: 380,
      vurmaInis: 70,
      vurmaToparlanma: 260,
      sarsilma: 450,
    },
    // 3. aşama, 1. paket: kıpırdamayan el önce parmaklarını tıkırdatır, sonra masaya yatıp uyur.
    // Poz elin sahibinde hesaplanır ve el mesajıyla gider (iki ekranda aynı).
    bosta: { tikirdatma: 20000, uyku: 60000, gerinme: 380, tikDongu: 1600 },
    // 3. aşama, 2. paket: boş yere (ya da oturmuş parçaya) bu kadar basılı tutunca el bir yeri gösterir
    gostermeSuresi: 600,
  },
  // 2. aşama: eller çarpışır, büyük kısımlar ağır, son parça iki elle.
  // Hızlar "el boyu / saniye" (ekrandaki el boyuna göre, yakınlaştırmadan bağımsız).
  eller: {
    ikiElTutma: true, // ikinci oyuncu tutulan gruba ikinci el olarak tutunabilir
    // çarpışma: hızlı gelen el, parça tutan ele değerse parça düşer
    carpmaHizi: 14, // el boyu/sn; bunun altı "değme" sayılır, düşürmez (yaklaşık 900 px/sn)
    temasMesafesi: 0.6, // iki elin uçları arası, el boyuna oranla
    ayriDur: 0.75, // iki boş el ekranda en az bu kadar ayrı durur (uçlar arası, el boyuna oranla); iç içe girmez
    // düşen grup çarpma yönünde bu kadar kayar (parça boyu); el ne kadar hızlıysa o kadar uzağa (en çok
    // carpmaEnCokKat katı), ağır grup daha az (parça sayısının karekökü kadar kısa). Masada kalır.
    carpmaKaymasi: 2.4,
    carpmaEnCokKat: 1.8,
    carpmaKaymaSuresi: 820, // kayma süresi (ms), yol uzadıkça biraz uzar
    // vuruş anında duraklama (ms). 0: vurulan el değdiği karede savrulur. Donma denendi (85-130 ms): vuran el
    // ekranda geriden geldiği ve donamadığı için göze geç tepki gibi geldi, kalktı (KARARLAR 108).
    carpmaDuraklama: 0,
    carpmaDuraklamaEnCok: 130, // sert vuruşta en çok
    carpmaTitreme: 90, // vurulan el savrulurken bu kadar ms titrer
    carpmaIleri: 0.8, // düşen parçanın yönü: vuruş yönü bu kadar,
    carpmaYana: 0.6, // vuranın yolunun dışına doğru bu kadar (vuran el parçanın üstünden geçip gitmesin)
    carpmaKorumasi: 2500, // çarpılan bu süre yeniden düşürülmez
    carpmaBeklemesi: 1500, // çarpan bu süre yeniden düşüremez
    hizPenceresi: 90, // el hızı bu kadar ms'lik harekete göre ölçülür
    // tek örnekte bundan uzağa geçen el "sıçramış" sayılır (dokunmatikte yeni dokunuş): çarpmaz.
    // 30 Hz örnekte 3 el boyu = 90 el boyu/sn; gerçek bir savurma bunun çok altında kalır.
    sicramaMesafesi: 3,
    elGecmisi: 700, // host'un sakladığı el geçmişi (zaman hizalı karşılaştırma için)
    // aynı grubu iki kişi tutarken ayrı yönlere çekerse çekiştirme: hızlı çeken alır
    cekismeAyrilmasi: 0.9, // iki elin istediği yerler arası, parça boyu
    cekismeSuresi: 160, // bu kadar süre ayrı kalırsa karar
    cekismeBeklemesi: 900, // kaybeden bu süre aynı gruba yeniden tutunamaz
    // ağırlık: birleşmiş parça sayısıyla artar (yalnız çizim ve bırakma yeri; host durumu etkilenmez)
    agirlikBaslangic: 5, // bundan küçük gruplarda hissedilmez
    agirlikTam: 40, // bu kadar ve üstü en ağır
    hafifFrekans: 14, // Hz, hafif grup (neredeyse anında izler)
    agirFrekans: 1.5, // Hz, en ağır grup tek elle
    agirSonum: 0.32, // tek elle ağır grup salınır (1 = salınımsız)
    ikiElFrekans: 7, // Hz, iki elle ağır grup
    ikiElSonum: 0.85,
    enCokEgim: 0.22, // radyan, salınırken grubun en çok yatması (~13°)
    // son parça: iki kişi bağlıyken yalnız iki el birlikte tutunca oturur
    sonParcaIkiEl: true,
    sonParcaItme: 0.5, // tek elle oturtulmaya çalışılan son parça bu kadar geri itilir (parça boyu)
    // 3. aşama, 1. paket: iki boş el buluşunca. Biri parça tutuyorsa yukarıdaki çarpma geçerli.
    // Beşlik kapalı (25 Aralık): üstten bakışta eller avuç avuca gelemiyor, yandan çarpıp ayrılıyor; ne olduğu
    // anlaşılmıyor. Kod duruyor; true yapılırsa geri gelir. Kapalıyken hızlı buluşma da dürtme olur.
    beslikAcik: false,
    beslikHizi: 7, // yaklaşma hızı (el boyu/sn); bunun üstü beşlik
    beslikBeklemesi: 1500,
    durtmeHizi: 1.2, // değen elin en az hızı (el boyu/sn); beşlikten yavaşsa dürtme
    durtmeBeklemesi: 900,
  },
  // Hızla bırakılan küçük grup masada kayar (host karar verir, iki ekran aynı yolu çizer).
  // Hız, bırakan tarafın son 100 ms'lik imleç hareketinden ölçülür (el boyu/sn).
  firlatma: {
    esik: 12, // bunun altında bırakılan parça olduğu yere düşer (yaklaşık 770 px/sn)
    enCokParca: 4,
    taban: 6, // yol = (hız - taban) * katsayi el boyu: sert atış masanın öbür ucuna kadar gider
    katsayi: 0.5,
    enAzYol: 0.8, // parça boyu
    enCokYol: 40, // parça boyu (masa kenarında zaten durur)
    enCokHiz: 80,
    kenarPayi: 0.2, // grup masa kenarına bu kadar (parça boyu) yaklaşır, dışarı çıkmaz
    // süre: parça elden çıkınca elin hızının bu kadarıyla başlar, sabit sürtünmeyle yavaşlayıp durur
    baslangicHizi: 0.45,
    enAzSure: 300,
    enCokSure: 2600,
    // kayan parçaya boş el değerse durur (karşıdaki el önüne geçip tutabilir); atan el ilk bu kadar ms
    // durduramaz
    durdurmaPayi: 0.35, // parça boyu, parça ortası ile el arasında (el boyunun yarısı eklenir)
    atanBekleme: 300,
  },
  // Büyük grup hızla bırakılınca masa sarsılır, yakındaki gevşek küçük parçalar biraz zıplar.
  sarsinti: {
    enAzParca: 20,
    hiz: 5, // el boyu/sn
    yaricap: 4, // parça boyu, bırakılan grubun parçalarından
    kayma: 0.35, // en çok kayma (parça boyu)
    enCokGrup: 3, // bu kadar parçadan büyük gevşek gruplar oynamaz
    altEsik: 0.9, // bırakılan grubun bir parçasına bundan yakın olan (altında kalan) parça kenara itilir
    disEsik: 0.95, // itilen parça, grubun parçalarından en az bu kadar uzağa çıkar
    enCokItme: 4, // parça boyu
    bekleme: 8000,
    sure: 380,
  },
  // Birleşme ve yerine oturma: kısa zıplama ve kenarda parlama (yalnız görüntü).
  birlesme: { sure: 480, buyukSure: 760, buyukParca: 10 },
  // 3. aşama, 2. paket. Zorla oturtma: tek parça, tahtada uymadığı bir yere arka arkaya üç kez
  // bırakılırsa (aynı yer, aynı açı, aralar kısa) oraya eğreti girer, biraz sonra fırlar.
  zorla: {
    bastirma: 3,
    aralik: 2500, // iki bastırma arası en çok
    yakinlik: 0.3, // iki bastırmanın yeri en çok bu kadar ayrı (parça boyu)
    sure: 4000, // eğreti kalma süresi
    firlamaYol: [1.4, 2.4], // parça boyu
    firlamaSure: 760,
    degme: 0.6, // başka bir parça eğreti parçaya bu kadar yaklaşınca fırlar (parça boyu)
  },
  // Yorulan el: ağır kısmı tek elle uzun taşıyan el titrer, sonra kısmı bırakır (yerinde, dağılmadan).
  // Yalnız iki kişi bağlıyken; ikinci el tutunca hemen geçer.
  yorgunluk: { enAzParca: 25, uyari: 10000, dusurme: 16000 },
  // 3. aşama, 3. paket
  // Parçaları ayır: üst üste binen gevşek tek parçalar en yakın boş yere (masada, tahtanın dışında) açılır.
  // ust: iki parça ortası bu kadar yakınsa (parça boyu) üst üste sayılır. bos: boş yer için en az uzaklık.
  ayir: { ust: 0.7, bos: 1.0, aralik: 1.12, sure: 520, bekleme: 1500 },
  // Avuçla süpürme: farenin sağ tuşuyla boş yere basıp sürükle. Avuç (el boyuna oranla yarıçap) önündeki
  // gevşek küçük parçaları (enCokParca) iter; önüne gelen parçayı da aralikParca (parça boyu) arayla iter.
  // Oturmuş, tutulan ve büyük kısımlar oynamaz.
  supurme: { yaricap: 0.62, enCokParca: 3, aralik: 90, sure: 140, aralikParca: 0.62 },
  // El ele: iki boş el yavaşça üst üste gelip bir süre kalınca tutuşur. Ayrılınca bırakır.
  // Paylaşılmış parçalar (lobide seçilir): her tek parçayı yalnız sahibi tutar. Arkadaşının parçasına
  // basınca parça iki ekranda kısa zıplar, yazı çıkar; aynı parçaya art arda basınca bu kadar bekler (ms).
  // koyulastir: arkadaşının tek parçaları senin ekranında bu kadar koyu (0..1).
  paylasim: { varsayilan: false, istemeBeklemesi: 1500, koyulastir: 0.28 },
  // Rastgele fotoğraf (lobide seçilir): ikisi de fotoğraf ekler, oyun birini gizlice seçer; resim bitene kadar
  // gösterilmez. enAz: başlamak için havuzdaki en az fotoğraf; enCokFoto: bir kişinin en çok fotoğrafı;
  // enCokParca: bir fotoğrafın en çok aktarım parçası (gorselParcaBoyu ile, ~24 MB).
  rastgele: { varsayilan: false, enAz: 2, enCokFoto: 8, enCokParca: 2000 },
  // Hareketli yapboz (şimdilik yalnız deneme modunda): resim yerine sessiz video, her parçada videonun kendi
  // kısmı oynar. enUzun: saniye, sonra başa sarar; enBuyuk: videonun en uzun kenarı (piksel);
  // kucukResim: sağ üstteki küçük videonun yenilenme aralığı (ms); parcaAralik: parçalar en sık bu aralıkla
  // güncellenir (ms, 0: her yeni video karesinde). uyum: ekran karesi ortalaması hedef ms'yi geçerse
  // (makine yetişmiyor) parçalar seyrek güncellenir (adım adım, en çok enCok ms arayla), rahat'ın altına inince
  // yeniden sıklaşır; böylece el ve parça tutma yavaşlamaz, yalnız video kareleri seyrekleşir. Örnek: gerçek çekim, CC0 (KAYNAKLAR.md).
  video: { enUzun: 10, enBuyuk: 1280, acilmaSuresi: 15000, kucukResim: 100, parcaAralik: 0, uyum: { hedef: 24, rahat: 18, adim: 16, enCok: 66 }, ornek: ['assets/video/cicek.webm', 'assets/video/cicek.mp4'],
    // normal oyun: seçilen video yeniden kaydedilir (video-kaydi.js); enBuyuk kenar, bit/sn, kare/sn, en büyük dosya
    kayit: { enBuyuk: 960, bit: 1800000, kare: 30, enBuyukDosya: 20e6 } },
  // Kapalı (25 Aralık): iki el yalnız üst üste biniyor, parmaklar iç içe geçmiyor; tutuşma okunmuyor. Kod duruyor.
  // "Bak ne buldum": parça tutarken boşluk tuşuna (telefonda ikinci parmağa) basılı tutunca el parçayı
  // kaldırır; iki ekranda da el ve parça büyür (buyut kat), bırakınca iner. Yalnız görüntü: parça
  // tutulduğu yerde kalır. Normal oyunda da açık. sure: kalkma ve inme (ms); parmak: ikinci
  // parmak bu kadar ms basılı kalırsa kaldırma sayılır (daha kısa dokunuş eskisi gibi döndürür).
  // Ortak şarkı (oda seçeneği): YouTube'un kendi oynatıcısı (IFrame API). Oynatıcı en az 200 × 200 (YouTube
  // kuralı). fark: bu kadar saniye ayrıysa sarılır; sarma: oyuncunun bu kadar saniye sardığı bildirilir; kayma:
  // çalarken iki ekran bu kadar ayrılırsa düzeltilir; sustur: odadan gelen durum uygulanırken oynatıcının
  // olayları bu kadar ms oyuncudan sayılmaz; engelSure: bu kadar ms içinde çalmazsa "dokun" yazar.
  sarki: { varsayilan: false, apiAdresi: 'https://www.youtube.com/iframe_api', gen: 220, yuk: 200, fark: 1, sarma: 2.5, kayma: 1.5, sustur: 1500, engelSure: 2500, denetim: 2000 },
  // Sahte parçalar: masaya aynı resmin aynalanmış bir yerinden kesilmiş birkaç parça karışır (biçimleri gerçek
  // parçaların kopyası). Hiçbir yere oturmaz, hiçbir şeyle birleşmez; masanın kenarından dışarı fırlatılınca
  // oyundan çıkar. Sayaç ve bitiş yalnız gerçek parçaları sayar. Sayı: gerçek parça sayısının oran katı.
  sahte: { varsayilan: false, oran: 0.06, enAz: 3, enCok: 8 },
  // Karanlık masa: masa kararır, yalnız ellerin çevresi aydınlık (lamba altında masa gibi, yumuşak geçiş).
  // koyu: ışık olmayan yerde kararma (0..1); yaricap: tam aydınlık kısım ve kararmanın bittiği yer (el boyu);
  // elele: el ele tutuşunca ışık bu kat büyür; bitis: yapboz bitince masa bu sürede (ms) aydınlanır;
  // olcek: karanlık katmanı ekranın bu oranında çizilip büyütülür (yumuşak geçiş için yeterli, hızlı).
  karanlik: { varsayilan: false, koyu: 0.9, ic: 0.9, dis: 3.4, elele: 1.6, bitis: 1800, gecis: 400, olcek: 0.25, renk: [12, 8, 5] },
  bak: { acik: true, buyut: 0.5, sure: 220, parmak: 280 },
  elele: {
    acik: false, mesafe: 0.42, hiz: 0.9, sure: 900, kopma: 1.25, bekleme: 2500,
    // avuç açma (yeni el ele): boş yere iki kez basıp basılı tutunca el döner, avuç yukarı bakar. Öteki boş el
    // avucun üstüne gelip avucMesafe el boyu içinde avucSure ms kalınca tutuşurlar. Açan bırakınca, eller
    // avucKopma el boyundan çok ayrılınca ya da biri parça tutunca ayrılır. Normal oyunda da açık.
    avuc: true, avucMesafe: 0.6, avucSure: 300, avucKopma: 2, avucBekleme: 800, ciftTik: 350, ciftTikYer: 24,
    // tutuşmuş iki elin duruşu (açanın yönü yukarıyken): gelenin orta parmak kökü açanınkine göre fark
    // (el boyu), gelenin açısı açanınkine göre aci (radyan), gelenin yüksekliği; geçiş ms
    cift: { fark: [0.25, 0.1], aci: -1.8124, yukseklik: 0.03, gecis: 180 },
    denemeTakip: 5, // deneme modunda tutuşmuş ikinci el elimin peşinden en çok bu hızla gelir (el boyu/sn)
  },
  // Parça saklama: tutulan tek parçayı ekranın alt kenarından dışarı çekip bırakınca koluna girer.
  // Öteki el saklayanın eline değince ya da saklayan elini sallayınca düşer. enUzun sonra, saklayan
  // bağlantıdan çıkınca, eli uyuyunca (uzun süre kıpırdamayınca) ya da yalnız saklı parçalar kalınca kendiliğinden düşer.
  // Kapalı (25 Aralık): saklı parça avucun altında neredeyse hiç görünmüyor, parça sadece kayboluyor;
  // alt kenardan çekip bırakmayı da kimse kendiliğinden bulmaz. Kod duruyor; acik: true yapılırsa geri gelir.
  saklama: { acik: false, enCok: 1, enUzun: 120000, kontrol: 2000, sallama: { hiz: 5, donus: 3, sure: 900 }, kalanEnAz: 6 },
  // El yaklaşınca tepki süresi (tepki) sonra kaçar; o arada çok hızlı gelen el (vurma, el boyu/sn) değerse vurulur.
  // Kodla çizilen efektler (çarpma çizgisi, beşlik ışını, gösterme halkası, tıkırdatma çizgisi, ter damlası,
  // "z" harfi, birleşme parlaması): kapalı. Kural: oyuna kodla çizilmiş efekt girmez (25 Aralık).
  // Kodları duruyor; true yapılırsa geri gelir.
  cizimEfektleri: false,
  // Masaya gelen canlı: seyrek gelir, masada konup kalkar, el yaklaşınca kaçar. tur: 'kelebek' (açık;
  // gerçek modelden basılmış kareler) ya da 'karasinek' (kapalı: tamamen kodla çizilmişti, kodu duruyor).
  // El yaklaşınca tepki süresi (tepki) sonra kaçar; karasinekte o arada çok hızlı gelen el (vurma, el boyu/sn)
  // değerse vurulur, kelebek vurulmaz.
  // yapbozun bitiş anı: parça ekleri kaybolup resim tek parça görünür, bakış resmi çerçeveler,
  // "Bitti" yazısı resmin altında biraz sonra çıkar
  bitis: { bekle: 600, sure: 1400, kamera: 1200, doluluk: 0.88, altBosluk: 170, yaziBekle: 2600 },
  sinek: {
    acik: true,
    // her gelişte host 'cesit' listesinden birini seçer; tek tür istenirse adı yazılır ('kelebek', 'karinca', 'karasinek')
    tur: 'karisik',
    cesit: ['kelebek', 'karinca', 'ugur', 'kaplumbaga'],
    // kaplumbağa kargo: sırtına (mesafe parça boyu içinde) bırakılan en çok enCokParca parçalık grubu arkadaşının
    // eline götürür, elden eldenUzak el boyu önde bırakır; yol en çok enCokSure ms, bırakınca sonraDur ms durur,
    // sonra saklanmaArasi ms elden saklanmaz
    kargo: { acik: true, mesafe: 0.9, enCokParca: 1, eldenUzak: 2, enCokSure: 16000, sonraDur: 2500, saklanmaArasi: 3000, onune: 0.8, sirtBoy: 0.45, kuculmeSure: 380 },
    ilk: [240000, 420000],
    sonra: [480000, 840000],
    omur: [30000, 42000],
    kacma: 1.35,
    tepki: 150,
    vurma: 6.5,
    vurmaMesafesi: 0.38,
    // Kelebek ele konar: bir el masanın üstünde durma (ms) kadar kıpırdamadan durunca (kipir: el boyunun bu
    // kadarından az oynama sayılmaz) kelebek uçup o elin sırtına ya da işaret parmağına konar. El hızlı
    // oynayınca (kalk: el boyu/sn) ya da öbür el hızlı yaklaşınca uçar. Kalkıştan sonra ara (ms) kadar konmaz.
    // Konmuşken el yavaş giderse kelebek elle gider; parça tutmak serbest. sure: ele uçuş (ms), boy: el boyuna oran.
    konma: { acik: true, durma: 1600, kipir: 0.08, kalk: 2.2, ara: 5000, sure: 1500, kalma: [9000, 16000], boy: 0.75, denetim: 350 },
    boy: 0.42, // parça boyuna oranla (gerçekte biraz daha küçük; ekranda görülsün diye)
    turler: {
      karasinek: { yuru: 0.45, ucus: [260, 600], kacis: [300, 420], gel: 900, git: 900, vurma: 6.5, boy: 0.42 },
      // kelebek yavaş, kanat çırparak uçar; yürümez; vurulmaz; kanat açıklığı parçanın 1,3 katı
      kelebek: { yuru: 0, ucus: [1000, 1700], kacis: [700, 1000], gel: 2400, git: 2200, vurma: Infinity, boy: 1.3 },
      // karınca hiç uçmaz: masanın kenarından yürüyerek girer, dolaşır, durur, el yaklaşınca hızla uzaklaşır, kenardan çıkar.
      // hiz/kacisHiz: parça boyu/sn; adim: bir yürüyüşün uzunluğu (parça boyu); dinlen: duraklama (ms); boy: karenin boyu
      // tirmanMesafe: kıpırdamayan el bu kadar el boyu yakınsa karınca yürüyüp parmağından eline tırmanır; elBoy: elde el boyuna oran.
      // Hiçbir el karıncayı ezmez: el (yavaş da olsa) yaklaşınca kaçar.
      karinca: { yurur: true, hiz: 1.3, kacisHiz: 3.2, adim: [0.6, 2.2], dinlen: [250, 1400], vurma: Infinity, boy: 0.5, tirmanMesafe: 3, elBoy: 0.32 },
      // uğur böceği: karınca gibi yürür ama daha ağır ve daha uzun durur; kaçarken de telaşsız
      // kaplumbağa: çok ağır yürür, kaçmaz, ele çıkmaz; el yaklaşınca (saklanMesafe el boyu) başını ve bacaklarını
      // kabuğuna çeker, eller uzaklaşıp cikmaBekle ms öyle kalınca cikmaSure ms'de çıkar
      kaplumbaga: { yurur: true, tasir: true, tasiHiz: 0.55, hiz: 0.32, kacisHiz: 0.32, adim: [0.3, 1.2], dinlen: [1500, 4500], vurma: Infinity, boy: 1.0, tirmanmaz: true, saklanir: true, saklanMesafe: 1.6, cikmaBekle: 2200, cikmaSure: 900, cekilSure: 700 },
      ugur: { yurur: true, hiz: 0.8, kacisHiz: 2.4, adim: [0.4, 1.6], dinlen: [900, 3200], vurma: Infinity, boy: 0.46, tirmanMesafe: 3, elBoy: 0.3 },
    },
  },
  // lastik ördek: ara ara masaya düşer (ilk: oyunun başından, ara: gittikten sonra ms); masada omur ms kalır,
  // sonra yavaşça kaybolur. Üstüne basınca sıkılır ve öter (sikAra ms'de bir). boy: parça boyunun katı.
  // balon (js/cekirdek/balon.js): ilk/ara ms'de bir, iki kişi bağlıyken masaya iner (basH yüksekten). Yükseklik h:
  // düşüş hızı dusus/sn, vurulunca vurH ile yukarı; ancak h <= vurMax iken ele değer (çizildiği yerin yaricap
  // parça boyu içinde). Vuruşta balon elin hızının elKat'ı ve elden uzağa itme kadar kayar (en çok enCokHiz parça/sn).
  // Masaya değerse patlar: patR parça boyu içindeki tek, gevşek parçalar patMesafe parça boyu öteye kayar.
  // omur ms havada tutulursa uçup gider. boy: masadaki çapı (parça boyu), yükseldikçe buyume kadar büyür.
  balon: { acik: true, ilk: [150000, 270000], ara: [360000, 540000], omur: 45000, basH: 1.6, dusus: 0.26, tau: 0.55, vurH: 0.95, vurMax: 0.8, yaricap: 0.8, elKat: 0.3, itme: 1.3, tauX: 1.1, enCokHiz: 5, vurAra: 250, patR: 2.4, patMesafe: [1.4, 2.4], patSure: 650, gitSure: 1800, kontrol: 50, boy: 1.4, buyume: 0.35, kaldir: 1.1, basSure: 260 },
  // yapıştırıcı: her oyuncu bir yapbozda hak kez bir parçaya gizlice sürer; arkadaşı o parçayı tutunca eline
  // yapışır, bırakamaz. Sürenin kendisi tutarsa yapışmaz. Arkadaşı (sürmüş olan) parçayı ikinci el olarak tutunca
  // kurtulur; kimse kurtarmazsa enCok ms sonra kendiliğinden kurtulur.
  yapis: { acik: true, hak: 1, enCok: 25000 },
  // muz kabuğu: her oyuncu bir yapbozda hak kez masaya bir kabuk koyar. Arkadaşı elinde parçayla kabuğun
  // (yaricap parça boyu) üstünden en az hizEsik parça boyu/sn hızla geçerse el kayar: parça elinden kaçar,
  // elin gittiği yöne yol parça boyu kayar; kabuk gider. Boş el, iki elle ya da yapışık tutulan parça kaymaz.
  // boy: masadaki uzunluğu (parça boyu).
  muz: { acik: true, hak: 1, yaricap: 0.7, hizEsik: 0.45, bosHizEsik: 0.6, koyanPay: 1.1, koyanSure: 800, elItme: 1.6, yol: [1.6, 2.6], sure: 760, boy: 1.6 },
  // top: ilk/ara ms'de bir, iki kişi bağlıyken masanın boş bir yerine bir top gelir, omur ms kalır. Üstüne
  // (yaricap parça boyu) bırakılan tek parçayı arkadaşının eline doğru ateşler (elinin eldenUzak el boyu önüne,
  // sure ms'de uçar); iki atış arası en az atisAra ms. Boş el topun üstünde elBekle ms durursa top eli
  // fırlatır (elItme el boyu geri savrulur; aynı ele en az elAra ms'de bir). boy: uzunluğu (parça boyu).
  top: { acik: true, ilk: [240000, 420000], ara: [420000, 660000], omur: 90000, boy: 2.2, yaricap: 0.9, atisAra: 1500, sure: 1100, eldenUzak: 1.5, elBekle: 700, elAra: 3000, elItme: 2.2, gelSure: 600, gitSure: 700 },
  // hızlı tekrar (js/cekirdek/tekrar.js): host her ara ms'de değişeni kaydeder (en çok enCokKare kare, yaklaşık
  // enCokBayt; dolunca kareler birleşir). Bitince bekle ms sonra tekrar sure ms'de oynar (az kareli kısa oyunda
  // kare başına kareBasina ms, en az enAzSure); başta basBekle, sonda sonBekle ms durur.
  tekrar: { acik: true, ara: 1000, enCokKare: 600, enCokBayt: 200000, esik: 1, elEsik: 6, bekle: 4000, sure: 20000, enAzSure: 5000, kareBasina: 300, basBekle: 700, sonBekle: 1500, elYumusak: 90 },
  // kendiliğinden gelenler (hayvanlar, ördek, balon, top, sürprizler): masada aynı anda en çok biri olur; biri
  // gidince yenisi en az bosluk ms bekler; sırası gelen dolu masaya denk gelirse bekle ms sonra yeniden dener.
  kendiliginden: { bosluk: 90000, bekle: 45000 },
  // sürprizler (oyunda yazıyla söylenmez). kelebekler: el ele tutuşunca adet kelebek iki elin çevresinde uçar
  // (en az ara ms'de bir, masada başka bir şey yokken); eller ayrılınca ya da enCok ms sonra dağılma ms'de gider.
  surpriz: {
    kelebekler: { acik: true, adet: 3, ara: 120000, enCok: 45000, dagilma: 2400 },
    // bitisBalon: yapboz bitince (hızlı tekrar bittikten sonra) adet balon tahtadan yükselir (gecikme aralığı ms,
    // yukselme ms'de yukseklik'e çıkar), omur ms kalır; el değince (yaricap parça boyu) yumuşakça patlar.
    // yavrular: lastik ördek bir yapbozda kac kez sıkılınca (yapbozda bir kez) adet yavru (boy: ördeğe göre)
    // ördeğin arkasından çıkar, ara ms arayla, hiz parça/sn ile yol parça boyu yürüyüp masadan gider.
    yavrular: { acik: true, kac: 5, adet: 3, boy: 0.5, ara: 800, hiz: 0.75, yol: 6 },
    // topOrdek: hiç kullanılmayan top (yapbozda bir kez) giderken baktığı yöne uzak parça boyu ötesine bir lastik
    // ördek ateşler (sure ms uçar); ördek inerken öter ve masada her zamanki ördek olarak kalır.
    topOrdek: { acik: true, uzak: 3.5, sure: 1100 },
    // kaplumbagaMuz: yürüyen kaplumbağanın yolu bir muz kabuğundan geçerse kabuğuna çekilip yol parça boyu
    // döne döne kayar (sure ms), bekle ms kabuğunda durur, sonra çıkar. Sırtındaki parça onunla gider.
    kaplumbagaMuz: { acik: true, yol: 3, sure: 1600, bekle: 1400 },
    // ugurIpucu: uğur böceği elden inince uzak parça boyu içindeki bir parçaya, bekle ms sonra onun masadaki
    // gerçek komşusuna yürür (yapbozda en çok enCok kez)
    ugurIpucu: { acik: true, uzak: 5, bekle: 2400, enCok: 2 },
    bitisBalon: { acik: true, adet: 5, aralik: 750, yukselme: [2600, 3800], yukseklik: 1.0, omur: 20000, salinim: 18, kayma: [10, 26], yaricap: 0.8, tekrarsizBekle: 3200 },
  },
  ordek: { acik: true, ilk: [90000, 180000], ara: [240000, 420000], omur: [90000, 150000], boy: 0.95, dusSure: 700, sikSure: 380, sikAra: 300, gitSure: 700 },
  saka: {
    // Tuşlu şakalar (kapma, vurma, fiske, gıdıklama, beşlik, ters çevirme) şimdilik kapalı:
    // Şakalar menü ayarı değil, oyunun içinden doğan mekanikler olacak (sonraki aşamalar).
    // Kod duruyor; true yapılırsa eski tuşlar geri gelir.
    tuslarAcik: false,
    // Oda ayarı: 'kapali' | 'az' | 'cok'
    varsayilan: 'az',
    // Bekleme süreleri 'az' için. 'cok' bunların carpani ile çarpılır.
    cokCarpani: 0.4,
    kapma: { bekleme: 9000, sure: 1200, koruma: 4000 },
    vurma: { bekleme: 7000, hazirlik: 380, yaricap: 0.7, koruma: 5000, kaymaUzunluk: 0.9, kaymaSure: 450 },
    cevirme: { bekleme: 12000 },
    fiske: { bekleme: 6000, uzunluk: 0.7, sure: 380 },
    gidiklama: { bekleme: 5000, sure: 700 },
    beslik: { bekleme: 3000, mesafe: 1.4 },
  },
};

export function iceSunuculari() {
  return [...AYARLAR.ag.iceSunuculari, ...AYARLAR.ag.turnSunuculari];
}
