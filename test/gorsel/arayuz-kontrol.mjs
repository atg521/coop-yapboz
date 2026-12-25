// Gerçek tarayıcıda düğmelerin görünürlüğü ve üst üste binmeler (giriş, lobi, oyun; deneme modunda
// el ayarları açık, tuşlar açık, durdurulmuş). Birkaç ekran boyu. Çıktı: test/cikti/arayuz-*.png ve özet.
// Çalıştırma: CHROMIUM_MODULLERI=/yol/node_modules node test/gorsel/arayuz-kontrol.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const moduller = process.env.CHROMIUM_MODULLERI || '/tmp/pw/node_modules';
if (!fs.existsSync(path.join(moduller, 'puppeteer-core'))) {
  console.log('atlandı: puppeteer-core bulunamadı');
  process.exit(0);
}
const gerek = createRequire(path.join(moduller, 'x.js'));
const puppeteer = (await import(gerek.resolve('puppeteer-core'))).default;
const chromium = (await import(gerek.resolve('@sparticuz/chromium'))).default;
const cikti = path.join(kok, 'test/cikti');
fs.mkdirSync(cikti, { recursive: true });
const tip = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json', '.svg': 'image/svg+xml' };
const sunucu = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(kok, p);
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
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

// görünen her düğme ve alan: ekranda mı, ortası başka bir şeyin altında mı, başka bir düğmeyle çakışıyor mu
const yokla = () => {
  const els = [...document.querySelectorAll('button, input, select, a, textarea')].filter((e) => {
    if (e.closest('[hidden]') || e.closest('dialog:not([open])')) return false;
    const st = getComputedStyle(e);
    if (st.display === 'none' || st.visibility === 'hidden') return false;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  const ad = (e) => e.id || e.dataset.n || e.dataset.k || e.dataset.d || (e.textContent || '').trim().slice(0, 18) || e.tagName;
  const sorun = [];
  const W = innerWidth;
  const H = innerHeight;
  // kaydırılabilir panelde kaydırma dışında kalan (görünmeyen) alanlar çakışma sayılmaz
  const panelde = (e, r) => {
    const kap = e.closest('.el-ayar-paneli');
    if (!kap) return true;
    const kr = kap.getBoundingClientRect();
    return r.bottom <= kr.bottom + 1 && r.top >= kr.top - 1;
  };
  const kutular = els.map((e) => ({ e, r: e.getBoundingClientRect() })).filter(({ e, r }) => panelde(e, r));
  for (const { e, r } of kutular) {
    // kaydırılabilir panelin içindeki alan kaydırınca görünür: onu panelin kutusuyla yokla
    const kap = e.closest('.el-ayar-paneli');
    if (r.right > W + 1 || r.bottom > H + 1 || r.left < -1 || r.top < -1) {
      if (!kap) sorun.push(`ekran dışında: ${ad(e)}`);
      continue;
    }
    if (kap) {
      const kr = kap.getBoundingClientRect();
      if (r.bottom > kr.bottom || r.top < kr.top) continue;
    }
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const ust = document.elementFromPoint(x, y);
    if (ust && ust !== e && !e.contains(ust) && !(e.tagName === 'INPUT' && ust.tagName === 'LABEL' && ust.contains(e))) sorun.push(`örtülüyor: ${ad(e)} <- ${ust.id || ust.className || ust.tagName}`);
  }
  for (let i = 0; i < kutular.length; i++)
    for (let j = i + 1; j < kutular.length; j++) {
      const a = kutular[i].r;
      const b = kutular[j].r;
      const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 2 && oy > 2) sorun.push(`çakışma: ${ad(kutular[i].e)} / ${ad(kutular[j].e)}`);
    }
  return { sayi: els.length, sorun };
};

const sonuc = {};
for (const [w, h] of [[1920, 1080], [1366, 768], [1280, 720], [1024, 700]]) {
  const sayfa = await tarayici.newPage();
  await sayfa.setViewport({ width: w, height: h });
  const hatalar = [];
  sayfa.on('pageerror', (e) => hatalar.push(e.message));
  const kayit = async (ad) => {
    await bekle(400);
    sonuc[`${w}x${h} ${ad}`] = await sayfa.evaluate(yokla);
    await sayfa.screenshot({ path: path.join(cikti, `arayuz-${w}x${h}-${ad}.png`) });
  };
  await sayfa.goto(`http://127.0.0.1:${port}/`);
  await bekle(800);
  await kayit('giris');
  await sayfa.goto(`http://127.0.0.1:${port}/#deneme`);
  await sayfa.reload();
  await sayfa.waitForFunction(() => window.__yapboz && window.__yapboz.oyun && window.__yapboz.oyun.sahne.canli, { timeout: 15000 });
  await kayit('deneme');
  await sayfa.click('#de-ayar');
  await kayit('el-ayarlari');
  await sayfa.click('#d-tuslar');
  await kayit('tuslar');
  await sayfa.click('#d-tuslar');
  await sayfa.click('#d-durdur');
  await kayit('durdu');
  sonuc[`${w}x${h} hatalar`] = hatalar;
  await sayfa.close();
}
fs.writeFileSync(path.join(cikti, 'arayuz-ozet.json'), JSON.stringify(sonuc, null, 1));
for (const [k, v] of Object.entries(sonuc)) if (Array.isArray(v) ? v.length : v.sorun.length) console.log(k, Array.isArray(v) ? v : v.sorun);
console.log('bitti');
await tarayici.close();
sunucu.close();
