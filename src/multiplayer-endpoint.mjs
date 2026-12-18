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
