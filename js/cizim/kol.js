// Kazak kolu: elin bileğinden ekran kenarına giden kumaş kol ve bilekte örgü manşet.
// Kaynak olarak bakılanlar (KAYNAKLAR.md): kol dirseğe doğru genişler, bilekte kumaş biraz
// toplanır ve çapraz (sarmal) kıvrımlar yapar, ön kolun boyunca uzun boru kıvrımları olur;
// örgü manşet iki eğri arasında kısa düz çizgilerle (ribana) çizilir.
// Işık yönü ve çizgi rengi el resmiyle aynı (araclar/el-bas.mjs: ISIK, CIZGI).

export const CIZGI = 'rgb(92,52,40)';

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// oyuncu rengini mat yap: biraz griye ve biraz koyuya çek
export function mat(hex, k = 1) {
  const [r, g, b] = rgb(hex);
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  const m = (c) => Math.max(0, Math.min(255, Math.round((c * 0.72 + l * 0.28) * 0.92 * k)));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}

// renk metninden sabit küçük sayılar (her oyuncunun kıvrımları kendine özgü, kare kare değişmez)
function tohumlar(metin) {
  let h = 2166136261;
  for (let i = 0; i < metin.length; i++) h = Math.imul(h ^ metin.charCodeAt(i), 16777619) >>> 0;
  const r = [];
  for (let i = 0; i < 12; i++) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    r.push((h % 1000) / 1000);
  }
  return r;
}

const yumusak = (t) => t * t * (3 - 2 * t);

// Kolun ekseni: bilekteki uçtan (W) kenardaki uca (C), hafif bükük ikinci derece eğri.
// bw: bileğin ekrandaki genişliği. Dönen: noktalar ve kenarlar.
function kolGeometrisi(W, C, bw, u, bukum) {
  const dx = C[0] - W[0];
  const dy = C[1] - W[1];
  const L = Math.hypot(dx, dy) || 1;
  const nx0 = -dy / L;
  const ny0 = dx / L;
  // bükülme: ortadaki kontrol noktası yana kayar (en çok kol boyunun %5'i)
  const Q = [(W[0] + C[0]) / 2 + nx0 * L * 0.05 * bukum, (W[1] + C[1]) / 2 + ny0 * L * 0.05 * bukum];
  const N = 28;
  const orta = [];
  const sol = [];
  const sag = [];
  const yari = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = (1 - t) * (1 - t);
    const b = 2 * t * (1 - t);
    const c = t * t;
    const px = a * W[0] + b * Q[0] + c * C[0];
    const py = a * W[1] + b * Q[1] + c * C[1];
    // teğet
    const tx = 2 * (1 - t) * (Q[0] - W[0]) + 2 * t * (C[0] - Q[0]);
    const ty = 2 * (1 - t) * (Q[1] - W[1]) + 2 * t * (C[1] - Q[1]);
    const tl = Math.hypot(tx, ty) || 1;
    const nx = -ty / tl;
    const ny = tx / tl;
    // genişlik: bilekte bileğin biraz üstü, dirseğe doğru genişler
    const s = (t * L) / u;
    let w = bw * (0.6 + 0.42 * yumusak(Math.min(1, s / 2.4)));
    // bileğin hemen üstünde kumaş toplanır: kenar hafif dalgalı
    if (s < 1.3) w += bw * 0.045 * Math.sin(s * 9) * (1 - s / 1.3);
    orta.push([px, py, nx, ny]);
    yari.push(w);
    sol.push([px + nx * w, py + ny * w]);
    sag.push([px - nx * w, py - ny * w]);
  }
  return { orta, sol, sag, yari, L, N };
}

function yolCiz(ctx, g, ox = 0, oy = 0) {
  ctx.beginPath();
  ctx.moveTo(g.sol[0][0] + ox, g.sol[0][1] + oy);
  for (let i = 1; i <= g.N; i++) ctx.lineTo(g.sol[i][0] + ox, g.sol[i][1] + oy);
  for (let i = g.N; i >= 0; i--) ctx.lineTo(g.sag[i][0] + ox, g.sag[i][1] + oy);
  ctx.closePath();
}

// kolun üstünde (t boyunca, s yana: -1 sağ kenar, +1 sol kenar) bir nokta
function nokta(g, t, s) {
  const f = Math.max(0, Math.min(g.N, t * g.N));
  const i = Math.min(g.N - 1, Math.floor(f));
  const k = f - i;
  const a = g.orta[i];
  const b = g.orta[i + 1];
  const w = g.yari[i] * (1 - k) + g.yari[i + 1] * k;
  const nx = a[2] * (1 - k) + b[2] * k;
  const ny = a[3] * (1 - k) + b[3] * k;
  return [a[0] * (1 - k) + b[0] * k + nx * w * s, a[1] * (1 - k) + b[1] * k + ny * w * s];
}

// Kolun gölgesi (elin gölgesiyle aynı uzaklıkta)
export function kolGolgesi(ctx, { W, C, bw, u, renk, gx, gy }) {
  const g = kolGeometrisi(W, C, bw, u, tohumlar(renk)[0] - 0.5);
  yolCiz(ctx, g, gx, gy);
  ctx.fillStyle = '#000';
  ctx.fill();
}

// isik: ekranda ışığın geldiği yön (birim vektör)
export function kolCiz(ctx, { W, C, bw, u, renk, isik }) {
  const r = tohumlar(renk);
  const g = kolGeometrisi(W, C, bw, u, r[0] - 0.5);
  // hangi yan aydınlık: kenar normali ışığa bakan yan
  const m = g.orta[Math.floor(g.N / 3)];
  const isikYan = m[2] * isik[0] + m[3] * isik[1] > 0 ? 1 : -1;
  const genMax = g.yari[Math.floor(g.N / 3)];
  const ax = m[0] + m[2] * genMax * isikYan;
  const ay = m[1] + m[3] * genMax * isikYan;
  const kx = m[0] - m[2] * genMax * isikYan;
  const ky = m[1] - m[3] * genMax * isikYan;

  // dolgu: yanlara doğru mat gölge (yuvarlak kumaş), parlak şerit yok
  const grad = ctx.createLinearGradient(ax, ay, kx, ky);
  grad.addColorStop(0, mat(renk, 1.12));
  grad.addColorStop(0.35, mat(renk, 1.0));
  grad.addColorStop(0.8, mat(renk, 0.8));
  grad.addColorStop(1, mat(renk, 0.66));
  yolCiz(ctx, g);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  yolCiz(ctx, g);
  ctx.clip();
  ctx.lineCap = 'round';
  const golgeRenk = 'rgba(30,18,12,0.26)';
  const isikRenk = 'rgba(255,255,255,0.13)';
  const cizgi = (pts, renkK, kal) => {
    ctx.strokeStyle = renkK;
    ctx.lineWidth = kal;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 3) ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    else for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  };
  const kal = Math.max(0.9, bw * 0.045);
  // bileğin üstünde toplanan kumaşın çapraz (sarmal) kıvrımları: kısa, kenardan içeri, aralıkları farklı
  const toplanma = Math.min(0.4, (0.8 * u) / g.L);
  for (let k = 0; k < 3; k++) {
    const t0 = toplanma * (0.15 + k * 0.3 + (r[1 + k] - 0.5) * 0.12);
    const egim = toplanma * (0.1 + r[5 + k] * 0.12);
    const yon = (r[4 + k] > 0.5 ? 1 : -1) * (k % 2 ? 1 : -1);
    const ic = 0.05 + r[8 + (k % 3)] * 0.35; // kıvrım kenardan bu kadar içeri girer
    const bas = nokta(g, t0, -1.05 * yon);
    const ort = nokta(g, t0 + egim * 0.45, -0.35 * yon);
    const son = nokta(g, t0 + egim, ic * yon);
    cizgi([bas, ort, son], golgeRenk, kal);
    // kıvrımın ışık alan sırtı, hemen bilek tarafında
    const kay = toplanma * 0.05;
    cizgi([nokta(g, t0 - kay, -1.0 * yon), nokta(g, t0 + egim * 0.45 - kay, -0.4 * yon), nokta(g, t0 + egim * 0.8 - kay, (ic - 0.15) * yon)], isikRenk, kal * 1.3);
  }
  // ön kolun boyunca uzun boru kıvrımları
  for (let k = 0; k < 2; k++) {
    const s = (k ? -1 : 1) * (0.25 + r[9 + k] * 0.25);
    const t0 = toplanma * 1.1;
    const t1 = Math.min(1, t0 + 0.35 + r[11] * 0.25);
    cizgi([nokta(g, t0, s), nokta(g, (t0 + t1) / 2, s * 1.12), nokta(g, t1, s * 0.9)], 'rgba(30,18,12,0.18)', kal);
  }
  ctx.restore();

  // dış çizgi: elinkiyle aynı renk ve kalınlıkta
  yolCiz(ctx, g);
  ctx.strokeStyle = CIZGI;
  ctx.lineWidth = Math.max(0.9, bw * 0.035);
  ctx.lineJoin = 'round';
  ctx.stroke();
}

// Örgü manşet: bileğin kesik ucunu örter. B: bilek noktası, d: kolun yönü (bilekten kenara, birim)
export function mansetCiz(ctx, { B, d, bw, renk, isik }) {
  const n = [-d[1], d[0]];
  const y = bw * 0.55; // yarı genişlik: bilekten biraz geniş
  const a0 = bw * 0.06; // ele yakın kenar
  const a1 = bw * 0.44; // kola yakın kenar
  const egri = bw * 0.07; // uçların eğriliği (silindir görünsün)
  const p = (a, s) => [B[0] + d[0] * a + n[0] * y * s, B[1] + d[1] * a + n[1] * y * s];
  const yol = () => {
    ctx.beginPath();
    const s1 = p(a0, 1);
    const s2 = p(a0, -1);
    const k1 = p(a0 - egri, 0);
    ctx.moveTo(s1[0], s1[1]);
    ctx.quadraticCurveTo(k1[0], k1[1], s2[0], s2[1]);
    const t2 = p(a1, -1);
    ctx.lineTo(t2[0], t2[1]);
    const k2 = p(a1 - egri, 0);
    const t1 = p(a1, 1);
    ctx.quadraticCurveTo(k2[0], k2[1], t1[0], t1[1]);
    ctx.closePath();
  };
  const isikYan = n[0] * isik[0] + n[1] * isik[1] > 0 ? 1 : -1;
  const ua = p((a0 + a1) / 2, isikYan);
  const ub = p((a0 + a1) / 2, -isikYan);
  const grad = ctx.createLinearGradient(ua[0], ua[1], ub[0], ub[1]);
  grad.addColorStop(0, mat(renk, 1.02));
  grad.addColorStop(0.4, mat(renk, 0.92));
  grad.addColorStop(1, mat(renk, 0.66));
  yol();
  ctx.fillStyle = grad;
  ctx.fill();
  // ribana: kola paralel kısa çizgiler
  ctx.save();
  yol();
  ctx.clip();
  ctx.strokeStyle = 'rgba(30,18,12,0.28)';
  ctx.lineWidth = Math.max(0.7, bw * 0.03);
  const adet = 9;
  for (let i = 1; i < adet; i++) {
    const s = -1 + (2 * i) / adet;
    // silindirde yanlara doğru çizgiler sıklaşır
    const ss = Math.sin((s * Math.PI) / 2);
    const e = egri * (1 - ss * ss);
    const q0 = p(a0 - e, ss);
    const q1 = p(a1 - e, ss);
    ctx.beginPath();
    ctx.moveTo(q0[0], q0[1]);
    ctx.lineTo(q1[0], q1[1]);
    ctx.stroke();
  }
  ctx.restore();
  yol();
  ctx.strokeStyle = CIZGI;
  ctx.lineWidth = Math.max(0.9, bw * 0.035);
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function lxGolge(isik, aci) {
  return isik[0] * Math.cos(-aci) - isik[1] * Math.sin(-aci);
}
function lyGolge(isik, aci) {
  return isik[0] * Math.sin(-aci) + isik[1] * Math.cos(-aci);
}

// Kolda saklı parça: kazağın kolunda bir kabarıklık. B: bilek noktası, d: kolun yönü (bilekten kenara),
// bw: bilek genişliği. Kabarıklık manşetin biraz gerisinde, kolun ışığa bakmayan yanında.
export function kabariklikCiz(ctx, { B, d, bw, renk, isik }) {
  const n = [-d[1], d[0]];
  const yan = n[0] * isik[0] + n[1] * isik[1] > 0 ? -1 : 1;
  const cx = B[0] + d[0] * bw * 1.25 + n[0] * bw * 0.22 * yan;
  const cy = B[1] + d[1] * bw * 1.25 + n[1] * bw * 0.22 * yan;
  const aci = Math.atan2(d[1], d[0]);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(aci);
  // ışık yönü kabarıklığın üstünde
  const lx = isik[0] * Math.cos(-aci) - isik[1] * Math.sin(-aci);
  const ly = isik[0] * Math.sin(-aci) + isik[1] * Math.cos(-aci);
  const rx = bw * 0.56;
  const ry = bw * 0.36;
  // altında kısa gölge (kabarıklık kolun üstünden yükselir)
  ctx.save();
  ctx.fillStyle = 'rgba(30,18,12,0.28)';
  ctx.beginPath();
  ctx.ellipse(-lxGolge(isik, aci) * rx * 0.18, -lyGolge(isik, aci) * ry * 0.25, rx * 1.02, ry * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const grad = ctx.createRadialGradient(lx * rx * 0.5, ly * ry * 0.5, ry * 0.15, 0, 0, rx);
  grad.addColorStop(0, mat(renk, 1.12));
  grad.addColorStop(0.6, mat(renk, 0.95));
  grad.addColorStop(1, mat(renk, 0.72));
  ctx.beginPath();
  // köşeli bir şey içerde: yuvarlatılmış dörtgene yakın şişlik
  const k = 0.78;
  ctx.moveTo(-rx, 0);
  ctx.bezierCurveTo(-rx, -ry * k * 1.6, -rx * k, -ry, 0, -ry);
  ctx.bezierCurveTo(rx * k, -ry, rx, -ry * k * 1.6, rx, 0);
  ctx.bezierCurveTo(rx, ry * k * 1.6, rx * k, ry, 0, ry);
  ctx.bezierCurveTo(-rx * k, ry, -rx, ry * k * 1.6, -rx, 0);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,40,30,0.55)';
  ctx.lineWidth = Math.max(0.8, bw * 0.03);
  ctx.stroke();
  // kumaşın gerildiği iki kısa çizgi
  ctx.strokeStyle = 'rgba(40,24,16,0.35)';
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * rx * 0.95, -ry * 0.2);
    ctx.quadraticCurveTo(s * rx * 1.25, 0, s * rx * 1.05, ry * 0.35);
    ctx.stroke();
  }
  ctx.restore();
}
