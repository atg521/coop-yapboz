// Canlı elin ekran kartında (WebGL) çizimi: deri (eklemlere göre bükülen köşeler) ekran kartında
// hesaplanır. Üç geçiş: masadaki gölge (ışık yönünde masaya düşen biçim), dış çizgi (biraz şişirilmiş
// arka yüzler), el. Bilekte oyuncu renginde örgü manşet. Sonuç küçük bir tuvale çizilir, sonra
// oyunun 2D tuvaline konur.

import { YUZUKLER } from './yuzuk.js';

const KS = `
attribute vec3 aP; attribute vec3 aN; attribute vec4 aJ; attribute vec4 aW; attribute float aU;
uniform mat4 uE[25]; uniform mat4 uM; uniform vec2 uBoy; uniform float uMod; uniform float uDis; uniform vec2 uGolge;
varying vec3 vN; varying float vU;
void main() {
  mat4 sk = aW.x * uE[int(aJ.x)] + aW.y * uE[int(aJ.y)] + aW.z * uE[int(aJ.z)] + aW.w * uE[int(aJ.w)];
  vec4 p = uM * (sk * vec4(aP, 1.0));
  vec3 n = normalize((uM * (sk * vec4(aN, 0.0))).xyz);
  vN = n; vU = aU;
  float d;
  if (uMod < 0.5) { p.xy += p.z * uGolge; d = 0.9; }
  else {
    if (uMod < 1.5) p.xyz += n * uDis;
    d = -p.z / (uBoy.x * 2.0);
  }
  gl_Position = vec4(p.x / uBoy.x * 2.0 - 1.0, 1.0 - p.y / uBoy.y * 2.0, d, 1.0);
}`;
const PS = `
precision highp float;
varying vec3 vN; varying float vU;
uniform float uMod; uniform vec3 uRenk; uniform vec3 uIsik; uniform float uSerit; uniform float uGolgeA; uniform vec3 uParlak; uniform vec3 uCizgi;
void main() {
  if (uMod < 0.5) { gl_FragColor = vec4(0.0, 0.0, 0.0, uGolgeA); return; }
  if (uMod < 1.5) { gl_FragColor = vec4(uCizgi, 1.0); return; }
  vec3 n = normalize(vN);
  if (uMod > 2.5) {
    // metal (yüzük): koyu taban, ışığa bakan yerde parlak bir leke, kenara doğru koyulaşır
    vec3 h = normalize(uIsik + vec3(0.0, 0.0, 1.0));
    float dif = max(0.0, dot(n, uIsik));
    float sp = pow(max(0.0, dot(n, h)), 36.0);
    float kenar = pow(1.0 - max(0.0, n.z), 2.0);
    vec3 c = uRenk * (0.35 + 0.55 * dif) * (1.0 - 0.35 * kenar) + uParlak * sp * 0.9;
    gl_FragColor = vec4(min(c, vec3(1.0)), 1.0);
    return;
  }
  float l = 0.42 + 0.58 * max(0.0, dot(n, uIsik) * 0.75 + 0.25);
  vec3 c = uRenk * l;
  if (uSerit > 0.5) c *= 0.84 + 0.16 * step(0.5, fract(vU * 14.0));
  gl_FragColor = vec4(c, 1.0);
}`;

const TEN = [238 / 255, 196 / 255, 168 / 255];
const ISIK = (() => {
  const l = [-0.4, -0.35, 0.85];
  const n = Math.hypot(...l);
  return l.map((v) => v / n);
})();

function renkDiz(hex) {
  const h = (hex || '#3f7fbf').replace('#', '');
  const v = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

// Manşet (bilekte oyuncu renginde örgü): kapalı. "Sadece el" kararı; kimin eli olduğunu elin dış çizgisinin
// rengi gösterir. Kodu duruyor.
const MANSET = false;

// elin dış çizgisi: oyuncunun rengi, deriden ayrılsın diye koyulaştırılmış
export function cizgiRengi(renk) {
  const r = renkDiz(renk);
  return r.map((v) => v * 0.62);
}

// bileği saran manşet: bileğin kesitinden biraz geniş, kola doğru açılan örgü bir boru
export function mansetYap(model) {
  const { konum } = model;
  const ad = (n) => model.adlar.indexOf(n);
  const W = model.dinlenme[model.bilek].slice(12, 15);
  const K = model.dinlenme[ad('middle-finger-phalanx-proximal')].slice(12, 15);
  let d = [W[0] - K[0], W[1] - K[1], W[2] - K[2]];
  const dl = Math.hypot(...d);
  d = d.map((v) => v / dl);
  let e1 = [1 - d[0] * d[0], -d[0] * d[1], -d[0] * d[2]];
  const el = Math.hypot(...e1);
  e1 = e1.map((v) => v / el);
  const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
  const nokta = (i) => [konum[i * 3] - W[0], konum[i * 3 + 1] - W[1], konum[i * 3 + 2] - W[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let tEn = -Infinity;
  const n = konum.length / 3;
  for (let i = 0; i < n; i++) tEn = Math.max(tEn, dot(nokta(i), d));
  // kesit: kol ucuna yakın dilim
  const tk = tEn - 0.012;
  let a1 = Infinity, b1 = -Infinity, a2 = Infinity, b2 = -Infinity;
  for (let i = 0; i < n; i++) {
    const p = nokta(i);
    if (Math.abs(dot(p, d) - tk) > 0.006) continue;
    const x = dot(p, e1);
    const y = dot(p, e2);
    a1 = Math.min(a1, x); b1 = Math.max(b1, x); a2 = Math.min(a2, y); b2 = Math.max(b2, y);
  }
  const c1 = (a1 + b1) / 2, c2 = (a2 + b2) / 2, r1 = (b1 - a1) / 2, r2 = (b2 - a2) / 2;
  const N = 28;
  const halkalar = [
    [tEn - 0.026, 1.1],
    [tEn - 0.02, 1.14],
    [tEn + 0.006, 1.17],
    [tEn + 0.014, 1.2],
  ];
  const P = [], No = [], U = [], I = [];
  for (const [t, k] of halkalar) {
    for (let j = 0; j <= N; j++) {
      const a = (j / N) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const x = c1 + ca * r1 * k;
      const y = c2 + sa * r2 * k;
      for (let q = 0; q < 3; q++) P.push(W[q] + d[q] * t + e1[q] * x + e2[q] * y);
      // elips normali
      let nx = ca / r1, ny = sa / r2;
      const nl = Math.hypot(nx, ny);
      nx /= nl; ny /= nl;
      for (let q = 0; q < 3; q++) No.push(e1[q] * nx + e2[q] * ny);
      U.push(j / N);
    }
  }
  const sat = N + 1;
  for (let h = 0; h < halkalar.length - 1; h++)
    for (let j = 0; j < N; j++) {
      const a = h * sat + j, b = a + 1, c = a + sat, e = c + 1;
      I.push(a, b, c, b, e, c);
    }
  // kol tarafındaki ağız: kapak
  const merkez = P.length / 3;
  const [tS, kS] = halkalar[halkalar.length - 1];
  for (let q = 0; q < 3; q++) P.push(W[q] + d[q] * tS + e1[q] * c1 + e2[q] * c2);
  for (let q = 0; q < 3; q++) No.push(d[q]);
  U.push(0);
  const son = (halkalar.length - 1) * sat;
  for (let j = 0; j < N; j++) I.push(merkez, son + j + 1, son + j);
  void kS;
  const nv = P.length / 3;
  const J = new Float32Array(nv * 4);
  const Wt = new Float32Array(nv * 4);
  for (let i = 0; i < nv; i++) {
    J[i * 4] = model.bilek;
    Wt[i * 4] = 1;
  }
  return { P: new Float32Array(P), N: new Float32Array(No), J, W: Wt, U: new Float32Array(U), I: new Uint16Array(I) };
}

export class CanliElCizici {
  constructor(model, yuzuk = null) {
    this.model = model;
    this.hazir = false;
    if (typeof document === 'undefined') return;
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: true, alpha: true });
    if (!gl) return;
    this.tuval = c;
    this.gl = gl;
    c.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.hazir = false;
    });
    const sh = (tur, kod) => {
      const s = gl.createShader(tur);
      gl.shaderSource(s, kod);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, KS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, PS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    this.pr = pr;
    this.yer = {};
    for (const a of ['aP', 'aN', 'aJ', 'aW', 'aU']) this.yer[a] = gl.getAttribLocation(pr, a);
    for (const u of ['uE', 'uM', 'uBoy', 'uMod', 'uDis', 'uGolge', 'uRenk', 'uIsik', 'uSerit', 'uGolgeA', 'uParlak', 'uCizgi']) this.yer[u] = gl.getUniformLocation(pr, u);
    const nv = model.konum.length / 3;
    const ust = (veri) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, veri, gl.STATIC_DRAW);
      return b;
    };
    const indis = (veri) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, veri, gl.STATIC_DRAW);
      return b;
    };
    this.el = {
      P: ust(model.konum),
      N: ust(model.normal),
      J: ust(Float32Array.from(model.eklem)),
      W: ust(model.agirlik),
      U: ust(new Float32Array(nv)),
      I: indis(model.indis instanceof Uint16Array ? model.indis : Uint16Array.from(model.indis)),
      n: model.indis.length,
    };
    const m = mansetYap(model);
    this.manset = { P: ust(m.P), N: ust(m.N), J: ust(m.J), W: ust(m.W), U: ust(m.U), I: indis(m.I), n: m.I.length };
    this.yuzuk = yuzuk ? { P: ust(yuzuk.P), N: ust(yuzuk.N), J: ust(yuzuk.J), W: ust(yuzuk.W), U: ust(yuzuk.U), I: indis(yuzuk.I), n: yuzuk.I.length } : null;
    this.hazir = !gl.isContextLost();
  }

  baglaOrgu(o) {
    const gl = this.gl;
    const bag = (b, a, n) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(this.yer[a]);
      gl.vertexAttribPointer(this.yer[a], n, gl.FLOAT, false, 0, 0);
    };
    bag(o.P, 'aP', 3);
    bag(o.N, 'aN', 3);
    bag(o.J, 'aJ', 4);
    bag(o.W, 'aW', 4);
    bag(o.U, 'aU', 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.I);
  }

  // ctx: oyunun 2D tuvali; d: elDonusumu sonucu; x, y: ucun ekrandaki yeri; u: el boyu
  ciz(ctx, d, { x, y, u, renk, saydam = 1, golge = 1, yuzuk = null }) {
    if (!this.hazir) return false;
    const gl = this.gl;
    const dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
    const S = Math.ceil(u * 3.4);
    const W = Math.min(1024, Math.ceil(S * dpr));
    const k = W / S;
    if (this.tuval.width !== W) {
      this.tuval.width = W;
      this.tuval.height = W;
    }
    gl.viewport(0, 0, W, W);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.pr);
    // ucun çevresindeki px -> bu tuvalin px'i
    const D = [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, W / 2, W / 2, 0, 1];
    const yz = yuzuk && this.yuzuk && YUZUKLER[yuzuk] ? YUZUKLER[yuzuk] : null;
    const uM = carp4(D, d.uM);
    gl.uniformMatrix4fv(this.yer.uM, false, new Float32Array(uM));
    const E = new Float32Array(25 * 16);
    for (let i = 0; i < d.eklemMat.length && i < 25; i++) E.set(d.eklemMat[i], i * 16);
    gl.uniformMatrix4fv(this.yer.uE, false, E);
    gl.uniform2f(this.yer.uBoy, W, W);
    gl.uniform3f(this.yer.uIsik, ISIK[0], ISIK[1], ISIK[2]);
    gl.uniform2f(this.yer.uGolge, (-0.6 * ISIK[0]) / ISIK[2], (-0.6 * ISIK[1]) / ISIK[2]);
    gl.uniform1f(this.yer.uDis, Math.max(1.1, u * 0.022) * k);
    const cz = cizgiRengi(renk);
    gl.uniform3f(this.yer.uCizgi, cz[0], cz[1], cz[2]);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    // 1) gölge: her piksel bir kez (sabit derinlik)
    if (golge > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.CULL_FACE);
      gl.uniform1f(this.yer.uMod, 0);
      gl.uniform1f(this.yer.uGolgeA, 0.2 * golge);
      this.baglaOrgu(this.el);
      gl.drawElements(gl.TRIANGLES, this.el.n, gl.UNSIGNED_SHORT, 0);
      if (MANSET) {
        this.baglaOrgu(this.manset);
        gl.drawElements(gl.TRIANGLES, this.manset.n, gl.UNSIGNED_SHORT, 0);
      }
      if (yz) {
        this.baglaOrgu(this.yuzuk);
        gl.drawElements(gl.TRIANGLES, this.yuzuk.n, gl.UNSIGNED_SHORT, 0);
      }
      gl.disable(gl.BLEND);
      gl.clear(gl.DEPTH_BUFFER_BIT);
    }
    // 2) dış çizgi: ön yüzleri at, şişirilmiş arka yüzler el boyunca ince bir kenar bırakır
    gl.enable(gl.CULL_FACE);
    gl.cullFace(CIZGI_AT);
    gl.uniform1f(this.yer.uMod, 1);
    this.baglaOrgu(this.el);
    gl.drawElements(gl.TRIANGLES, this.el.n, gl.UNSIGNED_SHORT, 0);
    if (MANSET) {
      this.baglaOrgu(this.manset);
      gl.drawElements(gl.TRIANGLES, this.manset.n, gl.UNSIGNED_SHORT, 0);
    }
    // yüzüğün dış çizgisi yok: ince bantta çizgi, bandın parmağın arkasındaki yarısını derinin üstüne taşırıyordu
    // 3) el ve manşet
    gl.cullFace(CIZGI_AT === gl.FRONT ? gl.BACK : gl.FRONT);
    gl.uniform1f(this.yer.uMod, 2);
    gl.uniform3f(this.yer.uRenk, TEN[0], TEN[1], TEN[2]);
    gl.uniform1f(this.yer.uSerit, 0);
    this.baglaOrgu(this.el);
    gl.drawElements(gl.TRIANGLES, this.el.n, gl.UNSIGNED_SHORT, 0);
    if (MANSET) {
      const r = renkDiz(renk);
      gl.uniform3f(this.yer.uRenk, r[0], r[1], r[2]);
      gl.uniform1f(this.yer.uSerit, 1);
      this.baglaOrgu(this.manset);
      gl.drawElements(gl.TRIANGLES, this.manset.n, gl.UNSIGNED_SHORT, 0);
    }
    if (yz) {
      gl.uniform1f(this.yer.uMod, 3);
      gl.uniform1f(this.yer.uSerit, 0);
      gl.uniform3f(this.yer.uRenk, yz.taban[0], yz.taban[1], yz.taban[2]);
      gl.uniform3f(this.yer.uParlak, yz.parlak[0], yz.parlak[1], yz.parlak[2]);
      this.baglaOrgu(this.yuzuk);
      gl.drawElements(gl.TRIANGLES, this.yuzuk.n, gl.UNSIGNED_SHORT, 0);
    }
    ctx.save();
    ctx.globalAlpha *= saydam;
    ctx.drawImage(this.tuval, x - S / 2, y - S / 2, S, S);
    ctx.restore();
    return true;
  }
}

// Birden çok eli aynı derinlik tamponunda çizer (el ele: parmaklar birbirinin arasından geçer, hangisi
// üstteyse o görünür). liste: [{ d (elDonusumu), x, y (ucun ekrandaki yeri), renk, yuzuk }]. Tuval elllerin
// ortasında, (cx, cy) çevresinde boy px kare.
CanliElCizici.prototype.cizCoklu = function (ctx, liste, { cx, cy, boy, u, saydam = 1, golge = 1 }) {
  if (!this.hazir) return false;
  const gl = this.gl;
  const dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
  const S = Math.ceil(boy);
  const W = Math.min(1600, Math.ceil(S * dpr));
  const k = W / S;
  if (this.tuval.width !== W || this.tuval.height !== W) {
    this.tuval.width = W;
    this.tuval.height = W;
  }
  gl.viewport(0, 0, W, W);
  gl.clearColor(0, 0, 0, 0);
  gl.clearDepth(1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(this.pr);
  gl.uniform2f(this.yer.uBoy, W, W);
  gl.uniform3f(this.yer.uIsik, ISIK[0], ISIK[1], ISIK[2]);
  gl.uniform2f(this.yer.uGolge, (-0.6 * ISIK[0]) / ISIK[2], (-0.6 * ISIK[1]) / ISIK[2]);
  gl.uniform1f(this.yer.uDis, Math.max(1.1, u * 0.022) * k);
  const hazirla = (e) => {
    const D = [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, W / 2 + (e.x - cx) * k, W / 2 + (e.y - cy) * k, 0, 1];
    gl.uniformMatrix4fv(this.yer.uM, false, new Float32Array(carp4(D, e.d.uM)));
    const E = new Float32Array(25 * 16);
    for (let i = 0; i < e.d.eklemMat.length && i < 25; i++) E.set(e.d.eklemMat[i], i * 16);
    gl.uniformMatrix4fv(this.yer.uE, false, E);
    const cz = cizgiRengi(e.renk);
    gl.uniform3f(this.yer.uCizgi, cz[0], cz[1], cz[2]);
  };
  const yuzukOf = (e) => (e.yuzuk && this.yuzuk && YUZUKLER[e.yuzuk] ? YUZUKLER[e.yuzuk] : null);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LESS);
  if (golge > 0) {
    // gölgeler: üst üste gelen yer bir kez koyulaşsın diye derinlik testiyle (sabit derinlik)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.CULL_FACE);
    gl.uniform1f(this.yer.uMod, 0);
    gl.uniform1f(this.yer.uGolgeA, 0.2 * golge);
    for (const e of liste) {
      hazirla(e);
      this.baglaOrgu(this.el);
      gl.drawElements(gl.TRIANGLES, this.el.n, gl.UNSIGNED_SHORT, 0);
    }
    gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);
  }
  gl.enable(gl.CULL_FACE);
  for (const e of liste) {
    hazirla(e);
    // aynalanmış elde yüzlerin dönüş yönü tersine döner
    const at = e.d.ayna ? (CIZGI_AT === gl.FRONT ? gl.BACK : gl.FRONT) : CIZGI_AT;
    gl.cullFace(at);
    gl.uniform1f(this.yer.uMod, 1);
    this.baglaOrgu(this.el);
    gl.drawElements(gl.TRIANGLES, this.el.n, gl.UNSIGNED_SHORT, 0);
    gl.cullFace(at === gl.FRONT ? gl.BACK : gl.FRONT);
    gl.uniform1f(this.yer.uMod, 2);
    gl.uniform3f(this.yer.uRenk, TEN[0], TEN[1], TEN[2]);
    gl.uniform1f(this.yer.uSerit, 0);
    gl.drawElements(gl.TRIANGLES, this.el.n, gl.UNSIGNED_SHORT, 0);
    const yz = yuzukOf(e);
    if (yz) {
      gl.uniform1f(this.yer.uMod, 3);
      gl.uniform3f(this.yer.uRenk, yz.taban[0], yz.taban[1], yz.taban[2]);
      gl.uniform3f(this.yer.uParlak, yz.parlak[0], yz.parlak[1], yz.parlak[2]);
      this.baglaOrgu(this.yuzuk);
      gl.drawElements(gl.TRIANGLES, this.yuzuk.n, gl.UNSIGNED_SHORT, 0);
    }
  }
  ctx.save();
  ctx.globalAlpha *= saydam;
  ctx.drawImage(this.tuval, cx - S / 2, cy - S / 2, S, S);
  ctx.restore();
  return true;
};

// WebGL sabitleri: FRONT 1028, BACK 1029
let CIZGI_AT = 1028;
export function cizgiYuzuAyarla(v) {
  CIZGI_AT = v;
}

function carp4(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  return o;
}
