// Parça resimlerini hazırlama: her parça için kesilmiş, kabartmalı bir tuval.
// canvasOlustur(w, h) ve Path2D dışarıdan verilir (tarayıcı ya da napi-rs/canvas).

import { rastgeleUret } from '../cekirdek/rastgele.js';

export function yolMetni(yol) {
  let s = '';
  for (const k of yol) {
    if (k[0] === 'Z') s += 'Z';
    else s += k[0] + k.slice(1).map((v) => v.toFixed(2)).join(' ');
  }
  return s;
}

export function parcaYollari(kesim, Path2DSinifi) {
  return kesim.parcalar.map((p) => new Path2DSinifi(yolMetni(p.yol)));
}

// olcek: dünya biriminden piksele (dpr dahil)
export function parcaResimleri({ kesim, gorsel, olcek, canvasOlustur, yollar }) {
  const k = olcek;
  const sonuc = [];
  const golgeK = Math.max(1, 2.2 * k * (kesim.s / 100));
  for (const p of kesim.parcalar) {
    const yol = yollar[p.id];
    const w = Math.ceil(p.kutu.w * k) + 4;
    const h = Math.ceil(p.kutu.h * k) + 4;
    const on = canvasOlustur(w, h);
    const c = on.getContext('2d');
    c.save();
    c.translate(2, 2);
    c.scale(k, k);
    c.translate(-p.kutu.x, -p.kutu.y);
    c.save();
    c.clip(yol);
    // saydam görsellerde karton rengi görünsün
    c.fillStyle = '#f3ede2';
    c.fillRect(p.kutu.x, p.kutu.y, p.kutu.w, p.kutu.h);
    if (p.sahte) {
      // sahte parça: resim yatay aynalanır, (u, v) noktası parçanın ortasına gelir
      const fx = p.x + kesim.pw / 2;
      const fy = p.y + kesim.ph / 2;
      c.save();
      c.translate(fx + p.sahte.u, fy - p.sahte.v);
      c.scale(-1, 1);
      c.drawImage(gorsel, 0, 0, kesim.gen, kesim.yuk);
      c.restore();
    } else c.drawImage(gorsel, 0, 0, kesim.gen, kesim.yuk);
    // kabartma: içten açık kenar (sol üst) ve koyu kenar (sağ alt)
    const ince = 1 / k;
    c.lineWidth = 3.2 * ince;
    c.strokeStyle = 'rgba(255,255,255,0.38)';
    c.translate(1.3 * ince, 1.3 * ince);
    c.stroke(yol);
    c.translate(-2.6 * ince, -2.6 * ince);
    c.strokeStyle = 'rgba(0,0,0,0.32)';
    c.stroke(yol);
    c.restore();
    c.lineWidth = 1.1 / k;
    c.strokeStyle = 'rgba(40,28,20,0.45)';
    c.stroke(yol);
    c.restore();

    // ters (karton arkası)
    const ark = canvasOlustur(w, h);
    const a = ark.getContext('2d');
    a.save();
    a.translate(2, 2);
    a.scale(k, k);
    a.translate(-p.kutu.x, -p.kutu.y);
    a.save();
    a.clip(yol);
    a.fillStyle = '#ddd2bd'; // gri karton: masadan ayrı görünsün
    a.fillRect(p.kutu.x, p.kutu.y, p.kutu.w, p.kutu.h);
    const rnd = rastgeleUret(p.id * 2654435761);
    a.strokeStyle = 'rgba(90,70,50,0.16)';
    a.lineWidth = 1.2 / k;
    for (let i = 0; i < 26; i++) {
      const y = p.kutu.y + rnd() * p.kutu.h;
      a.beginPath();
      a.moveTo(p.kutu.x, y);
      a.lineTo(p.kutu.x + p.kutu.w, y + (rnd() - 0.5) * 6 / k);
      a.stroke();
    }
    a.fillStyle = 'rgba(255,255,255,0.12)';
    for (let i = 0; i < 40; i++) a.fillRect(p.kutu.x + rnd() * p.kutu.w, p.kutu.y + rnd() * p.kutu.h, 1.6 / k, 1.6 / k);
    a.lineWidth = 3 / k;
    a.strokeStyle = 'rgba(0,0,0,0.25)';
    a.translate(-1.3 / k, -1.3 / k);
    a.stroke(yol);
    a.restore();
    a.lineWidth = 1.1 / k;
    a.strokeStyle = 'rgba(60,40,24,0.6)';
    a.stroke(yol);
    a.restore();

    // gölge: siyah siluet
    const gol = canvasOlustur(w, h);
    const gc = gol.getContext('2d');
    gc.translate(2, 2);
    gc.scale(k, k);
    gc.translate(-p.kutu.x, -p.kutu.y);
    gc.fillStyle = '#1e140c';
    gc.fill(yol);

    sonuc.push({ on, arka: ark, golge: gol, kx: p.kutu.x, ky: p.kutu.y, olcek: k, pay: 2, golgeK, tuvalYap: canvasOlustur });
  }
  return sonuc;
}
