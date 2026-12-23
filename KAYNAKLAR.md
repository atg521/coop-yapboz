# KAYNAKLAR

Oyunda kullanılan dış kod, görsel ve font.

| Ne | Sürüm | Lisans | Nerede | Not |
|---|---|---|---|---|
| PeerJS | 1.5.5 | MIT | `vendor/peerjs.min.js` | npm paketinden kopya, lisans metni `vendor/PEERJS-LICENSE` |

Font: dış font yok, sistem yazı tipleri (`system-ui`).
Görsel: oyunda hazır görsel yok. Testlerdeki bütün resimler kodla üretiliyor.

Sadece testte kullanılan (oyunla gitmeyen) paketler: `peer` (PeerServer, MIT), `peerjs` (MIT), `node-datachannel` (MPL-2.0), `@napi-rs/canvas` (MIT, ortamda hazır). `package.json` içinde `devDependencies`.

Araştırmada okunan ama kodu kullanılmayan projeler ARASTIRMA.md'de.
