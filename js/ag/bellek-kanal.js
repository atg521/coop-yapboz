// Aynı sayfada iki oda arasında kanal (tek kişilik deneme için): ağ yok, mesajlar JSON olarak kopyalanıp
// kısa bir gecikmeyle sırayla iletilir. Gerçek kanalla aynı arayüz: gonder, kapat, onMesaj, onKapan.

export function bellekKanalCifti(gecikme = 25) {
  const a = { acik: true, onMesaj: null, onKapan: null };
  const b = { acik: true, onMesaj: null, onKapan: null };
  const kur = (ben, karsi) => {
    let son = 0;
    ben.gonder = (m) => {
      if (!ben.acik) return;
      const json = JSON.stringify(m);
      // sıra korunur: bir mesaj öncekinden önce varmaz
      const simdi = performance.now();
      const varis = Math.max(son, simdi + gecikme);
      son = varis;
      setTimeout(() => {
        if (karsi.acik && karsi.onMesaj) karsi.onMesaj(JSON.parse(json));
      }, varis - simdi);
    };
    ben.kapat = () => {
      if (!ben.acik) return;
      ben.acik = false;
      karsi.acik = false;
      setTimeout(() => {
        if (ben.onKapan) ben.onKapan();
        if (karsi.onKapan) karsi.onKapan();
      }, 0);
    };
  };
  kur(a, b);
  kur(b, a);
  return [a, b];
}
