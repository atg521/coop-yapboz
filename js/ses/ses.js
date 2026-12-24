// Sesler: dosya yok, Web Audio ile o an üretilir (lisans gerekmez).
// Tarayıcılar ilk tıklamadan önce ses çalmaya izin vermez: ses bağlamı ilk tıklamada ya da tuşta açılır,
// öncesinde istenen sesler çalınmaz. Ses kapatılabilir; seçim bu tarayıcıda saklanır.

const ANAHTAR = 'cy:ses';

class Ses {
  constructor() {
    this.ctx = null;
    this.acik = true;
    try {
      if (typeof localStorage !== 'undefined') this.acik = localStorage.getItem(ANAHTAR) !== 'kapali';
    } catch (e) {
      /* depo kapalı */
    }
    this.gurultu = null;
    this.calinan = []; // testler için: çalınan seslerin adı
    this.dinleyiciKuruldu = false;
  }

  // ilk kullanıcı hareketinde ses bağlamını aç
  kilidiAcmayiBekle() {
    if (this.dinleyiciKuruldu || typeof window === 'undefined') return;
    this.dinleyiciKuruldu = true;
    const ac = () => this.baglamAc();
    for (const t of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(t, ac, { capture: true, passive: true });
  }

  baglamAc() {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return;
    try {
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.state === 'suspended' && this.ctx.resume) this.ctx.resume().catch(() => {});
    } catch (e) {
      this.ctx = null;
    }
  }

  ayarla(acik) {
    this.acik = acik;
    try {
      localStorage.setItem(ANAHTAR, acik ? 'acik' : 'kapali');
    } catch (e) {
      /* depo kapalı */
    }
  }

  hazir() {
    return this.acik && this.ctx && this.ctx.state === 'running';
  }

  // tekrar tekrar kullanılan beyaz gürültü (1 sn)
  gurultuTamponu() {
    if (this.gurultu) return this.gurultu;
    const c = this.ctx;
    const b = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const v = b.getChannelData(0);
    for (let i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1;
    this.gurultu = b;
    return b;
  }

  // Şaplak: el ele çarpınca. Kısa, parlak bir gürültü patlaması (deri sesi) ve altında boğuk bir vuruş.
  // guc: 0..1
  saplak(guc = 0.7) {
    this.calinan.push('saplak');
    if (!this.hazir()) return;
    const c = this.ctx;
    const t = c.currentTime + 0.005;
    const perde = 0.9 + Math.random() * 0.2; // her seferinde biraz farklı
    const n = c.createBufferSource();
    n.buffer = this.gurultuTamponu();
    n.playbackRate.value = perde;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 700 * perde;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2300 * perde;
    bp.Q.value = 0.7;
    const g = c.createGain();
    const tepe = 0.55 * Math.min(1, Math.max(0.25, guc));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(tepe, t + 0.002);
    g.gain.exponentialRampToValueAtTime(tepe * 0.25, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    n.connect(hp).connect(bp).connect(g).connect(c.destination);
    n.start(t, Math.random() * 0.5, 0.14);
    // boğuk vuruş
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(190 * perde, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.07);
    const og = c.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(tepe * 0.7, t + 0.004);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(og).connect(c.destination);
    o.start(t);
    o.stop(t + 0.1);
  }

  // Kayma: karton parça ahşap masada kayar. Filtrelenmiş gürültü, hız azaldıkça kısılır ve boğuklaşır;
  // masanın pürüzü için hafif titreşim. gecikme ve sure ms.
  kayma(sure = 700, guc = 0.6, gecikme = 0) {
    this.calinan.push('kayma');
    if (!this.hazir()) return;
    const c = this.ctx;
    const t = c.currentTime + Math.max(0, gecikme) / 1000;
    const d = Math.max(0.15, sure / 1000);
    const n = c.createBufferSource();
    n.buffer = this.gurultuTamponu();
    n.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(1700, t);
    bp.frequency.exponentialRampToValueAtTime(450, t + d);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3200;
    const g = c.createGain();
    const tepe = 0.16 * Math.min(1, Math.max(0.2, guc));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(tepe, t + 0.02);
    // hız doğrusal azalır: ses de önce yavaş, sonda hızlı kısılır
    g.gain.linearRampToValueAtTime(tepe * 0.55, t + d * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    // pürüz: genliği hafifçe oynatan alçak bir titreşim
    const tit = c.createOscillator();
    tit.frequency.value = 23;
    const titG = c.createGain();
    titG.gain.value = tepe * 0.25;
    tit.connect(titG).connect(g.gain);
    n.connect(bp).connect(lp).connect(g).connect(c.destination);
    n.start(t);
    n.stop(t + d + 0.05);
    tit.start(t);
    tit.stop(t + d + 0.05);
  }
}

export const ses = new Ses();
