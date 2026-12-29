// Oyunun ses kayıtları. Hepsi gerçek kayıt (kodla üretilmiş ses yok), CC0; her dosyanın kaynağı KAYNAKLAR.md'de.
// Seçim ölçüme göre: yavaş başlayan, az tiz, kısa, yankısız kumaş ve kâğıt kayıtları; tahta, şaplak, tık,
// metal ve oda yankılı olanlar elendi. Dosyalar aynı ses düzeyine getirildi (120 Hz altı kesildi, sessizlik
// hariç -24 dBFS RMS, tepe en çok -4 dBFS); duzey hepsini birlikte kısar.
// tür -> seçenekler. Her seçenekte birkaç kayıt olabilir: her çalışta biri rastgele seçilir (art arda aynısı
// gelmez), hep aynı duyulmasın. Hangi seçeneğin çalacağı deneme modunda seçilir; listenin ilki varsayılandır (normal oyunda da o çalar).
const D = 0.5;
// eski (Kenney) kayıtların düzeyi: -22 dBFS'e eşitlenmişlerdi
const K = 0.45;
// "Sessiz": kayıt yok, hiçbir şey çalmaz. Deneme modunda seçilirse o tür susar.
const SESSIZ = { ad: 'Sessiz', duzey: 0, dosyalar: [] };
const n = (ad, ...i) => i.map((x) => `${ad}-${x}.mp3`);
export default {
  // parça masada kayınca (fırlatma, çarpmada düşen parça). İlki oyunda çalar: proje sahibinin seçimiyle Sessiz.
  kayma: [
    SESSIZ,
    { ad: 'Kumaş kayışı', duzey: D, dosyalar: ['burnes-kumas-uzun-1.mp3', ...n('burnes-kumas', 1, 4)] },
    { ad: 'Battaniye', duzey: D, dosyalar: n('owlstorm-battaniye', 2, 4) },
    { ad: 'Yün', duzey: D, dosyalar: ['iochi-yun-uzun-1.mp3', 'iochi-yun-3.mp3'] },
    { ad: 'Sayfa', duzey: D, dosyalar: n('burnes-sayfa', 1, 2, 3) },
    { ad: 'Hafif savrulma', duzey: D, dosyalar: n('burnes-savrulma', 1, 2, 3) },
  ],
  // parça yerine oturunca ya da birleşince (bırakınca da, daha kısık; fırlatılan parça oturunca da). İlki oyunda
  // çalar: proje sahibinin seçimiyle Kitap koyma.
  oturma: [
    { ad: 'Kitap koyma', duzey: K, dosyalar: [1, 2, 3].map((i) => `kenney-bookPlace${i}.mp3`) },
    { ad: 'Kumaş dokunuşu', duzey: D, dosyalar: ['burnes-kumas-2.mp3', 'owlstorm-battaniye-dokunus-2.mp3'] },
    { ad: 'Ahşap', duzey: K, dosyalar: [0, 1, 2, 3, 4].map((i) => `kenney-impactWood_light_00${i}.mp3`) },
    { ad: 'Damla', duzey: K, dosyalar: [2, 3, 4].map((i) => `kenney-drop_00${i}.mp3`) },
    { ad: 'Battaniye dokunuşu', duzey: D, dosyalar: ['owlstorm-battaniye-dokunus-1.mp3', 'owlstorm-battaniye-3.mp3'] },
    { ad: 'Sayfa', duzey: D, dosyalar: n('burnes-sayfa-dokunus', 1, 2) },
    { ad: 'Yumuşak tık', duzey: D, dosyalar: ['burnes-tik-1.mp3'] },
    SESSIZ,
  ],
  // el ele çarpınca. Darbe değil, yavaş başlayan dokunuş ve sürtünme. İlki oyunda çalar: proje sahibinin seçimiyle
  // Hafif hışırtı.
  carpma: [
    { ad: 'Hafif hışırtı', duzey: D, dosyalar: n('burnes-hisirti', 1, 2, 3) },
    { ad: 'Yün', duzey: D, dosyalar: n('iochi-yun', 2, 3) },
    { ad: 'Kalın kumaş', duzey: D, dosyalar: n('burnes-kumas', 1, 2, 3, 4) },
    { ad: 'Battaniye', duzey: D, dosyalar: n('owlstorm-battaniye', 1, 3) },
    SESSIZ,
  ],
  // lastik ördeğe basınca (düşünce daha kısık). bart'ın "Squeak toy sounds" kayıtları (gerçek oyuncak, OpenGameArt,
  // CC0); 5,5 kHz üstü yumuşatıldı. İlki oyunda çalar: en yavaş başlayan, en az tiz olan.
  vak: [
    { ad: 'Yumuşak', duzey: 0.35, dosyalar: ['bart-ordek-3.mp3'] },
    { ad: 'Kısa', duzey: 0.32, dosyalar: n('bart-ordek', 2, 5) },
    { ad: 'Karışık', duzey: 0.32, dosyalar: n('bart-ordek', 1, 2, 3, 5) },
    SESSIZ,
  ],
  // balona el vurunca: yumuşak bir vuruş, kısık
  balonVur: [
    { ad: 'Yumuşak vuruş', duzey: K * 0.8, dosyalar: [0, 1, 2, 3, 4].map((i) => `kenney-impactSoft_medium_00${i}.mp3`) },
    SESSIZ,
  ],
  // balon masaya değip patlayınca: ağızla yapılmış yumuşak "pop" kayıtları (sert patlama kaydı değil)
  balonPat: [
    { ad: 'Yumuşak patlama', duzey: D * 0.8, dosyalar: n('wubitog-pop', 1, 2, 3) },
    { ad: 'Tek patlama', duzey: D * 0.8, dosyalar: ['wubitog-pop-1.mp3'] },
    SESSIZ,
  ],
  // top ateşlenince: yumuşak, boğuk bir gümleme (sert patlama kaydı değil)
  topAtis: [
    { ad: 'Boğuk gümleme', duzey: K, dosyalar: [0, 1, 2, 3, 4].map((i) => `kenney-impactSoft_heavy_00${i}.mp3`) },
    SESSIZ,
  ],
  // beşlik (şu an kapalı)
  alkis: [{ ad: 'Deri', duzey: K, dosyalar: ['kenney-handleSmallLeather.mp3', 'kenney-dropLeather.mp3'] }],
  // boş el öbür ele yavaşça değince (dürtme), kayan parça elde durunca (fırlatmayı durdurma). İlki oyunda çalar:
  // proje sahibinin seçimiyle Hafif hışırtı (çarpmadakinin aynısı, daha kısık).
  dokunma: [
    { ad: 'Hafif hışırtı', duzey: D * 0.8, dosyalar: n('burnes-hisirti', 1, 3) },
    { ad: 'Kumaş dokunuşu', duzey: D * 0.8, dosyalar: ['burnes-kumas-2.mp3', 'owlstorm-battaniye-dokunus-2.mp3'] },
    SESSIZ,
  ],
};
