import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// Deneme modunu gerçek tarayıcıda açar (görsel testlerin ortak başı). DOKUNMA=1: telefon görünümü.
export async function ac() {
  const kok = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const moduller = process.env.CHROMIUM_MODULLERI || '/tmp/pw/node_modules';
  if (!fs.existsSync(path.join(moduller, 'puppeteer-core'))) {
    console.log('atlandı: puppeteer-core bulunamadı (' + moduller + ')');
    return null;
  }
  const gerek = createRequire(path.join(moduller, 'x.js'));
  const puppeteer = (await import(gerek.resolve('puppeteer-core'))).default;
  const chromium = (await import(gerek.resolve('@sparticuz/chromium'))).default;
  const cikti = path.join(kok, 'test/cikti');
  fs.mkdirSync(cikti, { recursive: true });
  
  const tip = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json', '.svg': 'image/svg+xml', '.webm': 'video/webm', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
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
  await sayfa.setViewport(process.env.DOKUNMA ? { width: 390, height: 780, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { width: 1200, height: 760 });
  const hatalar = [];
  sayfa.on('pageerror', (e) => hatalar.push(e.message));
  sayfa.on('console', (m) => m.type() === 'error' && hatalar.push(m.text()));
  await sayfa.goto(`http://127.0.0.1:${port}/#deneme`);
  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
  await sayfa.waitForFunction(() => window.__yapboz && window.__yapboz.oyun && window.__yapboz.oyun.sahne.canli, { timeout: 15000 });
  await bekle(1500);
  const D = !!process.env.DOKUNMA;
  // telefonda deneme paneli masayı kapatıyor: görüntü için gizlenir (oyunda bu panel yok)
  await sayfa.addStyleTag({ content: '#deneme-paneli{display:none!important}' });
  const on = D ? 'telefon-' : '';
  const cdp = D ? await sayfa.target().createCDPSession() : null;
  const W = D ? 390 : 1200;
  const kapat = async () => {
    await tarayici.close();
    sunucu.close();
  };
  // fareyle ya da parmakla (x0,y0)'dan (x1,y1)'e n adımda, adım arası ms
  const surukle = async (x0, y0, x1, y1, n = 12, ms = 30, bas = true) => {
    if (D) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(x0), y: Math.round(y0), id: 1 }] });
      for (let i = 1; i <= n; i++) {
        await bekle(ms);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.round(x0 + ((x1 - x0) * i) / n), y: Math.round(y0 + ((y1 - y0) * i) / n), id: 1 }] });
      }
    } else {
      await sayfa.mouse.move(Math.round(x0), Math.round(y0));
      if (bas) await sayfa.mouse.down();
      for (let i = 1; i <= n; i++) {
        await bekle(ms);
        await sayfa.mouse.move(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n));
      }
    }
  };
  const birak = async () => {
    if (D) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await sayfa.mouse.up();
  };
  return { sayfa, bekle, D, cdp, on, W, hatalar, kapat, cikti, path, surukle, birak };
}
