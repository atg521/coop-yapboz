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
    parcaSayilari: [12, 24, 60, 100],
    varsayilanParca: 24,
    enBuyukKenar: 2048, // görsel bundan büyükse küçültülür
    birlesmeEsigi: 0.22, // parça kısa kenarına oranla
    oturmaEsigi: 0.22,
    masaPayi: 0.55, // tahta çevresindeki masa boşluğu, uzun kenara oranla
  },
  el: {
    boy: 1.0, // parça kısa kenarına oranla el boyu (çizimde)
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
  },
  saka: {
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
