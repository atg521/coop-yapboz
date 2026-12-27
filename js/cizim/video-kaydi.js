// Hareketli yapboz, normal oyun: oda kuranın seçtiği videonun ilk en çok 10 saniyesi küçük ve sessiz bir
// videoya yeniden kaydedilir (tarayıcının kendi MediaRecorder'ı). Böylece arkadaşa giden dosya küçük olur
// (yaklaşık 2-3 MB), ses hiç gitmez, süre ve boyut sınırlı olur. Kayıt gerçek zamanlı sürer (10 saniyelik
// video yaklaşık 10 saniyede hazır). MediaRecorder yoksa dosya kendisi (sınırın altındaysa) gider.
// Biçim: önce MP4 (H.264): iPhone, Android ve bilgisayarın hepsi açar. Yoksa WebM (eski iPhone'lar açmayabilir).

import { AYARLAR } from '../ayarlar.js';

function kayitBicimi() {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const b of ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm;codecs=vp9', 'video/webm']) {
    if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(b)) return b;
  }
  return null;
}

function videoElemani(dosya) {
  const v = document.createElement('video');
  v.muted = true;
  v.defaultMuted = true;
  v.playsInline = true;
  v.setAttribute('playsinline', '');
  v.setAttribute('muted', '');
  v.preload = 'auto';
  const adres = URL.createObjectURL(dosya);
  v.src = adres;
  return { v, adres };
}

// iPhone'da video oynatılmadan veri yüklenmez ("loadeddata" gelmez): sessiz video hemen oynatılmaya başlanır
export function ilkKareyiBekle(v, sure) {
  return new Promise((ok, red) => {
    let bitti = false;
    const son = (f) => {
      if (bitti) return;
      bitti = true;
      clearTimeout(z);
      f();
    };
    const z = setTimeout(() => son(() => red(new Error('zaman'))), sure);
    for (const ad of ['loadeddata', 'canplay', 'playing']) v.addEventListener(ad, () => v.readyState >= 2 && son(ok));
    v.addEventListener('error', () => son(() => red(new Error('okunamadı'))), { once: true });
    if (v.readyState >= 2) return son(ok);
    const s = v.play();
    if (s && s.catch) s.catch(() => {});
  });
}

// dosya: File/Blob. tuvalOlustur(w, h). ilerleme(saniye, toplam). Döner: { baytlar, mime, gen, yuk }
export async function videoHazirla(dosya, { tuvalOlustur, ilerleme = () => {} }) {
  const K = AYARLAR.video.kayit;
  const { v, adres } = videoElemani(dosya);
  try {
    await ilkKareyiBekle(v, AYARLAR.video.acilmaSuresi);
    v.pause();
    if (!v.videoWidth || !v.videoHeight) throw new Error('boş');
    const sure = Math.min(AYARLAR.video.enUzun, Number.isFinite(v.duration) && v.duration > 0 ? v.duration : AYARLAR.video.enUzun);
    const bicim = kayitBicimi();
    const tuval0 = tuvalOlustur(2, 2);
    if (!bicim || !tuval0.captureStream) {
      if (dosya.size > K.enBuyukDosya) throw new Error('büyük');
      return { baytlar: new Uint8Array(await dosya.arrayBuffer()), mime: dosya.type || 'video/mp4', gen: v.videoWidth, yuk: v.videoHeight };
    }
    const k = Math.min(1, K.enBuyuk / Math.max(v.videoWidth, v.videoHeight));
    // çift sayı (bazı kodlayıcılar tek boyutu sevmez)
    const gen = Math.max(2, Math.round((v.videoWidth * k) / 2) * 2);
    const yuk = Math.max(2, Math.round((v.videoHeight * k) / 2) * 2);
    const tuval = tuvalOlustur(gen, yuk);
    const c = tuval.getContext('2d');
    c.drawImage(v, 0, 0, gen, yuk);
    const akis = tuval.captureStream(K.kare);
    const kayit = new MediaRecorder(akis, { mimeType: bicim, videoBitsPerSecond: K.bit });
    const parcalar = [];
    kayit.ondataavailable = (e) => e.data && e.data.size && parcalar.push(e.data);
    const bitti = new Promise((ok) => (kayit.onstop = ok));
    v.currentTime = 0;
    kayit.start(500);
    await v.play();
    await new Promise((ok) => {
      let son = -1;
      const ciz = () => {
        if (v.currentTime !== son) {
          c.drawImage(v, 0, 0, gen, yuk);
          son = v.currentTime;
          ilerleme(Math.min(sure, v.currentTime), sure);
        }
        if (v.ended || v.currentTime >= sure - 0.02) return ok();
        if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(ciz);
        else requestAnimationFrame(ciz);
      };
      ciz();
      // video takılırsa en çok süre + 5 sn bekle
      setTimeout(ok, (sure + 5) * 1000);
    });
    v.pause();
    kayit.stop();
    await bitti;
    for (const t of akis.getTracks()) t.stop();
    const blob = new Blob(parcalar, { type: (kayit.mimeType || bicim).split(';')[0] });
    if (!blob.size) throw new Error('kayıt boş');
    if (blob.size > K.enBuyukDosya) throw new Error('büyük');
    return { baytlar: new Uint8Array(await blob.arrayBuffer()), mime: blob.type, gen, yuk };
  } finally {
    v.pause();
    v.removeAttribute('src');
    v.load();
    URL.revokeObjectURL(adres);
  }
}
