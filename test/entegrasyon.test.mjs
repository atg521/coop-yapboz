// İki ayrı Node süreci, yerel PeerServer, gerçek WebRTC DataChannel (libdatachannel), PeerJS 1.5.5.
// Uygulama katmanında 150 ms ± 50 ms gecikme eklenir.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = path.dirname(fileURLToPath(import.meta.url));
const surecler = [];
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

function baslat(dosya, args = [], env = {}) {
  const p = fork(path.join(kok, 'yardimci', dosya), args, {
    env: { ...process.env, NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost', ...env },
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
  });
  surecler.push(p);
  p.kayit = '';
  p.stdout.on('data', (d) => (p.kayit += d));
  p.stderr.on('data', (d) => (p.kayit += d));
  let no = 0;
  const bekleyen = new Map();
  p.on('message', (m) => {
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

function oyuncu(rol, oyuncuId, port, depo, ek = {}) {
  return baslat('oyuncu-sureci.mjs', [], { ROL: rol, ODA: 'cyb-test1', OYUNCU: oyuncuId, PORT: String(port), GECIKME: '150', DALGA: '50', DEPO: depo || '', ...ek });
}

async function kosulBekle(f, ms = 20000, aciklama = '') {
  const bas = Date.now();
  let son;
  while (Date.now() - bas < ms) {
    son = await f();
    if (son && son.tamam) return son;
    await bekle(200);
  }
  throw new Error(`koşul gerçekleşmedi: ${aciklama} ${JSON.stringify(son)}`);
}

async function ozetlerEsit(host, misafir, aciklama) {
  return kosulBekle(
    async () => {
      const h = await host.komut('bilgi');
      const m = await misafir.komut('bilgi');
      return { tamam: h.ozet === m.ozet && h.ozet === h.hostOzet && m.bagli, h, m };
    },
    20000,
    aciklama,
  );
}

after(() => {
  for (const p of surecler) p.kill('SIGKILL');
});

test('gerçek WebRTC: bağlantı, eşzamanlı tutma, 500 hamle, kopma, yenileme', { timeout: 600000 }, async (t) => {
  const sunucu = baslat('peer-sunucu.mjs', ['0']);
  const { port } = await sunucu.hazir;
  const depo = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cy-')), 'host.json');

  let host = oyuncu('host', 'H', port, depo);
  await host.hazir;
  await bekle(500);
  let misafir = oyuncu('misafir', 'M', port);
  await misafir.hazir;

  await t.test('bağlanır, durum aynı, gecikme ve bağlantı türü okunur', async () => {
    await kosulBekle(async () => ({ tamam: (await misafir.komut('bilgi')).bagli }), 20000, 'misafir bağlanmadı');
    await host.komut('yapboz', { adet: 60, tohum: 99 });
    const { m } = await ozetlerEsit(host, misafir, 'ilk eşitleme');
    assert.equal(m.asama, 'oyun');
    await bekle(2500);
    const bm = await misafir.komut('bilgi');
    const tur = await misafir.komut('tur');
    console.log(`  rtt ${bm.rtt?.toFixed(0)} ms, bağlantı türü: ${tur.tur}`);
    assert.ok(bm.rtt > 200 && bm.rtt < 600, `rtt ${bm.rtt}`);
    assert.ok(['dogrudan', 'bilinmiyor'].includes(tur.tur));
  });

  await t.test('12 MP görsel bağlantıdan gider: yüzde görünür, SHA-256 aynı, ikisi hazır olmadan başlamaz', async () => {
    const g = await host.komut('gorselYapboz', { w: 4000, h: 3000, adet: 60 }, 60000);
    const hb0 = await host.komut('bilgi');
    assert.equal(hb0.asama, 'aktarim', 'misafir hazır olmadan oyun başlamamalı');
    const { h, m } = await ozetlerEsit(host, misafir, 'görsel sonrası');
    await kosulBekle(
      async () => {
        const hb = await host.komut('bilgi');
        const mb = await misafir.komut('bilgi');
        return { tamam: hb.asama === 'oyun', h: [hb.asama, hb.gorselHazir, hb.oranlar.slice(-3)], m: [mb.asama, mb.oranlar.slice(-3), mb.alinanBoyut, mb.bagli] };
      },
      30000,
      'oyun başlamadı',
    );
    const mb = await misafir.komut('bilgi');
    console.log(`  ${g.bayt} bayt, ${g.boyut.join('x')}, misafirde yüzde adımları: ${mb.oranlar.length}, son ${mb.oranlar[mb.oranlar.length - 1]}`);
    assert.deepEqual(mb.alinanBoyut, g.boyut);
    assert.equal(mb.gorselHash, g.hash);
    assert.ok(mb.oranlar.length > 5, 'yüzde adım adım artmalı');
    for (let i = 1; i < mb.oranlar.length; i++) assert.ok(mb.oranlar[i] >= mb.oranlar[i - 1]);
    assert.equal(mb.oranlar[mb.oranlar.length - 1], 1);
    const hb = await host.komut('bilgi');
    assert.equal(hb.oranlar[hb.oranlar.length - 1], 1, 'host da yüzdeyi görür');
    void h;
    void m;
  });

  await t.test('aynı parçayı aynı anda tutma (50 tekrar): önce basan tutar, öbürü ikinci el olur, iki ekranda aynı', async () => {
    const kazanan = { H: 0, M: 0 };
    // ön koşul: iki ekran da oyunda (misafir görsel aktarımı bitti haberini almış olmalı;
    // almadan basarsa oyun tıklamayı haklı olarak yok sayar)
    await kosulBekle(async () => {
      const hb = await host.komut('bilgi');
      const mb = await misafir.komut('bilgi');
      return { tamam: hb.asama === 'oyun' && mb.asama === 'oyun', a: [hb.asama, mb.asama] };
    }, 10000, 'iki ekran oyunda değil');
    for (let i = 0; i < 50; i++) {
      const h = await host.komut('bilgi');
      if (h.asama !== 'oyun') break;
      const g = i % 20;
      await Promise.all([host.komut('tut', { g }), misafir.komut('tut', { g })]);
      const s = await kosulBekle(
        async () => {
          const hb = await host.komut('bilgi');
          const mb = await misafir.komut('bilgi');
          const tutulan = hb.tutulan.find(([k]) => k === g);
          const mtutulan = mb.tutulan.find(([k]) => k === g);
          const hT = hb.tutma && hb.tutma.g === g && hb.tutma.onayli;
          const mT = mb.tutma && mb.tutma.g === g && mb.tutma.onayli;
          // önce basan birinci tutan, öbürü ikinci el; iki ekran aynı, iki el de tutuyor
          const kararli =
            tutulan && mtutulan && tutulan[1] === mtutulan[1] && tutulan[2] === mtutulan[2] && tutulan[2] && tutulan[2] !== tutulan[1] && hT && mT;
          return { tamam: kararli, tutan: tutulan && tutulan[1], ikinci: tutulan && tutulan[2], hi: hb.izler, mi: mb.izler, ht: hb.tutma, mt: mb.tutma };
        },
        10000,
        `tekrar ${i}`,
      );
      kazanan[s.tutan]++;
      const sahip = s.tutan === 'H' ? host : misafir;
      const ikinci = s.tutan === 'H' ? misafir : host;
      await sahip.komut('birak');
      await ikinci.komut('elKaydir', { dx: 600, dy: 0 });
      await ikinci.komut('birak');
      await ozetlerEsit(host, misafir, `tutma tekrar ${i}`);
    }
    console.log(`  kazananlar ${JSON.stringify(kazanan)}`);
    assert.ok(kazanan.H + kazanan.M >= 45);
  });

  await t.test('500 rastgele hamle sonrası iki taraf birebir aynı', async () => {
    const [a, b] = await Promise.all([host.komut('rastgele', { n: 250, tohum: 5 }, 240000), misafir.komut('rastgele', { n: 250, tohum: 6 }, 240000)]);
    assert.equal(a.yapilan + b.yapilan, 500);
    const { h } = await ozetlerEsit(host, misafir, '500 hamle');
    assert.equal(h.tutulan.length, 0);
    console.log(`  ${h.grupSayisi} grup, ${h.oturan} parça oturdu, yapboz no ${h.yapbozNo}, özet ${h.ozet}`);
  });

  await t.test('kopma: tutulan parça serbest kalır, kendiliğinden yeniden bağlanır, tam eşitleme', async () => {
    const mb = await misafir.komut('bilgi');
    void mb;
    await bekle(600); // önceki testin son tıklamaları karara bağlansın
    const h0 = await host.komut('bilgi');
    const bos = Object.keys(JSON.parse(JSON.stringify(h0.oyuncular))).length;
    void bos;
    // misafir boştaki bir parçayı tutsun
    let g = null;
    for (let i = 0; i < 60 && g === null; i++) {
      const r = await misafir.komut('tut', { g: i }).catch(() => ({ tamam: false }));
      if (r.tamam) g = i;
    }
    assert.notEqual(g, null);
    await kosulBekle(
      async () => {
        const hb = await host.komut('bilgi');
        const mbb = await misafir.komut('bilgi');
        return { tamam: hb.tutulan.some(([k, o]) => k === g && o === 'M'), g, htut: hb.tutulan, mtut: mbb.tutma, izM: mbb.izler, izH: hb.izler };
      },
      10000,
      'host tutmayı görmedi',
    );
    await misafir.komut('kopar');
    await kosulBekle(async () => ({ tamam: !(await host.komut('bilgi')).tutulan.some(([k]) => k === g) }), 25000, 'parça serbest kalmadı');
    await kosulBekle(async () => ({ tamam: (await misafir.komut('bilgi')).bagli }), 30000, 'yeniden bağlanmadı');
    await ozetlerEsit(host, misafir, 'kopma sonrası');
  });

  await t.test('misafir sayfayı yeniler (süreç ölür, aynı kimlikle döner)', async () => {
    misafir.kill('SIGKILL');
    await bekle(500);
    misafir = oyuncu('misafir', 'M', port);
    await misafir.hazir;
    const { h, m } = await ozetlerEsit(host, misafir, 'misafir yenileme');
    assert.equal(Object.keys(h.oyuncular).length, 2);
    assert.equal(m.oyuncular.M.yer, 1);
  });

  await t.test('host sayfayı yeniler: aynı oda kayıttan açılır, misafir kendiliğinden döner', async () => {
    const once = await host.komut('bilgi');
    await bekle(800); // kayıt yazılsın
    host.kill('SIGKILL');
    await bekle(300);
    host = oyuncu('host', 'H', port, depo);
    await host.hazir;
    const { h } = await ozetlerEsit(host, misafir, 'host yenileme');
    assert.equal(h.geriYuklendi, true);
    assert.equal(h.ozet, once.ozet, 'oyun kaldığı yerden sürmeli');
    // oynamaya devam edilebiliyor
    await Promise.all([host.komut('rastgele', { n: 30, tohum: 8 }, 60000), misafir.komut('rastgele', { n: 30, tohum: 9 }, 60000)]);
    await ozetlerEsit(host, misafir, 'yenileme sonrası oyun');
  });
});
