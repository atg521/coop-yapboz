// Hareketli yapboz: parçaların ön yüzü her yeni video karesinde yenilenir. Hepsi tek bir tuvalde (atlas)
// tutulur: her parçanın atlasta kendi yeri var. Her karede: her parçanın yerine videonun ona düşen
// dikdörtgeni, sonra bir kerede bütün parçaların siluetiyle kırpma, sonra bir kerede kenar kabartmaları.
// Yol kırpması (clip) yok; değişen tek tuval atlas (küçük tuvalleri tek tek değiştirmek, ekran kartı olmayan
// ortamda her tuval için ayrı bir bedel ödüyordu). Sahne parçayı r.atlas'tan çizer (sahne.js).

const ARA = 2; // atlasta iki parça yeri arası boşluk (piksel)

export class VideoParcalar {
  constructor({ kesim, resimler, yollar }) {
    this.resimler = resimler;
    this.kesim = kesim;
    const tuvalYap = resimler[0].tuvalYap;
    // sahte parçalar videoyu oynatmaz (başka resimden; durgun kalır)
    this.idx = resimler.map((r, i) => i).filter((i) => !(kesim.parcalar[i] && kesim.parcalar[i].sahte));
    const secili = this.idx.map((i) => resimler[i]);
    // raf yerleşimi: parçalar boylarına göre sıralanıp satır satır dizilir
    const sira = [...this.idx].sort((a, b) => resimler[b].on.height - resimler[a].on.height);
    const alan = secili.reduce((t, r) => t + (r.on.width + ARA) * (r.on.height + ARA), 0);
    const gen = Math.max(...secili.map((r) => r.on.width)) + ARA;
    const genislik = Math.max(gen, Math.ceil(Math.sqrt(alan) * 1.1));
    let x = 0;
    let y = 0;
    let raf = 0;
    const yer = new Array(resimler.length);
    for (const i of sira) {
      const r = resimler[i];
      if (x + r.on.width > genislik) {
        x = 0;
        y += raf + ARA;
        raf = 0;
      }
      yer[i] = { x, y };
      x += r.on.width + ARA;
      raf = Math.max(raf, r.on.height);
    }
    const yukseklik = y + raf;
    this.atlas = tuvalYap(genislik, yukseklik);
    this.maske = tuvalYap(genislik, yukseklik);
    this.ust = tuvalYap(genislik, yukseklik);
    const m = this.maske.getContext('2d');
    const u = this.ust.getContext('2d');
    kesim.parcalar.forEach((p, i) => {
      if (p.sahte) return;
      const r = resimler[i];
      const k = r.olcek;
      const { x, y } = yer[i];
      m.drawImage(r.golge, x, y);
      const yol = yollar[p.id];
      u.save();
      u.beginPath();
      u.rect(x, y, r.on.width, r.on.height);
      u.clip();
      u.translate(x + 2, y + 2);
      u.scale(k, k);
      u.translate(-p.kutu.x, -p.kutu.y);
      u.save();
      u.clip(yol);
      const ince = 1 / k;
      u.lineWidth = 3.2 * ince;
      u.strokeStyle = 'rgba(255,255,255,0.38)';
      u.translate(1.3 * ince, 1.3 * ince);
      u.stroke(yol);
      u.translate(-2.6 * ince, -2.6 * ince);
      u.strokeStyle = 'rgba(0,0,0,0.32)';
      u.stroke(yol);
      u.restore();
      u.lineWidth = 1.1 / k;
      u.strokeStyle = 'rgba(40,28,20,0.45)';
      u.stroke(yol);
      u.restore();
      r.atlas = { c: this.atlas, x, y, w: r.on.width, h: r.on.height };
    });
    this.yer = yer;
    this.sure = 0; // son güncellemenin süresi (ms)
  }

  // kare: videonun o anki karesi (kesim.gen × kesim.yuk dünyasına gerilir)
  guncelle(kare) {
    const t0 = performance.now();
    const sx = kare.width / this.kesim.gen;
    const sy = kare.height / this.kesim.yuk;
    const c = this.atlas.getContext('2d');
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, this.atlas.width, this.atlas.height);
    for (const i of this.idx) {
      const r = this.resimler[i];
      const k = r.olcek;
      const w = r.on.width;
      const h = r.on.height;
      const { x, y } = this.yer[i];
      // parça tuvalinin (0,0) noktası dünyada (kx - 2/k, ky - 2/k)
      const wx = r.kx - 2 / k;
      const wy = r.ky - 2 / k;
      c.drawImage(kare, wx * sx, wy * sy, (w / k) * sx, (h / k) * sy, x, y, w, h);
      r.surum = (r.surum || 0) + 1;
    }
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(this.maske, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.drawImage(this.ust, 0, 0);
    this.sure = performance.now() - t0;
  }
}
