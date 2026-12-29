// Top (gülle topu). Görüntü kodla çizilmez: JamesWhite'ın "Ship Cannon" modelinden (OpenGameArt, CC0) basılmış
// tek kare (assets/canli/top.png, araclar/top-bas.py), masaya neredeyse yukarıdan bakış, namlu sağa bakar; oyunda
// baktığı yöne döndürülür. Gelince belirir, nişan alırken yavaşça döner, ateşleyince bir an geri teper, giderken solar.

import { AYARLAR } from '../ayarlar.js';
import { ordekTekCiz } from './ordek.js';

const TP = AYARLAR.top;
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
  im.src = 'assets/canli/top.png';
}

export function topHazir() {
  yukle();
  return !!(resim && golge);
}

// iki açı arasında en kısa yoldan
function aciAra(a, b, u) {
  let f = b - a;
  while (f > Math.PI) f -= Math.PI * 2;
  while (f < -Math.PI) f += Math.PI * 2;
  return a + f * u;
}

export class TopGorunumu {
  constructor() {
    this.yer = null;
    this.a = 0;
    this.hedefA = 0;
    this.gel = null;
    this.git = null;
    this.tepme = null;
    this.son = null;
    yukle();
  }

  olay(o, simdi) {
    if (o.h === 'gel') {
      this.yer = { x: o.x, y: o.y };
      this.a = this.hedefA = o.a;
      this.gel = { bas: simdi, sure: o.sure };
      this.git = null;
    } else if (o.h === 'git') this.git = { bas: simdi, sure: o.sure };
    else if (o.h === 'ordekAt') {
      this.hedefA = o.a;
      this.tepme = { bas: simdi, sure: 260 };
      this.ucan = { ...o, bas: simdi };
    } else if (o.h === 'atis' || o.h === 'el') {
      this.hedefA = o.a;
      this.tepme = { bas: simdi, sure: 260 };
    }
  }

  bitti(simdi) {
    return (!this.yer || (this.git && simdi - this.git.bas >= this.git.sure)) && !this.ucan;
  }

  // topun ateşlediği lastik ördek havada (ellerin üstünde): kavis çizerek uçar, döner, inince masadaki ördeğe geçer
  ucanCiz(ctx, kam, s, simdi) {
    const u = this.ucan;
    if (!u) return;
    const t = (simdi - u.bas) / u.sure;
    if (t >= 1) {
      this.ucan = null;
      return;
    }
    const L = AYARLAR.ordek.boy * s * kam.k;
    const x = (u.x0 + (u.x - u.x0) * t) * kam.k + kam.ox;
    const y = (u.y0 + (u.y - u.y0) * t) * kam.k + kam.oy;
    const yuk = Math.sin(t * Math.PI) * L * 2.2;
    ordekTekCiz(ctx, x, y, L * (1 + 0.25 * Math.sin(t * Math.PI)), 1, Math.cos(u.a) < 0, t * Math.PI * 3, yuk);
  }

  ciz(ctx, kam, s, simdi) {
    if (!topHazir() || this.bitti(simdi)) return;
    const dt = this.son === null ? 16 : Math.min(100, simdi - this.son);
    this.son = simdi;
    this.a = aciAra(this.a, this.hedefA, 1 - Math.exp(-dt / 60));
    let alfa = 1;
    if (this.gel) {
      const t = (simdi - this.gel.bas) / this.gel.sure;
      if (t >= 1) this.gel = null;
      else alfa = t;
    }
    if (this.git) alfa = Math.max(0, 1 - (simdi - this.git.bas) / this.git.sure);
    let geri = 0;
    if (this.tepme) {
      const t = (simdi - this.tepme.bas) / this.tepme.sure;
      if (t >= 1) this.tepme = null;
      else geri = 0.18 * s * (t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8);
    }
    const L = TP.boy * s * kam.k;
    const k = L / resim.width;
    const w = resim.width * k;
    const h = resim.height * k;
    const x = (this.yer.x - Math.cos(this.a) * geri) * kam.k + kam.ox;
    const y = (this.yer.y - Math.sin(this.a) * geri) * kam.k + kam.oy;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.a);
    ctx.globalAlpha = alfa * 0.22;
    ctx.drawImage(golge, -w / 2 + L * 0.02, -h / 2 + L * 0.04, w, h);
    ctx.globalAlpha = alfa;
    ctx.drawImage(resim, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}
