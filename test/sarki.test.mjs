// Ortak şarkı: oda seçeneği, varsayılan kapalı. Biri YouTube bağlantısı yapıştırır; oynat, durdur ve sarma
// iki ekranda aynı olur. YouTube'un oynatıcısı buradan açılamadığı için yerine aynı yöntemleri ve olayları olan
// sahte bir oynatıcı kullanılır (sanal saatle ilerler). Sahte ağ, 150 ms ± 50 ms gecikme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kur } from './yardimci/kurulum.mjs';
import { SarkiEsitleyici, YT_DURUM, linktenKimlik, linktenBaslangic, hedefKonum } from '../js/arayuz/ortak-sarki.js';
import { kaliciKaydet, kalicidanAc, kaliciAnahtar } from '../js/ag/oyun-baglantisi.js';
import { gecenSure } from '../js/cekirdek/durum.js';

const ID = 'dQw4w9WgXcQ';

// YT.Player gibi: cue, oynat, durdur, sar; kendi düğmeleri (oyuncu basar) olay çıkarır
class SahteOynatici {
  constructor(sim, { engelli = false, sure = 240 } = {}) {
    this.sim = sim;
    this.engelli = engelli; // tarayıcı sesli oynatmayı engelliyor (telefon)
    this.sure = sure;
    this.durum = YT_DURUM.BASLAMADI;
    this.yer = 0;
    this.son = sim.saat();
    this.id = null;
    this.olay = () => {};
  }
  ilerle() {
    const t = this.sim.saat();
    if (this.durum === YT_DURUM.OYNUYOR) {
      this.yer += (t - this.son) / 1000;
      if (this.yer >= this.sure) {
        this.yer = this.sure;
        this.durum = YT_DURUM.BITTI;
        this.sim.zamanla(0, () => this.olay(YT_DURUM.BITTI));
      }
    }
    this.son = t;
  }
  durumYap(d) {
    this.ilerle();
    if (this.durum === d) return;
    this.durum = d;
    this.sim.zamanla(0, () => this.olay(d));
  }
  cueVideoById({ videoId, startSeconds }) {
    this.id = videoId;
    this.yer = startSeconds || 0;
    this.son = this.sim.saat();
    this.durumYap(YT_DURUM.HAZIR);
  }
  playVideo() {
    if (this.engelli) return;
    this.durumYap(YT_DURUM.OYNUYOR);
  }
  pauseVideo() {
    if (this.durum === YT_DURUM.OYNUYOR || this.durum === YT_DURUM.YUKLENIYOR) this.durumYap(YT_DURUM.DURDU);
  }
  seekTo(s) {
    this.ilerle();
    this.yer = s;
  }
  getCurrentTime() {
    this.ilerle();
    return this.yer;
  }
  getPlayerState() {
    this.ilerle();
    return this.durum;
  }
  // oyuncunun oynatıcıdaki kendi düğmeleri
  basOynat() {
    this.engelli = false;
    this.durumYap(YT_DURUM.OYNUYOR);
  }
  basDurdur() {
    this.durumYap(YT_DURUM.DURDU);
  }
  sar(s) {
    this.seekTo(s);
    if (this.durum === YT_DURUM.OYNUYOR) {
      this.durumYap(YT_DURUM.YUKLENIYOR);
      this.sim.zamanla(200, () => this.durumYap(YT_DURUM.OYNUYOR));
    }
  }
}

// bir oda için eşitleyici + oynatıcı; durum değişince panelin yaptığı gibi uygular
function bagla(o, oda, secenek) {
  const uyarilar = [];
  const es = new SarkiEsitleyici({
    gonder: (ist) => oda.oturum.istekGonder(ist),
    zaman: () => oda.oturum.zamanDamgasi(),
    yerel: () => o.sim.saat(),
    zamanla: (ms, f) => o.sim.zamanla(ms, f),
    uyari: (k) => uyarilar.push(k),
  });
  const p = new SahteOynatici(o.sim, secenek);
  p.olay = (d) => es.durumDegisti(d);
  es.oynaticiBagla(p);
  es.oynaticiHazir();
  let son = null;
  const izle = () => {
    const s = oda.durum.sarki || null;
    const k = s ? `${s.no}:${s.oynuyor}:${s.konum}:${s.an}` : '';
    if (k !== son) {
      son = k;
      es.uygula(s);
    }
    o.sim.zamanla(50, izle);
  };
  izle();
  const denetle = () => {
    es.denetle();
    o.sim.zamanla(2000, denetle);
  };
  o.sim.zamanla(2000, denetle);
  return { es, p, uyarilar };
}

const yakin = (a, b, pay = 0.5) => Math.abs(a - b) <= pay;

test('ortak şarkı: bağlantıdan video kimliği ve başlangıç', () => {
  assert.equal(linktenKimlik('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42'), ID);
  assert.equal(linktenKimlik('youtu.be/dQw4w9WgXcQ'), ID);
  assert.equal(linktenKimlik('https://m.youtube.com/shorts/dQw4w9WgXcQ'), ID);
  assert.equal(linktenKimlik('https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=RD'), ID);
  assert.equal(linktenKimlik('https://www.youtube.com/embed/dQw4w9WgXcQ'), ID);
  assert.equal(linktenKimlik('https://example.com/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(linktenKimlik('https://www.youtube.com/watch?v=kisa'), null);
  assert.equal(linktenKimlik('merhaba'), null);
  assert.equal(linktenBaslangic('https://youtu.be/dQw4w9WgXcQ?t=1m5s'), 65);
  assert.equal(linktenBaslangic('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42'), 42);
  assert.equal(hedefKonum({ konum: 10, oynuyor: true, an: 1000 }, 3000), 12);
  assert.equal(hedefKonum({ konum: 10, oynuyor: false, an: 1000 }, 3000), 10);
});

test('ortak şarkı: kapalıyken bağlantı açılmaz; açıkken iki ekranda aynı video', () => {
  const k = kur(501, 12);
  k.sim.ilerle(1500);
  k.misafir.oturum.istekGonder({ tur: 'sarkiAc', id: ID });
  k.sim.ilerle(800);
  assert.equal(k.host.host.durum.sarki, null);
  assert.equal('sarki' in k.host.host.durum.yapboz, false);
  const o = kur(502, 12, undefined, { sarki: true });
  o.sim.ilerle(1500);
  const H = bagla(o, o.host);
  const Mi = bagla(o, o.misafir);
  // geçersiz kimlik yok sayılır
  o.misafir.oturum.istekGonder({ tur: 'sarkiAc', id: 'x"><script>' });
  o.sim.ilerle(800);
  assert.equal(o.host.host.durum.sarki, null);
  o.misafir.oturum.istekGonder({ tur: 'sarkiAc', id: ID, konum: 30 });
  o.sim.ilerle(800);
  assert.equal(H.p.id, ID);
  assert.equal(Mi.p.id, ID);
  assert.equal(H.p.durum, YT_DURUM.HAZIR);
  assert.ok(yakin(H.p.getCurrentTime(), 30) && yakin(Mi.p.getCurrentTime(), 30));
});

test('ortak şarkı: oynat, durdur ve sarma iki ekranda aynı; kayma düzelir', () => {
  const o = kur(503, 12, undefined, { sarki: true });
  o.sim.ilerle(1500);
  const H = bagla(o, o.host);
  const Mi = bagla(o, o.misafir);
  o.host.oturum.istekGonder({ tur: 'sarkiAc', id: ID });
  o.sim.ilerle(800);
  // oda kuran oynatıcıda oynat'a basar
  H.p.basOynat();
  o.sim.ilerle(1500);
  assert.equal(o.host.host.durum.sarki.oynuyor, true);
  assert.equal(Mi.p.durum, YT_DURUM.OYNUYOR, 'arkadaşta çalmadı');
  assert.ok(yakin(H.p.getCurrentTime(), Mi.p.getCurrentTime()), `ayrı: ${H.p.getCurrentTime()} / ${Mi.p.getCurrentTime()}`);
  o.sim.ilerle(10000);
  assert.ok(yakin(H.p.getCurrentTime(), Mi.p.getCurrentTime()));
  // arkadaş durdurur
  Mi.p.basDurdur();
  o.sim.ilerle(1500);
  assert.equal(o.host.host.durum.sarki.oynuyor, false);
  assert.equal(H.p.durum, YT_DURUM.DURDU, 'oda kuranda durmadı');
  assert.ok(yakin(H.p.getCurrentTime(), Mi.p.getCurrentTime()));
  // dururken arkadaş 90. saniyeye sarar: denetim bunu bildirir, oda kuranda da 90
  Mi.p.sar(90);
  o.sim.ilerle(4500);
  assert.ok(yakin(o.host.host.durum.sarki.konum, 90), `konum ${o.host.host.durum.sarki.konum}`);
  assert.ok(yakin(H.p.getCurrentTime(), 90));
  // çalarken oda kuran 150'ye sarar
  H.p.basOynat();
  o.sim.ilerle(1500);
  H.p.sar(150);
  o.sim.ilerle(2000);
  assert.ok(yakin(Mi.p.getCurrentTime(), H.p.getCurrentTime(), 0.7), `sarma gitmedi: ${H.p.getCurrentTime()} / ${Mi.p.getCurrentTime()}`);
  assert.ok(Mi.p.getCurrentTime() > 145);
  // bir taraf geride kalırsa (yavaş yükleme) düzelir
  Mi.p.seekTo(Mi.p.getCurrentTime() - 4);
  o.sim.ilerle(4500);
  assert.ok(yakin(H.p.getCurrentTime(), Mi.p.getCurrentTime(), 0.7), 'kayma düzelmedi');
  // şarkı biter: ikisinde de durur
  o.sim.ilerle(120000);
  assert.equal(o.host.host.durum.sarki.oynuyor, false);
  // kaldır
  o.misafir.oturum.istekGonder({ tur: 'sarkiKapat' });
  o.sim.ilerle(800);
  assert.equal(o.host.host.durum.sarki, null);
  assert.equal(o.misafir.durum.sarki, null);
});

test('ortak şarkı: telefonda ses engellenirse "dokun" yazar; dokununca odanın yerinden çalar, kimseyi etkilemez', () => {
  const o = kur(504, 12, undefined, { sarki: true });
  o.sim.ilerle(1500);
  const H = bagla(o, o.host);
  const Mi = bagla(o, o.misafir, { engelli: true });
  o.host.oturum.istekGonder({ tur: 'sarkiAc', id: ID });
  o.sim.ilerle(800);
  H.p.basOynat();
  o.sim.ilerle(4000);
  assert.ok(Mi.uyarilar.includes('sarkiDokun'), 'dokun yazmadı');
  assert.equal(Mi.p.durum, YT_DURUM.HAZIR);
  const once = o.host.host.durum.sarki.an;
  o.sim.ilerle(3000);
  Mi.p.basOynat();
  o.sim.ilerle(1500);
  assert.ok(yakin(H.p.getCurrentTime(), Mi.p.getCurrentTime()), `yetişmedi: ${H.p.getCurrentTime()} / ${Mi.p.getCurrentTime()}`);
  assert.equal(o.host.host.durum.sarki.an, once, 'dokunuş odanın durumunu değiştirdi');
  assert.equal(Mi.uyarilar.at(-1), null, 'uyarı kalkmadı');
});

test('ortak şarkı: gömülmeye izin vermeyen ve bulunamayan video düz uyarı verir', () => {
  const es = new SarkiEsitleyici({ gonder: () => {}, zaman: () => 0, uyari: (k) => (es.son = k) });
  for (const [kod, k] of [
    [101, 'sarkiHataGomme'],
    [150, 'sarkiHataGomme'],
    [100, 'sarkiHataYok'],
    [2, 'sarkiHataBaglanti'],
    [5, 'sarkiHataTarayici'],
    [153, 'sarkiHataKimlik'],
    [999, 'sarkiHataTarayici'],
  ]) {
    es.hataVar(kod);
    assert.equal(es.son, k, `kod ${kod}`);
  }
});

test('ortak şarkı: yarım kalana dönünce şarkı kaldığı yerde durur', async () => {
  const o = kur(505, 12, undefined, { sarki: true });
  o.sim.ilerle(1500);
  const H = bagla(o, o.host);
  bagla(o, o.misafir);
  o.host.oturum.istekGonder({ tur: 'sarkiAc', id: ID });
  o.sim.ilerle(800);
  H.p.basOynat();
  o.sim.ilerle(5000);
  const d = o.host.host.durum;
  assert.equal(d.sarki.oynuyor, true);
  const m = new Map();
  const kd = { al: (k) => (m.has(k) ? m.get(k) : null), koy: (k, v) => m.set(k, v), sil: (k) => m.delete(k) };
  kaliciKaydet(kd, 'cyb-sarki', d, gecenSure(d.sure, o.sim.saat()));
  const k = kalicidanAc(JSON.parse(kd.al(kaliciAnahtar('cyb-sarki'))));
  assert.equal(k.sarki.id, ID);
  assert.equal(k.sarki.oynuyor, false);
});
