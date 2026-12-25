// Oyunun ses kayıtları. Hepsi gerçek kayıt, CC0; her dosyanın kaynağı KAYNAKLAR.md'de.
// tür -> seçenekler. Her seçenekte birkaç kayıt olabilir: her çalışta biri rastgele seçilir (art arda aynısı
// gelmez), hep aynı duyulmasın. Hangi seçeneğin çalacağı deneme modunda seçilir. duzey: kaydın ses düzeyi.
export default {
  // parça masada kayınca (fırlatma, çarpmada düşen parça)
  kayma: [
    { ad: 'Kart kayması', duzey: 0.9, dosyalar: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `kenney-card-slide-${i}.mp3`) },
    { ad: 'Kart itme', duzey: 0.8, dosyalar: [1, 2, 3, 4].map((i) => `kenney-card-shove-${i}.mp3`) },
    { ad: 'Kâğıt', duzey: 0.8, dosyalar: ['luckius-paper-1.mp3', 'luckius-paper-3.mp3', 'rubberduck-paper-01.mp3', 'rubberduck-paper-02.mp3'] },
  ],
  // parça yerine oturunca ya da birleşince (bırakınca da, daha kısık)
  oturma: [
    { ad: 'Kart koyma', duzey: 0.9, dosyalar: [1, 2, 3, 4].map((i) => `kenney-card-place-${i}.mp3`) },
    { ad: 'Kart teması', duzey: 1, dosyalar: ['bmaczero-contact1.mp3', 'bmaczero-contact2.mp3'] },
    { ad: 'Hafif vuruş', duzey: 0.8, dosyalar: [0, 1, 2].map((i) => `kenney-impactSoft_medium_00${i}.mp3`) },
  ],
  // el ele çarpınca
  saplak: [
    { ad: 'Şaplak', duzey: 0.85, dosyalar: ['owlishmedia-slap2.mp3'] },
    { ad: 'Yumuşak vuruş', duzey: 0.9, dosyalar: [0, 1, 2].map((i) => `kenney-impactSoft_heavy_00${i}.mp3`) },
    { ad: 'Yumruk', duzey: 0.55, dosyalar: [1, 2, 3, 4, 5].map((i) => `qubodup-punch0${i}.mp3`) },
  ],
  // beşlik
  alkis: [
    { ad: 'El çırpma', duzey: 0.8, dosyalar: ['tokyogeisha-hand-clap-01.mp3', 'tokyogeisha-hand-clap-02.mp3'] },
    { ad: 'Yankılı el çırpma', duzey: 0.8, dosyalar: ['tokyogeisha-hand-clap-03.mp3'] },
  ],
  // boş el öbür ele yavaşça değince (dürtme), kayan parça elde durunca
  dokunma: [
    { ad: 'Hafif vuruş', duzey: 0.55, dosyalar: [0, 1, 2].map((i) => `kenney-impactSoft_medium_00${i}.mp3`) },
    { ad: 'Kart teması', duzey: 0.8, dosyalar: ['bmaczero-contact1.mp3', 'bmaczero-contact2.mp3'] },
  ],
};
