// Gerçek arayüz kodunu (index.html + js/arayuz) bir Node sürecinde happy-dom ile çalıştırır.
// Tuval napi-rs/canvas'a bağlanır, PeerJS gerçek WebRTC (node-datachannel) ile çalışır.
// Bu bir tarayıcı değildir: DOM ve çizim kodunun hatasız çalıştığını gösterir.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';
import { createCanvas, loadImage, Path2D as NPath2D } from '@napi-rs/canvas';
import { RTCPeerConnection, RTCSessionDescription, RTCIceCandidate } from 'node-datachannel/polyfill';

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const URL0 = process.env.URL;
const PORT = Number(process.env.PORT);
const W = 1280;
const H = 760;

const win = new Window({ url: URL0, width: W, height: H });
const hatalar = [];
win.console.error = (...a) => hatalar.push(a.map(String).join(' '));
process.on('uncaughtException', (e) => hatalar.push('uncaught ' + (e && e.stack)));
process.on('unhandledRejection', (e) => hatalar.push('unhandled ' + (e && e.stack)));

// --- tuval: napi-rs/canvas ---
const CP = win.HTMLCanvasElement.prototype;
function napiTuval(el) {
  const w = Math.max(1, Number(el.width) || 300);
  const h = Math.max(1, Number(el.height) || 150);
  if (!el.__n || el.__n.width !== w || el.__n.height !== h) {
    el.__n = createCanvas(w, h);
    el.__ctx = null;
  }
  return el.__n;
}
const coz = (a) => (a && a.__n !== undefined ? napiTuval(a) : a);
// Tarayıcıda olduğu gibi: bağlam aynı kalır, tuval boyutu değişince içerik sıfırlanır.
CP.getContext = function () {
  const el = this;
  if (!el.__proxy) {
    const gercek = () => {
      const c = napiTuval(el);
      if (!el.__ctx || el.__ctxTuval !== c) {
        el.__ctx = c.getContext('2d');
        el.__ctxTuval = c;
      }
      return el.__ctx;
    };
    el.__proxy = new Proxy(
      {},
      {
        get(_, k) {
          const t = gercek();
          if (k === 'canvas') return el;
          if (k === 'drawImage') return (img, ...r) => t.drawImage(coz(img), ...r);
          if (k === 'createPattern') return (img, ...r) => t.createPattern(coz(img), ...r);
          const v = t[k];
          return typeof v === 'function' ? v.bind(t) : v;
        },
        set(_, k, v) {
          gercek()[k] = v;
          return true;
        },
      },
    );
  }
  return el.__proxy;
};
CP.toDataURL = function (mime = 'image/png', q) {
  return napiTuval(this).toDataURL(mime, q);
};
CP.toBlob = function (cb, mime = 'image/png', q) {
  const b = mime === 'image/jpeg' ? napiTuval(this).toBuffer('image/jpeg', Math.round((q || 0.9) * 100)) : napiTuval(this).toBuffer('image/png');
  setTimeout(() => cb(new Blob([b], { type: mime })), 0);
};
const ER = win.Element.prototype.getBoundingClientRect;
win.Element.prototype.getBoundingClientRect = function () {
  if (this.id === 'tuval') return { left: 0, top: 0, right: W, bottom: H, width: W, height: H, x: 0, y: 0 };
  return ER.call(this);
};

// --- global'ler ---
const g = globalThis;
for (const k of ['window', 'document', 'location', 'history', 'sessionStorage', 'localStorage', 'HTMLElement', 'Element', 'Image', 'HTMLCanvasElement']) {
  try {
    g[k] = win[k];
  } catch (e) {
    /* bazıları salt okunur */
  }
}
Object.defineProperty(g, 'navigator', { value: win.navigator, configurable: true });
g.window = win;
win.devicePixelRatio = 1;
win.confirm = () => true;
g.confirm = () => true;
g.Path2D = NPath2D;
win.Path2D = NPath2D;
g.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 16);
win.requestAnimationFrame = g.requestAnimationFrame;
g.createImageBitmap = async (blob) => {
  const b = Buffer.from(await blob.arrayBuffer());
  return loadImage(b);
};
win.createImageBitmap = g.createImageBitmap;
// YOL_YOK=1: bu taraf hiçbir yol (aday) bulamaz ve karşınınkileri de görmez; sunucu çalışır ama
// iki taraf arasında bağlantı kurulamaz. Güvenlik duvarı ya da TURN'süz kapalı ağ gibi.
const kirp = (sdp) => (sdp || '').split(/\r?\n/).filter((l) => !l.startsWith('a=candidate:')).join('\r\n');
class YolsuzPC extends RTCPeerConnection {
  dispatchEvent(e) {
    if (e.type === 'icecandidate' && e.candidate) return true;
    return super.dispatchEvent(e);
  }
  async addIceCandidate() {}
  async setRemoteDescription(d) {
    return super.setRemoteDescription({ type: d.type, sdp: kirp(d.sdp) });
  }
}
const PC = process.env.YOL_YOK ? YolsuzPC : RTCPeerConnection;
g.RTCPeerConnection = PC;
g.RTCSessionDescription = RTCSessionDescription;
g.RTCIceCandidate = RTCIceCandidate;
win.RTCPeerConnection = PC;
win.matchMedia = () => ({ matches: false, addEventListener() {} });
g.matchMedia = win.matchMedia;

// sekme deposu (sessionStorage): "sayfa yenileme" testi için dosyada saklanır
const DEPO = process.env.DEPO_DOSYA;
if (DEPO && fs.existsSync(DEPO)) {
  const o = JSON.parse(fs.readFileSync(DEPO, 'utf8'));
  for (const [k, v] of Object.entries(o)) win.sessionStorage.setItem(k, v);
}
if (DEPO) {
  setInterval(() => {
    const o = {};
    for (let i = 0; i < win.sessionStorage.length; i++) {
      const k = win.sessionStorage.key(i);
      o[k] = win.sessionStorage.getItem(k);
    }
    fs.writeFileSync(DEPO, JSON.stringify(o));
  }, 200);
}

// --- sayfa ---
const html = fs.readFileSync(path.join(kok, 'index.html'), 'utf8');
const govde = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>')).replace(/<script[\s\S]*?<\/script>/g, '');
win.document.body.innerHTML = govde;

// PeerJS (Node paketi) ve yerel sinyal sunucusu
const { default: peerjs } = await import('peerjs');
const { AYARLAR } = await import(path.join(kok, 'js/ayarlar.js'));
AYARLAR.ag.peerSunucu = { host: '127.0.0.1', port: PORT, path: '/p', secure: false };
AYARLAR.ag.iceSunuculari = [];
AYARLAR.ag.turnSunuculari = [];
AYARLAR.ag.araciAdresi = process.env.ARACI_ADRES || '';
if (process.env.ICE_POLITIKA) AYARLAR.ag.icePolitikasi = process.env.ICE_POLITIKA;
if (process.env.ZAMAN_ASIMI) AYARLAR.ag.baglantiZamanAsimi = Number(process.env.ZAMAN_ASIMI);
const { uygulamaBaslat } = await import(path.join(kok, 'js/arayuz/uygulama.js'));
const { testGorseli } = await import('./test-gorseli.mjs');
const { durumOzeti } = await import(path.join(kok, 'js/cekirdek/durum.js'));
const { ekrana } = await import(path.join(kok, 'js/cizim/sahne.js'));
uygulamaBaslat({ Peer: peerjs.Peer });
const olaylar = [];
const dinleBekle = setInterval(() => {
  if (win.__yapboz) {
    clearInterval(dinleBekle);
    win.__yapboz.oda.dinle((o) => olaylar.push(o.tip === 'ozel' ? `ozel:${o.mesaj && o.mesaj.t}` : o.tip));
  }
}, 20);

const $ = (id) => win.document.getElementById(id);
const gorunen = () => [...win.document.querySelectorAll('.ekran')].filter((e) => !e.hidden).map((e) => e.id);

function olay(el, tur, ek) {
  const E = tur.startsWith('pointer') ? win.PointerEvent : win.MouseEvent;
  el.dispatchEvent(new E(tur, { bubbles: true, cancelable: true, pointerId: 1, button: 0, ...ek }));
}

process.on('message', async (m) => {
  let c = {};
  try {
    const app = win.__yapboz;
    switch (m.k) {
      case 'bilgi': {
        const d = app ? app.oda.durum : null;
        c = {
          ekran: gorunen(),
          hash: win.location.hash,
          link: $('oda-linki').value,
          lobiArkadas: $('lobi-arkadas').textContent,
          bekleme: $('bekleme-yazi').textContent,
          beklemeHata: $('bekleme-hata').hidden ? null : $('bekleme-hata').textContent,
          teshis: app ? JSON.parse(app.teshisMetni()) : null,
          ustDurum: $('oyun-durum').textContent,
          kaplama: $('kaplama').hidden ? null : $('kaplama-yazi').textContent,
          baslaKapali: $('basla').disabled,
          baslaIpucu: $('basla-ipucu').textContent,
          parcaBilgi: $('parca-bilgi').textContent,
          gorselDurum: $('gorsel-durum').textContent,
          asama: d && d.asama,
          ozet: d && d.yapboz ? durumOzeti(d) : null,
          tutma: app ? app.oda.oturum.tutma : null,
          tersSayisi: d && d.yapboz ? Object.values(d.gruplar).filter((g) => g.r).length : 0,
          hatalar: hatalar.slice(-5),
          gorselHazir: app ? app.oyun.gorselHazirMi() : false,
          olaylar: olaylar.slice(-40),
          yapbozNo: d ? d.yapbozNo : null,
          oyuncuSayisi: d ? Object.keys(d.oyuncular).length : 0,
          uyari: $('uyari').hidden ? null : $('uyari').textContent,
          gorunenEkran: gorunen()[0],
          oturan: d && d.yapboz ? Object.values(d.gruplar).filter((g) => g.o).reduce((t, g) => t + g.p.length, 0) : 0,
        };
        break;
      }
      case 'tikla':
        $(m.el).click();
        break;
      case 'parcaSec':
        win.document.querySelector(`#parca-secim [data-n="${m.n}"]`).click();
        break;
      case 'gorselVer': {
        const t = testGorseli(m.w, m.h, { tohum: m.w, saydam: !!m.saydam });
        const blob = new Blob([t.toBuffer('image/png')], { type: 'image/png' });
        await app.lobi.dosyaAl(blob);
        break;
      }
      case 'parcaSurukle': {
        // ilk serbest grubun ortasına bas, sürükle, bırak
        const o = app.oyun;
        const d = app.oda.durum;
        const yb = d.yapboz;
        const gid = Object.keys(d.gruplar).map(Number).find((k) => d.gruplar[k].t === null && !d.gruplar[k].o);
        const gr = d.gruplar[gid];
        const pid = gr.p[0];
        const cx = (pid % yb.sutun) * yb.pw + yb.pw / 2 + gr.x;
        const cy = Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2 + gr.y;
        const [sx, sy] = ekrana(o.kam, cx, cy);
        const t = $('tuval');
        olay(t, 'pointermove', { clientX: sx, clientY: sy });
        await new Promise((r) => setTimeout(r, 60));
        olay(t, 'pointerdown', { clientX: sx, clientY: sy });
        const hedef = m.yerine ? ekrana(o.kam, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2) : [sx + 120, sy + 40];
        for (let i = 1; i <= 10; i++) {
          olay(t, 'pointermove', { clientX: sx + ((hedef[0] - sx) * i) / 10, clientY: sy + ((hedef[1] - sy) * i) / 10 });
          await new Promise((r) => setTimeout(r, 30));
        }
        const tutuyor = !!app.oda.oturum.tutma;
        if (!m.birakma) olay(t, 'pointerup', { clientX: hedef[0], clientY: hedef[1] });
        c = { gid, tutuyor };
        break;
      }
      case 'hepsiniYerlestir': {
        // test kısayolu: host bütün parçaları kendi eliyle yerine koyar (toplama penceresi beklenmeden)
        const h = app.oda.host;
        const ot = app.oda.oturum;
        const pen = h.pencere;
        h.pencere = () => 0;
        for (const k of Object.keys(h.durum.gruplar).map(Number)) {
          const gr = ot.durum.gruplar[k];
          if (!gr || gr.o || gr.t !== null) continue;
          ot.elHareket(gr.x, gr.y);
          ot.tut(k, gr.x, gr.y);
          ot.elHareket(0, 0);
          ot.birak();
        }
        h.pencere = pen;
        break;
      }
      case 'eliParcayaGotur': {
        // tek parçalı serbest bir grubun ortasına eli getir
        const o = app.oyun;
        const d = app.oda.durum;
        const yb = d.yapboz;
        const gid = Object.keys(d.gruplar).map(Number).find((k) => d.gruplar[k].t === null && !d.gruplar[k].o && d.gruplar[k].p.length === 1 && !d.gruplar[k].r);
        const gr = d.gruplar[gid];
        const pid = gr.p[0];
        const [sx, sy] = ekrana(o.kam, (pid % yb.sutun) * yb.pw + yb.pw / 2 + gr.x, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2 + gr.y);
        olay($('tuval'), 'pointermove', { clientX: sx, clientY: sy });
        c = { gid, sx, sy };
        break;
      }
      case 'ciftTikla':
        olay($('tuval'), 'pointermove', { clientX: m.sx, clientY: m.sy });
        olay($('tuval'), 'dblclick', { clientX: m.sx, clientY: m.sy });
        break;
      case 'karsininParcasinaTikla': {
        // karşının tuttuğu parçaya bas, sonra hızlı tıkla
        const o = app.oyun;
        const diger = (o.sonEller || []).find((e) => !e.ben);
        const t = $('tuval');
        olay(t, 'pointermove', { clientX: diger.x, clientY: diger.y });
        olay(t, 'pointerdown', { clientX: diger.x, clientY: diger.y });
        olay(t, 'pointerup', { clientX: diger.x, clientY: diger.y });
        for (let i = 0; i < (m.tik || 0); i++) {
          await new Promise((r) => setTimeout(r, 60));
          olay(t, 'pointerdown', { clientX: diger.x, clientY: diger.y });
          olay(t, 'pointerup', { clientX: diger.x, clientY: diger.y });
        }
        break;
      }
      case 'eliKarsiyaGotur': {
        // kendi elimi karşı elin üstüne getir (ekranda)
        const o = app.oyun;
        const diger = (o.sonEller || []).find((e) => !e.ben);
        if (diger) olay($('tuval'), 'pointermove', { clientX: diger.x + 5, clientY: diger.y });
        c = { bulundu: !!diger };
        break;
      }
      case 'panel': {
        $('d-baglanti').click();
        await new Promise((r) => setTimeout(r, 300));
        await app.panelGuncelle();
        c = { acik: $('baglanti-paneli').open, sunucu: $('bp-sunucu').textContent, arkadas: $('bp-arkadas').textContent, gecikme: $('bp-gecikme').textContent, tur: $('bp-tur').textContent };
        $('baglanti-paneli').close();
        break;
      }
      case 'birak':
        olay($('tuval'), 'pointerup', { clientX: 10, clientY: 10 });
        break;
      case 'tus':
        win.dispatchEvent(new win.KeyboardEvent('keydown', { key: m.tus, bubbles: true }));
        break;
      case 'goruntu': {
        const t = $('tuval');
        fs.writeFileSync(m.dosya, napiTuval(t).toBuffer('image/png'));
        break;
      }
      case 'onizleme': {
        fs.writeFileSync(m.dosya, napiTuval($('onizleme')).toBuffer('image/png'));
        break;
      }
      default:
        c = { hata: 'bilinmeyen' };
    }
  } catch (e) {
    c = { hata: String(e && e.stack) };
  }
  process.send({ id: m.id, ...c });
});
process.send({ hazir: true });
