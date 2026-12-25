// Canlı el: modeli yükler, her oyuncunun eli için hareketi tutar ve çizer. Elin üstündeki küçük
// çizimler (uyuyan elin "z" yazıları, yorgun elin teri, tıkırdatma çizgileri, avuçta saklı parça)
// de burada, elin eklemlerinin ekrandaki yerine göre çizilir.

import { AYARLAR } from '../../ayarlar.js';
import { glbOku } from './model.js';
import { CanliElHareketi, ayarDuzelt } from './hareket.js';
import { elDonusumu } from './donusum.js';
import { CanliElCizici } from './cizici.js';
import { objOku, yuzukYap } from './yuzuk.js';

export class CanliEller {
  constructor(model, cizici) {
    this.model = model;
    this.cizici = cizici;
    this.hareketler = new Map();
    this.donmalar = new Map(); // oid -> vuruş anı donması
    this.sonYer = new Map(); // oid -> elin bir önceki karedeki (kaydırılmamış) yeri
    this.ayar = ayarDuzelt({});
  }

  static async yukle(url = 'assets/el/el-sag.glb') {
    const r = await fetch(url);
    if (!r.ok) throw new Error('el modeli yüklenemedi');
    const model = glbOku(await r.arrayBuffer());
    // yüzük modeli: yoksa yüzük çizilmez, el yine çalışır
    let yuzuk = null;
    try {
      const ry = await fetch('assets/el/yuzuk-paul-wortmann.obj');
      if (ry.ok) yuzuk = yuzukYap(model, objOku(await ry.text()));
    } catch {
      yuzuk = null;
    }
    const cizici = new CanliElCizici(model, yuzuk);
    if (!cizici.hazir) throw new Error('WebGL yok');
    return new CanliEller(model, cizici);
  }

  get hazir() {
    return !!(this.cizici && this.cizici.hazir);
  }

  ayarla(a) {
    this.ayar = ayarDuzelt(a);
    for (const h of this.hareketler.values()) h.ayar = this.ayar;
  }

  hareket(oid) {
    let h = this.hareketler.get(oid);
    if (!h) {
      h = new CanliElHareketi();
      h.ayar = this.ayar;
      this.hareketler.set(oid, h);
    }
    return h;
  }

  vur(oid, dx, dy, u) {
    this.hareket(oid).vur(dx, dy, u);
  }

  dondur(oid, aci) {
    this.hareket(oid).dondur(aci);
  }

  // Vuruş anı (hitstop): el bas'tan sure ms boyunca olduğu yerde donar; titre > 0 ise vuruş yönünde
  // hızla titrer (el boyunun titre katı kadar, giderek söner). Sonra kaldığı yerden devam eder.
  // durdur false ise el hareketine devam eder, yalnız titrer.
  donma(oid, bas, sure, titre = 0, dx = 1, dy = 0, durdur = true) {
    const L = Math.hypot(dx, dy) || 1;
    this.donmalar.set(oid, { bas, bitis: bas + sure, titre, dx: dx / L, dy: dy / L, durdur });
  }

  // g: { x, y, ileri, poz, u, renk, saydam, tutuyor, dt, yorgun, sakli }
  ciz(ctx, oid, g) {
    const h = this.hareket(oid);
    const u = g.u;
    let { x, y } = g;
    const simdi = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dn = this.donmalar.get(oid);
    if (dn && simdi >= dn.bitis) this.donmalar.delete(oid);
    const donuk = dn && simdi >= dn.bas && simdi < dn.bitis;
    const yorgun = g.yorgun || 0;
    if (yorgun > 0) {
      // yorgun el hızlı, giderek büyüyen titreme
      const gen = (0.025 + 0.06 * yorgun) * u;
      x += Math.sin(h.zaman * 0.083) * gen;
      y += Math.cos(h.zaman * 0.071) * gen * 0.8;
    }
    if (!donuk || !dn.durdur) h.adim(g.dt, { ...g, x, y });
    let hal = h.hal();
    // İki boş el ekranda iç içe girmez: uçları el boyunun ayriDur katından yakınsa her biri farkın
    // yarısı kadar öbüründen uzakta çizilir (öbürünün bir önceki karedeki yeri). Yalnız görüntü;
    // elin kendi yayı ve değme denetimi kaydırılmamış yeri kullanır. Parça tutan, el ele tutuşan ayrılmaz.
    const ham = { x: hal.x, y: hal.y };
    if (g.ayri) {
      const enAz = (AYARLAR.eller.ayriDur || 0) * u;
      let ox = 0;
      let oy = 0;
      for (const [b, s] of this.sonYer) {
        if (b === oid || !s.ayri || simdi - s.an > 200) continue;
        let dx = ham.x - s.x;
        let dy = ham.y - s.y;
        let L = Math.hypot(dx, dy);
        if (L >= enAz) continue;
        if (L < 1e-3) {
          dx = oid < b ? -1 : 1;
          dy = 0;
          L = 1;
        }
        const k = (enAz - Math.hypot(ham.x - s.x, ham.y - s.y)) / 2 / L;
        ox += dx * k;
        oy += dy * k;
      }
      if (ox || oy) hal = { ...hal, x: hal.x + ox, y: hal.y + oy };
    }
    this.sonYer.set(oid, { x: ham.x, y: ham.y, ayri: !!g.ayri, an: simdi });
    if (donuk && dn.titre > 0) {
      // 30 Hz titreme, donma boyunca söner
      const t = simdi - dn.bas;
      const k = 1 - t / (dn.bitis - dn.bas);
      const s = Math.sin((t / 1000) * Math.PI * 2 * 30) * dn.titre * u * k;
      hal = { ...hal, x: hal.x + dn.dx * s, y: hal.y + dn.dy * s };
    }
    const d = elDonusumu(this.model, hal, h.parmakPozu(), u);
    this.son = { oid, hal, enAz: d.enAltYuk };
    const ekran = (ad) => {
      const p = d.nokta(ad);
      return [hal.x + p[0], hal.y + p[1]];
    };
    const bilek = ekran('wrist');
    const orta = ekran('middle-finger-phalanx-proximal');
    const avuc = [(bilek[0] + orta[0] * 2) / 3, (bilek[1] + orta[1] * 2) / 3];
    const saydam = g.saydam ?? 1;
    ctx.save();
    ctx.globalAlpha = saydam;
    // avuçta saklı parça: elin altında, başparmak yanından bir köşesi görünür
    if (g.sakli) {
      const bas = ekran('thumb-phalanx-proximal');
      const px = avuc[0] * 0.55 + bas[0] * 0.45;
      const py = avuc[1] * 0.55 + bas[1] * 0.45;
      g.sakli.ciz(ctx, px, py, hal.yaw + 0.6, u * 0.62);
    }
    ctx.restore();
    const cizildi = this.cizici.ciz(ctx, d, { x: hal.x, y: hal.y, u, renk: g.renk, saydam, yuzuk: g.yuzuk });
    if (!cizildi) return false;
    ctx.save();
    ctx.globalAlpha = saydam;
    if (!AYARLAR.cizimEfektleri) {
      ctx.restore();
      return true;
    }
    if (h.tik) this.tikCiz(ctx, ekran(`${h.tik.parmak}-finger-tip`), ekran(`${h.tik.parmak}-finger-phalanx-intermediate`), h.tik.k, u);
    if (yorgun > 0) this.terCiz(ctx, avuc, bilek, h.zaman, yorgun, u, saydam);
    if (g.poz === 'uyuyan' && h.zaman - h.pozZamani > 400) this.zCiz(ctx, avuc, h.zaman, u, saydam);
    ctx.restore();
    return true;
  }

  // tıkırdatma: inen parmağın ucunun önünde kısa iki çizgi
  tikCiz(ctx, uc, eklem, k, u) {
    let fx = uc[0] - eklem[0];
    let fy = uc[1] - eklem[1];
    const L = Math.hypot(fx, fy) || 1;
    fx /= L;
    fy /= L;
    const yx = -fy;
    const yy = fx;
    ctx.globalAlpha *= 0.75 * (1 - k);
    ctx.strokeStyle = '#5c3428';
    ctx.lineWidth = Math.max(1.2, u * 0.03);
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      const ax = uc[0] + fx * 0.05 * u + yx * s * 0.07 * u;
      const ay = uc[1] + fy * 0.05 * u + yy * s * 0.07 * u;
      ctx.beginPath();
      ctx.moveTo(ax + fx * 0.03 * u, ay + fy * 0.03 * u);
      ctx.lineTo(ax + fx * 0.12 * u + yx * s * 0.04 * u, ay + fy * 0.12 * u + yy * s * 0.04 * u);
      ctx.stroke();
    }
  }

  // yorgunluk: elin sırtından süzülen ter damlaları
  terCiz(ctx, avuc, bilek, zaman, yorgun, u, saydam) {
    const mx = avuc[0] * 0.6 + bilek[0] * 0.4;
    const my = avuc[1] * 0.6 + bilek[1] * 0.4;
    for (let j = 0; j < 2; j++) {
      const f = (((zaman / 900 + j * 0.5) % 1) + 1) % 1;
      const r = u * (0.1 + 0.05 * yorgun);
      const dx = mx + (j ? -1 : 1) * u * 0.42;
      const dy = my - u * 0.2 + f * u * 0.35;
      ctx.globalAlpha = saydam * Math.min(1, (1 - f) * 1.5);
      ctx.beginPath();
      ctx.moveTo(dx, dy - r * 1.9);
      ctx.bezierCurveTo(dx + r * 0.9, dy - r * 0.6, dx + r, dy + r * 0.2, dx, dy + r);
      ctx.bezierCurveTo(dx - r, dy + r * 0.2, dx - r * 0.9, dy - r * 0.6, dx, dy - r * 1.9);
      ctx.fillStyle = '#9fd6f5';
      ctx.fill();
      ctx.strokeStyle = '#3b7fa8';
      ctx.lineWidth = Math.max(1, u * 0.02);
      ctx.stroke();
    }
  }

  // uyku: elin yanından yükselen "z" harfleri (ekranda hep yukarı doğru)
  zCiz(ctx, avuc, zaman, u, saydam) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (let j = 0; j < 3; j++) {
      const f = (((zaman / 2600 + j / 3) % 1) + 1) % 1;
      const boy = Math.round(u * (0.32 + 0.22 * f));
      ctx.globalAlpha = saydam * 0.95 * Math.min(1, Math.sin(f * Math.PI) * 1.6);
      ctx.font = `bold ${boy}px sans-serif`;
      const zx = avuc[0] + u * (0.45 + 0.35 * f) + Math.sin(f * 6) * u * 0.05;
      const zy = avuc[1] - u * (0.25 + 0.75 * f);
      ctx.strokeStyle = 'rgba(255,250,240,0.9)';
      ctx.lineWidth = Math.max(2, boy * 0.16);
      ctx.strokeText('z', zx, zy);
      ctx.fillStyle = '#3a2a22';
      ctx.fillText('z', zx, zy);
    }
  }

  // testler ve kare dizisi için: ucun çizildiği yer
  uc(oid) {
    const h = this.hareketler.get(oid);
    return h ? h.hal() : null;
  }
}
