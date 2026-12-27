// Ortak şarkı: odadan biri bir YouTube bağlantısı yapıştırır, iki ekranda YouTube'un kendi oynatıcısında aynı
// şarkı açılır. Oynat, durdur ve sardığın yer iki ekranda aynı olur (oynatıcının kendi düğmeleriyle).
// Durum host'ta: d.sarki = { id, no, oynuyor, konum (sn), an (host saati, ms) }. Çalarken şimdiki yer
// konum + (şimdi - an) / 1000.
//
// YouTube kuralları (developers.google.com/youtube/terms/required-minimum-functionality): oynatıcı en az
// 200 × 200 piksel ve görünür; üstüne hiçbir şey konmaz; oynatıcıda değişiklik yok (yalnız IFrame API);
// kendiliğinden oynatma ancak oynatıcı görünürken. Bu yüzden oynatıcı küçültülmez, gizlenmez.
import { AYARLAR } from '../ayarlar.js';

const KIMLIK = /^[A-Za-z0-9_-]{11}$/;

// YouTube bağlantısından video kimliği (bulunamazsa null)
export function linktenKimlik(metin) {
  const s = String(metin || '').trim();
  if (KIMLIK.test(s)) return s;
  let u;
  try {
    u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
  } catch (e) {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.split('/')[1];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else {
      const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([^/?#]+)/);
      if (m) id = m[2];
    }
  }
  return id && KIMLIK.test(id) ? id : null;
}

// bağlantıdaki başlangıç saniyesi (t=90, t=1m30s)
export function linktenBaslangic(metin) {
  try {
    const s = String(metin || '').trim();
    const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
    const t = u.searchParams.get('t') || u.searchParams.get('start');
    if (!t) return 0;
    if (/^\d+$/.test(t)) return Number(t);
    const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
    return m ? (Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0)) : 0;
  } catch (e) {
    return 0;
  }
}

export function hedefKonum(s, simdi) {
  if (!s) return 0;
  return Math.max(0, s.konum + (s.oynuyor ? Math.max(0, simdi - s.an) / 1000 : 0));
}

// YouTube oynatıcısı durumları
export const YT_DURUM = { BASLAMADI: -1, BITTI: 0, OYNUYOR: 1, DURDU: 2, YUKLENIYOR: 3, HAZIR: 5 };

export const HATA_YAZISI = {
  2: 'sarkiHataBaglanti',
  5: 'sarkiHataTarayici',
  100: 'sarkiHataYok',
  101: 'sarkiHataGomme',
  150: 'sarkiHataGomme',
  153: 'sarkiHataKimlik',
};

// Eşitleyici: oynatıcı (YT.Player benzeri), gonder (istek), zaman (host saatiyle ms), uyari (metin anahtarı).
// Oynatıcının kendi olaylarını dinler; oyuncunun bastığı oynat/durdur/sarma, odanın durumundan farklıysa
// host'a gider. Eşitleyicinin kendi verdiği komutun (oynat, durdur, sar) olayı kısa bir süre oyuncudan sayılmaz.
export class SarkiEsitleyici {
  constructor({ gonder, zaman, uyari = () => {}, yerel = () => (globalThis.performance ? performance.now() : Date.now()), zamanla = (ms, f) => setTimeout(f, ms) }) {
    this.zamanla = zamanla;
    this.gonder = gonder;
    this.zaman = zaman;
    this.uyari = uyari;
    this.yerel = yerel;
    this.oynatici = null;
    this.hazir = false;
    this.s = null; // odanın durumu
    this.yuklu = null; // oynatıcıdaki video kimliği ve no
    this.komut = { oynat: -Infinity, durdur: -Infinity, sar: -Infinity }; // son verilen komutların yerel anı
    this.engelli = false; // tarayıcı sesli oynatmayı engelledi (dokunma gerekiyor)
    this.hata = null;
  }

  oynaticiBagla(p) {
    this.oynatici = p;
    this.hazir = false;
  }

  oynaticiHazir() {
    this.hazir = true;
    this.yuklu = null;
    if (this.s) this.uygula(this.s);
  }

  // bu komutu az önce eşitleyici mi verdi
  yakin(tur) {
    return this.yerel() - this.komut[tur] < AYARLAR.sarki.sustur;
  }

  ver(tur) {
    this.komut[tur] = this.yerel();
    const p = this.oynatici;
    if (tur === 'oynat') p.playVideo();
    else if (tur === 'durdur') p.pauseVideo();
  }

  sar(konum) {
    this.komut.sar = this.yerel();
    this.oynatici.seekTo(konum, true);
  }

  // odanın durumu değişti
  uygula(s) {
    const once = this.s;
    this.s = s ? { ...s } : null;
    if (!s) {
      this.yuklu = null;
      this.engelli = false;
      this.hata = null;
      return;
    }
    if (!this.oynatici || !this.hazir) return;
    const p = this.oynatici;
    const S = AYARLAR.sarki;
    const hedef = hedefKonum(s, this.zaman());
    if (!this.yuklu || this.yuklu.id !== s.id || this.yuklu.no !== s.no) {
      this.yuklu = { id: s.id, no: s.no };
      this.hata = null;
      this.engelli = false;
      this.uyari(null);
      // cue: oynatmaz, yalnız hazırlar; çalıyorsa ardından oynat
      this.komut.sar = this.yerel();
      p.cueVideoById({ videoId: s.id, startSeconds: hedef });
      if (s.oynuyor) this.oynat(hedef);
      return;
    }
    if (once && once.oynuyor === s.oynuyor && Math.abs(hedefKonum(once, this.zaman()) - hedef) < S.fark) return;
    if (s.oynuyor) this.oynat(hedef);
    else {
      const d = p.getPlayerState();
      if (d === YT_DURUM.OYNUYOR || d === YT_DURUM.YUKLENIYOR) this.ver('durdur');
      if (Math.abs((p.getCurrentTime() || 0) - s.konum) > S.fark) this.sar(s.konum);
    }
  }

  oynat(hedef) {
    const p = this.oynatici;
    if (Math.abs((p.getCurrentTime() || 0) - hedef) > AYARLAR.sarki.fark) this.sar(hedef);
    if (p.getPlayerState() !== YT_DURUM.OYNUYOR) this.ver('oynat');
    // tarayıcı sesli oynatmayı engellediyse oynatıcı başlamaz: oyuncu dokunmalı
    const no = this.s && this.s.no;
    this.zamanla(AYARLAR.sarki.engelSure, () => {
      if (!this.s || !this.s.oynuyor || this.s.no !== no || !this.oynatici || this.hata) return;
      const d = this.oynatici.getPlayerState();
      if (d !== YT_DURUM.OYNUYOR && d !== YT_DURUM.YUKLENIYOR) this.engelGoster();
    });
  }

  engelGoster() {
    if (this.engelli) return;
    this.engelli = true;
    this.uyari('sarkiDokun');
  }

  // YT onAutoplayBlocked
  otomatikEngellendi() {
    if (this.s && this.s.oynuyor) this.engelGoster();
  }

  // YT onError
  hataVar(kod) {
    this.hata = kod;
    this.uyari(HATA_YAZISI[kod] || 'sarkiHataTarayici');
  }

  // YT onStateChange: oyuncu oynatıcıda bir şeye bastı mı
  durumDegisti(d) {
    const s = this.s;
    const p = this.oynatici;
    if (!s || !p || !this.hazir) return;
    const yer = p.getCurrentTime() || 0;
    const S = AYARLAR.sarki;
    if (d === YT_DURUM.OYNUYOR && this.engelli) {
      // engellenen oynatma oyuncunun dokunuşuyla başladı: odanın yerine git, kimseye bir şey gönderme
      this.engelli = false;
      this.uyari(null);
      if (s.oynuyor) {
        const h = hedefKonum(s, this.zaman());
        if (Math.abs(yer - h) > S.fark) this.sar(h);
        return;
      }
    }
    if (d === YT_DURUM.OYNUYOR) {
      if (!s.oynuyor) {
        if (!this.yakin('oynat')) this.bildir(true, yer);
      } else if (Math.abs(yer - hedefKonum(s, this.zaman())) > S.sarma && !this.yakin('sar')) this.bildir(true, yer);
    } else if (d === YT_DURUM.DURDU) {
      if (s.oynuyor) {
        if (!this.yakin('durdur')) this.bildir(false, yer);
      } else if (Math.abs(yer - s.konum) > S.sarma && !this.yakin('sar')) this.bildir(false, yer);
    } else if (d === YT_DURUM.BITTI) {
      if (s.oynuyor) this.bildir(false, yer);
    }
  }

  // ara ara: çalarken kayma düzeltilir; dururken oyuncunun sardığı yer bildirilir
  denetle() {
    const s = this.s;
    const p = this.oynatici;
    if (!s || !p || !this.hazir || this.hata) return;
    const d = p.getPlayerState();
    const yer = p.getCurrentTime() || 0;
    const S = AYARLAR.sarki;
    if (s.oynuyor && d === YT_DURUM.OYNUYOR) {
      const h = hedefKonum(s, this.zaman());
      if (Math.abs(yer - h) > S.kayma) this.sar(h);
    } else if (!s.oynuyor && (d === YT_DURUM.DURDU || d === YT_DURUM.HAZIR) && !this.yakin('sar') && Math.abs(yer - s.konum) > S.sarma) {
      this.bildir(false, yer);
    }
  }

  bildir(oynuyor, konum) {
    const s = this.s;
    // bir sonraki durum gelene kadar yerelde de böyle say (aynı olay iki kez gitmesin)
    this.s = { ...s, oynuyor, konum, an: this.zaman() };
    this.gonder({ tur: 'sarkiDurum', sn: s.no, oynuyor, konum: Math.round(konum * 100) / 100 });
  }
}

// --- sayfa: panel, YouTube betiği, oynatıcı ---

let apiSozu = null;
// YouTube IFrame API betiğini bir kez yükler. Açılamazsa (engelli ağ) reddedilir.
export function youtubeApiYukle(belge = document, pencere = window, sure = 12000) {
  if (pencere.YT && pencere.YT.Player) return Promise.resolve(pencere.YT);
  if (apiSozu) return apiSozu;
  apiSozu = new Promise((ok, red) => {
    const zaman = setTimeout(() => {
      apiSozu = null;
      red(new Error('zaman'));
    }, sure);
    const onceki = pencere.onYouTubeIframeAPIReady;
    pencere.onYouTubeIframeAPIReady = () => {
      clearTimeout(zaman);
      if (typeof onceki === 'function') onceki();
      ok(pencere.YT);
    };
    const b = belge.createElement('script');
    b.src = AYARLAR.sarki.apiAdresi;
    b.async = true;
    b.onerror = () => {
      clearTimeout(zaman);
      apiSozu = null;
      b.remove();
      red(new Error('yuklenemedi'));
    };
    belge.head.appendChild(b);
  });
  return apiSozu;
}

// Oyun ekranındaki panel: bağlantı kutusu, durum yazısı, oynatıcı.
export class SarkiPaneli {
  constructor({ M, gonder, zaman, $ = (id) => document.getElementById(id) }) {
    this.M = M;
    this.$ = $;
    this.gonder = gonder;
    this.es = new SarkiEsitleyici({ gonder, zaman, uyari: (k) => this.yaz(k ? M[k] : '') });
    this.acik = false;
    this.oynaticiVar = false;
    this.zamanlayici = null;
    const kutu = $('sarki-link');
    const ac = () => this.linkAc(kutu.value);
    $('sarki-ac').onclick = ac;
    kutu.onkeydown = (e) => {
      if (e.key === 'Enter') ac();
      e.stopPropagation();
    };
    kutu.onkeyup = (e) => e.stopPropagation();
    $('sarki-kaldir').onclick = () => this.gonder({ tur: 'sarkiKapat' });
    // Gizle: yalnız bu ekranda. Oynatıcı kaldırılır (şarkı burada susar, odanın şarkısı sürer); Göster deyince
    // oynatıcı yeniden açılır ve odanın şu anki yerinden çalar.
    this.gizli = false;
    $('sarki-gizle').onclick = () => this.gizle(true);
    $('sarki-goster').onclick = () => this.gizle(false);
  }

  gizle(g) {
    this.gizli = g;
    if (g) this.oynaticiKaldir(true);
    this.goruntu();
    if (!g && this.es.s && this.apiHataNo !== this.es.s.no) this.oynaticiHazirla(this.es.s.no);
  }

  goruntu() {
    this.$('sarki-paneli').hidden = !this.acik || this.gizli;
    this.$('sarki-goster').hidden = !this.acik || !this.gizli;
  }

  yaz(metin) {
    const el = this.$('sarki-durum');
    el.textContent = metin || '';
    el.hidden = !metin;
  }

  linkAc(metin) {
    const id = linktenKimlik(metin);
    if (!id) {
      this.yaz(this.M.sarkiBaglantiDegil);
      return;
    }
    this.yaz('');
    this.gonder({ tur: 'sarkiAc', id, konum: linktenBaslangic(metin) });
    this.$('sarki-link').value = '';
  }

  // her durum değişiminde: oda seçeneği açık mı, şarkı ne
  guncelle(d) {
    const acik = !!(d.yapboz && d.yapboz.sarki);
    const panel = this.$('sarki-paneli');
    if (acik !== this.acik) {
      this.acik = acik;
      void panel;
      this.goruntu();
      if (acik && !this.zamanlayici) this.zamanlayici = setInterval(() => this.es.denetle(), AYARLAR.sarki.denetim);
      if (!acik && this.zamanlayici) {
        clearInterval(this.zamanlayici);
        this.zamanlayici = null;
      }
    }
    const s = acik ? d.sarki || null : null;
    const eski = this.es.s;
    if (s && (!eski || eski.no !== s.no || eski.oynuyor !== s.oynuyor || eski.konum !== s.konum || eski.an !== s.an)) {
      // YouTube açılamadıysa aynı şarkı için yeniden denenmez (yeni bağlantıda yeniden); gizliyse açılmaz
      if (this.apiHataNo !== s.no && !this.gizli) this.oynaticiHazirla(s.no);
      this.es.uygula(s);
    } else if (!s && eski) {
      this.es.uygula(null);
      this.oynaticiKaldir();
    }
    this.$('sarki-kaldir').hidden = !s;
    this.$('sarki-yer').hidden = !s;
  }

  oynaticiHazirla(no) {
    if (this.oynaticiVar) return;
    this.oynaticiVar = true;
    const yer = this.$('sarki-yer');
    yer.hidden = false;
    yer.innerHTML = '';
    const hedef = document.createElement('div');
    yer.appendChild(hedef);
    youtubeApiYukle().then(
      (YT) => {
        if (!this.oynaticiVar) return;
        const S = AYARLAR.sarki;
        const p = new YT.Player(hedef, {
          width: String(S.gen),
          height: String(S.yuk),
          playerVars: { playsinline: 1, rel: 0, origin: location.origin },
          events: {
            onReady: () => this.es.oynaticiHazir(),
            onStateChange: (e) => this.es.durumDegisti(e.data),
            onError: (e) => this.es.hataVar(e.data),
            onAutoplayBlocked: () => this.es.otomatikEngellendi(),
          },
        });
        this.es.oynaticiBagla(p);
      },
      () => {
        this.oynaticiVar = false;
        this.apiHataNo = no;
        this.yaz(this.M.sarkiYoutubeYok);
      },
    );
  }

  // gizle: odanın durumu (es.s) kalır, yalnız oynatıcı gider
  oynaticiKaldir(gizle = false) {
    const p = this.es.oynatici;
    this.es.oynaticiBagla(null);
    this.oynaticiVar = false;
    if (p && p.destroy) p.destroy();
    this.$('sarki-yer').innerHTML = '';
    if (!gizle) this.yaz('');
  }
}
