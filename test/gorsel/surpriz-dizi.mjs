// Sürprizler, gerçek tarayıcıda (deneme modu). Deneme panelinde sürpriz düğmesi yoktur: bu betik host'u
// doğrudan çağırır. S=ad (kelebekler, ...) hangisinin deneneceği. Ekran görüntüleri: test/cikti/surpriz-*.png.
// DOKUNMA=1 telefon görünümü.
import { ac } from './ortak.mjs';

const t = await ac();
if (!t) process.exit(0);
const { sayfa, bekle, D, on, hatalar, kapat, cikti, path } = t;
const S = process.env.S || 'kelebekler';
const resim = (ad) => sayfa.screenshot({ path: path.join(cikti, `surpriz-${S}-${on}${ad}.png`) });
const sonuc = { S };
const ekranda = (x, y) =>
  sayfa.evaluate(
    (x, y) => {
      const k = window.__yapboz.oyun.kam;
      return [x * k.k + k.ox, y * k.k + k.oy];
    },
    x,
    y
  );
const ikinciEl = () =>
  sayfa.evaluate(() => {
    const d = window.__yapboz.oyun.oda.durum;
    const o = window.__yapboz.oyun;
    const e = Object.entries(o.oda.host.elSon ? {} : {});
    const son = o.oda.host.elSon('deneme-el');
    return son ? { x: son.x, y: son.y, ben: o.oda.oturum.oyuncuId, s: d.yapboz.s } : null;
  });

await sayfa.evaluate(() => {
  const h = window.__yapboz.oyun.oda.host;
  window.__olay = [];
  const f = h.olay.bind(h);
  h.olay = (ol) => {
    if (['surpriz', 'elele', 'eleleBitti'].includes(ol.tip)) window.__olay.push([ol.tip, ol.h || ol.neden || '', Math.round(h.saat())]);
    return f(ol);
  };
});
const bas = (id) => sayfa.evaluate((id) => document.getElementById(id).click(), id);
if (S === 'kelebekler') {
  // ikinci el avucunu açar, benim boş elim avucun üstüne gelip durur: el ele tutuşuruz
  await bas('de-avuc');
  await bekle(500);
  const e = await ikinciEl();
  const [sx, sy] = await ekranda(e.x, e.y);
  await t.surukle(sx + 260, sy + 40, sx + 4, sy, 16, 40, false);
  for (let i = 0; i < 30; i++) {
    await bekle(60);
    if (D) await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(sx + 4 + (i % 2)), y: Math.round(sy), id: 1 }] });
    else await sayfa.mouse.move(Math.round(sx + 4 + (i % 2)), Math.round(sy));
  }
  sonuc.elele = await sayfa.evaluate(() => window.__yapboz.oyun.oda.durum.elele);
  // telefonda parmak masaya dokunmadan eli gezdiremez (dokunduğu yer parça olabilir): tutuşma doğrudan başlatılır
  if (D && !sonuc.elele) {
    await sayfa.evaluate((ben) => {
      const h = window.__yapboz.oyun.oda.host;
      const e2 = h.elSon('deneme-el');
      window.__yapboz.oyun.oda.oturum.elHareket(e2.x + 5, e2.y);
      setTimeout(() => h.olay({ tip: 'elele', o: [ben, 'deneme-el'].sort(), acan: 'deneme-el', x: 0, y: 0 }), 200);
    }, e.ben);
    await bekle(300);
  }
  await bekle(500);
  await resim('1-gelis');
  await bekle(1800);
  await resim('2-ucuyor');
  sonuc.surpriz = await sayfa.evaluate(() => window.__yapboz.oyun.oda.durum.surpriz);
  await bas('de-avuc');
  await bekle(700);
  await resim('3-dagilma');
  await bekle(2600);
  sonuc.sonra = await sayfa.evaluate(() => window.__yapboz.oyun.oda.durum.surpriz);
  sonuc.iyi = !!sonuc.surpriz && sonuc.surpriz.ad === 'kelebekler' && sonuc.sonra === null;
}

if (S === 'bitisBalon') {
  // yapboz biter; hızlı tekrar bu betikte atlanır, balonlar hemen başlatılır
  await sayfa.evaluate(() => {
    const o = window.__yapboz.oyun;
    const h = o.oda.host;
    const d = h.durum;
    o.tekrarIzlendi = d.yapbozNo;
    h.olay({ tip: 'yerlestir', gruplar: Object.keys(d.gruplar).map(Number) });
    if (d.asama !== 'bitti') h.olay({ tip: 'asama', asama: 'bitti' });
    o.tekrarIzlendi = d.yapbozNo;
  });
  await bekle(3000);
  await sayfa.evaluate(() => {
    const h = window.__yapboz.oyun.oda.host;
    h.bitisBalonBaslat(h.durum.yapbozNo, true);
  });
  await bekle(4200);
  await resim('1-yukseldi');
  // ilk balonun üstünden el geçer
  const g = await sayfa.evaluate(async () => {
    const { bitisBalonYeri } = await import('./js/cekirdek/surpriz-balon.js');
    const { balonGorunen } = await import('./js/cekirdek/balon.js');
    const h = window.__yapboz.oyun.oda.host;
    const bb = h.bitisBalon;
    const k = window.__yapboz.oyun.kam;
    let en = null;
    bb.balonlar.forEach((b, i) => {
      const p = bitisBalonYeri(b, h.saat() - bb.bas);
      if (!p || p.h < 0.8) return;
      const q = balonGorunen(p, h.durum.yapboz.s);
      const sx = q.x * k.k + k.ox;
      const sy = q.y * k.k + k.oy;
      if (sx > 60 && sx < window.innerWidth - 60 && sy > 120 && sy < window.innerHeight - 160 && !en) en = { i, sx, sy };
    });
    return en;
  });
  sonuc.hedef = g;
  if (g) {
    if (D) {
      await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(g.sx), y: Math.round(g.sy), id: 1 }] });
      await bekle(150);
      await t.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else await t.surukle(g.sx - 200, g.sy, g.sx + 40, g.sy, 12, 30, false);
  }
  await bekle(300);
  await resim('2-patladi');
  sonuc.pat = await sayfa.evaluate(() => [...window.__yapboz.oyun.oda.host.bitisBalon.pat]);
  sonuc.ses = await sayfa.evaluate(() => (window.__yapboz.oyun.oda.durum.surpriz || {}).ad);
  sonuc.iyi = !!g && sonuc.pat.includes(g.i);
}

if (S === 'yavrular') {
  await sayfa.evaluate(() => window.__yapboz.oyun.oda.host.ordekGetir(true));
  await bekle(1200);
  for (let i = 0; i < 5; i++) {
    await sayfa.evaluate(() => {
      const h = window.__yapboz.oyun.oda.host;
      h.ordekSik(h.durum.oyuncular && Object.keys(h.durum.oyuncular)[0]);
    });
    await bekle(450);
  }
  // ördeğe yakından bak
  await sayfa.evaluate(() => {
    const o = window.__yapboz.oyun;
    const dk = o.oda.durum.ordek;
    if (o.gorus && dk) {
      o.gorus.cx = dk.x;
      o.gorus.cy = dk.y;
      o.gorus.zoom = 2.2;
    }
  });
  await bekle(1600);
  await resim('1-cikti');
  await bekle(1800);
  await resim('2-yuruyor');
  sonuc.surpriz = await sayfa.evaluate(() => window.__yapboz.oyun.oda.durum.surpriz);
  await bekle(9000);
  sonuc.sonra = await sayfa.evaluate(() => window.__yapboz.oyun.oda.durum.surpriz);
  sonuc.iyi = !!sonuc.surpriz && sonuc.surpriz.ad === 'yavrular' && sonuc.sonra === null;
}

if (S === 'topOrdek') {
  await sayfa.evaluate(() => window.__yapboz.oyun.oda.host.topGetir(true));
  await bekle(1500);
  await sayfa.evaluate(() => {
    const o = window.__yapboz.oyun;
    const h = o.oda.host;
    if (o.gorus && h.durum.top) {
      o.gorus.cx = h.durum.top.x;
      o.gorus.cy = h.durum.top.y;
      o.gorus.zoom = 1.6;
    }
  });
  await bekle(600);
  await sayfa.evaluate(() => {
    const h = window.__yapboz.oyun.oda.host;
    h.topSureDoldu(h.durum.top.no);
  });
  await bekle(480);
  await resim('1-ucuyor');
  await bekle(1600);
  await resim('2-indi');
  sonuc.ordek = await sayfa.evaluate(() => window.__yapboz.oyun.oda.durum.ordek);
  sonuc.top = await sayfa.evaluate(() => window.__yapboz.oyun.oda.durum.top);
  sonuc.iyi = !!sonuc.ordek && sonuc.top === null;
}

if (S === 'kaplumbagaMuz') {
  await sayfa.evaluate(() => window.__yapboz.oyun.oda.host.sinekGetir(true, 'kaplumbaga'));
  await bekle(4000);
  await sayfa.evaluate(() => {
    const o = window.__yapboz.oyun;
    const h = o.oda.host;
    const sn = h.sinek;
    const s = h.durum.yapboz.s;
    const k = { x: Math.round(sn.x + 1.2 * s), y: Math.round(sn.y) };
    h.olay({ tip: 'muz', h: 'koy', no: 99, o: 'deneme-el', x: k.x, y: k.y, a: 1 });
    const ilk = h.sinekYeri.bind(h);
    h.sinekYeri = (sn2, a, b, c) => (sn2.tur === 'kaplumbaga' && !sn2.muzHedef ? { x: k.x + 1.5 * s, y: k.y } : ilk(sn2, a, b, c));
    window.__kaySay = () => window.__olay.filter((x) => x[0] === 'sinek').length;
    if (o.gorus) {
      o.gorus.cx = k.x + s;
      o.gorus.cy = k.y;
      o.gorus.zoom = 2;
    }
    const f = h.olay.bind(h);
    h.olay = (ol) => {
      if (ol.tip === 'sinek' && ol.h === 'kay') window.__kayAn = performance.now();
      return f(ol);
    };
  });
  for (let i = 0; i < 80; i++) {
    await bekle(250);
    if (await sayfa.evaluate(() => !!window.__kayAn)) break;
  }
  await bekle(700);
  await resim('1-kayiyor');
  sonuc.kaydi = await sayfa.evaluate(() => !!window.__kayAn);
  sonuc.muz = await sayfa.evaluate(() => Object.keys(window.__yapboz.oyun.oda.durum.muzlar || {}).length);
  sonuc.iyi = sonuc.kaydi && sonuc.muz === 0;
}

sonuc.olaylar = await sayfa.evaluate(() => window.__olay);
console.log(JSON.stringify({ ...sonuc, hatalar }));
await kapat();
if (!sonuc.iyi || hatalar.length) process.exit(1);
