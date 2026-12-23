// Testler için yerel PeerServer (sinyal sunucusu). Sadece 127.0.0.1.
import http from 'node:http';
import express from 'express';
import { ExpressPeerServer } from 'peer';

const port = Number(process.argv[2] || 0);
const app = express();
const sunucu = http.createServer(app);
app.use('/p', ExpressPeerServer(sunucu, { path: '/', alive_timeout: 4000 }));
sunucu.listen(port, '127.0.0.1', () => {
  const p = sunucu.address().port;
  if (process.send) process.send({ hazir: true, port: p });
  else console.log('port', p);
});
