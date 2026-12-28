// Oyunun ses kayıtları. Hepsi gerçek kayıt, CC0; her dosyanın kaynağı KAYNAKLAR.md'de.
// Hepsi yumuşak ve kısa: kitap, kumaş, deri, ahşap. Tiz ve sert olanlar (şaplak, yumruk, el çırpma, kâğıt
// hışırtısı) çıkarıldı. Dosyalar aynı ses düzeyine getirildi (200 Hz üstü, sessizlik hariç: -22 dBFS RMS);
// duzey hepsini birlikte kısar.
// tür -> seçenekler. Her seçenekte birkaç kayıt olabilir: her çalışta biri rastgele seçilir (art arda aynısı
// gelmez), hep aynı duyulmasın. Hangi seçeneğin çalacağı deneme modunda seçilir.
const D = 0.45;
// "Sessiz": kayıt yok, hiçbir şey çalmaz. Listenin başındaysa o tür seçilene kadar sessizdir.
const SESSIZ = { ad: 'Sessiz', duzey: 0, dosyalar: [] };
export default {
  // parça masada kayınca (fırlatma, çarpmada düşen parça). Proje sahibi beğenmedi: kendisi seçene kadar sessiz.
  kayma: [
    SESSIZ,
    { ad: 'Kumaş', duzey: D, dosyalar: [1, 2, 3, 4].map((i) => `kenney-cloth${i}.mp3`) },
    { ad: 'Kart', duzey: D, dosyalar: [1, 2, 3].map((i) => `kenney-card-slide-${i}.mp3`) },
  ],
  // parça yerine oturunca ya da birleşince (bırakınca da, daha kısık)
  oturma: [
    { ad: 'Kitap koyma', duzey: D, dosyalar: [1, 2, 3].map((i) => `kenney-bookPlace${i}.mp3`) },
    { ad: 'Ahşap', duzey: D, dosyalar: [0, 1, 2, 3, 4].map((i) => `kenney-impactWood_light_00${i}.mp3`) },
    { ad: 'Damla', duzey: D, dosyalar: [2, 3, 4].map((i) => `kenney-drop_00${i}.mp3`) },
  ],
  // el ele çarpınca. Proje sahibi beğenmedi: kendisi seçene kadar sessiz.
  carpma: [
    SESSIZ,
    { ad: 'Deri', duzey: D, dosyalar: ['kenney-handleSmallLeather.mp3', 'kenney-dropLeather.mp3', 'kenney-cloth2.mp3'] },
    { ad: 'Kitap kapanma', duzey: D, dosyalar: ['kenney-bookClose.mp3'] },
    { ad: 'Tok vuruş', duzey: D, dosyalar: [0, 1, 2, 3, 4].map((i) => `kenney-impactSoft_medium_00${i}.mp3`) },
  ],
  // beşlik (şu an kapalı)
  alkis: [{ ad: 'Deri', duzey: D, dosyalar: ['kenney-handleSmallLeather.mp3', 'kenney-dropLeather.mp3'] }],
  // boş el öbür ele yavaşça değince (dürtme), kayan parça elde durunca (fırlatmayı durdurma). Seçilene kadar sessiz.
  dokunma: [
    SESSIZ,
    { ad: 'Kumaş', duzey: D * 0.7, dosyalar: ['kenney-cloth2.mp3', 'kenney-handleSmallLeather.mp3'] },
    { ad: 'Tok vuruş', duzey: D * 0.7, dosyalar: [0, 1, 2].map((i) => `kenney-impactSoft_medium_00${i}.mp3`) },
  ],
};
