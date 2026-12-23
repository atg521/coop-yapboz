// Görseli bağlantı üzerinden parça parça gönderme. Görsel hiçbir sunucuya gitmez;
// doğrudan host'un tarayıcısından misafirin tarayıcısına (WebRTC) gider.

import { AYARLAR } from '../ayarlar.js';

export function baytlardanBase64(baytlar) {
  let s = '';
  const PARCA = 0x8000;
  for (let i = 0; i < baytlar.length; i += PARCA) s += String.fromCharCode.apply(null, baytlar.subarray(i, i + PARCA));
  return btoa(s);
}

export function base64tenBaytlar(b64) {
  const s = atob(b64);
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}

export async function sha256(baytlar) {
  const ozet = await crypto.subtle.digest('SHA-256', baytlar);
  return [...new Uint8Array(ozet)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Host tarafı
export class GorselGonderici {
  constructor(oda, { parcaBoyu = AYARLAR.ag.gorselParcaBoyu, pencere = AYARLAR.ag.gorselAyniAndaParca, bildir } = {}) {
    this.oda = oda;
    this.parcaBoyu = parcaBoyu;
    this.pencere = pencere;
    this.bildir = bildir || (() => {});
    this.gorsel = null; // { hash, mime, b64 }
    this.durumlar = new Map(); // oid -> { gonderilen, onaylanan, toplam }
    oda.mesajEklentileri.push((oid, m) => this.mesaj(oid, m));
    oda.dinle((o) => {
      if (o.tip === 'kanal' && o.bagli) this.gerekirseGonder(o.oid);
      if (o.tip === 'kanal' && !o.bagli) this.durumlar.delete(o.oid);
      if (o.tip === 'yapboz') {
        this.durumlar.clear();
        for (const oid of oda.kanallar.keys()) this.gerekirseGonder(oid);
      }
    });
  }

  ayarla(gorsel) {
    this.gorsel = gorsel;
    this.durumlar.clear();
  }

  gerekirseGonder(oid) {
    const g = this.gorsel;
    const yb = this.oda.durum.yapboz;
    if (!g || !yb || yb.gorselHash !== g.hash) return;
    if (this.oda.host.gorselHazir[oid] === g.hash) return;
    const toplam = Math.ceil(g.b64.length / this.parcaBoyu);
    const eski = this.durumlar.get(oid);
    if (eski) clearInterval(eski.bekci);
    const d = { gonderilen: 0, onaylanan: 0, toplam, sonIlerleme: Date.now() };
    this.durumlar.set(oid, d);
    this.oda.ozel(oid, { t: 'gorselBilgi', hash: g.hash, mime: g.mime, toplam, uzunluk: g.b64.length });
    this.pompala(oid);
    this.bildir({ oid, oran: 0 });
    // 4 sn hiç onay gelmezse onaylanmayan yerden tekrar gönder (alıcı eldekileri saklar)
    d.bekci = setInterval(() => {
      if (this.durumlar.get(oid) !== d || d.onaylanan >= d.toplam) return clearInterval(d.bekci);
      if (Date.now() - d.sonIlerleme < 4000) return;
      d.sonIlerleme = Date.now();
      d.gonderilen = d.onaylanan;
      this.oda.ozel(oid, { t: 'gorselBilgi', hash: g.hash, mime: g.mime, toplam, uzunluk: g.b64.length });
      this.pompala(oid);
    }, 1000);
  }

  pompala(oid) {
    const d = this.durumlar.get(oid);
    const g = this.gorsel;
    if (!d || !g) return;
    while (d.gonderilen < d.toplam && d.gonderilen - d.onaylanan < this.pencere) {
      const i = d.gonderilen++;
      this.oda.ozel(oid, { t: 'gorselParca', hash: g.hash, i, veri: g.b64.slice(i * this.parcaBoyu, (i + 1) * this.parcaBoyu) });
    }
  }

  mesaj(oid, m) {
    if (m.t !== 'gorselOnay') return false;
    const d = this.durumlar.get(oid);
    if (!d || !this.gorsel || m.hash !== this.gorsel.hash) return true;
    if (m.i + 1 > d.onaylanan) d.sonIlerleme = Date.now();
    d.onaylanan = Math.max(d.onaylanan, m.i + 1);
    this.pompala(oid);
    this.bildir({ oid, oran: d.onaylanan / d.toplam });
    return true;
  }

  oran(oid) {
    const d = this.durumlar.get(oid);
    if (!d) return this.oda.host.gorselHazir[oid] === (this.gorsel && this.gorsel.hash) ? 1 : 0;
    return d.onaylanan / d.toplam;
  }
}

// Misafir tarafı. tamam({hash, mime, baytlar}) çözülüp görsel hazır olunca çağrılır;
// o da istek 'gorselHazir' yollamalı.
export class GorselAlici {
  constructor(oda, { bildir, tamam } = {}) {
    this.oda = oda;
    this.bildir = bildir || (() => {});
    this.tamam = tamam || (() => {});
    this.bekleyen = null;
    oda.mesajEklentileri.push((oid, m) => this.mesaj(m));
  }

  mesaj(m) {
    if (m.t === 'gorselBilgi') {
      // aynı görsel tekrar başlarsa (yeniden gönderim) eldeki parçalar korunur
      if (!this.bekleyen || this.bekleyen.hash !== m.hash) {
        this.bekleyen = { hash: m.hash, mime: m.mime, toplam: m.toplam, gelen: 0, parcalar: new Array(m.toplam) };
        this.bildir({ oran: 0 });
      }
      return true;
    }
    if (m.t === 'gorselParca') {
      const b = this.bekleyen;
      if (!b || m.hash !== b.hash || m.i < 0 || m.i >= b.toplam) return true;
      if (b.parcalar[m.i] === undefined) {
        b.parcalar[m.i] = m.veri;
        b.gelen++;
      }
      this.oda.kanal && this.oda.kanal.gonder({ t: 'gorselOnay', hash: b.hash, i: m.i });
      this.bildir({ oran: b.gelen / b.toplam });
      if (b.gelen === b.toplam) this.bitir(b);
      return true;
    }
    return false;
  }

  async bitir(b) {
    this.bekleyen = null;
    const baytlar = base64tenBaytlar(b.parcalar.join(''));
    const h = await sha256(baytlar);
    if (h !== b.hash) {
      this.bildir({ hata: 'bozuk' });
      return;
    }
    await this.tamam({ hash: h, mime: b.mime, baytlar });
  }
}
