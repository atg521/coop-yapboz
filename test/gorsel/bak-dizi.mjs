// Bak ne buldum, deneme modunda gerçek tarayıcıda: parça tutarken boşluk tuşuna basılı tutunca el ve parça
// büyür, bırakınca iner, parça tutulduğu yerde kalır. İkinci el de kaldırır (düğme). Telefonda ikinci parmağı
// basılı tutmak kaldırır, kısa dokunmak döndürür. Çıktı: test/cikti/bak-*.png
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const moduller = process.env.CHROMIUM_MODULLERI || '/tmp/pw/node_modules';
if (!fs.existsSync(path.join(moduller, 'puppeteer-core'))) {
  console.log('atlandı: puppeteer-core bulunamadı (' + moduller + ')');
  process.exit(0);
}
const gerek = createRequire(path.join(moduller, 'x.js'));
const puppeteer = (await import(gerek.resolve('puppeteer-core'))).default;
const chromium = (await import(gerek.resolve('@sparticuz/chromium'))).default;
const cikti = path.join(kok, 'test/cikti');
fs.mkdirSync(cikti, { recursive: true });

const tip = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json', '.svg': 'image/svg+xml', '.webm': 'video/webm', '.mp4': 'video/mp4' };
const sunucu = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(kok, p);
  if (!f.startsWith(kok)) return r.end();
  fs.readFile(f, (e, b) => {
    if (e) {
      r.writeHead(404);
      return r.end();
    }
    r.writeHead(200, { 'content-type': tip[path.extname(f)] || 'application/octet-stream' });
    r.end(b);
  });
});
await new Promise((ok) => sunucu.listen(0, '127.0.0.1', ok));
const port = sunucu.address().port;
const tarayici = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], headless: true });
const sayfa = await tarayici.newPage();
await sayfa.setViewport({ width: 1200, height: 760, deviceScaleFactor: 2, hasTouch: true });
const hatalar = [];
sayfa.on('pageerror', (e) => hatalar.push(e.message));
sayfa.on('console', (m) => m.type() === 'error' && hatalar.push(m.text()));
await sayfa.goto(`http://127.0.0.1:${port}/#deneme`);
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
await sayfa.waitForFunction(() => window.__yapboz && window.__yapboz.oyun && window.__yapboz.oyun.sahne.canli, { timeout: 15000 });
await bekle(1500);



const sonuc = {};
await sayfa.evaluate(() => window.__yapboz.oyun.yakinlastir(1.8, 700, 300));
await bekle(400);
// masada gevşek tek parça: ekrandaki yeri
const parcaBul = () => sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const d = o.oda.durum;
  const yb = d.yapboz;
  for (const [gid, g] of Object.entries(d.gruplar)) {
    if (g.o || g.t !== null || g.p.length !== 1) continue;
    const pid = g.p[0];
    const a = g.a || 0;
    const cx = (pid % yb.sutun) * yb.pw + yb.pw / 2;
    const cy = Math.floor(pid / yb.sutun) * yb.ph + yb.ph / 2;
    const [rx, ry] = [[cx, cy], [-cy, cx], [-cx, -cy], [cy, -cx]][((a % 4) + 4) % 4];
    const sx = (g.x + rx) * o.kam.k + o.kam.ox;
    const sy = (g.y + ry) * o.kam.k + o.kam.oy;
    if (sx > 520 && sx < 1100 && sy > 120 && sy < 480) return { gid: Number(gid), sx, sy };
  }
  return null;
});
const p = await parcaBul();
sonuc.parca = p;
await sayfa.mouse.move(p.sx, p.sy);
await bekle(200);
await sayfa.mouse.down();
await bekle(80);
for (let i = 1; i <= 10; i++) {
  await sayfa.mouse.move(p.sx + i * 4, p.sy - i * 2);
  await bekle(16);
}
await bekle(500);
const bilgi = () => sayfa.evaluate(() => {
  const o = window.__yapboz.oyun;
  const ot = o.oda.oturum;
  const kd = o.sahne.kaldirma || new Map();
  const ben = [...kd.entries()].map(([k, v]) => [k, +(v.k || 0).toFixed(2)]);
  const g = ot.tutma && o.oda.durum.gruplar[ot.tutma.g];
  return { tutma: ot.tutma && ot.tutma.g, poz: (o.sonEller || []).map((e) => e.poz), kaldirma: ben, el: { x: +ot.el.x.toFixed(1), y: +ot.el.y.toFixed(1) } };
});
const kirp = async (ad) => {
  await sayfa.screenshot({ path: path.join(cikti, `bak-${ad}.png`), clip: { x: p.sx - 220, y: p.sy - 230, width: 440, height: 420 } });
};
sonuc.once = await bilgi();
await kirp('1-tutuyor');
await sayfa.keyboard.down(' ');
await bekle(500);
sonuc.kaldirdi = await bilgi();
await kirp('2-kaldirdi');
await sayfa.keyboard.up(' ');
await bekle(500);
sonuc.indi = await bilgi();
await kirp('3-indi');
await sayfa.mouse.up();
await bekle(500);
// ikinci el kaldırır
await sayfa.keyboard.press('2');
await bekle(2500);
await sayfa.click('#de-kaldir');
await bekle(600);
sonuc.ikinci = await bilgi();
const ik = await sayfa.evaluate(() => (window.__yapboz.oyun.sonEller || []).find((e) => e.oid === 'deneme-el'));
await sayfa.screenshot({ path: path.join(cikti, 'bak-4-ikinci.png'), clip: { x: Math.max(0, ik.x - 220), y: Math.max(0, ik.y - 230), width: 440, height: 420 } });
await sayfa.click('#de-kaldir');
await bekle(400);
await sayfa.keyboard.press('3');
await bekle(600);
// dokunmatik: bir parmakla tut, ikinci parmağı basılı tut (kaldırır), sonra kısa dokun (döndürür)
const cdp = await sayfa.createCDPSession();
await sayfa.evaluate(() => { window.__pe = []; for (const t of ['pointerdown', 'pointerup', 'pointercancel']) document.getElementById('tuval').addEventListener(t, (e) => window.__pe.push(t + ':' + e.pointerId), true); });
const p2 = await parcaBul();
const dokun = (tur, noktalar) => cdp.send('Input.dispatchTouchEvent', { type: tur, touchPoints: noktalar.map((n, i) => ({ x: n[0], y: n[1], id: n[2] ?? i })) });
await dokun('touchStart', [[p2.sx, p2.sy, 1]]);
await bekle(80);
for (let i = 1; i <= 8; i++) {
  await dokun('touchMove', [[p2.sx + i * 4, p2.sy, 1]]);
  await bekle(16);
}
await bekle(400);
sonuc.dokunTut = await bilgi();
const a0 = await sayfa.evaluate((g) => window.__yapboz.oyun.oda.durum.gruplar[g].a, p2.gid);
await dokun('touchStart', [[p2.sx + 32, p2.sy, 1], [p2.sx + 200, p2.sy + 120, 2]]);
await bekle(700);
sonuc.dokunKaldir = await bilgi();
await dokun('touchEnd', [[p2.sx + 200, p2.sy + 120, 2]]);
await bekle(500);
sonuc.dokunIndi = await bilgi();
sonuc.pe = await sayfa.evaluate(() => window.__pe.join(' '));
await dokun('touchStart', [[p2.sx + 32, p2.sy, 1], [p2.sx + 200, p2.sy + 120, 2]]);
await bekle(90);
await dokun('touchEnd', [[p2.sx + 200, p2.sy + 120, 2]]);
await bekle(500);
const a1 = await sayfa.evaluate((g) => window.__yapboz.oyun.oda.durum.gruplar[g].a, p2.gid);
sonuc.kisaDokunDondurdu = a1 !== a0;
await dokun('touchEnd', []);
await bekle(300);
console.log('sonuc', JSON.stringify(sonuc));
console.log('hatalar:', hatalar.length ? hatalar.join(' | ') : 'yok');
await tarayici.close();
sunucu.close();
