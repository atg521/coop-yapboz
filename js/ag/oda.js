// Oda protokolü. Taşıma katmanından bağımsız: "kanal" = { gonder(m), kapat(), onMesaj, onKapan }.
// Tarayıcıda kanal PeerJS DataConnection, testte sahte ağ ya da Node içinde gerçek WebRTC.

import { HostMantik } from '../cekirdek/host.js';
import { SakaHost } from '../cekirdek/sakalar.js';
import { Oturum } from '../cekirdek/istemci.js';
import { bosDurum, kopya } from '../cekirdek/durum.js';
import { Aradeger, SaatFarki } from './aradeger.js';

function elMesaji(o, el, ts) {
  const m = { t: 'el', o, x: Math.round(el.x * 10) / 10, y: Math.round(el.y * 10) / 10, ts: Math.round(ts) };
  if (el.p) m.p = el.p;
  if (typeof el.b === 'number' && el.b > 0) m.b = Math.round(el.b * 10) / 10; // el boyu (dünya birimi)
  return m;
}

class OdaTemel {
  constructor({ oyuncuId, saat, olayDinle }) {
    this.oyuncuId = oyuncuId;
    this.saat = saat;
    this.dinleyiciler = [];
    if (olayDinle) this.dinleyiciler.push(olayDinle);
    this.eller = new Map(); // oyuncuId -> Aradeger
    this.elEk = {}; // kendi elimin ek bilgisi (poz vb.)
    this.mesajEklentileri = []; // (kaynakOid, mesaj, kanal) => bool  (işlediyse true)
  }

  dinle(f) {
    this.dinleyiciler.push(f);
  }

  bildir(o) {
    for (const f of this.dinleyiciler) f(o);
  }

  uzakElTampon(oid) {
    let a = this.eller.get(oid);
    if (!a) {
      a = new Aradeger();
      this.eller.set(oid, a);
    }
    return a;
  }

  // Çizim için: karşı elin şimdiki (ara değerli) konumu
  uzakEl(oid, simdi = this.saat()) {
    const a = this.eller.get(oid);
    return a ? a.konum(simdi) : null;
  }
}

export class HostOda extends OdaTemel {
  constructor({ oyuncuId, saat, olayDinle, durum, kaydet, zamanla, tekrar }) {
    super({ oyuncuId, saat, olayDinle });
    this.kaydet = kaydet || (() => {});
    this.kanallar = new Map();
    this.host = new HostMantik({
      durum: durum ? kopya(durum) : bosDurum(),
      hostId: oyuncuId,
      saat,
      zamanla,
      tekrar,
      pencere: () => this.tutPenceresi(),
      yayinla: (o) => this.yayinla(o),
      ozel: (oid, m) => this.ozel(oid, m),
    });
    this.saka = new SakaHost(this.host);
    // Yenilemeden sonra: önceki bağlantıların hepsi kopmuş sayılır
    for (const k of Object.keys(this.host.durum.oyuncular)) {
      if (k !== oyuncuId) this.host.durum.oyuncular[k].bagli = false;
    }
    for (const g of Object.values(this.host.durum.gruplar)) {
      if (g.t !== null && g.t !== oyuncuId) g.t = null;
      if (g.t === oyuncuId) g.t = null;
    }
    this.host.durum.koruma = {};
    this.host.yenilemeSonrasi();
    this.oturum = new Oturum({
      oyuncuId,
      gonder: (m) => this.yerelMesaj(m),
      olayDinle: (o) => this.bildir(o),
      zamanDamgasi: () => this.saat(),
      yerelSaat: () => this.saat(),
    });
    this.oturum.durumAl(this.host.anlikDurum());
    this.host.oyuncuGeldi(oyuncuId);
  }

  get durum() {
    return this.oturum.durum;
  }

  // Aynı parçaya yakın zamanda gelen istekleri toplama süresi: en yavaş oyuncunun tek yön gecikmesi kadar
  tutPenceresi() {
    let enCok = 0;
    for (const kn of this.kanallar.values()) {
      if (!kn.hazir) continue;
      const tek = (typeof kn.rtt === 'number' ? kn.rtt : 200) / 2 + 40;
      enCok = Math.max(enCok, tek);
    }
    return Math.min(250, enCok);
  }

  kanalEkle(kanal) {
    kanal.hazir = false;
    kanal.onMesaj = (m) => this.kanalMesaji(kanal, m);
    kanal.onKapan = () => this.kanalKapandi(kanal);
  }

  kanalMesaji(kanal, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'merhaba') {
      if (typeof m.o !== 'string' || !m.o || m.o === this.oyuncuId) return;
      const eski = this.kanallar.get(m.o);
      if (eski && eski !== kanal) {
        eski.yerineGecti = true;
        eski.kapat();
      }
      kanal.oid = m.o;
      this.kanallar.set(m.o, kanal);
      // misafirin elindeki görsel (yenilemeden sonra yoksa null: host tekrar yollar)
      this.host.gorselHazir[m.o] = typeof m.gorselHash === 'string' ? m.gorselHash : null;
      this.host.oyuncuGeldi(m.o);
      kanal.gonder({ t: 'durum', durum: this.host.anlikDurum() });
      kanal.hazir = true;
      this.uzakElTampon(m.o).sifirla();
      this.host.baslamaKontrol();
      this.bildir({ tip: 'kanal', oid: m.o, bagli: true });
      return;
    }
    const oid = kanal.oid;
    if (!oid || this.kanallar.get(oid) !== kanal) return;
    for (const e of this.mesajEklentileri) if (e(oid, m, kanal)) return;
    switch (m.t) {
      case 'istek':
        if (m.ist && typeof m.ist === 'object') this.host.istek(oid, m.ist);
        break;
      case 'el': {
        if (typeof m.x !== 'number' || typeof m.y !== 'number' || typeof m.ts !== 'number') return;
        this.host.elGuncelle(oid, m.x, m.y, m.ts, m.b, m.p);
        this.uzakElTampon(oid).ekle(m.ts, m.x, m.y, m.p, this.saat());
        const iletilen = { t: 'el', o: oid, x: m.x, y: m.y, ts: m.ts };
        if (m.p) iletilen.p = m.p;
        for (const [k, kn] of this.kanallar) if (k !== oid && kn.hazir) kn.gonder(iletilen);
        break;
      }
      case 'tutmaRaporu':
        this.host.tutmaRaporu(oid, typeof m.g === 'number' ? m.g : null, m.sira);
        break;
      case 'ping':
        kanal.rtt = m.rtt;
        kanal.gonder({ t: 'pong', ts: m.ts, h: this.saat() });
        break;
      case 'durumIste':
        kanal.gonder({ t: 'durum', durum: this.host.anlikDurum() });
        break;
      default:
        break;
    }
  }

  kanalKapandi(kanal) {
    if (kanal.yerineGecti) return;
    const oid = kanal.oid;
    if (!oid || this.kanallar.get(oid) !== kanal) return;
    this.kanallar.delete(oid);
    this.host.oyuncuGitti(oid);
    this.bildir({ tip: 'kanal', oid, bagli: false });
  }

  yayinla(o) {
    const m = { t: 'olay', olay: o };
    for (const kn of this.kanallar.values()) if (kn.hazir) kn.gonder(m);
    // yenilemeden hemen sonra (oturum kurulmadan) çıkan olaylar: oturum kurulunca tam durumu alır
    if (this.oturum) this.oturum.olayAl(o);
    this.kaydet(this.host.durum);
  }

  ozel(oid, m) {
    if (oid === this.oyuncuId) {
      if (m.t === 'ret') this.oturum.retAl(m);
      else this.bildir({ tip: 'ozel', mesaj: m });
      return;
    }
    const kn = this.kanallar.get(oid);
    if (kn && kn.hazir) kn.gonder(m);
  }

  herkese(m) {
    for (const kn of this.kanallar.values()) if (kn.hazir) kn.gonder(m);
  }

  yerelMesaj(m) {
    if (m.t === 'istek') this.host.istek(this.oyuncuId, m.ist);
    else if (m.t === 'durumIste') this.oturum.durumAl(this.host.anlikDurum());
  }

  // Kendi elimi herkese yolla. ek: poz gibi ek bilgi
  elGonder() {
    const el = this.oturum.el;
    this.host.elGuncelle(this.oyuncuId, el.x, el.y, this.saat(), this.elEk.b, this.elEk.p);
    this.herkese(elMesaji(this.oyuncuId, { ...el, p: this.elEk.p, b: this.elEk.b }, this.saat()));
  }

  rtt(oid) {
    const kn = this.kanallar.get(oid);
    return kn ? kn.rtt : null;
  }
}

export class MisafirOda extends OdaTemel {
  constructor({ oyuncuId, saat, olayDinle }) {
    super({ oyuncuId, saat, olayDinle });
    this.kanal = null;
    this.saatFarki = new SaatFarki();
    this.gorselHash = null;
    this.oturum = new Oturum({
      oyuncuId,
      gonder: (m) => {
        if (this.kanal) this.kanal.gonder(m);
      },
      olayDinle: (o) => this.bildir(o),
      zamanDamgasi: () => this.saat() + this.saatFarki.fark,
      yerelSaat: () => this.saat(),
    });
  }

  get durum() {
    return this.oturum.durum;
  }

  bagli() {
    return !!this.kanal;
  }

  kanalBagla(kanal) {
    this.kanal = kanal;
    this.saatFarki.sifirla();
    for (const a of this.eller.values()) a.sifirla();
    kanal.onMesaj = (m) => this.kanalMesaji(kanal, m);
    kanal.onKapan = () => this.kanalKapandi(kanal);
    kanal.gonder({ t: 'merhaba', o: this.oyuncuId, gorselHash: this.gorselHash });
    this.pingAt();
  }

  pingAt() {
    if (!this.kanal) return;
    this.kanal.gonder({ t: 'ping', ts: this.saat(), rtt: this.saatFarki.rtt });
    const t = this.oturum.tutma;
    this.kanal.gonder({ t: 'tutmaRaporu', g: t ? t.g : null, sira: this.oturum.durum.sira });
  }

  kanalMesaji(kanal, m) {
    if (kanal !== this.kanal || !m || typeof m !== 'object') return;
    for (const e of this.mesajEklentileri) if (e(null, m, kanal)) return;
    switch (m.t) {
      case 'durum':
        this.oturum.durumAl(m.durum);
        break;
      case 'olay':
        this.oturum.olayAl(m.olay);
        break;
      case 'ret':
        this.oturum.retAl(m);
        break;
      case 'el': {
        if (m.o === this.oyuncuId) return;
        const yerel = m.ts - this.saatFarki.fark;
        this.uzakElTampon(m.o).ekle(yerel, m.x, m.y, m.p, this.saat());
        break;
      }
      case 'pong':
        this.saatFarki.ekle(m.ts, this.saat(), m.h);
        break;
      default:
        this.bildir({ tip: 'ozel', mesaj: m });
        break;
    }
  }

  kanalKapandi(kanal) {
    if (kanal !== this.kanal) return;
    this.kanal = null;
    // host, tuttuğum parçayı serbest bırakacak; ben de bırakmış sayarım
    this.oturum.tutma = null;
    this.bildir({ tip: 'kanal', bagli: false });
  }

  elGonder() {
    if (!this.kanal) return;
    const el = this.oturum.el;
    this.kanal.gonder(elMesaji(this.oyuncuId, { ...el, p: this.elEk.p, b: this.elEk.b }, this.saat() + this.saatFarki.fark));
  }

  rtt() {
    return this.saatFarki.rtt;
  }
}
