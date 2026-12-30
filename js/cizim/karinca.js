// Karınca, yukarıdan bakış. Görüntü kodla çizilmez: mujtaba-io'nun animasyonlu "Ant" modelinden (OpenGameArt,
// CC0) yukarıdan basılmış 9 yürüme karesi (assets/canli/karinca.png, araclar/karinca-bas.py).
// Hareket sinekle aynı olaylarla gelir (gel, yuru, kac, git); karınca hiç uçmaz, hepsini yürüyerek yapar.
// Bacaklar aldığı yola göre adım atar (yerinde sayıp kaymaz); dururken bacaklar durur.
// Ele tırmanma ('kon' olayı): karınca kıpırdamayan ele yürür, işaret parmağının ucundan tırmanır, elin
// üstünde parmak ucuyla el sırtı arasında yavaşça gidip gelir; el giderse elle gider. Elin yeri her ekranda
// o elin bu karede çizildiği yerden alınır. Eldeyken ellerin üstünde çizilir, masadayken altında.
// Karınca hiç ezilmez: el yaklaşınca kaçar (host), elin altında kalmaz.

import { SinekGorunumu } from './sinek.js';
import { AYARLAR } from '../ayarlar.js';

// Yürüyen konuklar aynı kodla çizilir; her türün kendi kare dosyası var: assets/canli/<ad>.png + <ad>.json.
// Uğur böceği: Henry Luo'nun PolyAnimal "Seven-spot ladybird" modelinden (MIT) basılmış 11 yürüme karesi
// (assets/canli/ugur.png, araclar/ugur-bas.py).
const kaynaklar = new Map(); // ad -> { resim, golge, bilgi, yukleniyor }

function yukle(ad) {
  let k = kaynaklar.get(ad);
  if (!k) kaynaklar.set(ad, (k = { resim: null, golge: null, bilgi: null, yukleniyor: false }));
  if (k.resim || k.yukleniyor || typeof Image === 'undefined') return k;
  k.yukleniyor = true;
  fetch(`assets/canli/${ad}.json`)
    .then((r) => r.json())
    .then((j) => {
      k.bilgi = j;
      const im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas');
        c.width = im.width;
        c.height = im.height;
        const g = c.getContext('2d');
        g.drawImage(im, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = '#000';
        g.fillRect(0, 0, c.width, c.height);
        k.golge = c;
        k.resim = im;
      };
      im.src = `assets/canli/${ad}.png`;
    })
    .catch(() => {
      k.yukleniyor = false;
    });
  return k;
}

export function karincaHazir(ad = 'karinca') {
  const k = yukle(ad);
  return !!(k.resim && k.golge && k.bilgi);
}

export class KarincaGorunumu extends SinekGorunumu {
  constructor(tur = 'karinca') {
    super();
    this.tur = tur;
    this.yol = 0; // toplam yürünen yol (dünya birimi), adım karesi buna göre
    this.sonYer = null;
    this.el = null; // tırmandığı (ya da tırmanmak için yürüdüğü) elin oyuncusu
    this.sonCizilen = null;
    yukle(tur);
  }

  olay(o, simdi) {
    // elden iniş: karıncanın çizildiği yerden başlar
    if (this.el !== null && o.h !== 'kon' && this.sonCizilen) {
      o = { ...o, x0: this.sonCizilen.x, y0: this.sonCizilen.y };
      this.inis = simdi;
    }
    this.el = o.h === 'kon' ? o.o : null;
    if (o.h === 'kon') this.konBas = this.sonCizilen ? { ...this.sonCizilen } : { x: o.x0, y: o.y0 };
    super.olay(o, simdi);
  }

  // ele yürüyüş, parmaktan tırmanış ve elde gezinme. elde: 0 masada, 1 elin üstünde
  elDurumu(simdi, kam, elNokta) {
    const a = this.ad;
    const n = elNokta && elNokta(this.el);
    const dunya = (p) => ({ x: (p[0] - kam.ox) / kam.k, y: (p[1] - kam.oy) / kam.k });
    const uc = n ? dunya(n.uc || n.parmak) : { x: a.x, y: a.y };
    const sirt = n ? dunya(n.sirt) : uc;
    const gecen = simdi - this.bas;
    const yurume = Math.max(1, a.sure - 600); // son 600 ms: parmağa tırmanma
    const b = this.konBas || { x: a.x0, y: a.y0 };
    if (gecen < yurume) {
      // parmak ucunun biraz önüne yürür
      const t = gecen / yurume;
      const e = t < 0.1 ? (t * t) / 0.18 : t > 0.9 ? 1 - ((1 - t) * (1 - t)) / 0.18 : (t - 0.05) / 0.9;
      const dx = uc.x - b.x;
      const dy = uc.y - b.y;
      return { x: b.x + dx * e, y: b.y + dy * e, h: 0, yon: Math.atan2(dy, dx), is: 'yuru', t: gecen, elde: 0 };
    }
    // elin üstünde: parmak ucundan el sırtına doğru yavaşça gider gelir
    const g = gecen - yurume;
    const tirman = Math.min(1, g / 600);
    const s = tirman < 1 ? 0.15 * tirman : 0.15 + 0.85 * (0.5 - 0.5 * Math.cos(((g - 600) / 5200) * Math.PI * 2 + 0));
    const x = uc.x + (sirt.x - uc.x) * s;
    const y = uc.y + (sirt.y - uc.y) * s;
    // yürüdüğü yöne bakar (sırta giderken sırta, dönerken parmağa)
    const ileri = Math.sin(((g - 600) / 5200) * Math.PI * 2) >= 0 || tirman < 1;
    const yon = ileri ? Math.atan2(sirt.y - uc.y, sirt.x - uc.x) : Math.atan2(uc.y - sirt.y, uc.x - sirt.x);
    return { x, y, h: 0, yon, is: 'yuru', t: gecen, elde: tirman };
  }

  // her hareket düz bir yürüyüş; başta ve sonda kısa hızlanma/yavaşlama
  durum(simdi) {
    const a = this.ad;
    if (!a) return null;
    const gecen = simdi - this.bas;
    const t = a.sure > 0 ? Math.min(1, gecen / a.sure) : 1;
    const dx = a.x - a.x0;
    const dy = a.y - a.y0;
    if (t < 1) {
      const r = 0.12;
      const e = t < r ? (t * t) / (2 * r * (1 - r)) : t > 1 - r ? 1 - ((1 - t) * (1 - t)) / (2 * r * (1 - r)) : (t - r / 2) / (1 - r);
      return { x: a.x0 + dx * e, y: a.y0 + dy * e, h: 0, yon: this.yon, is: 'yuru', t: gecen };
    }
    if (a.h === 'git') return null;
    return { x: a.x, y: a.y, h: 0, yon: this.yon, is: 'dur', t: gecen - a.sure };
  }

  // hangi kare: bir adım döngüsü karenin boyunun yarısı kadar yolda
  kare(bilgi, L) {
    const n = bilgi.yuru.length;
    return bilgi.yuru[Math.floor((this.yol / (0.5 * L)) * n) % n];
  }

  // kam: dünya -> ekran; L: karenin boyu (px). katman: 'alt' ya da 'ust' (elin üstündeyken);
  // elNokta(oid): elin çizildiği noktalar; u: el boyu (px)
  ciz(ctx, kam, L, simdi, katman = 'alt', elNokta = null, u = 0) {
    if (!karincaHazir(this.tur)) return;
    const { resim, golge, bilgi } = kaynaklar.get(this.tur);
    const d = this.el !== null && this.ad && this.ad.h === 'kon' ? this.elDurumu(simdi, kam, elNokta) : this.durum(simdi);
    if (!d) return;
    if ((katman === 'ust') !== !!(d.elde > 0)) return;
    this.sonCizilen = { x: d.x, y: d.y };
    // elde: el boyuna göre küçük; elden inerken yavaşça masadaki boyuna döner
    const tr = AYARLAR.sinek.turler && AYARLAR.sinek.turler[this.tur];
    const elL = u * ((tr && tr.elBoy) || 0.32);
    if (u && d.elde > 0) L = L + (elL - L) * d.elde;
    else if (u && this.inis !== undefined) {
      const k = Math.min(1, (simdi - this.inis) / 500);
      L = elL + (L - elL) * k;
    }
    if (this.sonYer) this.yol += Math.hypot(d.x - this.sonYer.x, d.y - this.sonYer.y) * kam.k;
    this.sonYer = { x: d.x, y: d.y };
    const x = d.x * kam.k + kam.ox;
    const y = d.y * kam.k + kam.oy;
    const W = bilgi.kareGen;
    const H = bilgi.kareYuk;
    const s = L / H;
    const k = this.kare(bilgi, L, simdi);
    const a = d.yon - Math.PI / 2; // resimde baş aşağı (+y)
    const ciz = (kaynak, ox, oy) => {
      ctx.save();
      ctx.translate(x + ox, y + oy);
      ctx.rotate(a);
      ctx.scale(s, s);
      ctx.drawImage(kaynak, k * W, 0, W, H, -W / 2, -H * bilgi.govdeY, W, H);
      ctx.restore();
    };
    ctx.save();
    ctx.globalAlpha = 0.25;
    ciz(golge, L * 0.035, L * 0.045);
    ctx.restore();
    ciz(resim, 0, 0);
  }
}

// Uğur böceği: karınca gibi yürür, kaçar, kıpırdamayan ele çıkar; görüntüsü kendi karelerinden.
export class UgurGorunumu extends KarincaGorunumu {
  constructor() {
    super('ugur');
  }
}

// Kaplumbağa: Henry Luo'nun PolyAnimal "Greek tortoise" modelinden (MIT) basılmış 12 yürüme ve 7 kabuğa çekilme
// karesi (assets/canli/kaplumbaga.png, araclar/kaplumbaga-bas.py). Çok ağır yürür, kaçmaz, ele çıkmaz:
// el yaklaşınca ('saklan') başını ve bacaklarını kabuğuna çeker, eller uzaklaşınca ('cik') geri çıkar.
export class KaplumbagaGorunumu extends KarincaGorunumu {
  constructor() {
    super('kaplumbaga');
  }

  // muz kabuğunda kayış: kabuğuna çekilmiş, yavaşlayarak kayar ve döner
  durum(simdi) {
    const a = this.ad;
    if (a && a.h === 'kay') {
      const t = Math.min(1, (simdi - this.bas) / Math.max(1, a.sure));
      const e = 1 - (1 - t) * (1 - t);
      if (this.kayYon === undefined || this.kayBas !== this.bas) {
        this.kayBas = this.bas;
        this.kayYon = this.yon;
      }
      const yon = this.kayYon + (a.don || 1) * e * Math.PI * 3;
      if (t >= 1) this.yon = yon;
      return { x: a.x0 + (a.x - a.x0) * e, y: a.y0 + (a.y - a.y0) * e, h: 0, yon, is: 'dur', t: simdi - this.bas };
    }
    return super.durum(simdi);
  }

  kare(bilgi, L, simdi) {
    const a = this.ad;
    const c = bilgi.cekil;
    if (a && c && c.length && a.h === 'kay') return c[c.length - 1];
    if (a && c && c.length && (a.h === 'saklan' || a.h === 'cik')) {
      const tr = AYARLAR.sinek.turler.kaplumbaga;
      const gecen = simdi - this.bas;
      const t = a.h === 'saklan' ? Math.min(1, gecen / ((tr && tr.cekilSure) || 700)) : 1 - Math.min(1, gecen / Math.max(1, a.sure));
      return c[Math.round(t * (c.length - 1))];
    }
    return super.kare(bilgi, L, simdi);
  }
}
