// Kodla üretilen test görselleri (kişisel fotoğraf yok).
import { createCanvas } from '@napi-rs/canvas';
import { rastgeleUret } from '../../js/cekirdek/rastgele.js';

export function testGorseli(w, h, { saydam = false, tohum = 1 } = {}) {
  const c = createCanvas(w, h);
  const x = c.getContext('2d');
  const rnd = rastgeleUret(tohum);
  if (!saydam) {
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#2b5876');
    g.addColorStop(0.5, '#4e8d7c');
    g.addColorStop(1, '#f4a259');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    // güneş
    const gun = x.createRadialGradient(w * 0.72, h * 0.3, 0, w * 0.72, h * 0.3, Math.min(w, h) * 0.22);
    gun.addColorStop(0, '#fff3b0');
    gun.addColorStop(1, 'rgba(255,200,80,0)');
    x.fillStyle = gun;
    x.fillRect(0, 0, w, h);
  }
  // tepeler
  for (let i = 0; i < 4; i++) {
    x.fillStyle = ['#1d3c34', '#2f5d50', '#3f7a60', '#6a9f58'][i];
    x.beginPath();
    x.moveTo(0, h);
    for (let k = 0; k <= 12; k++) x.lineTo((w * k) / 12, h * (0.55 + i * 0.1) + Math.sin(k * 0.9 + i * 2) * h * 0.05);
    x.lineTo(w, h);
    x.closePath();
    x.fill();
  }
  // renkli daireler ve şeritler (parçaları ayırt etmek kolay olsun)
  for (let i = 0; i < 40; i++) {
    x.fillStyle = `hsla(${Math.floor(rnd() * 360)},70%,${45 + rnd() * 25}%,0.85)`;
    x.beginPath();
    x.arc(rnd() * w, rnd() * h, (0.02 + rnd() * 0.06) * Math.min(w, h), 0, Math.PI * 2);
    x.fill();
  }
  x.strokeStyle = 'rgba(255,255,255,0.6)';
  x.lineWidth = Math.max(2, w / 300);
  for (let i = 0; i < 10; i++) {
    x.beginPath();
    x.moveTo(0, (h * i) / 10);
    x.bezierCurveTo(w * 0.3, (h * i) / 10 + h * 0.1, w * 0.6, (h * i) / 10 - h * 0.1, w, (h * i) / 10);
    x.stroke();
  }
  return c;
}
