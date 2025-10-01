import { connectSignaling, sendSignal } from "./signaling.js";
import { createConnection, ensureLocalMedia } from "./rtc.js";
import { setupUI } from "./ui.js";
import { draw } from "./whiteboard.js";

const room = new URLSearchParams(location.search).get("room") || "demo";
document.getElementById("roomLabel").textContent = room;

export let selfId = null;
let pcs = new Map();
const pendingCandidates = new Map();

// bật camera/mic + setup UI
ensureLocalMedia();
setupUI(pcs);

connectSignaling(room, async (msg) => {
  if (msg.type === "join-ok") {
    selfId = msg.peerId;
    for (const peerId of msg.peers || []) {
      const pc = await createConnection(peerId, selfId, true, attachRemote, bindDC);
      pcs.set(peerId, pc);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      sendSignal({ type: "offer", to: peerId, from: selfId, data: offer });
    }
  } else if (msg.type === "offer") {
    const pc = await createConnection(msg.from, selfId, false, attachRemote, bindDC);
    pcs.set(msg.from, pc);

    await pc.setRemoteDescription(msg.data);

    // pending ICE
    if (pendingCandidates.has(msg.from)) {
      for (const c of pendingCandidates.get(msg.from)) {
        await pc.addIceCandidate(c);
      }
      pendingCandidates.delete(msg.from);
    }

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    sendSignal({ type: "answer", to: msg.from, from: selfId, data: answer });
  } else if (msg.type === "answer") {
    const pc = pcs.get(msg.from);
    if (pc) {
      await pc.setRemoteDescription(msg.data);

      if (pendingCandidates.has(msg.from)) {
        for (const c of pendingCandidates.get(msg.from)) {
          await pc.addIceCandidate(c);
        }
        pendingCandidates.delete(msg.from);
      }
    }
  } else if (msg.type === "ice") {
    const pc = pcs.get(msg.from);
    if (pc) {
      if (pc.remoteDescription && pc.remoteDescription.type) {
        await pc.addIceCandidate(msg.data);
      } else {
        if (!pendingCandidates.has(msg.from)) {
          pendingCandidates.set(msg.from, []);
        }
        pendingCandidates.get(msg.from).push(msg.data);
      }
    }
  } else if (msg.type === "peer-left") {
    handlePeerLeft(msg.from);
  }
});

function attachRemote(peerId, stream) {
  let v = document.querySelector(`video[data-peer-id="${peerId}"]`);
  if (!v) {
    v = document.createElement("video");
    v.autoplay = true;
    v.playsInline = true;
    v.dataset.peerId = peerId;
    document.getElementById("peers").appendChild(v);
  }
  v.srcObject = stream;
}

function bindDC(peerId, dc) {
  dc.onmessage = (ev) => {
    try {
      const pkt = JSON.parse(ev.data);
      pkt.peerId = peerId; // gắn peerId để phân biệt bút
      draw(pkt);
    } catch (e) {
      console.error("Lỗi parse data từ peer:", e);
    }
  };
}

function handlePeerLeft(peerId) {
  const pc = pcs.get(peerId);
  if (pc) {
    pc.close();
    pcs.delete(peerId);
  }

  const v = document.querySelector(`video[data-peer-id="${peerId}"]`);
  if (v) v.remove();
}
