// Oda kuranın görsel seçme ekranı: dosya, sürükle-bırak, Ctrl+V. Kesim önizlemesi.

import { AYARLAR } from '../ayarlar.js';
import { M } from './metin.js';
import { gorselHazirla } from '../cizim/gorsel.js';
import { kesimOlustur, parcaDuzeni } from '../cekirdek/kesim.js';
import { yolMetni } from '../cizim/parca-resim.js';
import { yeniTohum } from '../cekirdek/rastgele.js';
import { sha256, baytlardanBase64 } from '../ag/gorsel-aktarim.js';
import { tuvalOlustur, kodla, blobdanGorsel, boyut } from './tarayici.js';
import { videoHazirla } from '../cizim/video-kaydi.js';
import { VideoKaynak } from '../cizim/video-kaynak.js';

const $ = (id) => document.getElementById(id);

// dosyayı oyunun görsel biçimine getir (boyut sınırı, JPEG/PNG, özet): { baytlar, mime, gen, yuk, tuval, hash, b64 }
export async function fotoHazirla(dosya) {
  const kaynak = await blobdanGorsel(dosya);
  const { w, h } = boyut(kaynak);
  if (!w || !h) throw new Error('boş');
  const g = await gorselHazirla(kaynak, w, h, { canvasOlustur: tuvalOlustur, kodla });
  g.hash = await sha256(g.baytlar);
  g.b64 = baytlardanBase64(g.baytlar);
  if (kaynak.close) kaynak.close();
  return g;
}

export class Lobi {
  constructor({ odaLinki, sakaSeviye, onBasla, onBaglantiTesti, onGeri, onHavuz }) {
    this.gorsel = null; // { baytlar, mime, gen, yuk, hash, b64, tuval }
    this.adet = AYARLAR.yapboz.varsayilanParca;
    this.saka = sakaSeviye || AYARLAR.saka.varsayilan;
    this.donuk = AYARLAR.yapboz.donukVarsayilan;
    this.paylasim = AYARLAR.paylasim.varsayilan;
    this.karanlik = AYARLAR.karanlik.varsayilan;
    this.sahte = AYARLAR.sahte.varsayilan;
    this.sarki = AYARLAR.sarki.varsayilan;
    // rastgele fotoğraf: oda kuranın eklediği fotoğraflar (hazırlanmış, gorsel ile aynı biçim) ve arkadaşınkiler
    this.rastgele = AYARLAR.rastgele.varsayilan;
    this.havuz = [];
    this.arkadasFoto = 0;
    this.kalan = 0;
    this.onHavuz = onHavuz || (() => {});
    this.tohum = yeniTohum();
    this.arkadasBagli = false;
    this.onBasla = onBasla;
    this.hazirlaniyor = false;

    $('oda-linki').value = odaLinki;
    $('link-kopyala').onclick = () => this.kopyala();
    $('gorsel-sec').onclick = () => $('dosya').click();
    $('video-sec').onclick = () => $('video-dosya').click();
    $('video-dosya').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (f && !this.rastgele) this.videoAl(f);
    };
    $('dosya').onchange = (e) => {
      const fs = [...((e.target.files && e.target.files) || [])];
      e.target.value = '';
      if (this.rastgele) this.fotolarAl(fs);
      else if (fs[0]) this.dosyaAl(fs[0]);
    };
    for (const b of $('gorsel-tur').querySelectorAll('button')) {
      b.onclick = () => {
        this.rastgele = b.dataset.r === '1';
        this.guncelle();
        this.onHavuz();
      };
    }
    $('havuz-sil').onclick = () => {
      this.havuz = [];
      this.guncelle();
      this.onHavuz();
    };
    const alan = $('birakma-alani');
    alan.addEventListener('dragover', (e) => {
      e.preventDefault();
      alan.classList.add('uzerinde');
    });
    alan.addEventListener('dragleave', () => alan.classList.remove('uzerinde'));
    alan.addEventListener('drop', (e) => {
      e.preventDefault();
      alan.classList.remove('uzerinde');
      const vs = [...(e.dataTransfer.files || [])].filter((x) => x.type.startsWith('video/'));
      if (!this.rastgele && vs.length) return this.videoAl(vs[0]);
      const fs = [...(e.dataTransfer.files || [])].filter((x) => x.type.startsWith('image/'));
      if (this.rastgele) return this.fotolarAl(fs.length ? fs : [...(e.dataTransfer.files || [])]);
      const f = fs[0] || (e.dataTransfer.files || [])[0];
      if (f) this.dosyaAl(f);
    });
    // sayfanın herhangi bir yerine bırakılan dosya da kabul
    window.addEventListener('dragover', (e) => this.acik && e.preventDefault());
    window.addEventListener('drop', (e) => {
      if (!this.acik || alan.contains(e.target)) return;
      e.preventDefault();
      if (this.rastgele) return this.fotolarAl([...(e.dataTransfer.files || [])]);
      const f = (e.dataTransfer.files || [])[0];
      if (f) this.dosyaAl(f);
    });
    document.addEventListener('paste', (e) => {
      if (!this.acik) return;
      const items = [...((e.clipboardData && e.clipboardData.items) || [])];
      const it = items.find((i) => i.kind === 'file' && i.type.startsWith('image/'));
      if (it) {
        e.preventDefault();
        if (this.rastgele) this.fotolarAl([it.getAsFile()]);
        else this.dosyaAl(it.getAsFile());
      }
    });
    for (const b of $('parca-secim').querySelectorAll('button')) {
      b.onclick = () => {
        this.adet = Number(b.dataset.n);
        this.guncelle();
      };
    }
    for (const b of $('donme-secim').querySelectorAll('button')) {
      b.onclick = () => {
        this.donuk = b.dataset.d === '1';
        this.guncelle();
      };
    }
    for (const b of $('paylasim-secim').querySelectorAll('button')) {
      b.onclick = () => {
        this.paylasim = b.dataset.p === '1';
        this.guncelle();
      };
    }
    for (const b of $('sarki-secim').querySelectorAll('button')) {
      b.onclick = () => {
        this.sarki = b.dataset.m === '1';
        this.guncelle();
      };
    }
    for (const b of $('sahte-secim').querySelectorAll('button')) {
      b.onclick = () => {
        this.sahte = b.dataset.s === '1';
        this.guncelle();
      };
    }
    for (const b of $('karanlik-secim').querySelectorAll('button')) {
      b.onclick = () => {
        this.karanlik = b.dataset.k === '1';
        this.guncelle();
      };
    }
    $('basla').onclick = () => {
      if (this.rastgele) {
        if (!this.rastgeleHazir() || !this.arkadasBagli) return;
        this.onBasla({ rastgele: true, adet: this.adet, saka: this.saka, donuk: this.donuk, paylasim: this.paylasim, karanlik: this.karanlik, sahte: this.sahte, sarki: this.sarki, tohum: this.tohum });
        this.tohum = yeniTohum();
        return;
      }
      if (!this.gorsel || !this.arkadasBagli) return;
      this.onBasla({ gorsel: this.gorsel, adet: this.adet, saka: this.saka, donuk: this.donuk, paylasim: this.paylasim, karanlik: this.karanlik, sahte: this.sahte, sarki: this.sarki, tohum: this.tohum, duzen: this.duzen });
      this.tohum = yeniTohum();
    };
    $('lobi-baglanti').onclick = onBaglantiTesti;
    $('lobi-geri').onclick = onGeri;
    this.guncelle();
  }

  goster(geriDonulebilir) {
    const once = this.acik;
    this.acik = true;
    $('lobi-geri').hidden = !geriDonulebilir;
    if (!once) this.onHavuz();
  }

  gizle() {
    const once = this.acik;
    this.acik = false;
    if (once) this.onHavuz();
  }

  // arkadaşın oda kurana ulaşmış fotoğraf sayısı ve havuzda henüz çıkmamış fotoğraf sayısı (ikisinin toplamı)
  havuzSayilari(arkadas, kalan) {
    this.arkadasFoto = arkadas;
    this.kalan = kalan;
    this.guncelle();
  }

  rastgeleHazir() {
    return this.havuz.length + this.arkadasFoto >= AYARLAR.rastgele.enAz && this.kalan >= 1;
  }

  async fotolarAl(dosyalar) {
    if (this.hazirlaniyor) return;
    this.hazirlaniyor = true;
    let hata = false;
    for (const dosya of dosyalar) {
      if (this.havuz.length >= AYARLAR.rastgele.enCokFoto) break;
      this.mesaj(M.gorselHazirlaniyor);
      try {
        const g = await fotoHazirla(dosya);
        if (!this.havuz.some((x) => x.hash === g.hash)) this.havuz.push(g);
      } catch (e) {
        hata = true;
      }
    }
    this.hazirlaniyor = false;
    this.guncelle();
    if (hata) this.mesaj(M.gorselOkunamadi);
    this.onHavuz();
  }

  async kopyala() {
    const v = $('oda-linki').value;
    try {
      await navigator.clipboard.writeText(v);
    } catch (e) {
      $('oda-linki').select();
      document.execCommand && document.execCommand('copy');
    }
    $('link-kopyala').textContent = M.kopyalandi;
    setTimeout(() => ($('link-kopyala').textContent = M.linkiKopyala), 1500);
  }

  arkadas(bagli, metin) {
    if (this.arkadasBagli === bagli && this._arkadasMetin === metin) return;
    this._arkadasMetin = metin;
    this.arkadasBagli = bagli;
    const el = $('lobi-arkadas');
    el.classList.toggle('iyi', bagli);
    el.querySelector('.yazi').textContent = metin || (bagli ? M.arkadasBagli : M.arkadasBekleniyor);
    this.guncelle();
  }

  mesaj(m) {
    this._sonMesajHavuz = this.rastgele;
    $('gorsel-durum').textContent = m || '';
  }

  async dosyaAl(dosya) {
    if (this.hazirlaniyor) return;
    this.hazirlaniyor = true;
    this.mesaj(M.gorselHazirlaniyor);
    try {
      const g = await fotoHazirla(dosya);
      this.gorselBirak();
      this.gorsel = g;
      this.tohum = yeniTohum();
      this.mesaj(`${g.gen} × ${g.yuk}`);
    } catch (e) {
      this.mesaj(M.gorselOkunamadi);
    }
    this.hazirlaniyor = false;
    this.guncelle();
  }

  // görsel yerine video: yeniden kaydedilir (en çok 10 sn, sessiz, küçük), sonra oynatılır
  async videoAl(dosya) {
    if (this.hazirlaniyor) return;
    this.hazirlaniyor = true;
    this.mesaj(M.videoHazirlaniyor(0, AYARLAR.video.enUzun));
    try {
      const g = await videoHazirla(dosya, { tuvalOlustur, ilerleme: (s, t) => this.mesaj(M.videoHazirlaniyor(Math.floor(s), Math.round(t))) });
      g.hash = await sha256(g.baytlar);
      g.b64 = baytlardanBase64(g.baytlar);
      g.video = true;
      g.vk = await VideoKaynak.ac(new Blob([g.baytlar], { type: g.mime }), tuvalOlustur);
      g.tuval = g.vk.kare;
      g.gen = g.tuval.width;
      g.yuk = g.tuval.height;
      this.gorselBirak();
      this.gorsel = g;
      this.tohum = yeniTohum();
      this.mesaj(M.videoBilgi(g.gen, g.yuk));
    } catch (e) {
      this.mesaj(e && e.message === 'büyük' ? M.videoBuyuk : M.videoOkunamadi);
    }
    this.hazirlaniyor = false;
    this.guncelle();
  }

  // eski görsel videoysa (oyunda kullanılmıyorsa) kapat
  gorselBirak() {
    const g = this.gorsel;
    if (g && g.vk && !g.oyunda) g.vk.kapat();
  }

  // sayfa yenilenince elde kalan görseli geri koy
  gorselKoy(g) {
    this.gorsel = g;
    this.guncelle();
  }

  guncelle() {
    const r = this.rastgele;
    for (const b of $('gorsel-tur').querySelectorAll('button')) b.classList.toggle('secili', (b.dataset.r === '1') === r);
    $('rastgele-aciklama').hidden = !r;
    $('dosya').multiple = r;
    $('gorsel-sec').textContent = r ? M.fotografEkle : M.gorselSec;
    $('video-sec').hidden = r;
    $('birakma-yazi').textContent = r ? M.fotografBirak : M.gorselBirak;
    $('havuz-sil').hidden = !r || !this.havuz.length;
    if (r) {
      // seçilen görsel gizli kalsın: önizleme ve kesim bilgisi yok, yalnız sayılar
      $('parca-bilgi').textContent = '';
      $('onizleme').hidden = true;
      $('birakma-yazi').hidden = false;
      if (!this.hazirlaniyor) this.mesaj(M.havuzDurum(this.havuz.length, this.arkadasFoto, this.kalan));
      for (const b of $('parca-secim').querySelectorAll('button')) b.classList.toggle('secili', Number(b.dataset.n) === this.adet);
      for (const b of $('donme-secim').querySelectorAll('button')) b.classList.toggle('secili', (b.dataset.d === '1') === this.donuk);
      for (const b of $('paylasim-secim').querySelectorAll('button')) b.classList.toggle('secili', (b.dataset.p === '1') === this.paylasim);
      for (const b of $('karanlik-secim').querySelectorAll('button')) b.classList.toggle('secili', (b.dataset.k === '1') === this.karanlik);
      for (const b of $('sahte-secim').querySelectorAll('button')) b.classList.toggle('secili', (b.dataset.s === '1') === this.sahte);
      for (const b of $('sarki-secim').querySelectorAll('button')) b.classList.toggle('secili', (b.dataset.m === '1') === this.sarki);
      const hazir = this.rastgeleHazir();
      $('basla').disabled = !hazir || !this.arkadasBagli;
      $('basla-ipucu').textContent = !hazir ? M.baslaFotoYok(AYARLAR.rastgele.enAz) : !this.arkadasBagli ? M.baslaIpucu : '';
      return;
    }
    // rastgele fotoğraftan tek görsele dönüldü: havuz yazısı kalmasın
    if (this._sonMesajHavuz && !this.hazirlaniyor) this.mesaj(this.gorsel ? (this.gorsel.video ? M.videoBilgi(this.gorsel.gen, this.gorsel.yuk) : `${this.gorsel.gen} × ${this.gorsel.yuk}`) : '');
    for (const b of $('parca-secim').querySelectorAll('button')) b.classList.toggle('secili', Number(b.dataset.n) === this.adet);
    for (const b of $('donme-secim').querySelectorAll('button')) b.classList.toggle('secili', (b.dataset.d === '1') === this.donuk);
    for (const b of $('paylasim-secim').querySelectorAll('button')) b.classList.toggle('secili', (b.dataset.p === '1') === this.paylasim);
    for (const b of $('karanlik-secim').querySelectorAll('button')) b.classList.toggle('secili', (b.dataset.k === '1') === this.karanlik);
    for (const b of $('sahte-secim').querySelectorAll('button')) b.classList.toggle('secili', (b.dataset.s === '1') === this.sahte);
    for (const b of $('sarki-secim').querySelectorAll('button')) b.classList.toggle('secili', (b.dataset.m === '1') === this.sarki);
    const g = this.gorsel;
    const on = $('onizleme');
    if (g) {
      this.duzen = parcaDuzeni(g.gen, g.yuk, this.adet);
      $('parca-bilgi').textContent = `${M.parcaSayisi(this.duzen.adet)} (${this.duzen.sutun} × ${this.duzen.satir})`;
      this.onizlemeCiz(on, g);
      on.hidden = false;
      $('birakma-yazi').hidden = true;
    } else {
      $('parca-bilgi').textContent = '';
      on.hidden = true;
      $('birakma-yazi').hidden = false;
    }
    const b = $('basla');
    b.disabled = !g || !this.arkadasBagli;
    $('basla-ipucu').textContent = !g ? M.baslaGorselYok : !this.arkadasBagli ? M.baslaIpucu : '';
  }

  onizlemeCiz(on, g) {
    const enCok = 560;
    const s = Math.min(1, enCok / Math.max(g.gen, g.yuk));
    const dpr = window.devicePixelRatio || 1;
    on.width = Math.round(g.gen * s * dpr);
    on.height = Math.round(g.yuk * s * dpr);
    on.style.width = `${Math.round(g.gen * s)}px`;
    on.style.height = `${Math.round(g.yuk * s)}px`;
    const x = on.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, on.width, on.height);
    x.drawImage(g.tuval, 0, 0, on.width, on.height);
    const kesim = kesimOlustur({ tohum: this.tohum, sutun: this.duzen.sutun, satir: this.duzen.satir, gen: g.gen, yuk: g.yuk });
    x.scale(s * dpr, s * dpr);
    x.lineWidth = 1.6 / (s * dpr);
    x.strokeStyle = 'rgba(255,255,255,0.85)';
    x.shadowColor = 'rgba(0,0,0,0.5)';
    x.shadowBlur = 2;
    for (const p of kesim.parcalar) x.stroke(new Path2D(yolMetni(p.yol)));
  }
}
