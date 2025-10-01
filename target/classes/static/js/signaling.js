// signaling.js
let sock;
let handlers = {};

export function connectSignaling(room, onMessage) {
  const wsUrl = (location.protocol === 'https:' ? 'wss://' : 'ws://')
              + window.location.hostname + ':8443/ws';
  sock = new WebSocket(wsUrl);

  sock.onopen = () => {
    sock.send(JSON.stringify({ type:'join', roomId: room }));
  };

  sock.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    onMessage(msg);
  };
}

export function sendSignal(obj) {
  if (sock.readyState === 1) sock.send(JSON.stringify(obj));
}
