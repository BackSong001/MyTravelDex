"""한 음성을 표준 입력으로 받아 임시 디렉터리에서만 처리한다."""
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import urllib.request
import wave

LIMIT = 2 * 1024 * 1024
WHISPER = Path(os.environ.get("WHISPER_HOME", "/opt/travelgabwang-ai/whisper.cpp-1.9.6"))
OLLAMA = "http://127.0.0.1:11434/api/chat"


def infer(audio):
    if not 0 < len(audio) <= LIMIT:
        raise ValueError("Invalid recording")
    with tempfile.TemporaryDirectory(prefix="voice-note-") as tmp:
        wav = Path(tmp, "clip.wav")
        decoded = subprocess.run([
            "ffmpeg", "-v", "error", "-nostdin", "-protocol_whitelist", "pipe",
            "-format_whitelist", "matroska,webm,mov,mp4,m4a,3gp,3g2,mj2,ogg,wav,aac",
            "-i", "pipe:0", "-map", "0:a:0", "-t", "32", "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", str(wav)
        ], input=audio, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=20)
        if decoded.returncode:
            raise ValueError("Unsupported recording")
        with wave.open(str(wav)) as clip:
            frames = clip.getnframes()
            if not 3200 <= frames <= 31 * 16000:
                raise ValueError("Invalid duration")
            # 무음 입력에 Whisper가 자막을 만들어 내는 일을 막는다.
            import array
            samples = array.array("h", clip.readframes(frames))
            if sum(abs(v) > 250 for v in samples) < 800:
                raise ValueError("Silent recording")
        text = subprocess.run([
            str(WHISPER / "build/bin/whisper-cli"), "-m", str(WHISPER / "models/ggml-small.bin"),
            "-l", "ko", "-t", "2", "-nt", "-np", "-f", str(wav)
        ], capture_output=True, text=True, timeout=220, check=True).stdout.strip()
    text = " ".join(text.split())[:5000]
    if not text or re.fullmatch(r"[\[\(].*[\]\)]", text):
        raise ValueError("Empty transcript")
    result = {"heading": text[:40], "review": text}
    try:
        prompt = "사용자가 말한 사실만 사용한다. heading은 발화에서 뽑은 짧은 한국어 제목, review는 단어를 바꾸지 않고 띄어쓰기와 문장부호만 정리한다. JSON만 출력한다."
        data = {"model":"qwen3-vl:2b-instruct","stream":False,"think":False,"format":"json","options":{"temperature":0,"num_predict":320},
                "messages":[{"role":"system","content":prompt},{"role":"user","content":text}]}
        req = urllib.request.Request(OLLAMA, data=json.dumps(data).encode(), headers={"Content-Type":"application/json"})
        with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=60) as response:
            draft = json.loads(json.load(response)["message"]["content"])
        clean = lambda s: re.sub(r"[\W_]+", "", s)
        title, review = draft.get("heading"), draft.get("review")
        if isinstance(title, str) and clean(title) and clean(title) in clean(text):
            result["heading"] = title.strip()[:100]
        if isinstance(review, str) and clean(review) == clean(text) and len(review)<=5000:
            result["review"] = review.strip()
    except (OSError, ValueError, TypeError, AttributeError, KeyError):
        pass
    return result


if __name__ == "__main__":
    try:
        print(json.dumps(infer(sys.stdin.buffer.read(LIMIT + 1)), ensure_ascii=False))
    except ValueError:
        sys.exit(2)
