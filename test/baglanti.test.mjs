// Bağlantı ayarları ve teşhis: sahte Peer ile misafirin hangi adımda takıldığını doğru söylemesi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AYARLAR } from '../js/ayarlar.js';
import { peerSecenekleri, adayTuru, MisafirAg, Teshis } from '../js/ag/baglanti.js';

test('PeerJS ayarı TURN (aktarma) sunucusu içerir', () => {
  // config verilince PeerJS kendi varsayılan TURN'ünü bırakır; bizim listemizde olmalı.
  // Bu yoktu: iki taraf sunucuya bağlanıp birbirine bağlanamıyordu.
  const s = peerSecenekleri();
  const urller = s.config.iceServers.flatMap((x) => [].concat(x.urls));
  assert.ok(urller.some((u) => u.startsWith('stun:')), 'STUN var');
  assert.ok(urller.some((u) => u.startsWith('turn:')), 'TURN var');
  const turn = s.config.iceServers.find((x) => [].concat(x.urls).some((u) => u.startsWith('turn:')));
  assert.ok(turn.username && turn.credential, 'TURN kullanıcı bilgisi var');
  assert.equal(s.config.iceTransportPolicy, 'all');
});

test('aday türü: yerel, gizli yerel, internet, aktarma', () => {
  assert.equal(adayTuru('candidate:1 1 udp 2 192.168.1.5 5000 typ host'), 'host');
  assert.equal(adayTuru('candidate:1 1 udp 2 3f1c-ab.local 5000 typ host'), 'mdns');
  assert.equal(adayTuru({ candidate: 'candidate:1 1 udp 2 1.2.3.4 5000 typ srflx raddr 0.0.0.0' }), 'srflx');
  assert.equal(adayTuru({ type: 'relay', candidate: 'x' }), 'relay');
  assert.equal(adayTuru(null), null);
});

// --- sahte PeerJS ---
class Olaylar {
  constructor() {
    this.d = {};
  }
  on(k, f) {
    (this.d[k] ||= []).push(f);
  }
  yay(k, ...a) {
    for (const f of this.d[k] || []) f(...a);
  }
}
class SahtePC extends EventTarget {
  constructor() {
    super();
    this.iceConnectionState = 'new';
    this.iceGatheringState = 'new';
    this.remoteDescription = null;
  }
  durum(d) {
    this.iceConnectionState = d;
    this.dispatchEvent(new Event('iceconnectionstatechange'));
  }
  async addIceCandidate(c) {
    if (c && c.candidate && c.candidate.includes('bozuk')) throw new Error('eklenemedi');
  }
  hata(url, kod) {
    const e = new Event('icecandidateerror');
    e.url = url;
    e.errorCode = kod;
    this.dispatchEvent(e);
  }
  aday(c) {
    const e = new Event('icecandidate');
    e.candidate = { candidate: c };
    this.dispatchEvent(e);
  }
}
function sahtePeer(senaryo) {
  const baglantilar = [];
  const ornekler = [];
  class Peer extends Olaylar {
    constructor() {
      super();
      this.open = false;
      this.destroyed = false;
      this.disconnected = false;
      ornekler.push(this);
      setTimeout(() => {
        this.open = true;
        this.yay('open', 'misafir1');
      }, 5);
    }
    connect() {
      const c = new Olaylar();
      c.open = false;
      c.peerConnection = new SahtePC();
      c.close = () => {};
      baglantilar.push(c);
      senaryo(c, this);
      return c;
    }
    destroy() {
      this.destroyed = true;
    }
  }
  return { Peer, baglantilar, ornekler };
}
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

async function calistir(senaryo, ms = 400) {
  const eski = { z: AYARLAR.ag.baglantiZamanAsimi, i: AYARLAR.ag.yenidenBaglanmaIlk };
  AYARLAR.ag.baglantiZamanAsimi = 120;
  AYARLAR.ag.yenidenBaglanmaIlk = 30;
  const { Peer, baglantilar, ornekler } = sahtePeer(senaryo);
  const durumlar = [];
  const ag = new MisafirAg({ Peer, odaId: 'cyb-test', secenek: {}, onKanal: () => {}, onDurum: (d) => durumlar.push(d.tur) });
  ag.baslat();
  await bekle(ms);
  ag.kapat();
  Object.assign(AYARLAR.ag, { baglantiZamanAsimi: eski.z, yenidenBaglanmaIlk: eski.i });
  return { ag, durumlar, baglantilar, ornekler };
}

test('oda kuran hiç cevap vermezse "cevap gelmedi" der ve tekrar dener', async () => {
  const { ag, durumlar } = await calistir(() => {});
  assert.ok(durumlar.includes('cevapYok'), durumlar.join(','));
  assert.ok(!durumlar.includes('yolYok'));
  assert.ok(ag.teshis.deneme >= 2, 'tekrar denedi');
});

test('cevap gelip yol bulunamazsa "bağlantı kurulamadı" der; ICE başarısızlığını beklemeden yakalar', async () => {
  const { ag, durumlar } = await calistir((c) => {
    setTimeout(() => {
      c.peerConnection.remoteDescription = { sdp: 'v=0\r\na=candidate:1 1 udp 2 ab.local 5000 typ host\r\n' };
      c.peerConnection.aday('candidate:1 1 udp 2 1.2.3.4 5000 typ srflx');
      c.peerConnection.durum('checking');
      setTimeout(() => c.peerConnection.durum('failed'), 10);
    }, 5);
  }, 100);
  assert.ok(durumlar.includes('yolYok'), durumlar.join(','));
  assert.ok(ag.teshis.gecmis.some((g) => g.adim === 'yolYok'));
  // zaman aşımından (120 ms) önce yakalandı
  assert.ok(durumlar.indexOf('yolYok') >= 0);
});

test('bağlanınca adım "bağlandı", yollar kaydedilir', async () => {
  const { ag, durumlar } = await calistir((c) => {
    setTimeout(() => {
      c.peerConnection.aday('candidate:1 1 udp 2 5.6.7.8 3478 typ relay');
      c.peerConnection.remoteDescription = { sdp: 'a=candidate:1 1 udp 2 9.9.9.9 5000 typ srflx' };
      c.peerConnection.durum('connected');
      c.open = true;
      c.yay('open');
    }, 10);
  }, 60);
  assert.ok(durumlar.includes('bagli'), durumlar.join(','));
  assert.equal(ag.teshis.adim === 'bagli' || ag.teshis.adim === 'koptu', true);
  assert.ok(ag.teshis.yerel.has('relay'));
});

test('karşıdan gelen yollar sayılır, eklenemeyenler ayrıca sayılır', async () => {
  const t = new Teshis();
  t.yeniDeneme();
  const pc = new SahtePC();
  const birak = t.izle(pc);
  await pc.addIceCandidate({ candidate: 'candidate:1 1 udp 2 1.2.3.4 5000 typ srflx', sdpMid: '0' });
  await pc.addIceCandidate({ candidate: 'candidate:1 1 udp 2 ab.local 5000 typ host', sdpMid: '0' });
  await assert.rejects(pc.addIceCandidate({ candidate: 'candidate:1 1 udp 2 bozuk 5000 typ host', sdpMid: '0' }));
  birak();
  assert.deepEqual([...t.uzak].sort(), ['host', 'mdns', 'srflx']);
  assert.equal(t.uzakSayi, 3);
  assert.equal(t.uzakHata, 1);
});

test('TURN durumu: cevap yok, reddetti, çalışıyor, yol vermedi', () => {
  const pcler = [];
  const yap = () => {
    const t = new Teshis();
    t.yeniDeneme();
    const pc = new SahtePC();
    pcler.push(t.izle(pc));
    return { t, pc };
  };
  let { t, pc } = yap();
  pc.hata('stun:stun.cloudflare.com:3478', 701);
  assert.equal(t.turnDurumu(true).tur, 'deneniyor', 'STUN hatası TURN sayılmaz');
  pc.hata('turn:eu-0.turn.peerjs.com:3478?transport=udp', 701);
  assert.deepEqual(t.turnDurumu(true), { tur: 'cevapYok', kod: 701 });
  ({ t, pc } = yap());
  pc.hata('turn:eu-0.turn.peerjs.com:3478?transport=udp', 401);
  assert.deepEqual(t.turnDurumu(true), { tur: 'reddetti', kod: 401 });
  ({ t, pc } = yap());
  pc.aday('candidate:1 1 udp 2 5.6.7.8 3478 typ relay raddr 0.0.0.0');
  assert.equal(t.turnDurumu(true).tur, 'calisiyor');
  ({ t, pc } = yap());
  pc.iceGatheringState = 'complete';
  pc.dispatchEvent(new Event('icegatheringstatechange'));
  assert.equal(t.turnDurumu(true).tur, 'yolVermedi');
  assert.equal(t.turnDurumu(false).tur, 'yok');
  for (const b of pcler) b();
});

test('PeerJS "webrtc" hatası misafirin sürmekte olan denemesini yıkmaz', async () => {
  // Eskiden misafir bu hatada Peer'ı yıkıp yeniden kuruyordu; sürmekte olan bağlantı ölüyordu.
  const { durumlar, ag, ornekler } = await calistir((c, peer) => {
    setTimeout(() => peer.yay('error', { type: 'webrtc' }), 10);
    setTimeout(() => {
      c.open = true;
      c.yay('open');
    }, 40);
  }, 80);
  assert.equal(ornekler.length, 1, 'yeni Peer kurulmadı');
  assert.ok(durumlar.includes('bagli'), durumlar.join(','));
  assert.equal(ag.teshis.webrtcHata, 1);
});
