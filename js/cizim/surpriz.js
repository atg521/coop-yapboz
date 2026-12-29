// Sürprizler: kendiliğinden olan küçük şeyler. Host 'surpriz' olaylarıyla başlatır ve bitirir
// ({ h: 'bas', ad, no, ... } ... { h: 'bit', no }); her ekran aynı olayları aldığı için aynı şeyi çizer.
// Her sürprizin görünüşü kendi sınıfında; burada yalnız hangi olayın hangi görünüşe gittiği.
// Görüntüler kodla çizilmez: oyundaki hazır modellerin basılmış kareleri kullanılır.

import { KelebeklerGorunumu } from './surpriz-kelebek.js';
import { BitisBalonGorunumu } from './surpriz-balon.js';
import { YavrularGorunumu } from './surpriz-yavru.js';

const TURLER = {
  kelebekler: KelebeklerGorunumu,
  bitisBalon: BitisBalonGorunumu,
  yavrular: YavrularGorunumu,
};

export class SurprizEkrani {
  constructor() {
    this.gorunumler = new Map(); // no -> görünüş
  }

  olay(o, simdi, ekran) {
    if (o.h === 'bas') {
      const S = TURLER[o.ad];
      if (S) this.gorunumler.set(o.no, new S(o, simdi, ekran));
      return;
    }
    const g = this.gorunumler.get(o.no);
    if (g) g.olay(o, simdi, ekran);
  }

  // katman: 'alt' (ellerin altı) ya da 'ust' (ellerin üstü)
  ciz(ctx, katman, b) {
    for (const [no, g] of this.gorunumler) {
      if (g.bitti(b.simdi)) {
        this.gorunumler.delete(no);
        continue;
      }
      if (g[katman]) g[katman](ctx, b);
    }
  }
}
