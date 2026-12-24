# KAYNAKLAR

## Oyunla giden (GitHub Pages'e çıkacak) dış kod

| Ne | Sürüm | Lisans | Nerede | Not |
|---|---|---|---|---|
| PeerJS | 1.5.5 | MIT | `vendor/peerjs.min.js` | npm paketinden kopya, lisans metni `vendor/PEERJS-LICENSE` |

Başka dış kod, görsel ya da font yok. Yazı tipi: sistem yazı tipleri (`system-ui`). El, masa, parça kenarları, karton arkası: hepsi kodla çiziliyor (`js/cizim/`).

## Sadece testlerde kullanılan (oyunla gitmez, `devDependencies`)

| Ne | Sürüm | Lisans | Ne için |
|---|---|---|---|
| peer (PeerServer) | 1.0.2 | MIT | yerel sinyal sunucusu |
| peerjs | 1.5.5 | MIT | Node içinde aynı PeerJS |
| node-datachannel | 0.32.3 | MPL-2.0 | Node içinde gerçek WebRTC (libdatachannel) |
| @napi-rs/canvas | 0.1.80 | MIT | Node içinde Canvas 2D, ekran görüntüleri |
| happy-dom | 21.0.4 | MIT | Node içinde DOM, gerçek arayüz kodunu çalıştırmak için |
| express | 4.x (peer ile gelir) | MIT | yerel sinyal sunucusu |

## Test görselleri
Hepsi `test/yardimci/test-gorseli.mjs` ile kodla üretiliyor (degrade, tepeler, daireler). Kişisel fotoğraf yok. Ekran görüntüleri `test/cikti/` altına yazılır ve repoya girmez (`.gitignore`).

## Okunan ama kodu kullanılmayan projeler
ARASTIRMA.md'de linkleriyle. Kod kopyalanmadı (Puzz GPL, diğerlerinin lisansı karışık).

## Hizmetler
- PeerJS bulut sinyal sunucusu (0.peerjs.com) ve PeerJS'in ücretsiz TURN sunucuları (eu-0/us-0.turn.peerjs.com). İkisi de PeerJS kütüphanesinin varsayılan ayarında hesapsız gelir; TURN kullanıcı adı ve şifresi kütüphanenin içinde herkese açıktır. Kaynak: https://github.com/peers/peerjs (lib/util.ts, varsayılan ayar).
- Cloudflare Realtime TURN (aracı sunucu), Emre'nin Cloudflare hesabında; bilgi bir Worker üzerinden alınır. Belge: https://developers.cloudflare.com/realtime/turn/generate-credentials/
