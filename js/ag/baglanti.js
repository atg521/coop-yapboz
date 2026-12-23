// PeerJS sarmalayıcı: oda kurma, odaya girme, kendiliğinden yeniden bağlanma.
// Peer sınıfı dışarıdan verilir (tarayıcıda window.peerjs.Peer, testte npm paketi).

import { AYARLAR, iceSunuculari } from '../ayarlar.js';

export function peerSecenekleri() {
  const s = { config: { iceServers: iceSunuculari() }, debug: 1 };
  if (AYARLAR.ag.peerSunucu) Object.assign(s, AYARLAR.ag.peerSunucu);
  return s;
}

// PeerJS DataConnection -> kanal { gonder, kapat, onMesaj, onKapan }
export function kanalSar(conn, { zamanAsimi = 15000 } = {}) {
  const k = {
    conn,
    acik: true,
    onMesaj: null,
    onKapan: null,
    kapanDinleyiciler: [],
    sonMesaj: Date.now(),
    gonder(m) {
      if (!k.acik || !conn.open) return;
      try {
        conn.send(m);
      } catch (e) {
        bitti();
      }
    },
    kapat() {
      if (!k.acik) return;
      bitti();
      try {
        conn.close();
      } catch (e) {
        /* zaten kapalı */
      }
    },
  };
  const bitti = () => {
    if (k.kapandi) return;
    k.kapandi = true;
    k.acik = false;
    clearInterval(k.nabiz);
    if (k.onKapan) k.onKapan();
    for (const f of k.kapanDinleyiciler) f();
  };
  conn.on('data', (d) => {
    k.sonMesaj = Date.now();
    if (k.onMesaj) k.onMesaj(d);
  });
  conn.on('close', bitti);
  conn.on('error', bitti);
  const pc = conn.peerConnection;
  if (pc && pc.addEventListener) {
    pc.addEventListener('iceconnectionstatechange', () => {
      if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') k.kapat();
    });
  }
  // Uzun süre hiç mesaj gelmezse (her iki taraf saniyede 30 el mesajı yollar) bağlantı ölü sayılır
  k.nabiz = setInterval(() => {
    if (Date.now() - k.sonMesaj > zamanAsimi) k.kapat();
  }, 1000);
  return k;
}

// Bağlantı doğrudan mı, aktarmalı (TURN) mı?
export async function baglantiTuru(conn) {
  try {
    const pc = conn && conn.peerConnection;
    if (!pc || !pc.getStats) return 'bilinmiyor';
    const rapor = await pc.getStats();
    let cift = null;
    rapor.forEach((r) => {
      if (r.type === 'transport' && r.selectedCandidatePairId) cift = rapor.get(r.selectedCandidatePairId);
    });
    if (!cift) {
      rapor.forEach((r) => {
        if (r.type === 'candidate-pair' && (r.selected || (r.nominated && r.state === 'succeeded'))) cift = r;
      });
    }
    if (!cift) return 'bilinmiyor';
    const yerel = rapor.get(cift.localCandidateId);
    const uzak = rapor.get(cift.remoteCandidateId);
    const turler = [yerel && yerel.candidateType, uzak && uzak.candidateType];
    if (turler.includes('relay')) return 'aktarmali';
    if (turler.some(Boolean)) return 'dogrudan';
    return 'bilinmiyor';
  } catch (e) {
    return 'bilinmiyor';
  }
}

class Tekrar {
  constructor() {
    this.deneme = 0;
    this.zamanlayici = null;
  }
  sifirla() {
    this.deneme = 0;
    clearTimeout(this.zamanlayici);
    this.zamanlayici = null;
  }
  sonra(f) {
    if (this.zamanlayici) return;
    const ms = Math.min(AYARLAR.ag.yenidenBaglanmaIlk * 2 ** this.deneme, AYARLAR.ag.yenidenBaglanmaEnCok);
    this.deneme++;
    this.zamanlayici = setTimeout(() => {
      this.zamanlayici = null;
      f();
    }, ms);
    return ms;
  }
  durdur() {
    clearTimeout(this.zamanlayici);
    this.zamanlayici = null;
  }
}

const SUNUCU_HATALARI = ['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'];

// Host: oda kimliğiyle Peer açar, gelen bağlantıları kanal olarak verir.
export class HostAg {
  constructor({ Peer, odaId, secenek, onKanal, onDurum }) {
    Object.assign(this, { Peer, odaId, secenek: secenek || peerSecenekleri(), onKanal, onDurum: onDurum || (() => {}) });
    this.tekrar = new Tekrar();
    this.kapali = false;
  }

  baslat() {
    this.olustur();
  }

  olustur() {
    if (this.kapali) return;
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch (e) {
        /* yok */
      }
    }
    this.onDurum({ tur: 'baglaniyor' });
    const peer = new this.Peer(this.odaId, this.secenek);
    this.peer = peer;
    peer.on('open', () => {
      if (peer !== this.peer) return;
      this.tekrar.sifirla();
      this.onDurum({ tur: 'hazir' });
    });
    peer.on('connection', (conn) => {
      conn.on('open', () => this.onKanal(kanalSar(conn), conn));
    });
    peer.on('disconnected', () => {
      if (peer !== this.peer || this.kapali || peer.destroyed) return;
      const ms = this.tekrar.sonra(() => {
        if (!peer.destroyed) peer.reconnect();
        else this.olustur();
      });
      this.onDurum({ tur: 'sunucuKoptu', ms });
    });
    peer.on('error', (e) => {
      if (peer !== this.peer || this.kapali) return;
      if (e.type === 'unavailable-id') {
        // Sayfa yenilendi: eski oturum sunucuda henüz düşmedi. Biraz bekleyip aynı kimlikle tekrar dene.
        const ms = this.tekrar.sonra(() => this.olustur());
        this.onDurum({ tur: 'kimlikMesgul', ms });
      } else if (SUNUCU_HATALARI.includes(e.type)) {
        const ms = this.tekrar.sonra(() => (peer.destroyed ? this.olustur() : peer.reconnect()));
        this.onDurum({ tur: 'sunucuHatasi', hata: e.type, ms });
      } else if (e.type === 'browser-incompatible') {
        this.onDurum({ tur: 'desteklenmiyor' });
      } else {
        this.onDurum({ tur: 'hata', hata: e.type });
      }
    });
  }

  kapat() {
    this.kapali = true;
    this.tekrar.durdur();
    if (this.peer) this.peer.destroy();
  }
}

// Misafir: kendi Peer'ını açar, odaya bağlanır, koparsa tekrar bağlanır.
export class MisafirAg {
  constructor({ Peer, odaId, secenek, onKanal, onDurum }) {
    Object.assign(this, { Peer, odaId, secenek: secenek || peerSecenekleri(), onKanal, onDurum: onDurum || (() => {}) });
    this.tekrar = new Tekrar();
    this.kanal = null;
    this.kapali = false;
  }

  baslat() {
    this.olustur();
  }

  olustur() {
    if (this.kapali) return;
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch (e) {
        /* yok */
      }
    }
    this.onDurum({ tur: 'baglaniyor' });
    const peer = new this.Peer(this.secenek);
    this.peer = peer;
    peer.on('open', () => {
      if (peer !== this.peer) return;
      this.baglan();
    });
    peer.on('disconnected', () => {
      if (peer !== this.peer || this.kapali || peer.destroyed) return;
      // Sunucu bağlantısı koptu; oyun kanalı açıksa sürer. Yeni bağlantılar için tekrar bağlan.
      this.tekrar.sonra(() => {
        if (!peer.destroyed) peer.reconnect();
        else this.olustur();
      });
    });
    peer.on('error', (e) => {
      if (peer !== this.peer || this.kapali) return;
      if (e.type === 'peer-unavailable') {
        const ms = this.tekrar.sonra(() => this.baglan());
        this.onDurum({ tur: 'odaYok', ms });
      } else if (SUNUCU_HATALARI.includes(e.type)) {
        const ms = this.tekrar.sonra(() => (peer.destroyed ? this.olustur() : peer.disconnected ? peer.reconnect() : this.baglan()));
        this.onDurum({ tur: 'sunucuHatasi', hata: e.type, ms });
      } else if (e.type === 'browser-incompatible') {
        this.onDurum({ tur: 'desteklenmiyor' });
      } else {
        const ms = this.tekrar.sonra(() => this.olustur());
        this.onDurum({ tur: 'hata', hata: e.type, ms });
      }
    });
  }

  baglan() {
    if (this.kapali || (this.kanal && this.kanal.acik)) return;
    const peer = this.peer;
    if (!peer || peer.destroyed) return this.olustur();
    if (peer.disconnected) {
      peer.reconnect();
      return;
    }
    this.onDurum({ tur: 'odayaBaglaniyor' });
    const conn = peer.connect(this.odaId, { serialization: 'json', reliable: true });
    if (!conn) {
      this.tekrar.sonra(() => this.baglan());
      return;
    }
    const zaman = setTimeout(() => {
      if (!conn.open) {
        try {
          conn.close();
        } catch (e) {
          /* yok */
        }
        const ms = this.tekrar.sonra(() => this.baglan());
        this.onDurum({ tur: 'zamanAsimi', ms });
      }
    }, AYARLAR.ag.baglantiZamanAsimi);
    conn.on('open', () => {
      clearTimeout(zaman);
      if (this.kapali) return conn.close();
      this.tekrar.sifirla();
      const k = kanalSar(conn);
      this.kanal = k;
      k.kapanDinleyiciler.push(() => {
        if (this.kanal === k) this.kanal = null;
        if (this.kapali) return;
        const ms = this.tekrar.sonra(() => this.baglan());
        this.onDurum({ tur: 'koptu', ms });
      });
      this.onDurum({ tur: 'bagli' });
      this.onKanal(k, conn);
    });
  }

  kapat() {
    this.kapali = true;
    this.tekrar.durdur();
    if (this.kanal) this.kanal.kapat();
    if (this.peer) this.peer.destroy();
  }
}
