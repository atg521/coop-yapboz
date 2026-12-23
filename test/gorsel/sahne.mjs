// Masa + parçalar + eller ekran görüntüsü: test/cikti/sahne-*.png
import { createCanvas, Path2D } from '@napi-rs/canvas';
import fs from 'node:fs';
import { testGorseli } from '../yardimci/test-gorseli.mjs';
import { HostMantik } from '../../js/cekirdek/host.js';
import { Oturum } from '../../js/cekirdek/istemci.js';
import { bosDurum, kopya } from '../../js/cekirdek/durum.js';
import { kesimOlustur, parcaDuzeni } from '../../js/cekirdek/kesim.js';
import { parcaResimleri, parcaYollari } from '../../js/cizim/parca-resim.js';
import { Sahne, kameraHesapla, ekrana } from '../../js/cizim/sahne.js';

export function sahneCiz({ gw, gh, adet, ad, saydam = false, W = 1400, H = 820, hazirla }) {
  const gorsel = testGorseli(gw, gh, { saydam });
  const d = bosDurum();
  const h = new HostMantik({ durum: d, hostId: 'A', saat: () => 0, yayinla: () => {}, ozel: () => {} });
  h.oyuncuGeldi('A');
  h.oyuncuGeldi('B');
  const dz = parcaDuzeni(gw, gh, adet);
  h.yeniYapboz({ tohum: 7, sutun: dz.sutun, satir: dz.satir, gen: gw, yuk: gh, gorselHash: null, adet: dz.adet });
  const kesim = kesimOlustur({ tohum: 7, sutun: dz.sutun, satir: dz.satir, gen: gw, yuk: gh });
  const ek = hazirla ? hazirla(h, d, kesim) : {};
  const ot = new Oturum({ oyuncuId: 'A', gonder: () => {} });
  ot.durumAl(kopya(d));
  if (ek.benTut) {
    ot.tutma = { g: ek.benTut.g, no: 1, ox: ek.benTut.ox, oy: ek.benTut.oy, onayli: true };
    ot.el = { x: ek.benTut.x, y: ek.benTut.y };
  }
  const kam = kameraHesapla(d.yapboz.masa, W, H);
  const yollar = parcaYollari(kesim, Path2D);
  const resimler = parcaResimleri({ kesim, gorsel, olcek: kam.k, canvasOlustur: (w, h) => createCanvas(w, h), yollar });
  const c = createCanvas(W, H);
  const ctx = c.getContext('2d');
  const sahne = new Sahne();
  const eller = ek.eller ? ek.eller(kam) : [];
  for (let i = 0; i < 20; i++) {
    sahne.ciz(ctx, { durum: ot.durum, oturum: ot, kesim, resimler, kam, w: W, h: H, simdi: i * 16, eller, elBoyu: Math.max(40, Math.min(90, kesim.s * kam.k * 0.8)), uzakEl: ek.uzakEl, soluk: ek.soluk, gorsel });
  }
  fs.mkdirSync(new URL('../cikti/', import.meta.url), { recursive: true });
  fs.writeFileSync(new URL(`../cikti/sahne-${ad}.png`, import.meta.url), c.toBuffer('image/png'));
  return { kesim, d, kam };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  sahneCiz({
    gw: 1600, gh: 900, adet: 24, ad: 'yatay-24',
    hazirla: (h, d, kesim) => {
      // birkaç parçayı yerine koy, ikisini birleştir, birini ters çevir
      for (const id of [0, 1, 2, 6, 7]) {
        const g = d.parcaGrup[id];
        h.istek('A', { tur: 'tut', g, no: id, ox: 0, oy: 0 });
        h.istek('A', { tur: 'birak', g, x: 0, y: 0 });
      }
      d.gruplar[d.parcaGrup[20]].r = true;
      const tg = d.parcaGrup[14];
      h.istek('B', { tur: 'tut', g: tg, no: 9, ox: 0, oy: 0 });
      const gr = d.gruplar[tg];
      const c = 14 % kesim.sutun, r = Math.floor(14 / kesim.sutun);
      const bx = gr.x + c * kesim.pw + kesim.pw * 0.5, by = gr.y + r * kesim.ph + kesim.ph * 0.4;
      gr.ox = bx - gr.x; gr.oy = by - gr.y;
      const benG = d.parcaGrup[10];
      const bg = d.gruplar[benG];
      const c2 = 10 % kesim.sutun, r2 = Math.floor(10 / kesim.sutun);
      const ox = c2 * kesim.pw + kesim.pw * 0.5, oy = r2 * kesim.ph + kesim.ph * 0.5;
      const hedefX = 700, hedefY = 500;
      return {
        benTut: { g: benG, ox, oy, x: hedefX, y: hedefY },
        uzakEl: () => ({ x: bx + 80, y: by - 40 }),
        eller: (kam) => {
          const [bx1, by1] = ekrana(kam, hedefX, hedefY);
          const [ux, uy] = ekrana(kam, bx + 80, by - 40);
          const [mx, my] = ekrana(kam, 1250, -150);
          return [
            { oid: 'A', x: bx1, y: by1, poz: 'tutan', renk: '#e8743b', ben: true, goreceliYer: 0 },
            { oid: 'B', x: ux, y: uy, poz: 'tutan', renk: '#3b82c4', ben: false, goreceliYer: 1 },
          ].concat(mx ? [] : []);
        },
      };
    },
  });
  console.log('yazıldı');
}
