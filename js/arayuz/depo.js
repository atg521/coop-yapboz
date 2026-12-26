// Tarayıcı içi saklama. Hiçbir şey sunucuya gitmez.
// sessionStorage: sekmeye özel (yenilemede kalır, sekme kapanınca silinir).
// IndexedDB: görseller (yenilemeden sonra tekrar göndermemek için).

export const oturumDeposu = {
  al(k) {
    try {
      return sessionStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  koy(k, v) {
    try {
      sessionStorage.setItem(k, v);
    } catch (e) {
      /* kota dolu ya da kapalı */
    }
  },
  sil(k) {
    try {
      sessionStorage.removeItem(k);
    } catch (e) {
      /* kapalı */
    }
  },
};

// localStorage: tarayıcı kapanınca da kalır (yarım kalan yapboza dönmek için)
export const kaliciDepo = {
  al(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  koy(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {
      /* kota dolu ya da kapalı */
    }
  },
  sil(k) {
    try {
      localStorage.removeItem(k);
    } catch (e) {
      /* kapalı */
    }
  },
};

function dbAc() {
  return new Promise((coz, red) => {
    if (typeof indexedDB === 'undefined') return red(new Error('IndexedDB yok'));
    const r = indexedDB.open('ortak-yapboz', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('gorseller', { keyPath: 'hash' });
    r.onsuccess = () => coz(r.result);
    r.onerror = () => red(r.error);
  });
}

export const gorselDeposu = {
  async koy(kayit) {
    try {
      const db = await dbAc();
      await new Promise((coz, red) => {
        const tx = db.transaction('gorseller', 'readwrite');
        const st = tx.objectStore('gorseller');
        // en çok 6 görsel tut: en eski konulanlar silinir (anahtar sırasıyla değil; yoksa yarım kalan
        // yapbozun görseli silinebiliyordu)
        const tumu = st.getAll();
        tumu.onsuccess = () => {
          const eskiler = tumu.result.filter((k) => k.hash !== kayit.hash).sort((a, b) => (a.zaman || 0) - (b.zaman || 0));
          for (const k of eskiler.slice(0, Math.max(0, eskiler.length - 5))) st.delete(k.hash);
          st.put({ ...kayit, zaman: Date.now() });
        };
        tx.oncomplete = coz;
        tx.onerror = () => red(tx.error);
      });
      db.close();
    } catch (e) {
      /* saklanamazsa oyun yine çalışır, sadece yenilemede görsel tekrar gelir */
    }
  },
  async al(hash) {
    try {
      const db = await dbAc();
      const k = await new Promise((coz, red) => {
        const r = db.transaction('gorseller', 'readonly').objectStore('gorseller').get(hash);
        r.onsuccess = () => coz(r.result || null);
        r.onerror = () => red(r.error);
      });
      db.close();
      return k;
    } catch (e) {
      return null;
    }
  },
};

export function rastgeleKimlik(n = 8) {
  const harfler = 'abcdefghjkmnpqrstuvwxyz23456789';
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return [...b].map((x) => harfler[x % harfler.length]).join('');
}
