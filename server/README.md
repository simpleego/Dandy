# Dandy STT/TTS 서버

Hugging Face 기반 STT(Whisper large-v3) / TTS(XTTS-v2) 추론을 로컬에서 실행하는 FastAPI 서버입니다.

## 모델 선정 이유
- **STT: `openai/whisper-large-v3`** — 별도 파인튜닝 없이 공개 모델 중 한국어 인식률이 가장 우수함
- **TTS: `coqui/XTTS-v2`** — 한국어 지원 + 몇 초 분량의 레퍼런스 음성만으로 특정 목소리를 복제 가능해서, 이후 "댄디" 전용 목소리(페르소나) 작업에 그대로 활용 가능

## 설치
```powershell
cd server
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```
- PyTorch는 환경(CPU/GPU)에 따라 설치 명령이 다를 수 있습니다. GPU(CUDA)가 있다면 [pytorch.org](https://pytorch.org/get-started/locally/)에서 맞는 명령을 확인 후 `torch`를 먼저 설치하는 것을 권장합니다.
- 최초 실행 시 Whisper large-v3(약 3GB), XTTS-v2(약 2GB) 모델 가중치를 자동으로 다운로드합니다 (인터넷 연결 필요, 이후 캐시되어 오프라인 사용 가능).
- `requirements.txt`는 `transformers==4.42.4`로 버전을 고정하고 있습니다. XTTS-v2가 참조하는 `BeamSearchScorer`가 최신 `transformers`(5.x)에서 제거되어 그 이상 버전에서는 임포트가 깨집니다.
- `librosa`가 내부적으로 `pkg_resources`를 사용하는데, 최신 `setuptools`(81+)에서는 이 모듈이 제거되어 있습니다. 설치 후 아래처럼 낮춰주세요:
  ```powershell
  pip install "setuptools<81"
  ```
- `main.py`에는 두 가지 호환성 패치가 포함되어 있습니다 (환경이 달라져도 코드 수정 없이 그대로 동작):
  - PyTorch 2.6+의 `torch.load(weights_only=True)` 기본값 때문에 XTTS 체크포인트 로딩이 실패하는 문제 → `weights_only=False`로 재설정
  - 최신 `torchaudio`가 오디오 로딩에 `torchcodec`(+FFmpeg 네이티브 라이브러리)을 요구해 이 환경에서 실패하는 문제 → `torchaudio.load`를 `soundfile` 기반 구현으로 대체

## 실행
```powershell
uvicorn main:app --reload --port 8000
```
실행 후 `http://localhost:8000/docs`에서 Swagger UI로 바로 테스트할 수 있습니다.

## API

### POST /api/stt
음성 파일을 텍스트로 변환합니다.
```powershell
curl -X POST http://localhost:8000/api/stt -F "audio=@sample.wav"
```
응답: `{"text": "인식된 텍스트"}`

### POST /api/tts
텍스트를 음성으로 변환합니다.
```powershell
curl -X POST http://localhost:8000/api/tts -F "text=안녕하세요, 댄디입니다" --output out.wav
```
응답: WAV 오디오 파일 (24kHz mono)

## 페르소나(목소리) 작업 방법
`voices/sample.wav`가 기본 페르소나 목소리로 설정되어 있습니다 (댄디 목소리로 녹음한 레퍼런스 샘플, 6초 이상 권장). `voice` 파라미터를 생략하면 이 파일이 자동으로 사용됩니다.

다른 목소리를 추가로 실험하고 싶다면 `voices/` 폴더에 새 `.wav` 파일을 넣고 파일명을 지정하면 됩니다:
```powershell
curl -X POST http://localhost:8000/api/tts -F "text=안녕하세요" -F "voice=다른파일.wav" --output out.wav
```
지정한 파일이 없으면 XTTS-v2 기본 내장 화자로 대체됩니다.
