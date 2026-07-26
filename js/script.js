// 로컬 STT/TTS 서버 (server/main.py, uvicorn main:app --port 8000)
const SERVER_URL = 'http://localhost:8000';

let isRecording = false;
let audioContext = null;
let mediaStream = null;
let scriptNode = null;
let recordedChunks = [];

const listenBtn = document.getElementById('listenBtn');
const speakBtn = document.getElementById('speakBtn');
const statusEl = document.getElementById('status');
const outputEl = document.getElementById('output');

speakBtn.disabled = true;

function setStatus(text, color) {
  statusEl.textContent = text;
  statusEl.style.color = color || '#333';
}

// 녹음된 float32 PCM을 16bit WAV로 인코딩 (서버가 FFmpeg 없이 바로 읽을 수 있도록)
function encodeWav(chunks, sampleRate) {
  const length = chunks.reduce((sum, c) => sum + c.length, 0);
  const merged = new Float32Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  const buffer = new ArrayBuffer(44 + merged.length * 2);
  const view = new DataView(buffer);

  const writeString = (pos, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(pos + i, str.charCodeAt(i));
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + merged.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeString(36, 'data');
  view.setUint32(40, merged.length * 2, true);

  let pos = 44;
  for (let i = 0; i < merged.length; i++, pos += 2) {
    const s = Math.max(-1, Math.min(1, merged[i]));
    view.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  return new Blob([view], { type: 'audio/wav' });
}

async function startRecording() {
  mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  audioContext = new (window.AudioContext || window.webkitAudioContext)();
  const source = audioContext.createMediaStreamSource(mediaStream);
  scriptNode = audioContext.createScriptProcessor(4096, 1, 1);
  recordedChunks = [];

  scriptNode.onaudioprocess = (e) => {
    recordedChunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
  };

  source.connect(scriptNode);
  scriptNode.connect(audioContext.destination);

  isRecording = true;
  listenBtn.classList.add('listening');
  setStatus('듣고 있어요... 말씀해주세요', '#e74c3c');
}

async function stopRecordingAndTranscribe() {
  isRecording = false;
  listenBtn.classList.remove('listening');
  scriptNode.disconnect();
  mediaStream.getTracks().forEach((t) => t.stop());

  const sampleRate = audioContext.sampleRate;
  const wavBlob = encodeWav(recordedChunks, sampleRate);
  await audioContext.close();

  setStatus('인식 중...', '#4a90e2');

  const formData = new FormData();
  formData.append('audio', wavBlob, 'recording.wav');

  try {
    const res = await fetch(`${SERVER_URL}/api/stt`, { method: 'POST', body: formData });
    if (!res.ok) throw new Error(`STT 서버 오류 (${res.status})`);
    const data = await res.json();
    outputEl.textContent = data.text || '(인식된 텍스트 없음)';
    setStatus('인식 완료', '#27ae60');
    speakBtn.disabled = false;
  } catch (err) {
    setStatus('STT 서버에 연결할 수 없습니다', 'red');
    console.error(err);
  }
}

listenBtn.addEventListener('click', async () => {
  if (!isRecording) {
    try {
      await startRecording();
    } catch (err) {
      setStatus('마이크 접근이 거부되었습니다', 'red');
      console.error(err);
    }
  } else {
    stopRecordingAndTranscribe();
  }
});

speakBtn.addEventListener('click', async () => {
  const text = outputEl.textContent.trim();
  if (!text) {
    alert('인식된 텍스트가 없습니다.');
    return;
  }

  speakBtn.disabled = true;
  setStatus('댄디 목소리 생성 중...', '#4a90e2');

  const formData = new FormData();
  formData.append('text', text);

  try {
    const res = await fetch(`${SERVER_URL}/api/tts`, { method: 'POST', body: formData });
    if (!res.ok) throw new Error(`TTS 서버 오류 (${res.status})`);
    const blob = await res.blob();
    const audioUrl = URL.createObjectURL(blob);
    const audio = new Audio(audioUrl);

    audio.onended = () => {
      speakBtn.disabled = false;
      setStatus('재생 완료', '#333');
      URL.revokeObjectURL(audioUrl);
    };

    setStatus('재생 중...', '#27ae60');
    audio.play();
  } catch (err) {
    speakBtn.disabled = false;
    setStatus('TTS 서버에 연결할 수 없습니다', 'red');
    console.error(err);
  }
});
