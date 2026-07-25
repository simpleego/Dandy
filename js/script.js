// Web Speech API 객체 초기화
let recognition = null;
let isListening = false;
let synthesis = window.speechSynthesis;
let currentUtterance = null;

// DOM 요소
const listenBtn = document.getElementById('listenBtn');
const speakBtn = document.getElementById('speakBtn');
const statusEl = document.getElementById('status');
const outputEl = document.getElementById('output');
const voiceSelect = document.getElementById('voiceSelect');

// 음성 인식 초기화
function initRecognition() {
  if (!('SpeechRecognition' in window) && !('webkitSpeechRecognition' in window)) {
    statusEl.textContent = '이 브라우저는 음성 인식을 지원하지 않습니다.';
    statusEl.style.color = 'red';
    return false;
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SpeechRecognition();
  recognition.lang = 'ko-KR';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = function() {
    isListening = true;
    listenBtn.classList.add('listening');
    statusEl.textContent = ' listening... 말하세요';
    statusEl.style.color = '#e74c3c';
  };

  recognition.onend = function() {
    isListening = false;
    listenBtn.classList.remove('listening');
    statusEl.textContent = ' 대기 중';
    statusEl.style.color = '#333';
  };

  recognition.onresult = function(event) {
    const transcript = event.results[0][0].transcript;
    outputEl.textContent = transcript;
    statusEl.textContent = ' 인식 완료';
    statusEl.style.color = '#27ae60';
    speakBtn.disabled = false;
  };

  return true;
}

// 음성 입력 시작/중지
listenBtn.addEventListener('click', function() {
  if (!recognition) {
    if (initRecognition()) {
      recognition.start();
    }
    return;
  }

  if (isListening) {
    recognition.stop();
  } else {
    recognition.start();
  }
});

// 음성 출력
speakBtn.addEventListener('click', function() {
  const text = outputEl.textContent.trim();
  if (!text) {
    alert('인식된 텍스트가 없습니다.');
    return;
  }

  if (synthesis.speaking) {
    synthesis.cancel();
  }

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'ko-KR';
  utter.rate = 1.0;

  // 선택된 음성 적용
  const selectedVoice = voiceSelect.value;
  if (selectedVoice) {
    const voices = synthesis.getVoices();
    const voice = voices.find(v => v.name === selectedVoice || v.name.includes(selectedVoice));
    if (voice) utter.voice = voice;
  }

  utter.onend = function() {
    speakBtn.disabled = false;
    statusEl.textContent = ' 재생 완료';
    statusEl.style.color = '#333';
  };

  speakBtn.disabled = true;
  statusEl.textContent = ' 재생 중...';
  statusEl.style.color = '#27ae60';
  synthesis.speak(utter);
});

// 음성 목록 로드 (출력용)
function loadVoices() {
  const voices = synthesis.getVoices();
  voiceSelect.innerHTML = '';

  // 한국어 음성 우선
  const koVoices = voices.filter(v => v.lang.startsWith('ko'));
  const voicesToShow = koVoices.length > 0 ? koVoices : voices;

  voicesToShow.forEach(voice => {
    const option = document.createElement('option');
    option.value = voice.name;
    option.textContent = `${voice.name} (${voice.lang})`;
    voiceSelect.appendChild(option);
  });
}

// 음성 로드 완료 시 목록 갱신
synthesis.getVoices().forEach(voice => {
  const option = document.createElement('option');
  option.value = voice.name;
  option.textContent = `${voice.name} (${voice.lang})`;
  voiceSelect.appendChild(option);
});

// 음성 변경 시 목록 갱신
synthesis.onvoiceschanged = loadVoices;

// 초기화
initRecognition();
