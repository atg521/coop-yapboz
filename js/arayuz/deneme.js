// Tek kişilik deneme: lobi ve ikinci tarayıcı olmadan. Aynı sayfada host odası ve ikinci bir oyuncu
// (gerçek MisafirOda, bellek kanalıyla bağlı) kurulur. İkinci oyuncunun eli düğmelerle yönetilir; bütün
// kararlar gerçek oyundaki gibi host'ta verilir (ayrı bir taklit mantık yok).

import { AYARLAR } from '../ayarlar.js';
import { HostOda, MisafirOda } from '../ag/oda.js';
import { bellekKanalCifti } from '../ag/bellek-kanal.js';
import { dondur, grupOrtasi, sahipKilidi } from '../cekirdek/durum.js';
import { rastgeleUret } from '../cekirdek/rastgele.js';

export const IKINCI_EL = 'deneme-el';

// Deneme resmi: kodla çizilir (dosya yok). Gökyüzü, tepeler, güneş ve renkli daireler; her parçada
// ayırt edilecek bir şey olsun diye ayrıntılı.
export function denemeResmi(tuvalOlustur, tohum = 7, gen = 1600, yuk = 1200) {
  const c = tuvalOlustur(gen, yuk);
  const x = c.getContext('2d');
  const r = rastgeleUret(tohum);
  const gok = x.createLinearGradient(0, 0, 0, yuk * 0.65);
  gok.addColorStop(0, '#1d4e7a');
  gok.addColorStop(0.6, '#5fa3c9');
  gok.addColorStop(1, '#f3d9a0');
  x.fillStyle = gok;
  x.fillRect(0, 0, gen, yuk);
  // güneş
  const gx = gen * 0.72;
  const gy = yuk * 0.28;
  const gg = x.createRadialGradient(gx, gy, 10, gx, gy, yuk * 0.25);
  gg.addColorStop(0, 'rgba(255,250,220,1)');
  gg.addColorStop(0.25, 'rgba(255,230,150,0.9)');
  gg.addColorStop(1, 'rgba(255,200,120,0)');
  x.fillStyle = gg;
  x.fillRect(0, 0, gen, yuk);
  // tepeler: arkadan öne koyulaşan katmanlar
  const renkler = ['#7ba86a', '#5d8f55', '#3f7448', '#2c5a3c', '#1f4430'];
  for (let k = 0; k < renkler.length; k++) {
    const taban = yuk * (0.45 + k * 0.11);
    const a1 = 0.002 + r() * 0.004;
    const a2 = 0.007 + r() * 0.006;
    const f1 = r() * 6;
    const f2 = r() * 6;
    x.beginPath();
    x.moveTo(0, yuk);
    for (let px = 0; px <= gen; px += 8) x.lineTo(px, taban + Math.sin(px * a1 + f1) * yuk * 0.06 + Math.sin(px * a2 + f2) * yuk * 0.025);
    x.lineTo(gen, yuk);
    x.closePath();
    x.fillStyle = renkler[k];
    x.fill();
  }
  // renkli daireler (her parçada başka bir iz olsun)
  const tonlar = ['#e8743b', '#3b82c4', '#f2c14e', '#b04fc4', '#3fd0c9', '#e85a8a', '#9bd14f'];
  for (let i = 0; i < 70; i++) {
    const cx = r() * gen;
    const cy = r() * yuk;
    const R = 14 + r() * 70;
    x.globalAlpha = 0.55 + r() * 0.4;
    x.fillStyle = tonlar[Math.floor(r() * tonlar.length)];
    x.beginPath();
    x.arc(cx, cy, R, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;
  // ince çizgiler
  x.strokeStyle = 'rgba(255,255,255,0.55)';
  x.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const y0 = r() * yuk;
    x.beginPath();
    x.moveTo(0, y0);
    for (let px = 0; px <= gen; px += 20) x.lineTo(px, y0 + Math.sin(px * 0.01 + i) * 18);
    x.stroke();
  }
  return c;
}

// Deneme odası: host + ikinci oyuncu. Dönen nesne { oda (host), ikinci (misafir), el (IkinciEl), kapat }.
export function denemeKur({ oyuncuId, olayDinle }) {
  const saat = () => performance.now();
  const oda = new HostOda({ oyuncuId, saat, olayDinle });
  const ikinci = new MisafirOda({ oyuncuId: IKINCI_EL, saat });
  const [a, b] = bellekKanalCifti(20);
  oda.kanalEkle(a);
  ikinci.kanalBagla(b);
  const z = [];
  z.push(setInterval(() => oda.elGonder(), AYARLAR.ag.elGondermeAraligi));
  z.push(setInterval(() => ikinci.elGonder(), AYARLAR.ag.elGondermeAraligi));
  z.push(setInterval(() => ikinci.pingAt(), AYARLAR.ag.pingAraligi));
  const el = new IkinciEl(ikinci, oda);
  return {
    oda,
    ikinci,
    el,
    kapat: () => {
      for (const t of z) clearInterval(t);
      el.durdur();
    },
  };
}

// İkinci oyuncunun eli. Kendi kendine bir şey yapmaz; boşta durur (gerçek el gibi bir süre sonra
// parmak tıkırdatır, uyur). Düğmelerle: yanıma gel, parça tut, bırak, elime vur.
export class IkinciEl {
  constructor(misafir, host) {
    this.m = misafir;
    this.h = host;
    this.hedef = null; // { x, y, hiz (el boyu/sn), bitince }
    this.sonHareket = performance.now();
    this.zaman = setInterval(() => this.adim(), 16);
    this.son = performance.now();
  }

  durdur() {
    clearInterval(this.zaman);
  }

  boy() {
    return this.m.elEk.b || (this.h.durum.yapboz ? this.h.durum.yapboz.s * 0.8 : 100);
  }

  // elin boyu, benim elimle aynı (dünya birimi)
  boyAyarla(b) {
    if (b > 0) {
      this.m.elEk.b = b;
      this.m.oturum.elBoyu = b;
    }
  }

  baslangic() {
    const yb = this.h.durum.yapboz;
    if (!yb) return;
    const m = yb.masa;
    this.m.oturum.elHareket(m.x + m.w * 0.8, m.y + m.h * 0.82);
    this.sonHareket = performance.now();
  }

  git(x, y, hiz, bitince) {
    this.hedef = { x, y, hiz, bitince };
  }

  adim() {
    const simdi = performance.now();
    const dt = Math.min(0.05, (simdi - this.son) / 1000);
    this.son = simdi;
    const ot = this.m.oturum;
    const B = AYARLAR.el.bosta;
    if (this.hedef) {
      const t = this.hedef;
      const dx = t.x - ot.el.x;
      const dy = t.y - ot.el.y;
      const L = Math.hypot(dx, dy);
      const yol = t.hiz * this.boy() * dt;
      if (L <= yol) {
        ot.elHareket(t.x, t.y);
        this.hedef = null;
        if (t.bitince) t.bitince();
      } else ot.elHareket(ot.el.x + (dx / L) * yol, ot.el.y + (dy / L) * yol);
      this.sonHareket = simdi;
    }
    // benimle aynı parçayı tutuyorsa elimi izler (ikimiz birlikte taşırız; ayrı yöne çekip koparmaz)
    const bt = this.h.oturum.tutma;
    if (ot.tutma && bt && bt.g === ot.tutma.g && !this.hedef) {
      const e = this.benimElim();
      if (!this.birlikte || this.birlikte.g !== bt.g) this.birlikte = { g: bt.g, dx: ot.el.x - e.x, dy: ot.el.y - e.y };
      ot.elHareket(e.x + this.birlikte.dx, e.y + this.birlikte.dy);
      this.sonHareket = simdi;
    } else if (!ot.tutma) this.birlikte = null;
    // atış: bana yeterince yaklaşınca hızla giderken bırakır, sonra biraz daha gidip durur
    if (this.atis) {
      const e = this.benimElim();
      const l = Math.hypot(e.x - ot.el.x, e.y - ot.el.y);
      if (!ot.tutma) this.atis = null;
      else if (l <= this.atis.mesafe) {
        ot.birak();
        this.atis = null;
        const ux = (e.x - ot.el.x) / (l || 1);
        const uy = (e.y - ot.el.y) / (l || 1);
        this.git(ot.el.x + ux * 0.8 * this.boy(), ot.el.y + uy * 0.8 * this.boy(), 8);
      }
    }
    // el ele: tutuşmuşken elimin peşinden gelir (en çok saniyede birkaç el boyu; daha hızlı çekersem kopar)
    const d = this.h.durum;
    const tutusuk = d.elele && d.elele.includes(this.m.oyuncuId);
    if (tutusuk && !this.hedef) {
      const e = this.benimElim();
      if (!this.ele) this.ele = { dx: ot.el.x - e.x, dy: ot.el.y - e.y };
      const tx = e.x + this.ele.dx;
      const ty = e.y + this.ele.dy;
      const L = Math.hypot(tx - ot.el.x, ty - ot.el.y);
      const yol = AYARLAR.elele.denemeTakip * this.boy() * dt;
      if (L > 0.5) {
        const k = Math.min(1, yol / L);
        ot.elHareket(ot.el.x + (tx - ot.el.x) * k, ot.el.y + (ty - ot.el.y) * k);
      }
      this.sonHareket = simdi;
    } else if (!tutusuk) this.ele = null;
    // poz: tutuyorsa tutan, boşta uzun kalınca tıkırdatır, sonra uyur; avuç açma
    const gecen = simdi - this.sonHareket;
    if (!ot.tutma) this.kaldir = false;
    if (this.kaldir && ot.tutma) this.m.elEk.p = 'kaldiran';
    else if (this.avuc && !ot.tutma) this.m.elEk.p = tutusuk ? 'tutusAcan' : 'avuc';
    else if (tutusuk && !ot.tutma) this.m.elEk.p = 'tutusGelen';
    else this.m.elEk.p = ot.tutma ? 'tutan' : gecen >= B.uyku ? 'uyuyan' : gecen >= B.tikirdatma ? 'tikirdatan' : this.hedef ? 'acik' : 'acik';
    if (this.avuc) this.sonHareket = simdi;
  }

  benimElim() {
    return this.h.oturum.el;
  }

  // avuç açma: ikinci el olduğu yerde avucunu açar ya da kapatır (açıkken benim elim gelirse tutuşuruz)
  avucAc() {
    if (this.m.oturum.tutma) return false;
    this.avuc = !this.avuc;
    return this.avuc;
  }

  // bak ne buldum: ikinci el tuttuğu parçayı kaldırır ya da indirir
  kaldirAc() {
    if (!this.m.oturum.tutma) return false;
    this.kaldir = !this.kaldir;
    return this.kaldir;
  }

  // ikinci el benim elime gelir (avucum açıksa tutuşuruz)
  elimiTut() {
    this.avuc = false;
    const e = this.benimElim();
    this.git(e.x, e.y, 3);
  }

  yanimaGel() {
    const e = this.benimElim();
    const ot = this.m.oturum;
    // benim elimin bir buçuk el boyu yanına (geldiği yönden)
    let dx = ot.el.x - e.x;
    let dy = ot.el.y - e.y;
    const L = Math.hypot(dx, dy) || 1;
    dx /= L;
    dy /= L;
    this.git(e.x + dx * 1.5 * this.boy(), e.y + dy * 1.5 * this.boy(), 4);
  }

  // en yakın gevşek parçaya gidip onu tutar (tutulamazsa boş döner)
  parcaTut() {
    const d = this.m.durum;
    const yb = d.yapboz;
    const ot = this.m.oturum;
    if (!yb || ot.tutma) return false;
    // ben bir parça tutuyorsam ikinci el olarak onu tutar (son parça iki elle oturur)
    const benim = this.h.oturum.tutma;
    if (benim) {
      const yer = () => {
        const g0 = this.m.durum.gruplar[benim.g];
        if (!g0) return null;
        // tutulan parçanın bu taraftaki durumdaki yeri eski kalır; tutanın eliyle ekrandaki yeri
        const g = ot.grupKonumu(benim.g, (oid) => this.m.uzakEl(oid)) || g0;
        if (g.p === undefined) g.p = g0.p;
        const pid = g.p[g.p.length - 1];
        const [px, py] = dondur(g.a || 0, (pid % yb.sutun) * yb.pw + yb.pw * 0.75, Math.floor(pid / yb.sutun) * yb.ph + yb.ph * 0.7);
        return { x: px + g.x, y: py + g.y, k: { x: g.x, y: g.y } };
      };
      const y0 = yer();
      if (!y0) return false;
      this.git(y0.x, y0.y, 5, () => {
        const y1 = yer();
        if (!y1 || !this.h.oturum.tutma) return;
        ot.elHareket(y1.x, y1.y);
        // tutma noktası, parçanın şu an göründüğü yere göre (benim elimdeki yeri)
        ot.tut(benim.g, y1.x, y1.y, y1.k);
      });
      return true;
    }
    let enIyi = null;
    let L = Infinity;
    for (const [k, g] of Object.entries(d.gruplar)) {
      if (g.t !== null || g.o || g.s || g.zr) continue;
      // paylaşılmış parçalarda ikinci el yalnız kendi parçasını ya da birleşmiş kısımları tutar
      if (sahipKilidi(d, this.m.oturum.oyuncuId, Number(k))) continue;
      const pid = g.p[0];
      const [px, py] = dondur(g.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
      const x = px + g.x;
      const y = py + g.y;
      const l = Math.hypot(x - ot.el.x, y - ot.el.y);
      if (l < L) {
        L = l;
        enIyi = { g: Number(k), x, y };
      }
    }
    if (!enIyi) return false;
    this.git(enIyi.x, enIyi.y, 4, () => {
      ot.tut(enIyi.g, enIyi.x, enIyi.y);
    });
    return true;
  }

  birak() {
    this.hedef = null;
    if (this.m.oturum.tutma) this.m.oturum.birak();
  }

  // bana parça atar: parça tutmuyorsa önce en yakın parçayı tutar, benim elimden 6 el boyu öteye
  // gider, sonra hızla bana doğru gelip 3,5 el boyu kala bırakır (parça bana doğru kayar)
  banaAt() {
    const ot = this.m.oturum;
    const at = () => {
      const e = this.benimElim();
      const b = this.boy();
      let dx = ot.el.x - e.x;
      let dy = ot.el.y - e.y;
      const L = Math.hypot(dx, dy) || 1;
      dx /= L;
      dy /= L;
      this.git(e.x + dx * 6 * b, e.y + dy * 6 * b, 6, () => {
        const e2 = this.benimElim();
        this.atis = { mesafe: 3.5 * b };
        this.git(e2.x, e2.y, 16);
      });
    };
    if (ot.tutma) return at();
    if (!this.parcaTut()) return;
    const bekle = setInterval(() => {
      if (ot.tutma && ot.tutma.onayli !== false) {
        clearInterval(bekle);
        setTimeout(at, 150);
      }
    }, 50);
    setTimeout(() => clearInterval(bekle), 6000);
  }

  // elimin üstünden hızla geçer: parça tutuyorsam çarpar (host karar verir)
  elimeVur() {
    const e = this.benimElim();
    const ot = this.m.oturum;
    if (ot.tutma) ot.birak();
    let dx = e.x - ot.el.x;
    let dy = e.y - ot.el.y;
    const L = Math.hypot(dx, dy) || 1;
    dx /= L;
    dy /= L;
    const b = this.boy();
    // önce elimin 2,5 el boyu gerisine gel, sonra hızla elimin 1,5 el boyu ötesine geç
    this.git(e.x - dx * 2.5 * b, e.y - dy * 2.5 * b, 6, () => {
      const e2 = this.benimElim();
      let ux = e2.x - ot.el.x;
      let uy = e2.y - ot.el.y;
      const L2 = Math.hypot(ux, uy) || 1;
      ux /= L2;
      uy /= L2;
      this.git(e2.x + ux * 1.5 * b, e2.y + uy * 1.5 * b, AYARLAR.eller.carpmaHizi * 1.8);
    });
  }
}

void grupOrtasi;
