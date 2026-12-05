/* 28考研全周期打卡 (v1.0.0) · 纯离线专注白噪音 & 考场轻铃引擎（Web Audio API 实时合成，零外部音频文件） */

let ctx = null;
let noiseNode = null;
let filterNode = null;
let gainNode = null;
let currentMode = "off"; // off | rain | library | hearth
let currentVol = 0.28;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function stopAmbienceInternal() {
  try { noiseNode?.stop(); } catch {}
  try { noiseNode?.disconnect(); } catch {}
  try { filterNode?.disconnect(); } catch {}
  try { gainNode?.disconnect(); } catch {}
  noiseNode = null;
  filterNode = null;
  gainNode = null;
}

export function getAmbienceState() {
  return { mode: currentMode, volume: currentVol };
}

export function setAmbienceVolume(vol) {
  currentVol = Math.max(0.02, Math.min(1, Number(vol) || 0.28));
  if (gainNode && ctx) {
    gainNode.gain.setTargetAtTime(currentVol * 0.22, ctx.currentTime, 0.08);
  }
}

export function setAmbienceMode(mode) {
  currentMode = mode || "off";
  stopAmbienceInternal();
  if (currentMode === "off") return;

  const ac = ensureCtx();
  if (!ac) return;

  const bufLen = ac.sampleRate * 3;
  const buffer = ac.createBuffer(1, bufLen, ac.sampleRate);
  const data = buffer.getChannelData(0);

  // Pink-ish noise base for soothing study ambience
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < bufLen; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
    b6 = white * 0.115926;
  }

  noiseNode = ac.createBufferSource();
  noiseNode.buffer = buffer;
  noiseNode.loop = true;

  filterNode = ac.createBiquadFilter();
  if (currentMode === "rain") {
    filterNode.type = "bandpass";
    filterNode.frequency.value = 1150;
    filterNode.Q.value = 0.65;
  } else if (currentMode === "library") {
    filterNode.type = "lowpass";
    filterNode.frequency.value = 680;
    filterNode.Q.value = 0.5;
  } else {
    // hearth warm brown noise
    filterNode.type = "lowpass";
    filterNode.frequency.value = 320;
    filterNode.Q.value = 0.7;
  }

  gainNode = ac.createGain();
  gainNode.gain.setValueAtTime(0.001, ac.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(Math.max(0.005, currentVol * 0.22), ac.currentTime + 0.35);

  noiseNode.connect(filterNode);
  filterNode.connect(gainNode);
  gainNode.connect(ac.destination);
  noiseNode.start();
}

export function playExamBell(kind = "checkpoint") {
  const ac = ensureCtx();
  if (!ac) return;
  const now = ac.currentTime;
  const notes = kind === "end" ? [523.25, 659.25, 783.99] : [659.25, 880];
  notes.forEach((freq, idx) => {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now + idx * 0.22);
    g.gain.setValueAtTime(0.001, now + idx * 0.22);
    g.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.22 + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.22 + 0.75);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now + idx * 0.22);
    osc.stop(now + idx * 0.22 + 0.8);
  });
}
