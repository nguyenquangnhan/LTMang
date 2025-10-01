// ui.js
import { ensureLocalMedia } from "./rtc.js";

export async function setupUI(pcs) {
  const localStream = await ensureLocalMedia();
  const videoEl = document.getElementById("me");
  videoEl.srcObject = localStream;

  const btnCam = document.getElementById("btnCam");
  const btnMic = document.getElementById("btnMic");

  btnCam.onclick = () => {
    localStream.getVideoTracks().forEach(t => t.enabled = !t.enabled);
    // đổi nhãn nút để biết trạng thái
    if (localStream.getVideoTracks().some(t => !t.enabled)) {
      btnCam.textContent = "Cam OFF";
      btnCam.style.background = "red";
    } else {
      btnCam.textContent = "Cam ON";
      btnCam.style.background = "";
    }
  };

  btnMic.onclick = () => {
    localStream.getAudioTracks().forEach(t => t.enabled = !t.enabled);
    if (localStream.getAudioTracks().some(t => !t.enabled)) {
      btnMic.textContent = "Mic OFF";
      btnMic.style.background = "red";
    } else {
      btnMic.textContent = "Mic ON";
      btnMic.style.background = "";
    }
  };
}
