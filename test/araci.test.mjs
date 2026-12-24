// Aracı sunucu (Cloudflare TURN) bilgisinin alınması: sahte Worker cevaplarıyla.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AYARLAR } from '../js/ayarlar.js';
import { Araci, sunuculariTemizle } from '../js/ag/araci.js';
import { MisafirAg, peerSecenekleri } from '../js/ag/baglanti.js';

const CF = {
  iceServers: [
    { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:53'] },
    {
      urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turn:turn.cloudflare.com:53?transport=udp', 'turns:turn.cloudflare.com:5349?transport=tcp'],
      username: 'kullanici',
      credential: 'sifre',
    },
  ],
  sureSn: 21600,
};
const cevap = (govde, durum = 200) => ({ ok: durum >= 200 && durum < 300, status: durum, json: async () => govde });

function sahteZamanlayici() {
  const isler = [];
  return { isler, zamanla: (ms, f) => (isler.push({ ms, f }), isler.length) };
}

test('53 numaralı kapı ve bilinmeyen adresler ayıklanır', () => {
  const l = sunuculariTemizle([...CF.iceServers, { urls: 'http://kotu' }, null]);
  assert.equal(l.length, 2);
  assert.ok(l.every((s) => s.urls.every((u) => !/:53(\?|$)/.test(u))));
  assert.ok(l[1].urls.includes('turns:turn.cloudflare.com:5349?transport=tcp'));
  assert.equal(l[1].username, 'kullanici');
});

test('Worker cevap verince bilgi hazır, PeerJS ayarı Cloudflare TURN kullanır, süre dolmadan yenileme kurulur', async () => {
  let n = 0;
  const z = sahteZamanlayici();
  const a = new Araci({ adres: 'https://w/turn', fetchF: async () => (n++, cevap(CF)), zamanla: z.zamanla });
  assert.equal(a.durum, 'bekliyor');
  assert.equal(await a.hazirla(), 'hazir');
  assert.equal(n, 1);
  const urller = a.config.iceServers.flatMap((s) => [].concat(s.urls));
  assert.ok(urller.includes('turns:turn.cloudflare.com:5349?transport=tcp'));
  assert.ok(!urller.some((u) => u.includes('peerjs.com')), 'PeerJS TURN çıkarıldı');
  assert.ok(!urller.some((u) => /:53(\?|$)/.test(u)));
  // geçerliyken tekrar istemez
  assert.equal(await a.hazirla(), 'hazir');
  assert.equal(n, 1);
  // yenileme süresi: 6 saatin dörtte üçü
  assert.equal(z.isler.at(-1).ms, 21600 * 750);
  // PeerJS seçeneği aynı nesneyi kullanır: yenilenen bilgi sonraki bağlantılara geçer
  assert.equal(peerSecenekleri(a.config).config, a.config);
});

test('adres boşsa istek atılmaz, eski ayar kullanılır', async () => {
  let n = 0;
  const a = new Araci({ adres: '', fetchF: async () => (n++, cevap(CF)) });
  assert.equal(await a.hazirla(), 'yok');
  assert.equal(n, 0);
  const urller = a.config.iceServers.flatMap((s) => [].concat(s.urls));
  assert.ok(urller.some((u) => u.includes('peerjs.com')), 'PeerJS TURN ile sürer');
});

test('Worker hata verirse "alınamadı", eski ayarla sürer, bir dakika sonra yeniden dener', async () => {
  const z = sahteZamanlayici();
  const a = new Araci({ adres: 'https://w/turn', fetchF: async () => cevap({ hata: 'turn alinamadi', kod: 500 }, 502), zamanla: z.zamanla });
  assert.equal(await a.hazirla(), 'alinamadi');
  assert.match(a.hata, /502/);
  assert.ok(a.config.iceServers.flatMap((s) => [].concat(s.urls)).some((u) => u.includes('peerjs.com')));
  assert.equal(z.isler.at(-1).ms, 60000);
  // ağ hatası ve TURN'süz cevap da alınamadı sayılır
  const b = new Araci({ adres: 'https://w/turn', fetchF: async () => { throw new TypeError('Failed to fetch'); } });
  assert.equal(await b.hazirla(), 'alinamadi');
  const c = new Araci({ adres: 'https://w/turn', fetchF: async () => cevap({ iceServers: [CF.iceServers[0]], sureSn: 60 }) });
  assert.equal(await c.hazirla(), 'alinamadi');
  assert.equal(c.hata, 'TURN yok');
});

test('Worker cevap vermezse zaman aşımında vazgeçer, oyunu bekletmez', async () => {
  const a = new Araci({ adres: 'https://w/turn', fetchF: () => new Promise(() => {}), zamanAsimi: 150 });
  const bas = Date.now();
  assert.equal(await a.hazirla(), 'alinamadi');
  assert.ok(Date.now() - bas < 1000);
  assert.match(a.hata, /zaman aşımı/);
});

test('süre dolunca yeniden alınır; yenileme başarısız olsa da geçerli bilgi korunur', async () => {
  let simdi = 0;
  let n = 0;
  let bozuk = false;
  const a = new Araci({
    adres: 'https://w/turn',
    saat: () => simdi,
    zamanla: () => 0,
    fetchF: async () => {
      n++;
      return bozuk ? cevap({}, 502) : cevap({ ...CF, sureSn: 3600 });
    },
  });
  await a.hazirla();
  assert.equal(n, 1);
  // süresi dolmak üzere değil, ama zamanlanmış yenileme başarısız: eski bilgi kalır
  simdi = 2700 * 1000;
  bozuk = true;
  assert.equal(await a.hazirlaZorla(), 'hazir');
  assert.ok(a.config.iceServers.some((s) => s.username === 'kullanici'));
  // süre doldu: hazirla yeniden ister
  simdi = 3600 * 1000;
  bozuk = false;
  assert.equal(await a.hazirla(), 'hazir');
  assert.equal(n, 3);
  assert.equal(a.bitis, simdi + 3600 * 1000);
});

test('misafir her bağlanma denemesinden önce aracı bilgisini hazırlar', async () => {
  const eski = AYARLAR.ag.baglantiZamanAsimi;
  const eskiIlk = AYARLAR.ag.yenidenBaglanmaIlk;
  AYARLAR.ag.baglantiZamanAsimi = 100;
  AYARLAR.ag.yenidenBaglanmaIlk = 30;
  const sira = [];
  class Peer {
    constructor() {
      this.d = {};
      setTimeout(() => {
        this.open = true;
        (this.d.open || []).forEach((f) => f());
      }, 5);
    }
    on(k, f) {
      (this.d[k] ||= []).push(f);
    }
    connect() {
      sira.push('baglan');
      return { on() {}, open: false, close() {}, peerConnection: null };
    }
    destroy() {}
  }
  const ag = new MisafirAg({ Peer, odaId: 'cyb-x', secenek: {}, onKanal() {}, hazirla: async () => sira.push('hazirla') });
  ag.baslat();
  await new Promise((r) => setTimeout(r, 400));
  ag.kapat();
  AYARLAR.ag.baglantiZamanAsimi = eski;
  AYARLAR.ag.yenidenBaglanmaIlk = eskiIlk;
  assert.ok(sira.length >= 4, sira.join(','));
  for (let i = 0; i < sira.length - 1; i += 2) assert.deepEqual(sira.slice(i, i + 2), ['hazirla', 'baglan']);
});
