// Sesler: kaydedilmiş ses dosyaları (assets/ses/sesler.js listesi). Kodla üretilen ses yok.
// Tarayıcılar ilk tıklamadan önce ses çalmaya izin vermez: ses bağlamı ilk tıklamada ya da tuşta açılır,
// öncesinde istenen sesler çalınmaz. Ses kapatılabilir; seçim bu tarayıcıda saklanır. Her türün birkaç
// seçeneği var (deneme modunda seçilir); her seçenekte birkaç kayıt olabilir, her çalışta biri rastgele
// gelir (art arda aynısı değil). Hız ve ses düzeyi de biraz değişir, hep aynı duyulmasın.

// SURUM: ses listesi ya da kayıtlar değişince artar; tarayıcı önbellekteki eski listeyi ve eski kayıtları
// kullanmasın diye adreslerin sonuna eklenir
export const SURUM = 7;
import LISTE from '../../assets/ses/sesler.js?s=7';

const ANAHTAR = 'cy:ses';
// ses listesi değişince eski seçimler başka seslere denk gelmesin diye anahtar yenilendi
const SECIM = 'cy:ses-secim-6';

function depoOku(k) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function depoYaz(k, v) {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* depo kapalı */
  }
}

export class Ses {
  constructor(liste = LISTE) {
    this.liste = liste;
    this.ctx = null;
    this.acik = depoOku(ANAHTAR) !== 'kapali';
    this.secim = {};
    try {
      this.secim = JSON.parse(depoOku(SECIM) || '{}') || {};
    } catch {
      this.secim = {};
    }
    this.tamponlar = new Map(); // dosya -> AudioBuffer
    this.sonDosya = {}; // tür -> son çalan dosya (art arda aynısı gelmesin)
    this.calinan = []; // testler için: istenen seslerin adı
    this.dinleyiciKuruldu = false;
  }

  // hiç kayıt yoksa ses yok
  varMi(tur) {
    return tur ? (this.liste[tur] || []).length > 0 : Object.values(this.liste).some((l) => l.length > 0);
  }

  kilidiAcmayiBekle() {
    if (this.dinleyiciKuruldu || typeof window === 'undefined') return;
    this.dinleyiciKuruldu = true;
    const ac = () => this.baglamAc();
    for (const t of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(t, ac, { capture: true, passive: true });
  }

  baglamAc() {
    if (!this.varMi()) return;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return;
    try {
      if (!this.ctx) {
        this.ctx = new AC();
        this.yukle();
      }
      if (this.ctx.state === 'suspended' && this.ctx.resume) this.ctx.resume().catch(() => {});
    } catch {
      this.ctx = null;
    }
  }

  // dosyaları bir kez indirip çöz
  yukle() {
    for (const secenekler of Object.values(this.liste))
      for (const k of secenekler)
        for (const d of k.dosyalar) {
          if (this.tamponlar.has(d)) continue;
          this.tamponlar.set(d, null);
          fetch(`assets/ses/${d}?s=${SURUM}`)
            .then((r) => r.arrayBuffer())
            .then((b) => this.ctx.decodeAudioData(b))
            .then((t) => this.tamponlar.set(d, t))
            .catch(() => {});
        }
  }

  ayarla(acik) {
    this.acik = acik;
    depoYaz(ANAHTAR, acik ? 'acik' : 'kapali');
  }

  // tür için seçilen seçenek (sıra numarası)
  sec(tur, i) {
    this.secim[tur] = i;
    depoYaz(SECIM, JSON.stringify(this.secim));
  }

  hazir() {
    return this.acik && this.ctx && this.ctx.state === 'running';
  }

  // bir kaydı çal: guc 0..1; gecikme ms; sure ms verilirse o kadar sonra yavaşça kısılır
  cal(tur, guc = 0.7, gecikme = 0, sure = null, i = null) {
    this.calinan.push(tur);
    if (!this.hazir() || !this.varMi(tur)) return;
    try {
      this.calGercek(tur, guc, gecikme, sure, i);
    } catch {
      /* ses çalınamadı: oyun sürsün */
    }
  }

  calGercek(tur, guc, gecikme, sure, i) {
    const l = this.liste[tur];
    const k = l[Math.min(l.length - 1, Math.max(0, i ?? this.secim[tur] ?? 0))];
    if (!k.dosyalar.length) return; // Sessiz
    const dosya = this.dosyaSec(tur, k);
    const t = this.tamponlar.get(dosya);
    if (!t) return;
    const c = this.ctx;
    const bas = c.currentTime + Math.max(0, gecikme) / 1000;
    const kaynak = c.createBufferSource();
    kaynak.buffer = t;
    kaynak.playbackRate.value = 0.93 + Math.random() * 0.14;
    const g = c.createGain();
    const duzey = (k.duzey ?? 1) * (0.55 + 0.45 * guc) * (0.85 + Math.random() * 0.15);
    g.gain.setValueAtTime(duzey, bas);
    kaynak.connect(g).connect(c.destination);
    kaynak.start(bas);
    // sure verildiyse o kadar sonra kısılıp durur (start'tan önce stop çağrılamaz)
    if (sure && sure / 1000 < t.duration) {
      const son = bas + sure / 1000;
      g.gain.setValueAtTime(duzey, Math.max(bas, son - 0.15));
      g.gain.exponentialRampToValueAtTime(0.0005, son);
      kaynak.stop(son + 0.02);
    }
  }

  // seçenekten bir kayıt: rastgele, son çalandan başka
  dosyaSec(tur, k, rnd = Math.random) {
    const d = k.dosyalar;
    if (!d.length) return null;
    if (d.length === 1) return (this.sonDosya[tur] = d[0]);
    const aday = d.filter((x) => x !== this.sonDosya[tur]);
    return (this.sonDosya[tur] = aday[Math.floor(rnd() * aday.length)]);
  }

  // Çarpma: el ele çarpınca
  carpma(guc = 0.7) {
    this.cal('carpma', guc);
  }

  // Kayma: düşen parça masada kayarken (sure ms, gecikme ms)
  kayma(sure, guc = 0.5, gecikme = 0) {
    this.cal('kayma', guc, gecikme, sure);
  }
}

export const ses = new Ses();
