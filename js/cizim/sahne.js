// Masa, tahta, parçalar ve eller. Sadece Canvas 2D.

import { ElAnimasyon, KolCapasi } from './el.js';
import { AYARLAR } from '../ayarlar.js';
import { dondur, grupOrtasi, sahipKilidi } from '../cekirdek/durum.js';
import { yayAyari, yayAdimi, egim } from '../cekirdek/agirlik.js';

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

// parça resminin koyu kopyası (bir kez hazırlanır): aynı resim, üstüne yarı saydam koyu renk, yalnız
// parçanın içinde (kenarı ve gölgesi değişmez)
function koyuResim(r) {
  // hareketli yapbozda parça resmi her karede değişir: koyu kopya da yeniden hazırlanır
  if (r.koyu && r.koyuSurum === r.surum) return r.koyu;
  const k = AYARLAR.paylasim.koyulastir;
  if (!r.tuvalYap) return r.on;
  const c = r.koyu || r.tuvalYap(r.on.width, r.on.height);
  const x = c.getContext('2d');
  x.globalCompositeOperation = 'copy';
  if (r.atlas) x.drawImage(r.atlas.c, r.atlas.x, r.atlas.y, r.atlas.w, r.atlas.h, 0, 0, r.atlas.w, r.atlas.h);
  else x.drawImage(r.on, 0, 0);
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = `rgba(28,22,16,${k})`;
  x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = 'source-over';
  r.koyu = c;
  r.koyuSurum = r.surum;
  return c;
}

export class Sahne {
  constructor() {
    this.gorunur = new Map(); // gid -> {x, y} yumuşatılmış çizim konumu
    this.zSira = []; // en son dokunulan en üstte
    this.eller = new Map(); // oyuncuId -> ElAnimasyon
    this.capalar = new Map(); // oyuncuId -> KolCapasi
    this.uclar = new Map(); // oyuncuId -> {x, y} elin imleçten kayması (tutarken kenara)
    this.itme = new Map(); // oyuncuId -> {x, y} ellerin birbirinden itilmesi
    this.sonZaman = null;
    this.yavasBitis = new Map(); // gid -> {bitis, tau}  şakalarda yavaş kayma
    // 3. aşama, 1. paket (yalnız görüntü; olaylar iki ekranda aynı olduğu için iki ekranda aynı)
    this.sirttan = new Map(); // gid -> kaplumbağanın sırtında son çizildiği an
    this.kaymalar = new Map(); // gid -> {bas, sure, x0, y0}  fırlatılan grup yavaşlayarak kayar
    this.ziplar = new Map(); // gid -> {bas, sure}  sarsılmada zıplayan grup
    this.birlesmeler = new Map(); // gid -> {bas, sure, guc}  birleşme ve oturma
    this.sarsma = null; // {bas, sure, guc}  masanın sarsılması
    this.darbeler = new Map(); // oid -> {x, y} ekran px, sönen itme (beşlik, dürtme)
    // 2. paket
    this.titremeler = new Map(); // gid -> {bas, sure}  "olmuyor" titremesi (bastırma)
    this.donusler = new Map(); // gid -> {bas, sure, yon}  fırlayan eğreti parça döner
    this.elDonmeleri = new Map(); // oid -> {a, tau}  vurulan elin bir an dönmesi
  }

  titret(gid, sure, simdi) {
    this.titremeler.set(gid, { bas: simdi, sure });
  }

  dondurerekAt(gid, sure, yon, simdi) {
    this.donusler.set(gid, { bas: simdi, sure, yon });
  }

  // fırlatılan grup: şimdi çizildiği yerden hedefine, yavaşlayarak
  kaydir(gid, sure, simdi) {
    this.kaymaSayisi = (this.kaymaSayisi || 0) + 1;
    const g = this.gorunur.get(gid);
    this.kaymalar.set(gid, { bas: simdi, sure, x0: g ? g.x : null, y0: g ? g.y : null });
  }

  // bekleyen kayma, dönüş ve zıplamanın başlangıcını değiştir (çarpma bu ekranda değince başlar)
  ertele(gid, bas) {
    for (const m of [this.kaymalar, this.donusler, this.ziplar]) {
      const k = m.get(gid);
      if (k) k.bas = bas;
    }
  }

  zipla(gid, sure, simdi) {
    this.ziplar.set(gid, { bas: simdi, sure });
  }

  birlesti(gid, sure, guc, simdi) {
    this.birlesmeSayisi = (this.birlesmeSayisi || 0) + 1;
    this.birlesmeler.set(gid, { bas: simdi, sure, guc });
  }

  sars(guc, sure, simdi) {
    this.sarsma = { bas: simdi, sure, guc };
  }

  // el ekranda (dx, dy) kadar itilir, tau (ms) ile söner
  darbe(oid, dx, dy, tau = 110) {
    // canlı el: itme yerine elin kendi yaylarına hız verilir (savrulup geri gelir)
    if (this.canliCizer()) return this.canli.vur(oid, dx, dy, this.sonElBoyu || 64);
    const d = this.darbeler.get(oid) || { x: 0, y: 0 };
    d.x += dx;
    d.y += dy;
    d.tau = Math.max(d.tau || 0, tau);
    this.darbeler.set(oid, d);
  }

  // el bir an döner (radyan), tau ile yerine gelir: vurulan elin savrulması
  // vuruş anı donması (yalnız canlı elde; eski elde yok)
  donma(oid, bas, sure, titre, dx, dy, durdur = true) {
    if (this.canliCizer()) this.canli.donma(oid, bas, sure, titre, dx, dy, durdur);
  }

  elDondur(oid, aci, tau = 260) {
    if (this.canliCizer()) return this.canli.dondur(oid, aci);
    const d = this.elDonmeleri.get(oid) || { a: 0, tau };
    d.a += aci;
    d.tau = tau;
    this.elDonmeleri.set(oid, d);
  }

  // grup bir süre yavaşça hedefine kaysın (fiske, ele vurma)
  yavas(gid, sure, simdi) {
    this.yavasBitis.set(gid, { bitis: simdi + sure, tau: sure / 3 });
  }

  // canlı el (deneme modunda) yüklü ve açık mı
  canliCizer() {
    return !!(this.canli && this.canliAcik !== false && this.canli.hazir);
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
      if (gr.s) continue; // kolda saklı: masada yok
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
    // masa sarsılması: kısa, sönen titreşim (her şey birlikte)
    if (this.sarsma) {
      const k = (simdi - this.sarsma.bas) / this.sarsma.sure;
      if (k >= 1) this.sarsma = null;
      else if (k >= 0) {
        const gen = 7 * this.sarsma.guc * (1 - k) * (1 - k);
        ctx.translate(Math.sin(k * 38) * gen, Math.cos(k * 31) * gen * 0.7);
      }
    }
    ctx.fillStyle = MASA;
    ctx.fillRect(-20, -20, w + 40, h + 40);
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

    let sira = this.sirala(d);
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
      const a = hedef.a || 0;
      let egimA = 0;
      let merkez = null;
      if (hedef.tutan !== null) {
        // tutulan grup: ağırlığına göre elden geriden ve salınarak gelir (iki elle normal)
        const gr = d.gruplar[gid];
        if (!g || g.a !== a || !g.tutulu) g = { x: hedef.x, y: hedef.y, a, vx: 0, vy: 0, tutulu: true };
        yayAdimi(g, hedef.x, hedef.y, dt, yayAyari(gr.p.length, hedef.ikiEl ? 2 : 1));
        // yatma: elden grubun ortasına giden vektör ile geride kalma
        const [cx, cy] = grupOrtasi(yb, gr);
        const [rcx, rcy] = dondur(a, cx, cy);
        merkez = { x: rcx + g.x, y: rcy + g.y };
        const el = hedef.tutan === o.oturum.oyuncuId ? o.oturum.el : o.uzakEl && o.uzakEl(hedef.tutan);
        if (el && !hedef.ikiEl) egimA = egim(rcx + hedef.x - el.x, rcy + hedef.y - el.y, g.x - hedef.x, g.y - hedef.y);
        g.egim = (g.egim || 0) + (egimA - (g.egim || 0)) * (1 - Math.exp(-dt / 60));
        egimA = g.egim;
      } else if (d.gruplar[gid].k && o.kargoYeri && o.kargoYeri(gid)) {
        // kaplumbağanın sırtında: kaplumbağanın bu ekranda çizildiği yerde
        const p = o.kargoYeri(gid);
        g = { x: p.x, y: p.y, a };
      } else if (!g || g.a !== a || g.tutulu) {
        // bırakılan grup çizildiği yerden (ağırsa geride kalmış olabilir) yerine kayar
        g = g && g.a === a ? { x: g.x, y: g.y, a } : { x: hedef.x, y: hedef.y, a };
      } else if (this.kaymalar.has(gid)) {
        // fırlatma: sabit sürtünmeyle yavaşlar (hız doğrusal azalır)
        const ky = this.kaymalar.get(gid);
        if (ky.x0 === null) {
          ky.x0 = g.x;
          ky.y0 = g.y;
        }
        const t = Math.max(0, Math.min(1, (simdi - ky.bas) / ky.sure));
        const e = 1 - (1 - t) * (1 - t);
        g.x = ky.x0 + (hedef.x - ky.x0) * e;
        g.y = ky.y0 + (hedef.y - ky.y0) * e;
        if (t >= 1) this.kaymalar.delete(gid);
      } else {
        g.x += (hedef.x - g.x) * yk;
        g.y += (hedef.y - g.y) * yk;
        if (Math.abs(hedef.x - g.x) < 0.05 && Math.abs(hedef.y - g.y) < 0.05) {
          g.x = hedef.x;
          g.y = hedef.y;
        }
      }
      if (hedef.tutan === null) {
        // eğreti parça yamuk durur; bastırılan parça titrer; fırlayan parça döner
        const gr = d.gruplar[gid];
        let e = 0;
        if (gr.zr) e += 0.15 + 0.02 * Math.sin(simdi / 140);
        const tt = this.titremeler.get(gid);
        if (tt) {
          const t = (simdi - tt.bas) / tt.sure;
          if (t >= 1) this.titremeler.delete(gid);
          else e += 0.09 * Math.sin(t * Math.PI * 8) * (1 - t);
        }
        const dn = this.donusler.get(gid);
        if (dn) {
          const t = Math.max(0, (simdi - dn.bas) / dn.sure);
          if (t >= 1) this.donusler.delete(gid);
          else e += dn.yon * Math.PI * 2 * (1 - (1 - t) * (1 - t));
        }
        if (e) {
          const [cx, cy] = grupOrtasi(yb, gr);
          const [rcx, rcy] = dondur(a, cx, cy);
          merkez = { x: rcx + g.x, y: rcy + g.y };
          egimA = e;
        }
      }
      this.gorunur.set(gid, g);
      konumlar.set(gid, { x: g.x, y: g.y, a, tutan: hedef.tutan, ikiEl: !!hedef.ikiEl, egim: egimA, merkez });
    }
    for (const gid of [...this.gorunur.keys()]) if (!konumlar.has(gid)) this.gorunur.delete(gid);
    for (const m of [this.kaymalar, this.ziplar, this.birlesmeler, this.titremeler, this.donusler]) for (const gid of [...m.keys()]) if (!konumlar.has(gid) || d.gruplar[gid].t !== null) m.delete(gid);

    const herParca = (gid, f) => {
      const gr = d.gruplar[gid];
      const kp = konumlar.get(gid);
      if (!gr || !kp) return;
      const a = kp.a || 0;
      const e = kp.egim || 0;
      // salınan grup ortası etrafında hafif yatar
      const ec = Math.cos(e);
      const es = Math.sin(e);
      const mx = kp.merkez ? kp.merkez.x * kam.k + kam.ox : 0;
      const my = kp.merkez ? kp.merkez.y * kam.k + kam.oy : 0;
      const aci = (a * Math.PI) / 2 + e;
      for (const pid of gr.p) {
        const r = resimler[pid];
        const olc = kam.k / r.olcek;
        // parça resminin doğru-yerdeki köşesi, grubun dönüşümüyle
        const [wx, wy] = dondur(a, r.kx, r.ky);
        let sx = (wx + kp.x) * kam.k + kam.ox;
        let sy = (wy + kp.y) * kam.k + kam.oy;
        if (e) {
          const dx = sx - mx;
          const dy = sy - my;
          sx = mx + dx * ec - dy * es;
          sy = my + dx * es + dy * ec;
        }
        f(r, gr, sx, sy, r.on.width * olc, r.on.height * olc, r.pay * olc, aci);
      }
    };
    // resmi (sx, sy) köşesinden aci radyan döndürerek çiz; b: büyütme (kalkık parça)
    // kaynak: tuval ya da atlastaki yeri { c, x, y, w, h } (hareketli yapboz)
    const resim = (kaynak, sx, sy, sw, sh, pay, aci, b = 1, dy = 0) => {
      const x0 = -pay - (sw * (b - 1)) / 2;
      const y0 = -pay - (sh * (b - 1)) / 2;
      const at = kaynak.c;
      if (!aci) {
        if (at) ctx.drawImage(at, kaynak.x, kaynak.y, kaynak.w, kaynak.h, sx + x0, sy + y0 + dy, sw * b, sh * b);
        else ctx.drawImage(kaynak, sx + x0, sy + y0 + dy, sw * b, sh * b);
        return;
      }
      ctx.save();
      ctx.translate(sx, sy + dy);
      ctx.rotate(aci);
      if (at) ctx.drawImage(at, kaynak.x, kaynak.y, kaynak.w, kaynak.h, x0, y0, sw * b, sh * b);
      else ctx.drawImage(kaynak, x0, y0, sw * b, sh * b);
      ctx.restore();
    };
    const golge = (gid, uzak, alfa) => {
      ctx.globalAlpha = alfa;
      herParca(gid, (r, gr, sx, sy, sw, sh, pay, a) => resim(r.golge, sx + uzak, sy + uzak * 1.25, sw, sh, pay, a));
      ctx.globalAlpha = 1;
    };
    // paylaşılmış parçalar: arkadaşının tek parçaları bu ekranda biraz koyu (tutamayacağın belli olsun)
    const ben = o.oturum && o.oturum.oyuncuId;
    const parca = (gid, kalkik, b = 1, dy = 0) => {
      const koyu = !!(d.yapboz && d.yapboz.sahip && ben && sahipKilidi(d, ben, gid));
      herParca(gid, (r, gr, sx, sy, sw, sh, pay, a) => {
        const kaynak = gr.r ? r.arka : koyu ? koyuResim(r) : r.atlas || r.on;
        if (kalkik) resim(kaynak, sx, sy, sw, sh, pay, a, 1.03, -2);
        else resim(kaynak, sx, sy, sw, sh, pay, a, b, dy);
      });
    };
    // zıplama ve birleşme: kısa kalkış (0..1)
    const kalkis = (gid) => {
      let l = 0;
      const z = this.ziplar.get(gid);
      if (z) {
        const t = (simdi - z.bas) / z.sure;
        if (t >= 1) this.ziplar.delete(gid);
        else l = Math.max(l, Math.sin(t * Math.PI));
      }
      const bm = this.birlesmeler.get(gid);
      if (bm) {
        const t = (simdi - bm.bas) / bm.sure;
        if (t >= 1) this.birlesmeler.delete(gid);
        // önce kısa bir kalkış (sürenin ilk üçte biri), sonra yerine oturur
        else if (t < 0.34) l = Math.max(l, Math.sin((t / 0.34) * Math.PI) * (0.55 + 0.45 * bm.guc));
      }
      return l;
    };
    const kalkan = new Map();
    // grubu kendi ortası çevresinde b kadar büyüterek çiz
    const olcekli = (g, b, f) => {
      const kp = konumlar.get(g);
      const gr = d.gruplar[g];
      if (!kp || !gr) return;
      const [cx, cy] = grupOrtasi(yb, gr);
      const [rcx, rcy] = dondur(kp.a || 0, cx, cy);
      const mx = (kp.x + rcx) * kam.k + kam.ox;
      const my = (kp.y + rcy) * kam.k + kam.oy;
      ctx.save();
      ctx.translate(mx, my);
      ctx.scale(b, b);
      ctx.translate(-mx, -my);
      f();
      ctx.restore();
    };
    // kaplumbağanın sırtından yeni inen parça: küçük boyundan büyür
    const inen = [];
    for (const [g, an] of this.sirttan) {
      if (d.gruplar[g] && d.gruplar[g].k) continue;
      const t = (simdi - an) / AYARLAR.sinek.kargo.kuculmeSure;
      if (t >= 1 || !d.gruplar[g] || d.gruplar[g].t !== null) this.sirttan.delete(g);
      else inen.push([g, t]);
    }
    if (inen.length) sira = { ...sira, serbest: sira.serbest.filter((g) => !inen.some(([x]) => x === g)) };
    // kaplumbağanın sırtındaki parça kaplumbağanın üstünde çizilir
    const sirtta = sira.serbest.filter((g) => d.gruplar[g].k);
    if (sirtta.length) sira = { ...sira, serbest: sira.serbest.filter((g) => !d.gruplar[g].k) };
    for (const g of [...sira.otur, ...sira.serbest]) {
      let l = kalkis(g);
      // eğreti parça bir kenarı kalkık durur
      if (d.gruplar[g].zr) l = Math.max(l, 0.4);
      if (l > 0) kalkan.set(g, l);
    }
    for (const g of sira.otur) if (!kalkan.has(g)) parca(g, false);
    for (const g of sira.serbest) if (!kalkan.has(g)) golge(g, 2, 0.35);
    for (const g of sira.serbest) if (!kalkan.has(g)) parca(g, false);
    for (const [g, t] of inen) {
      const b = AYARLAR.sinek.kargo.sirtBoy + (1 - AYARLAR.sinek.kargo.sirtBoy) * t * (2 - t);
      olcekli(g, b, () => {
        golge(g, 2, 0.35);
        parca(g, false);
      });
    }
    // kalkanlar ötekilerin üstünde çizilir
    for (const [g, l] of kalkan) {
      const yuk = Math.max(3, yb.s * kam.k * 0.1) * l;
      golge(g, 2 + yuk * 0.9, 0.3);
      parca(g, false, 1 + 0.035 * l, -yuk);
    }
    // birleşen grubun kenarları bir an parlar
    if (o.yollar && AYARLAR.cizimEfektleri) {
      for (const [gid, bm] of this.birlesmeler) {
        const gr = d.gruplar[gid];
        const kp = konumlar.get(gid);
        if (!gr || !kp) continue;
        const t = (simdi - bm.bas) / bm.sure;
        if (t >= 1) continue;
        ctx.save();
        ctx.translate(kp.x * kam.k + kam.ox, kp.y * kam.k + kam.oy);
        ctx.scale(kam.k, kam.k);
        ctx.rotate(((kp.a || 0) * Math.PI) / 2);
        ctx.globalAlpha = Math.max(0, 1 - t) * (0.55 + 0.35 * bm.guc);
        ctx.strokeStyle = '#fff6d8';
        ctx.shadowColor = 'rgba(255, 236, 160, 0.95)';
        ctx.shadowBlur = 6 + 8 * bm.guc;
        ctx.lineJoin = 'round';
        ctx.lineWidth = (2 + 2.5 * bm.guc) / kam.k;
        for (const pid of gr.p) ctx.stroke(o.yollar[pid]);
        ctx.restore();
      }
    }
    // yapboz bitti: parçaların ekleri yavaşça kaybolur, resim tek parça görünür. Bu çizim değil, resmin
    // kendisi tahtanın üstüne yavaşça gelir (parçalar zaten yerinde). Sayfa bitmiş oyuna açıldıysa hemen.
    if (d.asama === 'bitti' && o.gorsel) {
      const B = AYARLAR.bitis;
      const an = o.bittiAn ?? -Infinity;
      const k = Math.min(1, Math.max(0, (simdi - an - B.bekle) / B.sure));
      if (k > 0) {
        ctx.globalAlpha = k * k * (3 - 2 * k);
        ctx.drawImage(o.gorsel, tx, ty, tw, th);
        ctx.globalAlpha = 1;
      }
    }
    // sinek: parçaların üstünde, ellerin altında
    if (o.muzCiz) o.muzCiz(ctx);
    if (o.surprizCiz) o.surprizCiz(ctx, 'alt', (oid) => this.elNokta(oid, o));
    if (o.ordekCiz) o.ordekCiz(ctx);
    if (o.balonAltCiz) o.balonAltCiz(ctx);
    if (o.sinekCiz) o.sinekCiz(ctx);
    // sırttaki parça küçülür (kaplumbağa altında görünsün); bırakınca yavaşça eski boyuna döner
    const K = AYARLAR.sinek.kargo;
    for (const g of sirtta) {
      const t = o.kargoYeri ? o.kargoYeri(g)?.t ?? 1e9 : 1e9;
      const e = Math.min(1, t / K.kuculmeSure);
      const b = 1 - (1 - K.sirtBoy) * e * (2 - e);
      olcekli(g, b, () => {
        golge(g, 3, 0.35);
        parca(g, false);
      });
      this.sirttan.set(g, simdi);
    }
    // bak ne buldum: kaldıran elin parçası elin çevresinde büyür, gölgesi uzaklaşır (masadan kalktı)
    const kaldir = this.kaldirmaGuncelle(o, dt);
    const buyukler = [];
    for (const g of sira.tutulan) {
      const kp = konumlar.get(g);
      const kd = kp && kp.tutan !== null && !kp.ikiEl ? kaldir.get(kp.tutan) : null;
      if (kd && kd.k > 0.001) {
        buyukler.push([g, kd]);
        continue;
      }
      golge(g, 10, 0.25);
      parca(g, true);
    }
    for (const [g, kd] of buyukler) {
      const s = 1 + AYARLAR.bak.buyut * kd.k;
      ctx.save();
      ctx.translate(kd.x, kd.y);
      ctx.scale(s, s);
      ctx.translate(-kd.x, -kd.y);
      golge(g, 10 + 22 * kd.k, 0.25 - 0.08 * kd.k);
      parca(g, true);
      ctx.restore();
    }
    ctx.restore();
    this.konumlar = konumlar;
    if (o.karanlik) this.karanlikCiz(ctx, o, dt);
    this.elleriCiz(ctx, o, dt);
    // ele konan ya da havadaki kelebek: ellerin üstünde
    if (o.sinekUstCiz) o.sinekUstCiz(ctx, (oid) => this.elNokta(oid, o));
    if (o.surprizCiz) o.surprizCiz(ctx, 'ust', (oid) => this.elNokta(oid, o));
    // balon havada: ellerin de üstünde
    if (o.balonUstCiz) o.balonUstCiz(ctx);
  }

  // ele konan kelebek için elin bu karede çizildiği noktalar (ekran px)
  elNokta(oid, o) {
    const n = this.canliCizer() && this.canli.nokta && this.canli.nokta(oid);
    const simdi = typeof performance !== 'undefined' ? performance.now() : 0;
    if (n && simdi - n.an < 250) return n;
    const e = (o.eller || []).find((x) => x.oid === oid);
    return e ? { sirt: [e.x, e.y], parmak: [e.x, e.y], uc: [e.x, e.y], ileri: -Math.PI / 2, parmakYon: -Math.PI / 2 } : null;
  }

  // Karanlık masa: masanın üstüne koyu bir katman; her elin çevresinde katman yumuşakça incelir (ışık).
  // Katman küçük bir tuvalde çizilip büyütülür. El ele tutuşunca iki elin ışığı büyür. Bitince kalkar.
  karanlikCiz(ctx, o, dt) {
    const K = AYARLAR.karanlik;
    const { w, h } = o;
    const u = o.elBoyu || 64;
    // bitince ve başta yumuşak geçiş
    const hedef = o.durum.asama === 'bitti' ? 0 : 1;
    if (this.karanlikK === undefined) this.karanlikK = 0;
    const sure = hedef ? K.gecis : K.bitis;
    this.karanlikK = Math.max(0, Math.min(1, this.karanlikK + (hedef ? 1 : -1) * (dt / sure)));
    const kk = this.karanlikK * this.karanlikK * (3 - 2 * this.karanlikK);
    if (kk <= 0.001) return;
    const s = K.olcek;
    const W = Math.max(8, Math.ceil(w * s));
    const H = Math.max(8, Math.ceil(h * s));
    if (!this.karanlikTuval) {
      this.karanlikTuval = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      if (!this.karanlikTuval) return;
    }
    const c = this.karanlikTuval;
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
    const x = c.getContext('2d');
    const [r, g, b] = K.renk;
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, W, H);
    x.fillStyle = `rgba(${r},${g},${b},${K.koyu * kk})`;
    x.fillRect(0, 0, W, H);
    // ışıklar: karanlığı siler; geçiş yumuşak (smoothstep, çok duraklı)
    x.globalCompositeOperation = 'destination-out';
    const d = o.durum;
    for (const e of o.eller || []) {
      if ((e.saydam ?? 1) <= 0) continue;
      const uc = this.canli && this.canli.uc(e.oid);
      const ex = (uc ? uc.x : e.x) * s;
      const ey = (uc ? uc.y : e.y) * s;
      // el ele tutuşmuşsa ışık büyür
      let kat = 1;
      if (d.elele && d.elele.includes(e.oid)) kat = K.elele;
      let lk = this.isikKat && this.isikKat.get(e.oid);
      if (!this.isikKat) this.isikKat = new Map();
      lk = lk === undefined ? kat : lk + (kat - lk) * (1 - Math.exp(-dt / 250));
      this.isikKat.set(e.oid, lk);
      const R1 = K.dis * u * lk * s;
      const R0 = K.ic * u * lk * s;
      const gr = x.createRadialGradient(ex, ey, 0, ex, ey, R1);
      const n = 10;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const rr = t * R1;
        const q = rr <= R0 ? 0 : Math.min(1, (rr - R0) / (R1 - R0));
        const sm = q * q * (3 - 2 * q);
        gr.addColorStop(t, `rgba(0,0,0,${1 - sm})`);
      }
      x.fillStyle = gr;
      x.fillRect(ex - R1, ey - R1, R1 * 2, R1 * 2);
    }
    x.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'low';
    ctx.drawImage(c, 0, 0, W, H, 0, 0, W / s, H / s);
    ctx.restore();
  }

  // bak ne buldum: her oyuncu için kalkma (0..1) ve elin ekrandaki yeri. Kaldıran el 'kaldiran' pozunda.
  kaldirmaGuncelle(o, dt) {
    if (!this.kaldirma) this.kaldirma = new Map();
    const T = AYARLAR.bak.sure;
    const gorulen = new Set();
    for (const e of o.eller || []) {
      gorulen.add(e.oid);
      let kd = this.kaldirma.get(e.oid);
      const hedef = e.poz === 'kaldiran' && e.tutulan !== undefined ? 1 : 0;
      if (!kd) {
        if (!hedef) continue;
        kd = { t: 0 };
        this.kaldirma.set(e.oid, kd);
      }
      kd.t = Math.max(0, Math.min(1, kd.t + (hedef ? 1 : -1) * (dt / T)));
      kd.k = kd.t * kd.t * (3 - 2 * kd.t);
      // parça elin çizildiği yerin çevresinde büyür (el uca göre çizilir; uç imleçte)
      const el = this.canli && this.canli.uc(e.oid);
      kd.x = el ? el.x : e.x;
      kd.y = el ? el.y : e.y;
      if (!hedef && kd.t === 0) this.kaldirma.delete(e.oid);
    }
    for (const k of [...this.kaldirma.keys()]) if (!gorulen.has(k)) this.kaldirma.delete(k);
    return this.kaldirma;
  }

  // imleçten kola doğru yürüyüp grubun dışına çıkılan noktayı bul; parmaklar kenarı biraz örtsün
  kenaraKaydir(o, e, capa, u) {
    const dx = capa.x - e.x;
    const dy = capa.y - e.y;
    const L = Math.hypot(dx, dy) || 1;
    const ux = dx / L;
    const uy = dy / L;
    // kenar en çok 2,5 el boyu uzakta aranır (yakınken parçalar büyük)
    const enCok = Math.min(u * 2.5, L);
    if (!o.grupIcinde(e.tutulan, e.x, e.y)) return [0, 0];
    const adim = Math.max(3, u / 20);
    for (let s = adim; s <= enCok; s += adim) {
      if (!o.grupIcinde(e.tutulan, e.x + ux * s, e.y + uy * s)) {
        const g = Math.max(0, s - u * 0.12);
        return [ux * g, uy * g];
      }
    }
    // grup büyük, kenar uzakta: el olduğu yerde kalır
    return [0, 0];
  }

  elleriCiz(ctx, o, dt) {
    const u = o.elBoyu;
    this.sonElBoyu = u;
    // önce başkaları, en son kendi elim
    const sirali = [...o.eller].sort((a, b) => (a.ben ? 1 : 0) - (b.ben ? 1 : 0));
    const itmeler = new Map();
    const enAz = u * AYARLAR.eller.temasMesafesi * 0.85;
    for (let i = 0; i < sirali.length; i++) {
      for (let j = i + 1; j < sirali.length; j++) {
        const a = sirali[i];
        const b = sirali[j];
        if (a.elele === b.oid) continue; // el ele: birbirini itmez
        if (a.poz === 'avuc' || b.poz === 'avuc') continue; // açık avuca gelen el itilmez
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let L = Math.hypot(dx, dy);
        if (L >= enAz) continue;
        if (L < 0.01) {
          dx = 1;
          dy = 0;
          L = 1;
        }
        const yari = (enAz - L) / 2;
        const ia = itmeler.get(a.oid) || { x: 0, y: 0 };
        const ib = itmeler.get(b.oid) || { x: 0, y: 0 };
        ia.x -= (dx / L) * yari;
        ia.y -= (dy / L) * yari;
        ib.x += (dx / L) * yari;
        ib.y += (dy / L) * yari;
        itmeler.set(a.oid, ia);
        itmeler.set(b.oid, ib);
      }
    }
    // el ele tutuşan eller: ikisinin ortasından kendi ileri yönünde biraz öteye uzanır, avuçlar üst üste
    // gelir (parmaklar öbür elin üstüne kapanır). Kendi elim en son çizildiği için onun parmakları üstte.
    const avucCifti = AYARLAR.elele.avuc && this.canliCizer();
    const ciftG = new Map(); // avuç açmada tutuşan iki elin çizim bilgisi (ikisi birlikte çizilir)
    // tutuşma bittiyse eller çizildikleri yerden kendi yerlerine dönsün (bu kare onlar ayrı çizilmeden önce)
    const ciftSimdi = avucCifti && o.durum && o.durum.eleleAcan && sirali.some((x) => x.elele && sirali.some((y) => y.oid === x.elele));
    if (!ciftSimdi && this.ciftVar) {
      this.canli.ciftAyir();
      this.ciftVar = false;
      this.ciftK = 0;
    }
    for (const e of sirali) {
      if (!e.elele || avucCifti) continue;
      const b = sirali.find((x) => x.oid === e.elele);
      const kc = this.capalar.get(e.oid);
      if (!b || !kc || kc.x === null) continue;
      const mx = (e.x + b.x) / 2;
      const my = (e.y + b.y) / 2;
      let fx = e.x - kc.x;
      let fy = e.y - kc.y;
      const L = Math.hypot(fx, fy) || 1;
      fx /= L;
      fy /= L;
      // iki el aynı yönden geliyorsa üst üste tam binmesin: biri bir yana, öbürü öbür yana kayar ve
      // biraz döner (ikisi çapraz durur)
      const yan = (e.ben ? 1 : -1) * 0.16;
      const tx = mx + fx * u * 0.3 - fy * u * (0.05 + yan);
      const ty = my + fy * u * 0.3 + fx * u * (0.05 + yan);
      itmeler.set(e.oid, { x: tx - e.x, y: ty - e.y });
    }
    for (const e of sirali) {
      const anim = this.elAnim(e.oid);
      anim.guncelle(dt, e.x, e.y, e.poz);
      let kc = this.capalar.get(e.oid);
      if (!kc) {
        kc = new KolCapasi(e.ben);
        this.capalar.set(e.oid, kc);
      }
      const capa = kc.guncelle(dt, e.x, e.y, o.w, o.h, u);
      // tutarken parmaklar grubun kola bakan kenarına gelsin, el parçanın üstünü kapatmasın
      let hx = 0;
      let hy = 0;
      if (e.tutulan !== undefined && o.grupIcinde) [hx, hy] = this.kenaraKaydir(o, e, capa, u);
      let k = this.uclar.get(e.oid);
      if (!k) {
        k = { x: hx, y: hy };
        this.uclar.set(e.oid, k);
      }
      const ku = 1 - Math.exp(-dt / 50);
      k.x += (hx - k.x) * ku;
      k.y += (hy - k.y) * ku;
      // eller birbirinin içinden geçmez: yakınsa ikisi de yarı yarıya itilir
      const it = itmeler.get(e.oid) || { x: 0, y: 0 };
      let p = this.itme.get(e.oid);
      if (!p) {
        p = { x: 0, y: 0 };
        this.itme.set(e.oid, p);
      }
      const ki = 1 - Math.exp(-dt / 35);
      p.x += (it.x - p.x) * ki;
      p.y += (it.y - p.y) * ki;
      // beşlik ve dürtmede el kısa bir sıçrar, sonra yerine döner
      const db = this.darbeler.get(e.oid);
      let bx2 = 0;
      let by2 = 0;
      if (db) {
        bx2 = db.x;
        by2 = db.y;
        const sn = Math.exp(-dt / (db.tau || 110));
        db.x *= sn;
        db.y *= sn;
        if (Math.hypot(db.x, db.y) < 0.3) this.darbeler.delete(e.oid);
      }
      let donme = e.poz === 'supuren' ? 0.7 : 0;
      const ed = this.elDonmeleri.get(e.oid);
      if (ed) {
        donme += ed.a;
        ed.a *= Math.exp(-dt / ed.tau);
        if (Math.abs(ed.a) < 0.005) this.elDonmeleri.delete(e.oid);
      }
      if (this.canliCizer()) {
        // canlı el: bilekte manşet; hareket elin kendi yaylarında
        const x = e.x + k.x + p.x;
        const y = e.y + k.y + p.y;
        const ileri = Math.atan2(y - capa.y, x - capa.x) + (e.poz === 'supuren' ? 0.7 : 0) + (e.elele && !avucCifti ? (e.ben ? -0.32 : 0.32) : 0);
        if (avucCifti && e.elele && sirali.some((x2) => x2.oid === e.elele)) {
          ciftG.set(e.oid, { x, y, ileri, poz: e.poz, u, renk: e.renk, saydam: e.saydam ?? 1, tutuyor: false, ayri: false, dt, yorgun: 0, sakli: null, yuzuk: e.yuzuk || null });
          continue;
        }
        const kd = this.kaldirma && this.kaldirma.get(e.oid);
        const ub = kd && kd.k ? u * (1 + AYARLAR.bak.buyut * kd.k) : u;
        if (this.canli.ciz(ctx, e.oid, { x, y, ileri, poz: e.poz, u: ub, renk: e.renk, saydam: e.saydam ?? 1, tutuyor: e.tutulan !== undefined, ayri: e.tutulan === undefined && e.elele === undefined && !(avucCifti && sirali.some((x2) => x2.poz === 'avuc')), dt, yorgun: e.yorgun || 0, sakli: e.sakli || null, yuzuk: e.yuzuk || null })) continue;
      }
      anim.ciz(ctx, { x: e.x + k.x + p.x + bx2, y: e.y + k.y + p.y + by2, capa, u, renk: e.renk, saydam: e.saydam ?? 1, yorgun: e.yorgun || 0, sakli: e.sakli || null, donme });
    }
    // avuç açma: tutuşan iki el birlikte (aynı derinlikte) çizilir; açan avucu yukarı olan
    const acan = o.durum && o.durum.eleleAcan;
    if (ciftG.size === 2 && acan && ciftG.has(acan)) {
      const gelen = [...ciftG.keys()].find((x) => x !== acan);
      this.ciftK = Math.min(1, (this.ciftK || 0) + dt / AYARLAR.elele.cift.gecis);
      const kk = this.ciftK * this.ciftK * (3 - 2 * this.ciftK);
      this.canli.cizCift(ctx, { oid: acan, g: ciftG.get(acan) }, { oid: gelen, g: ciftG.get(gelen) }, kk);
      this.ciftVar = true;
    } else for (const [oid, g] of ciftG) this.canli.ciz(ctx, oid, g);
  }
}
