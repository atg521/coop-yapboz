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
    sure: bosSure(),
    elele: null, // [a, b]  el ele tutuşan iki oyuncu (görüntü)
    eleleAcan: null, // avuç açmada avucunu açan (a ya da b)
    sinek: null, // { x, y }  masadaki sinek (görüntü)
    ordek: null, // { x, y, no }  masadaki lastik ördek
    tekrar: null, // yapboz bitince: hızlı tekrar kaydı (js/cekirdek/tekrar.js)
    balon: null, // { b: { x, y, h, vx, vy, vh }, no }  havadaki balon (son vuruştaki hâli)
    yapisKullanan: {}, // yer -> bu yapbozda sürdüğü yapıştırıcı sayısı
    muzlar: {}, // no -> { x, y, a, o }  masadaki muz kabukları
    muzKullanan: {}, // yer -> bu yapbozda koyduğu muz kabuğu sayısı
    top: null, // { x, y, a, no }  masadaki top (a: baktığı yön, radyan)
    surpriz: null, // { ad, no }  süren sürpriz (bkz. cekirdek/surpriz.js)
    sarki: null, // ortak şarkı: { id, no, oynuyor, konum, an } (ortak-sarki.js)
    sira: 0,
  };
}

// Süre: birikmiş (ms) + çalışıyorsa host saatiyle başlama anından beri geçen. duvar: başlama anının
// Date.now() değeri (host sayfası yenilenince süreyi kaldığı yerden sürdürmek için).
export function bosSure() {
  return { birikmis: 0, basla: null, duvar: null, durdu: false, bitti: false };
}

// süre (ms), şimdi: host saatiyle şimdi
export function gecenSure(s, simdi) {
  if (!s) return 0;
  return s.basla === null ? s.birikmis : s.birikmis + Math.max(0, simdi - s.basla);
}

// a çeyrek tur (saat yönünde, ekranda y aşağı) döndürülmüş vektör. Tam sayı işlemi: her motorda aynı.
export function dondur(a, x, y) {
  switch (((a % 4) + 4) % 4) {
    case 1:
      return [-y, x];
    case 2:
      return [-x, -y];
    case 3:
      return [y, -x];
    default:
      return [x, y];
  }
}

// Grubun parçalarının doğru yerdeki ortası (döndürme merkezi için)
export function grupOrtasi(yb, g) {
  let sx = 0;
  let sy = 0;
  for (const pid of g.p) {
    const c = pid % yb.sutun;
    const r = (pid - c) / yb.sutun;
    sx += c * yb.pw + yb.pw / 2;
    sy += r * yb.ph + yb.ph / 2;
  }
  return [sx / g.p.length, sy / g.p.length];
}

// Bu grup oturursa yapboz biter mi (oturmamış tek grup bu mu)
export function sonGrupMu(d, gid) {
  for (const [k, g] of Object.entries(d.gruplar)) if (Number(k) !== gid && !g.o) return false;
  return true;
}

export function kopya(d) {
  return JSON.parse(JSON.stringify(d));
}

// Masayı ve ilk dağılımı hesapla. Sadece host çağırır; sonuç olayla gider.
// Grup dönüşümü: dünya noktası = dondur(a, doğru yerdeki nokta) + (x, y). a = 0 iken eski öteleme.
// Paylaşılmış parçalar: yapboz.sahip[pid] = 0 (oda kuranın tarafı) ya da 1 (arkadaşın tarafı).
// Tek duran parçayı yalnız kendi tarafındaki oyuncu tutar; başka parçayla birleşen grup herkese açık.
// Taraf oyuncunun yerinden gelir (oda kuran yer 0): arkadaş yeniden girip yeni kimlik alsa da tarafı aynı.
export function oyuncuTarafi(d, oid) {
  const p = d.oyuncular[oid];
  return p && p.yer === 0 ? 0 : 1;
}

export function grupSahibi(d, gid) {
  const yb = d.yapboz;
  const g = d.gruplar[gid];
  if (!yb || !yb.sahip || !g || g.p.length !== 1) return null;
  const s = yb.sahip[g.p[0]];
  return s === 0 || s === 1 ? s : null;
}

// oid bu grubu ilk el olarak tutamaz mı (başkasının parçası). Tutulan gruba ikinci el olarak tutunmak
// serbest (sahibi elinde tutarken arkadaşı yardım eder, son parça iki elle oturur). Sahibinin tarafında
// bağlı kimse yoksa parça herkese açılır: arkadaş kopunca oyun kilitlenmez.
export function sahipKilidi(d, oid, gid) {
  const s = grupSahibi(d, gid);
  if (s === null) return false;
  const g = d.gruplar[gid];
  if (g.t !== null) return false;
  if (oyuncuTarafi(d, oid) === s) return false;
  return Object.entries(d.oyuncular).some(([k, p]) => p.bagli && oyuncuTarafi(d, k) === s);
}

// sahte parça: kimliği gerçek parça sayısından büyük (ızgarada tahtanın altındaki satırlarda durur)
export function sahteMi(yb, pid) {
  return !!(yb && pid >= yb.adet);
}
export function sahteGrupMu(d, g) {
  return !!(g && d.yapboz && g.p.some((pid) => pid >= d.yapboz.adet));
}

export function yapbozKur({ tohum, sutun, satir, gen, yuk, gorselHash, adet, donuk, paylasim, gizli, karanlik, sahte, sarki, video }) {
  const pw = gen / sutun;
  const ph = yuk / satir;
  const s = Math.min(pw, ph);
  const rnd = rastgeleUret((tohum ^ 0x9e3779b9) >>> 0);
  // sahte parçalar: sayı ve her birinin biçim kaynağı (gerçek bir parça) ile resimdeki yeri (aynalanmış)
  const S = AYARLAR.sahte;
  const k = sahte ? Math.max(S.enAz, Math.min(S.enCok, Math.round(adet * S.oran))) : 0;
  const srnd = rastgeleUret((tohum ^ 0x51ed270b) >>> 0);
  const sahteler = [];
  for (let j = 0; j < k; j++) {
    sahteler.push({ p: adet + j, k: Math.floor(srnd() * adet), u: yuvarla((0.15 + 0.7 * srnd()) * gen), v: yuvarla((0.15 + 0.7 * srnd()) * yuk) });
  }
  const N = adet + k;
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
    if (hucreler.length >= N) break;
    H *= 1.06;
  }
  karistir(hucreler, rnd);
  // paylaşılmış parçalar: yarısı oda kuranın, yarısı arkadaşın; oda kuranınkiler masanın solunda,
  // arkadaşınkiler sağında başlar (kullanılan hücreler soldan sağa sıralanıp ikiye bölünür)
  let sahip = null;
  if (paylasim) {
    const sira = [...Array(N).keys()];
    karistir(sira, rnd);
    sahip = new Array(N).fill(1);
    for (let i = 0; i < Math.ceil(N / 2); i++) sahip[sira[i]] = 0;
    const kullanilan = hucreler.slice(0, N).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const sol = kullanilan.slice(0, Math.ceil(N / 2));
    const sag = kullanilan.slice(Math.ceil(N / 2));
    karistir(sol, rnd);
    karistir(sag, rnd);
    const yeni = [];
    for (let id = 0; id < N; id++) yeni.push(sahip[id] === 0 ? sol.pop() : sag.pop());
    hucreler = yeni;
  } else if (k) {
    // sahteler gerçeklerin arasına karışsın (hücreler zaten karışık; yine de sona kalmasınlar)
    karistir(hucreler, srnd);
  }
  const gruplar = {};
  const parcaGrup = [];
  for (let id = 0; id < N; id++) {
    const c = id % sutun;
    const r = (id - c) / sutun;
    const [mxc, myc] = hucreler[id];
    const jx = (rnd() - 0.5) * 0.12 * pw;
    const jy = (rnd() - 0.5) * 0.12 * ph;
    const a = donuk ? Math.floor(rnd() * 4) % 4 : 0;
    const [rx, ry] = dondur(a, c * pw + pw / 2, r * ph + ph / 2);
    gruplar[id] = {
      x: yuvarla(mxc + jx - rx),
      y: yuvarla(myc + jy - ry),
      p: [id],
      t: null,
      o: false,
      r: false,
      a,
      ox: 0,
      oy: 0,
      t2: null, // ikinci tutan (iki elle taşıma)
      ox2: 0,
      oy2: 0,
    };
    parcaGrup.push(id);
  }
  return {
    yapboz: { tohum, sutun, satir, gen, yuk, pw, ph, s, gorselHash, adet, masa, donuk: !!donuk, ...(sahip ? { sahip } : {}), ...(gizli ? { gizli: true } : {}), ...(karanlik ? { karanlik: true } : {}), ...(k ? { sahte: sahteler } : {}), ...(sarki ? { sarki: true } : {}), ...(video ? { video: true } : {}) },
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
      d.oyuncular[o.o] = { renk: o.renk ?? v.renk, yer: o.yer ?? v.yer, bagli: o.bagli, yuzuk: v.yuzuk ?? null };
      break;
    }
    case 'yuzuk': {
      if (d.oyuncular[o.o]) d.oyuncular[o.o].yuzuk = o.yuzuk === 'yok' ? null : o.yuzuk;
      break;
    }
    case 'yapboz': {
      // kopya: aynı olay nesnesi birden fazla duruma uygulanabilir
      d.yapboz = kopya(o.yapboz);
      d.gruplar = kopya(o.gruplar);
      d.parcaGrup = [...o.parcaGrup];
      d.yapbozNo = o.yapbozNo;
      d.asama = o.asama;
      d.sure = bosSure();
      d.elele = null;
      d.eleleAcan = null;
      d.sinek = null;
      d.ordek = null;
      d.tekrar = null;
      d.balon = null;
      d.yapisKullanan = {};
      d.muzlar = {};
      d.muzKullanan = {};
      d.top = null;
      d.surpriz = null;
      d.gorselHata = null;
      break;
    }
    case 'sure':
      d.sure = { ...o.sure };
      break;
    case 'ayrildi':
    case 'supurdu':
      // parçaları ayır / avuçla süpür: gevşek küçük gruplar yeni yerlerine
      for (const k of o.kaymalar) {
        const g = d.gruplar[k.g];
        if (!g || g.t !== null || g.o || g.s) continue;
        g.x = k.x;
        g.y = k.y;
      }
      break;
    case 'saklandi': {
      // parça saklayanın koluna girdi: masada görünmez, kimse tutamaz
      const g = d.gruplar[o.g];
      if (!g) break;
      g.t = null;
      g.t2 = null;
      g.s = o.o;
      if (o.x !== undefined) {
        g.x = o.x;
        g.y = o.y;
      }
      break;
    }
    case 'cikti': {
      // saklı parça koldan masaya düştü
      const g = d.gruplar[o.g];
      if (!g) break;
      g.s = null;
      g.x = o.x;
      g.y = o.y;
      break;
    }
    case 'sarki':
      d.sarki = o.sarki ? { ...o.sarki } : null;
      break;
    case 'gorselHata':
      d.gorselHata = { o: o.o, hash: o.hash };
      break;
    case 'sahteCikti': {
      // sahte parça masadan düştü: oyundan çıkar
      const g = d.gruplar[o.g];
      if (g) {
        for (const pid of g.p) d.parcaGrup[pid] = null;
        delete d.gruplar[o.g];
      }
      break;
    }
    case 'elele':
      d.elele = [...o.o];
      d.eleleAcan = o.acan || null;
      break;
    case 'eleleBitti':
      d.elele = null;
      d.eleleAcan = null;
      break;
    case 'yerlestir':
      // deneme modu: verilen gruplar yerine oturur (bitişi denemek için)
      for (const k of o.gruplar) {
        const g = d.gruplar[k];
        if (!g) continue;
        g.x = 0;
        g.y = 0;
        g.a = 0;
        g.o = true;
        g.r = false;
      }
      break;
    case 'surpriz':
      // sürprizler: başladı / bitti (ara olaylar görüntü içindir; masayı değiştirenler kendi alanlarını yazar)
      if (o.h === 'bas') d.surpriz = { ad: o.ad, no: o.no };
      else if (o.h === 'bit') d.surpriz = null;
      break;
    case 'top': {
      // top: gel/git; atis: üstüne bırakılan parça arkadaşa doğru uçtu (yeri hemen yazılır); el: görüntü
      if (o.h === 'gel') d.top = { x: o.x, y: o.y, a: o.a, no: o.no };
      else if (o.h === 'git') d.top = null;
      else if (o.h === 'atis') {
        if (d.top) d.top = { ...d.top, a: o.a };
        const g = d.gruplar[o.g];
        if (g) {
          g.t = null;
          g.t2 = null;
          g.x = o.x;
          g.y = o.y;
        }
      } else if (o.h === 'el' && d.top) d.top = { ...d.top, a: o.a };
      break;
    }
    case 'muz': {
      // muz kabuğu: koy (masaya), kaydi (elinde parçayla üstünden geçen elin parçası kaçtı, kabuk gitti)
      if (!d.muzlar) d.muzlar = {};
      if (o.h === 'koy') {
        d.muzlar[o.no] = { x: o.x, y: o.y, a: o.a, o: o.o };
        const p = d.oyuncular[o.o];
        if (!d.muzKullanan) d.muzKullanan = {};
        if (p) d.muzKullanan[p.yer] = (d.muzKullanan[p.yer] || 0) + 1;
      } else if (o.h === 'kaydi') {
        delete d.muzlar[o.no];
        const g = d.gruplar[o.g];
        if (g) {
          g.t = null;
          g.t2 = null;
          g.x = o.x;
          g.y = o.y;
        }
      }
      break;
    }
    case 'yapis': {
      // yapıştırıcı: sur (g.yz = süren), yapisti (g.yp = eli yapışan), kurtuldu
      const g = d.gruplar[o.g];
      if (o.h === 'sur') {
        const p = d.oyuncular[o.o];
        if (!d.yapisKullanan) d.yapisKullanan = {};
        if (p) d.yapisKullanan[p.yer] = (d.yapisKullanan[p.yer] || 0) + 1;
        if (g) g.yz = o.o;
      } else if (o.h === 'yapisti' && g) {
        delete g.yz;
        g.yp = o.o;
      } else if (o.h === 'kurtuldu' && g) delete g.yp;
      break;
    }
    case 'balon':
      // balon: gel/vur son hâlini yazar; pat: yanındaki gevşek parçalar dağılır; git/pat: masadan kalkar
      if (o.h === 'gel') d.balon = { b: { ...o.b }, no: o.no };
      else if (o.h === 'vur' && d.balon) d.balon = { ...d.balon, b: { ...o.b } };
      else if (o.h === 'pat' || o.h === 'git') {
        d.balon = null;
        for (const k of o.kaymalar || []) {
          const g = d.gruplar[k.g];
          if (!g || g.t !== null || g.o || g.s) continue;
          g.x = k.x;
          g.y = k.y;
        }
      }
      break;
    case 'tekrar':
      // yapboz bitti: oyunun kısa kaydı (iki ekranda da oynatılır)
      d.tekrar = kopya(o.kayit);
      break;
    case 'ordek':
      // lastik ördek: masada durduğu yer (git: masadan kalktı)
      if (o.h === 'dus') d.ordek = { x: o.x, y: o.y, no: o.no };
      else if (o.h === 'git') d.ordek = null;
      break;
    case 'sinek':
      d.sinek = o.h === 'git' ? null : { x: o.x, y: o.y, el: o.h === 'kon' ? o.o : null };
      // kaplumbağa parçayı sırtında götürüyor: o yolda kimsede değil, tutulamaz
      if (o.h === 'tasi' && d.gruplar[o.g]) d.gruplar[o.g].k = o.o;
      break;
    case 'zorla': {
      // parça tahtada uymadığı yere eğreti girdi: o yerde durur, oturmuş sayılmaz, birleşmez
      const g = d.gruplar[o.g];
      if (!g) break;
      g.t = null;
      g.t2 = null;
      g.x = o.x;
      g.y = o.y;
      g.zr = { h: o.h };
      break;
    }
    case 'firladi': {
      const g = d.gruplar[o.g];
      if (!g) break;
      g.x = o.x;
      g.y = o.y;
      g.zr = null;
      break;
    }
    case 'dusurdu': {
      // yorulan el kısmı bıraktı: olduğu yerde, dağılmadan
      const g = d.gruplar[o.g];
      if (!g) break;
      g.t = null;
      g.t2 = null;
      delete g.yp;
      g.x = o.x;
      g.y = o.y;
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
    case 'tutuldu2': {
      const g = d.gruplar[o.g];
      if (!g) break;
      g.t2 = o.o;
      g.ox2 = o.ox;
      g.oy2 = o.oy;
      break;
    }
    case 'elCekti': {
      // iki tutandan biri bıraktı (ya da çekiştirmede kaybetti): kalan tek tutan olur
      const g = d.gruplar[o.g];
      if (!g) break;
      g.t = o.t;
      g.ox = o.ox;
      g.oy = o.oy;
      g.t2 = null;
      g.x = o.x;
      g.y = o.y;
      break;
    }
    case 'carpma': {
      // hızlı gelen el parça tutan ele çarptı
      const g = d.gruplar[o.g];
      if (!g) break;
      g.x = o.x;
      g.y = o.y;
      g.t2 = null;
      if (o.kalan) {
        g.t = o.kalan;
        g.ox = o.ox;
        g.oy = o.oy;
      } else g.t = null;
      break;
    }
    case 'serbest': {
      const g = d.gruplar[o.g];
      if (!g) break;
      g.t = null;
      g.t2 = null;
      delete g.yp;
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
      hedef.t2 = null;
      hedef.o = o.oturdu;
      delete hedef.yp;
      // kaplumbağa parçayı bıraktı
      if (o.kargo) delete hedef.k;
      // kaplumbağanın sırtına bırakıldı
      if (o.yukle) hedef.k = o.yukle;
      break;
    }
    case 'durduruldu': {
      // kayan parça bir ele değip yolda durdu
      const g = d.gruplar[o.g];
      if (!g) break;
      g.x = o.x;
      g.y = o.y;
      break;
    }
    case 'dondu': {
      const g = d.gruplar[o.g];
      if (!g) break;
      g.a = o.a;
      g.x = o.x;
      g.y = o.y;
      if (o.ox !== undefined) {
        g.ox = o.ox;
        g.oy = o.oy;
      }
      break;
    }
    case 'ters': {
      const g = d.gruplar[o.g];
      g.r = o.ters;
      break;
    }
    case 'sarsinti': {
      // masa sarsıldı: gevşek küçük gruplar biraz kayar (tutulan ya da oturmuş olan oynamaz)
      for (const k of o.kaymalar) {
        const g = d.gruplar[k.g];
        if (!g || g.t !== null || g.o) continue;
        g.x = k.x;
        g.y = k.y;
      }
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
        if (kg === gid || kg === null || kg === undefined || !d.gruplar[kg]) continue;
        const n = d.gruplar[kg];
        if (n.t !== null || n.r || n.zr || n.s || n.k) continue;
        // aynı açıda ve aynı ötelemedeyse birbirine oturur
        if ((n.a || 0) !== (g.a || 0)) continue;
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
    // sahte parça hiçbir yere oturmaz (komşusu da yok)
    if (!oturdu && !(g.a || 0) && !sahteGrupMu(d, g) && Math.abs(hx) < otEsik && Math.abs(hy) < otEsik) {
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
  // sahte parçalar sayılmaz
  const gs = Object.values(d.gruplar).filter((g) => !sahteGrupMu(d, g));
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
    parcalar.push(`${k}:${konum}:${g.p.join('.')}:${g.t}:${g.t2 || null}:${g.o ? 1 : 0}:${g.r ? 1 : 0}:${g.a || 0}:${g.zr ? g.zr.h : '-'}:${g.s || '-'}:${g.k || '-'}:${g.yz || '-'}:${g.yp || '-'}`);
  }
  const oyuncular = Object.keys(d.oyuncular)
    .sort()
    .map((k) => `${k}=${d.oyuncular[k].yer}`)
    .join(',');
  const sr = d.sure || bosSure();
  const metin = `${d.asama}|${sr.durdu ? 1 : 0}${sr.bitti ? 1 : 0}${sr.basla === null ? 0 : 1}|${d.yapbozNo}|${d.sakaSeviye}|${d.yapboz ? d.yapboz.tohum : '-'}|${oyuncular}|${parcalar.join(';')}`;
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
    // noktayı grubun doğru-yer koordinatına geri çevir
    const [lx, ly] = dondur(4 - (g.a || 0), x - g.x, y - g.y);
    for (const pid of g.p) {
      const c = pid % yb.sutun;
      const r = (pid - c) / yb.sutun;
      const px = c * yb.pw;
      const py = r * yb.ph;
      if (lx >= px - pay && lx <= px + yb.pw + pay && ly >= py - pay && ly <= py + yb.ph + pay) return gid;
    }
  }
  return null;
}
