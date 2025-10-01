import { sendSignal } from "./signaling.js";

let localStream = null;
const pcs = new Map();
const dcs = new Map();

const iceServers = [{ urls: ["stun:stun.l.google.com:19302"] }];

export async function ensureLocalMedia() {
  if (localStream) return localStream;

  localStream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });

  const v = document.getElementById("me");
  if (v) {
    v.srcObject = localStream;
    v.muted = true;
    v.autoplay = true;
    v.playsInline = true;
  }

  return localStream;
}

export async function createConnection(peerId, selfId, createDC, onTrack, onDataChannel) {
  const pc = new RTCPeerConnection({ iceServers });
  pcs.set(peerId, pc);

  const stream = await ensureLocalMedia();
  stream.getTracks().forEach((t) => pc.addTrack(t, stream));

  pc.ontrack = (e) => onTrack(peerId, e.streams[0]);

  pc.onicecandidate = (e) => {
    if (e.candidate) {
      sendSignal({ type: "ice", to: peerId, from: selfId, data: e.candidate });
    }
  };

  if (createDC) {
    const dc = pc.createDataChannel("wb", { ordered: true });
    storeDC(peerId, dc);
    onDataChannel(peerId, dc);
  } else {
    pc.ondatachannel = (e) => {
      storeDC(peerId, e.channel);
      onDataChannel(peerId, e.channel);
    };
  }

  return pc;
}

// helpers
export function getPC(peerId) {
  return pcs.get(peerId);
}
export function getDC(peerId) {
  return dcs.get(peerId);
}
export function storeDC(peerId, dc) {
  dcs.set(peerId, dc);
}

export function toggleCam() {
  if (!localStream) return;
  localStream.getVideoTracks().forEach((t) => (t.enabled = !t.enabled));
}
export function toggleMic() {
  if (!localStream) return;
  localStream.getAudioTracks().forEach((t) => (t.enabled = !t.enabled));
}

export function handlePeerLeft(peerId) {
  const pc = pcs.get(peerId);
  if (pc) {
    pc.close();
    pcs.delete(peerId);
  }
  if (dcs.has(peerId)) {
    dcs.delete(peerId);
  }
  const v = document.getElementById(`video-${peerId}`);
  if (v) {
    v.srcObject = null;
    v.remove();
  }
}
