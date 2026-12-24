// 3. aşama, 2. paket: süre ve durdurma, zorla oturtma, yorulan el.
// Sahte ağ, sanal saat, 150 ms ± 50 ms gecikme. Kararlar host'ta; iki ekranda aynı durum.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur, ozetlerAyni, serbestGruplar, baglan } from './yardimci/kurulum.mjs';
import { AYARLAR } from '../js/ayarlar.js';
import { dondur, kopya, gecenSure } from '../js/cekirdek/durum.js';
import { HostOda } from '../js/ag/oda.js';

const Z = AYARLAR.zorla;
const Y = AYARLAR.yorgunluk;

function elBoyuAyarla(o) {
  const L = o.host.host.durum.yapboz.s * 0.8;
  for (const oda of [o.host, o.misafir]) {
    oda.elEk.b = L;
    oda.oturum.elBoyu = L;
  }
  return L;
}

function olayKaydi(o) {
  const liste = [];
  const ilk = o.host.host.olay.bind(o.host.host);
  o.host.host.olay = (ol) => {
    liste.push(ol);
    return ilk(ol);
  };
  return liste;
}

function parcaOrtasi(d, gid) {
  const yb = d.yapboz;
  const g = d.gruplar[gid];
  const pid = g.p[0];
  const [x, y] = dondur(g.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
  return { x: x + g.x, y: y + g.y };
}

function tutOrtadan(oda, gid) {
  const p = parcaOrtasi(oda.durum, gid);
  oda.oturum.elHareket(p.x, p.y);
  return oda.oturum.tut(gid, p.x, p.y);
}

// tek parçalı grubu, parçasının ortası (hx, hy)'ye gelecek şekilde götürüp bırak (yavaş, kaydırmadan)
function yereBirak(o, oda, gid, hx, hy) {
  assert.ok(tutOrtadan(oda, gid), 'tutamadı');
  o.sim.ilerle(500);
  const t = oda.oturum.tutma;
  const d = oda.durum;
  const yb = d.yapboz;
  const g = d.gruplar[gid];
  const pid = g.p[0];
  const [rx, ry] = dondur(g.a || 0, (pid % yb.sutun) * yb.pw + yb.pw / 2, Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2);
  // el = öteleme + tutma noktası; öteleme = hedef - parça ortası
  oda.oturum.elHareket(hx - rx + t.ox, hy - ry + t.oy);
  o.sim.ilerle(250);
  return oda.oturum.birak();
}

function hucreOrtasi(yb, h) {
  return { x: (h % yb.sutun) * yb.pw + yb.pw / 2, y: Math.floor(h / yb.sutun) * yb.ph + yb.ph / 2 };
}

function oturan(d) {
  return Object.values(d.gruplar).filter((g) => g.o).reduce((t, g) => t + g.p.length, 0);
}

test('süre: oyun başlayınca başlar, iki ekranda aynı; durdurunca durur, devam edince sürer, durmuş süre sayılmaz', () => {
  const o = kur(91, 60);
  o.sim.ilerle(1500);
  const hd = o.host.host.durum;
  assert.ok(hd.sure.basla !== null, 'süre başlamadı');
  o.sim.ilerle(5000);
  const h1 = o.host.oturum.sureMs();
  const m1 = o.misafir.oturum.sureMs();
  assert.ok(Math.abs(h1 - m1) < 120, `iki ekranda süre farklı: ${h1} / ${m1}`);
  // misafir parça tutarken host durdurur: parça olduğu yere bırakılır, kimse tutamaz
  const g = serbestGruplar(hd)[2];
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(600);
  assert.equal(hd.gruplar[g].t, 'M');
  o.host.oturum.istekGonder({ tur: 'durdur' });
  o.sim.ilerle(400);
  assert.ok(hd.sure.durdu && o.misafir.durum.sure.durdu, 'durmadı');
  assert.equal(hd.gruplar[g].t, null, 'tutulan parça bırakılmadı');
  assert.equal(o.misafir.oturum.tutma, null);
  const durmus = o.host.oturum.sureMs();
  // dururken: tutma reddedilir, döndürme olmaz, süre ilerlemez
  assert.equal(o.misafir.oturum.tut(g, 0, 0), false, 'dururken yerelde tuttu');
  const once = kopya(hd.gruplar[g]);
  o.misafir.oturum.istekGonder({ tur: 'tut', g, no: 999, ox: 0, oy: 0 });
  o.misafir.oturum.istekGonder({ tur: 'dondur', g });
  o.sim.ilerle(3000);
  assert.equal(hd.gruplar[g].t, null, 'dururken tutuldu');
  assert.equal(hd.gruplar[g].a, once.a, 'dururken döndü');
  assert.equal(o.host.oturum.sureMs(), durmus, 'dururken süre ilerledi');
  ozetlerAyni(o, 'dururken');
  // yanlışlıkla durdurmayı öbürü geri alır
  o.misafir.oturum.istekGonder({ tur: 'devam' });
  o.sim.ilerle(400);
  assert.ok(!hd.sure.durdu && !o.misafir.durum.sure.durdu);
  o.sim.ilerle(2000);
  const h2 = o.host.oturum.sureMs();
  assert.ok(h2 - durmus >= 2000 && h2 - durmus < 2700, `devamdan sonra süre yanlış: ${h2 - durmus}`);
  assert.ok(Math.abs(h2 - o.misafir.oturum.sureMs()) < 120);
  assert.ok(tutOrtadan(o.misafir, g), 'devamdan sonra tutamadı');
  o.sim.ilerle(600);
  assert.equal(hd.gruplar[g].t, 'M');
  ozetlerAyni(o);
});

test('süre: misafir kopup dönünce süre doğru; host sayfası yenilenince kaldığı yerden (kapalı kaldığı süre dahil) sürer', () => {
  const o = kur(92, 60);
  o.sim.ilerle(4000);
  o.kanal[0].kop();
  o.sim.ilerle(3000);
  o.kanal = baglan(o);
  o.sim.ilerle(2500);
  const h = o.host.oturum.sureMs();
  const m = o.misafir.oturum.sureMs();
  assert.ok(Math.abs(h - m) < 150, `kopup dönünce süre farklı: ${h} / ${m}`);
  ozetlerAyni(o);
  // host yenileme: kayıtlı durumla yeni host odası; arada 5 sn kapalı kalmış
  const kayit = kopya(o.host.host.durum);
  const gecmis = gecenSure(kayit.sure, o.sim.saat());
  kayit.sure.duvar -= 5000;
  const yeni = new HostOda({ oyuncuId: 'H', saat: () => 0, durum: kayit });
  const sonra = yeni.host.durum.sure;
  assert.ok(sonra.basla === 0 && Math.abs(sonra.birikmis - (kayit.sure.birikmis + 5000 + (Date.now() - (kayit.sure.duvar + 5000)))) < 50, JSON.stringify(sonra));
  assert.ok(gecenSure(sonra, 0) >= 5000, 'yenilemede süre geri gitti');
  void gecmis;
  // durmuşken yenilenirse süre aynı kalır
  const k2 = kopya(o.host.host.durum);
  k2.sure = { ...k2.sure, birikmis: 12345, basla: null, durdu: true };
  const y2 = new HostOda({ oyuncuId: 'H', saat: () => 0, durum: k2 });
  assert.equal(gecenSure(y2.host.durum.sure, 0), 12345);
});

test('süre: yapboz bitince durur, bitiş süresi iki ekranda aynı', () => {
  const o = kur(93, 12);
  o.sim.ilerle(1500);
  const d = o.host.host.durum;
  // son parça hariç hepsini host yerine koysun; son parçayı iki el birlikte
  const pen = o.host.host.pencere;
  o.host.host.pencere = () => 0;
  const gruplar = Object.keys(d.gruplar).map(Number);
  for (const k of gruplar.slice(0, -1)) {
    const gr = d.gruplar[k];
    if (!gr || gr.o) continue;
    o.host.oturum.elHareket(gr.x, gr.y);
    o.host.oturum.tut(k, gr.x, gr.y);
    o.host.oturum.elHareket(0, 0);
    o.host.oturum.birak();
  }
  o.host.host.pencere = pen;
  o.sim.ilerle(1000);
  const son = Object.keys(d.gruplar).map(Number).find((k) => !d.gruplar[k].o);
  assert.ok(son !== undefined);
  assert.ok(tutOrtadan(o.host, son));
  o.sim.ilerle(500);
  assert.ok(tutOrtadan(o.misafir, son));
  o.sim.ilerle(600);
  const g = d.gruplar[son];
  o.host.oturum.elHareket(g.ox, g.oy);
  o.misafir.oturum.elHareket(g.ox2, g.oy2);
  o.sim.ilerle(600);
  o.misafir.oturum.birak();
  o.sim.ilerle(800);
  assert.equal(d.asama, 'bitti');
  assert.ok(d.sure.bitti && d.sure.basla === null);
  const t = d.sure.birikmis;
  o.sim.ilerle(3000);
  assert.equal(o.host.oturum.sureMs(), t);
  assert.equal(o.misafir.oturum.sureMs(), t);
  ozetlerAyni(o);
});

test('zorla oturtma: uymayan hücreye üç kez bastırılan parça eğreti girer; oturmuş sayılmaz, birleşmez; süre sonunda fırlar', () => {
  const o = kur(94, 60);
  o.sim.ilerle(1500);
  elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const g = serbestGruplar(d).find((k) => d.gruplar[k].p.length === 1 && !d.gruplar[k].a);
  const pid = d.gruplar[g].p[0];
  // uymayan hücre: kendi hücresinin iki sağı (ya da solu)
  const h = (pid % yb.sutun) + 2 < yb.sutun ? pid + 2 : pid - 2;
  const c = hucreOrtasi(yb, h);
  const otOnce = oturan(d);
  yereBirak(o, o.misafir, g, c.x, c.y);
  o.sim.ilerle(600);
  assert.ok(!d.gruplar[g].zr);
  yereBirak(o, o.misafir, g, c.x + yb.s * 0.05, c.y);
  o.sim.ilerle(600);
  assert.ok(kayit.some((x) => x.tip === 'bastirma' && x.n === 2), 'ikinci bastırmada titreme yok');
  assert.ok(!d.gruplar[g].zr, 'ikinci bastırmada girdi');
  yereBirak(o, o.misafir, g, c.x, c.y - yb.s * 0.05);
  o.sim.ilerle(600);
  const zo = kayit.find((x) => x.tip === 'zorla');
  assert.ok(zo, `zorla olmadı: ${kayit.slice(-6).map((x) => x.tip)}`);
  assert.equal(zo.h, h);
  assert.ok(d.gruplar[g].zr && o.misafir.durum.gruplar[g].zr, 'iki ekranda eğreti değil');
  assert.equal(d.gruplar[g].o, false, 'oturmuş sayıldı');
  assert.equal(oturan(d), otOnce, 'sayaç arttı');
  // parça hücrenin ortasında
  const p = parcaOrtasi(d, g);
  assert.ok(Math.hypot(p.x - c.x, p.y - c.y) < 1e-3);
  ozetlerAyni(o, 'eğreti');
  // eğreti parçanın gerçek komşusu, ona göre doğru yerine (yanına) konsa da birleşmez
  const komsu = d.parcaGrup[(pid % yb.sutun) + 1 < yb.sutun ? pid + 1 : pid - 1];
  const kpid = d.gruplar[komsu].p[0];
  const gk = hucreOrtasi(yb, kpid);
  const egreti = d.gruplar[g];
  yereBirak(o, o.host, komsu, gk.x + egreti.x, gk.y + egreti.y);
  o.sim.ilerle(400);
  assert.ok(d.gruplar[g] && d.gruplar[komsu] && d.parcaGrup[pid] === g && d.parcaGrup[kpid] === komsu, 'eğreti parçayla birleşti');
  assert.ok(d.gruplar[g].zr, 'yanına konunca fırladı');
  // bir parça doğrudan eğreti parçanın üstüne bırakılınca o fırlar
  const ucuncu = serbestGruplar(d).find((k) => k !== g && k !== komsu && d.gruplar[k].p.length === 1);
  yereBirak(o, o.host, ucuncu, c.x, c.y);
  o.sim.ilerle(300);
  const f = kayit.find((x) => x.tip === 'firladi');
  assert.ok(f && f.neden === 'degdi', `değince fırlamadı: ${JSON.stringify(f)}`);
  assert.ok(!d.gruplar[g].zr);
  o.sim.ilerle(1000);
  ozetlerAyni(o, 'fırlama sonrası');
  const hm = o.host.host;
  assert.ok(hm.masadaMi(hm.grupKutusu(d.gruplar[g]), d.gruplar[g].x, d.gruplar[g].y), 'fırlayan parça masadan çıktı');
  assert.ok(!hm.oturmusUstunde(d.gruplar[g], d.gruplar[g].x, d.gruplar[g].y));
});

test('zorla oturtma: süre dolunca fırlar; değen el tutamaz, fırlatır; normal deneme-yanılmada olmaz', () => {
  const o = kur(95, 60);
  o.sim.ilerle(1500);
  const L = elBoyuAyarla(o);
  void L;
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const tekler = serbestGruplar(d).filter((k) => d.gruplar[k].p.length === 1 && !d.gruplar[k].a);
  const bastir = (oda, g, h, n) => {
    const c = hucreOrtasi(yb, h);
    for (let i = 0; i < n; i++) {
      yereBirak(o, oda, g, c.x, c.y);
      o.sim.ilerle(600);
    }
  };
  const yanlis = (g) => {
    const pid = d.gruplar[g].p[0];
    return (pid % yb.sutun) + 2 < yb.sutun ? pid + 2 : pid - 2;
  };
  // süre dolunca
  const g1 = tekler[0];
  bastir(o.misafir, g1, yanlis(g1), 3);
  assert.ok(d.gruplar[g1].zr, 'eğreti girmedi');
  o.sim.ilerle(Z.sure + 300);
  const f1 = kayit.find((x) => x.tip === 'firladi' && x.g === g1);
  assert.ok(f1 && f1.neden === 'sure', 'süre dolunca fırlamadı');
  assert.ok(!d.gruplar[g1].zr);
  const p1 = parcaOrtasi(d, g1);
  const c1 = hucreOrtasi(yb, yanlis(g1));
  assert.ok(Math.hypot(p1.x - c1.x, p1.y - c1.y) > yb.s, 'fırlayan parça yerinden ayrılmadı');
  // değen el: host basınca tutamaz, parça fırlar
  const g2 = tekler[1];
  bastir(o.misafir, g2, yanlis(g2), 3);
  assert.ok(d.gruplar[g2].zr);
  assert.equal(tutOrtadan(o.host, g2), false, 'eğreti parça yerelde tutuldu');
  o.sim.ilerle(300);
  const f2 = kayit.find((x) => x.tip === 'firladi' && x.g === g2);
  assert.ok(f2 && f2.neden === 'degdi');
  assert.equal(d.gruplar[g2].t, null);
  // deneme-yanılma: üç ayrı hücre, ya da aynı hücre ama aralar uzun: eğreti olmaz
  const g3 = tekler[2];
  const pid3 = d.gruplar[g3].p[0];
  const sira = [pid3 + 2, pid3 + yb.sutun, pid3 + 3].filter((h) => h < yb.adet && h !== pid3);
  for (const h of sira) {
    const c = hucreOrtasi(yb, h);
    yereBirak(o, o.misafir, g3, c.x, c.y);
    o.sim.ilerle(600);
  }
  const h4 = yanlis(g3);
  for (let i = 0; i < 3; i++) {
    const c = hucreOrtasi(yb, h4);
    yereBirak(o, o.misafir, g3, c.x, c.y);
    o.sim.ilerle(Z.aralik + 200);
  }
  assert.ok(!kayit.some((x) => x.tip === 'zorla' && x.g === g3), 'deneme-yanılmada eğreti girdi');
  // kendi hücresine doğru açıyla bırakmak oturtur (zorla değil)
  const c5 = hucreOrtasi(yb, d.gruplar[g3].p[0]);
  yereBirak(o, o.misafir, g3, c5.x, c5.y);
  o.sim.ilerle(400);
  assert.ok(d.gruplar[d.parcaGrup[pid3]].o, 'doğru yere oturmadı');
  ozetlerAyni(o);
});

test('zorla oturtma: durdurunca eğreti parça fırlar; dururken hiçbir parça oynamaz', () => {
  const o = kur(96, 60);
  o.sim.ilerle(1500);
  elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const yb = d.yapboz;
  const g = serbestGruplar(d).find((k) => d.gruplar[k].p.length === 1 && !d.gruplar[k].a);
  const pid = d.gruplar[g].p[0];
  const h = (pid % yb.sutun) + 2 < yb.sutun ? pid + 2 : pid - 2;
  const c = hucreOrtasi(yb, h);
  for (let i = 0; i < 3; i++) {
    yereBirak(o, o.misafir, g, c.x, c.y);
    o.sim.ilerle(600);
  }
  assert.ok(d.gruplar[g].zr);
  o.host.oturum.istekGonder({ tur: 'durdur' });
  o.sim.ilerle(300);
  assert.ok(!d.gruplar[g].zr, 'durunca eğreti kaldı');
  const yerler = JSON.stringify(Object.fromEntries(Object.entries(d.gruplar).map(([k, x]) => [k, [x.x, x.y, x.a]])));
  const n = kayit.length;
  o.sim.ilerle(Z.sure + 1000);
  assert.equal(JSON.stringify(Object.fromEntries(Object.entries(d.gruplar).map(([k, x]) => [k, [x.x, x.y, x.a]]))), yerler, 'dururken parça oynadı');
  assert.ok(!kayit.slice(n).some((x) => x.tip === 'firladi' || x.tip === 'birakildi' || x.tip === 'kaydir'));
  ozetlerAyni(o);
});

// misafirin tutacağı, n parçalık büyük grup (host olayıyla)
function buyukGrupKur(o, n) {
  const hm = o.host.host;
  const d = hm.durum;
  const yb = d.yapboz;
  const ids = [];
  for (let r = 0; r < yb.satir && ids.length < n; r++) for (let c = 0; c < Math.min(yb.sutun, 6); c++) if (ids.length < n) ids.push(r * yb.sutun + c);
  const m = yb.masa;
  hm.olay({ tip: 'birakildi', g: ids[0], hedef: ids[0], hx: m.x + yb.s * 0.6, hy: m.y + yb.s * 0.6, birlesen: ids.map((p) => d.parcaGrup[p]).sort((a, b) => a - b), oturdu: false });
  return d.parcaGrup[ids[0]];
}

test('yorulan el: ağır kısmı tek elle uzun taşıyan el önce yorulur, sonra kısmı olduğu yerde bırakır (dağılmadan)', () => {
  const o = kur(97, 100);
  o.sim.ilerle(1500);
  elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const g = buyukGrupKur(o, Y.enAzParca + 2);
  o.sim.ilerle(800);
  const n = d.gruplar[g].p.length;
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(Y.uyari - 1000);
  assert.ok(!kayit.some((x) => x.tip === 'yoruldu'), 'erken yoruldu');
  o.sim.ilerle(1500);
  const y = kayit.find((x) => x.tip === 'yoruldu');
  assert.ok(y && y.o === 'M' && y.g === g, 'yorulmadı');
  assert.equal(d.gruplar[g].t, 'M', 'uyarıda düşürdü');
  // biraz taşırken
  o.misafir.oturum.elHareket(o.misafir.oturum.el.x + 30, o.misafir.oturum.el.y);
  o.sim.ilerle(Y.dusurme - Y.uyari + 500);
  const du = kayit.find((x) => x.tip === 'dusurdu');
  assert.ok(du && du.g === g, 'düşürmedi');
  assert.equal(d.gruplar[g].t, null);
  assert.equal(d.gruplar[g].p.length, n, 'kısım dağıldı');
  assert.equal(o.misafir.oturum.tutma, null);
  o.sim.ilerle(600);
  ozetlerAyni(o, 'düşürdükten sonra');
  // yeniden tutunca sayaç baştan başlar
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(Y.uyari - 1500);
  assert.equal(kayit.filter((x) => x.tip === 'yoruldu').length, 1, 'yeniden tutunca hemen yoruldu');
});

test('yorulan el: ikinci el tutunca hemen geçer; küçük kısımda ve tek kişiyken olmaz', () => {
  const o = kur(98, 100);
  o.sim.ilerle(1500);
  elBoyuAyarla(o);
  const kayit = olayKaydi(o);
  const d = o.host.host.durum;
  const g = buyukGrupKur(o, Y.enAzParca + 2);
  o.sim.ilerle(800);
  assert.ok(tutOrtadan(o.misafir, g));
  o.sim.ilerle(Y.uyari + 800);
  assert.ok(kayit.some((x) => x.tip === 'yoruldu'));
  assert.ok(tutOrtadan(o.host, g), 'ikinci el tutunamadı');
  o.sim.ilerle(Y.dusurme + 2000);
  assert.ok(!kayit.some((x) => x.tip === 'dusurdu'), 'iki elle tutarken düştü');
  assert.equal(d.gruplar[g].t2, 'H');
  // küçük kısım: hiç yorulmaz
  o.host.oturum.birak();
  o.misafir.oturum.birak();
  o.sim.ilerle(800);
  const tek = serbestGruplar(d).find((k) => d.gruplar[k].p.length === 1);
  const sayi = kayit.filter((x) => x.tip === 'yoruldu').length;
  assert.ok(tutOrtadan(o.misafir, tek));
  o.sim.ilerle(Y.dusurme + 1000);
  assert.equal(kayit.filter((x) => x.tip === 'yoruldu').length, sayi, 'küçük parçada yoruldu');
  o.misafir.oturum.birak();
  o.sim.ilerle(500);
  ozetlerAyni(o);
  // tek kişi: misafir kopar, host ağır kısmı uzun tutar, yorulmaz
  o.kanal[0].kop();
  o.sim.ilerle(1500);
  assert.ok(tutOrtadan(o.host, g));
  o.sim.ilerle(Y.dusurme + 2000);
  assert.equal(kayit.filter((x) => x.tip === 'yoruldu').length, sayi, 'tek başınayken yoruldu');
  assert.equal(d.gruplar[g].t, 'H');
});
