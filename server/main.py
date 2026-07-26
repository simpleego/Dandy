import functools
import os
import tempfile
import uuid

import soundfile as sf
import torch
import torchaudio
from fastapi import FastAPI, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from transformers import pipeline

# PyTorch >=2.6 defaults torch.load(weights_only=True), but the official XTTS-v2
# checkpoint predates that default and needs full unpickling to load its config objects.
torch.load = functools.partial(torch.load, weights_only=False)


def _load_via_soundfile(path, *args, **kwargs):
    data, sample_rate = sf.read(str(path), dtype="float32", always_2d=True)
    return torch.from_numpy(data.T), sample_rate


# Newer torchaudio requires the optional torchcodec+FFmpeg native libs to load audio,
# which aren't installed here. soundfile already works in this environment, so use it instead.
torchaudio.load = _load_via_soundfile

from TTS.api import TTS

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
VOICES_DIR = os.path.join(BASE_DIR, "voices")
TMP_DIR = os.path.join(BASE_DIR, "tmp")
DEFAULT_VOICE_PATH = os.path.join(VOICES_DIR, "sample.wav")

device = "cuda" if torch.cuda.is_available() else "cpu"

app = FastAPI(title="Dandy STT/TTS Server")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# STT: 한국어 인식 성능이 가장 좋은 Whisper large-v3
stt_pipeline = pipeline(
    "automatic-speech-recognition",
    model="openai/whisper-large-v3",
    device=0 if device == "cuda" else -1,
)

# TTS: 레퍼런스 음성으로 목소리를 복제할 수 있어 향후 페르소나 작업에 적합한 XTTS-v2
tts_model = TTS("tts_models/multilingual/multi-dataset/xtts_v2").to(device)


@app.post("/api/stt")
async def speech_to_text(audio: UploadFile = File(...)):
    suffix = os.path.splitext(audio.filename or "")[1] or ".wav"
    tmp_path = os.path.join(TMP_DIR, f"{uuid.uuid4()}{suffix}")
    with open(tmp_path, "wb") as f:
        f.write(await audio.read())

    try:
        result = stt_pipeline(tmp_path, generate_kwargs={"language": "korean"})
    finally:
        os.remove(tmp_path)

    return {"text": result["text"].strip()}


@app.post("/api/tts")
async def text_to_speech(text: str = Form(...), voice: str = Form(None)):
    speaker_wav = os.path.join(VOICES_DIR, voice) if voice else DEFAULT_VOICE_PATH
    if not os.path.exists(speaker_wav):
        speaker_wav = None  # 레퍼런스 음성이 없으면 XTTS 기본 내장 화자로 대체

    out_path = os.path.join(TMP_DIR, f"{uuid.uuid4()}.wav")
    kwargs = {"speaker_wav": speaker_wav} if speaker_wav else {"speaker": tts_model.speakers[0]}
    tts_model.tts_to_file(
        text=text,
        language="ko",
        file_path=out_path,
        **kwargs,
    )

    return FileResponse(out_path, media_type="audio/wav", filename="dandy_speech.wav")
