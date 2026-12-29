// Sahte ağda host + misafir kurulumu (senkron ve şaka testleri için)
import { Simulasyon, kanalCifti } from './sahte-ag.mjs';
import { HostOda, MisafirOda } from '../../js/ag/oda.js';
import { durumOzeti, kopya } from '../../js/cekirdek/durum.js';
import { parcaDuzeni } from '../../js/cekirdek/kesim.js';
import assert from 'node:assert/strict';

export const AG = { gecikme: 150, dalga: 50 };

export function baglan(o) {
  const [a, b] = kanalCifti(o.sim, o.ag);
  o.host.kanalEkle(a);
  o.misafir.kanalBagla(b);
  return [a, b];
}

export function kur(tohum, adet = 12, ag = AG, { donuk = false, paylasim = false, karanlik = false, sahte = false, sarki = false } = {}) {
  const sim = new Simulasyon(tohum);
  const kayit = { d: null };
  const host = new HostOda({ oyuncuId: 'H', saat: sim.saat, zamanla: (ms, f) => sim.zamanla(ms, f), kaydet: (d) => (kayit.d = kopya(d)) });
  const misafir = new MisafirOda({ oyuncuId: 'M', saat: sim.saat });
  const o = { sim, host, misafir, kayit, ag, kanal: null };
  o.kanal = baglan(o);
  sim.ilerle(1000);
  const dz = parcaDuzeni(1600, 1200, adet);
  host.host.yeniYapboz({ tohum: tohum * 31 + 7, sutun: dz.sutun, satir: dz.satir, gen: 1600, yuk: 1200, gorselHash: null, adet: dz.adet, donuk, paylasim, karanlik, sahte, sarki });
  sim.ilerle(1000);
  const tik = () => {
    o.host.elGonder();
    o.misafir.elGonder();
    sim.zamanla(33, tik);
  };
  sim.zamanla(33, tik);
  const ping = () => {
    o.misafir.pingAt();
    sim.zamanla(1000, ping);
  };
  sim.zamanla(1000, ping);
  return o;
}

export function tutarlilik(d) {
  const gorulen = new Set();
  for (const [k, g] of Object.entries(d.gruplar)) {
    for (const p of g.p) {
      assert.ok(!gorulen.has(p), `parça ${p} iki grupta`);
      gorulen.add(p);
      assert.equal(d.parcaGrup[p], Number(k));
    }
  }
  // gerçek parçaların hepsi bir grupta; sahte parçalar ya grupta ya oyundan çıkmış (null)
  for (let p = 0; p < d.yapboz.adet; p++) assert.ok(gorulen.has(p), `parça ${p} yok`);
  for (const sp of d.yapboz.sahte || []) if (!gorulen.has(sp.p)) assert.equal(d.parcaGrup[sp.p], null);
  assert.equal(gorulen.size, d.yapboz.adet + (d.yapboz.sahte || []).filter((sp) => gorulen.has(sp.p)).length);
}

export function ozetlerAyni(o, mesaj = '') {
  // yolda olay varken (host az önce bir şey yaptı) karşılaştırmak yarışı değil gecikmeyi ölçer: yetişmesini bekle
  // (en çok 1 sn; yetişmezse karşılaştırma yine yapılır ve fark varsa düşer)
  for (let i = 0; i < 20 && (o.host.durum.sira !== o.host.host.durum.sira || o.misafir.durum.sira !== o.host.host.durum.sira); i++) o.sim.ilerle(50);
  const a = durumOzeti(o.host.host.durum);
  const b = durumOzeti(o.host.durum);
  const c = durumOzeti(o.misafir.durum);
  assert.equal(a, b, `host kendi kopyası farklı ${mesaj}`);
  assert.equal(a, c, `misafir farklı ${mesaj}`);
  tutarlilik(o.host.host.durum);
  tutarlilik(o.misafir.durum);
  return a;
}

// grubun bir parçasının ortasına el koy ve tut
export function tutGrup(oda, g) {
  const d = oda.durum;
  const yb = d.yapboz;
  const gr = d.gruplar[g];
  const pid = gr.p[0];
  const c = pid % yb.sutun;
  const r = (pid - c) / yb.sutun;
  const x = gr.x + c * yb.pw + yb.pw / 2;
  const y = gr.y + r * yb.ph + yb.ph / 2;
  oda.oturum.elHareket(x, y);
  return oda.oturum.tut(g, x, y);
}

export function serbestGruplar(d) {
  return Object.keys(d.gruplar)
    .map(Number)
    .filter((g) => d.gruplar[g].t === null && !d.gruplar[g].o);
}
