// Test süreçlerini başlatma ve IPC komutları
import { fork } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = path.dirname(fileURLToPath(import.meta.url));
export const surecler = [];
export const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

export function baslat(dosya, args = [], env = {}) {
  const p = fork(path.join(kok, dosya), args, {
    env: { ...process.env, NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost', ...env },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  surecler.push(p);
  p.kayit = '';
  p.stdout.on('data', (d) => (p.kayit += d));
  p.stderr.on('data', (d) => (p.kayit += d));
  let no = 0;
  const bekleyen = new Map();
  p.sekmeGrubu = env.SEKME_GRUBU || null;
  p.on('message', (m) => {
    // aynı "tarayıcının" sekmeleri arasında BroadcastChannel iletisi
    if (m.bk) {
      for (const q of surecler) if (q !== p && q.sekmeGrubu && q.sekmeGrubu === p.sekmeGrubu && q.connected) q.send({ bk: m.bk });
      return;
    }
    if (m.id && bekleyen.has(m.id)) {
      bekleyen.get(m.id)(m);
      bekleyen.delete(m.id);
    }
  });
  p.komut = (k, ek = {}, zaman = 60000) =>
    new Promise((coz, red) => {
      const id = ++no;
      const t = setTimeout(() => red(new Error(`komut zaman aşımı: ${k}\n${p.kayit.slice(-2000)}`)), zaman);
      bekleyen.set(id, (m) => {
        clearTimeout(t);
        if (m.hata) red(new Error(m.hata));
        else coz(m);
      });
      p.send({ id, k, ...ek });
    });
  p.hazir = new Promise((coz) => {
    const f = (m) => {
      if (m.hazir) {
        p.off('message', f);
        coz(m);
      }
    };
    p.on('message', f);
  });
  return p;
}


export async function kosulBekle(f, ms = 20000, aciklama = '') {
  const bas = Date.now();
  let son;
  while (Date.now() - bas < ms) {
    son = await f();
    if (son && son.tamam) return son;
    await bekle(200);
  }
  throw new Error(`koşul gerçekleşmedi: ${aciklama} ${JSON.stringify(son)}`);
}
