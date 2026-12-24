// Sesler: kaydedilmiş ses dosyaları (assets/ses/sesler.js listesi). Kodla üretilen ses yok.
// Tarayıcılar ilk tıklamadan önce ses çalmaya izin vermez: ses bağlamı ilk tıklamada ya da tuşta açılır,
// öncesinde istenen sesler çalınmaz. Ses kapatılabilir; seçim bu tarayıcıda saklanır. Her çalışta hız
// ve ses düzeyi biraz değişir, hep aynı duyulmasın. Bir türün birden çok kaydı varsa hangisinin
// çalacağı seçilebilir (deneme modunda).

import LISTE from '../../assets/ses/sesler.js';

const ANAHTAR = 'cy:ses';
const SECIM = 'cy:ses-secim';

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
    for (const dosyalar of Object.values(this.liste))
      for (const d of dosyalar) {
        if (this.tamponlar.has(d.dosya)) continue;
        this.tamponlar.set(d.dosya, null);
        fetch(`assets/ses/${d.dosya}`)
          .then((r) => r.arrayBuffer())
          .then((b) => this.ctx.decodeAudioData(b))
          .then((t) => this.tamponlar.set(d.dosya, t))
          .catch(() => {});
      }
  }

  ayarla(acik) {
    this.acik = acik;
    depoYaz(ANAHTAR, acik ? 'acik' : 'kapali');
  }

  // tür için seçilen kayıt (sıra numarası)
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
    const l = this.liste[tur];
    const k = l[Math.min(l.length - 1, Math.max(0, i ?? this.secim[tur] ?? 0))];
    const t = this.tamponlar.get(k.dosya);
    if (!t) return;
    const c = this.ctx;
    const bas = c.currentTime + Math.max(0, gecikme) / 1000;
    const kaynak = c.createBufferSource();
    kaynak.buffer = t;
    kaynak.playbackRate.value = 0.93 + Math.random() * 0.14;
    const g = c.createGain();
    const duzey = (k.duzey ?? 1) * (0.55 + 0.45 * guc) * (0.85 + Math.random() * 0.15);
    g.gain.setValueAtTime(duzey, bas);
    if (sure) {
      const son = bas + sure / 1000;
      g.gain.setValueAtTime(duzey, Math.max(bas, son - 0.15));
      g.gain.exponentialRampToValueAtTime(0.0005, son);
      kaynak.stop(son + 0.02);
    }
    kaynak.connect(g).connect(c.destination);
    kaynak.start(bas);
  }

  // Şaplak: el ele çarpınca
  saplak(guc = 0.7) {
    this.cal('saplak', guc);
  }

  // Kayma: düşen parça masada kayarken (sure ms, gecikme ms)
  kayma(sure, guc = 0.5, gecikme = 0) {
    this.cal('kayma', guc, gecikme, sure);
  }
}

export const ses = new Ses();
