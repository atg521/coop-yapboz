// El: generic-hand modelinden (WebXR Input Profiles, MIT) önceden basılmış resim kareleri.
// Kareler araclar/el-bas.mjs ile üretilir: açık (t=0) -> uzanan (t=0.4) -> tutan (t=1).
// Çizim yalnız Canvas 2D: resim karesi, gölgesi, oyuncu renginde kol ve manşet.

import { AYARLAR } from '../ayarlar.js';
import EL from '../../assets/el/el-veri.js';
import { kolCiz, kolGolgesi, mansetCiz, kabariklikCiz } from './kol.js';

// el resminin ışık yönü (resim koordinatında, ışığın geldiği yan): araclar/el-bas.mjs ISIK (z, y)
const ISIK = (() => {
  const l = [-0.4, -0.35];
  const n = Math.hypot(l[0], l[1]);
  return [l[0] / n, l[1] / n];
})();

// poz adı -> kare yolu üzerindeki yer (t)
export const POZLAR = {
  acik: 0,
  uzanan: 0.4,
  tutan: 1,
  ceken: 1,
  cekisen: 1,
  kalkik: 0,
  vuran: 0,
  sarsilan: 0,
  beslik: 0,
  // 3. aşama, 1. paket
  tikirdatan: 0,
  uyuyan: 0.2,
  gerinen: 0,
  atan: 0,
  irkilen: 0,
  gosteren: 0.2,
  // 3. paket
  supuren: 0,
  tutusan: 0.85,
};

// yolun dışındaki tek kareler (araclar/el-bas.mjs OZEL): poz -> kare adı
const OZEL_KARE = { beslik: 'yayik', atan: 'yayik', gerinen: 'yayik', irkilen: 'yayik', uyuyan: 'gevsek', gosteren: 'gosteren', supuren: 'yayik' };
const TIK = ['tik1', 'tik2', 'tik3', 'tik4'];

// poz -> elin masadan yüksekliği (0..1): gölge uzaklığı ve büyüklük
const YUKSEK = {
  acik: 0.35,
  uzanan: 0.2,
  tutan: 0.55,
  ceken: 0.65,
  cekisen: 0.55,
  kalkik: 1,
  vuran: 0,
  sarsilan: 0.4,
  beslik: 1,
  tikirdatan: 0.12,
  uyuyan: 0,
  gerinen: 0.7,
  atan: 0.6,
  irkilen: 0.8,
  gosteren: 0.3,
  supuren: 0.04,
  tutusan: 0.3,
};

const G = AYARLAR.el.gecis;
function gecisSuresi(eski, yeni) {
  if ((yeni === 'uzanan' && eski === 'acik') || (yeni === 'acik' && eski === 'uzanan')) return G.acikUzanan;
  if (yeni === 'tutan' || yeni === 'cekisen') return G.uzananTutan;
  if (yeni === 'ceken') return G.cekme;
  if (yeni === 'acik' && (eski === 'tutan' || eski === 'ceken' || eski === 'cekisen')) return G.tutanAcik;
  return 120;
}

// Resimler: tarayıcıda assets klasöründen yüklenir; testler elResimleriAyarla ile verir.
let resim = null;
let golgeResim = null;
export function elResimleriAyarla(on, golge) {
  resim = on;
  golgeResim = golge;
}
function resimleriYukle() {
  if (resim || typeof Image === 'undefined' || typeof document === 'undefined' || globalThis.__elResimYok) return;
  const yukle = (ad) => {
    const im = new Image();
    im.src = new URL(`../../assets/el/${ad}`, import.meta.url).href;
    return im;
  };
  resim = yukle('el.png');
  golgeResim = yukle('el-golge.png');
}
function hazirMi(im) {
  if (!im) return false;
  if ('complete' in im && !im.complete) return false;
  return (im.naturalWidth ?? im.width) > 0;
}

const K0 = EL.kareler[0];
// resimdeki el ekseni: bilekten orta parmağın ucuna (ilk kare)
const EKSEN = Math.atan2(K0.orta[1] - K0.bilek[1], K0.orta[0] - K0.bilek[0]);
const BOY0 = Math.hypot(K0.orta[0] - K0.bilek[0], K0.orta[1] - K0.bilek[1]);

export class ElAnimasyon {
  constructor(poz = 'acik') {
    this.poz = poz;
    this.t = POZLAR[poz] ?? 0;
    this.z = YUKSEK[poz] ?? 0.35;
    this.tau = 40;
    this.hiz = { x: 0, y: 0 };
    this.onceki = null;
    this.zaman = Math.random() * 10000;
    this.sarsinti = 0;
    this.tasma = 0;
    this.cekisme = 0;
    this.konum = null; // çizilen uç noktası (yumuşatılmış)
    this.pozZamani = this.zaman; // şimdiki poza geçildiği an (kendi saatiyle)
  }

  // dt: ms; x, y: elin uç noktası (ekran px); poz: hedef poz adı
  guncelle(dt, x, y, poz) {
    dt = Math.min(Math.max(dt, 0), 100);
    this.zaman += dt;
    if (poz !== this.poz) {
      this.tau = gecisSuresi(this.poz, poz) / 3;
      if (poz === 'sarsilan') this.sarsinti = 1;
      this.poz = poz;
      this.pozZamani = this.zaman;
    }
    const k = 1 - Math.exp(-dt / Math.max(this.tau, 1));
    this.t += ((POZLAR[poz] ?? 0) - this.t) * k;
    this.z += ((YUKSEK[poz] ?? 0.35) - this.z) * k;
    if (this.onceki && dt > 0) {
      const vx = ((x - this.onceki.x) / dt) * 1000;
      const vy = ((y - this.onceki.y) / dt) * 1000;
      const kh = 1 - Math.exp(-dt / 80);
      this.hiz.x += (vx - this.hiz.x) * kh;
      this.hiz.y += (vy - this.hiz.y) * kh;
    }
    this.onceki = { x, y };
    this.sarsinti = Math.max(0, this.sarsinti - dt / G.sarsilma);
  }

  // x, y: elin uç noktası (ekran); capa: kolun geldiği kenar noktası; u: el boyu (px, bilekten orta parmak ucuna)
  // yorgun: 0..1, ağır kısmı tek başına taşıyan elin yorgunluğu (titreme ve ter)
  // sakli: kolda saklı parça varsa {ciz(ctx, x, y, aci, boy)} (parçanın küçük resmi); kolda şişlik ve
  // manşetin altından çıkan bir köşe çizilir. donme: ek dönüş (radyan; avuçla süpürmede el yan yatar)
  ciz(ctx, { x, y, capa, u, renk, saydam = 1, yorgun = 0, sakli = null, donme = 0 }) {
    resimleriYukle();
    const n = EL.kareler.length;
    let i = Math.max(0, Math.min(n - 1, Math.round(this.t * (n - 1))));
    let kare = EL.kareler[i];
    // tek kareli pozlar: poza geçişten kısa süre sonra o kare (bilek her karede aynı yerde)
    const pozda = this.zaman - this.pozZamani;
    const ozel = EL.ozel || {};
    let tik = -1;
    if (this.poz === 'tikirdatan' && ozel.tik1 !== undefined) {
      // serçe -> işaret sırayla masaya iner, sonra kısa ara
      const d = (pozda % AYARLAR.el.bosta.tikDongu) / 130;
      if (d < TIK.length) {
        tik = Math.floor(d);
        i = ozel[TIK[tik]];
        kare = K0;
      }
    } else if (OZEL_KARE[this.poz] && ozel[OZEL_KARE[this.poz]] !== undefined && pozda > 45) {
      i = ozel[OZEL_KARE[this.poz]];
      kare = K0;
    }
    let olc = (u / BOY0) * (1 + 0.06 * this.z);
    // uyuyan el yavaşça nefes alır
    if (this.poz === 'uyuyan') olc *= 1 + 0.025 * Math.sin((this.zaman / 3200) * Math.PI * 2);
    if (this.poz === 'beslik' || this.poz === 'gerinen') olc *= 1 + 0.08 * Math.max(0, 1 - pozda / 300);
    let hx = x;
    let hy = y;
    if (this.sarsinti > 0) {
      const gen = this.sarsinti * 0.1 * u;
      hx += Math.sin(this.zaman * 0.138) * gen;
      hy += Math.cos(this.zaman * 0.117) * gen * 0.6;
    }
    if (this.poz === 'cekisen') hx += Math.sin(this.zaman * 0.05) * 0.05 * u;
    if (yorgun > 0) {
      // yorgun el hızlı, giderek büyüyen titreme
      const gen = (0.025 + 0.06 * yorgun) * u;
      hx += Math.sin(this.zaman * 0.083) * gen;
      hy += Math.cos(this.zaman * 0.071) * gen * 0.8;
    }

    // el, bilekten uca doğru kola bakar: kolun yönü çapadan uca
    let aci = Math.atan2(hy - capa.y, hx - capa.x) - EKSEN;
    // harekete göre hafif yatma (en çok 8°)
    const ileri = Math.atan2(hy - capa.y, hx - capa.x);
    const yan = -this.hiz.x * Math.sin(ileri) + this.hiz.y * Math.cos(ileri);
    aci += Math.max(-0.14, Math.min(0.14, -yan * 0.00012));
    // uyuyan el masaya yan yatar
    if (this.poz === 'uyuyan') aci += 0.2 * Math.min(1, pozda / 500);
    aci += donme;

    const cos = Math.cos(aci);
    const sin = Math.sin(aci);
    // resim noktasından ekrana (uç noktası = karenin tutma noktası)
    const ekran = (p) => {
      const dx = (p[0] - kare.tutma[0]) * olc;
      const dy = (p[1] - kare.tutma[1]) * olc;
      return [hx + dx * cos - dy * sin, hy + dx * sin + dy * cos];
    };
    const [bx, by] = ekran([EL.bilekOrtaX ?? kare.bilek[0], kare.bilek[1]]);
    const bilekGen = EL.bilekGen * olc;

    ctx.save();
    ctx.globalAlpha = saydam;
    // gölge: el ve kol birlikte, yüksekliğe göre uzakta
    const gk = (3 + 12 * this.z) * (u / 70);
    const kareCiz = (kaynak, ox, oy) => {
      ctx.save();
      ctx.translate(hx + ox, hy + oy);
      ctx.rotate(aci);
      ctx.scale(olc, olc);
      ctx.drawImage(kaynak, i * EL.kareGen, 0, EL.kareGen, EL.kareYuk, -kare.tutma[0], -kare.tutma[1], EL.kareGen, EL.kareYuk);
      ctx.restore();
    };
    // kolun yönü: bilekten çapaya (ekran kenarına)
    const ileriX = Math.cos(aci + EKSEN);
    const ileriY = Math.sin(aci + EKSEN);
    const d = [-ileriX, -ileriY];
    // kol manşetin altından başlar, manşet kolun ucunu da örter
    const W = [bx + d[0] * bilekGen * 0.36, by + d[1] * bilekGen * 0.36];
    const C = [capa.x, capa.y];
    // ışık: el resmiyle aynı yönden (resimde sol üst), el döndükçe döner
    const isik = [ISIK[0] * cos - ISIK[1] * sin, ISIK[0] * sin + ISIK[1] * cos];
    const elHazir = hazirMi(resim);
    ctx.globalAlpha = saydam * (0.24 - 0.08 * this.z);
    kolGolgesi(ctx, { W, C, bw: bilekGen, u, renk, gx: gk, gy: gk * 1.2 });
    if (elHazir && hazirMi(golgeResim)) kareCiz(golgeResim, gk, gk * 1.2);
    ctx.globalAlpha = saydam;
    kolCiz(ctx, { W, C, bw: bilekGen, u, renk, isik });

    if (sakli) {
      // saklı parça: kolda kabarıklık, manşetin altından bir köşesi görünür
      kabariklikCiz(ctx, { B: [bx, by], d, bw: bilekGen, renk, isik });
      const n = [-d[1], d[0]];
      const yan = n[0] * isik[0] + n[1] * isik[1] > 0 ? -1 : 1;
      const px = bx + d[0] * bilekGen * 0.3 + n[0] * bilekGen * 0.62 * yan;
      const py = by + d[1] * bilekGen * 0.3 + n[1] * bilekGen * 0.62 * yan;
      sakli.ciz(ctx, px, py, Math.atan2(d[1], d[0]) + 0.7 * yan, bilekGen * 1.15);
    }
    if (elHazir) kareCiz(resim, 0, 0);
    else {
      // resim yüklenmeden: sade bir daire
      ctx.fillStyle = '#e8c4a8';
      ctx.beginPath();
      ctx.arc(hx, hy, u * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // örgü manşet: bileğin kesik ucunu örter
    mansetCiz(ctx, { B: [bx, by], d, bw: bilekGen, renk, isik });

    // tıkırdatma: inen parmağın önünde kısa iki çizgi
    if (tik >= 0) {
      const uc = ekran(K0.orta);
      const yanX = -ileriY;
      const yanY = ileriX;
      const kay = (tik - 1.5) * 0.17 * u; // serçe (bir yan) -> işaret (öbür yan)
      const ux2 = uc[0] + yanX * kay + ileriX * 0.06 * u;
      const uy2 = uc[1] + yanY * kay + ileriY * 0.06 * u;
      const k = 1 - ((pozda % AYARLAR.el.bosta.tikDongu) % 130) / 130;
      ctx.globalAlpha = saydam * 0.75 * k;
      ctx.strokeStyle = '#5c3428';
      ctx.lineWidth = Math.max(1.2, u * 0.03);
      ctx.lineCap = 'round';
      for (const s of [-1, 1]) {
        const ax = ux2 + yanX * s * 0.07 * u;
        const ay = uy2 + yanY * s * 0.07 * u;
        ctx.beginPath();
        ctx.moveTo(ax + ileriX * 0.03 * u, ay + ileriY * 0.03 * u);
        ctx.lineTo(ax + ileriX * 0.12 * u + yanX * s * 0.04 * u, ay + ileriY * 0.12 * u + yanY * s * 0.04 * u);
        ctx.stroke();
      }
    }
    // yorgunluk: elin sırtından süzülen ter damlası
    if (yorgun > 0) {
      const mx = (hx * 0.4 + bx * 0.6);
      const my = (hy * 0.4 + by * 0.6);
      for (let j = 0; j < 2; j++) {
        const f = (((this.zaman / 900 + j * 0.5) % 1) + 1) % 1;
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
    // uyku: elin yanından yükselen "z" harfleri (ekranda hep yukarı doğru, açık kenarlı)
    if (this.poz === 'uyuyan' && pozda > 400) {
      const mx = (hx + bx) / 2;
      const my = (hy + by) / 2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      for (let j = 0; j < 3; j++) {
        const f = (((this.zaman / 2600 + j / 3) % 1) + 1) % 1;
        const boy = Math.round(u * (0.32 + 0.22 * f));
        ctx.globalAlpha = saydam * 0.95 * Math.min(1, Math.sin(f * Math.PI) * 1.6);
        ctx.font = `bold ${boy}px sans-serif`;
        const zx = mx + u * (0.45 + 0.35 * f) + Math.sin(f * 6) * u * 0.05;
        const zy = my - u * (0.25 + 0.75 * f);
        ctx.strokeStyle = 'rgba(255,250,240,0.9)';
        ctx.lineWidth = Math.max(2, boy * 0.16);
        ctx.strokeText('z', zx, zy);
        ctx.fillStyle = '#3a2a22';
        ctx.fillText('z', zx, zy);
      }
    }
    ctx.restore();
  }
}

export class KolCapasi {
  constructor(ben) {
    this.ben = ben;
    this.kenar = ben ? 'alt' : 'ust';
    this.x = null;
    this.y = null;
  }

  noktasi(kenar, x, y, w, h, u) {
    const kay = (merkez, deger) => merkez + (deger - merkez) * 0.8;
    const d = u * 0.7;
    if (kenar === 'alt') return { x: kay(w / 2, x), y: h + d };
    if (kenar === 'ust') return { x: kay(w / 2, x), y: -d };
    if (kenar === 'sol') return { x: -d, y: kay(h / 2, y) };
    return { x: w + d, y: kay(h / 2, y) };
  }

  guncelle(dt, x, y, w, h, u) {
    const adaylar = this.ben ? ['alt', 'sol', 'sag', 'ust'] : ['ust', 'sol', 'sag', 'alt'];
    const uzaklik = { alt: h - y, ust: y, sol: x, sag: w - x };
    let enIyi = this.kenar;
    for (const k of adaylar) if (uzaklik[k] < uzaklik[enIyi] * 0.55) enIyi = k;
    // ana kenara (alt/üst) dönüş daha kolay olsun
    const ana = adaylar[0];
    if (enIyi !== ana && uzaklik[ana] < uzaklik[enIyi] * 1.6) enIyi = ana;
    this.kenar = enIyi;
    const h0 = this.noktasi(this.kenar, x, y, w, h, u);
    if (this.x === null) {
      this.x = h0.x;
      this.y = h0.y;
    } else {
      const k = 1 - Math.exp(-dt / 140);
      this.x += (h0.x - this.x) * k;
      this.y += (h0.y - this.y) * k;
    }
    return { x: this.x, y: this.y };
  }
}

// Eski düz hesap (testler ve el pozu görüntüleri için)
export function kolCapasi(yer, ben, x, y, w, h, u) {
  return new KolCapasi(ben).guncelle(16, x, y, w, h, u);
}
