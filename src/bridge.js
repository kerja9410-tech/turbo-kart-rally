export function Bridge(studio) {
  const panel = studio.pane.querySelector('#connect');
  panel.innerHTML =
    '<details><summary>Blessfinity · <span>Offline</span></summary><p></p><div class="row"><button id="join">Connect</button><button id="token">Copy API token</button></div><small></small></details>';
  const $ = (s) => panel.querySelector(s),
    show = (msg) => ($('span').textContent = msg);
  $('p').textContent = 'POST ' + location.origin + '/api/events';
  let current = null;
  async function key() {
    const r = await fetch('/api/session', { method: 'POST', headers: { 'X-Game': 'studio' } });
    if (!r.ok) throw Error('Run the bundled server');
    return (await r.json()).status;
  }
  $('#token').onclick = async () => {
    try {
      await navigator.clipboard.writeText(await key());
      $('small').textContent = 'Copied. Keep the token private.';
    } catch {
      $('small').textContent = 'Check the local server and clipboard permission.';
    }
  };
  async function connect() {
    if (current) {
      current.abort();
      return;
    }
    const c = (current = new AbortController());
    try {
      show('Connecting');
      const headers = { Authorization: 'Bearer ' + (await key()), 'Content-Type': 'application/json' };
      const response = await fetch('/api/listen', { method: 'POST', headers, signal: c.signal });
      if (!response.ok) throw Error('Connection refused');
      show('Connected');
      $('#join').textContent = 'Disconnect';
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let text = '';
      while (!c.signal.aborted) {
        const { value, done } = await reader.read();
        if (done) break;
        text += value;
        const lines = text.split('\n');
        text = lines.pop();
        for (const line of lines) {
          const { nonce, event } = JSON.parse(line);
          if (!event) continue;
          const status = studio.fire(event);
          fetch('/api/ack', { method: 'POST', headers, body: JSON.stringify({ nonce, status }) }).catch(() =>
            show('Check server'),
          );
        }
      }
      show('Offline');
    } catch (err) {
      show(c.signal.aborted ? 'Offline' : 'Unavailable');
    } finally {
      current = null;
      $('#join').textContent = 'Connect';
    }
  }
  $('#join').onclick = connect;
  return {
    connect() {
      if (!current) connect();
    },
    get active() {
      return !!current;
    },
  };
}
