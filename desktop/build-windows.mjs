// Run from the repository root on x64 Windows. No global npm packages required.
import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import '../build.mjs';

if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Build on Windows x64');
if (!existsSync('multiplayer/node_modules/ws/package.json'))
  throw Error('Run npm ci --prefix multiplayer --ignore-scripts before building');
const electron = '45.7.0';
const archive = 'electron-v' + electron + '-win32-x64.zip';
// SHA-256 published with electron@45.7.0 in checksums.json.
const expected = '911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82';
const cache = resolve('.work', archive);
const name = 'Blessing-Kart-Windows-x64';
const folder = resolve('dist', name);
const zip = resolve('dist', 'Blessing-Kart-Racing-v1.4.0-LAN-Windows-x64.zip');
const exe = join(folder, 'Blessing Kart Racing.exe');
function run(program, args, opts = {}) {
  execFileSync(program, args, { windowsHide: true, stdio: 'inherit', ...opts });
}
async function valid() {
  if (!existsSync(cache)) return false;
  const hash = createHash('sha256');
  for await (const bytes of createReadStream(cache)) hash.update(bytes);
  return hash.digest('hex') === expected;
}
await mkdir('.work', { recursive: true });
if (!(await valid())) {
  run('curl.exe', [
    '-fsSL',
    '--retry',
    '3',
    '--proto',
    '=https',
    '--proto-redir',
    '=https',
    '-o',
    cache,
    'https://github.com/electron/electron/releases/download/v' + electron + '/' + archive,
  ]);
  if (!(await valid())) throw Error('Electron SHA-256 mismatch');
}
console.log('Verified Electron ' + electron);
await rm(folder, { recursive:true, force:true });
await rm(zip, { force:true });
await mkdir(folder, { recursive: true });
run('tar.exe', ['-xf', cache, '-C', folder]);
await rename(join(folder, 'electron.exe'), exe);
await rm(join(folder, 'resources/default_app.asar'), { force: true });
const dest = join(folder, 'resources/app');
for (const path of ['index.html', 'src', 'vendor', 'server.mjs', 'LICENSE']) {
  await cp('dist/Blessing-Kart/' + path, join(dest, path), { recursive: true });
}
for (const path of ['multiplayer/server.mjs', 'multiplayer/playit.mjs', 'multiplayer/udp-transport.mjs', 'multiplayer/playit-server.mjs', 'multiplayer/host-controller.mjs', 'multiplayer/package.json', 'multiplayer/node_modules/ws']) {
  await cp(path, join(dest, path), { recursive: true });
}
for (const path of ['package.json', 'desktop.cjs', 'preload.cjs', 'firewall.cjs']) await cp('desktop/' + path, join(dest, path));
for (const path of ['README.md', 'docs/BLESSFINITY.md', 'docs/MULTIPLAYER.md',
  'docs/screenshots/desa.jpg', 'docs/screenshots/dragon-0.jpg', 'docs/screenshots/dragon-1.jpg']) {
  await cp(path, join(folder, path));
}
// Optional server source. Do not include a local profile, token or node_modules.
for (const path of ['multiplayer/server.mjs','multiplayer/playit.mjs','multiplayer/udp-transport.mjs','multiplayer/playit-server.mjs','multiplayer/package.json','multiplayer/package-lock.json',
  'src/config.js','src/catalog.mjs','src/courses.mjs','src/multiplayer-endpoint.mjs','LICENSE']) {
  await cp(path,join(folder,'Server',path),{recursive:true});
}
await cp('desktop/Start-Multiplayer-Server.cmd', join(folder, 'Server/Start-Multiplayer-Server.cmd'));
const launcher = join(folder, 'Server/Start-Multiplayer-Server.cmd');
await writeFile(launcher, (await readFile(launcher, 'utf8')).replace(/\r?\n/g, '\r\n'));
await cp('desktop/Start-Playit-Server.cmd', join(folder, 'Server/Start-Playit-Server.cmd'));
const playitLauncher = join(folder, 'Server/Start-Playit-Server.cmd');
await writeFile(playitLauncher, (await readFile(playitLauncher, 'utf8')).replace(/\r?\n/g, '\r\n'));
await writeFile(
  join(folder, 'MULAI DI SINI.txt'),
  [
    'BLESSING KART RACING v1.4.0 LAN   /   Windows x64',
    '',
    'Ekstrak seluruh ZIP lalu buka Blessing Kart Racing.exe.',
    'Buka Trigger studio dan klik Pilih tombol pada trigger yang kamu mau.',
    'Tekan tombol atau pilih dari daftar, lalu Simpan.',
    'Atur Keystroke yang sama di Blessfinity. Fokuskan game dan tunggu GO.',
    'PC pusat: klik AKTIFKAN SERVER LAN. Tunggu SERVER LAN AKTIF.',
    'Biarkan game/server berjalan. Boleh diminimalkan.',
    'Salin alamat LAN dari panel server dan bagikan ke PC lain.',
    'PC lain: pilih MULTIPLAYER, isi nama dan alamat, lalu Hubungkan. Buat room atau masukkan kode room.',
    'Jika koneksi terhalang, gunakan tombol izin Firewall Windows pada PC server.',
    'Tidak perlu membuka CMD, memasang Node.js, atau menggunakan Playit untuk LAN.',
    'Lihat docs/MULTIPLAYER.md untuk detail dan batasan.',
    'Baca README.md untuk kontrol game dan docs/BLESSFINITY.md untuk API.',
  ].join('\r\n'),
);
const profile = await mkdtemp(join(tmpdir(), 'blessing-qa-'));
try {
  run(exe, ['--check-startup', '--user-data-dir=' + profile], {
    env: { ...process.env, PORT: '49172' },
    timeout: 180000,
  });
  console.log('PASS · packaged window loaded local game');
} finally {
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
run('tar.exe', ['-a', '-cf', zip, '-C', 'dist', name]);
console.log(zip);
