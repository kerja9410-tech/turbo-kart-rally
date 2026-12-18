import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
const folder = 'dist/Blessing-Kart';
await mkdir(folder, { recursive: true });
for (const src of [
  'index.html',
  'vendor',
  'src',
  'server.mjs',
  'Start-Game.cmd',
  'LICENSE',
  'docs/BLESSFINITY.md',
  'docs/MULTIPLAYER.md',
  'multiplayer/server.mjs',
  'multiplayer/package.json',
  'multiplayer/package-lock.json',
  'README.md',
]) {
  await cp(src, folder + '/' + src, { recursive: true });
}
const cmd = folder + '/Start-Game.cmd';
await writeFile(cmd, (await readFile(cmd, 'utf8')).replace(/\r?\n/g, '\r\n'));
console.log(folder);
