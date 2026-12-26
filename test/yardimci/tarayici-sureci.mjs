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
// SEKME_GRUBU: aynı gruptaki süreçler aynı tarayıcının sekmeleri gibi BroadcastChannel ile konuşur
// (test süreci iletiyi aktarır). Grup yoksa BroadcastChannel yok.
{
  const kanallar = new Set();
  class SureclerArasiKanal {
    constructor(ad) {
      this.ad = ad;
      this.dinleyiciler = new Set();
      this.onmessage = null;
      kanallar.add(this);
    }
    postMessage(data) {
      process.send({ bk: { ad: this.ad, data: JSON.parse(JSON.stringify(data)) } });
    }
    addEventListener(t, f) {
      if (t === 'message') this.dinleyiciler.add(f);
    }
    removeEventListener(t, f) {
      this.dinleyiciler.delete(f);
    }
    close() {
      kanallar.delete(this);
    }
    _al(data) {
      const e = { data };
      if (this.onmessage) this.onmessage(e);
      for (const f of [...this.dinleyiciler]) f(e);
    }
  }
  if (process.env.SEKME_GRUBU) {
    process.on('message', (m) => {
      if (m && m.bk) for (const k of kanallar) if (k.ad === m.bk.ad) k._al(m.bk.data);
    });
    g.BroadcastChannel = SureclerArasiKanal;
    win.BroadcastChannel = SureclerArasiKanal;
  } else {
    g.BroadcastChannel = undefined;
  }
}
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
// kapalı özellikleri yalnız onları deneyen testlerde açmak için: AYAR='{"eller.beslikAcik":true}'
if (process.env.AYAR) {
  for (const [yol, deger] of Object.entries(JSON.parse(process.env.AYAR))) {
    const p = yol.split('.');
    let o = AYARLAR;
    for (const k of p.slice(0, -1)) o = o[k];
    o[p[p.length - 1]] = deger;
  }
}
if (process.env.ICE_POLITIKA) AYARLAR.ag.icePolitikasi = process.env.ICE_POLITIKA;
if (process.env.ZAMAN_ASIMI) AYARLAR.ag.baglantiZamanAsimi = Number(process.env.ZAMAN_ASIMI);
// el resimleri: happy-dom resim yüklemez, napi ile verilir
const { elResimleriAyarla } = await import(path.join(kok, 'js/cizim/el.js'));
elResimleriAyarla(await loadImage(path.join(kok, 'assets/el/el.png')), await loadImage(path.join(kok, 'assets/el/el-golge.png')));
const { uygulamaBaslat } = await import(path.join(kok, 'js/arayuz/uygulama.js'));
const { testGorseli } = await import('./test-gorseli.mjs');
const { durumOzeti, dondur, birakmaSonucu } = await import(path.join(kok, 'js/cekirdek/durum.js'));
const { ekrana } = await import(path.join(kok, 'js/cizim/sahne.js'));
uygulamaBaslat({ Peer: peerjs.Peer });
const olaylar = [];
const olayAyrinti = []; // beşlik ve dürtme (testte nereden çıktığı görülsün)
const dinleBekle = setInterval(() => {
  if (win.__yapboz) {
    clearInterval(dinleBekle);
    win.__yapboz.oda.dinle((o) => {
      olaylar.push(o.tip === 'ozel' ? `ozel:${o.mesaj && o.mesaj.t}` : o.firlat ? `${o.tip}:firlat` : o.tip);
      if (o.tip === 'beslik' || o.tip === 'durtme') olayAyrinti.push({ ...o, an: Math.round(performance.now()) });
    });
  }
}, 20);

const $ = (id) => win.document.getElementById(id);
// parçanın ortasının ekrandaki yeri (grubun açısı ve konumuyla)
function parcaEkranda(app, gid, pid) {
  const d = app.oda.durum;
  const yb = d.yapboz;
  const gr = d.gruplar[gid];
  const k = app.oda.oturum.grupKonumu(gid) || gr;
  const [x, y] = dondur(k.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
  return ekrana(app.oyun.kam, x + k.x, y + k.y);
}
const bekleMs = (ms) => new Promise((r) => setTimeout(r, ms));
const gorunen = () => [...win.document.querySelectorAll('.ekran')].filter((e) => !e.hidden).map((e) => e.id);

function olay(el, tur, ek) {
  const E = tur.startsWith('pointer') ? win.PointerEvent : win.MouseEvent;
  el.dispatchEvent(new E(tur, { bubbles: true, cancelable: true, pointerId: 1, button: 0, ...ek }));
}

process.on('message', async (m) => {
  if (m && m.bk) return;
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
          olayAyrinti: olayAyrinti.slice(-10),
          yapbozNo: d ? d.yapbozNo : null,
          oyuncuSayisi: d ? Object.keys(d.oyuncular).length : 0,
          uyari: $('uyari').hidden ? null : $('uyari').textContent,
          gorunenEkran: gorunen()[0],
          oturan: d && d.yapboz ? Object.values(d.gruplar).filter((g) => g.o).reduce((t, g) => t + g.p.length, 0) : 0,
          sayac: $('parca-sayac') ? $('parca-sayac').textContent : null,
          ipucu: $('ipucu').hidden ? null : $('ipucu').textContent,
          tutma2: d && d.yapboz ? Object.entries(d.gruplar).filter(([, g]) => g.t2).map(([k, g]) => [Number(k), g.t, g.t2]) : [],
          resimGorunur: !$('resim-onizleme').hidden && !!$('resim-onizleme').getAttribute('src'),
          resimBuyuk: $('resim-onizleme').classList.contains('buyuk'),
          dokunmatikGorunur: !$('dokunmatik').hidden,
          sayfaYazisi: win.document.body.textContent.replace(/\s+/g, ' '),
          kam: app && app.oyun.kam ? { ...app.oyun.kam } : null,
          alanGen: app ? app.oyun.alanGen : null,
          masaSag: app && app.oyun.kam && d && d.yapboz ? (d.yapboz.masa.x + d.yapboz.masa.w) * app.oyun.kam.k + app.oyun.kam.ox : null,
          pw: d && d.yapboz ? d.yapboz.pw : null,
          w: app ? app.oyun.w : null,
          el: app ? { ...app.oda.oturum.el } : null,
          // ekranda çizilen eller, dünya koordinatına çevrilmiş
          eller: app && app.oyun.kam ? (app.oyun.sonEller || []).map((e) => ({ oid: e.oid, ben: e.ben, x: (e.x - app.oyun.kam.ox) / app.oyun.kam.k, y: (e.y - app.oyun.kam.oy) / app.oyun.kam.k })) : [],
          ben: app ? app.oda.oturum.oyuncuId : null,
          rol: app ? app.rol || null : null,
          // 3. aşama, 1. paket
          benimPoz: app ? app.oda.elEk.p || null : null,
          karsiPoz: app && d ? Object.keys(d.oyuncular).filter((k) => k !== app.oda.oturum.oyuncuId).map((k) => (app.oda.uzakEl(k) || {}).ek || null)[0] ?? null : null,
          birlesmeSayisi: app && app.oyun.sahne ? app.oyun.sahne.birlesmeSayisi || 0 : 0,
          kaymaSayisi: app && app.oyun.sahne ? app.oyun.sahne.kaymaSayisi || 0 : 0,
          gosterilen: app && app.oyun.gosterilen ? [...app.oyun.gosterilen] : [],
          // 2. paket
          sureYazi: $('sure') ? $('sure').textContent : null,
          durdurYazi: $('d-durdur') ? $('d-durdur').textContent : null,
          durdurKapali: $('d-durdur') ? $('d-durdur').disabled : null,
          tamEkranGorunur: $('d-tamekran') ? !$('d-tamekran').hidden : null,
          devamGorunur: $('kaplama-devam') ? !$('kaplama-devam').hidden && !$('kaplama').hidden : false,
          sureMs: app && d && d.sure ? app.oda.oturum.sureMs() : null,
          durdu: !!(d && d.sure && d.sure.durdu),
          egreti: d && d.yapboz ? Object.keys(d.gruplar).filter((k) => d.gruplar[k].zr).map(Number) : [],
          sesCalinan: app && app.oyun && app.oyun.ses ? app.oyun.ses.calinan.slice(-10) : [],
          sesYazi: $('d-ses') ? $('d-ses').textContent : null,
          tutanlar: d && d.yapboz ? Object.keys(d.gruplar).filter((k) => d.gruplar[k].t !== null).map((k) => [Number(k), d.gruplar[k].t]) : [],
          denemePaneli: $('deneme-paneli') ? !$('deneme-paneli').hidden : false,
          baglantiGorunur: $('d-baglanti') ? !$('d-baglanti').hidden : null,
          ustDurumYazi: $('oyun-durum') ? $('oyun-durum').textContent : null,
          // 3. paket
          sakli: d && d.yapboz ? Object.keys(d.gruplar).filter((k) => d.gruplar[k].s).map((k) => [Number(k), d.gruplar[k].s]) : [],
          elele: d ? d.elele : null,
          sinek: d ? d.sinek : null,
          sinekCiziliyor: !!(app && app.oyun.sinek),
          ayirGorunur: !!$('d-ayir') && !$('d-ayir').hidden,
          ayirYazi: $('d-ayir') ? $('d-ayir').textContent : null,
          sakliCizildi: app ? (app.oyun.sonEller || []).filter((e) => e.sakli).map((e) => e.oid) : [],
          eaDurum: $('ea-durum') ? $('ea-durum').textContent : null,
          eaSayi: $('ea-cubuklar') ? $('ea-cubuklar').querySelectorAll('input[type=range]').length : 0,
          eaKayit: win.localStorage.getItem('cy:canli-el'),
          eaMetin: $('ea-metin') ? $('ea-metin').value : null,
          eaPanel: $('el-ayar-paneli') ? !$('el-ayar-paneli').hidden : false,
          konumlar: d && d.yapboz ? Object.fromEntries(Object.entries(d.gruplar).map(([k, g]) => [k, [g.x, g.y]])) : {},
        };
        break;
      }
      case 'tikla':
        $(m.el).click();
        break;
      case 'olayGonder':
        $(m.el).dispatchEvent(new win.PointerEvent(m.tur, { bubbles: false }));
        break;
      case 'deger':
        $(m.el).value = m.deger;
        $(m.el).dispatchEvent(new win.Event('input', { bubbles: true }));
        break;
      case 'sec':
        $(m.el).value = m.deger;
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
        // ekranda görünen ve üstünde başka parça olmayan ilk serbest grup
        const ekranda = (k) => {
          const [x, y] = parcaEkranda(app, k, d.gruplar[k].p[0]);
          return x > 10 && x < o.alanGen - 10 && y > 60 && y < o.h - 10 && o.isabet((x - o.kam.ox) / o.kam.k, (y - o.kam.oy) / o.kam.k, true) === k;
        };
        const gid = m.g ?? Object.keys(d.gruplar).map(Number).find((k) => d.gruplar[k].t === null && !d.gruplar[k].o && (!m.duz || !d.gruplar[k].a) && ekranda(k));
        if (gid === undefined) {
          const ilk = Object.keys(d.gruplar).map(Number).slice(0, 5).map((k) => {
            const [x, y] = parcaEkranda(app, k, d.gruplar[k].p[0]);
            return [k, Math.round(x), Math.round(y), o.isabet((x - o.kam.ox) / o.kam.k, (y - o.kam.oy) / o.kam.k, true), d.gruplar[k].t, d.gruplar[k].o];
          });
          throw new Error(`ekranda serbest parça yok: alan ${o.alanGen}x${o.h} ${JSON.stringify(ilk)}`);
        }
        const gr = d.gruplar[gid];
        const pid = gr.p[0];
        const [sx, sy] = parcaEkranda(app, gid, pid);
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
        c = { gid, tutuyor, sx, sy };
        break;
      }
      case 'buyukGrup': {
        // test kısayolu (yalnız host): ilk n parçayı bir grup yapıp masada (x, y) ötelemesine koy
        const h = app.oda.host;
        const d = h.durum;
        const yb = d.yapboz;
        const ids = [];
        for (let r = 0; r < yb.satir && ids.length < m.n; r++) for (let cc = 0; cc < Math.min(yb.sutun, m.sutun || 5); cc++) if (ids.length < m.n) ids.push(r * yb.sutun + cc);
        const gs = [...new Set(ids.map((p) => d.parcaGrup[p]))].sort((a, b) => a - b);
        for (const k of gs) if (d.gruplar[k].a) h.olay({ tip: 'dondu', g: k, o: app.oda.oturum.oyuncuId, a: 0, x: d.gruplar[k].x, y: d.gruplar[k].y });
        h.olay({ tip: 'birakildi', g: gs[0], hedef: gs[0], hx: m.x ?? yb.masa.x + yb.s * (0.6 + (m.sag || 0)), hy: m.y ?? yb.masa.y + yb.s * (0.6 + (m.asagi || 0)), birlesen: gs, oturdu: false });
        c = { g: gs[0] };
        break;
      }
      case 'cizimYeri': {
        // grubun şu an çizildiği yer (dünya) ve ilk parçasının ekrandaki ortası
        const o = app.oyun;
        const d = app.oda.durum;
        const gr = d.gruplar[m.g];
        const k = o.sahne.gorunur.get(m.g);
        let ekran = null;
        if (gr && k) {
          const yb = d.yapboz;
          const pid = gr.p[0];
          const [x, y] = dondur(k.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
          ekran = ekrana(o.kam, x + k.x, y + k.y);
        }
        c = { k: k ? { x: k.x, y: k.y } : null, ekran, kayma: o.sahne.kaymalar.has(m.g), son: gr ? { x: gr.x, y: gr.y } : null };
        break;
      }
      case 'hucreyeBirak': {
        // tek parçalı grubu (verilmezse ilk düz duran tek parça) tahtadaki h hücresinin ortasına götürüp bırak
        const d = app.oda.durum;
        const yb = d.yapboz;
        const ot = app.oda.oturum;
        const gid = m.g ?? Object.keys(d.gruplar).map(Number).find((k) => d.gruplar[k].t === null && !d.gruplar[k].o && d.gruplar[k].p.length === 1 && !d.gruplar[k].a && !d.gruplar[k].zr);
        const gr = d.gruplar[gid];
        const k = ot.grupKonumu(gid, (oid) => app.oda.uzakEl(oid)) || gr;
        const pid = gr.p[0];
        const [rx, ry] = dondur(k.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
        ot.elHareket(rx + k.x, ry + k.y);
        const tuttu = ot.tut(gid, rx + k.x, ry + k.y, { x: k.x, y: k.y });
        await bekleMs(m.bekle ?? 350);
        const hx = (m.h % yb.sutun) * yb.pw + yb.pw / 2;
        const hy = Math.floor(m.h / yb.sutun) * yb.ph + yb.ph / 2;
        if (ot.tutma) {
          const t = ot.tutma;
          ot.elHareket(hx - rx + t.ox, hy - ry + t.oy);
          await bekleMs(250);
          ot.birak();
        }
        c = { gid, tuttu, pid, ekran: ekrana(app.oyun.kam, hx, hy) };
        break;
      }
      case 'imlecOlay':
        // tuvale tek bir işaretçi olayı (sağ tuş için button: 2)
        olay($('tuval'), m.tur, { clientX: m.sx, clientY: m.sy, button: m.button ?? 0, buttons: m.button === 2 ? 2 : 1 });
        break;
      case 'tekParcaEkranda': {
        // ekranda görünen, üstünde başka parça olmayan ilk tek parça
        const o = app.oyun;
        const d = app.oda.durum;
        const gid = Object.keys(d.gruplar).map(Number).find((k) => {
          const g = d.gruplar[k];
          if (g.t !== null || g.o || g.s || g.p.length !== 1) return false;
          const [x, y] = parcaEkranda(app, k, g.p[0]);
          if (!(x > 40 && x < o.alanGen - 40 && y > 80 && y < o.h - 40 && o.isabet((x - o.kam.ox) / o.kam.k, (y - o.kam.oy) / o.kam.k, true) === k)) return false;
          // solBos: soldaki bu kadar px boş olsun (sağ tuşla oradan süpürmeye başlanacak)
          if (m.solBos) {
            if (x - m.solBos < 10) return false;
            for (const dx of [m.solBos, m.solBos * 0.8, m.solBos * 0.6]) if (o.isabet((x - dx - o.kam.ox) / o.kam.k, (y - o.kam.oy) / o.kam.k, true) !== null) return false;
          }
          return true;
        });
        const [sx, sy] = gid === undefined ? [null, null] : parcaEkranda(app, gid, d.gruplar[gid].p[0]);
        c = { gid, sx, sy, h: o.h };
        break;
      }
      case 'dunyayaBirak': {
        // tek parçalı grubu ortası dünya (x, y)'ye gelecek şekilde götürüp bırak (oturum üstünden)
        const d = app.oda.durum;
        const yb = d.yapboz;
        const ot = app.oda.oturum;
        const gr = d.gruplar[m.g];
        const pid = gr.p[0];
        const [rx, ry] = dondur(gr.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
        ot.elHareket(rx + gr.x, ry + gr.y);
        const tuttu = ot.tut(m.g, rx + gr.x, ry + gr.y, { x: gr.x, y: gr.y });
        await bekleMs(300);
        if (ot.tutma) {
          const t = ot.tutma;
          ot.elHareket(m.x - rx + t.ox, m.y - ry + t.oy);
          await bekleMs(200);
          ot.birak();
        }
        c = { tuttu, ekran: ekrana(app.oyun.kam, m.x, m.y) };
        break;
      }
      case 'elDunyada':
        app.oda.oturum.elHareket(m.x, m.y);
        olay($('tuval'), 'pointermove', { clientX: m.x * app.oyun.kam.k + app.oyun.kam.ox, clientY: m.y * app.oyun.kam.k + app.oyun.kam.oy });
        c = { ekran: ekrana(app.oyun.kam, m.x, m.y) };
        break;
      case 'yapbozBilgi': {
        const d = app.oda.durum;
        const yb = d.yapboz;
        c = { gen: yb.gen, yuk: yb.yuk, s: yb.s, masa: yb.masa, kam: { ...app.oyun.kam }, tekler: Object.keys(d.gruplar).map(Number).filter((k) => d.gruplar[k].p.length === 1 && !d.gruplar[k].o && d.gruplar[k].t === null && !d.gruplar[k].s) };
        break;
      }
      case 'sinekGetir':
        if (app.oda.host) app.oda.host.sinekGetir();
        break;
      case 'basiliTut': {
        // bir noktaya bas ve kıpırdamadan bekle (bırakmaz)
        const t = $('tuval');
        olay(t, 'pointermove', { clientX: m.sx, clientY: m.sy });
        olay(t, 'pointerdown', { clientX: m.sx, clientY: m.sy });
        await bekleMs(m.ms);
        break;
      }
      case 'bostaYap':
        // el bu kadar ms'dir kıpırdamıyormuş gibi
        app.oyun.sonHareket = win.performance.now() - m.ms;
        break;
      case 'parcaFirlat': {
        // tek parçalı, ekranda görünen bir gruba bas, kısa tut, sonra hızla sürükleyip hareket ederken bırak
        const o = app.oyun;
        const d = app.oda.durum;
        const ekranda = (k) => {
          const [x, y] = parcaEkranda(app, k, d.gruplar[k].p[0]);
          // bırakılacağı yer ve kayacağı yol masanın içinde kalsın (kenara çarpıp durursa kayma ölçülemez)
          const ms = d.yapboz.masa;
          const bitisX = (x + 6 + (m.dx || 0) - o.kam.ox) / o.kam.k;
          const masada = !ms || bitisX < ms.x + ms.w - 4 * d.yapboz.pw;
          // bırakılacağı yerde oturacak ya da birleşecekse oyun onu bilerek kaydırmaz: o parça seçilmez
          const g = d.gruplar[k];
          const s0 = birakmaSonucu(d, k, Math.round(g.x + (6 + (m.dx || 0)) / o.kam.k), Math.round(g.y + (m.dy || 0) / o.kam.k));
          if (s0.oturdu || s0.birlesen.length > 1) return false;
          return masada && x > 60 && x < o.alanGen - Math.max(360, (m.dx || 0) + 60) && y > 260 && y < o.h - 60 && o.isabet((x - o.kam.ox) / o.kam.k, (y - o.kam.oy) / o.kam.k, true) === k;
        };
        const gid = m.g ?? Object.keys(d.gruplar).map(Number).find((k) => d.gruplar[k].t === null && !d.gruplar[k].o && d.gruplar[k].p.length === 1 && ekranda(k));
        if (gid === undefined) throw new Error('fırlatılacak parça yok');
        const [sx, sy] = parcaEkranda(app, gid, d.gruplar[gid].p[0]);
        const t = $('tuval');
        olay(t, 'pointermove', { clientX: sx, clientY: sy });
        await bekleMs(40);
        olay(t, 'pointerdown', { clientX: sx, clientY: sy });
        olay(t, 'pointermove', { clientX: sx + 6, clientY: sy });
        await bekleMs(m.bekle ?? 400);
        // her adım saatteki yerini bekler (yük altında geride kalan adımlar hemen ardından gelir, ortalama hız
        // istenen gibi kalır). Son adımdan sonra beklenmez: hareket ederken bırakılır.
        const adim = Math.max(2, Math.round(m.sure / 8));
        let x = sx + 6;
        let y = sy;
        const t0 = win.performance.now();
        for (let i = 1; i <= adim; i++) {
          const kalan = t0 + (m.sure * i) / adim - win.performance.now();
          if (kalan > 0) await bekleMs(kalan);
          x = sx + 6 + (m.dx * i) / adim;
          y = sy + (m.dy * i) / adim;
          olay(t, 'pointermove', { clientX: x, clientY: y });
        }
        if (m.dur) await bekleMs(m.dur);
        const el = { ...app.oda.oturum.el };
        const k = app.oda.oturum.grupKonumu(gid);
        const s1 = k && birakmaSonucu(d, gid, Math.round(k.x), Math.round(k.y));
        const tani = { yerinde: s1 && [s1.oturdu, s1.birlesen.length], masa: d.yapboz.masa, kx: k && Math.round(k.x), hiz: app.oda.oturum.birakmaHizi(), iz: app.oda.oturum.elIzi.slice(-8).map((p) => [Math.round(p.t), Math.round(p.x)]), simdi: Math.round(app.oda.oturum.yerelSaat()) };
        olay(t, 'pointerup', { clientX: x, clientY: y });
        const b = app.oda.oturum.birakilan[gid];
        c = { gid, el, sx, sy, ex: x, ey: y, konum: k && { x: k.x, y: k.y }, birakilan: b && { x: b.x, y: b.y }, tani };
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
          // önce doğru açıya çevir (host kendi odasında: olay hemen gelir)
          for (let i = 0; i < 4 && gr.a; i++) ot.dondur(k);
          if (gr.a) continue;
          ot.elHareket(gr.x, gr.y);
          ot.tut(k, gr.x, gr.y);
          ot.elHareket(0, 0);
          ot.birak();
        }
        h.pencere = pen;
        break;
      }
      case 'kalanGruplar': {
        const d = app.oda.durum;
        c = { gruplar: Object.keys(d.gruplar).map(Number).filter((k) => !d.gruplar[k].o) };
        break;
      }
      case 'oturumTut': {
        // grubu ilk parçasının ortasından tut (ekrandaki yerine göre), el orada kalır
        const d = app.oda.durum;
        const ot = app.oda.oturum;
        const gr = d.gruplar[m.g];
        const k = ot.grupKonumu(m.g, (oid) => app.oda.uzakEl(oid)) || gr;
        const pid = gr.p[0];
        const yb = d.yapboz;
        const [x, y] = dondur(k.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
        ot.elHareket(x + k.x, y + k.y);
        c = { tuttu: ot.tut(m.g, x + k.x, y + k.y, { x: k.x, y: k.y }) };
        break;
      }
      case 'oturumDogruYere': {
        // tuttuğum grubu doğru yere götür: el = tutma noktası (öteleme 0)
        const ot = app.oda.oturum;
        if (ot.tutma) ot.elHareket(ot.tutma.ox + (m.dx || 0), ot.tutma.oy + (m.dy || 0));
        c = { tutma: ot.tutma };
        break;
      }
      case 'oturumBirak':
        c = { birakti: !!app.oda.oturum.birak() };
        break;
      case 'eliParcayaGotur': {
        // tek parçalı serbest bir grubun ortasına eli getir
        const o = app.oyun;
        const d = app.oda.durum;
        const yb = d.yapboz;
        const gid = Object.keys(d.gruplar).map(Number).find((k) => d.gruplar[k].t === null && !d.gruplar[k].o && d.gruplar[k].p.length === 1 && !d.gruplar[k].r);
        const gr = d.gruplar[gid];
        const pid = gr.p[0];
        void o;
        void yb;
        const [sx, sy] = parcaEkranda(app, gid, pid);
        if (m.yavas) {
          // yavaşça (öbür boş elin yanından geçerse beşlik sayılmasın): 60 adımda, 25 ms arayla
          const ben = (o.sonEller || []).find((e) => e.ben) || { x: sx - 200, y: sy };
          for (let i = 1; i <= 60; i++) {
            olay($('tuval'), 'pointermove', { clientX: ben.x + ((sx - ben.x) * i) / 60, clientY: ben.y + ((sy - ben.y) * i) / 60 });
            await new Promise((r) => setTimeout(r, 25));
          }
        } else olay($('tuval'), 'pointermove', { clientX: sx, clientY: sy });
        c = { gid, sx, sy };
        break;
      }
      case 'parcayaTikla': {
        // serbest bir parçaya bas ve kaymadan bırak (tık): döndürür
        const d = app.oda.durum;
        const gid = m.g ?? Object.keys(d.gruplar).map(Number).find((k) => d.gruplar[k].t === null && !d.gruplar[k].o && d.gruplar[k].p.length === 1);
        const gr = d.gruplar[gid];
        const [sx, sy] = parcaEkranda(app, gid, gr.p[0]);
        const t = $('tuval');
        const once = gr.a;
        olay(t, 'pointermove', { clientX: sx, clientY: sy });
        olay(t, 'pointerdown', { clientX: sx, clientY: sy });
        await bekleMs(60);
        olay(t, 'pointerup', { clientX: sx, clientY: sy });
        c = { gid, once, sx, sy };
        break;
      }
      case 'grup': {
        const g = app.oda.durum.gruplar[m.g];
        c = { ...g, cizim: app.oda.oturum.grupKonumu(m.g) };
        break;
      }
      case 'tekerlek': {
        const t = $('tuval');
        const we = new win.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: m.dy, clientX: m.sx, clientY: m.sy });
        // happy-dom WheelEvent'te clientX/Y boş kalabiliyor
        if (!Number.isFinite(we.clientX)) Object.defineProperties(we, { clientX: { value: m.sx }, clientY: { value: m.sy } });
        t.dispatchEvent(we);
        c = { kam: { ...app.oyun.kam } };
        break;
      }
      case 'masaSurukle': {
        // boş bir yere bas ve sürükle: masa kayar
        const t = $('tuval');
        olay(t, 'pointerdown', { clientX: m.sx, clientY: m.sy });
        for (let i = 1; i <= 6; i++) {
          olay(t, 'pointermove', { clientX: m.sx + (m.dx * i) / 6, clientY: m.sy + (m.dy * i) / 6 });
          await bekleMs(20);
        }
        olay(t, 'pointerup', { clientX: m.sx + m.dx, clientY: m.sy + m.dy });
        c = { kam: { ...app.oyun.kam } };
        break;
      }
      case 'bosYer': {
        // ekranda hiçbir parçanın olmadığı bir nokta bul
        const o = app.oyun;
        for (let y = 80; y < o.h - 20; y += 23) {
          for (let x = 20; x < o.alanGen - 20; x += 23) {
            const [wx, wy] = [(x - o.kam.ox) / o.kam.k, (y - o.kam.oy) / o.kam.k];
            if (o.isabet(wx, wy, true) === null) {
              c = { sx: x, sy: y };
              break;
            }
          }
          if (c.sx !== undefined) break;
        }
        break;
      }
      case 'imlecYolu': {
        // imleci a'dan b'ye sure ms'de götür (gerçek zaman, 8 ms adımlar). Her adım gönderilir (ara nokta
        // atlanmaz); her adım saatteki yerini bekler, yük altında zamanlayıcı geç kalırsa geride kalan adımlar
        // hemen ardından gelir (ortalama hız istenen gibi kalır)
        const t = $('tuval');
        const adim = Math.max(1, Math.round(m.sure / 8));
        const t0 = win.performance.now();
        for (let i = 0; i <= adim; i++) {
          const kalan = t0 + (m.sure * i) / adim - win.performance.now();
          if (kalan > 0) await bekleMs(kalan);
          olay(t, 'pointermove', { clientX: m.a[0] + ((m.b[0] - m.a[0]) * i) / adim, clientY: m.a[1] + ((m.b[1] - m.a[1]) * i) / adim });
        }
        await bekleMs(m.sure / adim);
        break;
      }
      case 'imlec':
        olay($('tuval'), 'pointermove', { clientX: m.sx, clientY: m.sy });
        break;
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
        if (diger && m.yavas) {
          // yavaşça (beşlik sayılacak hızda değil, el boyu/sn 7 altı): 60 adımda, 25 ms arayla
          const ben = (o.sonEller || []).find((e) => e.ben) || { x: diger.x - 200, y: diger.y };
          for (let i = 1; i <= 60; i++) {
            olay($('tuval'), 'pointermove', { clientX: ben.x + ((diger.x + 5 - ben.x) * i) / 60, clientY: ben.y + ((diger.y - ben.y) * i) / 60 });
            await new Promise((r) => setTimeout(r, 25));
          }
        } else if (diger) olay($('tuval'), 'pointermove', { clientX: diger.x + 5, clientY: diger.y });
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
      case 'birlesikGoruntu': {
        // tuval + üst çubuk ve sağdaki resim (bunlar HTML; burada CSS ölçülerine göre elle çizilir)
        const t = napiTuval($('tuval'));
        const c2 = createCanvas(W, H);
        const x = c2.getContext('2d');
        x.drawImage(t, 0, 0, W, H);
        x.fillStyle = '#fbf6ee';
        x.fillRect(0, 0, W, 48);
        x.fillStyle = 'rgba(0,0,0,0.08)';
        x.fillRect(0, 47, W, 1);
        x.font = '15px sans-serif';
        x.fillStyle = '#333';
        x.textBaseline = 'middle';
        x.fillText($('oyun-durum').textContent, 14, 24);
        x.fillStyle = '#555';
        x.font = '14px sans-serif';
        x.fillText($('parca-sayac').textContent, 200, 24);
        x.fillText($('sure').textContent, 200 + x.measureText($('parca-sayac').textContent).width + 14, 24);
        let bx = W - 10;
        for (const id of ['d-yeni', 'd-tamekran', 'd-baglanti', 'd-tuslar', 'd-resim', 'd-durdur'].filter((i) => !(i === 'd-yeni' && app.rol !== 'host') && !$(i).hidden)) {
          const yazi = $(id).textContent;
          const gen = x.measureText(yazi).width + 22;
          bx -= gen;
          x.fillStyle = '#fff';
          x.strokeStyle = '#d8cfc2';
          x.beginPath();
          x.roundRect(bx, 9, gen, 30, 8);
          x.fill();
          x.stroke();
          x.fillStyle = '#333';
          x.fillText(yazi, bx + 11, 24);
          bx -= 8;
        }
        const src = $('resim-onizleme').getAttribute('src');
        if (src) {
          const im = await loadImage(Buffer.from(src.split(',')[1], 'base64'));
          const buyuk = $('resim-onizleme').classList.contains('buyuk');
          let rw = buyuk ? Math.min(W * 0.6, 560) : Math.min(220, Math.max(90, W * 0.22));
          let rh = (rw * im.height) / im.width;
          const enCokH = (buyuk ? 0.7 : 0.34) * H;
          if (rh > enCokH) {
            rw = (rw * enCokH) / rh;
            rh = enCokH;
          }
          const rx = W - 12 - rw;
          x.fillStyle = '#fff';
          x.shadowColor = 'rgba(0,0,0,0.25)';
          x.shadowBlur = 16;
          x.shadowOffsetY = 4;
          x.fillRect(rx - 3, 57, rw + 6, rh + 6);
          x.shadowColor = 'transparent';
          x.drawImage(im, rx, 60, rw, rh);
        }
        fs.writeFileSync(m.dosya, c2.toBuffer('image/png'));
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
