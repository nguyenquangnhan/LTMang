import { getDC } from "./rtc.js";
import { selfId } from "./main.js";

const cvs = document.getElementById("wb");
const ctx = cvs.getContext("2d");
let drawing = false;

// lưu trạng thái bút riêng từng peer
const paths = {};

function fitCanvas() {
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const rect = cvs.getBoundingClientRect();
  cvs.width = rect.width * dpr;
  cvs.height = rect.height * dpr;
}
window.addEventListener("resize", fitCanvas);
fitCanvas();

// --- local vẽ ---
cvs.addEventListener("pointerdown", (e) => {
  drawing = true;
  sendPoint("s", e);
});
cvs.addEventListener("pointermove", (e) => {
  if (drawing) sendPoint("m", e);
});
cvs.addEventListener("pointerup", (e) => {
  if (!drawing) return;
  drawing = false;
  sendPoint("e", e);
});

function sendPoint(t, e) {
  const rect = cvs.getBoundingClientRect();
  const pkt = {
    t,
    x: (e.clientX - rect.left) / rect.width,
    y: (e.clientY - rect.top) / rect.height,
    color: document.getElementById("color").value,
    width: parseInt(document.getElementById("width").value, 10) || 3,
    peerId: selfId,
  };
  draw(pkt);
  broadcast(pkt);
}

// --- broadcast ---
function broadcast(pkt) {
  const s = JSON.stringify(pkt);
  document.querySelectorAll("video").forEach((v) => {
    const dc = getDC(v.dataset.peerId);
    if (dc?.readyState === "open") dc.send(s);
  });
}

// --- clear ---
document.getElementById("btnClear").addEventListener("click", () => {
  ctx.clearRect(0, 0, cvs.width, cvs.height);
  broadcast({ t: "c", peerId: selfId });
});

// --- draw ---
export function draw(pkt) {
  if (pkt.t === "c") {
    ctx.clearRect(0, 0, cvs.width, cvs.height);
    return;
  }

  const X = pkt.x * cvs.width,
    Y = pkt.y * cvs.height;
  ctx.strokeStyle = pkt.color || "#222";
  ctx.lineWidth = pkt.width || 3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // đảm bảo mỗi peer có 1 path riêng
  if (!paths[pkt.peerId]) {
    paths[pkt.peerId] = { drawing: false };
  }

  if (pkt.t === "s") {
    ctx.beginPath();
    ctx.moveTo(X, Y);
    paths[pkt.peerId].drawing = true;
  } else if (pkt.t === "m" && paths[pkt.peerId].drawing) {
    ctx.lineTo(X, Y);
    ctx.stroke();
  } else if (pkt.t === "e" && paths[pkt.peerId].drawing) {
    ctx.lineTo(X, Y);
    ctx.stroke();
    ctx.closePath();
    paths[pkt.peerId].drawing = false;
  }
}
