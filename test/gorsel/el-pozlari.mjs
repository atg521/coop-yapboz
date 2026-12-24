// El pozlarının ekran görüntüsü: test/cikti/el-pozlari.png
import { createCanvas, loadImage } from '@napi-rs/canvas';
import fs from 'node:fs';
import { ElAnimasyon, POZLAR, elResimleriAyarla } from '../../js/cizim/el.js';

elResimleriAyarla(
  await loadImage(new URL('../../assets/el/el.png', import.meta.url).pathname),
  await loadImage(new URL('../../assets/el/el-golge.png', import.meta.url).pathname),
);

const pozlar = Object.keys(POZLAR);
const hucre = 260;
const kolon = 5;
const satir = Math.ceil(pozlar.length / kolon);
const c = createCanvas(hucre * kolon, hucre * satir);
const ctx = c.getContext('2d');
ctx.fillStyle = '#c99a6a';
ctx.fillRect(0, 0, c.width, c.height);
ctx.font = '16px sans-serif';
pozlar.forEach((poz, i) => {
  const ox = (i % kolon) * hucre;
  const oy = Math.floor(i / kolon) * hucre;
  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, hucre, hucre);
  ctx.clip();
  ctx.fillStyle = i % 2 ? '#c99a6a' : '#c49464';
  ctx.fillRect(ox, oy, hucre, hucre);
  // bir yapboz parçası taklidi
  ctx.fillStyle = '#7fb3d5';
  ctx.fillRect(ox + 95, oy + 70, 70, 60);
  const el = new ElAnimasyon(poz);
  const x = ox + hucre / 2;
  const y = oy + 100;
  for (let t = 0; t < 30; t++) el.guncelle(16, x, y, poz);
  el.ciz(ctx, { x, y, capa: { x: ox + hucre / 2 + 30, y: oy + hucre + 40 }, u: 70, renk: i % 2 ? '#3b82c4' : '#e8743b' });
  ctx.fillStyle = '#222';
  ctx.fillText(poz, ox + 8, oy + 20);
  ctx.restore();
});
fs.mkdirSync(new URL('../cikti/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../cikti/el-pozlari.png', import.meta.url), c.toBuffer('image/png'));
console.log('yazıldı');
// hareket halinde: sağa hızlı çekerken ve yukarı uzanırken
const c2 = createCanvas(780, 300);
const x2 = c2.getContext('2d');
x2.fillStyle = '#c99a6a';
x2.fillRect(0, 0, 780, 300);
[['ceken', 1600, 0], ['uzanan', 0, -900], ['acik', -700, 300]].forEach(([poz, vx, vy], i) => {
  const el = new ElAnimasyon(poz);
  let x = 130 + i * 260 - vx * 0.3;
  let y = 130 - vy * 0.3;
  for (let t = 0; t < 20; t++) {
    x += (vx * 16) / 1000;
    y += (vy * 16) / 1000;
    el.guncelle(16, x, y, poz);
  }
  el.ciz(x2, { x, y, capa: { x: 130 + i * 260, y: 340 }, u: 70, renk: '#3b82c4' });
  x2.fillStyle = '#222';
  x2.font = '16px sans-serif';
  x2.fillText(`${poz} v=(${vx},${vy})`, 10 + i * 260, 20);
});
fs.writeFileSync(new URL('../cikti/el-hareket.png', import.meta.url), c2.toBuffer('image/png'));
