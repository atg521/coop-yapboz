// Muz kabuğu. Görüntü kodla çizilmez: Teh_Bucket'ın "Banana" modelinin kabuğundan (OpenGameArt, CC0) basılmış
// tek kare (assets/canli/muz.png, araclar/muz-bas.py), masaya neredeyse yukarıdan bakış. Kabuklar durumdan
// (d.muzlar) çizilir, her biri kendi açısıyla. Konunca yavaşça belirir; el kayınca kabuk biraz kayıp kaybolur.

import { AYARLAR } from '../ayarlar.js';

const MZ = AYARLAR.muz;
let resim = null;
let golge = null;
let yukleniyor = false;

function yukle() {
  if (resim || yukleniyor || typeof Image === 'undefined') return;
  yukleniyor = true;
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
  im.onerror = () => {
    yukleniyor = false;
  };
  im.src = 'assets/canli/muz.png';
}

export function muzHazir() {
  yukle();
  return !!(resim && golge);
}

export class MuzGorunumu {
  constructor() {
    this.gelis = new Map(); // no -> bu ekranda konduğu an
    this.gidenler = []; // { x, y, a, bas, dx, dy }
    yukle();
  }

  olay(o, simdi) {
    if (o.h === 'koy') this.gelis.set(o.no, simdi);
    else if (o.h === 'kaydi' && o.k) {
      // kabuk elin gidişi yönünde biraz kayar, solar
      const l = Math.hypot(o.x - o.x0, o.y - o.y0) || 1;
      this.gidenler.push({ ...o.k, bas: simdi, dx: (o.x - o.x0) / l, dy: (o.y - o.y0) / l });
    }
  }

  tek(ctx, kam, s, k, alfa, ox = 0, oy = 0) {
    const L = MZ.boy * s * kam.k;
    const k2 = L / resim.width;
    const w = resim.width * k2;
    const h = resim.height * k2;
    const x = (k.x + ox) * kam.k + kam.ox;
    const y = (k.y + oy) * kam.k + kam.oy;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(k.a || 0);
    ctx.globalAlpha = alfa * 0.22;
    ctx.drawImage(golge, -w / 2 + L * 0.03, -h / 2 + L * 0.05, w, h);
    ctx.globalAlpha = alfa;
    ctx.drawImage(resim, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  ciz(ctx, kam, d, simdi) {
    if (!muzHazir() || !d.yapboz) return;
    const s = d.yapboz.s;
    for (const [no, k] of Object.entries(d.muzlar || {})) {
      const g = this.gelis.get(Number(no));
      const alfa = g === undefined ? 1 : Math.min(1, (simdi - g) / 300);
      this.tek(ctx, kam, s, k, alfa);
    }
    this.gidenler = this.gidenler.filter((k) => simdi - k.bas < 500);
    for (const k of this.gidenler) {
      const t = (simdi - k.bas) / 500;
      const u = 0.8 * s * (1 - (1 - t) * (1 - t));
      this.tek(ctx, kam, s, k, 1 - t, k.dx * u, k.dy * u);
    }
  }
}
