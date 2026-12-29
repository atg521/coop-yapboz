// Kelebek (kral kelebeği), yukarıdan bakış. Görüntü kodla çizilmez: Čestmír Dammer'in animasyonlu
// "Butterfly" modelinden (OpenGameArt, CC0) yukarıdan basılmış kareler (assets/canli/kelebek.png,
// araclar/kelebek-bas.py). 10 kare kanat çırpma, 2 kare konmuş (kanat açık, kanat kapalı).
// Hareket sinekle aynı olaylarla gelir (gel, uc, kac, git); yolu SinekGorunumu hesaplar. Kelebek yürümez,
// vurulmaz; konunca kanatlarını ara ara yavaşça açıp kapar. Uçarken gölgesi masaya düşer.
// Ele konma ('kon' olayı): kelebek bir elin sırtına ya da işaret parmağına uçar ve orada durur; el
// giderse elle gider. Yer her ekranda o elin bu karede çizildiği yerden alınır, iki ekranda da aynı eldedir.
// Ele konmuşken ve havadayken ellerin üstünde çizilir, masadayken ellerin altında.

import { SinekGorunumu } from './sinek.js';
import { AYARLAR } from '../ayarlar.js';

// a'dan b'ye en kısa açı farkı
function aciFarki(a, b) {
  let f = (b - a) % (Math.PI * 2);
  if (f > Math.PI) f -= Math.PI * 2;
  if (f < -Math.PI) f += Math.PI * 2;
  return f;
}

let resim = null;
let golge = null; // aynı kareler, tamamen koyu (gölge için)
let bilgi = null;
let yukleniyor = false;

function yukle() {
  if (resim || yukleniyor || typeof Image === 'undefined') return;
  yukleniyor = true;
  fetch('assets/canli/kelebek.json')
    .then((r) => r.json())
    .then((j) => {
      bilgi = j;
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
        golge = c;
        resim = im;
      };
      im.src = 'assets/canli/kelebek.png';
    })
    .catch(() => {
      yukleniyor = false;
    });
}

export function kelebekHazir() {
  yukle();
  return !!(resim && golge && bilgi);
}

const KONMA = () => AYARLAR.sinek.konma || {};

export class KelebekGorunumu extends SinekGorunumu {
  constructor() {
    super();
    this.el = null; // konduğu (ya da konmak için uçtuğu) elin oyuncusu
    this.sonCizilen = null; // son karede çizildiği yer (dünya), kalkış oradan başlar
    yukle();
  }

  olay(o, simdi) {
    // elden kalkış ya da elden gidiş: host elin yerini kabaca bilir; görüntüde kelebeğin çizildiği yerden başlar
    if (this.el !== null && o.h !== 'kon' && this.sonCizilen) {
      o = { ...o, x0: this.sonCizilen.x, y0: this.sonCizilen.y };
      this.kalkis = simdi; // elden kalktı: boyu yavaşça masadaki boyuna döner
    }
    this.el = o.h === 'kon' ? o.o : null;
    if (o.h === 'kon') this.konBas = this.sonCizilen ? { ...this.sonCizilen } : { x: o.x0, y: o.y0, h: 0 };
    super.olay(o, simdi);
  }

  // ele uçuş ve elde duruş: hedef elin şimdiki yeri (ekran px -> dünya)
  elDurumu(simdi, kam, elNokta) {
    const a = this.ad;
    const n = elNokta && elNokta(this.el);
    const parmakta = a.yer === 1;
    let hx = a.x;
    let hy = a.y;
    let hyon = this.yon;
    if (n) {
      const p = parmakta ? n.parmak : n.sirt;
      hx = (p[0] - kam.ox) / kam.k;
      hy = (p[1] - kam.oy) / kam.k;
      // parmakta: parmak boyunca, baş uca doğru; sırtta: elin ileri yönüne göre biraz yan
      hyon = (parmakta ? n.parmakYon : n.ileri) + (a.aci || 0);
    }
    const gecen = simdi - this.bas;
    const t = a.sure > 0 ? Math.min(1, gecen / a.sure) : 1;
    if (t >= 1) return { x: hx, y: hy, h: 0, yon: hyon, is: 'dur', t: gecen - a.sure, elde: 1 };
    const b = this.konBas || { x: a.x0, y: a.y0 };
    const e = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
    const dx = hx - b.x;
    const dy = hy - b.y;
    const L = Math.hypot(dx, dy);
    const nx = L ? -dy / L : 0;
    const ny = L ? dx / L : 0;
    const kavis = Math.sin(t * Math.PI) * L * 0.15;
    const titrek = Math.sin(gecen * 0.09) * L * 0.012;
    const x = b.x + dx * e + nx * (kavis + titrek);
    const y = b.y + dy * e + ny * (kavis + titrek);
    // sonda yumuşakça iner, yönü elin yönüne döner
    const h = Math.min(1, Math.sin(t * Math.PI) * 2.2, (1 - t) * 4);
    const ucusYon = Math.atan2(dy, dx);
    const k = Math.max(0, (t - 0.8) / 0.2);
    return { x, y, h, yon: ucusYon + aciFarki(ucusYon, hyon) * k, is: t > 0.92 ? 'dur' : 'uc', t: gecen, elde: k };
  }

  // hangi kare: uçarken hızlı çırpma; konmuşken çoğunlukla açık, 3,2 sn'de bir yavaşça kapanıp açılır
  kare(d) {
    if (d.is === 'uc') {
      const k = Math.floor(((d.t % 330) / 330) * 10);
      return bilgi.ucus[k];
    }
    const f = d.t % 3200;
    if (f < 2300) return bilgi.konmus[0];
    // yavaş çırpma: açık -> kapalı -> açık (çırpma karelerinin yarısı, yavaş)
    const k = Math.min(9, Math.floor(((f - 2300) / 900) * 10));
    return bilgi.ucus[k];
  }

  // kam: dünya -> ekran; L: kanat açıklığı (px). katman: 'alt' (ellerin altı) ya da 'ust' (ellerin üstü);
  // ele konmuşken ve havadayken üstte çizilir. elNokta(oid): elin çizildiği noktalar. u: el boyu (px)
  ciz(ctx, kam, L, simdi, katman = 'alt', elNokta = null, u = 0) {
    if (!kelebekHazir()) return;
    const d = this.el !== null && this.ad && this.ad.h === 'kon' ? this.elDurumu(simdi, kam, elNokta) : this.durum(simdi);
    if (!d) return;
    const ustte = this.el !== null || d.h > 0.25;
    if ((katman === 'ust') !== ustte) return;
    this.sonCizilen = { x: d.x, y: d.y, h: d.h };
    // elde: el boyuna göre (gerçek boyda kelebek), uçarken masadaki boydan ona geçer
    const elL = u * (KONMA().boy || 0.75);
    if (d.elde && u) L = L + (elL - L) * d.elde;
    else if (this.kalkis !== undefined && u) {
      const k = Math.min(1, (simdi - this.kalkis) / 700);
      L = elL + (L - elL) * k * k * (3 - 2 * k);
    }
    const x = d.x * kam.k + kam.ox;
    const y = d.y * kam.k + kam.oy;
    const W = bilgi.kareGen;
    const H = bilgi.kareYuk;
    const s = (L / W) * (1 + 0.12 * d.h); // havadayken biraz büyük (göze yakın)
    const k = this.kare(d);
    // resimde baş aşağı bakıyor (+y); yön açısına çevir
    this.sonYon = d.yon;
    const a = d.yon - Math.PI / 2;
    const ciz = (kaynak, dx, dy) => {
      ctx.save();
      ctx.translate(x + dx, y + dy);
      ctx.rotate(a);
      ctx.scale(s, s);
      ctx.drawImage(kaynak, k * W, 0, W, H, -W / 2, -H * bilgi.govdeY, W, H);
      ctx.restore();
    };
    // gölge: aynı kare, koyu ve saydam, ışığın tersine (sol üstten ışık), yükseldikçe uzakta ve soluk
    ctx.save();
    ctx.globalAlpha = 0.22 * (1 - 0.45 * d.h);
    const go = L * (d.elde ? 0.05 : 0.06 + 0.5 * d.h);
    ciz(golge, go * 0.8, go);
    ctx.restore();
    ciz(resim, 0, 0);
  }
}

// Tek bir kelebek karesi (başka yerlerde serbest uçan kelebekler için): (x, y) ekran px, yon baş yönü,
// L kanat açıklığı (px), h yükseklik (0-1, gölge uzaklığı), t uçuş süresi (ms, kanat çırpma karesi)
export function kelebekCiz(ctx, x, y, yon, L, h, t) {
  if (!kelebekHazir()) return;
  const W = bilgi.kareGen;
  const H = bilgi.kareYuk;
  const s = (L / W) * (1 + 0.12 * h);
  const k = bilgi.ucus[Math.floor(((t % 330) / 330) * 10)];
  const a = yon - Math.PI / 2;
  const ciz = (kaynak, dx, dy) => {
    ctx.save();
    ctx.translate(x + dx, y + dy);
    ctx.rotate(a);
    ctx.scale(s, s);
    ctx.drawImage(kaynak, k * W, 0, W, H, -W / 2, -H * bilgi.govdeY, W, H);
    ctx.restore();
  };
  ctx.save();
  ctx.globalAlpha = 0.22 * (1 - 0.45 * h);
  const go = L * (0.06 + 0.5 * h);
  ciz(golge, go * 0.8, go);
  ctx.restore();
  ciz(resim, 0, 0);
}
