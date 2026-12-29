// Uygulamanın akışı: giriş, oda kurma / odaya girme, lobi, oyun, bağlantı paneli.

import { ses } from '../ses/ses.js';
import { AYAR_TANIMI, ayarDuzelt, kayitliAyar } from '../cizim/canli-el/hareket.js';
import { AYARLAR } from '../ayarlar.js';
import { M } from './metin.js';
import { oyunBaglantisiKur, SON_ODA, kaliciAnahtar } from '../ag/oyun-baglantisi.js';
import { GorselGonderici, GorselAlici, base64tenBaytlar, baytlardanBase64 } from '../ag/gorsel-aktarim.js';
import { oturumDeposu, kaliciDepo, gorselDeposu, rastgeleKimlik } from './depo.js';
import { Lobi, fotoHazirla } from './lobi.js';
import { FotoAlici, FotoGonderici } from '../ag/foto-havuzu.js';
import { OyunEkrani } from './oyun-ekrani.js';
import { blobdanGorsel, tuvalOlustur } from './tarayici.js';
import { denemeKur, denemeResmi } from './deneme.js';
import { parcaDuzeni } from '../cekirdek/kesim.js';
import { VideoKaynak } from '../cizim/video-kaynak.js';


const $ = (id) => document.getElementById(id);

function ekranGoster(ad) {
  for (const e of document.querySelectorAll('.ekran')) e.hidden = e.id !== `ekran-${ad}`;
}

function odaKimligiOku() {
  const m = /(?:^|[#&])oda=([a-z0-9-]{4,40})/.exec(location.hash);
  return m ? m[1] : null;
}

function oyuncuKimligi() {
  let k = oturumDeposu.al('cy:oyuncu');
  if (!k) {
    k = 'o' + rastgeleKimlik(10);
    oturumDeposu.koy('cy:oyuncu', k);
  }
  return k;
}

function durumYaz(el, sinif, metin) {
  el.classList.remove('iyi', 'kotu');
  if (sinif) el.classList.add(sinif);
  el.querySelector('.yazi').textContent = metin;
}

// görseli tuvale çiz (piksel boyutu belli, tekrar tekrar çizilebilir)
const HAVUZ = 'cy:havuz'; // rastgele fotoğraf: son odanın lobi seçimi ve çıkmış fotoğrafları

// depodaki ya da gelen görsel: video ise oynatılır ({ tuval: videonun karesi, vk }), değilse resim
async function kayittanAc(kayit) {
  if (kayit.mime && kayit.mime.startsWith('video/')) {
    const vk = await VideoKaynak.ac(new Blob([kayit.baytlar], { type: kayit.mime }), tuvalOlustur);
    return { tuval: vk.kare, vk };
  }
  return { tuval: await kayittanTuval(kayit), vk: null };
}

async function kayittanTuval(kayit) {
  const blob = new Blob([kayit.baytlar], { type: kayit.mime });
  const g = await blobdanGorsel(blob);
  const c = tuvalOlustur(g.width, g.height);
  c.getContext('2d').drawImage(g, 0, 0);
  if (g.close) g.close();
  return c;
}

// Sekme kopyası: tarayıcının "sekmeyi çoğalt" komutu sekme deposunu (sessionStorage) da kopyalar.
// Kopya sekme kendini aynı oyuncu (ve oda kuransa host) sanırdı. Açılışta aynı tarayıcıdaki
// açık sekmelere sorulur; aynı oyuncu kimliğiyle açık bir sekme cevap verirse bu sekme kopyadır:
// yeni oyuncu kimliği alır ve misafir olarak girer.
const SEKME_KANALI = 'cy-sekmeler';
const SEKME_BEKLEME = 250; // ms
let sekmeKanali = null;

function sekmeKanaliAc() {
  if (sekmeKanali || typeof BroadcastChannel === 'undefined') return sekmeKanali;
  try {
    sekmeKanali = new BroadcastChannel(SEKME_KANALI);
  } catch (e) {
    sekmeKanali = null;
  }
  return sekmeKanali;
}

// Diğer sekmelerin sorusuna bu sekmenin oyuncu kimliğiyle cevap ver
function sekmeCevapla() {
  const k = sekmeKanaliAc();
  if (!k) return;
  k.addEventListener('message', (e) => {
    const m = e.data || {};
    const ben = oturumDeposu.al('cy:oyuncu');
    if (m.t === 'kimVar' && ben && m.oyuncu === ben && m.sekme !== sekmeNo) k.postMessage({ t: 'benVarim', oyuncu: ben, sekme: sekmeNo, icin: m.sekme });
  });
}

const sekmeNo = rastgeleKimlik(8);

// true: aynı oyuncu kimliğiyle açık başka bir sekme var (bu sekme kopya)
export function sekmeKopyasiMi(bekleme = SEKME_BEKLEME) {
  const k = sekmeKanaliAc();
  const ben = oturumDeposu.al('cy:oyuncu');
  if (!k || !ben) return Promise.resolve(false);
  return new Promise((coz) => {
    const dinle = (e) => {
      const m = e.data || {};
      if (m.t === 'benVarim' && m.icin === sekmeNo && m.oyuncu === ben) {
        k.removeEventListener('message', dinle);
        clearTimeout(zaman);
        coz(true);
      }
    };
    const zaman = setTimeout(() => {
      k.removeEventListener('message', dinle);
      coz(false);
    }, bekleme);
    k.addEventListener('message', dinle);
    k.postMessage({ t: 'kimVar', oyuncu: ben, sekme: sekmeNo });
  });
}

export async function uygulamaBaslat({ Peer }) {
  if (await sekmeKopyasiMi()) {
    // kopya sekme: kendi kimliğini al, oda kuranlığı (host) bırak
    oturumDeposu.sil('cy:oyuncu');
    oturumDeposu.sil('cy:hostOda');
  }
  sekmeCevapla();
  uygulamaKur({ Peer });
}

function denemeMi() {
  return /(?:^|[#&])deneme(?:$|[&=])/.test(location.hash);
}

function uygulamaKur({ Peer }) {
  // tek kişilik deneme: ağ gerekmez
  if (denemeMi()) {
    window.__yapboz = new Oda({ Peer, odaId: null, rol: 'deneme' });
    return;
  }
  if ($('deneme-ac')) {
    $('deneme-ac').onclick = () => {
      history.replaceState(null, '', '#deneme');
      window.__yapboz = new Oda({ Peer, odaId: null, rol: 'deneme' });
    };
  }
  if (!Peer || typeof RTCPeerConnection === 'undefined') {
    ekranGoster('bekleme');
    $('bekleme-yazi').textContent = M.hataTarayici;
    return;
  }
  const odaId = odaKimligiOku();
  if (!odaId) {
    ekranGoster('giris');
    yarimKalaniGoster(Peer);
    $('oda-kur').onclick = () => {
      const yeni = AYARLAR.ag.odaOnEki + rastgeleKimlik(8);
      oturumDeposu.koy('cy:hostOda', yeni);
      history.replaceState(null, '', `#oda=${yeni}`);
      window.__yapboz = new Oda({ Peer, odaId: yeni, rol: 'host' });
    };
    return;
  }
  const rol = oturumDeposu.al('cy:hostOda') === odaId ? 'host' : 'misafir';
  // hata ayıklama için: konsoldan window.__yapboz
  window.__yapboz = new Oda({ Peer, odaId, rol });
}

// Giriş ekranı: bu tarayıcıda yarım kalan bir yapboz varsa ona dönme düğmesi. Aynı oda açılır,
// arkadaş eski linki açınca bağlanır.
function yarimKalaniGoster(Peer) {
  const kutu = $('yarim-kalan');
  if (!kutu) return;
  let son = null;
  try {
    son = JSON.parse(kaliciDepo.al(SON_ODA) || 'null');
  } catch (e) {
    son = null;
  }
  const eski = son && Date.now() - son.zaman > AYARLAR.ag.yarimKalanGun * 864e5;
  if (!son || !son.odaId || eski || !kaliciDepo.al(kaliciAnahtar(son.odaId))) {
    kutu.hidden = true;
    return;
  }
  kutu.hidden = false;
  $('yarim-kalan-yazi').textContent = M.yarimKalan(son.yerinde, son.toplam);
  $('yarim-kalan-ac').onclick = () => {
    oturumDeposu.koy('cy:hostOda', son.odaId);
    oturumDeposu.koy('cy:geriAc', son.odaId);
    history.replaceState(null, '', `#oda=${son.odaId}`);
    window.__yapboz = new Oda({ Peer, odaId: son.odaId, rol: 'host' });
  };
}

class Oda {
  constructor({ Peer, odaId, rol }) {
    this.odaId = odaId;
    this.rol = rol;
    this.oyuncuId = oyuncuKimligi();
    this.agSon = { tur: 'baglaniyor' };
    this.lobiAcik = false;
    this.aktarimOrani = null;
    this.uyari = null;
    if (rol === 'deneme') {
      this.denemeAc();
      return;
    }
    this.baglanti = oyunBaglantisiKur({
      rol,
      odaId,
      oyuncuId: this.oyuncuId,
      Peer,
      depo: oturumDeposu,
      kalici: kaliciDepo,
      geriAc: rol === 'host' && oturumDeposu.al('cy:geriAc') === odaId,
      saat: () => performance.now(),
      olayDinle: (o) => this.olay(o),
      agDurumu: (d) => this.agDurumu(d),
    });
    this.oda = this.baglanti.oda;
    this.oyun = new OyunEkrani({ oda: this.oda, oyuncuId: this.oyuncuId, rol });
    this.panelKur();
    this.dugmeleriKur();
    if (rol === 'host') this.hostKur();
    else this.misafirKur();
    setInterval(() => this.durumGuncelle(), 500);
  }

  // ---------- tek kişilik deneme ----------
  // Deneme modunda ses seçimi: bir türün birden çok kaydı varsa dinleyip biri seçilir (oyunda o çalar)
  sesSecimKur() {
    const yer = $('de-sesler');
    yer.textContent = '';
    const adlar = { carpma: 'Çarpma', kayma: 'Fırlatma', vak: 'Ördek', balonVur: 'Balon vuruş', balonPat: 'Balon patlama', topAtis: 'Top', oturma: 'Oturma', alkis: 'Beşlik', dokunma: 'Durdurma' };
    let var_ = false;
    for (const [tur, liste] of Object.entries(ses.liste)) {
      if (!liste.length) continue;
      // beşlik kapalı: sesi seçilecek bir şey yok
      if (tur === 'alkis' && !AYARLAR.eller.beslikAcik) continue;
      var_ = true;
      const etiket = document.createElement('label');
      etiket.textContent = (adlar[tur] || tur) + ' ';
      const secim = document.createElement('select');
      secim.id = 'de-ses-' + tur;
      liste.forEach((k, i) => {
        const se = document.createElement('option');
        se.value = String(i);
        se.textContent = k.ad || String(i + 1);
        secim.append(se);
      });
      secim.value = String(ses.secim[tur] ?? 0);
      secim.onchange = () => ses.sec(tur, Number(secim.value));
      const dinle = document.createElement('button');
      dinle.textContent = 'Dinle';
      dinle.title = 'Seçili sesi çalar';
      dinle.onclick = () => {
        ses.baglamAc();
        setTimeout(() => ses.cal(tur, 0.8, 0, tur === 'kayma' ? 700 : null, Number(secim.value)), 60);
      };
      const kutu = document.createElement('span');
      kutu.className = 'ses-secim';
      etiket.append(secim);
      kutu.append(etiket, dinle);
      yer.append(kutu);
    }
    yer.hidden = !var_;
  }

  // Canlı elin ayar çubukları (yalnız deneme modunda; el her modda canlı). Değerler bu tarayıcıda kalır.
  canliElKur() {
    const panel = $('el-ayar-paneli');
    let ayar = kayitliAyar();
    const liste = $('ea-cubuklar');
    liste.textContent = '';
    const yazilar = {};
    for (const t of AYAR_TANIMI) {
      const sat = document.createElement('label');
      sat.className = 'ea-satir';
      sat.title = t.aciklama;
      const ad = document.createElement('span');
      ad.textContent = t.etiket;
      const deger = document.createElement('b');
      const cubuk = document.createElement('input');
      cubuk.type = 'range';
      cubuk.id = 'ea-' + t.ad;
      cubuk.min = t.min;
      cubuk.max = t.max;
      cubuk.step = t.adim;
      cubuk.value = ayar[t.ad];
      deger.textContent = String(ayar[t.ad]);
      const ac = document.createElement('small');
      ac.textContent = t.aciklama;
      cubuk.oninput = () => {
        ayar = ayarDuzelt({ ...ayar, [t.ad]: Number(cubuk.value) });
        deger.textContent = String(ayar[t.ad]);
        this.oyun.canliAyarla(ayar);
      };
      yazilar[t.ad] = { cubuk, deger };
      sat.append(ad, deger, cubuk, ac);
      liste.append(sat);
    }
    const durum = $('ea-durum');
    // ayar paneli deneme panelinin üstünde biter (ikisi üst üste gelmesin)
    const boyAyarla = () => {
      if (panel.hidden) return;
      const dp = document.querySelector('.deneme-paneli');
      const alt = dp && !dp.hidden ? dp.getBoundingClientRect().top : window.innerHeight;
      if (alt > 0) panel.style.maxHeight = `${Math.max(120, alt - panel.getBoundingClientRect().top - 10)}px`;
    };
    $('de-ayar').onclick = () => {
      panel.hidden = !panel.hidden;
      boyAyarla();
    };
    if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('resize', boyAyarla);
    panel.addEventListener('pointerenter', () => this.oyun.eliDurduguYereGeriAl());
    $('ea-sifirla').onclick = () => {
      ayar = ayarDuzelt({});
      for (const t of AYAR_TANIMI) {
        yazilar[t.ad].cubuk.value = ayar[t.ad];
        yazilar[t.ad].deger.textContent = String(ayar[t.ad]);
      }
      this.oyun.canliAyarla(ayar);
      durum.textContent = 'Ayarlar ilk hâline döndü.';
    };
    $('ea-kopyala').onclick = async () => {
      const metin = 'Canlı el ayarları: ' + JSON.stringify(ayar);
      const kutu = $('ea-metin');
      kutu.value = metin;
      try {
        await navigator.clipboard.writeText(metin);
        durum.textContent = 'Kopyalandı. Sohbete yapıştırabilirsin.';
      } catch {
        kutu.hidden = false;
        kutu.select();
        durum.textContent = 'Kopyalanamadı. Kutudaki metni seçip kopyala.';
      }
    };
    durum.textContent = 'Canlı el yükleniyor…';
    this.oyun.canliSoz.then(() => {
      if (this.oyun.canliDurum === 'yok') durum.textContent = 'Canlı el açılamadı (bu tarayıcıda WebGL yok). Eller basit çiziliyor.';
      else if (durum.textContent === 'Canlı el yükleniyor…') durum.textContent = '';
    });
  }

  denemeAc() {
    this.rol = 'host';
    this.denemeMi = true;
    this.baglanti = null;
    this.deneme = denemeKur({ oyuncuId: this.oyuncuId, olayDinle: (o) => this.olay(o) });
    this.oda = this.deneme.oda;
    this.oyun = new OyunEkrani({ oda: this.oda, oyuncuId: this.oyuncuId, rol: 'host' });
    this.dugmeleriKur();
    for (const id of ['d-baglanti', 'd-yeni']) if ($(id)) $(id).hidden = true;
    $('deneme-paneli').hidden = false;
    const el = this.deneme.el;
    $('de-gel').onclick = () => el.yanimaGel();
    $('de-tut').onclick = () => el.parcaTut();
    $('de-birak').onclick = () => el.birak();
    $('de-vur').onclick = () => el.elimeVur();
    $('de-at').onclick = () => el.banaAt();
    const kelebek = () => this.oda.host && this.oda.host.sinekGetir(true, 'kelebek');
    const karinca = () => this.oda.host && this.oda.host.sinekGetir(true, 'karinca');
    $('de-kelebek').onclick = kelebek;
    $('de-karinca').onclick = karinca;
    $('de-ordek').onclick = () => this.oda.host && this.oda.host.ordekGetir(true);
    $('de-top').onclick = () => {
      if (!this.oda.host) return;
      this.oda.host.topGetir(true);
    };
    $('de-muz').onclick = () => {
      // ikinci el (deneme) senin elinin yanına bir muz kabuğu koyar
      const h = this.oda.host;
      const ot = this.oda.oturum;
      const ikinci = this.deneme && this.deneme.el && this.deneme.el.m && this.deneme.el.m.oturum.oyuncuId;
      if (!h || !ikinci || !h.durum.yapboz) return;
      h.muzKoy(ikinci, ot.el.x + 1.8 * h.durum.yapboz.s, ot.el.y);
      this.oyun.ipucu(M.denemeMuz, 3200);
    };
    $('de-yapis').onclick = () => {
      // ikinci el (deneme) senin elinin yanındaki gevşek bir parçaya yapıştırıcı sürer
      const h = this.oda.host;
      const ot = this.oda.oturum;
      const ikinci = this.deneme && this.deneme.el && this.deneme.el.m && this.deneme.el.m.oturum.oyuncuId;
      if (!h || !ikinci) return;
      const d = h.durum;
      let en = null;
      for (const [k, g] of Object.entries(d.gruplar)) {
        if (g.o || g.t !== null || g.s || g.k || g.yz) continue;
        const c = h.parcaOrtalari(g, g.x, g.y)[0];
        const l = Math.hypot(c.x - ot.el.x, c.y - ot.el.y);
        if (!en || l < en.l) en = { k: Number(k), l };
      }
      if (en) {
        h.yapisSur(ikinci, en.k);
        this.oyun.ipucu(M.denemeYapis, 3000);
      }
    };
    $('de-balon').onclick = () => this.oda.host && this.oda.host.balonGetir(true);
    $('de-kaplumbaga').onclick = () => this.oda.host && this.oda.host.sinekGetir(true, 'kaplumbaga');
    $('de-ugur').onclick = () => this.oda.host && this.oda.host.sinekGetir(true, 'ugur');
    const sonaGetir = () => {
      const h = this.oda.host;
      if (!h) return;
      const kalan = h.sonaGetir(this.oyuncuId);
      this.oyun.ipucu(kalan === null ? M.sonaGetirilemedi : M.sonaGetirildi, 3600);
    };
    $('de-son').onclick = sonaGetir;
    // el ele (avuç açma) şimdilik yalnız deneme modunda
    AYARLAR.elele.avuc = true;
    const avuc = () => {
      const a = el.avucAc();
      $('de-avuc').textContent = a ? M.denemeAvucKapat : M.denemeAvucAc;
    };
    const elimi = () => {
      el.elimiTut();
      $('de-avuc').textContent = M.denemeAvucAc;
    };
    $('de-avuc').onclick = avuc;
    // bak ne buldum şimdilik yalnız deneme modunda
    AYARLAR.bak.acik = true;
    $('de-kaldir').onclick = () => {
      const k = el.kaldirAc();
      $('de-kaldir').textContent = k ? M.denemeIndir : M.denemeKaldir;
    };
    setInterval(() => {
      if (!el.kaldir && $('de-kaldir').textContent !== M.denemeKaldir) $('de-kaldir').textContent = M.denemeKaldir;
    }, 500);
    $('de-elimi').onclick = elimi;
    $('de-yeni').onclick = () => this.denemeYeni();
    $('de-paylasim').onchange = () => this.denemeYeni();
    $('de-rastgele').onchange = () => this.denemeYeni();
    $('de-karanlik').onchange = () => this.denemeYeni();
    $('de-sahte').onchange = () => this.denemeYeni();
    $('de-sarki').onchange = () => this.denemeYeni();
    // hareketli yapboz: örnek video ya da kendi videon
    $('de-video').onchange = () => {
      const v = $('de-video').value;
      if (v === 'kendi') return $('de-video-dosya').click();
      this.denemeVideoAc(v === 'ornek' ? 'ornek' : null);
    };
    $('de-video-dosya').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (f) this.denemeVideoAc(f);
      else $('de-video').value = this.denemeVideo ? $('de-video').value : '';
    };
    // düğmelere giderken fare masadan çıkar; el, fare yola çıkmadan önce durduğu yerde kalsın
    $('deneme-paneli').addEventListener('pointerenter', () => this.oyun.eliDurduguYereGeriAl());
    // aynı işler klavyeden (parça tutarken de): 1 yanıma gel, 2 parça tut, 3 bırak, 4 elime vur, 5 bana at, 6 kelebek çağır, 7 karınca çağır, 8 son parçaya getir
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const t = e.target;
      if (t && (t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type !== 'range'))) return;
      const is = { 1: () => el.yanimaGel(), 2: () => el.parcaTut(), 3: () => el.birak(), 4: () => el.elimeVur(), 5: () => el.banaAt(), 6: kelebek, 7: karinca, 8: sonaGetir, 9: avuc, 0: elimi }[e.key];
      if (is) is();
    });
    this.canliElKur();
    this.sesSecimKur();
    // ikinci elin boyu benimkiyle aynı olsun (benimki çizimde her karede hesaplanır)
    setInterval(() => el.boyAyarla(this.oda.elEk.b), 500);
    this.denemeTohum = 1;
    this.denemeYeni();
    this.durumGuncelle();
    setInterval(() => this.durumGuncelle(), 500);
  }

  // deneme modunda resim yerine video (null: fotoğrafa dön)
  async denemeVideoAc(kaynak) {
    let vk = null;
    if (kaynak) {
      this.oyun.ipucu(M.videoAciliyor, 4000);
      try {
        if (kaynak === 'ornek') {
          const probe = document.createElement('video');
          const adres = AYARLAR.video.ornek.find((a) => probe.canPlayType(a.endsWith('.webm') ? 'video/webm' : 'video/mp4')) || AYARLAR.video.ornek[0];
          vk = await VideoKaynak.ac(adres, tuvalOlustur);
        } else vk = await VideoKaynak.ac(kaynak, tuvalOlustur);
      } catch (e) {
        this.oyun.ipucu(M.videoAcilmadi, 4000);
        $('de-video').value = this.denemeVideo ? $('de-video').value : '';
        return;
      }
    }
    if (this.denemeVideo && this.denemeVideo !== vk) this.denemeVideo.kapat();
    this.denemeVideo = vk;
    this.denemeYeni();
  }

  denemeYeni() {
    const adet = Number($('de-adet').value) || 60;
    const tohum = (this.denemeTohum = (this.denemeTohum * 7919 + 13) % 100000);
    const tuval = this.denemeVideo ? this.denemeVideo.kare : denemeResmi(tuvalOlustur, tohum);
    const dz = parcaDuzeni(tuval.width, tuval.height, adet);
    if (this.deneme.el.m.oturum.tutma) this.deneme.el.birak();
    this.oyun.videoAyarla(this.denemeVideo || null);
    this.oyun.gorselAyarla(`deneme-${tohum}`, tuval);
    this.oda.host.yeniYapboz({ tohum, sutun: dz.sutun, satir: dz.satir, gen: tuval.width, yuk: tuval.height, gorselHash: null, adet: dz.adet, donuk: true, paylasim: $('de-paylasim').value === '1', gizli: $('de-rastgele').value === '1', karanlik: $('de-karanlik').value === '1', sahte: $('de-sahte').value === '1', sarki: $('de-sarki').value === '1' });
    // ikinci el, durum ona ulaşınca masanın sağ altında başlar
    setTimeout(() => this.deneme.el.baslangic(), 200);
    this.lobiAcik = false;
    this.ekranSec();
  }

  // ---------- host ----------
  async hostKur() {
    const link = `${location.origin}${location.pathname}#oda=${this.odaId}`;
    this.gonderici = new GorselGonderici(this.oda, {
      bildir: (b) => {
        this.aktarimOrani = b.oran;
        this.ekranSec();
      },
    });
    this.lobi = new Lobi({
      odaLinki: link,
      sakaSeviye: this.oda.durum.sakaSeviye,
      onBasla: (s) => this.basla(s),
      onBaglantiTesti: () => this.panelAc(),
      onGeri: () => {
        this.lobiAcik = false;
        this.ekranSec();
      },
      onHavuz: () => this.havuzGuncelle(),
    });
    // rastgele fotoğraf: arkadaşın fotoğrafları buraya gelir; çıkmış olanlar (bu sekmede) bir daha seçilmez
    this.kullanilan = new Set();
    // tarayıcı kapanıp yarım kalana dönülünce: lobideki seçim ve çıkmış fotoğraflar kalır (fotoğrafların
    // kendisi kalmaz: oda kuran kendininkileri yeniden ekler, arkadaşınkiler kendiliğinden yeniden gelir)
    try {
      const h = JSON.parse(kaliciDepo.al(HAVUZ) || 'null');
      if (h && h.odaId === this.odaId) {
        this.lobi.rastgele = !!h.rastgele;
        this.kullanilan = new Set(h.kullanilan || []);
      }
    } catch (e) {
      /* bozuk kayıt: boş başla */
    }
    this.fotoAlici = new FotoAlici(this.oda, { degisti: () => this.havuzGuncelle() });
    this.havuzGuncelle();
    const yb = this.oda.durum.yapboz;
    if (this.baglanti.geriYuklendi && yb && yb.gorselHash) {
      // sayfa yenilendi: görseli bu tarayıcının deposundan al
      const k = await gorselDeposu.al(yb.gorselHash);
      let acilan = null;
      if (k) {
        try {
          acilan = await kayittanAc(k);
        } catch (e) {
          acilan = null;
        }
      }
      if (acilan) {
        const { tuval, vk } = acilan;
        this.gonderici.ayarla({ hash: k.hash, mime: k.mime, b64: baytlardanBase64(new Uint8Array(k.baytlar)) });
        this.oyun.videoAyarla(vk);
        this.oyun.gorselAyarla(k.hash, tuval);
        // host'un "görsel bende hazır" kaydı bellekteydi, yenilenince/geri açılınca silindi: yeniden bildir,
        // yoksa host kendi masasında parça tutamaz
        this.oda.oturum.istekGonder({ tur: 'gorselHazir', hash: k.hash });
        // rastgele fotoğrafta seçilen resim lobiye konmaz (önizlemesinden belli olurdu)
        if (!yb.gizli) {
          this.lobi.gorselKoy({ ...k, baytlar: new Uint8Array(k.baytlar), tuval, b64: null, ...(vk ? { video: true, vk, oyunda: true } : {}) });
          this.lobi.gorsel.b64 = baytlardanBase64(this.lobi.gorsel.baytlar);
        }
      } else {
        this.lobiAcik = true;
        this.lobi.mesaj(M.gorselBulunamadi);
      }
    } else {
      this.lobiAcik = true;
    }
    this.baglanti.baslat();
    this.ekranSec();
  }

  // rastgele fotoğraf: lobideki sayılar ve arkadaşa giden durum
  havuzGuncelle() {
    if (!this.lobi || !this.fotoAlici) return;
    const tum = [...this.lobi.havuz.map((g) => g.hash), ...this.fotoAlici.liste().map((f) => f.hash)];
    const kalan = tum.filter((h) => !this.kullanilan.has(h)).length;
    this.lobi.havuzSayilari(this.fotoAlici.liste().length, kalan);
    this.fotoAlici.ayarla({ rastgele: this.lobi.rastgele, acik: this.lobi.rastgele && !!this.lobi.acik, hostEkledi: this.lobi.havuz.length });
    if (this.lobi.rastgele || this.kullanilan.size) kaliciDepo.koy(HAVUZ, JSON.stringify({ odaId: this.odaId, rastgele: this.lobi.rastgele, kullanilan: [...this.kullanilan] }));
  }

  // havuzdan gizlice bir fotoğraf seç (ikisinin fotoğrafları eşit şansla; çıkmışlar bir daha çıkmaz)
  async rastgeleSec() {
    const aday = [...this.lobi.havuz.map((g) => ({ kendi: g })), ...this.fotoAlici.liste().map((f) => ({ arkadas: f }))];
    let liste = aday.filter((a) => !this.kullanilan.has((a.kendi || a.arkadas).hash));
    if (!liste.length) {
      this.kullanilan.clear();
      liste = aday;
    }
    if (!liste.length) return null;
    const r = new Uint32Array(1);
    crypto.getRandomValues(r);
    const a = liste[r[0] % liste.length];
    if (a.kendi) return a.kendi;
    const f = a.arkadas;
    const tuval = await kayittanTuval(f);
    return { hash: f.hash, mime: f.mime, baytlar: f.baytlar, gen: tuval.width, yuk: tuval.height, tuval, b64: baytlardanBase64(f.baytlar) };
  }

  async basla(s) {
    if (s.rastgele) {
      const gorsel = await this.rastgeleSec();
      if (!gorsel) return;
      this.kullanilan.add(gorsel.hash);
      const duzen = parcaDuzeni(gorsel.gen, gorsel.yuk, s.adet);
      this.baslaGorselle({ ...s, gorsel, duzen, gizli: true });
      this.havuzGuncelle();
      return;
    }
    this.baslaGorselle(s);
  }

  async baslaGorselle({ gorsel, adet, saka, donuk, paylasim, karanlik, sahte, sarki, tohum, duzen, gizli }) {
    const d = this.oda.durum;
    if (d.yapboz && d.asama === 'oyun' && !confirm(M.yeniGorselOnay)) return;
    // video: oyunda oynar (oyundan çıkıp yeniden seçildiyse yeniden açılır)
    if (gorsel.video && (!gorsel.vk || gorsel.vk.kapandi)) {
      try {
        gorsel.vk = await VideoKaynak.ac(new Blob([gorsel.baytlar], { type: gorsel.mime }), tuvalOlustur);
        gorsel.tuval = gorsel.vk.kare;
      } catch (e) {
        this.lobi.mesaj(M.videoOkunamadi);
        return;
      }
    }
    if (gorsel.video) gorsel.oyunda = true;
    this.oyun.videoAyarla(gorsel.video ? gorsel.vk : null);
    if (AYARLAR.saka.tuslarAcik && saka !== d.sakaSeviye) this.oda.oturum.istekGonder({ tur: 'ayar', sakaSeviye: saka });
    gorselDeposu.koy({ hash: gorsel.hash, mime: gorsel.mime, baytlar: gorsel.baytlar, gen: gorsel.gen, yuk: gorsel.yuk });
    this.gonderici.ayarla({ hash: gorsel.hash, mime: gorsel.mime, b64: gorsel.b64 });
    this.oyun.gorselAyarla(gorsel.hash, gorsel.tuval);
    this.aktarimOrani = 0;
    this.lobiAcik = false;
    this.oda.host.yeniYapboz({ tohum, sutun: duzen.sutun, satir: duzen.satir, gen: gorsel.gen, yuk: gorsel.yuk, gorselHash: gorsel.hash, adet: duzen.adet, donuk: donuk !== false, paylasim: !!paylasim, gizli: !!gizli, karanlik: !!karanlik, sahte: !!sahte, sarki: !!sarki, video: !!gorsel.video });
    this.ekranSec();
  }

  fotoPaneli() {
    const g = this.fotoGonderici;
    if (!g) return;
    const acik = g.durum.rastgele && g.durum.acik;
    const p = $('foto-paneli');
    p.hidden = !acik;
    if (!acik) return;
    // bekleme ekranında kartın içinde, oyun ekranında (bitti, yeni görsel seçiliyor) üstte ayrı kutu
    const kart = !$('ekran-bekleme').hidden && $('ekran-bekleme').querySelector('.kart');
    const yer = kart || document.body;
    if (p.parentElement !== yer) yer.appendChild(p);
    p.classList.toggle('icinde', !!kart);
    const { eklenen, ulasan } = g.sayilar();
    $('foto-durum').textContent = M.fotoPaneliDurum(eklenen, eklenen - ulasan, g.durum.hostEkledi);
    $('foto-sil').hidden = !eklenen;
  }

  // ---------- misafir ----------
  async misafirKur() {
    ekranGoster('bekleme');
    // rastgele fotoğraf: oda kuran lobide "Rastgele fotoğraf" seçince fotoğraf ekleme kutusu açılır
    this.fotoGonderici = new FotoGonderici(this.oda, { degisti: () => this.fotoPaneli() });
    $('foto-ekle').onclick = () => $('foto-dosya').click();
    $('foto-dosya').onchange = async (e) => {
      const fs = [...(e.target.files || [])];
      e.target.value = '';
      for (const f of fs) {
        try {
          this.fotoGonderici.ekle(await fotoHazirla(f));
        } catch (err) {
          $('foto-durum').textContent = M.gorselOkunamadi;
        }
      }
    };
    $('foto-sil').onclick = () => this.fotoGonderici.hepsiniSil();
    new GorselAlici(this.oda, {
      bildir: (b) => {
        if (b.oran !== undefined) this.aktarimOrani = b.oran;
        this.ekranSec();
      },
      tamam: async ({ hash, mime, baytlar }) => {
        const k = { hash, mime, baytlar };
        let acilan;
        try {
          // aynı video zaten oynuyorsa yenisini açma
          const eski = this.oyun.video;
          acilan = eski && !eski.kapandi && this.oyun.gorsel && this.oyun.gorsel.hash === hash ? { tuval: eski.kare, vk: eski } : await kayittanAc(k);
        } catch (e) {
          // açılamadı: bu ekranda ve oda kuranda yazsın (sessizce beklemesin)
          this.videoHata = hash;
          this.oda.oturum.istekGonder({ tur: 'gorselHata', hash });
          this.ekranSec();
          return;
        }
        gorselDeposu.koy({ hash, mime, baytlar });
        oturumDeposu.koy(`cy:gorsel:${this.odaId}`, hash);
        this.oyun.videoAyarla(acilan.vk);
        this.oyun.gorselAyarla(hash, acilan.tuval);
        this.oda.gorselHash = hash;
        this.oda.oturum.istekGonder({ tur: 'gorselHazir', hash });
        this.aktarimOrani = 1;
        this.ekranSec();
      },
    });
    // yenilemeden önce gelen görsel bu tarayıcıda varsa tekrar istemeye gerek yok
    const onceki = oturumDeposu.al(`cy:gorsel:${this.odaId}`);
    if (onceki) {
      const k = await gorselDeposu.al(onceki);
      if (k) {
        try {
          const { tuval, vk } = await kayittanAc(k);
          this.oyun.videoAyarla(vk);
          this.oyun.gorselAyarla(k.hash, tuval);
          this.oda.gorselHash = k.hash;
        } catch (e) {
          /* açılamadıysa yeniden gelir */
        }
      }
    }
    this.baglanti.baslat();
    this.ekranSec();
  }

  // ---------- ortak ----------
  olay(o) {
    if (!this.oyun) return; // kurulum sırasında gelen ilk olaylar
    if (o.tip === 'yapboz') this.aktarimOrani = this.rol === 'host' ? 0 : null;
    if (o.tip === 'ayar' && $('d-saka')) $('d-saka').value = o.sakaSeviye;
    this.ekranSec();
  }

  agDurumu(d) {
    this.agSon = d;
    // Son hata bir sonraki deneme başlayınca kaybolmasın: bağlanana kadar ekranda kalsın
    const h = this.hataMetni(d);
    if (h) this.sonHata = h;
    if (d.tur === 'bagli' || d.tur === 'hazir') this.sonHata = null;
    if (this.oyun) this.durumGuncelle();
  }

  ekranSec() {
    const d = this.oda.durum;
    if (this.rol === 'host') {
      if (this.lobiAcik || !d.yapboz) {
        ekranGoster('lobi');
        this.lobi && this.lobi.goster(!!d.yapboz && !!this.oyun.gorsel);
        this.oyun.durdur();
      } else {
        this.lobi && this.lobi.gizle();
        ekranGoster('oyun');
        this.oyun.basla();
      }
    } else if (!d.yapboz || d.asama === 'bekleme') {
      ekranGoster('bekleme');
      this.oyun.durdur();
    } else {
      ekranGoster('oyun');
      this.oyun.basla();
    }
    if (this.rol === 'misafir') this.fotoPaneli();
    this.kaplamaGuncelle();
  }

  kaplamaGuncelle() {
    const d = this.oda.durum;
    const k = $('kaplama');
    const yazi = $('kaplama-yazi');
    const cubuk = $('kaplama-cubuk');
    const dugme = $('kaplama-dugme');
    let goster = false;
    dugme.hidden = true;
    cubuk.hidden = true;
    $('kaplama-devam').hidden = true;
    $('kaplama-tekrar').hidden = true;
    const hataVar = d.yapboz && ((this.rol !== 'host' && this.videoHata === d.yapboz.gorselHash) || (this.rol === 'host' && d.gorselHata && d.gorselHata.hash === d.yapboz.gorselHash));
    if (hataVar && (d.asama === 'aktarim' || !this.oyun.gorselHazirMi())) {
      goster = true;
      yazi.textContent = this.rol === 'host' ? M.videoArkadastaAcilmadi : M.videoBuradaAcilmadi;
      if (this.rol === 'host') {
        dugme.hidden = false;
        dugme.onclick = () => {
          this.lobiAcik = true;
          this.ekranSec();
        };
      }
    } else if (d.yapboz && d.asama === 'aktarim') {
      goster = true;
      const oran = Math.round((this.aktarimOrani || 0) * 100);
      if (this.rol === 'host') {
        const bagli = Object.entries(d.oyuncular).some(([id, p]) => id !== this.oyuncuId && p.bagli);
        yazi.textContent = !bagli ? M.arkadasBekleniyor : oran >= 100 ? M.arkadasGorselBekliyor : d.yapboz.video ? M.videoGidiyor(oran) : M.gorselGidiyor(oran);
      } else yazi.textContent = this.oyun.gorselHazirMi() ? M.arkadasGorselBekliyor : d.yapboz.video ? M.videoGeliyor(oran) : M.gorselGeliyor(oran);
      cubuk.hidden = false;
      cubuk.firstElementChild.style.width = `${oran}%`;
    } else if (d.asama === 'oyun' && d.sure && d.sure.durdu) {
      goster = true;
      yazi.textContent = M.durdu;
      $('kaplama-devam').hidden = false;
    } else if (d.asama === 'bitti' && (this.bittiYazisiBekle() || this.oyun.tekrarSuruyor() || this.oyun.tekrarBekliyor())) {
      // az önce bitti: önce resim tek parça görünsün, yazı biraz sonra (hızlı tekrar oynayacaksa ondan sonra)
    } else if (d.asama === 'bitti') {
      goster = true;
      const sure = d.sure && d.sure.bitti ? ` ${M.bittiSure(M.sure(d.sure.birikmis))}` : '';
      yazi.textContent = this.rol === 'host' ? `${M.bitti}${sure}` : `${M.bitti}${sure} ${M.bittiMisafir}`;
      if (this.oyun.tekrarVar()) {
        $('kaplama-tekrar').hidden = false;
        $('kaplama-tekrar').onclick = () => this.oyun.tekrarBaslat();
      }
      if (this.rol === 'host') {
        dugme.hidden = false;
        dugme.onclick = () => {
          if (this.denemeMi) return this.denemeYeni();
          this.lobiAcik = true;
          this.ekranSec();
        };
      }
    } else if (d.yapboz && !this.oyun.gorselHazirMi()) {
      goster = true;
      yazi.textContent = this.rol === 'host' ? M.gorselBulunamadi : (d.yapboz.video ? M.videoGeliyor : M.gorselGeliyor)(Math.round((this.aktarimOrani || 0) * 100));
    }
    k.hidden = !goster;
    // bitti yazısı resmin üstünde değil, altında dursun
    k.classList.toggle('alt', d.asama === 'bitti');
    // dar pencerede masa düğmeleri iki sıraya iner: yazı onların üstünde kalsın
    const md = $('masa-dugmeler');
    // deneme modunda sol alttaki panel de (masa düğmelerinden yüksekse)
    const dp = $('deneme-paneli');
    const alt = Math.max(md ? md.getBoundingClientRect().height : 0, dp && !dp.hidden ? dp.getBoundingClientRect().height : 0);
    k.style.paddingBottom = d.asama === 'bitti' && alt ? `${Math.round(alt + 24)}px` : '';
  }

  // yapboz bu sekmede az önce bittiyse yazıyı bekletir; süre dolunca kaplamayı yeniden kurar
  bittiYazisiBekle() {
    const an = this.oyun && this.oyun.bittiAn;
    if (an === undefined) return false;
    const kalan = an + AYARLAR.bitis.yaziBekle - performance.now();
    if (kalan <= 0) return false;
    clearTimeout(this.bittiZamanlayici);
    this.bittiZamanlayici = setTimeout(() => this.kaplamaGuncelle(), kalan + 30);
    return true;
  }

  arkadasBagliMi() {
    const d = this.oda.durum;
    return Object.entries(d.oyuncular).some(([id, p]) => id !== this.oyuncuId && p.bagli);
  }

  // üst çubuk, lobi ve bekleme ekranındaki durum yazıları
  durumGuncelle() {
    if (this.denemeMi) {
      // hareketli yapboz: bu makinede ekran saniyede kaç kare çiziyor
      const ol = this.oyun.video && this.oyun.videoOlcum();
      $('de-video-olcum').hidden = !ol || !ol.kare;
      if (ol && ol.kare) $('de-video-olcum').textContent = M.videoOlcum(Math.round(1000 / ol.kare.ort));
      durumYaz($('oyun-durum'), 'iyi', M.denemeDurum);
      $('uyari').hidden = true;
      this.kaplamaGuncelle();
      return;
    }
    const a = this.agSon;
    const rtt = this.rol === 'host' ? this.hostRtt() : this.oda.rtt();
    const arkadas = this.arkadasBagliMi();
    let sinif = null;
    let metin;
    let hata = this.hataMetni(a);
    const adim = this.teshis().adim;
    if (this.rol === 'misafir') {
      const bagli = this.oda.bagli();
      if (bagli) this.sonHata = null;
      hata = hata || (bagli ? null : this.sonHata);
      if (bagli) {
        sinif = 'iyi';
        metin = rtt ? `${M.bagli} · ${M.ms(Math.round(rtt))}` : M.bagli;
      } else {
        sinif = hata ? 'kotu' : null;
        metin = this.oda.durum.yapboz ? M.koptu : M.odayaBaglaniyor;
      }
      if (!this.oda.durum.yapboz) {
        $('bekleme-yazi').textContent = bagli ? M.baglandiBekle : M.adim[adim] || M.odayaBaglaniyor;
        $('bekleme-hata').hidden = !hata || bagli;
        $('bekleme-hata').textContent = hata || '';
      }
      $('uyari').hidden = bagli || !this.oda.durum.yapboz;
      $('uyari').textContent = hata || M.koptu;
    } else {
      if (a.tur === 'hazir' || this.baglanti.ag.peer?.open) {
        sinif = arkadas ? 'iyi' : null;
        metin = arkadas ? (rtt ? `${M.bagli} · ${M.ms(Math.round(rtt))}` : M.bagli) : M.arkadasBekleniyor;
      } else {
        sinif = hata ? 'kotu' : null;
        metin = hata || M.baglaniyor;
      }
      const lobiMetin = !arkadas && (adim === 'arkadasDeniyor' || adim === 'arkadasBaglanamadi') ? M.adim[adim] : undefined;
      this.lobi && this.lobi.arkadas(arkadas, lobiMetin);
      if (arkadas) this.arkadasGeldi = true;
      $('uyari').hidden = arkadas || !this.arkadasGeldi || !this.oda.durum.yapboz;
      $('uyari').textContent = M.arkadasKoptu;
    }
    durumYaz($('oyun-durum'), sinif, metin);
    this.panelGuncelle();
    this.kaplamaGuncelle();
  }

  hostRtt() {
    for (const k of this.oda.kanallar.values()) if (typeof k.rtt === 'number') return k.rtt;
    return null;
  }

  hataMetni(a) {
    switch (a.tur) {
      case 'sunucuHatasi':
      case 'sunucuKoptu':
        return M.hataSunucu;
      case 'odaYok':
        return M.hataOdaYok;
      case 'zamanAsimi':
      case 'yolYok':
        return M.hataZamanAsimi;
      case 'cevapYok':
        return M.hataCevapYok;
      case 'kimlikMesgul':
        return M.hataKimlik;
      case 'desteklenmiyor':
        return M.hataTarayici;
      case 'hata':
        return M.hataGenel(a.hata);
      default:
        return null;
    }
  }

  // ---------- düğmeler ----------
  dugmeleriKur() {
    const host = this.rol === 'host';
    for (const e of document.querySelectorAll('.sadece-host')) e.hidden = !host;
    if ($('d-saka')) {
      $('d-saka').value = this.oda.durum.sakaSeviye;
      $('d-saka').onchange = (e) => this.oda.oturum.istekGonder({ tur: 'ayar', sakaSeviye: e.target.value });
    }
    $('d-yeni').onclick = () => {
      this.lobiAcik = true;
      this.ekranSec();
    };
    // resim hep sağ üstte küçük durur; düğme büyütür ya da küçültür
    $('d-resim').onclick = () => {
      $('tuslar').hidden = true;
      const r = $('resim-onizleme');
      r.classList.toggle('buyuk');
      $('resim-canli').classList.toggle('buyuk', r.classList.contains('buyuk'));
      $('d-resim').textContent = r.classList.contains('buyuk') ? M.resmiKucult : M.resmiBuyut;
    };
    $('d-tuslar').onclick = () => {
      $('resim-onizleme').classList.remove('buyuk');
      $('d-resim').textContent = M.resmiBuyut;
      $('tuslar').hidden = !$('tuslar').hidden;
      $('tus-sakla').hidden = !AYARLAR.saklama.acik;
    };
    $('d-baglanti').onclick = () => this.panelAc();
    // durdur / devam et: ikisi de basabilir (biri yanlışlıkla durdurursa öbürü sürdürür)
    $('d-durdur').onclick = () => {
      const s = this.oda.durum.sure;
      this.oda.oturum.istekGonder({ tur: s && s.durdu ? 'devam' : 'durdur' });
    };
    $('kaplama-devam').onclick = () => this.oda.oturum.istekGonder({ tur: 'devam' });
    // hızlı tekrar: Geç; tekrar başlayınca ve bitince Bitti yazısı gizlenir ya da gelir
    $('tekrar-gec').onclick = () => this.oyun.tekrarBitir();
    this.oyun.tekrarDegisti = () => this.kaplamaGuncelle();
    // tam ekran: desteklemeyen tarayıcıda (iPhone Safari gibi) düğme görünmez
    const kok = document.documentElement;
    const destek = !!((document.fullscreenEnabled && kok.requestFullscreen) || (document.webkitFullscreenEnabled && kok.webkitRequestFullscreen));
    $('d-tamekran').hidden = !destek;
    const tamMi = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
    const etiket = () => ($('d-tamekran').textContent = tamMi() ? M.tamEkrandanCik : M.tamEkran);
    $('d-tamekran').onclick = () => {
      try {
        if (tamMi()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        else {
          const r = (kok.requestFullscreen || kok.webkitRequestFullscreen).call(kok);
          if (r && r.catch) r.catch(() => {});
        }
      } catch (e) {
        /* tarayıcı izin vermezse bir şey olmaz */
      }
    };
    document.addEventListener('fullscreenchange', etiket);
    document.addEventListener('webkitfullscreenchange', etiket);
    $('bekleme-baglanti').onclick = () => this.panelAc();
  }

  // ---------- bağlantı testi paneli ----------
  panelKur() {
    this.panel = $('baglanti-paneli');
    const k = $('bp-kopyala');
    if (k) {
      k.onclick = async () => {
        try {
          await navigator.clipboard.writeText(this.teshisMetni());
          k.textContent = M.bilgilerKopyalandi;
          setTimeout(() => (k.textContent = 'Bilgileri kopyala'), 1500);
        } catch (e) {
          /* pano kapalı */
        }
      };
    }
  }

  teshis() {
    return (this.baglanti && this.baglanti.ag && this.baglanti.ag.teshis) || { adim: null, yerel: new Set(), uzak: new Set() };
  }

  // Panoya kopyalanan düz metin: sorun bildirirken yapıştırmak için
  teshisMetni() {
    if (!this.baglanti) return JSON.stringify({ rol: 'deneme' });
    const t = this.teshis();
    const peer = this.baglanti.ag.peer;
    return JSON.stringify({
      rol: this.rol,
      sunucu: !!(peer && peer.open),
      adim: t.adim,
      deneme: t.deneme,
      ice: t.ice,
      toplama: t.toplama,
      cevapGeldi: t.cevapGeldi,
      yerel: [...t.yerel],
      uzak: [...t.uzak],
      uzakSayi: t.uzakSayi,
      uzakHata: t.uzakHata,
      adayHatalari: t.adayHatalari,
      turn: t.turnDurumu ? t.turnDurumu() : null,
      cift: t.cift,
      webrtcHata: t.webrtcHata,
      araci: this.baglanti.araci ? { durum: this.baglanti.araci.durum, hata: this.baglanti.araci.hata, kalanSn: Math.round((this.baglanti.araci.bitis - Date.now()) / 1000) } : null,
      son: this.agSon && this.agSon.tur,
      tarayici: navigator.userAgent,
      gecmis: (t.gecmis || []).slice(-10).map((g) => g.adim),
    });
  }

  yolMetni(s) {
    return s && s.size ? [...s].map((x) => M.yol[x] || x).join(', ') : M.yolYok;
  }

  panelAc() {
    this.panelGuncelle();
    if (this.panel.showModal) this.panel.showModal();
    else this.panel.setAttribute('open', '');
  }

  async panelGuncelle() {
    if (!this.panel || !this.panel.open || !this.baglanti) return;
    const a = this.agSon;
    const peer = this.baglanti.ag.peer;
    const sunucuAcik = peer && peer.open;
    $('bp-sunucu').textContent = sunucuAcik ? M.bagli : this.hataMetni(a) ? M.baglanamadi : M.baglaniyor;
    const arkadas = this.rol === 'host' ? this.arkadasBagliMi() : this.oda.bagli();
    $('bp-arkadas').textContent = arkadas ? M.bagli : this.rol === 'host' ? M.bekleniyor : M.bagliDegil;
    const rtt = this.rol === 'host' ? this.hostRtt() : this.oda.rtt();
    $('bp-gecikme').textContent = arkadas && rtt ? M.ms(Math.round(rtt)) : '-';
    const hata = this.hataMetni(a) || (arkadas ? null : this.sonHata);
    const t = this.teshis();
    $('bp-adim').textContent = M.adim[t.adim] || '-';
    $('bp-deneme').textContent = t.deneme ? String(t.deneme) : '-';
    $('bp-ice').textContent = t.ice
      ? `${M.ice[t.ice] || t.ice} (${t.ice}), ${t.toplama === 'complete' ? M.aramaBitti : M.aramaSuruyor}`
      : '-';
    $('bp-yerel').textContent = t.deneme ? this.yolMetni(t.yerel) : '-';
    $('bp-uzak').textContent = t.deneme
      ? this.yolMetni(t.uzak) + (t.uzakHata ? `, ${M.eklenemedi(t.uzakHata)}` : '')
      : '-';
    const ar = this.baglanti.araci;
    $('bp-araci').textContent = ar ? M.araci[ar.durum] + (ar.durum === 'alinamadi' && ar.hata ? ` (${ar.hata})` : '') : M.araci.yok;
    const td = t.turnDurumu ? t.turnDurumu() : { tur: 'bekliyor' };
    const tm = M.turn[td.tur];
    $('bp-turn').textContent = t.deneme ? (typeof tm === 'function' ? tm(td.kod) : tm) : '-';
    $('bp-cift').textContent = t.deneme && t.cift ? M.ciftler(t.cift.denenen, t.cift.basarili) : '-';
    $('bp-hata').hidden = !hata;
    $('bp-hata').textContent = hata || '';
    if (arkadas) {
      const tur = await this.baglanti.tur();
      $('bp-tur').textContent = tur === 'dogrudan' ? M.dogrudan : tur === 'aktarmali' ? M.aktarmali : M.bilinmiyor;
    } else $('bp-tur').textContent = '-';
  }
}

void base64tenBaytlar;
