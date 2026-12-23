// Masa, tahta, parçalar ve eller. Sadece Canvas 2D.

import { ElAnimasyon, KolCapasi } from './el.js';

export function kameraHesapla(masa, w, h) {
  const k = Math.min(w / masa.w, h / masa.h);
  return { k, ox: (w - masa.w * k) / 2 - masa.x * k, oy: (h - masa.h * k) / 2 - masa.y * k };
}

export function ekrana(kam, x, y) {
  return [x * kam.k + kam.ox, y * kam.k + kam.oy];
}

export function dunyaya(kam, sx, sy) {
  return [(sx - kam.ox) / kam.k, (sy - kam.oy) / kam.k];
}

const MASA = '#c99c6c';
const TAHTA = '#b4865a';

export class Sahne {
  constructor() {
    this.gorunur = new Map(); // gid -> {x, y} yumuşatılmış çizim konumu
    this.zSira = []; // en son dokunulan en üstte
    this.eller = new Map(); // oyuncuId -> ElAnimasyon
    this.capalar = new Map(); // oyuncuId -> KolCapasi
    this.sonZaman = null;
    this.yavasBitis = new Map(); // gid -> {bitis, tau}  şakalarda yavaş kayma
  }

  // grup bir süre yavaşça hedefine kaysın (fiske, ele vurma)
  yavas(gid, sure, simdi) {
    this.yavasBitis.set(gid, { bitis: simdi + sure, tau: sure / 3 });
  }

  elAnim(oid) {
    let e = this.eller.get(oid);
    if (!e) {
      e = new ElAnimasyon('acik');
      this.eller.set(oid, e);
    }
    return e;
  }

  uste(gid) {
    const i = this.zSira.indexOf(gid);
    if (i >= 0) this.zSira.splice(i, 1);
    this.zSira.push(gid);
  }

  // Çizim sırası: oturmuşlar altta, sonra z sırası, tutulanlar en üstte
  sirala(d) {
    const varolan = new Set(Object.keys(d.gruplar).map(Number));
    this.zSira = this.zSira.filter((g) => varolan.has(g));
    for (const g of varolan) if (!this.zSira.includes(g)) this.zSira.unshift(g);
    const otur = [];
    const serbest = [];
    const tutulan = [];
    for (const g of this.zSira) {
      const gr = d.gruplar[g];
      if (gr.o) otur.push(g);
      else if (gr.t !== null) tutulan.push(g);
      else serbest.push(g);
    }
    return { otur, serbest, tutulan, hepsi: [...otur, ...serbest, ...tutulan] };
  }

  // o: { durum, oturum, kesim, resimler, kam, w, h, dpr, eller: [{oid, x, y, poz, renk, ben, yer}], soluk, gorsel, simdi, uzakEl }
  ciz(ctx, o) {
    const { durum: d, kesim, resimler, kam, w, h } = o;
    const simdi = o.simdi;
    const dt = this.sonZaman === null ? 16 : Math.min(100, simdi - this.sonZaman);
    this.sonZaman = simdi;
    const yb = d.yapboz;
    ctx.save();
    ctx.fillStyle = MASA;
    ctx.fillRect(0, 0, w, h);
    if (!yb || !kesim) {
      ctx.restore();
      this.elleriCiz(ctx, o, dt);
      return;
    }
    // tahta
    const [tx, ty] = ekrana(kam, 0, 0);
    const tw = yb.gen * kam.k;
    const th = yb.yuk * kam.k;
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(tx - 6, ty - 6, tw + 12, th + 12);
    ctx.fillStyle = TAHTA;
    ctx.fillRect(tx, ty, tw, th);
    ctx.strokeStyle = 'rgba(60,40,20,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(tx, ty, tw, th);
    if (o.soluk && o.gorsel) {
      ctx.globalAlpha = 0.18;
      ctx.drawImage(o.gorsel, tx, ty, tw, th);
      ctx.globalAlpha = 1;
    }

    const sira = this.sirala(d);
    const yk0 = 1 - Math.exp(-dt / 45);
    const konumlar = new Map();
    for (const gid of sira.hepsi) {
      const yv = this.yavasBitis.get(gid);
      let yk = yk0;
      if (yv) {
        if (simdi > yv.bitis + yv.tau * 2) this.yavasBitis.delete(gid);
        else yk = 1 - Math.exp(-dt / yv.tau);
      }
      const hedef = o.oturum.grupKonumu(gid, o.uzakEl);
      if (!hedef) continue;
      let g = this.gorunur.get(gid);
      if (!g || hedef.tutan !== null) g = { x: hedef.x, y: hedef.y }; // tutulan grup ele yapışık
      else {
        g.x += (hedef.x - g.x) * yk;
        g.y += (hedef.y - g.y) * yk;
        if (Math.abs(hedef.x - g.x) < 0.05 && Math.abs(hedef.y - g.y) < 0.05) {
          g.x = hedef.x;
          g.y = hedef.y;
        }
      }
      this.gorunur.set(gid, g);
      konumlar.set(gid, { x: g.x, y: g.y, tutan: hedef.tutan });
    }
    for (const gid of [...this.gorunur.keys()]) if (!konumlar.has(gid)) this.gorunur.delete(gid);

    const herParca = (gid, f) => {
      const gr = d.gruplar[gid];
      const kp = konumlar.get(gid);
      if (!gr || !kp) return;
      for (const pid of gr.p) {
        const r = resimler[pid];
        const olc = kam.k / r.olcek;
        const sx = (r.kx + kp.x) * kam.k + kam.ox - r.pay * olc;
        const sy = (r.ky + kp.y) * kam.k + kam.oy - r.pay * olc;
        f(r, gr, sx, sy, r.on.width * olc, r.on.height * olc);
      }
    };
    const golge = (gid, uzak, alfa) => {
      ctx.globalAlpha = alfa;
      herParca(gid, (r, gr, sx, sy, sw, sh) => ctx.drawImage(r.golge, sx + uzak, sy + uzak * 1.25, sw, sh));
      ctx.globalAlpha = 1;
    };
    const parca = (gid, kalkik) => {
      herParca(gid, (r, gr, sx, sy, sw, sh) => {
        const kaynak = gr.r ? r.arka : r.on;
        if (kalkik) {
          const b = 1.03;
          ctx.drawImage(kaynak, sx - (sw * (b - 1)) / 2, sy - (sh * (b - 1)) / 2 - 2, sw * b, sh * b);
        } else ctx.drawImage(kaynak, sx, sy, sw, sh);
      });
    };
    for (const g of sira.otur) parca(g, false);
    for (const g of sira.serbest) golge(g, 2, 0.35);
    for (const g of sira.serbest) parca(g, false);
    for (const g of sira.tutulan) golge(g, 10, 0.25);
    for (const g of sira.tutulan) parca(g, true);
    ctx.restore();
    this.konumlar = konumlar;
    this.elleriCiz(ctx, o, dt);
  }

  elleriCiz(ctx, o, dt) {
    const u = o.elBoyu;
    // önce başkaları, en son kendi elim
    const sirali = [...o.eller].sort((a, b) => (a.ben ? 1 : 0) - (b.ben ? 1 : 0));
    for (const e of sirali) {
      const anim = this.elAnim(e.oid);
      anim.guncelle(dt, e.x, e.y, e.poz);
      let kc = this.capalar.get(e.oid);
      if (!kc) {
        kc = new KolCapasi(e.ben);
        this.capalar.set(e.oid, kc);
      }
      const capa = kc.guncelle(dt, e.x, e.y, o.w, o.h, u);
      anim.ciz(ctx, { x: e.x, y: e.y, capa, u, renk: e.renk, saydam: e.saydam ?? 1 });
    }
  }
}
