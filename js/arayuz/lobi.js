// Oda kuranın görsel seçme ekranı: dosya, sürükle-bırak, Ctrl+V. Kesim önizlemesi.

import { AYARLAR } from '../ayarlar.js';
import { M } from './metin.js';
import { gorselHazirla } from '../cizim/gorsel.js';
import { kesimOlustur, parcaDuzeni } from '../cekirdek/kesim.js';
import { yolMetni } from '../cizim/parca-resim.js';
import { yeniTohum } from '../cekirdek/rastgele.js';
import { sha256, baytlardanBase64 } from '../ag/gorsel-aktarim.js';
import { tuvalOlustur, kodla, blobdanGorsel, boyut } from './tarayici.js';

const $ = (id) => document.getElementById(id);

export class Lobi {
  constructor({ odaLinki, sakaSeviye, onBasla, onBaglantiTesti, onGeri }) {
    this.gorsel = null; // { baytlar, mime, gen, yuk, hash, b64, tuval }
    this.adet = AYARLAR.yapboz.varsayilanParca;
    this.saka = sakaSeviye || AYARLAR.saka.varsayilan;
    this.donuk = AYARLAR.yapboz.donukVarsayilan;
    this.paylasim = AYARLAR.paylasim.varsayilan;
    this.tohum = yeniTohum();
    this.arkadasBagli = false;
    this.onBasla = onBasla;
    this.hazirlaniyor = false;

    $('oda-linki').value = odaLinki;
    $('link-kopyala').onclick = () => this.kopyala();
    $('gorsel-sec').onclick = () => $('dosya').click();
    $('dosya').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) this.dosyaAl(f);
      e.target.value = '';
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
      const f = [...(e.dataTransfer.files || [])].find((x) => x.type.startsWith('image/')) || (e.dataTransfer.files || [])[0];
      if (f) this.dosyaAl(f);
    });
    // sayfanın herhangi bir yerine bırakılan dosya da kabul
    window.addEventListener('dragover', (e) => this.acik && e.preventDefault());
    window.addEventListener('drop', (e) => {
      if (!this.acik || alan.contains(e.target)) return;
      e.preventDefault();
      const f = (e.dataTransfer.files || [])[0];
      if (f) this.dosyaAl(f);
    });
    document.addEventListener('paste', (e) => {
      if (!this.acik) return;
      const items = [...((e.clipboardData && e.clipboardData.items) || [])];
      const it = items.find((i) => i.kind === 'file' && i.type.startsWith('image/'));
      if (it) {
        e.preventDefault();
        this.dosyaAl(it.getAsFile());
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
    $('basla').onclick = () => {
      if (!this.gorsel || !this.arkadasBagli) return;
      this.onBasla({ gorsel: this.gorsel, adet: this.adet, saka: this.saka, donuk: this.donuk, paylasim: this.paylasim, tohum: this.tohum, duzen: this.duzen });
      this.tohum = yeniTohum();
    };
    $('lobi-baglanti').onclick = onBaglantiTesti;
    $('lobi-geri').onclick = onGeri;
    this.guncelle();
  }

  goster(geriDonulebilir) {
    this.acik = true;
    $('lobi-geri').hidden = !geriDonulebilir;
  }

  gizle() {
    this.acik = false;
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
    $('gorsel-durum').textContent = m || '';
  }

  async dosyaAl(dosya) {
    if (this.hazirlaniyor) return;
    this.hazirlaniyor = true;
    this.mesaj(M.gorselHazirlaniyor);
    try {
      const kaynak = await blobdanGorsel(dosya);
      const { w, h } = boyut(kaynak);
      if (!w || !h) throw new Error('boş');
      const g = await gorselHazirla(kaynak, w, h, { canvasOlustur: tuvalOlustur, kodla });
      g.hash = await sha256(g.baytlar);
      g.b64 = baytlardanBase64(g.baytlar);
      if (kaynak.close) kaynak.close();
      this.gorsel = g;
      this.tohum = yeniTohum();
      this.mesaj(`${g.gen} × ${g.yuk}`);
    } catch (e) {
      this.mesaj(M.gorselOkunamadi);
    }
    this.hazirlaniyor = false;
    this.guncelle();
  }

  // sayfa yenilenince elde kalan görseli geri koy
  gorselKoy(g) {
    this.gorsel = g;
    this.guncelle();
  }

  guncelle() {
    for (const b of $('parca-secim').querySelectorAll('button')) b.classList.toggle('secili', Number(b.dataset.n) === this.adet);
    for (const b of $('donme-secim').querySelectorAll('button')) b.classList.toggle('secili', (b.dataset.d === '1') === this.donuk);
    for (const b of $('paylasim-secim').querySelectorAll('button')) b.classList.toggle('secili', (b.dataset.p === '1') === this.paylasim);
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
