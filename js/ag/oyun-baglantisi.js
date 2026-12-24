// Oda + ağ + zamanlayıcılar + kayıt. Tarayıcı ve Node testleri aynı kodu kullanır.

import { AYARLAR } from '../ayarlar.js';
import { HostOda, MisafirOda } from './oda.js';
import { HostAg, MisafirAg, peerSecenekleri, baglantiTuru } from './baglanti.js';
import { Araci } from './araci.js';

export function odaAnahtari(odaId) {
  return `cy:oda:${odaId}`;
}

// depo: { al(k) -> string|null, koy(k, v) }  (tarayıcıda sessionStorage)
export function oyunBaglantisiKur({ rol, odaId, oyuncuId, Peer, secenek, depo, saat, olayDinle, kanalSarici, agDurumu }) {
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
    let kayitBekliyor = null;
    const kaydet = (d) => {
      if (!depo || kayitBekliyor) return;
      kayitBekliyor = setTimeout(() => {
        kayitBekliyor = null;
        try {
          depo.koy(odaAnahtari(odaId), JSON.stringify(oda.host.durum));
        } catch (e) {
          /* kota dolu olabilir; oyun sürer */
        }
      }, 300);
      void d;
    };
    const oda = new HostOda({ oyuncuId, saat, olayDinle, durum: kayitli, kaydet, zamanla: (ms, f) => setTimeout(f, ms) });
    sonuc.oda = oda;
    sonuc.geriYuklendi = !!kayitli;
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
