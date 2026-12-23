// Tarayıcıya özgü küçük yardımcılar (tuval, kodlama, görsel açma).

export function tuvalOlustur(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function kodla(c, mime, kalite) {
  return new Promise((coz, red) => {
    c.toBlob(
      (b) => {
        if (!b) return red(new Error('kodlanamadı'));
        b.arrayBuffer().then((a) => coz(new Uint8Array(a)), red);
      },
      mime,
      kalite,
    );
  });
}

// Dosya ya da blob'dan çizilebilir görsel. EXIF yönü dikkate alınır.
export async function blobdanGorsel(blob) {
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch (e) {
    try {
      return await createImageBitmap(blob);
    } catch (e2) {
      // eski Safari: Image ile dene
      const url = URL.createObjectURL(blob);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        return img;
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    }
  }
}

export function boyut(g) {
  return { w: g.naturalWidth || g.width, h: g.naturalHeight || g.height };
}
