// Optional dedicated server, with both the old WS and new Playit UDP transport.
import { startMultiplayer, stopMultiplayer } from './server.mjs';
import { startPlayitRelay } from './playit.mjs';
let rooms, relay;
const stop = () => {
  relay?.close();
  if (rooms) stopMultiplayer();
};
try {
  rooms = await startMultiplayer({ host: '127.0.0.1', port: 4179 });
  relay = await startPlayitRelay({ host: '127.0.0.1', port: 7777, roomPort: 4179 });
  console.log('Playit UDP siap: 127.0.0.1:7777. Biarkan server dan Playit Agent aktif.');
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
} catch (e) {
  console.error(e.code === 'EADDRINUSE'
    ? 'Port 4179 atau 7777 sedang dipakai. Tutup server/game lain dahulu atau gunakan server yang sudah aktif.'
    : e.message);
  stop();
  process.exitCode = 1;
}
