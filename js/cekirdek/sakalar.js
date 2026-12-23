// Şakalar. Hepsine host karar verir; sonuç olay olarak herkese gider.
// Kurallar: oturmuş parçaya dokunulmaz, ilerleme silinmez, her şakanın bekleme süresi var,
// şaka yiyen kısa bir süre korunur. Ayarlar js/ayarlar.js içinde (saka).

import { AYARLAR } from '../ayarlar.js';
import { yuvarla } from './durum.js';

const S = AYARLAR.saka;
const sonlu = (v) => typeof v === 'number' && Number.isFinite(v);

export class SakaHost {
  constructor(host) {
    this.h = host;
    host.sakaHost = this;
    this.bekleme = {}; // oid -> tur -> zaman
    this.cekisme = new Map(); // grup -> { sahip, kapan, sayi }
    this.vurus = new Map(); // oid -> true
    this.beslikBekleyen = new Map(); // oid -> bitiş
    this.sonEl = {}; // oid -> {x, y}  host'un gördüğü son el konumu
  }

  get d() {
    return this.h.durum;
  }

  carpan() {
    return this.d.sakaSeviye === 'cok' ? S.cokCarpani : 1;
  }

  // beşlik bir şaka değil, selamlaşma: şakalar kapalıyken de çalışır
  acik(tur) {
    return tur === 'beslik' || this.d.sakaSeviye !== 'kapali';
  }

  hazir(oid, tur) {
    const t = (this.bekleme[oid] && this.bekleme[oid][tur]) || 0;
    return this.h.saat() >= t;
  }

  beklet(oid, tur) {
    if (!this.bekleme[oid]) this.bekleme[oid] = {};
    this.bekleme[oid][tur] = this.h.saat() + S[tur].bekleme * this.carpan();
  }

  korumali(oid) {
    return (this.d.koruma[oid] || 0) > this.h.saat();
  }

  korumaVer(oid, ms) {
    this.h.olay({ tip: 'koruma', o: oid, bitis: Math.round(this.h.saat() + ms) });
  }

  elGuncelle(oid, x, y) {
    this.sonEl[oid] = { x, y };
  }

  tutmaEngelli() {
    return false;
  }

  oyuncuGitti(oid) {
    for (const [g, c] of [...this.cekisme]) if (c.sahip === oid || c.kapan === oid) this.cekismeKarar(g, true);
    this.vurus.delete(oid);
    this.beslikBekleyen.delete(oid);
    delete this.sonEl[oid];
  }

  grupBirakildi(g) {
    if (this.cekisme.has(g)) this.cekismeKarar(g, true);
  }

  bagliMi(oid) {
    return !!(this.d.oyuncular[oid] && this.d.oyuncular[oid].bagli);
  }

  serbestGrup(g) {
    const gr = this.d.gruplar[g];
    return gr && gr.t === null && !gr.o ? gr : null;
  }

  grupMerkezi(g) {
    const yb = this.d.yapboz;
    const gr = this.d.gruplar[g];
    let x = 0;
    let y = 0;
    for (const pid of gr.p) {
      const c = pid % yb.sutun;
      const r = (pid - c) / yb.sutun;
      x += c * yb.pw + yb.pw / 2;
      y += r * yb.ph + yb.ph / 2;
    }
    return { x: x / gr.p.length + gr.x, y: y / gr.p.length + gr.y };
  }

  masadaTut(gr, x, y) {
    // grubun her parçası masada kalsın
    const yb = this.d.yapboz;
    const m = yb.masa;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const pid of gr.p) {
      const c = pid % yb.sutun;
      const r = (pid - c) / yb.sutun;
      minX = Math.min(minX, c * yb.pw);
      minY = Math.min(minY, r * yb.ph);
      maxX = Math.max(maxX, (c + 1) * yb.pw);
      maxY = Math.max(maxY, (r + 1) * yb.ph);
    }
    return {
      x: yuvarla(Math.min(Math.max(x, m.x - minX), m.x + m.w - maxX)),
      y: yuvarla(Math.min(Math.max(y, m.y - minY), m.y + m.h - maxY)),
    };
  }

  istek(oid, ist) {
    const d = this.d;
    if (d.asama !== 'oyun') return;
    const s = d.yapboz.s;
    switch (ist.tur) {
      case 'kap': {
        const gr = d.gruplar[ist.g];
        if (!gr || gr.t === null || gr.t === oid || gr.o) return;
        const sahip = gr.t;
        if (!this.acik('kapma') || !this.hazir(oid, 'kapma') || this.korumali(sahip)) return this.ret(oid, 'kap');
        if (this.h.tuttugu(oid) !== null || this.cekisme.has(ist.g)) return this.ret(oid, 'kap');
        for (const c of this.cekisme.values()) if (c.kapan === oid || c.sahip === oid) return this.ret(oid, 'kap');
        this.cekisme.set(ist.g, { sahip, kapan: oid, sayi: {} });
        this.beklet(oid, 'kapma');
        this.h.olay({ tip: 'cekisme', g: ist.g, sahip, kapan: oid, sure: S.kapma.sure });
        // iki taraf da tıklama sayısını yollar; gelmezse süre sonunda karar
        this.h.zamanla(S.kapma.sure + 900 + this.h.pencere() * 2, () => this.cekismeKarar(ist.g));
        break;
      }
      case 'cekismeSayi': {
        const c = this.cekisme.get(ist.g);
        if (!c || (oid !== c.sahip && oid !== c.kapan) || !sonlu(ist.sayi)) return;
        c.sayi[oid] = Math.max(0, Math.min(60, Math.floor(ist.sayi)));
        if (c.sayi[c.sahip] !== undefined && c.sayi[c.kapan] !== undefined) this.cekismeKarar(ist.g);
        break;
      }
      case 'vur': {
        if (!this.acik('vurma') || !this.hazir(oid, 'vurma') || this.vurus.has(oid) || this.h.tuttugu(oid) !== null) return this.ret(oid, 'vur');
        this.beklet(oid, 'vurma');
        this.vurus.set(oid, true);
        this.h.olay({ tip: 'vurusBasla', o: oid, sure: S.vurma.hazirlik });
        this.h.zamanla(S.vurma.hazirlik, () => this.vurusKarar(oid));
        break;
      }
      case 'cevirSaka': {
        const gr = this.serbestGrup(ist.g);
        if (!gr || gr.r || gr.p.length !== 1 || !this.acik('cevirme') || !this.hazir(oid, 'cevirme')) return this.ret(oid, 'cevirSaka');
        this.beklet(oid, 'cevirme');
        this.h.olay({ tip: 'ters', g: ist.g, ters: true, o: oid, saka: true });
        break;
      }
      case 'fiske': {
        const gr = this.serbestGrup(ist.g);
        const el = this.sonEl[oid];
        if (!gr || gr.p.length > 4 || !el || !this.acik('fiske') || !this.hazir(oid, 'fiske')) return this.ret(oid, 'fiske');
        const m = this.grupMerkezi(ist.g);
        let dx = m.x - el.x;
        let dy = m.y - el.y;
        const u = Math.sqrt(dx * dx + dy * dy);
        if (u < 1e-6) {
          dx = 1;
          dy = 0;
        } else {
          dx /= u;
          dy /= u;
        }
        const L = S.fiske.uzunluk * s;
        const k = this.masadaTut(gr, gr.x + dx * L, gr.y + dy * L);
        this.beklet(oid, 'fiske');
        this.h.olay({ tip: 'kaydir', g: ist.g, x: k.x, y: k.y, o: oid, anim: 'fiske', sure: S.fiske.sure });
        break;
      }
      case 'gidikla': {
        const hedef = ist.hedef;
        const a = this.sonEl[oid];
        const b = this.sonEl[hedef];
        if (hedef === oid || !this.bagliMi(hedef) || !a || !b || !this.acik('gidiklama') || !this.hazir(oid, 'gidiklama')) return this.ret(oid, 'gidikla');
        if (Math.hypot(a.x - b.x, a.y - b.y) > 1.3 * s) return this.ret(oid, 'gidikla');
        this.beklet(oid, 'gidiklama');
        this.h.olay({ tip: 'gidik', o: oid, hedef, sure: S.gidiklama.sure });
        break;
      }
      case 'beslik': {
        if (!this.hazir(oid, 'beslik')) return;
        const simdi = this.h.saat();
        const a = this.sonEl[oid];
        for (const [p, bitis] of this.beslikBekleyen) {
          const b = this.sonEl[p];
          if (p !== oid && bitis > simdi && a && b && Math.hypot(a.x - b.x, a.y - b.y) < S.beslik.mesafe * s) {
            this.beslikBekleyen.delete(p);
            this.beklet(oid, 'beslik');
            this.beklet(p, 'beslik');
            this.h.olay({ tip: 'beslik', o: [p, oid].sort(), x: yuvarla((a.x + b.x) / 2), y: yuvarla((a.y + b.y) / 2) });
            return;
          }
        }
        this.beslikBekleyen.set(oid, simdi + 1300);
        this.beklet(oid, 'beslik');
        this.h.olay({ tip: 'beslikIste', o: oid, sure: 1300 });
        break;
      }
      default:
        break;
    }
  }

  ret(oid, tur) {
    this.h.ozel(oid, { t: 'sakaRet', tur });
  }

  cekismeKarar(g, iptal = false) {
    const c = this.cekisme.get(g);
    if (!c) return;
    this.cekisme.delete(g);
    const gr = this.d.gruplar[g];
    if (iptal || !gr || gr.t !== c.sahip) {
      this.h.olay({ tip: 'cekismeSonu', g, kazanan: gr ? gr.t : null, sahip: c.sahip, kapan: c.kapan, iptal: true });
      return;
    }
    const a = c.sayi[c.kapan] || 0;
    const b = c.sayi[c.sahip] || 0;
    // çok tıklayan alır, eşitlikte tutan kalır
    const kapanAldi = a > b && this.bagliMi(c.kapan) && this.h.tuttugu(c.kapan) === null;
    if (kapanAldi) {
      const e = this.sonEl[c.kapan] || this.grupMerkezi(g);
      this.h.olay({
        tip: 'cekismeSonu',
        g,
        kazanan: c.kapan,
        sahip: c.sahip,
        kapan: c.kapan,
        sayi: [a, b],
        x: yuvarla(gr.x),
        y: yuvarla(gr.y),
        ox: yuvarla(e.x - gr.x),
        oy: yuvarla(e.y - gr.y),
      });
      this.korumaVer(c.kapan, S.kapma.koruma);
    } else {
      this.h.olay({ tip: 'cekismeSonu', g, kazanan: c.sahip, sahip: c.sahip, kapan: c.kapan, sayi: [a, b] });
    }
  }

  vurusKarar(oid) {
    if (!this.vurus.has(oid)) return;
    this.vurus.delete(oid);
    const e = this.sonEl[oid];
    const d = this.d;
    const vurulan = [];
    const dusen = [];
    if (e && d.asama === 'oyun') {
      const R = S.vurma.yaricap * d.yapboz.s;
      for (const p of Object.keys(d.oyuncular)) {
        if (p === oid || !this.bagliMi(p) || this.korumali(p)) continue;
        const pe = this.sonEl[p];
        if (!pe) continue;
        if (Math.hypot(pe.x - e.x, pe.y - e.y) > R) continue;
        vurulan.push(p);
        const g = this.h.tuttugu(p);
        if (g !== null) {
          const gr = d.gruplar[g];
          let dx = pe.x - e.x;
          let dy = pe.y - e.y;
          const u = Math.sqrt(dx * dx + dy * dy);
          if (u < 1e-6) {
            dx = 0;
            dy = 1;
          } else {
            dx /= u;
            dy /= u;
          }
          const L = S.vurma.kaymaUzunluk * d.yapboz.s;
          const k = this.masadaTut(gr, gr.x + dx * L, gr.y + dy * L);
          dusen.push({ g, x: k.x, y: k.y });
        }
      }
    }
    this.h.olay({ tip: 'vurus', o: oid, x: e ? yuvarla(e.x) : 0, y: e ? yuvarla(e.y) : 0, vurulan, dusen, sure: S.vurma.kaymaSure });
    for (const p of vurulan) this.korumaVer(p, S.vurma.koruma);
  }
}
