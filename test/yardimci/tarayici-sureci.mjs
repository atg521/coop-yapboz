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
g.RTCPeerConnection = RTCPeerConnection;
g.RTCSessionDescription = RTCSessionDescription;
g.RTCIceCandidate = RTCIceCandidate;
win.RTCPeerConnection = RTCPeerConnection;
win.matchMedia = () => ({ matches: false, addEventListener() {} });
g.matchMedia = win.matchMedia;

// --- sayfa ---
const html = fs.readFileSync(path.join(kok, 'index.html'), 'utf8');
const govde = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>')).replace(/<script[\s\S]*?<\/script>/g, '');
win.document.body.innerHTML = govde;

// PeerJS (Node paketi) ve yerel sinyal sunucusu
const { default: peerjs } = await import('peerjs');
const { AYARLAR } = await import(path.join(kok, 'js/ayarlar.js'));
AYARLAR.ag.peerSunucu = { host: '127.0.0.1', port: PORT, path: '/p', secure: false };
AYARLAR.ag.iceSunuculari = [];
const { uygulamaBaslat } = await import(path.join(kok, 'js/arayuz/uygulama.js'));
const { testGorseli } = await import('./test-gorseli.mjs');
const { durumOzeti } = await import(path.join(kok, 'js/cekirdek/durum.js'));
const { ekrana } = await import(path.join(kok, 'js/cizim/sahne.js'));
uygulamaBaslat({ Peer: peerjs.Peer });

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
          ustDurum: $('oyun-durum').textContent,
          kaplama: $('kaplama').hidden ? null : $('kaplama-yazi').textContent,
          baslaKapali: $('basla').disabled,
          baslaIpucu: $('basla-ipucu').textContent,
          parcaBilgi: $('parca-bilgi').textContent,
          gorselDurum: $('gorsel-durum').textContent,
          asama: d && d.asama,
          ozet: d && d.yapboz ? durumOzeti(d) : null,
          tutma: app ? app.oda.oturum.tutma : null,
          hatalar: hatalar.slice(-5),
          gorselHazir: app ? app.oyun.gorselHazirMi() : false,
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
