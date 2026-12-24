// Sinek (karasinek, Musca domestica), yukarıdan bakış. Yalnız Canvas 2D, resim dosyası yok.
// Görünüş: gri göğüs üstünde dört koyu boyuna çizgi, iri kırmızımsı kahve bileşik gözler, sarımsı gri
// karın (ortasında koyu çizgi, yanlarda koyu lekeler), dinlenirken karnın üstünde geriye doğru V
// biçiminde duran saydam kanatlar, altı bacak. Davranış: kısa ve hızlı uçuşlar, kısa yürüyüşler
// (üçer bacak yer değiştirir), durunca ön bacaklarını birbirine sürtme ya da arka bacaklarıyla kanatlarını
// sıvazlama. Kaynak: KAYNAKLAR.md (Vikipedi "Housefly", UWM Field Station).
//
// Hareket olay olarak gelir: { h: 'gel'|'uc'|'kac'|'yuru'|'git'|'vuruldu', x0, y0, x, y, sure, dur, ovus }.
// Her iki ekran aynı olayları aldığı için aynı yolu çizer.

const KOYU = '#1d1b19';

export class SinekGorunumu {
  constructor() {
    this.ad = null; // şimdiki hareket
    this.bas = 0;
    this.yon = 0; // baş yönü (radyan, dünya)
    this.vuruldu = null;
  }

  olay(o, simdi) {
    if (o.h === 'vuruldu') {
      this.vuruldu = { bas: simdi, x: o.x, y: o.y, yon: this.yon };
      return;
    }
    this.vuruldu = null;
    this.ad = { ...o };
    this.bas = simdi;
    const dx = o.x - o.x0;
    const dy = o.y - o.y0;
    if (Math.hypot(dx, dy) > 1e-6) this.yon = Math.atan2(dy, dx);
  }

  bitti(simdi) {
    return !this.ad || (this.ad.h === 'git' && simdi - this.bas > this.ad.sure);
  }

  // dünya konumu, yükseklik (0 masada, 1 havada), yön ve ne yaptığı
  durum(simdi) {
    const a = this.ad;
    if (!a) return null;
    if (this.vuruldu) {
      const t = (simdi - this.vuruldu.bas) / 1000;
      return { x: this.vuruldu.x, y: this.vuruldu.y, h: 0, yon: this.vuruldu.yon + t * 2.2, is: 'sersem', t };
    }
    const gecen = simdi - this.bas;
    const t = a.sure > 0 ? Math.min(1, gecen / a.sure) : 1;
    const dx = a.x - a.x0;
    const dy = a.y - a.y0;
    const L = Math.hypot(dx, dy);
    if (t < 1) {
      if (a.h === 'yuru') {
        // kısa duraksamalı yürüyüş
        const k = t + Math.sin(t * Math.PI * 6) * 0.025;
        return { x: a.x0 + dx * k, y: a.y0 + dy * k, h: 0, yon: this.yon, is: 'yuru', t: gecen };
      }
      // uçuş: hızlı kalkış, hafif kavisli yol, iniş öncesi yavaşlama; küçük titrek sapmalar
      const e = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
      const nx = L ? -dy / L : 0;
      const ny = L ? dx / L : 0;
      const kavis = Math.sin(t * Math.PI) * L * 0.18 * (a.x0 * 7 + a.y0 * 3 > 0 ? 1 : -1);
      const titrek = Math.sin(gecen * 0.09) * L * 0.015 + Math.sin(gecen * 0.23) * L * 0.01;
      const x = a.x0 + dx * e + nx * (kavis + titrek);
      const y = a.y0 + dy * e + ny * (kavis + titrek);
      let h = Math.min(1, Math.sin(t * Math.PI) * 2.2);
      if (a.h === 'git' && t > 0.5) h = 1;
      if (a.h === 'gel' && t < 0.5) h = 1;
      return { x, y, h, yon: Math.atan2(dy, dx), is: 'uc', t: gecen };
    }
    if (a.h === 'git') return null;
    const dinlen = gecen - a.sure;
    return { x: a.x, y: a.y, h: 0, yon: this.yon, is: a.ovus && dinlen > 120 ? 'ovus' : 'dur', t: dinlen };
  }

  // kam: dünya -> ekran; L: sinek boyu (px)
  ciz(ctx, kam, L, simdi) {
    const d = this.durum(simdi);
    if (!d) return;
    const sx = d.x * kam.k + kam.ox;
    const sy = d.y * kam.k + kam.oy;
    sinekCiz(ctx, sx, sy, d.yon, L * (1 + 0.12 * d.h), d, simdi);
  }
}

// Tek bir sinek çizimi. (x, y): gövde ortası, yon: baş yönü, L: boy (px)
export function sinekCiz(ctx, x, y, yon, L, d, simdi) {
  const h = d.h || 0;
  ctx.save();
  // gölge: masada küçük ve koyu, havadayken uzak ve soluk
  ctx.save();
  ctx.translate(x + L * (0.08 + 0.9 * h), y + L * (0.1 + 1.1 * h));
  ctx.rotate(yon);
  ctx.globalAlpha = 0.28 - 0.14 * h;
  ctx.fillStyle = '#2a1a10';
  ctx.beginPath();
  ctx.ellipse(-0.05 * L, 0, 0.42 * L * (1 + 0.2 * h), (h > 0.3 ? 0.3 : 0.17) * L, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.translate(x, y);
  ctx.rotate(yon);
  ctx.scale(L, L);
  const ince = 1 / L;

  const ucuyor = d.is === 'uc' && h > 0.15;
  const t = d.t || 0;
  // bacaklar (gövdenin altında kalsın diye önce)
  ctx.strokeStyle = KOYU;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(0.016, 0.8 * ince);
  const bacak = (b, k, a) => {
    ctx.beginPath();
    ctx.moveTo(b[0], b[1]);
    ctx.lineTo(k[0], k[1]);
    ctx.lineTo(a[0], a[1]);
    ctx.stroke();
    // ayak ucu: küçük tutunma yastıkları
    ctx.beginPath();
    ctx.arc(a[0], a[1], 0.011, 0, Math.PI * 2);
    ctx.fillStyle = KOYU;
    ctx.fill();
  };
  for (const s of [-1, 1]) {
    if (ucuyor) {
      // uçarken bacaklar gövdenin altına toplanır
      bacak([0.18, 0.07 * s], [0.22, 0.13 * s], [0.15, 0.11 * s]);
      bacak([0.11, 0.08 * s], [0.09, 0.15 * s], [0.01, 0.12 * s]);
      bacak([0.04, 0.07 * s], [-0.04, 0.13 * s], [-0.13, 0.1 * s]);
      continue;
    }
    // yürürken üçlü adım: ön ve arka bir yanda, orta öbür yanda birlikte
    const faz = d.is === 'yuru' ? Math.sin(t * 0.045) : 0;
    const ileri = (grup) => 0.04 * faz * (grup ? 1 : -1);
    const g1 = s > 0;
    // ön bacaklar: ovuşturmada başın önünde birbirine sürtülür
    if (d.is === 'ovus' && Math.floor(t / 2600) % 3 !== 2) {
      const os = Math.sin(t * 0.028);
      bacak([0.19, 0.08 * s], [0.33, 0.15 * s], [0.47 + 0.02 * os * s, (0.03 + 0.022 * os) * s]);
    } else bacak([0.19, 0.08 * s], [0.29 + ileri(g1), 0.19 * s], [0.4 + ileri(g1), 0.2 * s]);
    bacak([0.12, 0.1 * s], [0.12 + ileri(!g1), 0.24 * s], [0.05 + ileri(!g1), 0.32 * s]);
    if (d.is === 'ovus' && Math.floor(t / 2600) % 3 === 2) {
      // arka bacaklar kanatları sıvazlar
      const os = Math.sin(t * 0.03);
      bacak([0.04, 0.09 * s], [-0.1, 0.22 * s], [-0.33 + 0.06 * os, (0.11 + 0.03 * os) * s]);
    } else bacak([0.04, 0.09 * s], [-0.05 + ileri(g1), 0.22 * s], [-0.22 + ileri(g1), 0.29 * s]);
  }

  // karın: sarımsı gri, ortada koyu çizgi, yanlarda koyu lekeler
  {
    const g = ctx.createRadialGradient(-0.16, -0.05, 0.02, -0.2, 0, 0.26);
    g.addColorStop(0, '#b3a57c');
    g.addColorStop(0.7, '#867a5a');
    g.addColorStop(1, '#4e4634');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(-0.2, 0, 0.25, 0.155, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(40,34,24,0.55)';
    ctx.beginPath();
    ctx.ellipse(-0.22, 0, 0.19, 0.025, 0, 0, Math.PI * 2);
    ctx.fill();
    // yanlarda bölüt sınırları ve koyu lekeler (soluk)
    ctx.strokeStyle = 'rgba(40,34,24,0.35)';
    ctx.lineWidth = 0.012;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(-0.06 - i * 0.1, 0, 0.03, 0.15 - i * 0.02, 0, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(40,34,24,0.4)';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(-0.14, s * 0.09, 0.07, 0.035, s * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // göğüs: gri, dört koyu boyuna çizgi, kısa tüyler
  {
    const g = ctx.createRadialGradient(0.1, -0.05, 0.02, 0.12, 0, 0.2);
    g.addColorStop(0, '#9a9a94');
    g.addColorStop(0.75, '#6c6c67');
    g.addColorStop(1, '#3a3a36');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0.12, 0, 0.18, 0.145, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0.12, 0, 0.18, 0.145, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(30,30,28,0.6)';
    for (const yy of [-0.075, -0.026, 0.026, 0.075]) ctx.fillRect(-0.04, yy - 0.008, 0.3, 0.016);
    ctx.restore();
  }

  // kanatlar
  if (ucuyor) {
    // çırpan kanat: yarı saydam bulanık yelpaze
    const c = 0.55 + 0.45 * Math.sin((simdi || 0) * 0.9);
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(0.1, 0.05 * s);
      ctx.fillStyle = `rgba(235,238,245,${0.1 + 0.08 * c})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 0.44, s > 0 ? 0.5 : -2.4, s > 0 ? 2.4 : -0.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(80,80,90,0.25)';
      ctx.lineWidth = ince;
      const a = s * (0.6 + 1.2 * c);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 0.42, Math.sin(a) * 0.42);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // dinlenirken karnın üstünde geriye doğru, hafif V
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(0.05, 0.03 * s);
      ctx.rotate(Math.PI + s * -0.2);
      const g = ctx.createLinearGradient(0, 0, 0.5, 0);
      g.addColorStop(0, 'rgba(210,190,140,0.55)');
      g.addColorStop(0.25, 'rgba(225,228,236,0.42)');
      g.addColorStop(1, 'rgba(225,228,236,0.3)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(0.12, 0.085 * s, 0.44, 0.1 * s, 0.53, 0.03 * s);
      ctx.bezierCurveTo(0.52, -0.02 * s, 0.25, -0.04 * s, 0, -0.015 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(50,50,58,0.55)';
      ctx.lineWidth = 0.8 * ince;
      ctx.stroke();
      // damarlar
      ctx.strokeStyle = 'rgba(50,50,58,0.4)';
      ctx.beginPath();
      ctx.moveTo(0.02, 0.01 * s);
      ctx.quadraticCurveTo(0.25, 0.07 * s, 0.5, 0.04 * s);
      ctx.moveTo(0.04, -0.005 * s);
      ctx.quadraticCurveTo(0.25, 0.02 * s, 0.47, -0.01 * s);
      ctx.stroke();
      ctx.restore();
    }
  }

  // baş: iri kırmızımsı kahve gözler, aralarında gri yüz
  {
    ctx.fillStyle = '#4a4744';
    ctx.beginPath();
    ctx.ellipse(0.32, 0, 0.075, 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const s of [-1, 1]) {
      // göz: başın yanlarını kaplayan büyük böbrek biçimi
      const g = ctx.createRadialGradient(0.35, 0.06 * s - 0.02, 0.005, 0.33, 0.07 * s, 0.11);
      g.addColorStop(0, '#c45a40');
      g.addColorStop(0.5, '#8a2a1a');
      g.addColorStop(1, '#4a1209');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0.3, 0.02 * s);
      ctx.bezierCurveTo(0.3, 0.1 * s, 0.32, 0.16 * s, 0.34, 0.155 * s);
      ctx.bezierCurveTo(0.39, 0.15 * s, 0.42, 0.08 * s, 0.4, 0.025 * s);
      ctx.bezierCurveTo(0.38, 0.012 * s, 0.32, 0.01 * s, 0.3, 0.02 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,235,225,0.45)';
      ctx.beginPath();
      ctx.arc(0.36, 0.06 * s, 0.012, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // sersem: başının üstünde dönen üç küçük çizgi
  if (d.is === 'sersem') {
    ctx.save();
    ctx.translate(x, y - L * 0.55);
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = Math.max(1.2, L * 0.05);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = t * 4 + (i * Math.PI * 2) / 3;
      const px = Math.cos(a) * L * 0.4;
      const py = Math.sin(a) * L * 0.14;
      ctx.beginPath();
      ctx.moveTo(px - L * 0.06, py);
      ctx.lineTo(px + L * 0.06, py);
      ctx.moveTo(px, py - L * 0.06);
      ctx.lineTo(px, py + L * 0.06);
      ctx.stroke();
    }
    ctx.restore();
  }
}
