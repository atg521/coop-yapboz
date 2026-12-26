// Hareketli yapboz: yapbozun resmi bir video. Video sessiz oynar, en çok AYARLAR.video.enUzun saniye,
// sonra başa sarar. Her yeni video karesi bir tuvale (kare) çizilir; parçalar ve bitiş resmi bu tuvalden
// beslenir (fotoğraflı oyunda görselin durduğu yerde bu tuval durur).

import { AYARLAR } from '../ayarlar.js';

export class VideoKaynak {
  // kaynak: adres (örnek video) ya da Blob/File (kendi videon). tuvalOlustur(w, h)
  static async ac(kaynak, tuvalOlustur) {
    const v = document.createElement('video');
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('muted', '');
    v.loop = true;
    v.preload = 'auto';
    v.crossOrigin = 'anonymous';
    const adres = typeof kaynak === 'string' ? kaynak : URL.createObjectURL(kaynak);
    v.src = adres;
    await new Promise((ok, red) => {
      const zaman = setTimeout(() => red(new Error('video açılmadı')), AYARLAR.video.acilmaSuresi);
      v.addEventListener('loadeddata', () => (clearTimeout(zaman), ok()), { once: true });
      v.addEventListener('error', () => (clearTimeout(zaman), red(new Error('video okunamadı'))), { once: true });
    });
    if (!v.videoWidth || !v.videoHeight) throw new Error('video boş');
    const k = Math.min(1, AYARLAR.video.enBuyuk / Math.max(v.videoWidth, v.videoHeight));
    const gen = Math.round(v.videoWidth * k);
    const yuk = Math.round(v.videoHeight * k);
    const vk = new VideoKaynak(v, tuvalOlustur(gen, yuk), adres !== kaynak ? adres : null);
    vk.ciz();
    try {
      await v.play();
    } catch (e) {
      // kendiliğinden oynatma engellendiyse ilk dokunuşta oynar
      const bir = () => {
        v.play().catch(() => {});
        window.removeEventListener('pointerdown', bir);
      };
      window.addEventListener('pointerdown', bir);
    }
    return vk;
  }

  constructor(video, kare, nesneAdresi) {
    this.video = video;
    this.kare = kare;
    this.nesneAdresi = nesneAdresi;
    this.yeni = true;
    this.sonZaman = -1;
    this.kareSayisi = 0;
    // yeni kare geldiğini tarayıcı söylerse onu kullan (yoksa oynatma zamanına bakılır)
    if (video.requestVideoFrameCallback) {
      const dinle = () => {
        this.yeni = true;
        if (!this.kapandi) video.requestVideoFrameCallback(dinle);
      };
      video.requestVideoFrameCallback(dinle);
    }
  }

  // yeni bir video karesi varsa tuvale çizer; çizdiyse true
  guncelle() {
    const v = this.video;
    if (v.currentTime >= AYARLAR.video.enUzun) v.currentTime = 0;
    const yeniZaman = v.currentTime !== this.sonZaman;
    if (!this.yeni && !yeniZaman) return false;
    if (v.readyState < 2) return false;
    this.ciz();
    return true;
  }

  ciz() {
    const v = this.video;
    this.kare.getContext('2d').drawImage(v, 0, 0, this.kare.width, this.kare.height);
    this.sonZaman = v.currentTime;
    this.yeni = false;
    this.kareSayisi++;
  }

  kapat() {
    this.kapandi = true;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    if (this.nesneAdresi) URL.revokeObjectURL(this.nesneAdresi);
  }
}
