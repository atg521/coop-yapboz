// Tarayıcı girişi. PeerJS, vendor/peerjs.min.js ile window.peerjs olarak gelir.
import { uygulamaBaslat } from './arayuz/uygulama.js';

uygulamaBaslat({ Peer: window.peerjs && window.peerjs.Peer });
