'use strict';
const host = 'http://localhost:3773';
const sessionKey = 't3-c4-read';
const operateKey = 't3-c4-operate';
let token = localStorage.getItem(operateKey) || localStorage.getItem(sessionKey);
function canOperate() {
  return !!token && token === localStorage.getItem(operateKey);
}

async function request(path, options = {}) {
  const response = await fetch(host + path, {
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000), ...options
  });
  if (!response.ok) throw Object.assign(new Error('HTTP ' + response.status), {status: response.status});
  return response.json();
}

async function pair(code) {
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:token-exchange',
    subject_token: code.trim(),
    subject_token_type: 'urn:t3:params:oauth:token-type:environment-bootstrap',
    requested_token_type: 'urn:ietf:params:oauth:token-type:access_token',
    client_label: 'T3WebOS LG C4', client_device_type: 'mobile'
  });
  const result = await request('/oauth/token', {method:'POST', body});
  const scopes = (result.scope || '').trim().split(/\s+/);
  if (!result.access_token || !scopes.includes('orchestration:read') ||
      scopes.some(s => !['orchestration:read', 'orchestration:operate'].includes(s))) {
    throw new Error('Use a read or interactive TV pairing code.');
  }
  const operate = scopes.includes('orchestration:operate');
  localStorage.setItem(operate ? operateKey : sessionKey, result.access_token);
  localStorage.removeItem(operate ? sessionKey : operateKey);
  token = result.access_token;
}

function api(path, post = false) {
  const headers = {authorization:'Bearer ' + token, 'x-t3-orchestration-protocol':'2'};
  if (post) headers['content-type'] = 'application/json';
  return request('/api/' + path, {headers, method:post ? 'POST' : 'GET', body:post ? '{}' : undefined});
}

function openSocket(ticket) {
  const query = new URLSearchParams({wsTicket:ticket, orchestrationProtocol:'2',
    clientSurface:'mobile', clientDeviceType:'mobile', connectionMethod:'direct'});
  return new WebSocket(host.replace('http:', 'ws:') + '/ws?' + query);
}

// A command has exactly one attempt. Losing the acknowledgement does not mean it failed.
async function operate(payload, tag = 'orchestration.dispatchCommand') {
  if (!canOperate()) throw Error('Pair for interactions first.');
  const {ticket} = await api('auth/websocket-ticket', true);
  return new Promise((resolve, reject) => {
    const ws = openSocket(ticket);
    let sent = false;
    const timeout = setTimeout(() => finish(Error(sent ?
      'No receipt. Check T3 before trying again.' : 'Connection timed out.')), 15000);
    function finish(error, value) {
      clearTimeout(timeout);
      ws.onclose = ws.onopen = ws.onmessage = null;
      ws.close();
      if (error) reject(error);
      else resolve(value);
    }
    ws.onopen = () => {
      if (!canOperate() || document.hidden) return finish(Error('Action cancelled.'));
      sent = true;
      try { ws.send(JSON.stringify({_tag:'Request',id:'1',tag,payload,headers:[]})); }
      catch { finish(Error('No receipt. Check T3 before trying again.')); }
    };
    ws.onmessage = event => {
      let frame;
      try { frame = JSON.parse(event.data); } catch { return; }
      if (frame._tag !== 'Exit' || frame.requestId !== '1') return;
      if (frame.exit?._tag === 'Success') finish(null, frame.exit.value);
      else finish(Error('T3 declined this action. Refresh or check permissions on your computer.'));
    };
    ws.onclose = () => finish(Error(sent ? 'No receipt. Check T3 before trying again.' : 'Could not reach T3.'));
  });
}

// A fresh snapshot fills any gaps after a disconnect. Never reuse a socket ticket.
function watch(threadId, snapshot, update, status) {
  let stopped = false, socket, timer, failures = 0;
  const path = threadId ? 'threads/' + encodeURIComponent(threadId) + '/bounded?compactTurnItems=1'
    : 'shell?omitIdleSubagents=1&omitOlderSettled=1';
  function retry() {
    clearTimeout(timer);
    if (stopped) return;
    timer = setTimeout(connect, Math.min(15000, 2500 * ++failures));
  }
  async function connect() {
    let loaded = false;
    try {
      const data = await api('orchestration/' + path);
      if (stopped) return;
      snapshot(data);
      loaded = true;
      status('Connected');
      const {ticket} = await api('auth/websocket-ticket', true);
      if (stopped) return;
      const ws = socket = openSocket(ticket);
      const tag = threadId ? 'orchestration.subscribeThread' : 'orchestration.subscribeShell';
      const payload = threadId ? {threadId, afterSequence:data.snapshotSequence}
        : {omitIdleSubagents:true, omitOlderSettled:true};
      timer = setTimeout(() => ws.close(), 12000);
      ws.onopen = () => {
        if (stopped) return ws.close();
        if (threadId) status('Live');
        clearTimeout(timer);
        ws.send(JSON.stringify({_tag:'Request', id:'1', tag, payload, headers:[]}));
      };
      ws.onmessage = ({data}) => {
        if (stopped) return;
        try {
          const frame = JSON.parse(data);
          if (frame._tag === 'Exit') return ws.close();
          if (frame._tag !== 'Chunk') return;
          for (const item of frame.values) update(item);
          ws.send(JSON.stringify({_tag:'Ack', requestId:'1'}));
          failures = 0;
          status('Live');
        } catch { ws.close(); }
      };
      ws.onclose = () => { if (!stopped) { status('Reconnecting'); retry(); } };
    } catch (error) {
      if (stopped) return;
      if (!loaded && error.status === 401) return disconnect();
      status(loaded ? 'Polling' : 'Retrying · ' + (error.status || 'Offline'));
      retry();
    }
  }
  connect();
  return () => { stopped = true; clearTimeout(timer); socket?.close(); };
}
