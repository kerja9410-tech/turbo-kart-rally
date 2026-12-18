// Shared by the renderer and the local-only Electron UDP bridge.
export function parseUdpEndpoint(value) {
  const input = String(value).trim();
  const url = new URL(input.includes('://') ? input : 'udp://' + input);
  if (url.protocol !== 'udp:' || url.username || url.password || url.search || url.hash ||
      !['', '/'].includes(url.pathname) || !url.port ||
      !/^[a-zA-Z0-9.-]+$/.test(url.hostname) || url.hostname.length > 253)
    throw Error('Invalid UDP endpoint');
  const port = Number(url.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid UDP port');
  return { host: url.hostname, port, address: url.hostname + ':' + port };
}

// Clients paste a single address. Explicit ws/wss/udp remains supported.
// A raw Playit address is always UDP; LAN addresses use the normal TCP port.
export function parseServerAddress(value) {
  let input = String(value).trim();
  if (!input || input.length > 240) throw Error('Isi alamat server.');
  if (/^wss?:\/\//i.test(input)) {
    const url = new URL(input);
    if (!['ws:', 'wss:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
      throw Error('Alamat WebSocket tidak valid.');
    return { mode: 'ws', address: url.href };
  }
  if (/^udp:\/\//i.test(input)) {
    const target = parseUdpEndpoint(input);
    return { mode: 'udp', ...target, address: target.address };
  }
  // IP-only is a convenience for a server on the same local network.
  if (/^(localhost|(?:\d{1,3}\.){3}\d{1,3})$/i.test(input)) input += ':4179';
  const target = parseUdpEndpoint(input);
  const playit = /(?:^|\.)(?:ply\.gg|playit\.gg|joinmc\.link)$/i.test(target.host);
  // IPv4 LAN addresses can use the fallback TCP port selected by the host.
  // Explicit udp:// and the legacy local UDP port remain supported.
  const ipv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(target.host);
  if (!playit && (target.port === 4179 || (ipv4 && target.port !== 7777)))
    return { mode: 'ws', address: new URL('ws://' + target.address).href };
  return { mode: 'udp', ...target, address: target.address };
}
