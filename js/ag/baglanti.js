// PeerJS sarmalayıcı: oda kurma, odaya girme, kendiliğinden yeniden bağlanma.
// Peer sınıfı dışarıdan verilir (tarayıcıda window.peerjs.Peer, testte npm paketi).

import { AYARLAR, iceSunuculari } from '../ayarlar.js';

export function peerSecenekleri(config) {
  // Dikkat: config verilince PeerJS kendi varsayılanını (STUN + ücretsiz TURN) tamamen bırakır.
  // O yüzden TURN listesi ayarlar.js içinde açıkça var.
  const s = { config: config || { iceServers: iceSunuculari(), iceTransportPolicy: AYARLAR.ag.icePolitikasi || 'all' }, debug: 1 };
  if (AYARLAR.ag.peerSunucu) Object.assign(s, AYARLAR.ag.peerSunucu);
  return s;
}

// PeerJS'in JSON kanalı tek mesajda 16300 bayttan büyüğünü göndermez (hata verir, kanal kapanır). 150 parçalık
// yapbozun durumu bundan büyük. Büyük mesaj metin olarak bölünüp parça parça gider, öbür uçta birleşir.
export const MESAJ_SINIRI = 15000; // bayt
const BOLUM = 4800; // karakter (UTF-8'de en çok 3 bayt: sınırın altında)
const kodlayici = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
function baytBoyu(s) {
  return kodlayici ? kodlayici.encode(s).length : s.length * 3;
}
let bolumNo = 0;

// gönderilecek mesajı gerekirse bölümlere ayırır (küçükse olduğu gibi döner, tek elemanlı)
export function mesajBol(m) {
  const s = JSON.stringify(m);
  if (s.length * 3 < MESAJ_SINIRI || baytBoyu(s) < MESAJ_SINIRI) return [m];
  const id = `${Date.now().toString(36)}-${++bolumNo}`;
  const n = Math.ceil(s.length / BOLUM);
  const out = [];
  for (let i = 0; i < n; i++) out.push({ t: '_bolum', id, i, n, v: s.slice(i * BOLUM, (i + 1) * BOLUM) });
  return out;
}

// alıcı: bölüm gelirse saklar, tamamlanınca asıl mesajı döner; bölüm değilse mesajın kendisi
export function bolumBirlestirici() {
  const bekleyen = new Map();
  return (d) => {
    if (!d || d.t !== '_bolum') return d;
    if (typeof d.id !== 'string' || !Number.isInteger(d.n) || !Number.isInteger(d.i) || d.i < 0 || d.i >= d.n || d.n > 2000 || typeof d.v !== 'string') return null;
    let b = bekleyen.get(d.id);
    if (!b) {
      b = { n: d.n, gelen: 0, parca: new Array(d.n) };
      bekleyen.set(d.id, b);
      // yarım kalan eski bölümler birikmesin
      if (bekleyen.size > 20) bekleyen.delete(bekleyen.keys().next().value);
    }
    if (b.parca[d.i] === undefined) {
      b.parca[d.i] = d.v;
      b.gelen++;
    }
    if (b.gelen < b.n) return null;
    bekleyen.delete(d.id);
    try {
      return JSON.parse(b.parca.join(''));
    } catch (e) {
      return null;
    }
  };
}

// PeerJS DataConnection -> kanal { gonder, kapat, onMesaj, onKapan }
export function kanalSar(conn, { zamanAsimi = 8000 } = {}) {
  const birlestir = bolumBirlestirici();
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
        for (const p of mesajBol(m)) conn.send(p);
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
    const m = birlestir(d);
    if (m !== null && k.onMesaj) k.onMesaj(m);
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

// ---------- Teşhis: bağlantının hangi adımda olduğu ----------
// Aday (yol) türleri: host = yerel adres, mdns = gizlenmiş yerel adres (.local), srflx = internet adresi (STUN),
// relay = aktarma sunucusu (TURN).
export function adayTuru(c) {
  if (!c) return null;
  const s = typeof c === 'string' ? c : c.candidate || '';
  let tur = (typeof c === 'object' && c.type) || (/ typ (\w+)/.exec(s) || [])[1];
  if (!tur) return null;
  if (tur === 'prflx') tur = 'srflx';
  if (tur === 'host') {
    const adres = (typeof c === 'object' && (c.address || c.ip)) || s.split(' ')[4] || '';
    if (/\.local$/i.test(adres)) tur = 'mdns';
  }
  return tur;
}

export class Teshis {
  constructor() {
    this.adim = 'basliyor';
    this.deneme = 0;
    this.gecmis = [];
    this.webrtcHata = 0;
    this.sifirla();
  }
  sifirla() {
    this.ice = null;
    this.toplama = null;
    this.yerel = new Set(); // bu tarafın bulup karşıya gönderdiği yollar
    this.uzak = new Set(); // karşıdan sinyal ile gelen yollar
    this.uzakSayi = 0;
    this.uzakHata = 0; // eklenemeyen karşı yol sayısı
    this.cevapGeldi = false;
    this.adayHatalari = {}; // sunucu adresi -> hata kodu (icecandidateerror)
    this.cift = { denenen: 0, basarili: 0 };
  }
  yaz(adim) {
    this.adim = adim;
    this.gecmis.push({ adim, zaman: Date.now() });
    if (this.gecmis.length > 20) this.gecmis.shift();
  }
  yeniDeneme() {
    this.deneme++;
    this.sifirla();
  }
  // TURN (aktarma) sunucusunun durumu: çalışıyor mu, hata mı verdi?
  turnDurumu(turnVar = AYARLAR.ag.turnSunuculari.length > 0) {
    if (!turnVar) return { tur: 'yok' };
    if (this.yerel.has('relay')) return { tur: 'calisiyor' };
    const kodlar = Object.entries(this.adayHatalari)
      .filter(([u]) => /^turns?:/i.test(u))
      .map(([, k]) => k);
    if (kodlar.length) {
      const red = kodlar.find((k) => k >= 400 && k < 700);
      if (red) return { tur: 'reddetti', kod: red };
      return { tur: 'cevapYok', kod: kodlar[0] };
    }
    if (this.toplama === 'complete') return { tur: 'yolVermedi' };
    if (this.deneme === 0) return { tur: 'bekliyor' };
    return { tur: 'deneniyor' };
  }
  // Bir RTCPeerConnection'ı izler; bırakmak için dönen fonksiyonu çağır.
  izle(pc, { onIce } = {}) {
    if (!pc) return () => {};
    const oku = () => {
      this.ice = pc.iceConnectionState || null;
      this.toplama = pc.iceGatheringState || null;
      if (pc.remoteDescription) this.cevapGeldi = true;
    };
    const ekle = (k, f) => {
      if (pc.addEventListener) pc.addEventListener(k, f);
    };
    ekle('icecandidate', (e) => {
      const t = adayTuru(e && e.candidate);
      if (t) this.yerel.add(t);
    });
    ekle('icecandidateerror', (e) => {
      if (e && e.url) this.adayHatalari[String(e.url)] = Number(e.errorCode) || 0;
    });
    ekle('iceconnectionstatechange', () => {
      oku();
      if (onIce) onIce(this.ice);
    });
    ekle('icegatheringstatechange', oku);
    ekle('signalingstatechange', oku);
    // Karşıdan sinyal ile gelen yollar: PeerJS her birini addIceCandidate ile ekler
    if (typeof pc.addIceCandidate === 'function') {
      const asil = pc.addIceCandidate.bind(pc);
      pc.addIceCandidate = async (c, ...r) => {
        const t = adayTuru(c);
        if (t) {
          this.uzak.add(t);
          this.uzakSayi++;
        }
        this.cevapGeldi = true;
        try {
          return await asil(c, ...r);
        } catch (e) {
          if (t) this.uzakHata++;
          throw e;
        }
      };
    }
    oku();
    let bitti = false;
    const z = setInterval(async () => {
      await this.istatistik(pc);
      if (bitti) clearInterval(z);
      if (['connected', 'completed', 'failed', 'closed'].includes(pc.iceConnectionState)) bitti = true;
    }, 1000);
    return () => clearInterval(z);
  }
  async istatistik(pc) {
    try {
      this.ice = pc.iceConnectionState || this.ice;
      this.toplama = pc.iceGatheringState || this.toplama;
      const sdp = pc.remoteDescription && pc.remoteDescription.sdp;
      if (sdp) {
        this.cevapGeldi = true;
        for (const l of sdp.split(/\r?\n/)) if (l.startsWith('a=candidate:')) {
          const t = adayTuru(l.slice(2));
          if (t) this.uzak.add(t);
        }
      }
      if (pc.getStats) {
        const r = await pc.getStats();
        let denenen = 0;
        let basarili = 0;
        r.forEach((x) => {
          if (x.type !== 'candidate-pair') return;
          denenen++;
          if (x.state === 'succeeded') basarili++;
        });
        this.cift = { denenen, basarili };
      }
    } catch (e) {
      /* istatistik alınamadı */
    }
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
    this.teshis = new Teshis();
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
    this.teshis.yaz('sunucuyaBaglaniyor');
    this.onDurum({ tur: 'baglaniyor' });
    const peer = new this.Peer(this.odaId, this.secenek);
    this.peer = peer;
    peer.on('open', () => {
      if (peer !== this.peer) return;
      this.tekrar.sifirla();
      this.teshis.yaz('arkadasBekleniyor');
      this.onDurum({ tur: 'hazir' });
    });
    peer.on('connection', (conn) => {
      // Arkadaşın isteği sunucu üzerinden geldi. Bağlantı açılana kadar izle.
      const t = this.teshis;
      t.yeniDeneme();
      t.yaz('arkadasDeniyor');
      const birak = t.izle(conn.peerConnection);
      const zaman = setTimeout(() => {
        if (!conn.open) {
          birak();
          t.yaz('arkadasBaglanamadi');
        }
      }, AYARLAR.ag.baglantiZamanAsimi);
      conn.on('open', () => {
        clearTimeout(zaman);
        t.yaz('bagli');
        const k = kanalSar(conn);
        k.kapanDinleyiciler.push(() => {
          birak();
          if (!this.kapali && t.adim === 'bagli') t.yaz('koptu');
        });
        this.onKanal(k, conn);
      });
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
      } else if (e.type === 'webrtc') {
        this.teshis.webrtcHata++;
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
  constructor({ Peer, odaId, secenek, onKanal, onDurum, hazirla }) {
    Object.assign(this, { Peer, odaId, secenek: secenek || peerSecenekleri(), onKanal, onDurum: onDurum || (() => {}), hazirla });
    this.tekrar = new Tekrar();
    this.kanal = null;
    this.kapali = false;
    this.teshis = new Teshis();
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
    this.teshis.yaz('sunucuyaBaglaniyor');
    this.onDurum({ tur: 'baglaniyor' });
    const peer = new this.Peer(this.secenek);
    this.peer = peer;
    peer.on('open', () => {
      if (peer !== this.peer) return;
      this.teshis.yaz('odaAraniyor');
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
        this.teshis.yaz('odaYok');
        const ms = this.tekrar.sonra(() => this.baglan());
        this.onDurum({ tur: 'odaYok', ms });
      } else if (SUNUCU_HATALARI.includes(e.type)) {
        const ms = this.tekrar.sonra(() => (peer.destroyed ? this.olustur() : peer.disconnected ? peer.reconnect() : this.baglan()));
        this.onDurum({ tur: 'sunucuHatasi', hata: e.type, ms });
      } else if (e.type === 'browser-incompatible') {
        this.onDurum({ tur: 'desteklenmiyor' });
      } else if (e.type === 'webrtc') {
        // Tek bir yolun eklenememesi gibi hatalar: sürmekte olan denemeyi bozmasın, sadece say
        this.teshis.webrtcHata++;
      } else {
        const ms = this.tekrar.sonra(() => this.olustur());
        this.onDurum({ tur: 'hata', hata: e.type, ms });
      }
    });
  }

  // Her denemeden önce aracı sunucu bilgisinin süresi dolduysa yenile
  baglan() {
    if (this.hazirla) {
      if (this.hazirlaniyor) return;
      this.hazirlaniyor = true;
      Promise.resolve(this.hazirla())
        .catch(() => {})
        .then(() => {
          this.hazirlaniyor = false;
          this.baglanSimdi();
        });
      return;
    }
    this.baglanSimdi();
  }

  baglanSimdi() {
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
    const t = this.teshis;
    t.yeniDeneme();
    t.yaz('yolAraniyor');
    let bitti = false;
    // Açılmadan biten deneme: oda kuran hiç cevap vermediyse "cevapYok", cevap verdi ama yol bulunamadıysa "yolYok"
    const basarisiz = () => {
      if (bitti || conn.open) return;
      bitti = true;
      clearTimeout(zaman);
      birak();
      try {
        conn.close();
      } catch (e) {
        /* yok */
      }
      if (this.kapali) return;
      const tur = t.cevapGeldi ? 'yolYok' : 'cevapYok';
      t.yaz(tur);
      const ms = this.tekrar.sonra(() => this.baglan());
      this.onDurum({ tur, ms });
    };
    const birak = t.izle(conn.peerConnection, {
      onIce: (d) => {
        if (d === 'failed') basarisiz();
      },
    });
    const zaman = setTimeout(basarisiz, AYARLAR.ag.baglantiZamanAsimi);
    conn.on('open', () => {
      if (bitti) return;
      bitti = true;
      clearTimeout(zaman);
      if (this.kapali) return conn.close();
      this.tekrar.sifirla();
      t.yaz('bagli');
      const k = kanalSar(conn);
      this.kanal = k;
      k.kapanDinleyiciler.push(() => {
        birak();
        if (this.kanal === k) this.kanal = null;
        if (this.kapali) return;
        t.yaz('koptu');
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
