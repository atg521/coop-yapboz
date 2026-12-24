// Aracı sunucu (TURN) bilgisi: Cloudflare Worker'dan kısa ömürlü kullanıcı adı/şifre alır.
// Anahtar tarayıcıda yok; Worker saklar. Alınamazsa ayarlar.js'teki eski liste ile sürer.
// config nesnesi PeerJS'e verilir; PeerJS her yeni bağlantıda bu nesnenin o anki iceServers'ını kullanır,
// o yüzden yenilenen bilgi Peer'ı yeniden kurmadan sonraki bağlantılara geçer.

import { AYARLAR, iceSunuculari } from '../ayarlar.js';

// Tarayıcıların engellediği 53 numaralı kapıyı ve tanımadığımız adresleri ayıkla
export function sunuculariTemizle(liste) {
  const dizi = Array.isArray(liste) ? liste : liste ? [liste] : [];
  const sonuc = [];
  for (const s of dizi) {
    if (!s || !s.urls) continue;
    const urls = [].concat(s.urls).filter((u) => typeof u === 'string' && /^(stun|turns?):/i.test(u) && !/:53(\?|$)/.test(u));
    if (!urls.length) continue;
    const o = { urls };
    if (typeof s.username === 'string') o.username = s.username;
    if (typeof s.credential === 'string') o.credential = s.credential;
    sonuc.push(o);
  }
  return sonuc;
}

export class Araci {
  constructor({ adres = AYARLAR.ag.araciAdresi, fetchF, saat = () => Date.now(), zamanAsimi = AYARLAR.ag.araciZamanAsimi, zamanla } = {}) {
    this.adres = adres || '';
    this.fetchF = fetchF || (typeof fetch === 'function' ? (...a) => fetch(...a) : null);
    this.saat = saat;
    this.zamanAsimi = zamanAsimi || 5000;
    this.zamanla =
      zamanla ||
      ((ms, f) => {
        const t = setTimeout(f, ms);
        if (t && t.unref) t.unref(); // Node'da süreci açık tutmasın
        return t;
      });
    this.durum = this.adres ? 'bekliyor' : 'yok'; // yok | bekliyor | hazir | alinamadi
    this.hata = null;
    this.sunucular = null;
    this.bitis = 0;
    this.config = { iceServers: iceSunuculari(), iceTransportPolicy: AYARLAR.ag.icePolitikasi || 'all' };
    this.suren = null;
    this.kapali = false;
  }

  gecerli() {
    // bitişe bir dakikadan az kaldıysa geçersiz say
    return !!this.sunucular && this.saat() < this.bitis - 60000;
  }

  // Bağlanmadan önce çağrılır. Bilgi geçerliyse hemen döner.
  hazirla() {
    if (!this.adres || this.kapali) return Promise.resolve(this.durum);
    if (this.gecerli()) return Promise.resolve('hazir');
    if (!this.suren) this.suren = this.al().finally(() => (this.suren = null));
    return this.suren;
  }

  async al() {
    let zaman;
    try {
      if (!this.fetchF) throw new Error('fetch yok');
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const zamanAsimi = new Promise((_, red) => {
        zaman = setTimeout(() => {
          if (ctrl) ctrl.abort();
          red(new Error('zaman aşımı'));
        }, this.zamanAsimi);
      });
      const r = await Promise.race([this.fetchF(this.adres, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined }), zamanAsimi]);
      if (!r || !r.ok) throw new Error(`HTTP ${r ? r.status : '?'}`);
      const v = await Promise.race([r.json(), zamanAsimi]);
      const liste = sunuculariTemizle(v && v.iceServers);
      if (!liste.some((s) => s.urls.some((u) => /^turns?:/i.test(u)))) throw new Error('TURN yok');
      const sure = Number(v.sureSn || v.ttl) > 0 ? Number(v.sureSn || v.ttl) : 3600;
      this.sunucular = liste;
      this.bitis = this.saat() + sure * 1000;
      this.durum = 'hazir';
      this.hata = null;
      // Cloudflare listesi PeerJS'in ücretsiz TURN'ünün yerine geçer; STUN'lar kalır
      this.config.iceServers = [...AYARLAR.ag.iceSunuculari, ...liste];
      // süre dolmadan yenile (dörtte üçünde)
      clearTimeout(this.yenileZaman);
      this.yenileZaman = this.zamanla(Math.max(30000, sure * 750), () => {
        if (!this.kapali) this.hazirlaZorla();
      });
    } catch (e) {
      this.hata = String((e && e.message) || e);
      if (!this.gecerli()) {
        this.durum = 'alinamadi';
        this.sunucular = null;
        this.config.iceServers = iceSunuculari();
        // bir süre sonra yeniden dene
        clearTimeout(this.yenileZaman);
        this.yenileZaman = this.zamanla(60000, () => {
          if (!this.kapali) this.hazirla();
        });
      }
    } finally {
      clearTimeout(zaman);
    }
    return this.durum;
  }

  hazirlaZorla() {
    if (!this.suren) this.suren = this.al().finally(() => (this.suren = null));
    return this.suren;
  }

  kapat() {
    this.kapali = true;
    clearTimeout(this.yenileZaman);
  }
}
