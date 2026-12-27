// Oda + ağ + zamanlayıcılar + kayıt. Tarayıcı ve Node testleri aynı kodu kullanır.

import { AYARLAR } from '../ayarlar.js';
import { HostOda, MisafirOda } from './oda.js';
import { gecenSure } from '../cekirdek/durum.js';
import { HostAg, MisafirAg, peerSecenekleri, baglantiTuru } from './baglanti.js';
import { Araci } from './araci.js';

export function odaAnahtari(odaId) {
  return `cy:oda:${odaId}`;
}

// Yarım kalan yapboz (tarayıcı kapansa da kalır): son oyunun durumu ve kısa bilgisi
export const SON_ODA = 'cy:sonOda';
export function kaliciAnahtar(odaId) {
  return `cy:kalici:${odaId}`;
}

// kalıcı depodan geri açılan durum (kayıt: { d, gecen }): o oturumun oyuncuları yeni kimlikle gelecek,
// eskileri silinir; süre kayıttaki geçen süreden sürer, kapalı kalınan zaman eklenmez
export function kalicidanAc(kayit) {
  const d = kayit.d;
  d.oyuncular = {};
  if (d.sure) {
    if (d.sure.basla !== null) {
      d.sure.birikmis = Math.round(kayit.gecen || d.sure.birikmis);
      d.sure.basla = 0;
    }
    d.sure.duvar = null;
  }
  for (const g of Object.values(d.gruplar || {})) {
    g.t = null;
    g.t2 = null;
  }
  // ortak şarkı: kaldığı yerde durur
  if (d.sarki) d.sarki = { ...d.sarki, oynuyor: false };
  return d;
}

// depo: { al(k) -> string|null, koy(k, v) }  (tarayıcıda sessionStorage)
// kalici: { al, koy, sil } (tarayıcıda localStorage); geriAc: yarım kalan yapboz bu depodan açılsın
export function oyunBaglantisiKur({ rol, odaId, oyuncuId, Peer, secenek, depo, kalici, geriAc, saat, olayDinle, kanalSarici, agDurumu }) {
  const sar = kanalSarici || ((k) => k);
  const durumBildir = agDurumu || (() => {});
  const zamanlayicilar = [];
  const sonuc = { rol, odaId, oyuncuId, kanallar: new Map(), son: { tur: 'baglaniyor' } };
  // Testler kendi seçeneğini verir; tarayıcıda aracı sunucu bilgisi Worker'dan alınır
  const araci = secenek ? null : new Araci();
  sonuc.araci = araci;
  const secenekler = secenek || peerSecenekleri(araci ? araci.config : undefined);
  const agBildir = (d) => {
    sonuc.son = d;
    durumBildir(d);
  };

  if (rol === 'host') {
    let kayitli = null;
    if (depo) {
      try {
        const s = depo.al(odaAnahtari(odaId));
        if (s) kayitli = JSON.parse(s);
      } catch (e) {
        kayitli = null;
      }
    }
    let kalicidan = false;
    if (!kayitli && geriAc && kalici) {
      try {
        const s = kalici.al(kaliciAnahtar(odaId));
        if (s) {
          kayitli = kalicidanAc(JSON.parse(s));
          kalicidan = true;
        }
      } catch (e) {
        kayitli = null;
      }
    }
    let kayitBekliyor = null;
    const kaydet = (d) => {
      if ((!depo && !kalici) || kayitBekliyor) return;
      kayitBekliyor = setTimeout(() => {
        kayitBekliyor = null;
        try {
          const ds = oda.host.durum;
          const metin = JSON.stringify(ds);
          if (depo) depo.koy(odaAnahtari(odaId), metin);
          if (kalici) kaliciKaydet(kalici, odaId, ds, gecenSure(ds.sure, saat()));
        } catch (e) {
          /* kota dolu olabilir; oyun sürer */
        }
      }, 300);
      void d;
    };
    const oda = new HostOda({ oyuncuId, saat, olayDinle, durum: kayitli, kaydet, zamanla: (ms, f) => setTimeout(f, ms) });
    sonuc.oda = oda;
    sonuc.geriYuklendi = !!kayitli;
    sonuc.kalicidan = kalicidan;
    sonuc.ag = new HostAg({
      Peer,
      odaId,
      secenek: secenekler,
      onDurum: agBildir,
      onKanal: (k, conn) => {
        const kk = sar(k);
        oda.kanalEkle(kk);
        kk.conn = conn;
        sonuc.kanallar.set(conn.peer, kk);
        k.kapanDinleyiciler.push(() => sonuc.kanallar.delete(conn.peer));
      },
    });
    zamanlayicilar.push(setInterval(() => oda.elGonder(), AYARLAR.ag.elGondermeAraligi));
    // süre olaysız da akar: yapboz sürerken ara ara kaydet (kapanınca süre birkaç saniye geri gitmesin)
    zamanlayicilar.push(setInterval(() => oda.host.durum.asama === 'oyun' && kaydet(), 3000));
  } else {
    const oda = new MisafirOda({ oyuncuId, saat, olayDinle });
    sonuc.oda = oda;
    sonuc.ag = new MisafirAg({
      Peer,
      odaId,
      secenek: secenekler,
      onDurum: agBildir,
      hazirla: araci ? () => araci.hazirla() : null,
      onKanal: (k, conn) => {
        const kk = sar(k);
        kk.conn = conn;
        sonuc.kanallar.set('host', kk);
        oda.kanalBagla(kk);
      },
    });
    zamanlayicilar.push(setInterval(() => oda.elGonder(), AYARLAR.ag.elGondermeAraligi));
    zamanlayicilar.push(setInterval(() => oda.pingAt(), AYARLAR.ag.pingAraligi));
  }

  // PeerJS başlamadan aracı bilgisi alınır (en çok araciZamanAsimi kadar beklenir)
  sonuc.baslat = async () => {
    if (araci) await araci.hazirla();
    sonuc.ag.baslat();
  };
  sonuc.kapat = () => {
    if (araci) araci.kapat();
    for (const z of zamanlayicilar) clearInterval(z);
    sonuc.ag.kapat();
  };
  // İlk açık kanalın bağlantı türü (doğrudan / aktarmalı)
  sonuc.tur = async () => {
    for (const k of sonuc.kanallar.values()) if (k.conn) return baglantiTuru(k.conn);
    return 'bilinmiyor';
  };
  return sonuc;
}

// Yalnız son oda saklanır. Yapboz sürerken durumu ve kısa bilgisi yazılır; bitince ya da yapboz yokken silinir.
export function kaliciKaydet(kalici, odaId, d, gecen) {
  let once = null;
  try {
    once = JSON.parse(kalici.al(SON_ODA) || 'null');
  } catch (e) {
    once = null;
  }
  if (once && once.odaId !== odaId) kalici.sil(kaliciAnahtar(once.odaId));
  if (d.asama !== 'oyun' || !d.yapboz) {
    if (!once || once.odaId === odaId) {
      kalici.sil(SON_ODA);
      kalici.sil(kaliciAnahtar(odaId));
    }
    return;
  }
  const gs = Object.values(d.gruplar);
  // sahte parçalar sayılmaz
  const toplam = d.yapboz && d.yapboz.adet ? d.yapboz.adet : gs.reduce((t, g) => t + g.p.length, 0);
  const yerinde = gs.filter((g) => g.o).reduce((t, g) => t + g.p.length, 0);
  kalici.koy(kaliciAnahtar(odaId), JSON.stringify({ an: Date.now(), gecen: Math.round(gecen || 0), d }));
  kalici.koy(SON_ODA, JSON.stringify({ odaId, zaman: Date.now(), yerinde, toplam }));
}
