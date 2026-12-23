// Çizgi film eli: eldivenli, 4 parmaklı (başparmak + 3), kemiksiz kol.
// Sadece Canvas 2D kullanır; tarayıcıda ve Node'da (napi-rs/canvas) aynı çizer.
// Ölçüler ARASTIRMA.md, bölüm 7'deki analize göre.

import { AYARLAR } from '../ayarlar.js';

export const POZLAR = {
  acik: { kivrim: 0.15, yayilma: 0.45, basparmak: 1, z: 0.35 },
  uzanan: { kivrim: 0.0, yayilma: 0.75, basparmak: 1, z: 0.2 },
  tutan: { kivrim: 0.6, yayilma: 0.25, basparmak: 0.15, z: 0.6 },
  ceken: { kivrim: 0.75, yayilma: 0.15, basparmak: 0.1, z: 0.7 },
  kalkik: { kivrim: 0.0, yayilma: 0.9, basparmak: 1, z: 1.0 },
  vuran: { kivrim: 0.0, yayilma: 0.8, basparmak: 1, z: 0.0 },
  sarsilan: { kivrim: 0.1, yayilma: 1.0, basparmak: 1, z: 0.4 },
  cekisen: { kivrim: 0.8, yayilma: 0.1, basparmak: 0.05, z: 0.6 },
  beslik: { kivrim: 0.0, yayilma: 0.55, basparmak: 1, z: 0.9 },
};

const G = AYARLAR.el.gecis;
// (eski poz -> yeni poz) geçiş süresi, ms
function gecisSuresi(eski, yeni) {
  if (yeni === 'uzanan' && eski === 'acik') return G.acikUzanan;
  if (yeni === 'acik' && eski === 'uzanan') return G.acikUzanan;
  if (yeni === 'tutan' || yeni === 'cekisen') return G.uzananTutan;
  if (yeni === 'ceken' || (yeni === 'tutan' && eski === 'ceken')) return G.cekme;
  if (yeni === 'acik' && (eski === 'tutan' || eski === 'ceken' || eski === 'cekisen')) return G.tutanAcik;
  if (yeni === 'kalkik') return G.vurmaHazirlik;
  if (yeni === 'vuran') return G.vurmaInis;
  if (eski === 'vuran') return G.vurmaToparlanma;
  return 120;
}

const PARMAKLAR = [
  // x: avuç üst kenarında taban konumu (u), aci: düz yöne göre açı (derece), boy (u)
  { ad: 'isaret', x: -0.25, aci: -7, boy: 0.56 },
  { ad: 'orta', x: 0.02, aci: 0, boy: 0.63 },
  { ad: 'yuzuk', x: 0.27, aci: 8, boy: 0.53 },
];

const ELDIVEN = '#fbf6ee';
const ELDIVEN_GOLGE = '#e7dccd';
const CIZGI = '#2a2421';

function koyulastir(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k);
  const g = Math.round(((n >> 8) & 255) * k);
  const b = Math.round((n & 255) * k);
  return `rgb(${r},${g},${b})`;
}

export class ElAnimasyon {
  constructor(poz = 'acik') {
    this.poz = poz;
    this.p = { ...POZLAR[poz] };
    this.tau = 40;
    this.hiz = { x: 0, y: 0 };
    this.onceki = null;
    this.zaman = Math.random() * 10000;
    this.tasma = 0;
    this.sarsinti = 0;
    this.tik = 0; // boştayken parmak tıklatma
    this.tikZaman = 2000 + Math.random() * 3000;
    this.cekisme = 0;
  }

  // dt: ms; konum: ekran px; poz: hedef poz adı
  guncelle(dt, x, y, poz) {
    dt = Math.min(Math.max(dt, 0), 100);
    this.zaman += dt;
    if (poz !== this.poz) {
      this.tau = gecisSuresi(this.poz, poz) / 3;
      if (poz === 'acik' && (this.poz === 'tutan' || this.poz === 'ceken' || this.poz === 'cekisen')) this.tasma = 1;
      if (poz === 'sarsilan') this.sarsinti = 1;
      this.poz = poz;
    }
    const hedef = POZLAR[poz] || POZLAR.acik;
    const k = 1 - Math.exp(-dt / Math.max(this.tau, 1));
    for (const a of Object.keys(hedef)) this.p[a] += (hedef[a] - this.p[a]) * k;
    // hız (yumuşatılmış, px/sn)
    if (this.onceki && dt > 0) {
      const vx = ((x - this.onceki.x) / dt) * 1000;
      const vy = ((y - this.onceki.y) / dt) * 1000;
      const kh = 1 - Math.exp(-dt / 80);
      this.hiz.x += (vx - this.hiz.x) * kh;
      this.hiz.y += (vy - this.hiz.y) * kh;
    }
    this.onceki = { x, y };
    this.tasma *= Math.exp(-dt / 60);
    this.sarsinti = Math.max(0, this.sarsinti - dt / G.sarsilma);
    // boştayken ara sıra parmak tıklatma
    if (poz === 'acik' && Math.hypot(this.hiz.x, this.hiz.y) < 30) {
      this.tikZaman -= dt;
      if (this.tikZaman <= 0) {
        this.tik = 1;
        this.tikZaman = 3000 + Math.random() * 4000;
      }
    }
    this.tik = Math.max(0, this.tik - dt / 450);
  }

  // x, y: elin uç noktası (fare) ekranda; capa: kolun geldiği kenar noktası; u: el boyu (px)
  ciz(ctx, { x, y, capa, u, renk, saydam = 1 }) {
    const p = this.p;
    const hizB = Math.hypot(this.hiz.x, this.hiz.y);
    const olcek = 1 + 0.25 * p.z;
    const U = u * olcek;
    const nefes = this.poz === 'acik' ? Math.sin((this.zaman / 3000) * Math.PI * 2) * 0.015 : 0;
    let sx = 0;
    let sy = 0;
    if (this.sarsinti > 0) {
      const gen = this.sarsinti * 0.12 * u;
      sx = Math.sin(this.zaman * 0.138) * gen;
      sy = Math.cos(this.zaman * 0.117) * gen * 0.6;
    }
    if (this.poz === 'cekisen') {
      sx += Math.sin(this.zaman * 0.05) * 0.06 * u;
    }
    const hx = x + sx;
    const hy = y + sy;

    // el ekseni: çapadan ele doğru; parmaklar çapanın tersini gösterir
    let aci = Math.atan2(hy - capa.y, hx - capa.x) + Math.PI / 2;
    // hareketin tersine yatma (en çok 12°)
    const yan = this.hiz.x * Math.cos(aci) + this.hiz.y * Math.sin(aci);
    aci += Math.max(-0.21, Math.min(0.21, -yan * 0.00025));

    // gölge
    ctx.save();
    ctx.globalAlpha = saydam * (0.22 - 0.08 * p.z);
    const gk = (6 + 18 * p.z) * (u / 60);
    const gx = hx + gk;
    const gy = hy + gk * 1.2;
    const golge = ctx.createRadialGradient(gx, gy + 0.45 * U, 0, gx, gy + 0.45 * U, 0.95 * U);
    golge.addColorStop(0, 'rgba(0,0,0,1)');
    golge.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = golge;
    ctx.beginPath();
    ctx.ellipse(gx, gy + 0.45 * U, 0.75 * U, 0.95 * U, aci, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = saydam;
    const ol = Math.max(2, 0.055 * u);

    // el yerel uzayı: bilek (0,0), parmaklar -y yönünde, uç nokta (0,-1.05)
    const ucY = -1.05;
    // bilek ekrandaki yeri (kol için)
    const cosA = Math.cos(aci);
    const sinA = Math.sin(aci);
    const bilekX = hx + (0 * cosA - (0 - ucY) * U * sinA * -1) * 0;
    void bilekX;
    const yereldenEkrana = (lx, ly) => {
      const ax = lx * U;
      const ay = (ly - ucY) * U;
      return [hx + ax * cosA - ay * sinA, hy + ax * sinA + ay * cosA];
    };
    const [wx, wy] = yereldenEkrana(0, 0.18);

    // kol: çapadan bileğe yumuşak eğri
    const dx = wx - capa.x;
    const dy = wy - capa.y;
    const uzak = Math.hypot(dx, dy) || 1;
    const c1x = capa.x + dx * 0.35;
    const c1y = capa.y + dy * 0.35 + uzak * 0.05;
    const [ex, ey] = yereldenEkrana(0, 0.18 + Math.min(uzak / U, 3) * 0.3);
    const c2x = ex - this.hiz.x * 0.03 * (u / 60);
    const c2y = ey - this.hiz.y * 0.03 * (u / 60);
    const kolGen = 0.42 * U;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(capa.x, capa.y);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, wx, wy);
    ctx.strokeStyle = CIZGI;
    ctx.lineWidth = kolGen + 2 * ol;
    ctx.stroke();
    ctx.strokeStyle = koyulastir(renk, 0.92);
    ctx.lineWidth = kolGen;
    ctx.stroke();
    // kolda hafif parlaklık
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = kolGen * 0.25;
    ctx.beginPath();
    ctx.moveTo(capa.x + (wx - capa.x) * 0.02, capa.y + (wy - capa.y) * 0.02);
    ctx.bezierCurveTo(c1x - kolGen * 0.18, c1y, c2x - kolGen * 0.18, c2y, wx - kolGen * 0.15, wy);
    ctx.stroke();

    // el
    ctx.translate(hx, hy);
    ctx.rotate(aci);
    // hız yönünde uzama (hacim korunur)
    const uzama = Math.min(0.18, hizB / 4000);
    if (uzama > 0.005) {
      const hAci = Math.atan2(this.hiz.y, this.hiz.x) - aci;
      ctx.rotate(hAci);
      ctx.scale(1 + uzama, 1 / (1 + uzama));
      ctx.rotate(-hAci);
    }
    ctx.scale(U * (1 + nefes), U * (1 + nefes));
    ctx.translate(0, -ucY);
    const L = ol / U; // yerel birimde çizgi kalınlığı

    const kivrim = Math.min(1, Math.max(0, p.kivrim - this.tasma * 0.12));
    const yayilma = Math.min(1.2, Math.max(0, p.yayilma + this.tasma * 0.15));
    const parmakKalinlik = 0.25;

    const parmakSekli = (f, i) => {
      const tik = f.ad === 'isaret' ? this.tik : 0;
      const tikEgri = tik > 0 ? Math.sin(tik * Math.PI) : 0;
      const yay = (5 + 15 * yayilma) * (i - 1);
      const a = ((f.aci + yay) * Math.PI) / 180;
      const kv = Math.min(1, kivrim + tikEgri * 0.6);
      const boy = f.boy * (1 - 0.55 * kv);
      const bx = f.x;
      const by = -0.78;
      const tx = bx + Math.sin(a) * boy;
      const ty = by - Math.cos(a) * boy;
      return { bx, by, tx, ty, r: (parmakKalinlik / 2) * (1 + 0.18 * kv), kv };
    };
    const parmaklar = PARMAKLAR.map(parmakSekli);
    const bp = p.basparmak;
    const bAci = ((-100 - 58 * bp) * Math.PI) / 180; // kapalıyken yukarı (işaret parmağına yaslanır), açıkken yana
    const bBoy = 0.36 + 0.1 * bp;
    const basparmak = { bx: -0.33, by: -0.3, tx: -0.33 + Math.cos(bAci) * bBoy, ty: -0.3 + Math.sin(bAci) * bBoy, r: 0.13, kv: 0 };

    const avuc = () => {
      ctx.beginPath();
      ctx.moveTo(-0.27, 0.02);
      ctx.bezierCurveTo(-0.44, -0.08, -0.47, -0.55, -0.42, -0.74);
      ctx.bezierCurveTo(-0.38, -0.9, 0.38, -0.92, 0.42, -0.74);
      ctx.bezierCurveTo(0.47, -0.52, 0.42, -0.08, 0.27, 0.02);
      ctx.closePath();
    };
    const kapsul = (s) => {
      ctx.beginPath();
      ctx.moveTo(s.bx, s.by);
      ctx.lineTo(s.tx, s.ty);
    };

    // 1) dış çizgi: hepsinin birleşik silueti
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = CIZGI;
    for (const s of [...parmaklar, basparmak]) {
      kapsul(s);
      ctx.lineWidth = s.r * 2 + 2 * L;
      ctx.stroke();
    }
    avuc();
    ctx.lineWidth = 2 * L;
    ctx.stroke();
    // bilek bandı dış çizgisi
    const bant = () => {
      ctx.beginPath();
      ctx.moveTo(-0.33, 0.0);
      ctx.quadraticCurveTo(0, 0.07, 0.33, 0.0);
      ctx.lineTo(0.3, 0.2);
      ctx.quadraticCurveTo(0, 0.27, -0.3, 0.2);
      ctx.closePath();
    };
    bant();
    ctx.stroke();

    // 2) parmaklar: her biri kendi ince çizgisiyle (birbirinden ayrılsın)
    for (const s of [basparmak, ...[...parmaklar].reverse()]) {
      kapsul(s);
      ctx.strokeStyle = CIZGI;
      ctx.lineWidth = s.r * 2 + L * 1.1;
      ctx.stroke();
      ctx.strokeStyle = ELDIVEN;
      ctx.lineWidth = s.r * 2 - L * 0.5;
      ctx.stroke();
      // parmak ucunda hafif ışık
      ctx.beginPath();
      ctx.arc(s.tx - s.r * 0.25, s.ty - s.r * 0.1, s.r * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fill();
      // bükülmüş parmakta boğum çizgisi
      if (s.kv > 0.35) {
        ctx.beginPath();
        const mx = s.tx + (s.bx - s.tx) * 0.15;
        const my = s.ty + (s.by - s.ty) * 0.15;
        ctx.arc(mx, my, s.r * 0.55, 0.3 * Math.PI, 0.7 * Math.PI);
        ctx.strokeStyle = 'rgba(42,36,33,0.45)';
        ctx.lineWidth = L * 0.6;
        ctx.stroke();
      }
    }

    // 3) avuç (parmak tabanlarını örter)
    avuc();
    ctx.fillStyle = ELDIVEN;
    ctx.fill();
    // avuçta gölge (ışık sol üstten)
    ctx.save();
    avuc();
    ctx.clip();
    ctx.fillStyle = ELDIVEN_GOLGE;
    ctx.beginPath();
    ctx.ellipse(0.28, -0.1, 0.32, 0.55, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // eldiven sırtındaki üç çizgi (klasik çizgi film eldiveni)
    ctx.strokeStyle = 'rgba(42,36,33,0.28)';
    ctx.lineWidth = L * 0.7;
    for (const ox of [-0.1, 0.03, 0.16]) {
      ctx.beginPath();
      ctx.moveTo(ox, -0.56);
      ctx.quadraticCurveTo(ox + 0.012, -0.47, ox - 0.005, -0.38);
      ctx.stroke();
    }

    // 4) bilek bandı (oyuncu rengi)
    bant();
    ctx.fillStyle = renk;
    ctx.fill();
    ctx.strokeStyle = CIZGI;
    ctx.lineWidth = L * 1.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = L;
    ctx.beginPath();
    ctx.moveTo(-0.24, 0.06);
    ctx.quadraticCurveTo(0, 0.11, 0.24, 0.06);
    ctx.stroke();
    ctx.restore();
  }
}

// Kolun ekranda nereden geleceği. Kendi kolum tercihen alttan, karşı kol tercihen üstten gelir; el başka bir
// kenara çok yakınsa kol o kenardan gelir (ekranı boydan boya kesmesin). Kenar değişimi
// gecikmeli (sık sık atlamasın) ve çapa yumuşakça kayar.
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
