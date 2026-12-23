// Oyun durumu. Saf veri + olay uygulama. DOM yok, ağ yok.
// Host olay üretir, herkes (host dahil) aynı olayları aynı sırayla uygular.

import { AYARLAR } from '../ayarlar.js';
import { rastgeleUret, karistir } from './rastgele.js';
import { komsular } from './kesim.js';

export const RENKLER = ['#e8743b', '#3b82c4', '#3fa34d', '#b04fc4'];

export function bosDurum() {
  return {
    surum: 1,
    asama: 'bekleme', // bekleme | aktarim | oyun | bitti
    yapboz: null,
    yapbozNo: 0,
    gruplar: {},
    parcaGrup: [],
    oyuncular: {}, // oyuncuId -> { renk, yer (0..3), bagli }
    sakaSeviye: AYARLAR.saka.varsayilan,
    koruma: {}, // oyuncuId -> bitiş zamanı (host saati)
    sira: 0,
  };
}

export function kopya(d) {
  return JSON.parse(JSON.stringify(d));
}

// Masayı ve ilk dağılımı hesapla. Sadece host çağırır; sonuç olayla gider.
export function yapbozKur({ tohum, sutun, satir, gen, yuk, gorselHash, adet }) {
  const pw = gen / sutun;
  const ph = yuk / satir;
  const s = Math.min(pw, ph);
  const rnd = rastgeleUret((tohum ^ 0x9e3779b9) >>> 0);
  const hucreW = pw * 1.32;
  const hucreH = ph * 1.32;
  const bosluk = 0.35 * s;
  const ORAN = 1.6;
  let H = Math.max(yuk + 2 * hucreH + 2 * bosluk, (gen + 2 * hucreW + 2 * bosluk) / ORAN);
  let hucreler = [];
  let masa = null;
  for (let deneme = 0; deneme < 80; deneme++) {
    const W = H * ORAN;
    const mx = (W - gen) / 2;
    const my = (H - yuk) / 2;
    masa = { x: -mx, y: -my, w: W, h: H };
    const kolon = Math.floor(W / hucreW);
    const sira = Math.floor(H / hucreH);
    const ox = masa.x + (W - kolon * hucreW) / 2;
    const oy = masa.y + (H - sira * hucreH) / 2;
    hucreler = [];
    for (let j = 0; j < sira; j++) {
      for (let i = 0; i < kolon; i++) {
        const x = ox + i * hucreW;
        const y = oy + j * hucreH;
        const kesisir = x < gen + bosluk && x + hucreW > -bosluk && y < yuk + bosluk && y + hucreH > -bosluk;
        if (!kesisir) hucreler.push([x + hucreW / 2, y + hucreH / 2]);
      }
    }
    if (hucreler.length >= adet) break;
    H *= 1.06;
  }
  karistir(hucreler, rnd);
  const gruplar = {};
  const parcaGrup = [];
  for (let id = 0; id < adet; id++) {
    const c = id % sutun;
    const r = (id - c) / sutun;
    const [mxc, myc] = hucreler[id];
    const jx = (rnd() - 0.5) * 0.12 * pw;
    const jy = (rnd() - 0.5) * 0.12 * ph;
    gruplar[id] = {
      x: yuvarla(mxc + jx - (c * pw + pw / 2)),
      y: yuvarla(myc + jy - (r * ph + ph / 2)),
      p: [id],
      t: null,
      o: false,
      r: false,
      ox: 0,
      oy: 0,
    };
    parcaGrup.push(id);
  }
  return {
    yapboz: { tohum, sutun, satir, gen, yuk, pw, ph, s, gorselHash, adet, masa },
    gruplar,
    parcaGrup,
  };
}

export function yuvarla(v) {
  return Math.round(v * 1000) / 1000;
}

// Bir olayı duruma uygula. Saf ve sıralı: aynı olay dizisi aynı durumu verir.
export function olayUygula(d, o) {
  switch (o.tip) {
    case 'oyuncu': {
      const v = d.oyuncular[o.o] || {};
      d.oyuncular[o.o] = { renk: o.renk ?? v.renk, yer: o.yer ?? v.yer, bagli: o.bagli };
      break;
    }
    case 'yapboz': {
      // kopya: aynı olay nesnesi birden fazla duruma uygulanabilir
      d.yapboz = kopya(o.yapboz);
      d.gruplar = kopya(o.gruplar);
      d.parcaGrup = [...o.parcaGrup];
      d.yapbozNo = o.yapbozNo;
      d.asama = o.asama;
      break;
    }
    case 'asama':
      d.asama = o.asama;
      break;
    case 'ayar':
      d.sakaSeviye = o.sakaSeviye;
      break;
    case 'tutuldu': {
      const g = d.gruplar[o.g];
      g.t = o.o;
      g.ox = o.ox;
      g.oy = o.oy;
      break;
    }
    case 'serbest': {
      const g = d.gruplar[o.g];
      if (!g) break;
      g.t = null;
      if (o.x !== undefined) {
        g.x = o.x;
        g.y = o.y;
      }
      break;
    }
    case 'birakildi': {
      const hedef = d.gruplar[o.hedef];
      for (const b of o.birlesen) {
        if (b === o.hedef) continue;
        const bg = d.gruplar[b];
        for (const pid of bg.p) {
          hedef.p.push(pid);
          d.parcaGrup[pid] = o.hedef;
        }
        delete d.gruplar[b];
      }
      hedef.p.sort((a, b) => a - b);
      hedef.x = o.hx;
      hedef.y = o.hy;
      hedef.t = null;
      hedef.o = o.oturdu;
      break;
    }
    case 'ters': {
      const g = d.gruplar[o.g];
      g.r = o.ters;
      break;
    }
    case 'kaydir': {
      // şakalar: grup bir yere kayar (tutulmuyorsa)
      const g = d.gruplar[o.g];
      g.t = null;
      g.x = o.x;
      g.y = o.y;
      break;
    }
    case 'koruma':
      d.koruma[o.o] = o.bitis;
      break;
    case 'cekismeSonu': {
      const g = d.gruplar[o.g];
      if (g && !o.iptal && o.kazanan && o.ox !== undefined) {
        g.t = o.kazanan;
        g.x = o.x;
        g.y = o.y;
        g.ox = o.ox;
        g.oy = o.oy;
      }
      break;
    }
    case 'vurus':
      for (const k of o.dusen) {
        const g = d.gruplar[k.g];
        if (!g) continue;
        g.t = null;
        g.x = k.x;
        g.y = k.y;
      }
      break;
    default:
      // bilinmeyen olaylar (sadece görsel şakalar) durumu değiştirmez
      break;
  }
  d.sira = o.sira;
}

// Bırakma sonucu: birleşme ve yerine oturma. Sadece host hesaplar.
export function birakmaSonucu(d, gid, x, y) {
  const yb = d.yapboz;
  const esik = AYARLAR.yapboz.birlesmeEsigi * yb.s;
  const otEsik = AYARLAR.yapboz.oturmaEsigi * yb.s;
  const g = d.gruplar[gid];
  let hx = x;
  let hy = y;
  let oturdu = false;
  const birlesen = new Set([gid]);
  if (!g.r) {
    // komşu gruplar
    const adaylar = new Set();
    for (const pid of g.p) {
      for (const k of komsular(yb.sutun, yb.satir, pid)) {
        const kg = d.parcaGrup[k];
        if (kg === gid) continue;
        const n = d.gruplar[kg];
        if (n.t !== null || n.r) continue;
        if (Math.abs(n.x - x) < esik && Math.abs(n.y - y) < esik) adaylar.add(kg);
      }
    }
    if (adaylar.size) {
      const liste = [...adaylar].sort((a, b) => a - b);
      const oturan = liste.find((k) => d.gruplar[k].o);
      const ana = oturan !== undefined ? oturan : liste[0];
      hx = d.gruplar[ana].x;
      hy = d.gruplar[ana].y;
      oturdu = d.gruplar[ana].o;
      for (const k of liste) birlesen.add(k);
    }
    if (!oturdu && Math.abs(hx) < otEsik && Math.abs(hy) < otEsik) {
      hx = 0;
      hy = 0;
      oturdu = true;
    }
    if (oturdu) {
      // yerine oturan grup, değdiği diğer oturmuş gruplarla tek grup olur
      let degisti = true;
      while (degisti) {
        degisti = false;
        for (const b of [...birlesen]) {
          for (const pid of d.gruplar[b].p) {
            for (const k of komsular(yb.sutun, yb.satir, pid)) {
              const kg = d.parcaGrup[k];
              if (!birlesen.has(kg) && d.gruplar[kg].o) {
                birlesen.add(kg);
                degisti = true;
              }
            }
          }
        }
      }
    }
  }
  const hepsi = [...birlesen].sort((a, b) => a - b);
  const oturanlar = hepsi.filter((k) => d.gruplar[k].o);
  const hedef = oturanlar.length ? oturanlar[0] : hepsi[0];
  return { hedef, hx: yuvarla(hx), hy: yuvarla(hy), birlesen: hepsi, oturdu };
}

export function hepsiOturdu(d) {
  const gs = Object.values(d.gruplar);
  return gs.length > 0 && gs.every((g) => g.o);
}

// Kesin durumun özeti. Tutulan grubun anlık konumu (sürekli değişir) dahil değil.
export function durumOzeti(d) {
  const parcalar = [];
  const anahtarlar = Object.keys(d.gruplar)
    .map(Number)
    .sort((a, b) => a - b);
  for (const k of anahtarlar) {
    const g = d.gruplar[k];
    const konum = g.t === null ? `${g.x},${g.y}` : 'tutuluyor';
    parcalar.push(`${k}:${konum}:${g.p.join('.')}:${g.t}:${g.o ? 1 : 0}:${g.r ? 1 : 0}`);
  }
  const oyuncular = Object.keys(d.oyuncular)
    .sort()
    .map((k) => `${k}=${d.oyuncular[k].yer}`)
    .join(',');
  const metin = `${d.asama}|${d.yapbozNo}|${d.sakaSeviye}|${d.yapboz ? d.yapboz.tohum : '-'}|${oyuncular}|${parcalar.join(';')}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < metin.length; i++) {
    h ^= metin.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

// Bir noktanın altındaki en üstteki grup (dikdörtgen yaklaşımı). Testler ve dokunmatik için.
export function noktadakiGrup(d, x, y, siralama) {
  const yb = d.yapboz;
  if (!yb) return null;
  const pay = 0.05 * yb.s;
  const liste = siralama || Object.keys(d.gruplar).map(Number);
  for (let i = liste.length - 1; i >= 0; i--) {
    const gid = liste[i];
    const g = d.gruplar[gid];
    if (!g) continue;
    for (const pid of g.p) {
      const c = pid % yb.sutun;
      const r = (pid - c) / yb.sutun;
      const px = c * yb.pw + g.x;
      const py = r * yb.ph + g.y;
      if (x >= px - pay && x <= px + yb.pw + pay && y >= py - pay && y <= py + yb.ph + pay) return gid;
    }
  }
  return null;
}
