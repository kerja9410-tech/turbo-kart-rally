import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes, randomUUID } from 'node:crypto';
import { validate } from './src/catalog.mjs';
const port = Number(process.env.PORT || 4177),
  host = '127.0.0.1:' + port;
const token = process.env.BLESSFINITY_TOKEN || randomBytes(24).toString('hex');
if (token.length < 20 || !/^[a-zA-Z0-9_.-]+$/.test(token))
  throw Error('Use a random token of 20+ letters or digits');
const seen = new Set(),
  pending = new Map();
let stream = null,
  rate = 0;
setInterval(() => (rate = 0), 1000).unref();
const types = {
  js: 'text/javascript',
  mjs: 'text/javascript',
  html: 'text/html',
  css: 'text/css',
  woff2: 'font/woff2',
  txt: 'text/plain',
};
async function data(req) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > 8192) throw Error('too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export const server = http
  .createServer(async (req, res) => {
    const path = req.url;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
    const reply = (code, status) => {
      if (!res.writableEnded)
        res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify({ status }));
    };
    try {
      if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== 'http://' + host))
        return reply(403, 'local only');
      if (path.startsWith('/api/')) {
        if (req.method !== 'POST') return reply(405, 'POST only');
        if (path === '/api/session') {
          if (
            req.headers.origin !== 'http://' + host ||
            req.headers['sec-fetch-site'] !== 'same-origin' ||
            req.headers['x-game'] !== 'studio'
          )
            return reply(403, 'same-origin game required');
          return reply(200, token);
        }
        if (req.headers.authorization !== 'Bearer ' + token) return reply(401, 'unauthorized');
        if (path === '/api/listen') {
          if (stream) return reply(409, 'another game connected');
          stream = res;
          res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
          res.write('{}\n');
          const beat = setInterval(() => res.write('{}\n'), 12000);
          res.on('close', () => {
            clearInterval(beat);
            if (stream === res) stream = null;
          });
          return;
        }
        if (req.headers['content-type']?.split(';')[0] !== 'application/json') return reply(415, 'JSON only');
        if (path === '/api/ack') {
          const { nonce, status } = await data(req);
          const ack = pending.get(nonce);
          if (!ack) return reply(404, 'unknown request');
          ack(status);
          return reply(200, 'ok');
        }
        if (path !== '/api/events') return reply(404, 'not found');
        if (++rate > 30 || pending.size >= 32) return reply(429, 'busy');
        const e = validate(await data(req));
        if (!e) return reply(422, 'invalid');
        if (!stream) return reply(503, 'game disconnected');
        if (seen.has(e.eventId)) return reply(409, 'duplicate');
        seen.add(e.eventId);
        if (seen.size > 4096) seen.delete(seen.values().next().value);
        const nonce = randomUUID();
        const done = (status) => {
          clearTimeout(timer);
          pending.delete(nonce);
          const code = ['queued', 'combo'].includes(status)
            ? 202
            : status === 'full'
              ? 429
              : status === 'timeout'
                ? 504
                : 409;
          if (code !== 202 && status !== 'duplicate' && status !== 'timeout') seen.delete(e.eventId);
          reply(code, status);
        };
        const timer = setTimeout(() => done('timeout'), 3500);
        pending.set(nonce, done);
        stream.write(JSON.stringify({ nonce, event: e }) + '\n');
        return;
      }
      const file = path === '/' ? 'index.html' : path.slice(1);
      if (
        req.method !== 'GET' ||
        !(/^(src|vendor)\/[\w./-]+$/.test(file) || file === 'index.html' || file === 'LICENSE') ||
        file.includes('..')
      )
        return reply(404, 'not found');
      const bytes = await readFile(new URL('./' + file, import.meta.url));
      res.writeHead(200, { 'Content-Type': types[file.split('.').pop()] || 'text/plain' }).end(bytes);
    } catch (err) {
      reply(err.code === 'ENOENT' ? 404 : 400, 'bad request');
    }
  })
  .listen(port, '127.0.0.1', () => console.log('Blessing Kart Racing   http://' + host + '/'));
