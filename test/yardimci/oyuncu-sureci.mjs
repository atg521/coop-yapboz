// Bir oyuncuyu ayrı bir Node sürecinde çalıştırır: gerçek PeerJS + gerçek WebRTC (libdatachannel).
// Test süreci IPC ile komut yollar.
import fs from 'node:fs';
import { RTCPeerConnection, RTCSessionDescription, RTCIceCandidate } from 'node-datachannel/polyfill';
import { oyunBaglantisiKur } from '../../js/ag/oyun-baglantisi.js';
import { durumOzeti } from '../../js/cekirdek/durum.js';
import { parcaDuzeni } from '../../js/cekirdek/kesim.js';
import { rastgeleUret } from '../../js/cekirdek/rastgele.js';

globalThis.RTCPeerConnection = RTCPeerConnection;
globalThis.RTCSessionDescription = RTCSessionDescription;
globalThis.RTCIceCandidate = RTCIceCandidate;
globalThis.window = globalThis;
globalThis.navigator ??= { userAgent: 'node', platform: 'node' };
const { default: peerjs } = await import('peerjs');
const { createCanvas, loadImage } = await import('@napi-rs/canvas');
const { GorselGonderici, GorselAlici, sha256 } = await import('../../js/ag/gorsel-aktarim.js');
const { gorselHazirla } = await import('../../js/cizim/gorsel.js');
const { testGorseli } = await import('./test-gorseli.mjs');
const Peer = peerjs.Peer;

const ROL = process.env.ROL;
const ODA = process.env.ODA;
const OYUNCU = process.env.OYUNCU;
const PORT = Number(process.env.PORT);
const GECIKME = Number(process.env.GECIKME || 0);
const DALGA = Number(process.env.DALGA || 0);
const DEPO = process.env.DEPO;

const depo = DEPO
  ? {
      al: (k) => {
        try {
          return JSON.parse(fs.readFileSync(DEPO, 'utf8'))[k] ?? null;
        } catch (e) {
          return null;
        }
      },
      koy: (k, v) => {
        let o = {};
        try {
          o = JSON.parse(fs.readFileSync(DEPO, 'utf8'));
        } catch (e) {
          o = {};
        }
        o[k] = v;
        fs.writeFileSync(DEPO, JSON.stringify(o));
      },
    }
  : null;

const rndGec = rastgeleUret(OYUNCU.charCodeAt(0) * 7 + 1);
// Uygulama katmanında gecikme ve dalgalanma (sıra korunur)
function gecikmeli(k) {
  if (!GECIKME) return k;
  const asil = k.gonder.bind(k);
  // sıra kesin korunur: tek kuyruk, tek zamanlayıcı
  const kuyruk = [];
  let son = 0;
  let calisiyor = false;
  const isle = () => {
    const simdi = performance.now();
    while (kuyruk.length && kuyruk[0].varis <= simdi) asil(kuyruk.shift().m);
    if (kuyruk.length) setTimeout(isle, Math.max(0, kuyruk[0].varis - simdi));
    else calisiyor = false;
  };
  k.gonder = (m) => {
    const simdi = performance.now();
    const varis = Math.max(son, simdi + GECIKME + (rndGec() * 2 - 1) * DALGA);
    son = varis;
    kuyruk.push({ varis, m });
    if (!calisiyor) {
      calisiyor = true;
      setTimeout(isle, Math.max(0, varis - simdi));
    }
  };
  return k;
}

const olaylar = [];
const ag = oyunBaglantisiKur({
  rol: ROL,
  odaId: ODA,
  oyuncuId: OYUNCU,
  Peer,
  secenek: { host: '127.0.0.1', port: PORT, path: '/p', secure: false, config: { iceServers: [] }, debug: 0 },
  depo,
  saat: () => performance.now(),
  kanalSarici: gecikmeli,
  agDurumu: (d) => olaylar.push(d.tur),
});
ag.baslat();
const oda = ag.oda;
const oranlar = [];
const izler = [];
{
  const asilRet = oda.oturum.retAl.bind(oda.oturum);
  oda.oturum.retAl = (m) => {
    izler.push(`ret ${JSON.stringify(m)}`);
    asilRet(m);
  };
  if (ROL === 'host') {
    const asilIstek = oda.host.istek.bind(oda.host);
    oda.host.istek = (oid, ist) => {
      if (ist.tur === 'tut') izler.push(`istek ${oid} tut g=${ist.g} t=${oda.host.durum.gruplar[ist.g]?.t}`);
      asilIstek(oid, ist);
    };
  }
  oda.dinle((o) => {
    if (['tutuldu', 'tutuldu2', 'elCekti', 'carpma', 'birakildi', 'serbest', 'yapboz', 'kaydir', 'vurus', 'cekismeSonu', 'durum'].includes(o.tip)) izler.push(`${o.tip} g=${o.g} o=${o.o} no=${o.no}`);
    if (izler.length > 30) izler.shift();
  });
}
let gonderici = null;
let alinanBoyut = null;
if (ROL === 'host') {
  gonderici = new GorselGonderici(oda, { bildir: (b) => oranlar.push(Math.round(b.oran * 1000) / 1000) });
} else {
  new GorselAlici(oda, {
    bildir: (b) => oranlar.push(b.hata ? b.hata : Math.round(b.oran * 1000) / 1000),
    tamam: async ({ hash, baytlar }) => {
      const img = await loadImage(Buffer.from(baytlar));
      alinanBoyut = [img.width, img.height];
      oda.gorselHash = hash;
      oda.oturum.istekGonder({ tur: 'gorselHazir', hash });
    },
  });
}

function bilgi() {
  const d = oda.durum;
  const hd = ROL === 'host' ? oda.host.durum : null;
  return {
    ozet: durumOzeti(d),
    hostOzet: hd ? durumOzeti(hd) : null,
    asama: d.asama,
    oyuncular: d.oyuncular,
    tutma: oda.oturum.tutma,
    agOlaylari: olaylar.slice(-10),
    rtt: ROL === 'host' ? null : oda.rtt(),
    bagli: ROL === 'host' ? oda.kanallar.size : oda.bagli(),
    tutulan: Object.entries(d.gruplar)
      .filter(([, g]) => g.t !== null)
      .map(([k, g]) => [Number(k), g.t, g.t2 || null]),
    grupSayisi: Object.keys(d.gruplar).length,
    oturan: Object.values(d.gruplar)
      .filter((g) => g.o)
      .reduce((t, g) => t + g.p.length, 0),
    yapbozNo: d.yapbozNo,
    yeniSayisi,
    geriYuklendi: !!ag.geriYuklendi,
    izler: izler.slice(-8),
    oranlar: oranlar.slice(),
    gorselHazir: ROL === 'host' ? oda.host.gorselHazir : null,
    alinanBoyut,
    gorselHash: d.yapboz ? d.yapboz.gorselHash : null,
    boyut: d.yapboz ? [d.yapboz.gen, d.yapboz.yuk] : null,
  };
}

const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
let yeniSayisi = 0;

async function rastgeleOyna(n, tohum) {
  const rnd = rastgeleUret(tohum);
  const ot = oda.oturum;
  let yapilan = 0;
  let deneme = 0;
  while (yapilan < n && deneme < n * 20) {
    deneme++;
    const d = oda.durum;
    const yb = d.yapboz;
    if (yb && d.asama === 'bitti' && ROL === 'host') {
      // bitti: aynı odada yeni yapboz
      oda.host.yeniYapboz({ tohum: yb.tohum + 1, sutun: yb.sutun, satir: yb.satir, gen: yb.gen, yuk: yb.yuk, gorselHash: null, adet: yb.adet });
      yeniSayisi++;
      continue;
    }
    if (!yb || d.asama !== 'oyun') {
      await bekle(50);
      continue;
    }
    if (!ot.tutma) {
      const bos = Object.keys(d.gruplar)
        .map(Number)
        .filter((g) => d.gruplar[g].t === null && !d.gruplar[g].o);
      if (!bos.length) {
        await bekle(50);
        continue;
      }
      const g = bos[Math.floor(rnd() * bos.length)];
      const gr = d.gruplar[g];
      const pid = gr.p[0];
      const c = pid % yb.sutun;
      const r = (pid - c) / yb.sutun;
      const hx = gr.x + c * yb.pw + rnd() * yb.pw;
      const hy = gr.y + r * yb.ph + rnd() * yb.ph;
      ot.elHareket(hx, hy);
      ot.tut(g, hx, hy);
    } else {
      const z = rnd();
      if (z < 0.55) {
        // birkaç adımda sürükle
        const hedefX = ot.el.x + (rnd() - 0.5) * 400;
        const hedefY = ot.el.y + (rnd() - 0.5) * 400;
        const x0 = ot.el.x;
        const y0 = ot.el.y;
        for (let i = 1; i <= 4; i++) {
          ot.elHareket(x0 + ((hedefX - x0) * i) / 4, y0 + ((hedefY - y0) * i) / 4);
          await bekle(16);
        }
      } else {
        const t = ot.tutma;
        if (z < 0.62) ot.elHareket(t.ox + (rnd() - 0.5) * 0.3 * yb.s, t.oy + (rnd() - 0.5) * 0.3 * yb.s);
        ot.birak();
      }
    }
    yapilan++;
    await bekle(20 + rnd() * 100);
  }
  ot.birak();
  return yapilan;
}

process.on('message', async (m) => {
  let cevap = {};
  try {
    switch (m.k) {
      case 'bilgi':
        cevap = bilgi();
        break;
      case 'tur':
        cevap = { tur: await ag.tur() };
        break;
      case 'yapboz': {
        const dz = parcaDuzeni(1600, 1200, m.adet);
        oda.host.yeniYapboz({ tohum: m.tohum, sutun: dz.sutun, satir: dz.satir, gen: 1600, yuk: 1200, gorselHash: null, adet: dz.adet });
        break;
      }
      case 'gorselYapboz': {
        const kaynak = testGorseli(m.w, m.h, { tohum: m.w });
        const kodla = async (c, mime, q) => new Uint8Array(mime === 'image/png' ? c.toBuffer('image/png') : c.toBuffer('image/jpeg', Math.round(q * 100)));
        const g = await gorselHazirla(kaynak, m.w, m.h, { canvasOlustur: (w, h) => createCanvas(w, h), kodla });
        const hash = await sha256(g.baytlar);
        const { baytlardanBase64 } = await import('../../js/ag/gorsel-aktarim.js');
        gonderici.ayarla({ hash, mime: g.mime, b64: baytlardanBase64(g.baytlar) });
        const dz = parcaDuzeni(g.gen, g.yuk, m.adet);
        oranlar.length = 0;
        oda.host.yeniYapboz({ tohum: 11, sutun: dz.sutun, satir: dz.satir, gen: g.gen, yuk: g.yuk, gorselHash: hash, adet: dz.adet });
        cevap = { hash, bayt: g.baytlar.length, boyut: [g.gen, g.yuk] };
        break;
      }
      case 'tut': {
        const g = oda.durum.gruplar[m.g];
        oda.oturum.elHareket(g.x + 5, g.y + 5);
        cevap = { tamam: oda.oturum.tut(m.g, g.x + 5, g.y + 5) };
        izler.push(`tutKomutu g=${m.g} t=${g.t} t2=${g.t2} asama=${oda.durum.asama} tutma=${!!oda.oturum.tutma} sonuc=${cevap.tamam}`);
        break;
      }
      case 'elKaydir':
        oda.oturum.elHareket(oda.oturum.el.x + m.dx, oda.oturum.el.y + m.dy);
        break;
      case 'birak':
        cevap = { sonuc: oda.oturum.birak() };
        break;
      case 'rastgele':
        cevap = { yapilan: await rastgeleOyna(m.n, m.tohum) };
        break;
      case 'kopar':
        // ağ kopması: WebRTC bağlantısını sertçe kapat
        for (const k of ag.kanallar.values()) if (k.conn && k.conn.peerConnection) k.conn.peerConnection.close();
        break;
      default:
        cevap = { hata: 'bilinmeyen komut' };
    }
  } catch (e) {
    cevap = { hata: String(e && e.stack ? e.stack : e) };
  }
  process.send({ id: m.id, ...cevap });
});

process.send({ hazir: true });
