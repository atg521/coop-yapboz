// Sürpriz: lastik ördek bir yapbozda birkaç kez sıkılınca arkasından küçük yavrular çıkar, sırayla yürüyüp
// masadan gider. Yol olaydaki değerlerden hesaplanır (iki ekran aynı yolu çizer).
// o = { x0, y0, yon, n, ara, hiz, yol } ; t ms; i yavrunun sırası. Dönen { x, y, alfa, adim } ya da null.

export function yavruYeri(o, i, t) {
  const u = t - i * o.ara;
  if (u < 0) return null;
  const sure = (o.yol / o.hiz) * 1000;
  if (u > sure + 600) return null;
  const l = Math.min(o.yol, (o.hiz * u) / 1000);
  // önce ördeğin arkasından biraz yana çıkar, sonra çizgide yürür
  const x = o.x0 + Math.cos(o.yon) * l;
  const y = o.y0 + Math.sin(o.yon) * l;
  const alfa = Math.min(1, u / 350, (sure + 600 - u) / 600);
  return { x, y, alfa: Math.max(0, alfa), adim: u };
}

export function yavrularSuresi(o) {
  return (o.n - 1) * o.ara + (o.yol / o.hiz) * 1000 + 700;
}
